import { auth } from '../firebase';
import type { AiPerformanceMode, AiSpecialistId, ChatTurn, ResumeMatchResult } from '../types';

const SERVER_UNREACHABLE_MSG =
  'Could not reach the AI server. Check your internet connection, refresh the page, and make sure you are signed in.';

function isHtmlResponse(response: Response): boolean {
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  return ct.includes('text/html');
}

async function fetchWithAuth(
  url: string,
  body: unknown,
  signal?: AbortSignal,
  acceptStream = false
): Promise<Response> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }

  const doFetch = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: acceptStream ? 'text/event-stream, application/json' : 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') throw err;
      throw new Error(SERVER_UNREACHABLE_MSG);
    }
  };

  let response = await doFetch(false);
  // On mobile after waking from sleep, cached ID tokens can occasionally expire right before a request.
  if (response.status === 401 && !signal?.aborted) {
    response = await doFetch(true);
  }
  return response;
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetchWithAuth(url, body, signal, false);
  if (isHtmlResponse(response)) {
    throw new Error(SERVER_UNREACHABLE_MSG);
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function generateJobDescriptionApi(payload: {
  title: string;
  dept: string;
  level: string;
  skills: string;
  company: string;
  contactEmail: string;
}): Promise<string> {
  const res = await postJson<{ jd: string }>('/api/ai/job-description', payload);
  return res.jd;
}

export async function matchResumeApi(payload: {
  jobId: string;
  jobTitle: string;
  skills: string;
  resumeText: string;
}): Promise<ResumeMatchResult> {
  const res = await postJson<{
    score: number;
    recommendation?: string;
    summary?: string;
    candidateName?: string;
    candidateEmail?: string;
    matched: string[];
    missing: string[];
    strengths: string[];
    flags: string[];
    questions: string[];
  }>('/api/ai/resume-match', {
    jobTitle: payload.jobTitle,
    skills: payload.skills,
    resumeText: payload.resumeText,
  });
  return {
    ...res,
    jobId: payload.jobId,
    jobTitle: payload.jobTitle,
  };
}

export interface AssistantApiPayload {
  workspaceId?: string;
  question: string;
  company: string;
  contactEmail: string;
  botName: string;
  persona: string;
  language: string;
  aiMode?: AiPerformanceMode;
  specialist?: AiSpecialistId;
  policies: Array<{ title: string; content: string }>;
  employee: {
    name: string;
    role: string;
    dept: string;
    startDate: string;
    leaveBalance: number;
    nextReviewDate: string;
    onboardingTasks: Array<{ t: string; d: boolean }>;
    leaves: Array<{ type: string; fromDate: string; toDate: string; days: number; status: string }>;
  } | null;
  workspaceSnapshot?: {
    activeHeadcount: number;
    onboardingCount: number;
    offboardingCount: number;
    openRoles: Array<{ title: string; dept: string; level: string }>;
    activeCandidates: number;
    pendingLeaves: number;
    reviewsDue60d: number;
    deptCounts: Record<string, number>;
    pendingLeavePreview: Array<{ employeeName: string; type: string; days: number; fromDate: string }>;
  };
  history: ChatTurn[];
}

export async function askAssistantApi(payload: AssistantApiPayload, signal?: AbortSignal): Promise<string> {
  const res = await postJson<{ reply: string }>('/api/ai/assistant', payload, signal);
  if (!res.reply?.trim()) {
    throw new Error('AI returned an empty reply.');
  }
  return res.reply;
}

export async function streamAssistantApi(
  payload: AssistantApiPayload,
  onChunk: (fullText: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const fallbackToNonStream = async (): Promise<string> => {
    const reply = await askAssistantApi(payload, signal);
    onChunk(reply);
    return reply;
  };

  let response: Response;
  try {
    response = await fetchWithAuth('/api/ai/assistant/stream', payload, signal, true);
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError' || signal?.aborted) throw err;
    return fallbackToNonStream();
  }

  if (isHtmlResponse(response)) {
    throw new Error(SERVER_UNREACHABLE_MSG);
  }

  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error?: string };
    // Don't fallback on client auth/validation/rate-limit errors — surface them clearly.
    if ([400, 401, 403, 429].includes(response.status)) {
      throw new Error(errData.error || `Request failed (${response.status})`);
    }
    return fallbackToNonStream();
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/event-stream') || !response.body) {
    const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string };
    if (data.error) throw new Error(data.error);
    if (data.reply?.trim()) {
      onChunk(data.reply);
      return data.reply;
    }
    return fallbackToNonStream();
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) {
        for (const line of part.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;
          let parsed: { delta?: string; done?: boolean; error?: string };
          try {
            parsed = JSON.parse(raw) as { delta?: string; done?: boolean; error?: string };
          } catch {
            continue;
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.delta) {
            fullText += parsed.delta;
            onChunk(fullText);
          }
        }
      }
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError' || signal?.aborted) throw err;
    // Some mobile carriers/proxies drop SSE streams before the first chunk; retry cleanly via standard JSON.
    if (!fullText.trim()) {
      return fallbackToNonStream();
    }
    throw err;
  }

  if (!fullText.trim()) {
    return fallbackToNonStream();
  }
  return fullText;
}

