import {
  Copy,
  ExternalLink,
  Lock,
  Mail,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  evaluateInterviewApi,
  generateInterviewQuestionsApi,
  getElevenLabsStatusApi,
  listElevenLabsVoicesApi,
} from '../../services/api';
import {
  createInterview,
  DEFAULT_INTERVIEW_SETTINGS,
  deleteInterview,
  saveInterviewSettings,
  syncInterviewFromSession,
  syncInterviewFromSessionDetailed,
  updateInterviewRecord,
} from '../../services/firestoreService';
import {
  DEPARTMENTS,
  formatInterviewRecommendation,
  generateInterviewToken,
  INTERVIEW_ROLE_PRESETS,
  JOB_LEVELS,
  PLAN_CONFIGS,
  SUPPORTED_LANGUAGES,
  type Candidate,
  type CandidateStage,
  type Department,
  type ElevenLabsVoice,
  type Employee,
  type InterviewFocus,
  type InterviewQuestion,
  type InterviewRecord,
  type InterviewSettings,
  type Job,
  type JobLevel,
  type Workspace,
} from '../../types';
import { formatCallDuration, speakWithFallback } from '../../utils/callAudio';
import { copyToClipboardSafe } from '../../utils/emailLinks';
import { CandidateInterviewRoom } from '../CandidateInterviewRoom';
import { InterviewInviteEmailModal } from '../InterviewInviteEmailModal';
import { InterviewScorecardModal } from '../InterviewScorecardModal';

