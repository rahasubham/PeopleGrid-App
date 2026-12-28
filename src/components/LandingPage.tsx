import { ArrowRight, Check, ChevronDown, Globe2, Mic, ShieldCheck, Users } from 'lucide-react';
import React, { useState } from 'react';
import heroWorkspaceImg from '../assets/images/hero_hr_workspace_1798473340825.jpg';
import interviewPreviewImg from '../assets/images/interview_screen_preview_1798473341876.jpg';
import { PLAN_CONFIGS, type PlanTier } from '../types';
import { AppLogo } from './AppLogo';
import { LegalModal, type LegalTab } from './LegalModal';

interface LandingPageProps {
  onSignIn: () => void;
  onStartFree: () => void;
  contactEmail?: string;
}

const FAQS = [
  {
    q: 'What does Hyrloom include?',
    a: 'It combines recruitment and ATS tracking, an AI resume scanner, shareable AI voice and text interviews with scorecards, an employee directory with onboarding and offboarding checklists, leave approvals, company policies, payroll summaries, and a built-in AI HR assistant.',
  },
  {
    q: 'Do candidates need an account to complete an AI interview?',
    a: 'No. Every interview generates a private, shareable link that opens directly in any phone or laptop browser with no login or download required. You can send the link straight through Gmail, Outlook, or your default email app.',
  },
  {
    q: 'Can I manage multiple companies from one login?',
    a: 'Yes. Each company gets its own isolated workspace with custom branding, currency, team members, roles (Owner, Admin, Member), and cloud database storage. You can switch between workspaces from the sidebar header.',
  },
  {
    q: 'Is there a free plan to try before upgrading?',
    a: 'Yes. The Starter plan is free and supports up to 25 employees, 50 candidates, 10 open jobs, 10 team seats, and 3 AI interviews with scorecards so you can test the full workflow with zero risk.',
  },
  {
    q: 'How is our company and candidate data protected?',
    a: 'Every workspace is isolated by role-based cloud security rules, authentication runs through Google, verified email, or phone OTP, and all AI API keys remain private on the server rather than in the browser.',
  },
];

const INTERVIEW_STEPS = [
  {
    num: '01.',
    title: 'Create or launch from a candidate',
    detail: 'Set role details, welcome greeting, and tailored interview questions in seconds—or preview the session live before sharing.',
  },
  {
    num: '02.',
    title: 'Send one browser link via email',
    detail: 'Invite candidates or employees directly via Gmail, Outlook, or your default email app. No account creation or software install needed.',
  },
  {
    num: '03.',
    title: 'Review structured scorecards & compare',
    detail: 'Candidates speak or type at their own pace. Completed sessions sync automatically with an AI hiring scorecard and side-by-side ranking matrix.',
  },
];

