import { AlertTriangle, Briefcase, CalendarClock, CheckCircle2, ClipboardCheck, Copy, Filter, Lock, Sparkles, Star, Users } from 'lucide-react';
import { useState } from 'react';
import { generateExecutiveBriefApi, type ExecutiveBriefResult } from '../../services/api';
import {
  DEPARTMENTS,
  STAGES,
  dayOffset,
  formatLogTime,
  type ActivityLog,
  type Candidate,
  type Employee,
  type Job,
  type LeaveRequest,
} from '../../types';

interface DashboardViewProps {
  workspaceId: string;
  companyName: string;
  canUseExecutiveBrief: boolean;
  jobs: Job[];
  candidates: Candidate[];
  employees: Employee[];
  leaves: LeaveRequest[];
  activityLogs: ActivityLog[];
  onAddEmployee: () => void;
  onScanResume: () => void;
  onGoRecruitment: () => void;
  onLogLeave: () => void;
  onGoUpgrade: () => void;
  onToast: (msg: string) => void;
}

export function DashboardView({
  workspaceId,
  companyName,
  canUseExecutiveBrief,
  jobs,
  candidates,
  employees,
  leaves,
  activityLogs,
  onAddEmployee,
  onScanResume,
  onGoRecruitment,
  onLogLeave,
  onGoUpgrade,
  onToast,
}: DashboardViewProps) {
  const [brief, setBrief] = useState<ExecutiveBriefResult | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState('');

  const activeStaff = employees.filter((e) => e.status !== 'Exited');
  const onboardingStaff = employees.filter((e) => e.onboardingTasks && e.onboardingTasks.length > 0);
  const onboardingAvg = onboardingStaff.length
    ? Math.round(
        onboardingStaff.reduce((acc, e) => {
          const tasks = e.onboardingTasks || [];
          const done = tasks.filter((t) => t.d).length;
          return acc + (tasks.length ? (100 * done) / tasks.length : 0);
        }, 0) / onboardingStaff.length
      )
    : 0;

  const today = dayOffset(0);
  const in60Days = dayOffset(60);
  const reviewsDue = activeStaff.filter((e) => e.nextReviewDate && e.nextReviewDate >= today && e.nextReviewDate <= in60Days).length;
  const openRolesCount = jobs.filter((j) => j.status === 'Open').length;
  const inPipelineCount = candidates.filter((c) => c.stage !== 'Hired' && c.stage !== 'Rejected').length;
  const pendingLeavesCount = leaves.filter((l) => l.status === 'Pending').length;

  const kpis = [
    { label: 'Active employees', value: activeStaff.length, icon: Users },
    { label: 'Open roles', value: openRolesCount, icon: Briefcase },
    { label: 'In pipeline', value: inPipelineCount, icon: Filter },
    { label: 'Pending leave', value: pendingLeavesCount, icon: CalendarClock },
    { label: 'Onboarding done', value: `${onboardingAvg}%`, icon: ClipboardCheck },
    { label: 'Reviews in 60 days', value: reviewsDue, icon: Star },
  ];

  const funnelData = STAGES.slice(0, 5).map((stage, idx) => ({
    label: `${stage} or later`,
    count: candidates.filter((c) => c.stage !== 'Rejected' && STAGES.indexOf(c.stage) >= idx).length,
  }));
  const maxFunnel = Math.max(1, ...funnelData.map((d) => d.count));

  const headcountData = DEPARTMENTS.map((dept) => ({
    label: dept,
    count: activeStaff.filter((e) => e.dept === dept).length,
  }));
  const maxHeadcount = Math.max(1, ...headcountData.map((d) => d.count));

  const handleGenerateBrief = async () => {
    if (!canUseExecutiveBrief) {
      onToast('AI Executive People Brief is included in the Enterprise plan.');
      onGoUpgrade();
      return;
    }
    setBriefLoading(true);
    setBriefError('');
    try {
      const res = await generateExecutiveBriefApi({
        workspaceId,
        company: companyName,
        activeEmployees: activeStaff.length,
        onboardingAvg,
        openRoles: openRolesCount,
        inPipeline: inPipelineCount,
        pendingLeaves: pendingLeavesCount,
        reviewsDue,
        funnel: funnelData,
        headcount: headcountData,
      });
      setBrief(res);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Could not generate executive brief.');
    } finally {
      setBriefLoading(false);
    }
  };

  const copyBrief = () => {
    if (!brief) return;
    const text = [
      brief.headline,
      '',
      brief.summary,
      '',
      'Top priorities:',
      ...brief.priorities.map((p) => `- ${p}`),
      '',
      'Risks & bottlenecks:',
      ...brief.risks.map((r) => `- ${r}`),
      '',
      'Leadership talking points:',
      ...brief.boardPoints.map((b) => `- ${b}`),
    ].join('\n');
    void navigator.clipboard?.writeText(text).then(
      () => onToast('Executive brief copied.'),
      () => onToast('Select the text and copy manually.')
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {value}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAddEmployee}
          className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Add employee
        </button>
        <button
          type="button"
          onClick={onScanResume}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Screen resume
        </button>
        <button
          type="button"
          onClick={onGoRecruitment}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Draft HR email
        </button>
        <button
          type="button"
          onClick={onLogLeave}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
        >
          Log leave
        </button>
      </div>

      {/* AI Executive People Brief (Enterprise feature) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              {canUseExecutiveBrief ? (
                <Sparkles className="w-4 h-4 text-brand" />
              ) : (
                <Lock className="w-4 h-4 text-slate-400" />
              )}
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">AI Executive People Brief</h2>
              {!canUseExecutiveBrief && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">· Enterprise</span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Turns your live headcount, hiring funnel, leave queue, and review cycle into a leadership briefing.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {brief && canUseExecutiveBrief && (
              <button
                type="button"
                onClick={copyBrief}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy brief
              </button>
            )}
            <button
              type="button"
              disabled={briefLoading}
              onClick={() => void handleGenerateBrief()}
              className={`${
                canUseExecutiveBrief
                  ? 'btn-brand'
                  : 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-slate-400'
              } px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60`}
            >
              {canUseExecutiveBrief ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  {briefLoading ? 'Generating...' : brief ? 'Refresh brief' : 'Generate brief'}
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Upgrade to Enterprise
                </>
              )}
            </button>
          </div>
        </div>

        {briefError && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-200">
            {briefError}
          </div>
        )}

        {brief && canUseExecutiveBrief && (
          <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-slate-100">{brief.headline}</div>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{brief.summary}</p>
            </div>
            <div className="grid md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Top priorities
                </div>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-snug">
                  {brief.priorities.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Risks &amp; bottlenecks
                </div>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-snug">
                  {brief.risks.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-brand" />
                  Board talking points
                </div>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-snug">
                  {brief.boardPoints.map((b, i) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Hiring funnel</h2>
          <div className="space-y-3">
            {funnelData.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{row.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(row.count ? 4 : 0, (100 * row.count) / maxFunnel)}%`, backgroundColor: 'var(--brand)' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Headcount by department</h2>
          <div className="space-y-3">
            {headcountData.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{row.count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(row.count ? 4 : 0, (100 * row.count) / maxHeadcount)}%`, backgroundColor: 'var(--brand)' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent activity</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activityLogs.slice(0, 8).map((item) => (
              <div key={item.id} className="py-2 first:pt-0 last:pb-0">
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">{item.action}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  {item.actorName ? `${item.actorName} · ` : ''}
                  {formatLogTime(item.createdAt)}
                </p>
              </div>
            ))}
            {!activityLogs.length && (
              <p className="text-sm text-slate-500 dark:text-slate-400">Workspace actions will appear here.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
