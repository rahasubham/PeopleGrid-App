import { AlertTriangle, CheckCircle2, FileUp } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { matchResumeApi } from '../services/api';
import type { Job, ResumeMatchResult } from '../types';
import { Modal } from './Modal';

interface ResumeScannerModalProps {
  open: boolean;
  jobs: Job[];
  onClose: () => void;
  onAddCandidate: (payload: { name: string; email: string; jobId: string; rating: string; notes: string; matchScore: number }) => Promise<void>;
  onToast: (msg: string) => void;
}

async function extractPdfText(file: File): Promise<{ text: string; truncated: boolean }> {
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);

  const runParse = async (disableWorkerFlags: boolean) => {
    const loadingTask = pdfjs.getDocument({
      data: disableWorkerFlags ? data.slice() : data,
      useSystemFonts: true,
      isEvalSupported: false,
      disableFontFace: true,
      ...(disableWorkerFlags ? { useWorkerFetch: false } : {}),
    } as Parameters<typeof pdfjs.getDocument>[0]);
    try {
      const doc = await loadingTask.promise;
      const maxPages = Math.min(doc.numPages, 5);
      const pages: string[] = [];
      for (let i = 1; i <= maxPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        let pageText = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const chunk = item.str;
          if (!chunk && item.hasEOL) {
            pageText += '\n';
            continue;
          }
          if (pageText && !pageText.endsWith('\n') && !pageText.endsWith(' ') && !chunk.startsWith(' ')) {
            pageText += ' ';
          }
          pageText += chunk + (item.hasEOL ? '\n' : '');
        }
        pages.push(pageText.trim());
      }
      const cleaned = pages
        .join('\n\n')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return { text: cleaned.slice(0, 25000), truncated: doc.numPages > 5 };
    } finally {
      await loadingTask.destroy().catch(() => {});
    }
  };

  try {
    return await runParse(false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/password/i.test(msg)) throw err;
    return await runParse(true);
  }
}

