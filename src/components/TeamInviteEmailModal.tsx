import { Check, Copy, ExternalLink, Mail, RotateCcw } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import type { WorkspaceInvite } from '../types';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  buildOutlookComposeHref,
  buildTeamInviteEmail,
  copyToClipboardSafe,
  isValidEmail,
} from '../utils/emailLinks';
import { Modal } from './Modal';

interface TeamInviteEmailModalProps {
  open: boolean;
  invite: WorkspaceInvite | null;
  workspaceName: string;
  senderName: string;
  appUrl: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function TeamInviteEmailModal({
  open,
  invite,
  workspaceName,
  senderName,
  appUrl,
  onClose,
  onToast,
}: TeamInviteEmailModalProps) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const defaultDraft = useMemo(() => {
    if (!invite) return { subject: '', body: '' };
    return buildTeamInviteEmail({
      inviteeEmail: invite.email,
      workspaceName: invite.workspaceName || workspaceName,
      role: invite.role,
      senderName,
      appUrl,
    });
  }, [invite, workspaceName, senderName, appUrl]);

  useEffect(() => {
    if (!open || !invite) return;
    setSubject(defaultDraft.subject);
    setBody(defaultDraft.body);
    setCopiedLink(false);
    setCopiedEmail(false);
  }, [open, invite?.id, defaultDraft.subject, defaultDraft.body]);

  if (!invite) return null;

  const recipientEmail = invite.email.trim();
  const emailLooksValid = isValidEmail(recipientEmail);
  const mailtoHref = buildMailtoHref({ to: recipientEmail, subject, body });
  const gmailHref = buildGmailComposeHref({ to: recipientEmail, subject, body });
  const outlookHref = buildOutlookComposeHref({ to: recipientEmail, subject, body });
  const linkMissingFromBody = appUrl && !body.includes(appUrl);

  const handleCopyLink = async () => {
    const ok = await copyToClipboardSafe(appUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      onToast('Workspace sign-in link copied.');
    } else {
      onToast('Select the link text and copy manually.');
    }
  };

  const handleCopyFullEmail = async () => {
    const text = `To: ${recipientEmail}\nSubject: ${subject}\n\n${body}`;
    const ok = await copyToClipboardSafe(text);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
      onToast('Full invitation email copied.');
    } else {
      onToast('Select the message text and copy manually.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Send team invite · ${recipientEmail}`}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
          <strong>Invitation saved in your workspace.</strong> This app does not send emails automatically in the background—use Gmail, Outlook, or your email app below to notify <strong>{recipientEmail}</strong> right away, or share the link directly.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
          <div className="sm:col-span-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Invited email</div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">{recipientEmail}</div>
            {!emailLooksValid && (
              <div className="text-amber-700 dark:text-amber-400 mt-1">Email format looks incomplete.</div>
            )}
          </div>
          <div className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Workspace role</div>
            <div className="font-semibold capitalize text-slate-900 dark:text-slate-100 mt-0.5">{invite.role}</div>
          </div>
        </div>

        {/* Sign-in link quick copy */}
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2">
          <input
            readOnly
            value={appUrl}
            aria-label="App sign-in link"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-xs font-mono-num text-slate-700 dark:text-slate-300 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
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

        {/* Message */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Message</span>
            <div className="flex items-center gap-3">
              {linkMissingFromBody && (
                <button
                  type="button"
                  onClick={() => setBody((prev) => `${prev.trimEnd()}\n\nOpen the app:\n${appUrl}`)}
                  className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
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
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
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

        {/* Send actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleCopyFullEmail()}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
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