interface InterviewsViewProps {
  workspace: Workspace;
  currentUid: string;
  actorName: string;
  isAdmin: boolean;
  isPlatformAdmin: boolean;
  jobs: Job[];
  candidates: Candidate[];
  employees?: Employee[];
  interviews: InterviewRecord[];
  interviewSettings: InterviewSettings | null;
  prefillCandidateId?: string;
  onClearPrefill?: () => void;
  onMoveCandidateStage: (candidate: Candidate, stage: CandidateStage) => Promise<void>;
  onHireCandidate: (emp: Omit<Employee, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onShowText: (title: string, text: string, mailto?: string) => void;
  onGoUpgrade: () => void;
  onToast: (msg: string) => void;
}

type TabKey = 'list' | 'compare' | 'create' | 'settings';
type StatusFilter = 'all' | 'completed' | 'waiting' | 'strong_hire';

const COMPETENCIES: Array<InterviewQuestion['competency']> = [
  'Role Fit',
  'Communication',
  'Problem Solving',
  'Culture Alignment',
];

function buildShareUrl(token: string): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}?interview=${encodeURIComponent(token)}`;
}

function recClass(rec?: string): string {
  if (rec === 'Strong Hire') return 'text-emerald-700 dark:text-emerald-400 font-semibold';
  if (rec === 'Hire') return 'text-teal-700 dark:text-teal-400 font-semibold';
  if (rec === 'Maybe') return 'text-amber-700 dark:text-amber-400 font-semibold';
  if (rec === 'Pass') return 'text-rose-700 dark:text-rose-400 font-semibold';
  return 'text-slate-500 dark:text-slate-400';
}

export function InterviewsView({
  workspace,
  currentUid,
  actorName,
  isAdmin,
  isPlatformAdmin,
  jobs,
  candidates,
  employees = [],
  interviews,
  interviewSettings,
  prefillCandidateId,
  onClearPrefill,
  onMoveCandidateStage,
  onHireCandidate,
  onShowText,
  onGoUpgrade,
  onToast,
}: InterviewsViewProps) {
  const effectiveSettings = interviewSettings || DEFAULT_INTERVIEW_SETTINGS;
  const planCfg = PLAN_CONFIGS[workspace.plan];
  const interviewLimit = isPlatformAdmin ? 9999 : planCfg.limits.aiInterviews;
  const canCompare = isPlatformAdmin || planCfg.aiInterviewCompare;

  const [tab, setTab] = useState<TabKey>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [compareRole, setCompareRole] = useState<string>('all');
  const [selectedId, setSelectedId] = useState('');
  const [inviteInterview, setInviteInterview] = useState<InterviewRecord | null>(null);
  const [previewToken, setPreviewToken] = useState('');
  const [previewInterviewId, setPreviewInterviewId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [syncing, setSyncing] = useState(false);

  // Voice catalog (optional ElevenLabs upgrade)
  const [elevenConfigured, setElevenConfigured] = useState(false);
  const [voices, setVoices] = useState<ElevenLabsVoice[]>([]);

  // Create form state
  const [selectedCandId, setSelectedCandId] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('Software Engineer');
  const [dept, setDept] = useState<Department>('Engineering');
  const [level, setLevel] = useState<JobLevel>('Senior');
  const [skills, setSkills] = useState('TypeScript, React, APIs, System Design');
  const [focus, setFocus] = useState<InterviewFocus>(effectiveSettings.defaultFocus);
  const [qCount, setQCount] = useState<3 | 5 | 7>(effectiveSettings.defaultQuestionCount);
  const [language, setLanguage] = useState(workspace.defaultLanguage || 'en-US');
  const [enableFollowUps, setEnableFollowUps] = useState(effectiveSettings.enableFollowUps);
  const [questions, setQuestions] = useState<InterviewQuestion[]>(INTERVIEW_ROLE_PRESETS[0].questions);
  const [generatingQs, setGeneratingQs] = useState(false);
  const [creating, setCreating] = useState(false);

  // Settings form state
  const [setInterviewerName, setSetInterviewerName] = useState(effectiveSettings.interviewerName);
  const [setGreeting, setSetGreeting] = useState(effectiveSettings.greeting);
  const [setDefaultFocus, setSetDefaultFocus] = useState<InterviewFocus>(effectiveSettings.defaultFocus);
  const [setDefaultCount, setSetDefaultCount] = useState<3 | 5 | 7>(effectiveSettings.defaultQuestionCount);
  const [setFollowUps, setSetFollowUps] = useState(effectiveSettings.enableFollowUps);
  const [setVoiceId, setSetVoiceId] = useState(effectiveSettings.voiceId || '');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSetInterviewerName(effectiveSettings.interviewerName);
    setSetGreeting(effectiveSettings.greeting);
    setSetDefaultFocus(effectiveSettings.defaultFocus);
    setSetDefaultCount(effectiveSettings.defaultQuestionCount);
    setSetFollowUps(effectiveSettings.enableFollowUps);
    setSetVoiceId(effectiveSettings.voiceId || '');
  }, [
    effectiveSettings.interviewerName,
    effectiveSettings.greeting,
    effectiveSettings.defaultFocus,
    effectiveSettings.defaultQuestionCount,
    effectiveSettings.enableFollowUps,
    effectiveSettings.voiceId,
  ]);

  // Check optional ElevenLabs voice catalog
  useEffect(() => {
    let active = true;
    void getElevenLabsStatusApi()
      .then(async (status) => {
        if (!active) return;
        setElevenConfigured(status.configured);
        if (status.configured) {
          const catalog = await listElevenLabsVoicesApi().catch(() => ({ configured: true, voices: [] }));
          if (active && Array.isArray(catalog.voices)) setVoices(catalog.voices);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Prefill from Recruitment view when user clicks "AI Interview" on a candidate
  useEffect(() => {
    if (!prefillCandidateId) return;
    const cand = candidates.find((c) => c.id === prefillCandidateId);
    if (cand) {
      setSelectedCandId(cand.id);
      setCandidateName(cand.name);
      setCandidateEmail(cand.email || '');
      if (cand.jobId) {
        const job = jobs.find((j) => j.id === cand.jobId);
        if (job) {
          setSelectedJobId(job.id);
          setJobTitle(job.title);
          setDept(job.dept);
          setLevel(job.level);
          setSkills(job.skills || '');
        }
      }
      setTab('create');
    }
    onClearPrefill?.();
  }, [prefillCandidateId, candidates, jobs, onClearPrefill]);

  // Auto-sync pending/in-progress sessions on mount, tab focus, and gently every 8s while waiting
  const pendingRef = React.useRef<InterviewRecord[]>([]);
  pendingRef.current = interviews.filter((i) => i.status !== 'completed' || !i.scorecard);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    let running = false;

    const runSync = async () => {
      if (cancelled || running) return;
      const list = pendingRef.current.slice(0, 40);
      if (list.length === 0) return;
      running = true;
      try {
        for (const iv of list) {
          if (cancelled) break;
          await syncInterviewFromSessionDetailed(workspace.id, iv);
        }
      } finally {
        running = false;
      }
    };

    void runSync();
    const timer = window.setInterval(() => {
      if (!document.hidden && pendingRef.current.length > 0) {
        void runSync();
      }
    }, 8000);
    const onFocus = () => void runSync();
    const onVis = () => {
      if (!document.hidden) void runSync();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isAdmin, workspace.id, interviews.length]);

  const handleManualSync = async () => {
    if (!isAdmin) {
      onToast('Only workspace admins can sync new interview submissions.');
      return;
    }
    setSyncing(true);
    try {
      const pending = interviews.filter((i) => i.status !== 'completed' || !i.scorecard);
      const targets = (pending.length > 0 ? pending : interviews).slice(0, 40);
      let updated = 0;
      let firstError = '';
      for (const iv of targets) {
        const res = await syncInterviewFromSessionDetailed(workspace.id, iv);
        if (res.updated) updated += 1;
        if (!firstError && res.error) firstError = res.error;
      }
      if (updated > 0) {
        onToast(`Synced ${updated} new interview submission${updated === 1 ? '' : 's'}.`);
      } else if (firstError) {
        onToast(`Sync error: ${firstError}`);
      } else if (pending.length > 0) {
        onToast('No completed submissions yet for your pending interview links.');
      } else {
        onToast('All interviews are up to date.');
      }
    } finally {
      setSyncing(false);
    }
  };

  // KPI metrics
  const metrics = useMemo(() => {
    const completed = interviews.filter((i) => i.status === 'completed');
    const scored = completed.filter((i) => typeof i.overallScore === 'number');
    const avgScore = scored.length
      ? Math.round(scored.reduce((acc, i) => acc + (i.overallScore || 0), 0) / scored.length)
      : 0;
    const strongHires = completed.filter((i) => i.recommendation === 'Strong Hire').length;
    const minutesSaved = completed.length * 25;
    return {
      total: interviews.length,
      completed: completed.length,
      avgScore,
      strongHires,
      minutesSaved,
    };
  }, [interviews]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((iv) => {
      if (statusFilter === 'completed' && iv.status !== 'completed') return false;
      if (statusFilter === 'waiting' && iv.status === 'completed') return false;
      if (statusFilter === 'strong_hire' && iv.recommendation !== 'Strong Hire') return false;
      if (!q) return true;
      return `${iv.candidateName} ${iv.jobTitle} ${iv.dept} ${formatInterviewRecommendation(iv.recommendation)}`.toLowerCase().includes(q);
    });
  }, [interviews, search, statusFilter]);

  const compareRoles = useMemo(() => {
    const set = new Set<string>();
    interviews.filter((i) => i.status === 'completed' && i.scorecard).forEach((i) => set.add(i.jobTitle));
    return Array.from(set).sort();
  }, [interviews]);

  const rankedForCompare = useMemo(() => {
    return interviews
      .filter(
        (i) =>
          i.status === 'completed' &&
          Boolean(i.scorecard) &&
          (compareRole === 'all' || i.jobTitle === compareRole)
      )
      .sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0));
  }, [interviews, compareRole]);

  const selectedInterview = useMemo(
    () => interviews.find((i) => i.id === selectedId) || null,
    [interviews, selectedId]
  );

  const handleCopyLink = (token: string) => {
    const url = buildShareUrl(token);
    void copyToClipboardSafe(url).then((ok) => {
      if (ok) {
        onToast('Shareable interview link copied.');
      } else {
        onShowText('Shareable Interview Link', url);
      }
    });
  };

  const applyPreset = (presetId: string) => {
    const preset = INTERVIEW_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedJobId('');
    setJobTitle(preset.label);
    setDept(preset.dept);
    setLevel(preset.level);
    setFocus(preset.focus);
    setSkills(preset.skills);
    setQuestions(preset.questions.map((q) => ({ ...q })));
  };

  const handlePickJob = (jobId: string) => {
    setSelectedJobId(jobId);
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;
    setJobTitle(job.title);
    setDept(job.dept);
    setLevel(job.level);
    setSkills(job.skills || '');
  };

  const handlePickCandidate = (candId: string) => {
    setSelectedCandId(candId);
    setSelectedEmpId('');
    const cand = candidates.find((c) => c.id === candId);
    if (!cand) return;
    setCandidateName(cand.name);
    setCandidateEmail(cand.email || '');
    if (cand.jobId) handlePickJob(cand.jobId);
  };

  const handlePickEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    setSelectedCandId('');
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    setCandidateName(emp.name);
    setCandidateEmail(emp.email || '');
    if (emp.role) setJobTitle(emp.role);
    if (emp.dept) setDept(emp.dept);
  };

  const handleGenerateQuestions = async () => {
    if (!jobTitle.trim()) {
      onToast('Enter a job title first.');
      return;
    }
    setGeneratingQs(true);
    try {
      const selectedJob = jobs.find((j) => j.id === selectedJobId);
      const { questions: generated } = await generateInterviewQuestionsApi({
        company: workspace.name,
        jobTitle: jobTitle.trim(),
        dept,
        level,
        skills,
        jd: selectedJob?.jd,
        focus,
        count: qCount,
        language,
      });
      setQuestions(generated);
      onToast(`Generated ${generated.length} tailored questions.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not generate questions right now.');
    } finally {
      setGeneratingQs(false);
    }
  };

  const handleCreateInterview = async (openPreview: boolean) => {
    if (!isAdmin) {
      onToast('Only workspace admins can create interviews.');
      return;
    }
    if (interviews.length >= interviewLimit) {
      onToast(`Your ${planCfg.name} plan includes up to ${interviewLimit} AI interviews. Upgrade to unlock more.`);
      onGoUpgrade();
      return;
    }
    const cleanName = candidateName.trim() || (openPreview ? `${actorName} (Preview)` : '');
    if (!cleanName) {
      onToast('Enter the candidate name or pick one from Recruitment.');
      return;
    }
    const validQuestions = questions.filter((q) => q.text.trim().length > 0);
    if (validQuestions.length === 0) {
      onToast('Add at least one interview question.');
      return;
    }

    setCreating(true);
    try {
      const token = generateInterviewToken();
      const chosenVoice = voices.find((v) => v.voiceId === effectiveSettings.voiceId);
      const id = await createInterview({
        workspace,
        actorUid: currentUid,
        actorName,
        token,
        jobId: selectedJobId || undefined,
        jobTitle: jobTitle.trim(),
        jobLevel: level,
        dept,
        candidateId: selectedCandId || undefined,
        candidateName: cleanName,
        candidateEmail: candidateEmail.trim() || undefined,
        interviewerName: effectiveSettings.interviewerName,
        greeting: effectiveSettings.greeting,
        focus,
        language,
        voiceId: effectiveSettings.voiceId,
        voiceName: chosenVoice?.name || effectiveSettings.voiceName,
        enableFollowUps,
        isPreview: openPreview,
        questions: validQuestions.map((q, i) => ({ ...q, id: q.id || `q${i + 1}` })),
      });

      if (openPreview) {
        setPreviewInterviewId(id);
        setPreviewToken(token);
      } else {
        const cleanQuestions = validQuestions.map((q, i) => ({ ...q, id: q.id || `q${i + 1}` }));
        void copyToClipboardSafe(buildShareUrl(token));
        setInviteInterview({
          id,
          token,
          jobId: selectedJobId || undefined,
          jobTitle: jobTitle.trim(),
          jobLevel: level,
          dept,
          candidateId: selectedCandId || undefined,
          candidateName: cleanName,
          candidateEmail: candidateEmail.trim() || undefined,
          interviewerName: effectiveSettings.interviewerName,
          greeting: effectiveSettings.greeting,
          focus,
          language,
          voiceId: effectiveSettings.voiceId,
          voiceName: chosenVoice?.name || effectiveSettings.voiceName,
          enableFollowUps,
          isPreview: false,
          status: 'invited',
          questions: cleanQuestions,
          answers: [],
          tabSwitches: 0,
          durationSec: 0,
          createdBy: currentUid,
        });
        setCandidateName('');
        setCandidateEmail('');
        setSelectedCandId('');
        setSelectedEmpId('');
        setTab('list');
        onToast('Interview link created and copied. Ready to email.');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create interview.');
    } finally {
      setCreating(false);
    }
  };

  const handleReEvaluate = async (iv: InterviewRecord) => {
    if (!iv.answers.length) return;
    setBusyId(iv.id);
    try {
      const { scorecard } = await evaluateInterviewApi({
        token: iv.token,
        company: workspace.name,
        jobTitle: iv.jobTitle,
        dept: iv.dept,
        level: iv.jobLevel,
        focus: iv.focus,
        candidateName: iv.candidateName,
        tabSwitches: iv.tabSwitches,
        durationSec: iv.durationSec,
        questions: iv.questions.map((q) => ({ id: q.id, text: q.text, competency: q.competency })),
        answers: iv.answers,
      });
      await updateInterviewRecord(workspace.id, iv.id, { scorecard, status: 'completed', completed: true });
      onToast(`Scorecard updated: ${scorecard.overallScore}/100 · ${formatInterviewRecommendation(scorecard.recommendation)}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not re-evaluate interview.');
    } finally {
      setBusyId('');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const chosen = voices.find((v) => v.voiceId === setVoiceId);
      await saveInterviewSettings(workspace.id, currentUid, {
        interviewerName: setInterviewerName.trim() || DEFAULT_INTERVIEW_SETTINGS.interviewerName,
        greeting: setGreeting.trim() || DEFAULT_INTERVIEW_SETTINGS.greeting,
        defaultFocus: setDefaultFocus,
        defaultQuestionCount: setDefaultCount,
        enableFollowUps: setFollowUps,
        voiceId: setVoiceId || undefined,
        voiceName: chosen?.name,
      });
      onToast('Interview voice & defaults saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const copyOutreachEmail = (iv: InterviewRecord, kind: 'Next Round' | 'Rejection') => {
    const subject =
      kind === 'Next Round'
        ? `Next steps for ${iv.jobTitle} at ${workspace.name}`
        : `Update on your ${iv.jobTitle} application at ${workspace.name}`;
    const body =
      kind === 'Next Round'
        ? `Hi ${iv.candidateName},\n\nThank you for completing your initial interview for the ${iv.jobTitle} role at ${workspace.name}. Our team was impressed with your background and would love to invite you to the next round with our hiring manager.\n\nPlease reply with a couple of times that work well for you this week.\n\nBest regards,\n${actorName}\n${workspace.name}`
        : `Hi ${iv.candidateName},\n\nThank you for taking the time to interview for the ${iv.jobTitle} role at ${workspace.name}. While we enjoyed learning about your experience, we have decided to move forward with other candidates whose background more closely matches our current needs.\n\nWe wish you every success in your search.\n\nWarm regards,\n${actorName}\n${workspace.name}`;
    onShowText(subject, body, iv.candidateEmail || undefined);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Interviews
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Send shareable voice interview links with zero phone setup—candidates finish on any device and you get scored hiring reports.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleManualSync()}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync results
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('create')}
              className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New interview link
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {[
          {
            label: 'Total interviews',
            value: `${metrics.total}${isPlatformAdmin ? '' : ` / ${interviewLimit}`}`,
          },
          { label: 'Completed', value: String(metrics.completed) },
          { label: 'Average score', value: metrics.completed ? `${metrics.avgScore}/100` : '—' },
          { label: 'Strong hires', value: String(metrics.strongHires) },
          {
            label: 'Time saved',
            value: metrics.minutesSaved >= 60 ? `${(metrics.minutesSaved / 60).toFixed(1)} hrs` : `${metrics.minutesSaved} min`,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="px-5 py-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="font-mono-num text-xl font-semibold text-slate-900 dark:text-slate-50 mt-1">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
          {(
            [
              { id: 'list', label: 'All interviews' },
              { id: 'compare', label: canCompare ? 'Compare & rank' : 'Compare & rank (Growth)' },
              { id: 'create', label: 'Create link' },
              { id: 'settings', label: 'Voice & defaults' },
            ] as Array<{ id: TabKey; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Voice engine · {elevenConfigured ? 'ElevenLabs HD active' : 'Built-in browser voice ready'}
        </div>
      </div>

      {/* TAB 1: LIST */}
      {tab === 'list' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidate, role, department..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'completed', label: 'Completed' },
                  { id: 'waiting', label: 'Waiting' },
                  { id: 'strong_hire', label: 'Strong Hire' },
                ] as Array<{ id: StatusFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                    statusFilter === f.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredList.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-3 max-w-md mx-auto">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {interviews.length === 0 ? 'No AI interviews created yet' : 'No matching interviews'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {interviews.length === 0
                  ? 'Generate role-specific questions, copy a one-tap link for any candidate, or run a live preview yourself in seconds.'
                  : 'Try adjusting your search query or status filter.'}
              </p>
              {isAdmin && interviews.length === 0 && (
                <div className="pt-2 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Create first interview
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3">Candidate</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Score</th>
                    <th className="px-5 py-3">Recommendation</th>
                    <th className="px-5 py-3 text-right">Duration</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filteredList.map((iv) => (
                    <tr
                      key={iv.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {iv.candidateName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {iv.candidateEmail || 'No email'}
                          {iv.isPreview ? ' · Preview' : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="text-slate-800 dark:text-slate-200">{iv.jobTitle}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {iv.jobLevel} · {iv.dept}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 capitalize">
                        {iv.status.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {typeof iv.overallScore === 'number' ? `${iv.overallScore}` : '—'}
                      </td>
                      <td className={`px-5 py-3.5 text-xs ${recClass(iv.recommendation)}`}>
                        {formatInterviewRecommendation(iv.recommendation)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-num text-xs text-slate-500 dark:text-slate-400">
                        {iv.durationSec > 0 ? formatCallDuration(iv.durationSec) : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedId(iv.id)}
                            className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            {iv.scorecard ? 'Scorecard' : 'Details'}
                          </button>
                          <button
                            type="button"
                            title="Send interview link by email"
                            aria-label={`Send invite email to ${iv.candidateName}`}
                            onClick={() => setInviteInterview(iv)}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Copy shareable link"
                            aria-label={`Copy interview link for ${iv.candidateName}`}
                            onClick={() => handleCopyLink(iv.token)}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {iv.status !== 'completed' && (
                            <button
                              type="button"
                              title="Preview live as candidate"
                              onClick={() => {
                                setPreviewInterviewId(iv.id);
                                setPreviewToken(iv.token);
                              }}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              title="Delete interview"
                              onClick={() =>
                                void deleteInterview(workspace.id, iv.id, iv.token).then(
                                  () => onToast('Interview deleted.'),
                                  (err) => onToast(err instanceof Error ? err.message : 'Delete failed.')
                                )
                              }
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: COMPARE & RANK MATRIX */}
      {tab === 'compare' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {!canCompare ? (
            <div className="p-10 text-center space-y-4 max-w-lg mx-auto">
              <Lock className="w-9 h-9 mx-auto text-slate-400" />
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Side-by-Side Candidate Ranking Matrix
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Compare every completed candidate head-to-head on Role Fit, Communication, Problem Solving, Culture Alignment, and integrity signals—included on Growth and Enterprise plans.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoUpgrade}
                className="btn-brand px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
              >
                Upgrade to unlock ranking
              </button>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Head-to-head candidate leaderboard
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ranked automatically from structured AI interview scorecards.
                  </p>
                </div>
                <select
                  value={compareRole}
                  onChange={(e) => setCompareRole(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All roles ({interviews.filter((i) => i.scorecard).length})</option>
                  {compareRoles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              {rankedForCompare.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                    Complete at least one interview to see rankings here.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Every candidate scored for a role is ranked automatically with competency breakdowns.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="px-5 py-3">Rank</th>
                        <th className="px-5 py-3">Candidate</th>
                        <th className="px-5 py-3 text-right">Overall</th>
                        <th className="px-5 py-3 text-right">Role Fit</th>
                        <th className="px-5 py-3 text-right">Comm.</th>
                        <th className="px-5 py-3 text-right">Problem</th>
                        <th className="px-5 py-3 text-right">Culture</th>
                        <th className="px-5 py-3 text-right">Tab Switches</th>
                        <th className="px-5 py-3">Verdict</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                      {rankedForCompare.map((iv, idx) => (
                        <tr key={iv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3.5 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                            #{idx + 1}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{iv.candidateName}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{iv.jobTitle}</div>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-50">
                            {iv.overallScore}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-xs">
                            {iv.scorecard?.competencies.roleFit}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-xs">
                            {iv.scorecard?.competencies.communication}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-xs">
                            {iv.scorecard?.competencies.problemSolving}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-xs">
                            {iv.scorecard?.competencies.cultureAlignment}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-xs text-slate-500 dark:text-slate-400">
                            {iv.tabSwitches}
                          </td>
                          <td className={`px-5 py-3.5 text-xs ${recClass(iv.recommendation)}`}>
                            {formatInterviewRecommendation(iv.recommendation)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedId(iv.id)}
                              className="text-xs font-medium text-brand hover:underline cursor-pointer whitespace-nowrap"
                            >
                              Open report
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 3: CREATE NEW INTERVIEW LINK */}
      {tab === 'create' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Setup Form */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                1. Candidate & role details
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No phone numbers or carrier verification required—generate a link any candidate can open instantly.
              </p>
            </div>

            {(candidates.length > 0 || employees.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {candidates.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Link existing candidate
                    </span>
                    <select
                      value={selectedCandId}
                      onChange={(e) => handlePickCandidate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="">Select candidate...</option>
                      {candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.stage})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {employees.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Or existing employee
                    </span>
                    <select
                      value={selectedEmpId}
                      onChange={(e) => handlePickEmployee(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="">Select employee...</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.role})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Candidate name *</span>
                <input
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Email (optional)</span>
                <input
                  type="email"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                  placeholder="priya@example.com"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">Quick role presets</span>
              <div className="flex flex-wrap gap-1.5">
                {INTERVIEW_ROLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                      jobTitle === p.label
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {jobs.length > 0 && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Or load from open jobs
                </span>
                <select
                  value={selectedJobId}
                  onChange={(e) => handlePickJob(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">Select open job...</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.level} · {j.dept})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Job title *</span>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Department</span>
                <select
                  value={dept}
                  onChange={(e) => setDept(e.target.value as Department)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Seniority</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as JobLevel)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {JOB_LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Focus</span>
                <select
                  value={focus}
                  onChange={(e) => setFocus(e.target.value as InterviewFocus)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value="balanced">Balanced</option>
                  <option value="technical">Technical</option>
                  <option value="behavioral">Behavioral</option>
                  <option value="leadership">Leadership</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Questions</span>
                <select
                  value={qCount}
                  onChange={(e) => setQCount(Number(e.target.value) as 3 | 5 | 7)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  <option value={3}>3 (~5m)</option>
                  <option value={5}>5 (~10m)</option>
                  <option value={7}>7 (~14m)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
                >
                  {Object.entries(SUPPORTED_LANGUAGES).slice(0, 14).map(([code, [label]]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Key skills to test</span>
              <input
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="React, API design, negotiation..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enableFollowUps}
                onChange={(e) => setEnableFollowUps(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Ask smart follow-up questions if an answer is too brief</span>
            </label>
          </div>

          {/* Right: Rubric Question Builder */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  2. Structured interview questions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generate tailored questions with AI or customize every prompt before sharing.
                </p>
              </div>
              <button
                type="button"
                disabled={generatingQs}
                onClick={() => void handleGenerateQuestions()}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {generatingQs ? 'Generating...' : 'Generate with AI'}
              </button>
            </div>

            <div className="space-y-3">
              {questions.map((q, idx) => (
                <div
                  key={q.id || idx}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Q{idx + 1}
                      </span>
                      <select
                        value={q.competency}
                        onChange={(e) => {
                          const next = [...questions];
                          next[idx] = { ...q, competency: e.target.value as InterviewQuestion['competency'] };
                          setQuestions(next);
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                      >
                        {COMPETENCIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove question"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={q.text}
                    onChange={(e) => {
                      const next = [...questions];
                      next[idx] = { ...q, text: e.target.value };
                      setQuestions(next);
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}

              {questions.length < 10 && (
                <button
                  type="button"
                  onClick={() =>
                    setQuestions([
                      ...questions,
                      {
                        id: `q${Date.now().toString(36)}`,
                        text: '',
                        competency: COMPETENCIES[questions.length % COMPETENCIES.length],
                      },
                    ])
                  }
                  className="px-3.5 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add question
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
              <button
                type="button"
                disabled={creating || !isAdmin}
                onClick={() => void handleCreateInterview(true)}
                className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <ExternalLink className="w-4 h-4" />
                Preview live room
              </button>
              <button
                type="button"
                disabled={creating || !isAdmin}
                onClick={() => void handleCreateInterview(false)}
                className="btn-brand px-5 py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Mail className="w-4 h-4" />
                {creating ? 'Creating...' : 'Create & send invite'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: VOICE & DEFAULTS */}
      {tab === 'settings' && (
        <form
          onSubmit={(e) => void handleSaveSettings(e)}
          className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Interviewer voice & defaults
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Works instantly worldwide with built-in neural browser voice. If ELEVENLABS_API_KEY is configured in Settings &gt; Secrets, interviews automatically upgrade to studio HD voices.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Interviewer display name</span>
            <input
              value={setInterviewerName}
              onChange={(e) => setSetInterviewerName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Opening welcome greeting</span>
            <textarea
              rows={3}
              value={setGreeting}
              onChange={(e) => setSetGreeting(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Default interview focus</span>
              <select
                value={setDefaultFocus}
                onChange={(e) => setSetDefaultFocus(e.target.value as InterviewFocus)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="balanced">Balanced</option>
                <option value="technical">Technical</option>
                <option value="behavioral">Behavioral</option>
                <option value="leadership">Leadership</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Default question count</span>
              <select
                value={setDefaultCount}
                onChange={(e) => setSetDefaultCount(Number(e.target.value) as 3 | 5 | 7)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value={3}>3 questions</option>
                <option value={5}>5 questions</option>
                <option value={7}>7 questions</option>
              </select>
            </label>
          </div>

          {elevenConfigured && voices.length > 0 && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">ElevenLabs HD voice</span>
              <select
                value={setVoiceId}
                onChange={(e) => setSetVoiceId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Default warm voice</option>
                {voices.map((v) => (
                  <option key={v.voiceId} value={v.voiceId}>
                    {v.name} {v.accent ? `(${v.accent})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={setFollowUps}
              onChange={(e) => setSetFollowUps(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Enable adaptive follow-up questions by default</span>
          </label>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                void speakWithFallback(setGreeting, {
                  elevenLabsEnabled: elevenConfigured,
                  voiceId: setVoiceId || undefined,
                });
              }}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test voice
            </button>
            {isAdmin && (
              <button
                type="submit"
                disabled={savingSettings}
                className="btn-brand px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? 'Saving...' : 'Save defaults'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Scorecard Modal */}
      {selectedInterview && (
        <InterviewScorecardModal
          interview={selectedInterview}
          companyName={workspace.name}
          isAdmin={isAdmin}
          hasLinkedCandidate={Boolean(
            selectedInterview.candidateId && candidates.some((c) => c.id === selectedInterview.candidateId)
          )}
          busy={busyId === selectedInterview.id}
          onClose={() => setSelectedId('')}
          onSaveNotes={(notes) =>
            updateInterviewRecord(workspace.id, selectedInterview.id, { hrNotes: notes }).then(() =>
              onToast('Private notes saved.')
            )
          }
          onReEvaluate={() => handleReEvaluate(selectedInterview)}
          onMoveCandidateStage={async (stage) => {
            const cand = candidates.find((c) => c.id === selectedInterview.candidateId);
            if (!cand) return;
            await onMoveCandidateStage(cand, stage);
          }}
          onHireIntoPeople={async () => {
            await onHireCandidate({
              name: selectedInterview.candidateName,
              role: selectedInterview.jobTitle,
              dept: selectedInterview.dept,
              email: selectedInterview.candidateEmail,
              salary: 0,
              startDate: new Date().toLocaleDateString('en-CA'),
              status: 'Onboarding',
              leaveBalance: 20,
            });
            if (selectedInterview.candidateId) {
              const cand = candidates.find((c) => c.id === selectedInterview.candidateId);
              if (cand) await onMoveCandidateStage(cand, 'Hired');
            }
            onToast(`${selectedInterview.candidateName} added to Employees (Onboarding).`);
            setSelectedId('');
          }}
          onCopyInviteEmail={(kind) => copyOutreachEmail(selectedInterview, kind)}
        />
      )}

      {/* Fullscreen Preview as Candidate */}
      {previewToken && (
        <CandidateInterviewRoom
          token={previewToken}
          previewMode
          onExitPreview={() => {
            const doneId = previewInterviewId;
            setPreviewToken('');
            setPreviewInterviewId('');
            if (doneId) {
              const match = interviews.find((i) => i.id === doneId);
              if (match) void syncInterviewFromSession(workspace.id, match);
              setSelectedId(doneId);
              setTab('list');
            }
          }}
          onPreviewCompleted={async (data) => {
            if (!previewInterviewId) return;
            await updateInterviewRecord(workspace.id, previewInterviewId, {
              status: 'completed',
              answers: data.answers,
              tabSwitches: data.tabSwitches,
              durationSec: data.durationSec,
              scorecard: data.scorecard,
              completed: true,
            });
            onToast(`Interview scored: ${data.scorecard.overallScore}/100 · ${formatInterviewRecommendation(data.scorecard.recommendation)}`);
          }}
        />
      )}
      {/* Send Invite Email Modal (Gmail, Outlook, Default Email App, Copy Fallback) */}
      <InterviewInviteEmailModal
        open={Boolean(inviteInterview)}
        interview={
          inviteInterview
            ? interviews.find((i) => i.id === inviteInterview.id) || inviteInterview
            : null
        }
        companyName={workspace.name}
        senderName={actorName}
        shareUrl={inviteInterview ? buildShareUrl(inviteInterview.token) : ''}
        candidates={candidates}
        employees={employees}
        canSaveEmail={isAdmin}
        onSaveRecipientEmail={async (interviewId, email) => {
          await updateInterviewRecord(workspace.id, interviewId, { candidateEmail: email });
          setInviteInterview((prev) =>
            prev && prev.id === interviewId ? { ...prev, candidateEmail: email } : prev
          );
        }}
        onClose={() => setInviteInterview(null)}
        onToast={onToast}
      />
    </div>
  );
}
