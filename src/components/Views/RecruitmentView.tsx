import React, { useState } from 'react';
import { draftEmailApi, generateJobDescriptionApi } from '../../services/api';
import {
  DEPARTMENTS,
  JOB_LEVELS,
  STAGES,
  type Candidate,
  type CandidateStage,
  type Department,
  type Job,
  type JobLevel,
  type JobStatus,
  type Workspace,
} from '../../types';
import { Modal } from '../Modal';

interface RecruitmentViewProps {
  workspace: Workspace;
  jobs: Job[];
  candidates: Candidate[];
  searchQuery: string;
  onSaveJob: (data: Omit<Job, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string | void>;
  onDeleteJob: (jobId: string) => Promise<void>;
  onSaveCandidate: (data: Omit<Candidate, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string | void>;
  onMoveStage: (candidate: Candidate, stage: CandidateStage) => Promise<void>;
  onDeleteCandidate: (candidateId: string) => Promise<void>;
  onOpenScanner: () => void;
  onStartAiInterview?: (candidate: Candidate) => void;
  onShowText: (title: string, text: string, mailto?: string) => void;
  onToast: (msg: string) => void;
}

export function RecruitmentView({
  workspace,
  jobs,
  candidates,
  searchQuery,
  onSaveJob,
  onDeleteJob,
  onSaveCandidate,
  onMoveStage,
  onDeleteCandidate,
  onOpenScanner,
  onStartAiInterview,
  onShowText,
  onToast,
}: RecruitmentViewProps) {
  const [boardView, setBoardView] = useState(true);
  const [localFilter, setLocalFilter] = useState('');
  const [editingJob, setEditingJob] = useState<Partial<Job> | null>(null);
  const [editingCand, setEditingCand] = useState<Partial<Candidate> | null>(null);
  const [emailCand, setEmailCand] = useState<Candidate | null>(null);
  const [busyId, setBusyId] = useState('');

  const filterText = (localFilter || searchQuery).trim().toLowerCase();
  const jobTitle = (jobId?: string) => jobs.find((j) => j.id === jobId)?.title || 'General';
  const renderStars = (rating?: string) => {
    const n = Math.max(0, Math.min(5, Math.floor(Number(rating) || 0)));
    return n > 0 ? '★'.repeat(n) : '';
  };

  const filteredJobs = jobs.filter(
    (j) => !filterText || `${j.title} ${j.dept} ${j.skills || ''}`.toLowerCase().includes(filterText)
  );
  const filteredCands = candidates.filter(
    (c) => !filterText || `${c.name} ${c.email || ''} ${c.stage} ${jobTitle(c.jobId)}`.toLowerCase().includes(filterText)
  );

  const handleGenerateJD = async (job: Job) => {
    setBusyId(`jd-${job.id}`);
    try {
      const jd = await generateJobDescriptionApi({
        title: job.title,
        dept: job.dept,
        level: job.level,
        skills: job.skills || '',
        company: workspace.name,
        contactEmail: workspace.contactEmail || '',
      });
      await onSaveJob(
        {
          title: job.title,
          dept: job.dept,
          level: job.level,
          skills: job.skills,
          status: job.status,
          jd,
        },
        job.id
      );
      onShowText(`Job description: ${job.title}`, jd);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not generate job description.');
    } finally {
      setBusyId('');
    }
  };

  const handleDraftEmail = async (cand: Candidate, kind: 'Interview Invite' | 'Rejection' | 'Hold' | 'Offer Letter') => {
    setBusyId(`mail-${kind}`);
    try {
      const { subject, body } = await draftEmailApi({
        kind,
        recipientName: cand.name,
        roleTitle: jobTitle(cand.jobId),
        company: workspace.name,
        signer: workspace.signerName || 'HR Manager',
        contactEmail: workspace.contactEmail || '',
        currency: workspace.currency,
        interviewDate: cand.interviewDate,
      });
      setEmailCand(null);
      onShowText(subject, body, cand.email || '');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not draft email.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setEditingJob({ title: '', dept: 'Engineering', level: 'Mid', skills: '', status: 'Open', jd: '' })
            }
            className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            Add job
          </button>
          <button
            type="button"
            onClick={() =>
              setEditingCand({ name: '', email: '', jobId: jobs[0]?.id || '', stage: 'Applied', interviewDate: '', rating: '', notes: '' })
            }
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Add candidate
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Screen resume
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setBoardView(true)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              boardView
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Board view
          </button>
          <button
            type="button"
            onClick={() => setBoardView(false)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              !boardView
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Table view
          </button>
        </div>
      </div>

      {/* Job postings table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Job title</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Level</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {filteredJobs.map((j) => (
              <tr key={j.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{j.title}</td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{j.dept}</td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{j.level}</td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <span className={j.status === 'Open' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}>
                    {j.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === `jd-${j.id}`}
                      onClick={() => void handleGenerateJD(j)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === `jd-${j.id}` ? 'Writing...' : 'Generate JD'}
                    </button>
                    {j.jd && (
                      <button
                        type="button"
                        onClick={() => onShowText(`Job description: ${j.title}`, j.jd || '')}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        View JD
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveJob(
                          { title: j.title, dept: j.dept, level: j.level, skills: j.skills, jd: j.jd, status: j.status === 'Open' ? 'Closed' : 'Open' },
                          j.id
                        )
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {j.status === 'Open' ? 'Close' : 'Reopen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingJob(j)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteJob(j.id)}
                      className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!filteredJobs.length && (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                  No jobs posted yet. Add your first open role to start hiring.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Candidate pipeline</h2>
        <input
          value={localFilter}
          onChange={(e) => setLocalFilter(e.target.value)}
          placeholder="Filter candidates..."
          className="max-w-xs w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      {boardView ? (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {STAGES.map((stage) => {
            const stageList = filteredCands.filter((c) => c.stage === stage);
            return (
              <div key={stage} className="w-64 shrink-0 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">{stage}</h3>
                  <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">{stageList.length}</span>
                </div>
                <div className="space-y-2.5">
                  {stageList.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5"
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{c.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {jobTitle(c.jobId)}
                          {typeof c.matchScore === 'number' ? ` · ${c.matchScore}% match` : ''}
                          {renderStars(c.rating) ? ` · ${renderStars(c.rating)}` : ''}
                        </div>
                        {c.interviewDate && (
                          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            Interview {c.interviewDate}
                          </div>
                        )}
                      </div>
                      <select
                        aria-label={`Stage for ${c.name}`}
                        value={c.stage}
                        onChange={(e) => void onMoveStage(c, e.target.value as CandidateStage)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-1.5">
                        {onStartAiInterview && (
                          <button
                            type="button"
                            onClick={() => onStartAiInterview(c)}
                            className="px-2 py-1 rounded text-xs font-semibold text-white cursor-pointer"
                            style={{ backgroundColor: 'var(--brand)' }}
                          >
                            AI Interview
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEmailCand(c)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Email
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCand(c)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteCandidate(c.id)}
                          className="px-2 py-1 rounded border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {!stageList.length && (
                    <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-400 text-center">
                      No candidates
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4">Job</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Interview</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredCands.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{c.name}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{jobTitle(c.jobId)}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Stage for ${c.name}`}
                      value={c.stage}
                      onChange={(e) => void onMoveStage(c, e.target.value as CandidateStage)}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {c.interviewDate || '—'}
                  </td>
                  <td className="py-3 px-4 text-amber-500 whitespace-nowrap">
                    {renderStars(c.rating) || '—'}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {onStartAiInterview && (
                        <button
                          type="button"
                          onClick={() => onStartAiInterview(c)}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--brand)' }}
                        >
                          AI Interview
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEmailCand(c)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCand(c)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteCandidate(c.id)}
                        className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredCands.length && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    No candidates match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Job Modal */}
      <Modal
        open={Boolean(editingJob)}
        title={editingJob?.id ? 'Edit job posting' : 'Add job posting'}
        onClose={() => setEditingJob(null)}
      >
        {editingJob && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveJob(
                {
                  title: editingJob.title || '',
                  dept: (editingJob.dept || 'Engineering') as Department,
                  level: (editingJob.level || 'Mid') as JobLevel,
                  skills: editingJob.skills || '',
                  status: (editingJob.status || 'Open') as JobStatus,
                  jd: editingJob.jd || '',
                },
                editingJob.id
              );
              setEditingJob(null);
            }}
          >
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Job title</span>
              <input
                required
                value={editingJob.title || ''}
                onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Department</span>
                <select
                  value={editingJob.dept || 'Engineering'}
                  onChange={(e) => setEditingJob({ ...editingJob, dept: e.target.value as Department })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Level</span>
                <select
                  value={editingJob.level || 'Mid'}
                  onChange={(e) => setEditingJob({ ...editingJob, level: e.target.value as JobLevel })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {JOB_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Skills (comma separated)</span>
              <input
                value={editingJob.skills || ''}
                onChange={(e) => setEditingJob({ ...editingJob, skills: e.target.value })}
                placeholder="react, typescript, css, git"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Description</span>
              <textarea
                rows={4}
                value={editingJob.jd || ''}
                onChange={(e) => setEditingJob({ ...editingJob, jd: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                Save job
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Candidate Modal */}
      <Modal
        open={Boolean(editingCand)}
        title={editingCand?.id ? 'Edit candidate' : 'Add candidate'}
        onClose={() => setEditingCand(null)}
      >
        {editingCand && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveCandidate(
                {
                  name: editingCand.name || '',
                  email: editingCand.email || '',
                  jobId: editingCand.jobId || '',
                  stage: (editingCand.stage || 'Applied') as CandidateStage,
                  interviewDate: editingCand.interviewDate || '',
                  rating: editingCand.rating || '',
                  notes: editingCand.notes || '',
                  matchScore: editingCand.matchScore,
                },
                editingCand.id
              );
              setEditingCand(null);
            }}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Name</span>
                <input
                  required
                  value={editingCand.name || ''}
                  onChange={(e) => setEditingCand({ ...editingCand, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Email</span>
                <input
                  type="email"
                  value={editingCand.email || ''}
                  onChange={(e) => setEditingCand({ ...editingCand, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Job posting</span>
                <select
                  value={editingCand.jobId || ''}
                  onChange={(e) => setEditingCand({ ...editingCand, jobId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">General pool</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Stage</span>
                <select
                  value={editingCand.stage || 'Applied'}
                  onChange={(e) => setEditingCand({ ...editingCand, stage: e.target.value as CandidateStage })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Interview date</span>
                <input
                  type="date"
                  value={editingCand.interviewDate || ''}
                  onChange={(e) => setEditingCand({ ...editingCand, interviewDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Rating</span>
                <select
                  value={editingCand.rating || ''}
                  onChange={(e) => setEditingCand({ ...editingCand, rating: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Not rated</option>
                  {['1', '2', '3', '4', '5'].map((n) => (
                    <option key={n} value={n}>
                      {'★'.repeat(Number(n))}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Interviewer notes</span>
              <textarea
                rows={4}
                value={editingCand.notes || ''}
                onChange={(e) => setEditingCand({ ...editingCand, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCand(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                Save candidate
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Email Drafter Modal */}
      <Modal
        open={Boolean(emailCand)}
        title={emailCand ? `Draft email for ${emailCand.name}` : 'Draft email'}
        onClose={() => setEmailCand(null)}
      >
        {emailCand && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Choose an email type to draft a tailored message for {jobTitle(emailCand.jobId)}.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Interview Invite', 'Rejection', 'Hold', 'Offer Letter'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => void handleDraftEmail(emailCand, kind)}
                  className="btn-brand py-2.5 px-3 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busyId === `mail-${kind}` ? 'Drafting...' : kind}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