export async function generateReviewTemplateApi(payload: {
  employeeName: string;
  role: string;
  dept: string;
  signer: string;
  ratings: Record<string, number>;
  highlights?: string;
}): Promise<string> {
  const res = await postJson<{ template: string }>('/api/ai/review-template', payload);
  return res.template;
}

export async function draftEmailApi(payload: {
  kind: 'Interview Invite' | 'Rejection' | 'Hold' | 'Offer Letter' | 'Welcome Email';
  recipientName: string;
  roleTitle: string;
  company: string;
  signer: string;
  contactEmail: string;
  currency: string;
  dept?: string;
  startDate?: string;
  interviewDate?: string;
  tasks?: string[];
}): Promise<{ subject: string; body: string }> {
  return postJson<{ subject: string; body: string }>('/api/ai/email-draft', payload);
}

export async function draftPolicyApi(payload: {
  workspaceId?: string;
  topic: string;
  category?: string;
  region?: string;
  tone?: 'Balanced' | 'Formal' | 'Friendly';
  company: string;
}): Promise<{ title: string; category: string; content: string }> {
  return postJson<{ title: string; category: string; content: string }>('/api/ai/policy-draft', payload);
}

export interface ExecutiveBriefResult {
  headline: string;
  summary: string;
  priorities: string[];
  risks: string[];
  boardPoints: string[];
}

export async function generateExecutiveBriefApi(payload: {
  workspaceId?: string;
  company: string;
  activeEmployees: number;
  onboardingAvg: number;
  openRoles: number;
  inPipeline: number;
  pendingLeaves: number;
  reviewsDue: number;
  funnel: Array<{ label: string; count: number }>;
  headcount: Array<{ label: string; count: number }>;
}): Promise<ExecutiveBriefResult> {
  return postJson<ExecutiveBriefResult>('/api/ai/executive-brief', payload);
}

async function getWithAuth<T>(url: string): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const doGet = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
  };
  let response = await doGet(false);
  if (response.status === 401) {
    response = await doGet(true);
  }
  if (isHtmlResponse(response)) {
    throw new Error(SERVER_UNREACHABLE_MSG);
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function getElevenLabsStatusApi(): Promise<{ configured: boolean }> {
  return getWithAuth<{ configured: boolean }>('/api/voice/elevenlabs/status');
}

export async function listElevenLabsVoicesApi(): Promise<{
  configured: boolean;
  voices: Array<{
    voiceId: string;
    name: string;
    category?: string;
    accent?: string;
    gender?: string;
    previewUrl?: string;
  }>;
  error?: string;
}> {
  return getWithAuth('/api/voice/elevenlabs/voices');
}

export async function synthesizeElevenLabsSpeechApi(
  text: string,
  voiceId?: string,
  signal?: AbortSignal
): Promise<Blob> {
  const response = await fetchWithAuth(
    '/api/voice/elevenlabs/tts',
    { text: text.slice(0, 2500), ...(voiceId ? { voiceId } : {}) },
    signal,
    false
  );
  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
    const err = new Error(errData.error || `Voice synthesis failed (${response.status})`) as Error & { code?: string };
    err.code = errData.code;
    throw err;
  }
  return response.blob();
}

