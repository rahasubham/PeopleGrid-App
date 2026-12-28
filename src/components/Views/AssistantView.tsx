import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Check,
  Copy,
  Download,
  FileText,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
  UserCircle2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import assistantPortrait from '../../assets/images/hr_assistant_avatar_1798382707174.jpg';
import { streamAssistantApi } from '../../services/api';
import {
  AI_SPECIALISTS,
  downloadFile,
  PLAN_CONFIGS,
  SUPPORTED_LANGUAGES,
  type AiPerformanceMode,
  type AiSpecialistId,
  type Candidate,
  type ChatTurn,
  type Employee,
  type Job,
  type LeaveRequest,
  type Policy,
  type UserPrivate,
  type Workspace,
} from '../../types';
import { AvatarVoiceModal } from '../AvatarVoiceModal';
import { ChatMarkdown } from '../ChatMarkdown';

interface AssistantViewProps {
  workspace: Workspace;
  policies: Policy[];
  employees: Employee[];
  leaves: LeaveRequest[];
  jobs?: Job[];
  candidates?: Candidate[];
  isPlatformAdmin?: boolean;
  userDisplayName: string;
  userPhotoUrl: string;
  userPriv: UserPrivate | null;
  onSaveAvatarPrefs: (updates: {
    avatarMode?: 'default' | 'personal';
    avatarSource?: 'profile' | 'custom';
    customAvatarData?: string;
  }) => Promise<void>;
  onGoUpgrade: () => void;
  onSaveBotPrefs: (updates: Partial<Pick<Workspace, 'botName' | 'botPersona' | 'defaultLanguage' | 'voiceGender'>>) => Promise<void>;
  onToast: (msg: string) => void;
}

interface RichTurn extends ChatTurn {
  id: string;
  time: string;
  feedback?: 'up' | 'down';
}

interface BrowserRecognition {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

const GENDER_REGEX = {
  female: /female|zira|samantha|victoria|karen|moira|tessa|veena|heera|swara|neerja|aria|jenny|sonia|susan|hazel/i,
  male: /\bmale\b|david|mark|daniel|alex|rishi|ravi|guy|ryan|george|fred|hemant|prabhat/i,
};

const AI_MODE_OPTIONS: Array<{ id: AiPerformanceMode; label: string; hint: string; minPlan: string }> = [
  { id: 'fast', label: 'Fast', hint: 'Instant streaming replies', minPlan: 'Starter' },
  { id: 'balanced', label: 'Balanced', hint: 'Richer policy nuance', minPlan: 'Growth' },
  { id: 'deep', label: 'Deep', hint: 'Multi-step HR reasoning', minPlan: 'Enterprise' },
];

const PERSONA_PRESETS: Array<{ label: string; text: string }> = [
  { label: 'Warm & concise', text: 'Be warm, clear, and concise. Answer directly with bullet points when helpful.' },
  { label: 'Formal HR', text: 'Use a formal, compliance-aware HR tone. Cite policy terms accurately and note when manager approval applies.' },
  { label: 'People coach', text: 'Be supportive and empathetic. Explain the next steps clearly and encourage open communication with HR.' },
  { label: 'Step-by-step', text: 'Break answers into short numbered steps with key deadlines, owners, and required approvals.' },
];

const EQ_DELAYS = ['0ms', '140ms', '60ms', '220ms', '110ms', '190ms', '40ms'];
const EQ_HEIGHTS = [16, 28, 36, 42, 32, 24, 14];

function formatClock(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'HR'
  );
}

function getFirstName(name: string): string {
  return name.split(/[,\s]+/).filter(Boolean)[0] || 'Assistant';
}

function buildFollowUps(turn: RichTurn, emp: Employee | null): string[] {
  const combined = `${turn.u} ${turn.a}`.toLowerCase();
  if (/leave|pto|vacation|sick|holiday|time off/.test(combined)) {
    return emp
      ? ['Check remaining leave balance', 'Draft a leave request email', 'Any advance notice exceptions?']
      : ['How far in advance to apply?', 'Compare paid vs. unpaid leave', 'Draft a leave announcement'];
  }
  if (/onboard|checklist|laptop|nda|start/.test(combined)) {
    return emp
      ? ['Which tasks are still pending?', 'Draft a welcome email', 'Create a 30-day goal outline']
      : ['Summarize remote onboarding', 'List Day 1 essentials', 'Draft a new hire welcome note'];
  }
  if (/remote|hybrid|vpn|office|work from home/.test(combined)) {
    return ['What are the core hours?', 'List VPN security rules', 'Draft a hybrid schedule update'];
  }
  if (/expense|reimburse|receipt|payroll|salary|pay/.test(combined)) {
    return ['When are reimbursements paid?', 'What needs manager approval?', 'Draft an expense reminder'];
  }
  return ['Summarize in 3 bullets', 'Draft an employee email', 'What should HR check next?'];
}

function AssistantAvatar({
  size,
  name,
  src,
  failed,
  onError,
  ring = false,
}: {
  size: 'sm' | 'md' | 'lg' | 'xl';
  name: string;
  src: string;
  failed: boolean;
  onError: () => void;
  ring?: boolean;
}) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'md'
      ? 'w-10 h-10 text-sm'
      : size === 'lg'
      ? 'w-16 h-16 text-lg'
      : 'w-28 h-28 sm:w-32 sm:h-32 text-2xl';

  if (failed || !src) {
    return (
      <div
        className={`${sizeClass} rounded-full shrink-0 flex items-center justify-center font-bold text-white select-none ${
          ring ? 'avatar-ring-brand' : ''
        }`}
        style={{ backgroundColor: 'var(--brand)' }}
        aria-hidden="true"
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={onError}
      className={`${sizeClass} rounded-full shrink-0 object-cover object-top bg-slate-200 dark:bg-slate-800 ${
        ring ? 'avatar-ring-brand' : ''
      }`}
    />
  );
}