export function LandingPage({ onSignIn, onStartFree, contactEmail }: LandingPageProps) {
  const [heroBroken, setHeroBroken] = useState(false);
  const [interviewBroken, setInterviewBroken] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [currency, setCurrency] = useState<'USD' | 'INR'>('USD');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<{ open: boolean; tab: LegalTab }>({ open: false, tab: 'terms' });

  const tiers: PlanTier[] = ['starter', 'growth', 'enterprise'];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 inline-flex items-center gap-2.5"
          >
            <AppLogo size="sm" />
            <span>Hyrloom</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#ai-interviews" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              AI Interviews
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          </nav>

          <button
            type="button"
            onClick={onStartFree}
            className="btn-brand px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Start free
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Multi-tenant HR platform · Hiring, AI interviews & team operations
              </p>

              <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                Run hiring, AI interviews, and daily HR from one workspace.
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Replace scattered spreadsheets and manual screening calls. Track applicants, scan resumes, send shareable voice or text interviews, manage leave approvals, and answer policy questions with a private workspace for every company.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onStartFree}
                  className="btn-brand px-6 py-3 rounded-lg text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  Create free workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Sign in to workspace
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>Free Starter plan</span>
                <span aria-hidden="true">·</span>
                <span>Google, email & phone OTP login</span>
                <span aria-hidden="true">·</span>
                <span>JSON data export anytime</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                {heroBroken ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 text-white">
                    <Users className="w-10 h-10 text-teal-200 mb-3" />
                    <div className="text-lg font-bold">Built for modern HR teams</div>
                    <p className="text-xs text-teal-100/80 mt-1 max-w-xs">
                      Recruitment, AI interviews, employees, leave, policies, and payroll in one place.
                    </p>
                  </div>
                ) : (
                  <img
                    src={heroWorkspaceImg}
                    alt="HR team reviewing candidates and hiring plans together in a bright modern office"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroBroken(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Proof strip — factual product numbers */}
        <section className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-50">0</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Candidate logins needed for AI interviews</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-50">5</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">AI HR specialist modes built in</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-50">3</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Role access levels (Owner, Admin, Member)</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-50">10</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Day and Night workspace themes</div>
            </div>
          </div>
        </section>

        {/* AI Interviews Spotlight */}
        <section id="ai-interviews" className="scroll-mt-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                {interviewBroken ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-800 to-teal-900 text-white">
                    <Mic className="w-10 h-10 text-teal-200 mb-3" />
                    <div className="text-lg font-bold">Browser-based AI interviews</div>
                    <p className="text-xs text-slate-200/80 mt-1">Voice or text responses with instant hiring scorecards.</p>
                  </div>
                ) : (
                  <img
                    src={interviewPreviewImg}
                    alt="Candidate completing a calm remote voice interview from a laptop at home"
                    referrerPolicy="no-referrer"
                    onError={() => setInterviewBroken(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div>
                <p className="text-xs font-medium text-brand">01. AI Interviews & screening</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 mt-2">
                  Screen candidates faster with shareable voice and text interviews.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                  Send a private interview link to any candidate or internal employee. Every completed session produces an objective hiring scorecard, records duration and focus changes, and updates your workspace automatically.
                </p>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {INTERVIEW_STEPS.map((step) => (
                  <div key={step.num} className="py-4 flex gap-4">
                    <span className="text-sm font-bold font-mono-num text-brand shrink-0">{step.num}</span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{step.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Bento Grid */}
        <section id="features" className="scroll-mt-20 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-10">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-brand">02. Complete HR operations</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 mt-2">
                Every core HR workflow organized cleanly in one place.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <article className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Recruitment pipeline & AI resume scanner</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  Manage open roles by department and level, move candidates across hiring stages, upload PDF resumes for instant requirement matching, and draft outreach or offer emails in one click. Launch an AI interview right from any applicant card.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Employees & recycle bin</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Track team records, onboarding and offboarding checklists, and safely restore archived employees and leave history whenever needed.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Leave approvals & payroll summaries</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Approve or decline leave requests from a central queue and review monthly and annual compensation summaries in your company currency.
                </p>
              </article>

              <article className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">AI HR assistant grounded in your company policies</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  Keep your handbook inside Company Policies (or draft new policies with the AI Policy Writer). Your built-in AI assistant answers team questions, drafts clear messages, and supports voice playback across up to 5 specialist roles: Generalist, Recruiter, Compliance, Coach, and Strategist.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <div className="flex items-center gap-2 text-brand">
                  <ShieldCheck className="w-4 h-4" />
                  <span className="text-xs font-medium">Security</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Private multi-company workspaces</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Invite colleagues by email as Admin or Member, enforce strict workspace data isolation, and switch cleanly between client companies.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <div className="flex items-center gap-2 text-brand">
                  <Globe2 className="w-4 h-4" />
                  <span className="text-xs font-medium">White-label</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Custom branding & agency kit</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Apply your company name, brand color, currency, HR signatory, and Day/Night themes. Includes an optional Sales Kit for agencies.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-2.5">
                <div className="flex items-center gap-2 text-brand">
                  <Users className="w-4 h-4" />
                  <span className="text-xs font-medium">Leadership</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Executive people brief</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Generate a concise executive summary of open roles, headcount, leave activity, and top HR priorities right from the dashboard.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-brand">03. Transparent pricing</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 mt-2">
                  Start free, upgrade when your team grows.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      billingCycle === 'monthly'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      billingCycle === 'annual'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Annual
                  </button>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCurrency('USD')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      currency === 'USD'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    USD
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrency('INR')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                      currency === 'INR'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    INR
                  </button>
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6 items-stretch">
              {tiers.map((tierId) => {
                const plan = PLAN_CONFIGS[tierId];
                const isGrowth = tierId === 'growth';
                const price =
                  currency === 'USD'
                    ? billingCycle === 'annual'
                      ? plan.annualMonthlyPrice
                      : plan.monthlyPrice
                    : billingCycle === 'annual'
                      ? plan.annualMonthlyPriceInr
                      : plan.monthlyPriceInr;
                const formatted = currency === 'USD' ? `$${price}` : `₹${price.toLocaleString('en-IN')}`;

                return (
                  <article
                    key={tierId}
                    className={`rounded-2xl p-7 flex flex-col justify-between gap-6 border ${
                      isGrowth
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                    }`}
                  >
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{plan.name}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{plan.tagline}</p>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold font-mono-num text-slate-900 dark:text-slate-50">
                          {formatted}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {price === 0 ? 'forever' : '/ month'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {plan.limits.employees.toLocaleString()} employees · {plan.limits.aiInterviews} AI interviews · {plan.limits.seats} seats
                      </div>

                      <ul className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                        {plan.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                            <Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={onStartFree}
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold whitespace-nowrap ${
                        isGrowth
                          ? 'btn-brand'
                          : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {tierId === 'starter' ? 'Start free' : `Start with ${plan.name}`}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-8">
            <div>
              <p className="text-xs font-medium text-brand">04. Common questions</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 mt-2">
                Frequently asked questions
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open && (
                      <p className="pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="bg-white dark:bg-slate-900">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              Set up your company workspace in under two minutes.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
              Start on the free Starter plan with sample HR data ready to load, invite your team, and run your first AI interview today.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onStartFree}
                className="btn-brand px-7 py-3 rounded-lg text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                Create free workspace
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
            <AppLogo size="sm" />
            <span>Hyrloom</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a href="#ai-interviews" className="hover:text-slate-900 dark:hover:text-white">AI Interviews</a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">Features</a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">Pricing</a>
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, tab: 'terms' })}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, tab: 'privacy' })}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              Sign in
            </button>
          </div>

          <div>© {new Date().getFullYear()} Hyrloom</div>
        </div>
      </footer>

      <LegalModal
        open={legalModal.open}
        initialTab={legalModal.tab}
        contact={contactEmail}
        onClose={() => setLegalModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
