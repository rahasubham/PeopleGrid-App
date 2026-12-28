import React, { useEffect, useState } from 'react';
import { FileText, Shield } from 'lucide-react';
import { Modal } from './Modal';

export type LegalTab = 'terms' | 'privacy';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  appName?: string;
  contact?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LegalModal({
  open,
  initialTab = 'terms',
  onClose,
  appName = 'HR Operations Suite',
  contact,
}: LegalModalProps) {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const trimmedContact = (contact || '').trim();
  const isEmail = EMAIL_RE.test(trimmedContact);

  const renderContact = () => {
    if (isEmail) {
      return (
        <a
          href={`mailto:${trimmedContact}`}
          className="font-semibold underline underline-offset-2 text-brand hover:opacity-80"
        >
          {trimmedContact}
        </a>
      );
    }
    if (trimmedContact) {
      return <span className="font-semibold text-slate-900 dark:text-slate-100">{trimmedContact}</span>;
    }
    return <span>your workspace administrator or the support contact listed in your billing settings</span>;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tab === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
      wide
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setTab('terms')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'terms'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'privacy'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Privacy Policy
            </button>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Last updated: December 2026
          </span>
        </div>

        {tab === 'terms' ? (
          <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                1. Acceptance &amp; Scope
              </h3>
              <p>
                By creating an account or using {appName}, you agree to these Terms of Service.
                If you are setting up a workspace on behalf of an organization, you confirm that
                you are authorized to bind that organization to these terms.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                2. Accounts &amp; Verification
              </h3>
              <p>
                You must provide accurate sign-in information and verify your email address or
                phone number before accessing protected features. You are responsible for keeping
                your login credentials secure and for activity performed under your account.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                3. Lawful HR Use &amp; Workspace Roles
              </h3>
              <p>
                Workspaces isolate data per organization and assign role-based permissions to
                invited team members. You agree to upload only candidate, employee, and policy
                information that you have a lawful basis to process, and to comply with applicable
                employment, anti-discrimination, and data-protection laws.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                4. Plans, Billing &amp; Verification
              </h3>
              <p>
                Paid plan upgrades are requested inside your account using the listed global
                currencies and direct payment methods (such as UPI, bank transfer, or wire
                transfer). Plan activation occurs after your submitted payment reference is
                verified. For billing corrections, cancellation, or refund requests, contact{' '}
                {renderContact()}.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                5. AI-Assisted Content Disclaimer
              </h3>
              <p>
                Built-in writing, resume matching, review drafting, and assistant features generate
                automated suggestions intended to support human HR teams. AI outputs may contain
                inaccuracies or omissions and are not legal, tax, or employment advice. Always
                review generated text and make final hiring, compensation, and policy decisions
                with human oversight.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                6. Availability, Changes &amp; Liability
              </h3>
              <p>
                We aim to keep {appName} reliable and secure, though uninterrupted uptime cannot
                be guaranteed. Features and plan limits may evolve over time with reasonable
                notice. To the extent permitted by law, {appName} is provided &ldquo;as is&rdquo;
                without indirect or consequential damages liability.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                7. Data Export &amp; Termination
              </h3>
              <p>
                Workspace administrators can export workspace records as JSON or CSV from Settings
                at any time. You may stop using the service and request account or workspace
                removal by reaching out to {renderContact()}.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                8. Contact
              </h3>
              <p>Questions about these terms can be directed to {renderContact()}.</p>
            </section>
          </div>
        ) : (
          <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                1. Information We Collect
              </h3>
              <p>
                {appName} stores the information you choose to provide: account profile details
                (name, email or phone number, display preferences), workspace records (jobs,
                candidates, employees, leave requests, policies, email templates, and upgrade
                payment references), and activity logs generated inside your workspace.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                2. Resume &amp; Document Handling
              </h3>
              <p>
                Uploaded resume PDFs are read locally in your browser to extract plain text for
                matching against job skills. Only the extracted text needed to score fit is sent
                through the authenticated server route for analysis.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                3. How Data Is Stored &amp; Protected
              </h3>
              <p>
                Authentication and workspace data are hosted on Google Firebase Authentication and
                Cloud Firestore. Strict per-workspace security rules ensure that only invited and
                verified workspace members with the appropriate role can read or modify records.
                We do not sell personal data or use it for third-party advertising.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                4. AI Processing &amp; Third-Party Services
              </h3>
              <p>
                When you run AI features (job descriptions, resume matching, review templates,
                email drafts, or the HR assistant), relevant context is sent over encrypted HTTPS
                to the server-side Gemini API with conversation persistence disabled
                (<code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs">store: false</code>).
                Core infrastructure processors include Google Cloud / Firebase (auth and database)
                and Google Gemini API (AI text generation).
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                5. Browser Storage
              </h3>
              <p>
                A small amount of browser local storage is used purely for interface preferences
                such as your selected Day/Night mode and, if opted in on the sign-in screen, your
                remembered email address.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                6. Your Rights &amp; Data Deletion
              </h3>
              <p>
                Depending on your region (such as GDPR, CCPA, or India&apos;s DPDP Act), you may
                access, correct, export, or request deletion of your personal data. Workspace
                admins can export or delete records directly inside the app; for full account
                deletion or privacy requests, contact {renderContact()}.
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                7. Updates to This Policy
              </h3>
              <p>
                We may update this Privacy Policy as {appName} evolves. Material changes will be
                reflected by updating the &ldquo;Last updated&rdquo; date above.
              </p>
            </section>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Organizations using {appName} should review these terms against local employment and
            privacy laws.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
