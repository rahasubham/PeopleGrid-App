import { X } from 'lucide-react';
import React, { useEffect } from 'react';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  extractEmailAddress,
  isValidEmail,
} from '../utils/emailLinks';

interface ModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}

export function Modal({ title, open, onClose, wide, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto space-y-4">{children}</div>
      </div>
    </div>
  );
}

interface TextOutputModalProps {
  open: boolean;
  title: string;
  text: string;
  mailto?: string;
  onClose: () => void;
  onCopy: (text: string) => void;
}

export function TextOutputModal({ open, title, text, mailto, onClose, onCopy }: TextOutputModalProps) {
  const cleanEmail = extractEmailAddress(mailto);
  const validEmail = isValidEmail(cleanEmail);
  const cleanBody = text.replace(/^Subject:[^\n]*\n+/i, '');

  return (
    <Modal open={open} title={title} onClose={onClose} wide>
      <textarea
        readOnly
        value={text}
        rows={14}
        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-3.5 text-sm leading-relaxed focus:outline-none"
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {validEmail && (
          <>
            <a
              href={buildMailtoHref({ to: cleanEmail, subject: title, body: cleanBody })}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Open in email app
            </a>
            <a
              href={buildGmailComposeHref({ to: cleanEmail, subject: title, body: cleanBody })}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Open in Gmail
            </a>
          </>
        )}
        <button
          type="button"
          onClick={() => onCopy(text)}
          className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold transition-opacity cursor-pointer whitespace-nowrap"
        >
          Copy text
        </button>
      </div>
    </Modal>
  );
}
