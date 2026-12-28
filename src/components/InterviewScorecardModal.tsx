import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  downloadFile,
  formatInterviewRecommendation,
  type CandidateStage,
  type InterviewRecord,
  type InterviewRecommendation,
} from '../types';
import { formatCallDuration } from '../utils/callAudio';

interface InterviewScorecardModalProps {
  interview: InterviewRecord;
  companyName: string;
  isAdmin: boolean;
  hasLinkedCandidate: boolean;
  busy?: boolean;
  onClose: () => void;
  onSaveNotes: (notes: string) => Promise<void>;
  onReEvaluate: () => Promise<void>;
  onMoveCandidateStage?: (stage: CandidateStage) => Promise<void>;
  onHireIntoPeople?: () => Promise<void>;
  onCopyInviteEmail: (kind: 'Next Round' | 'Rejection') => void;
}

function recTone(rec?: InterviewRecommendation): string {
  if (rec === 'Strong Hire') return 'text-emerald-700 dark:text-emerald-400';
  if (rec === 'Hire') return 'text-teal-700 dark:text-teal-400';
  if (rec === 'Maybe') return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
}

function barColor(score: number): string {
  if (score >= 80) return '#059669';
  if (score >= 65) return '#0f766e';
  if (score >= 48) return '#d97706';
  return '#dc2626';
}

function ScoreRing({ score }: { score: number }) {
  const safe = Math.max(0, Math.min(100, Math.round(score)));
  const r = 34;
  const c = 2 * Math.PI * r;
  const dash = c - (safe / 100) * c;
  const stroke = barColor(safe);
  return (
    <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dash}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-mono-num text-xl font-semibold text-slate-900 dark:text-slate-50">{safe}</span>
        <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">/ 100</span>
      </div>
    </div>
  );
}