export function AssistantView({
  workspace,
  policies,
  employees,
  leaves,
  jobs = [],
  candidates = [],
  isPlatformAdmin = false,
  userDisplayName,
  userPhotoUrl,
  userPriv,
  onSaveAvatarPrefs,
  onGoUpgrade,
  onSaveBotPrefs,
  onToast,
}: AssistantViewProps) {
  const [mode, setMode] = useState<'chat' | 'avatar' | 'voice'>('chat');
  const [aiMode, setAiMode] = useState<AiPerformanceMode>('fast');
  const [specialist, setSpecialist] = useState<AiSpecialistId>('generalist');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [language, setLanguage] = useState(workspace.defaultLanguage || 'en-US');
  const [gender, setGender] = useState<'female' | 'male'>(workspace.voiceGender || 'female');
  const [specificVoice, setSpecificVoice] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [botNameDraft, setBotNameDraft] = useState(workspace.botName || 'Asha, your HR assistant');
  const [personaDraft, setPersonaDraft] = useState(workspace.botPersona || 'Be warm, clear, and concise.');
  const [policySearch, setPolicySearch] = useState('');
  const [showMobileRail, setShowMobileRail] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [turns, setTurns] = useState<RichTurn[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');

  const recRef = useRef<BrowserRecognition | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const liveRef = useRef(false);
  const turnSeqRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const turnsRef = useRef<RichTurn[]>([]);
  turnsRef.current = turns;

  const isPersonalAvatar = userPriv?.avatarMode === 'personal';
  const personalPhotoSrc =
    userPriv?.avatarSource === 'custom'
      ? userPriv?.customAvatarData || userPhotoUrl
      : userPhotoUrl || userPriv?.customAvatarData || '';
  const activeAvatarSrc = isPersonalAvatar && personalPhotoSrc ? personalPhotoSrc : assistantPortrait;
  const activeDisplayTitle = isPersonalAvatar
    ? `${userDisplayName} (AI Avatar)`
    : botNameDraft;

  useEffect(() => {
    setAvatarFailed(false);
  }, [activeAvatarSrc]);

  const allowedModes = isPlatformAdmin
    ? (['fast', 'balanced', 'deep'] as AiPerformanceMode[])
    : PLAN_CONFIGS[workspace.plan || 'starter'].aiModes;
  const allowedSpecialists = isPlatformAdmin
    ? (AI_SPECIALISTS.map((s) => s.id) as AiSpecialistId[])
    : PLAN_CONFIGS[workspace.plan || 'starter'].aiSpecialists;
  const activeSpecialistMeta =
    AI_SPECIALISTS.find((s) => s.id === (allowedSpecialists.includes(specialist) ? specialist : 'generalist')) ||
    AI_SPECIALISTS[0];

  const activeEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || null,
    [employees, selectedEmpId]
  );

  const empLeaves = useMemo(
    () => (activeEmployee ? leaves.filter((l) => l.employeeId === activeEmployee.id) : []),
    [leaves, activeEmployee]
  );

  const empOnboarding = useMemo(() => {
    const list = activeEmployee?.onboardingTasks || [];
    const done = list.filter((t) => t.d).length;
    return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  }, [activeEmployee]);

  const filteredPolicies = useMemo(() => {
    const q = policySearch.trim().toLowerCase();
    if (!q) return policies;
    return policies.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q)
    );
  }, [policies, policySearch]);

  const workspaceSnapshot = useMemo(() => {
    const activeStaff = employees.filter((e) => e.status !== 'Exited');
    const deptCounts: Record<string, number> = {};
    for (const e of activeStaff) {
      deptCounts[e.dept] = (deptCounts[e.dept] || 0) + 1;
    }
    const today = new Date().toISOString().slice(0, 10);
    const in60 = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    const pendingLeaveList = leaves.filter((l) => l.status === 'Pending');
    return {
      activeHeadcount: activeStaff.length,
      onboardingCount: employees.filter((e) => e.status === 'Onboarding').length,
      offboardingCount: employees.filter((e) => e.status === 'Offboarding').length,
      openRoles: jobs
        .filter((j) => j.status === 'Open')
        .slice(0, 20)
        .map((j) => ({ title: j.title.slice(0, 120), dept: j.dept, level: j.level })),
      activeCandidates: candidates.filter((c) => c.stage !== 'Hired' && c.stage !== 'Rejected').length,
      pendingLeaves: pendingLeaveList.length,
      reviewsDue60d: activeStaff.filter((e) => e.nextReviewDate && e.nextReviewDate >= today && e.nextReviewDate <= in60).length,
      deptCounts,
      pendingLeavePreview: pendingLeaveList.slice(0, 15).map((l) => ({
        employeeName: l.employeeName.slice(0, 120),
        type: l.type,
        days: l.days,
        fromDate: l.fromDate,
      })),
    };
  }, [employees, leaves, jobs, candidates]);

  const starterCards = useMemo(() => {
    if (activeEmployee) {
      return [
        {
          icon: CalendarClock,
          title: 'Leave balance & history',
          prompt: `Give a clear summary of ${activeEmployee.name}'s leave balance, recent leave requests, and what applies under our leave policy.`,
        },
        {
          icon: UserCheck,
          title: 'Onboarding progress',
          prompt: `Review ${activeEmployee.name}'s onboarding checklist and list any pending tasks with suggested next steps.`,
        },
        {
          icon: FileText,
          title: 'Draft a check-in message',
          prompt: `Draft a warm, concise check-in email to ${activeEmployee.name} (${activeEmployee.role}) covering upcoming milestones and support.`,
        },
        {
          icon: BookOpen,
          title: 'Relevant policies',
          prompt: `Which company policies should ${activeEmployee.name} in ${activeEmployee.dept} keep top of mind right now?`,
        },
      ];
    }
    if (activeSpecialistMeta.id === 'recruiter') {
      return [
        { icon: UserCheck, title: 'Interview scorecard', prompt: 'Create a structured 5-criteria interview scorecard for our top open role with Strong Hire to No Hire anchors.' },
        { icon: FileText, title: 'Sourcing outreach note', prompt: 'Write a crisp, high-reply candidate outreach message tailored to our open roles.' },
        { icon: CalendarClock, title: 'Hiring pipeline check', prompt: 'Summarize our open roles and active candidate pipeline and recommend what to prioritize this week.' },
        { icon: BookOpen, title: 'Bias-free screening rubric', prompt: 'Give me a practical checklist to reduce bias during resume screening and panel interviews.' },
      ];
    }
    if (activeSpecialistMeta.id === 'compliance') {
      return [
        { icon: BookOpen, title: 'Policy audit check', prompt: 'Review our published company policies and highlight any missing sections or compliance gaps we should tighten.' },
        { icon: FileText, title: 'Documentation checklist', prompt: 'List the HR documentation and sign-off records we should keep for onboarding and offboarding audits.' },
        { icon: CalendarClock, title: 'Leave compliance rules', prompt: 'Summarize our leave policy rules and call out edge cases HR should document carefully.' },
        { icon: UserCheck, title: 'Employee warning guide', prompt: 'Outline neutral, legally careful steps for documenting a first performance concern.' },
      ];
    }
    if (activeSpecialistMeta.id === 'coach') {
      return [
        { icon: UserCheck, title: '1:1 meeting agenda', prompt: 'Create an empathetic 30-minute weekly 1:1 agenda covering wellbeing, blockers, and career growth.' },
        { icon: FileText, title: 'Constructive feedback script', prompt: 'Draft a respectful SBI (Situation-Behavior-Impact) feedback script for missed project deadlines.' },
        { icon: CalendarClock, title: 'Retention check-in', prompt: 'Give me 5 stay-interview questions to spot burnout and improve team retention early.' },
        { icon: BookOpen, title: '30/60/90 growth plan', prompt: 'Build a simple 30/60/90-day growth plan template for a high-potential team member.' },
      ];
    }
    if (activeSpecialistMeta.id === 'strategist') {
      return [
        { icon: CalendarClock, title: 'Executive workforce brief', prompt: 'Using our live headcount, open roles, pending leaves, and upcoming reviews, give me a crisp board-ready people brief.' },
        { icon: UserCheck, title: 'Department balance', prompt: 'Analyze our department headcount and open roles. Where are the biggest capacity risks?' },
        { icon: FileText, title: 'Attrition mitigation plan', prompt: 'Outline a 3-pillar leadership plan to protect retention across critical teams this quarter.' },
        { icon: BookOpen, title: 'Quarterly OKR themes', prompt: 'Recommend 3 measurable HR & People Ops OKRs tied to our current onboarding and hiring load.' },
      ];
    }
    return [
      {
        icon: CalendarClock,
        title: 'Live team snapshot',
        prompt: 'Give me a quick snapshot of our active headcount, onboarding team, open roles, and pending leave requests.',
      },
      {
        icon: UserCheck,
        title: 'Leave & time-off rules',
        prompt: 'Summarize our leave policy, including annual allowance, sick leave reporting, and advance notice.',
      },
      {
        icon: FileText,
        title: 'Hybrid & remote guidelines',
        prompt: 'Explain our remote and hybrid work expectations, core hours, and security rules in simple bullets.',
      },
      {
        icon: BookOpen,
        title: 'Draft an HR update',
        prompt: 'Draft a short, friendly announcement encouraging the team to submit planned leave requests two weeks ahead.',
      },
    ];
  }, [activeEmployee, activeSpecialistMeta.id]);

  useEffect(() => {
    if (!allowedModes.includes(aiMode)) {
      setAiMode('fast');
    }
  }, [workspace.plan, isPlatformAdmin, aiMode, allowedModes]);

  useEffect(() => {
    if (!window.speechSynthesis) return;
    const sync = () => setVoices(window.speechSynthesis.getVoices());
    sync();
    window.speechSynthesis.onvoiceschanged = sync;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    setLanguage(workspace.defaultLanguage || 'en-US');
    setGender(workspace.voiceGender || 'female');
    setBotNameDraft(workspace.botName || 'Asha, your HR assistant');
    setPersonaDraft(workspace.botPersona || 'Be warm, clear, and concise.');
    setTurns([]);
  }, [workspace.id, workspace.defaultLanguage, workspace.voiceGender, workspace.botName, workspace.botPersona]);

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distFromBottom < 140) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, []);

  const stopAudioPlayback = () => {
    window.speechSynthesis?.cancel();
  };

  const stopAll = () => {
    turnSeqRef.current += 1;
    liveRef.current = false;
    setListening(false);
    setSpeaking(false);
    setSpeakingTurnId(null);
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (recRef.current) {
      recRef.current.onend = null;
      recRef.current.abort();
      recRef.current = null;
    }
    stopAudioPlayback();
  };

  const stopStreamingOnly = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setThinking(false);
  };

  const langBase = language.split('-')[0];
  const matchingVoices = voices
    .filter((v) => v.lang.replace('_', '-').split('-')[0] === langBase)
    .sort((a, b) => Number(b.lang.replace('_', '-') === language) - Number(a.lang.replace('_', '-') === language));

  const pickVoice = (overrideGender?: 'female' | 'male') => {
    const g = overrideGender || gender;
    const chosen = overrideGender ? null : matchingVoices.find((v) => v.name === specificVoice);
    if (chosen) return { voice: chosen, pitch: 1 };
    const matchedGender = matchingVoices.find((v) => GENDER_REGEX[g].test(v.name));
    if (matchedGender) return { voice: matchedGender, pitch: 1 };
    return { voice: matchingVoices[0] || null, pitch: g === 'female' ? 1.12 : 0.86 };
  };

  const speakBrowserFallback = (text: string, turnId: string | null, seq: number, overrideGender?: 'female' | 'male') => {
    if (!window.speechSynthesis) {
      onToast('Speech synthesis is not available in this browser.');
      setSpeaking(false);
      setSpeakingTurnId(null);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text.replace(/[*#_`|]/g, ''));
    const picked = pickVoice(overrideGender);
    if (picked.voice) utter.voice = picked.voice;
    utter.lang = picked.voice?.lang || language;
    utter.pitch = picked.pitch;
    setSpeaking(true);
    setSpeakingTurnId(turnId);
    utter.onend = utter.onerror = () => {
      if (turnSeqRef.current !== seq) return;
      setSpeaking(false);
      setSpeakingTurnId(null);
      if (liveRef.current) startListen();
    };
    window.speechSynthesis.speak(utter);
  };

  const speak = (text: string, turnId: string | null = null, forceDefaultGender?: 'female' | 'male') => {
    if (turnId && speaking && speakingTurnId === turnId) {
      stopAudioPlayback();
      setSpeaking(false);
      setSpeakingTurnId(null);
      return;
    }
    stopAudioPlayback();
    const seq = turnSeqRef.current;
    speakBrowserFallback(text, turnId, seq, forceDefaultGender);
  };

  const ask = async (rawQuestion: string, historyOverride?: RichTurn[], replaceFromId?: string) => {
    const q = rawQuestion.trim();
    if (!q) return;
    stopAll();
    setThinking(true);
    setLiveTranscript('');

    const seq = turnSeqRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    const baseTurns = historyOverride ?? turnsRef.current;
    const turnId = replaceFromId || `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newTurn: RichTurn = { id: turnId, u: q, a: '', time: formatClock() };

    if (replaceFromId) {
      setTurns([...baseTurns, newTurn]);
    } else {
      setTurns((prev) => [...prev, newTurn]);
    }

    const emp = activeEmployee;
    try {
      const reply = await streamAssistantApi(
        {
          workspaceId: workspace.id,
          question: q.slice(0, 2000),
          company: workspace.name,
          contactEmail: workspace.contactEmail || '',
          botName: (isPersonalAvatar ? `${userDisplayName}'s AI HR twin` : botNameDraft.trim() || 'Asha, your HR assistant').slice(0, 100),
          persona: (
            isPersonalAvatar
              ? `Speak in first person representing ${userDisplayName} from HR at ${workspace.name}. ${personaDraft.trim() || 'Be warm, clear, and concise.'}`
              : personaDraft.trim() || 'Be warm, clear, and concise.'
          ).slice(0, 1000),
          language,
          aiMode: allowedModes.includes(aiMode) ? aiMode : 'fast',
          specialist: activeSpecialistMeta.id,
          policies: policies.slice(0, 50).map((p) => ({ title: p.title, content: p.content })),
          employee: emp
            ? {
                name: emp.name,
                role: emp.role,
                dept: emp.dept,
                startDate: emp.startDate || '',
                leaveBalance: emp.leaveBalance,
                nextReviewDate: emp.nextReviewDate || '',
                onboardingTasks: (emp.onboardingTasks || []).slice(0, 20),
                leaves: leaves
                  .filter((l) => l.employeeId === emp.id)
                  .slice(0, 20)
                  .map((l) => ({ type: l.type, fromDate: l.fromDate, toDate: l.toDate, days: l.days, status: l.status })),
              }
            : null,
          workspaceSnapshot,
          history: baseTurns.slice(-8).map((t) => ({ u: t.u.slice(0, 2000), a: t.a.slice(0, 4000) })),
        },
        (partialText) => {
          if (seq !== turnSeqRef.current) return;
          setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, a: partialText } : t)));
        },
        controller.signal
      );
      if (seq !== turnSeqRef.current) return;
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, a: reply } : t)));
      if (mode !== 'chat') {
        speak(reply, turnId);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || seq !== turnSeqRef.current) return;
      const msg = err instanceof Error ? err.message : 'Unable to reach AI HR assistant.';
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, a: msg } : t)));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (seq === turnSeqRef.current) setThinking(false);
    }
  };

  const handleRegenerate = (idx: number) => {
    const target = turns[idx];
    if (!target) return;
    const prior = turns.slice(0, idx);
    void ask(target.u, prior, target.id);
  };

  const handleCopy = (turn: RichTurn) => {
    if (!navigator.clipboard?.writeText) {
      onToast('Clipboard unavailable. Select and copy the reply manually.');
      return;
    }
    void navigator.clipboard.writeText(turn.a).then(
      () => {
        setCopiedTurnId(turn.id);
        setTimeout(() => setCopiedTurnId((cur) => (cur === turn.id ? null : cur)), 1800);
      },
      () => onToast('Could not copy automatically.')
    );
  };

  const handleExportTranscript = () => {
    if (!turns.length) return;
    const header = `${botNameDraft}\nWorkspace: ${workspace.name}${activeEmployee ? `\nEmployee context: ${activeEmployee.name}` : ''}\nExported: ${new Date().toLocaleString()}\n\n`;
    const body = turns
      .map((t) => `[${t.time}] You:\n${t.u}\n\n${getFirstName(botNameDraft)}:\n${t.a}`)
      .join('\n\n---\n\n');
    downloadFile(`hr-assistant-${workspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chat'}.txt`, header + body, 'text/plain;charset=utf-8');
    onToast('Conversation exported.');
  };

  const startListen = (dictateOnly = false) => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserRecognition }).webkitSpeechRecognition;
    if (!SpeechRec) {
      liveRef.current = false;
      onToast('Voice input is not supported in this browser. Try Chrome or type your question.');
      return;
    }
    if (recRef.current) return;
    let heard = '';
    const rec = new SpeechRec();
    rec.lang = language;
    rec.onresult = (e) => {
      heard = e.results[0]?.[0]?.transcript || '';
      setLiveTranscript(heard);
    };
    rec.onerror = (e) => {
      liveRef.current = false;
      setListening(false);
      setLiveTranscript('');
      onToast(`Microphone: ${e.error}`);
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (heard) {
        if (dictateOnly) {
          setInput((prev) => (prev ? `${prev.trim()} ${heard}` : heard));
          setLiveTranscript('');
          textareaRef.current?.focus();
        } else {
          void ask(heard);
        }
      }
    };
    recRef.current = rec;
    try {
      setListening(true);
      setLiveTranscript('');
      rec.start();
    } catch {
      recRef.current = null;
      liveRef.current = false;
      setListening(false);
      onToast('Could not start microphone. Check browser permissions and try again.');
    }
  };

  const toggleVoice = () => {
    if (listening || speaking || liveRef.current) {
      stopAll();
    } else {
      liveRef.current = mode === 'voice';
      startListen(false);
    }
  };

  const handleComposerSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val || thinking) return;
    setInput('');
    void ask(val);
  };

  const statusText = listening ? 'Listening' : thinking ? 'Thinking' : speaking ? 'Speaking' : 'Ready';
  const latestTurn = turns[turns.length - 1];
  const shortName = isPersonalAvatar ? getFirstName(userDisplayName) : getFirstName(botNameDraft);
  const currentLangLabel = SUPPORTED_LANGUAGES[language]?.[0] || language;

  const railContent = (
    <div className="space-y-5">
      {/* Identity & Voice Studio Card */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <UserCircle2 className="w-3.5 h-3.5 text-brand" />
            <span>Assistant identity</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {isPersonalAvatar ? 'My avatar' : 'Default'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowAvatarModal(true)}
          className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
        >
          <AssistantAvatar
            size="sm"
            name={shortName}
            src={activeAvatarSrc}
            failed={avatarFailed}
            onError={() => setAvatarFailed(true)}
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {isPersonalAvatar ? `${userDisplayName}` : 'Default assistant'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {`${gender === 'female' ? 'Female' : 'Male'} voice · Customize avatar`}
            </div>
          </div>
          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <div className="flex items-center gap-1.5">
          {(['female', 'male'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                stopAll();
                setGender(g);
                setSpecificVoice('');
                void onSaveBotPrefs({ voiceGender: g });
              }}
              className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                gender === g && !specificVoice
                  ? 'btn-brand border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {g === 'female' ? 'Female voice' : 'Male voice'}
            </button>
          ))}
        </div>
      </div>

      {/* AI Mode */}
      <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
          <Zap className="w-3.5 h-3.5 text-brand" />
          <span>Response mode</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {AI_MODE_OPTIONS.map((opt) => {
            const unlocked = allowedModes.includes(opt.id);
            const active = aiMode === opt.id && unlocked;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (!unlocked) {
                    onToast(`${opt.label} mode requires the ${opt.minPlan} plan. Open My account to upgrade.`);
                    onGoUpgrade();
                    return;
                  }
                  setAiMode(opt.id);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'border-brand bg-brand-soft text-slate-900 dark:text-slate-50'
                    : unlocked
                    ? 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                    : 'border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <span>{opt.label}</span>
                    {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {unlocked ? opt.hint : `Included in ${opt.minPlan}`}
                  </div>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* AI Specialist Bots */}
      <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-brand" />
            <span>AI Specialist Bot</span>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {AI_SPECIALISTS.map((sp) => {
            const unlocked = allowedSpecialists.includes(sp.id);
            const active = activeSpecialistMeta.id === sp.id;
            const planLabel = sp.minPlan === 'enterprise' ? 'Enterprise' : sp.minPlan === 'growth' ? 'Growth' : 'Starter';
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  if (!unlocked) {
                    onToast(`${sp.name} bot requires the ${planLabel} plan. Open My account to upgrade.`);
                    onGoUpgrade();
                    return;
                  }
                  setSpecialist(sp.id);
                  onToast(`Switched to ${sp.name}.`);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'border-brand bg-brand-soft text-slate-900 dark:text-slate-50'
                    : unlocked
                    ? 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                    : 'border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <span className="truncate">{sp.name}</span>
                    {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {unlocked ? sp.shortDesc : `Included in ${planLabel}`}
                  </div>
                </div>
                {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Context Controls */}
      <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Conversation context</div>
        <label className="block space-y-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Employee record
          <select
            value={selectedEmpId}
            onChange={(e) => {
              stopAll();
              setSelectedEmpId(e.target.value);
              setTurns([]);
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="">General HR (all policies)</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.role}
              </option>
            ))}
          </select>
        </label>

        {activeEmployee && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 p-3 space-y-2 border border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{activeEmployee.name}</div>
              <button
                type="button"
                onClick={() => {
                  stopAll();
                  setSelectedEmpId('');
                  setTurns([]);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer shrink-0"
              >
                Clear
              </button>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeEmployee.dept} · <span className="font-mono-num">{activeEmployee.leaveBalance}</span> leave days left
            </div>
            {empOnboarding.total > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Onboarding</span>
                  <span className="font-mono-num">
                    {empOnboarding.done}/{empOnboarding.total} ({empOnboarding.pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${empOnboarding.pct}%`, backgroundColor: 'var(--brand)' }}
                  />
                </div>
              </div>
            )}
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono-num">{empLeaves.length}</span> logged leave record{empLeaves.length === 1 ? '' : 's'}
            </div>
          </div>
        )}

        <label className="block space-y-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Language
          <select
            value={language}
            onChange={(e) => {
              stopAll();
              const val = e.target.value;
              setLanguage(val);
              setSpecificVoice('');
              void onSaveBotPrefs({ defaultLanguage: val });
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            {Object.entries(SUPPORTED_LANGUAGES).map(([code, [label]]) => (
              <option key={code} value={code}>
                {label} ({code})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Knowledge Base Policies */}
      <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <BookOpen className="w-3.5 h-3.5 text-brand" />
            <span>Grounded policies</span>
          </div>
          <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">{policies.length}</span>
        </div>

        {policies.length > 4 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={policySearch}
              onChange={(e) => setPolicySearch(e.target.value)}
              placeholder="Find a policy..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 pr-0.5">
          {filteredPolicies.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
              {policies.length === 0 ? 'Add policies to ground answers.' : 'No matching policies.'}
            </p>
          ) : (
            filteredPolicies.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setShowMobileRail(false);
                  if (mode === 'voice') setMode('chat');
                  void ask(`Summarize our "${p.title}" policy in plain, practical bullet points.`);
                }}
                className="w-full py-2 text-left flex items-center justify-between gap-2 group cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-200 group-hover:text-brand truncate">
                    {p.title}
                  </div>
                  {p.category && (
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{p.category}</div>
                  )}
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-brand shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>

      {/* Persona & Voice */}
      <details className="pt-4 border-t border-slate-100 dark:border-slate-800 group">
        <summary className="text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer flex items-center justify-between list-none">
          <span>Assistant persona & voice</span>
          <span className="text-[11px] font-normal text-slate-400 group-open:hidden">Edit</span>
          <span className="text-[11px] font-normal text-slate-400 hidden group-open:inline">Hide</span>
        </summary>
        <div className="mt-3 space-y-2.5">
          <input
            aria-label="Assistant name"
            value={botNameDraft}
            onChange={(e) => setBotNameDraft(e.target.value)}
            maxLength={100}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
          <div className="flex flex-wrap gap-1">
            {PERSONA_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setPersonaDraft(preset.text)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                  personaDraft === preset.text
                    ? 'border-brand bg-brand-soft text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Assistant instructions"
            rows={3}
            value={personaDraft}
            onChange={(e) => setPersonaDraft(e.target.value)}
            maxLength={1000}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => {
              const nextName = botNameDraft.trim() || 'Asha, your HR assistant';
              const nextPersona = personaDraft.trim() || 'Be warm, clear, and concise.';
              setBotNameDraft(nextName);
              setPersonaDraft(nextPersona);
              void onSaveBotPrefs({ botName: nextName, botPersona: nextPersona });
            }}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Save persona
          </button>
        </div>
      </details>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_296px] gap-4 items-start">
      {/* Main Studio Canvas */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col min-h-[600px] lg:h-[calc(100vh-128px)] lg:max-h-[820px] overflow-hidden">
        {/* Studio Header */}
        <header className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowAvatarModal(true)}
              title="Customize your AI avatar & voice"
              className="rounded-full cursor-pointer shrink-0"
            >
              <AssistantAvatar
                size="md"
                name={shortName}
                src={activeAvatarSrc}
                failed={avatarFailed}
                onError={() => setAvatarFailed(true)}
                ring={thinking || speaking || listening}
              />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                {activeDisplayTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {policies.length} policies · {currentLangLabel} · {gender === 'female' ? 'Female' : 'Male'} voice · {statusText}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAvatarModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-brand text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <UserCircle2 className="w-3.5 h-3.5 text-brand" />
              {isPersonalAvatar ? 'My avatar' : 'Create avatar'}
            </button>
            {turns.length > 0 && (
              <>
                <button
                  type="button"
                  title="Export conversation"
                  onClick={handleExportTranscript}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Export conversation"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Start a new chat"
                  onClick={() => {
                    stopAll();
                    setTurns([]);
                    setLiveTranscript('');
                  }}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="New conversation"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowMobileRail((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Toggle assistant settings"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-0.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'chat', label: 'Chat', icon: MessageSquare },
                  { id: 'avatar', label: 'Avatar', icon: Volume2 },
                  { id: 'voice', label: 'Voice', icon: Mic },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    stopAll();
                    setMode(id);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    mode === id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Mobile Settings Drawer */}
        {showMobileRail && (
          <div className="lg:hidden px-4 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 max-h-[55vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">Assistant settings</span>
              <button
                type="button"
                onClick={() => setShowMobileRail(false)}
                className="p-1 rounded text-slate-500 cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {railContent}
          </div>
        )}

        {/* Active Employee Banner (in chat mode when selected) */}
        {activeEmployee && mode === 'chat' && (
          <div className="px-4 sm:px-5 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-slate-600 dark:text-slate-300">
              <UserCheck className="w-3.5 h-3.5 text-brand shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{activeEmployee.name}</span>
              <span className="text-slate-400">·</span>
              <span className="truncate">{activeEmployee.role}</span>
              <span className="text-slate-400 hidden sm:inline">·</span>
              <span className="hidden sm:inline font-mono-num">{activeEmployee.leaveBalance}d leave</span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopAll();
                setSelectedEmpId('');
                setTurns([]);
              }}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 font-medium cursor-pointer whitespace-nowrap"
            >
              Switch to general
            </button>
          </div>
        )}

        {/* Voice / Avatar Interactive Stage */}
        {mode !== 'chat' && (
          <div
            className={`px-6 flex flex-col items-center justify-center gap-5 shrink-0 ${
              mode === 'voice'
                ? 'flex-1 py-8'
                : 'py-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
            }`}
          >
            {/* Concentric Animated Portrait Orb */}
            <div className="relative flex items-center justify-center w-44 h-44 sm:w-48 sm:h-48">
              {(listening || speaking || thinking) && (
                <>
                  <span
                    className={`absolute inset-4 rounded-full border-2 ${
                      speaking ? 'voice-ring-fast' : 'voice-ring'
                    }`}
                    style={{ borderColor: 'var(--brand)' }}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute inset-4 rounded-full border voice-ring-delay"
                    style={{ borderColor: 'var(--brand)' }}
                    aria-hidden="true"
                  />
                </>
              )}
              <div className="relative z-10 rounded-full p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <AssistantAvatar
                  size="xl"
                  name={shortName}
                  src={activeAvatarSrc}
                  failed={avatarFailed}
                  onError={() => setAvatarFailed(true)}
                  ring={listening || speaking || thinking}
                />
              </div>
            </div>

            {/* Audio Equalizer Waveform */}
            <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
              {EQ_HEIGHTS.map((h, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 rounded-full transition-opacity ${
                    speaking || listening ? 'eq-bar opacity-90' : 'eq-bar-idle opacity-30'
                  }`}
                  style={{
                    height: `${h}px`,
                    backgroundColor: 'var(--brand)',
                    animationDelay: EQ_DELAYS[idx],
                  }}
                />
              ))}
            </div>

            <div className="text-center space-y-1 max-w-md">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100" aria-live="polite">
                {listening
                  ? 'Listening — speak your question...'
                  : thinking
                  ? `${shortName} is drafting a reply...`
                  : speaking
                  ? `${shortName} is speaking...`
                  : `Ready to talk with ${shortName}`}
              </div>
              {liveTranscript && (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">“{liveTranscript}”</p>
              )}
              {mode === 'voice' && (
                <div className="pt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-h-40 overflow-y-auto px-2">
                  {latestTurn?.a ? (
                    <ChatMarkdown content={latestTurn.a} streaming={thinking} />
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Press Start conversation and ask about policies, leave balances, or onboarding steps.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Primary Voice Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={toggleVoice}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  listening || speaking
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'btn-brand'
                }`}
              >
                {listening || speaking ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {listening || speaking
                  ? 'Stop'
                  : mode === 'voice'
                  ? 'Start conversation'
                  : 'Speak a question'}
              </button>

              <select
                aria-label="Specific voice"
                value={specificVoice}
                onChange={(e) => setSpecificVoice(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200 max-w-[190px]"
              >
                <option value="">Automatic voice ({gender})</option>
                {matchingVoices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => speak(SUPPORTED_LANGUAGES[language]?.[1] || 'Hello, how can I help you?')}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Preview voice
              </button>
            </div>
          </div>
        )}

        {/* Chat Conversation Feed */}
        {mode !== 'voice' && (
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              ref={logRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 160);
              }}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6"
            >
              {turns.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center py-6 max-w-2xl mx-auto">
                  {mode === 'chat' && (
                    <div className="text-center space-y-3 mb-7">
                      <div className="inline-flex rounded-full p-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <AssistantAvatar
                          size="lg"
                          name={shortName}
                          src={activeAvatarSrc}
                          failed={avatarFailed}
                          onError={() => setAvatarFailed(true)}
                        />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                          {activeEmployee
                            ? `How can I help with ${activeEmployee.name}?`
                            : `What can I help you with today?`}
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                          Ask about {workspace.name} policies, leave requests, onboarding, or draft ready-to-send team messages.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2.5 w-full">
                    {starterCards.map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.title}
                          type="button"
                          onClick={() => void ask(card.prompt)}
                          className="assistant-card-hover text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer flex items-start gap-3 group"
                        >
                          <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0 mt-0.5">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-brand">
                              {card.title}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                              {card.prompt}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {policies.length > 0 && mode === 'chat' && (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Quick policy lookup:</span>
                      {policies.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => void ask(`Summarize our "${p.title}" policy clearly.`)}
                          className="text-slate-700 dark:text-slate-300 hover:text-brand underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700 hover:decoration-current transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {p.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                turns.map((turn, idx) => {
                  const isLast = idx === turns.length - 1;
                  const isStreamingThis = isLast && thinking;
                  const followUps = !thinking && isLast && turn.a ? buildFollowUps(turn, activeEmployee) : [];

                  return (
                    <div key={turn.id} className="space-y-4 chat-msg-enter">
                      {/* User message */}
                      <div className="flex justify-end">
                        <div className="max-w-[82%] space-y-1 flex flex-col items-end">
                          <div
                            dir="auto"
                            className="rounded-2xl rounded-br-sm px-4 py-2.5 text-sm text-white leading-relaxed"
                            style={{ backgroundColor: 'var(--brand)' }}
                          >
                            {turn.u}
                          </div>
                          <span className="text-[11px] font-mono-num text-slate-400 dark:text-slate-500 pr-1">
                            You · {turn.time}
                          </span>
                        </div>
                      </div>

                      {/* Assistant message */}
                      <div className="flex items-start gap-3">
                        <AssistantAvatar
                          size="sm"
                          name={shortName}
                          src={activeAvatarSrc}
                          failed={avatarFailed}
                          onError={() => setAvatarFailed(true)}
                          ring={isStreamingThis}
                        />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{shortName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{isStreamingThis ? 'Writing...' : turn.time}</span>
                          </div>

                          <div
                            dir="auto"
                            className="rounded-2xl rounded-tl-sm px-4 py-3 bg-slate-50 dark:bg-slate-800/75 border border-slate-100 dark:border-slate-800"
                          >
                            {turn.a ? (
                              <ChatMarkdown content={turn.a} streaming={isStreamingThis} />
                            ) : (
                              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-0.5">
                                <span>Checking policies</span>
                                <span className="stream-caret" aria-hidden="true" />
                              </div>
                            )}
                          </div>

                          {!isStreamingThis && turn.a && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => handleCopy(turn)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {copiedTurnId === turn.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                {copiedTurnId === turn.id ? 'Copied' : 'Copy'}
                              </button>
                              <button
                                type="button"
                                onClick={() => speak(turn.a, turn.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {speaking && speakingTurnId === turn.id ? <VolumeX className="w-3.5 h-3.5 text-brand" /> : <Volume2 className="w-3.5 h-3.5" />}
                                {speaking && speakingTurnId === turn.id ? 'Stop' : 'Listen'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(idx)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Regenerate
                              </button>
                              <span className="h-3 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
                              <button
                                type="button"
                                aria-label="Helpful reply"
                                aria-pressed={turn.feedback === 'up'}
                                onClick={() =>
                                  setTurns((prev) =>
                                    prev.map((t) =>
                                      t.id === turn.id ? { ...t, feedback: t.feedback === 'up' ? undefined : 'up' } : t
                                    )
                                  )
                                }
                                className={`p-1 rounded-md cursor-pointer ${
                                  turn.feedback === 'up'
                                    ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                }`}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Needs improvement"
                                aria-pressed={turn.feedback === 'down'}
                                onClick={() =>
                                  setTurns((prev) =>
                                    prev.map((t) =>
                                      t.id === turn.id ? { ...t, feedback: t.feedback === 'down' ? undefined : 'down' } : t
                                    )
                                  )
                                }
                                className={`p-1 rounded-md cursor-pointer ${
                                  turn.feedback === 'down'
                                    ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/50'
                                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                }`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {followUps.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1.5">
                              {followUps.map((fq) => (
                                <button
                                  key={fq}
                                  type="button"
                                  onClick={() => void ask(fq)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-brand hover:text-brand text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  {fq}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {showScrollBottom && (
              <button
                type="button"
                onClick={() => {
                  if (logRef.current) logRef.current.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
                }}
                aria-label="Scroll to latest message"
                className="absolute bottom-4 right-5 w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-brand cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Composer */}
        {mode !== 'voice' && (
          <form
            onSubmit={handleComposerSubmit}
            className="px-4 sm:px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 space-y-1.5"
          >
            <div className="flex items-end gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 focus-within:border-brand transition-colors">
              <button
                type="button"
                onClick={() => {
                  if (listening) {
                    stopAll();
                  } else {
                    liveRef.current = false;
                    startListen(true);
                  }
                }}
                title={listening ? 'Stop dictation' : 'Dictate question'}
                aria-label={listening ? 'Stop dictation' : 'Dictate question'}
                className={`p-2 rounded-lg shrink-0 transition-colors cursor-pointer ${
                  listening
                    ? 'bg-red-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                dir="auto"
                value={input}
                maxLength={2000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleComposerSubmit();
                  }
                }}
                placeholder={
                  listening
                    ? 'Listening to your voice...'
                    : activeEmployee
                    ? `Ask about ${activeEmployee.name}, leave, or policies...`
                    : `Message ${shortName}...`
                }
                className="flex-1 bg-transparent resize-none border-0 outline-none text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 py-1.5 max-h-[140px]"
              />

              {thinking ? (
                <button
                  type="button"
                  onClick={stopStreamingOnly}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="btn-brand px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 px-1">
              <span>Enter to send · Shift + Enter for new line</span>
              {input.length > 1400 && (
                <span className="font-mono-num">{input.length}/2000</span>
              )}
            </div>
          </form>
        )}
      </section>

      {/* Right Context & Controls Rail (Desktop) */}
      <aside className="hidden lg:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:sticky lg:top-0 max-h-[calc(100vh-128px)] overflow-y-auto">
        {railContent}
      </aside>

      <AvatarVoiceModal
        open={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
        userDisplayName={userDisplayName}
        userPhotoUrl={userPhotoUrl}
        userPriv={userPriv}
        voiceGender={gender}
        onChangeDefaultGender={(g) => {
          stopAll();
          setGender(g);
          setSpecificVoice('');
          void onSaveBotPrefs({ voiceGender: g });
        }}
        onPreviewDefaultVoice={(g) => {
          stopAll();
          speak(SUPPORTED_LANGUAGES[language]?.[1] || 'Hello, how can I help you?', null, g);
        }}
        onSaveAvatarPrefs={onSaveAvatarPrefs}
        onToast={onToast}
      />
    </div>
  );
}
