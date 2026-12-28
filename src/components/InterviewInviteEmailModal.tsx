import { Check, Copy, ExternalLink, Mail, RotateCcw, Save } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import type { Candidate, Employee, InterviewRecord } from '../types';
import {
  buildGmailComposeHref,
  buildInterviewInviteEmail,
  buildMailtoHref,
  buildOutlookComposeHref,
  copyToClipboardSafe,
  isValidEmail,
} from '../utils/emailLinks';
import { Modal } from './Modal';

interface InterviewInviteEmailModalProps {
  open: boolean;
  interview: InterviewRecord | null;
  companyName: string;
  senderName: string;
  shareUrl: string;
  candidates: Candidate[];
  employees: Employee[];
  canSaveEmail: boolean;
  onSaveRecipientEmail?: (interviewId: string, email: string) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function InterviewInviteEmailModal({
  open,
  interview,
  companyName,
  senderName,
  shareUrl,
  candidates,
  employees,
  canSaveEmail,
  onSaveRecipientEmail,
  onClose,
  onToast,
}: InterviewInviteEmailModalProps) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  const defaultDraft = useMemo(() => {
    if (!interview) return { subject: '', body: '' };
    return buildInterviewInviteEmail({
      recipientName: interview.candidateName,
      jobTitle: interview.jobTitle,
      company: companyName,
      senderName,
      shareUrl,
      questionCount: interview.questions.length || 5,
    });
  }, [interview, companyName, senderName, shareUrl]);

  useEffect(() => {
    if (!open || !interview) return;
    setRecipientEmail(interview.candidateEmail || '');
    setSubject(defaultDraft.subject);
    setBody(defaultDraft.body);
    setCopiedLink(false);
    setCopiedEmail(false);
  }, [open, interview?.id, defaultDraft.subject, defaultDraft.body]);

  const knownRecipients = useMemo(() => {
    const items: Array<{ key: string; label: string; email: string; group: 'Candidate' | 'Employee' }> = [];
    const seen = new Set<string>();
    for (const c of candidates) {
      const email = (c.email || '').trim();
      if (!email || !isValidEmail(email)) continue;
      const lower = email.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      items.push({ key: `cand-${c.id}`, label: c.name, email, group: 'Candidate' });
    }
    for (const e of employees) {
      const email = (e.email || '').trim();
      if (!email || !isValidEmail(email)) continue;
      const lower = email.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      items.push({ key: `emp-${e.id}`, label: `${e.name} · ${e.role}`, email, group: 'Employee' });
    }
    return items;
  }, [candidates, employees]);

  if (!interview) return null;

  const trimmedEmail = recipientEmail.trim();
  const emailLooksValid = isValidEmail(trimmedEmail);
  const emailChanged =
    canSaveEmail &&
    Boolean(onSaveRecipientEmail) &&
    emailLooksValid &&
    trimmedEmail.toLowerCase() !== (interview.candidateEmail || '').trim().toLowerCase();

  const mailtoHref = buildMailtoHref({ to: trimmedEmail, subject, body });
  const gmailHref = buildGmailComposeHref({ to: trimmedEmail, subject, body });
  const outlookHref = buildOutlookComposeHref({ to: trimmedEmail, subject, body });
  const linkMissingFromBody = shareUrl && !body.includes(shareUrl);

  const handleCopyLink = async () => {
    const ok = await copyToClipboardSafe(shareUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      onToast('Interview link copied.');
    } else {
      onToast('Select the link text and copy manually.');
    }
  };

  const handleCopyFullEmail = async () => {
    const text = `To: ${trimmedEmail || '[recipient-email]'}\nSubject: ${subject}\n\n${body}`;
    const ok = await copyToClipboardSafe(text);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
      onToast('Full email copied to clipboard.');
    } else {
      onToast('Select the message text and copy manually.');
    }
  };

  const handleSaveEmail = async () => {
    if (!onSaveRecipientEmail || !emailLooksValid) return;
    setSavingEmail(true);
    try {
      await onSaveRecipientEmail(interview.id, trimmedEmail);
      onToast('Recipient email saved to this interview.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save email.');
    } finally {
      setSavingEmail(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Send interview invite · ${interview.candidateName}`}
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Opens directly in Gmail, Outlook, or your default email app with the recipient, subject, and interview link pre-filled—zero SMTP keys or setup that can expire or break.
        </p>

        {/* Recipient row */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-7 block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Recipient email (candidate or employee)
            </span>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>

          {knownRecipients.length > 0 && (
            <label className="sm:col-span-5 block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Or pick from directory
              </span>
              <select
                value=""
                onChange={(e) => {
                  const chosen = e.target.value;
                  if (chosen) setRecipientEmail(chosen);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Choose candidate or employee...</option>
                {knownRecipients.some((r) => r.group === 'Candidate') && (
                  <optgroup label="Candidates">
                    {knownRecipients
                      .filter((r) => r.group === 'Candidate')
                      .map((r) => (
                        <option key={r.key} value={r.email}>
                          {r.label} ({r.email})
                        </option>
                      ))}
                  </optgroup>
                )}
                {knownRecipients.some((r) => r.group === 'Employee') && (
                  <optgroup label="Employees">
                    {knownRecipients
                      .filter((r) => r.group === 'Employee')
                      .map((r) => (
                        <option key={r.key} value={r.email}>
                          {r.label} ({r.email})
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 -mt-1">
          {trimmedEmail.length > 0 && !emailLooksValid ? (
            <span className="text-xs text-amber-700 dark:text-amber-400">
              That email format looks incomplete — double-check it before sending.
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {trimmedEmail
                ? 'Ready to launch with recipient pre-filled.'
                : 'Optional — you can also pick the recipient inside your email app.'}
            </span>
          )}
          {emailChanged && (
            <button
              type="button"
              disabled={savingEmail}
              onClick={() => void handleSaveEmail()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingEmail ? 'Saving...' : 'Save email to interview'}
            </button>
          )}
        </div>

        {/* Shareable link quick copy */}
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2">
          <input
            readOnly
            value={shareUrl}
            aria-label="Shareable interview link"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-xs font-mono-num text-slate-700 dark:text-slate-300 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Copied' : 'Copy link'}
          </button>
        </div>

        {/* Subject */}
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject</span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </label>

        {/* Body */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Message</span>
            <div className="flex items-center gap-3">
              {linkMissingFromBody && (
                <button
                  type="button"
                  onClick={() => setBody((prev) => `${prev.trimEnd()}\n\nStart your interview here:\n${shareUrl}`)}
                  className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Re-insert link
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubject(defaultDraft.subject);
                  setBody(defaultDraft.body);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset template
              </button>
            </div>
          </div>
          <textarea
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Send actions — real anchor links for maximum browser/iframe reliability */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleCopyFullEmail()}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedEmail ? 'Copied email' : 'Copy full email'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={outlookHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Outlook
            </a>
            <a
              href={mailtoHref}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              Email app
            </a>
            <a
              href={gmailHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Gmail
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