export function ResumeScannerModal({ open, jobs, onClose, onAddCandidate, onToast }: ResumeScannerModalProps) {
  const [jobId, setJobId] = useState(jobs[0]?.id || '');
  const [targetSkills, setTargetSkills] = useState(jobs[0]?.skills || '');
  const [resumeText, setResumeText] = useState('');
  const [fileNote, setFileNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ResumeMatchResult | null>(null);
  const [confirmedMissing, setConfirmedMissing] = useState<Record<number, boolean>>({});
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const activeJobId = jobId && jobs.some((j) => j.id === jobId) ? jobId : jobs[0]?.id || '';
  const activeJob = jobs.find((j) => j.id === activeJobId);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFileNote('');
    if (activeJob) {
      setTargetSkills(activeJob.skills || '');
    }
  }, [open, activeJobId]);

  const handleJobChange = (nextId: string) => {
    setJobId(nextId);
    const nextJob = jobs.find((j) => j.id === nextId);
    setTargetSkills(nextJob?.skills || '');
    setError('');
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onToast('Choose a file under 10 MB.');
      return;
    }
    setError('');
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      setFileNote('Extracting text from PDF...');
      try {
        const { text, truncated } = await extractPdfText(file);
        if (text) {
          setResumeText(text);
          setFileNote(
            `PDF loaded.${truncated ? ' Only the first 5 pages were extracted.' : ' Review text below and run analysis.'}`
          );
        } else {
          setFileNote('No selectable text found in this scanned PDF. Paste the resume text directly.');
        }
      } catch (err) {
        const detail = err instanceof Error ? err.message : '';
        setFileNote(
          detail && /password/i.test(detail)
            ? 'This PDF is password-protected. Paste the resume text instead.'
            : 'Could not extract text from this PDF. Please paste the resume text directly below.'
        );
      }
      return;
    }
    if (/\.(txt|md)$/i.test(file.name) || file.type === 'text/plain') {
      try {
        const text = await file.text();
        setResumeText(text.slice(0, 25000));
        setFileNote('Text file loaded. Review below and run analysis.');
      } catch {
        setFileNote('Could not read text file. Paste the resume text instead.');
      }
      return;
    }
    onToast('Supported formats: PDF or plain text (.txt).');
  };

  const runAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) {
      setError('Add a job posting first before screening resumes.');
      return;
    }
    const effectiveSkills = targetSkills.trim() || activeJob.skills?.trim() || activeJob.jd?.trim().slice(0, 480) || '';
    if (!effectiveSkills) {
      setError('Enter target skills for this job before running analysis.');
      return;
    }
    const cleanText = resumeText.trim().slice(0, 25000);
    if (cleanText.length < 20) {
      setError('Paste or upload at least 20 characters of resume text.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await matchResumeApi({
        jobId: activeJob.id,
        jobTitle: activeJob.title,
        skills: effectiveSkills.slice(0, 500),
        resumeText: cleanText,
      });
      setResult(res);
      setConfirmedMissing({});
      setRatings({});
      const guessedName = (res.candidateName || cleanText.split('\n')[0] || '').trim().slice(0, 80);
      const guessedEmail = (res.candidateEmail || (cleanText.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [''])[0]).trim();
      setCandName(guessedName);
      setCandEmail(guessedEmail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const buildSummary = () => {
    if (!result) return '';
    const confirmed = result.missing.filter((_, idx) => confirmedMissing[idx]);
    return [
      `${result.jobTitle}: ${result.score}% match`,
      `Matched: ${result.matched.join(', ') || 'none'}`,
      `Missing: ${result.missing.join(', ') || 'none'}`,
      `Confirmed by interviewer: ${confirmed.join(', ') || 'none'}`,
      `Strengths: ${result.strengths.join('; ') || 'none'}`,
      `Points to check: ${result.flags.join('; ') || 'none'}`,
      '',
      ...result.questions.map((q, i) => `${i + 1}. ${q}${ratings[i] ? ` (${ratings[i]}/5)` : ''}`),
    ].join('\n');
  };

  const handleSaveCandidate = async () => {
    if (!result || !candName.trim()) {
      onToast('Enter candidate name.');
      return;
    }
    setSaving(true);
    try {
      const vals = Object.values(ratings);
      const avgRating = vals.length ? String(Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)) : '';
      await onAddCandidate({
        name: candName.trim(),
        email: candEmail.trim(),
        jobId: result.jobId,
        rating: avgRating,
        notes: buildSummary(),
        matchScore: result.score,
      });
      setResult(null);
      setResumeText('');
      setFileNote('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add candidate.');
    } finally {
      setSaving(false);
    }
  };

  const ratingVals = Object.values(ratings);
  const avgScore = ratingVals.length ? (ratingVals.reduce((a, b) => a + b, 0) / ratingVals.length).toFixed(1) : 'Not rated';
  const scoreColor = !result ? '#0f766e' : result.score >= 75 ? '#16a34a' : result.score >= 50 ? '#d97706' : '#dc2626';
  const verdict = !result ? '' : result.score >= 75 ? 'Strong match' : result.score >= 50 ? 'Possible match' : 'Weak match';

  return (
    <Modal open={open} title="Resume and skill matcher" onClose={onClose} wide>
      {!result ? (
        <form onSubmit={runAnalysis} className="space-y-4">
          {!jobs.length ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-200">
              No job postings found yet. Add an open role under <strong>Recruitment</strong> first, then screen resumes against it.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Job posting</span>
                <select
                  value={activeJobId}
                  onChange={(e) => handleJobChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.dept})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Target skills</span>
                <input
                  value={targetSkills}
                  onChange={(e) => setTargetSkills(e.target.value)}
                  maxLength={500}
                  placeholder="e.g. react, typescript, communication"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFile(e.dataTransfer.files[0]);
            }}
            className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950 cursor-pointer hover:border-slate-400 dark:hover:border-slate-500 transition-colors text-center"
          >
            <FileUp className="w-5 h-5 text-slate-500" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Drop a PDF or text resume here, or click to browse
            </span>
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              className="sr-only"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {fileNote && <span className="text-xs text-slate-500 dark:text-slate-400">{fileNote}</span>}
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Resume text</span>
            <textarea
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste candidate resume text here..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
            />
          </label>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !jobs.length}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Analysing...' : 'Analyse resume'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-5 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center shrink-0"
              style={{ background: `conic-gradient(${scoreColor} ${result.score}%, rgba(148,163,184,0.22) 0)` }}
              role="img"
              aria-label={`Match score ${result.score} percent`}
            >
              <div className="w-[74px] h-[74px] rounded-full bg-white dark:bg-slate-900 flex items-center justify-center font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100">
                {result.score}%
              </div>
            </div>
            <div className="flex-1 min-w-[200px] space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-lg font-bold" style={{ color: scoreColor }}>
                  {result.recommendation || verdict}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">· {verdict}</span>
              </div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{result.jobTitle}</div>
              {result.summary ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">{result.summary}</p>
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">Structured AI skill assessment</div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Matched skills</h3>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {result.matched.length ? result.matched.join(' · ') : 'No target skills explicitly matched.'}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Missing or unverified skills</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Click a skill once confirmed during the interview.</p>
            <div className="flex flex-wrap gap-2">
              {result.missing.length ? (
                result.missing.map((skill, idx) => (
                  <button
                    key={`${skill}-${idx}`}
                    type="button"
                    aria-pressed={Boolean(confirmedMissing[idx])}
                    onClick={() => setConfirmedMissing((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      confirmedMissing[idx]
                        ? 'border-emerald-600 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'border-amber-500 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30'
                    }`}
                  >
                    {confirmedMissing[idx] ? 'Confirmed: ' : ''}
                    {skill}
                  </button>
                ))
              ) : (
                <span className="text-sm text-slate-500 dark:text-slate-400">None missing.</span>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 py-3 border-y border-slate-200 dark:border-slate-800">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Strengths</h3>
              {result.strengths.map((s, i) => (
                <p key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{s}</span>
                </p>
              ))}
              {!result.strengths.length && <p className="text-sm text-slate-500">None noted.</p>}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Points to clarify</h3>
              {result.flags.map((f, i) => (
                <p key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </p>
              ))}
              {!result.flags.length && <p className="text-sm text-slate-500">No flags noted.</p>}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Interview scorecard</h3>
              <span className="text-xs font-mono-num text-slate-600 dark:text-slate-400">Average: {avgScore}{ratingVals.length ? ' / 5' : ''}</span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {result.questions.map((q, idx) => (
                <div key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{q}</p>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} stars`}
                        onClick={() => setRatings((prev) => ({ ...prev, [idx]: star }))}
                        className="text-lg text-amber-500 px-0.5 cursor-pointer"
                      >
                        {star <= (ratings[idx] || 0) ? '★' : '☆'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Candidate name</span>
              <input
                value={candName}
                onChange={(e) => setCandName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Candidate email</span>
              <input
                type="email"
                value={candEmail}
                onChange={(e) => setCandEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError('');
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Scan another
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const summary = buildSummary();
                  if (!navigator.clipboard?.writeText) {
                    onToast('Clipboard access unavailable. Select and copy manually.');
                    return;
                  }
                  void navigator.clipboard.writeText(summary).then(
                    () => onToast('Report copied.'),
                    () => onToast('Could not copy automatically. Select and copy manually.')
                  );
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Copy report
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCandidate}
                className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Adding...' : 'Add to pipeline'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