export interface GenerateInterviewQuestionsPayload {
  company: string;
  jobTitle: string;
  dept: string;
  level: 'Junior' | 'Mid' | 'Senior' | 'Lead';
  skills?: string;
  jd?: string;
  focus: 'balanced' | 'technical' | 'behavioral' | 'leadership';
  count: 3 | 5 | 7;
  language?: string;
}

export async function generateInterviewQuestionsApi(
  payload: GenerateInterviewQuestionsPayload
): Promise<{
  questions: Array<{
    id: string;
    text: string;
    competency: 'Role Fit' | 'Communication' | 'Problem Solving' | 'Culture Alignment';
    followUpHint?: string;
  }>;
}> {
  return postJson('/api/interviews/generate-questions', payload);
}

export async function submitInterviewTurnApi(payload: {
  token: string;
  jobTitle: string;
  level: 'Junior' | 'Mid' | 'Senior' | 'Lead';
  questionText: string;
  competency?: string;
  answerText: string;
  allowFollowUp: boolean;
  language?: string;
}): Promise<{ reaction: string; followUp: string | null }> {
  const res = await fetch('/api/interviews/public/turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    return { reaction: 'Thank you for sharing that.', followUp: null };
  }
  return (await res.json()) as { reaction: string; followUp: string | null };
}

export interface EvaluateInterviewPayload {
  token?: string;
  company: string;
  jobTitle: string;
  dept?: string;
  level: 'Junior' | 'Mid' | 'Senior' | 'Lead';
  focus?: 'balanced' | 'technical' | 'behavioral' | 'leadership';
  candidateName: string;
  tabSwitches: number;
  durationSec: number;
  questions: Array<{ id: string; text: string; competency: string }>;
  answers: Array<{
    questionId: string;
    questionText: string;
    answerText: string;
    followUpQuestion?: string;
    followUpAnswer?: string;
    durationSec: number;
    answeredAt: string;
  }>;
}

export async function evaluatePublicInterviewApi(
  payload: EvaluateInterviewPayload
): Promise<{
  scorecard: {
    overallScore: number;
    recommendation: 'Strong Hire' | 'Hire' | 'Maybe' | 'Pass';
    competencies: {
      roleFit: number;
      communication: number;
      problemSolving: number;
      cultureAlignment: number;
    };
    summary: string;
    strengths: string[];
    redFlags: string[];
    standoutQuote?: string;
    nextRoundQuestions: string[];
    questionReviews: Array<{ questionId: string; score: number; note: string }>;
    evaluatedAt: string;
  };
}> {
  const res = await fetch('/api/interviews/public/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; scorecard?: unknown };
  if (!res.ok || !data.scorecard) {
    throw new Error(data.error || 'Could not score interview responses.');
  }
  return data as ReturnType<typeof evaluatePublicInterviewApi> extends Promise<infer R> ? R : never;
}

export async function evaluateInterviewApi(
  payload: EvaluateInterviewPayload
): Promise<{
  scorecard: {
    overallScore: number;
    recommendation: 'Strong Hire' | 'Hire' | 'Maybe' | 'Pass';
    competencies: {
      roleFit: number;
      communication: number;
      problemSolving: number;
      cultureAlignment: number;
    };
    summary: string;
    strengths: string[];
    redFlags: string[];
    standoutQuote?: string;
    nextRoundQuestions: string[];
    questionReviews: Array<{ questionId: string; score: number; note: string }>;
    evaluatedAt: string;
  };
}> {
  return postJson('/api/interviews/evaluate', payload);
}

export async function synthesizePublicInterviewSpeechApi(
  token: string,
  text: string,
  voiceId?: string,
  signal?: AbortSignal
): Promise<Blob> {
  const res = await fetch('/api/interviews/public/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, text: text.slice(0, 680), ...(voiceId ? { voiceId } : {}) }),
    signal,
  });
  if (!res.ok) {
    throw new Error('ElevenLabs unavailable');
  }
  return res.blob();
}