export function InterviewScorecardModal({
  interview,
  companyName,
  isAdmin,
  hasLinkedCandidate,
  busy = false,
  onClose,
  onSaveNotes,
  onReEvaluate,
  onMoveCandidateStage,
  onHireIntoPeople,
  onCopyInviteEmail,
}: InterviewScorecardModalProps) {
  const [notes, setNotes] = useState(interview.hrNotes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const sc = interview.scorecard;

  const handleDownloadReport = () => {
    const lines: string[] = [
      `${companyName} — AI Interview Scorecard`,
      `Candidate: ${interview.candidateName}${interview.candidateEmail ? ` (${interview.candidateEmail})` : ''}`,
      `Role: ${interview.jobLevel} ${interview.jobTitle} · ${interview.dept}`,
      `Status: ${interview.status}`,
      `Duration: ${formatCallDuration(interview.durationSec)} · Tab switches: ${interview.tabSwitches}`,
      '',
    ];
    if (sc) {
      lines.push(`Overall Score: ${sc.overallScore}/100 — ${formatInterviewRecommendation(sc.recommendation)}`);
      lines.push(
        `Role Fit: ${sc.competencies.roleFit} | Communication: ${sc.competencies.communication} | Problem Solving: ${sc.competencies.problemSolving} | Culture Alignment: ${sc.competencies.cultureAlignment}`
      );
      lines.push('', 'Executive Summary:', sc.summary);
      if (sc.strengths.length) {
        lines.push('', 'Strengths:', ...sc.strengths.map((s) => `- ${s}`));
      }
      if (sc.redFlags.length) {
        lines.push('', 'Concerns / Gaps:', ...sc.redFlags.map((s) => `- ${s}`));
      }
      if (sc.standoutQuote) {
        lines.push('', `Standout Quote: "${sc.standoutQuote}"`);
      }
      if (sc.nextRoundQuestions.length) {
        lines.push('', 'Suggested Round-2 Questions:', ...sc.nextRoundQuestions.map((q) => `- ${q}`));
      }
    }
    if (interview.answers.length) {
      lines.push('', 'Full Interview Transcript:');
      interview.answers.forEach((a, i) => {
        lines.push(``, `Q${i + 1}: ${a.questionText}`, `Answer (${a.durationSec}s): ${a.answerText}`);
        if (a.followUpQuestion) {
          lines.push(`Follow-up: ${a.followUpQuestion}`, `Answer: ${a.followUpAnswer || '[Skipped]'}`);
        }
      });
    }
    if (notes.trim()) {
      lines.push('', 'HR Private Notes:', notes.trim());
    }
    downloadFile(
      `scorecard-${interview.candidateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`,
      lines.join('\n'),
      'text/plain;charset=utf-8'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Interview scorecard for ${interview.candidateName}`}
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50 truncate">
              {interview.candidateName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {interview.jobLevel} {interview.jobTitle} · {interview.dept}
              {interview.candidateEmail ? ` · ${interview.candidateEmail}` : ''}
              {interview.isPreview ? ' · Owner Preview' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadReport}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export report
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close scorecard"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {/* Score Overview */}
          {sc ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="md:col-span-5 flex items-center gap-4">
                <ScoreRing score={sc.overallScore} />
                <div className="space-y-1 min-w-0">
                  <div className={`text-base font-semibold ${recTone(sc.recommendation)}`}>
                    {formatInterviewRecommendation(sc.recommendation)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {formatCallDuration(interview.durationSec)} duration · {interview.answers.length} / {interview.questions.length} answered
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    {interview.tabSwitches === 0 ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>No tab switches detected</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span className="font-mono-num">{interview.tabSwitches} tab switch{interview.tabSwitches === 1 ? '' : 'es'}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 grid grid-cols-2 gap-x-6 gap-y-3.5">
                {[
                  { label: 'Role Fit', value: sc.competencies.roleFit },
                  { label: 'Communication', value: sc.competencies.communication },
                  { label: 'Problem Solving', value: sc.competencies.problemSolving },
                  { label: 'Culture Alignment', value: sc.competencies.cultureAlignment },
                ].map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{item.value}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${item.value}%`, backgroundColor: barColor(item.value) }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="pb-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No scorecard yet
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {interview.status === 'completed'
                    ? 'Answers were submitted—run AI evaluation to generate the hiring report.'
                    : 'Waiting for the candidate to finish the interview link.'}
                </p>
              </div>
              {isAdmin && interview.answers.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onReEvaluate()}
                  className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Generate scorecard
                </button>
              )}
            </div>
          )}

          {/* Executive Summary + Strengths / Concerns */}
          {sc && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Executive summary</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{sc.summary}</p>
                {sc.standoutQuote && (
                  <blockquote className="mt-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm italic text-slate-700 dark:text-slate-300">
                    “{sc.standoutQuote}”
                  </blockquote>
                )}
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Evidence-backed strengths</h3>
                  {sc.strengths.length ? (
                    <ul className="space-y-2">
                      {sc.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">No standout strengths captured.</p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400">Concerns & gaps to probe</h3>
                  {sc.redFlags.length ? (
                    <ul className="space-y-2">
                      {sc.redFlags.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">No notable red flags flagged in this screening.</p>
                  )}
                </div>
              </section>

              {sc.nextRoundQuestions.length > 0 && (
                <section className="space-y-2.5 pb-6 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Suggested questions for the hiring manager round
                  </h3>
                  <ol className="space-y-1.5 list-decimal list-inside text-sm text-slate-700 dark:text-slate-300">
                    {sc.nextRoundQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          )}

          {/* Transcript */}
          {interview.answers.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Question-by-question transcript
                </h3>
                {isAdmin && sc && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onReEvaluate()}
                    className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${busy ? 'animate-spin' : ''}`} />
                    Re-score with AI
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {interview.answers.map((ans, idx) => {
                  const review = sc?.questionReviews.find((r) => r.questionId === ans.questionId);
                  return (
                    <div key={`${ans.questionId}-${idx}`} className="p-4 sm:p-5 space-y-2.5 bg-white dark:bg-slate-900">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {idx + 1}. {ans.questionText}
                        </div>
                        <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {review ? `${review.score}/100 · ` : ''}
                          {ans.durationSec}s
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {ans.answerText}
                      </p>
                      {ans.followUpQuestion && (
                        <div className="pt-2 pl-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Follow-up: {ans.followUpQuestion}
                          </div>
                          <p className="text-sm text-slate-700 dark:text-slate-300">
                            {ans.followUpAnswer || '[Skipped]'}
                          </p>
                        </div>
                      )}
                      {review?.note && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                          Reviewer note: {review.note}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* HR Notes */}
          {isAdmin && (
            <section className="space-y-2">
              <label htmlFor="hr-interview-notes" className="text-sm font-semibold text-slate-900 dark:text-slate-100 block">
                Private hiring notes
              </label>
              <textarea
                id="hr-interview-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add observations, compensation expectations, or next steps..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={savingNotes || notes === (interview.hrNotes || '')}
                onClick={async () => {
                  setSavingNotes(true);
                  try {
                    await onSaveNotes(notes);
                  } finally {
                    setSavingNotes(false);
                  }
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                {savingNotes ? 'Saving...' : 'Save notes'}
              </button>
            </section>
          )}
        </div>

        {/* Action Bar */}
        {isAdmin && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopyInviteEmail('Next Round')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Draft next-round email
              </button>
              <button
                type="button"
                onClick={() => onCopyInviteEmail('Rejection')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                Draft polite decline
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasLinkedCandidate && onMoveCandidateStage && (
                <>
                  <button
                    type="button"
                    onClick={() => void onMoveCandidateStage('Offer')}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Move to Offer
                  </button>
                  <button
                    type="button"
                    onClick={() => void onMoveCandidateStage('Rejected')}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Reject
                  </button>
                </>
              )}
              {onHireIntoPeople && (
                <button
                  type="button"
                  onClick={() => void onHireIntoPeople()}
                  className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Hire into Employees
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
