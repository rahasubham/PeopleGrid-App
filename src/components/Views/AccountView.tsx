import type { User } from 'firebase/auth';
import { Check, Crown, Database, Eye, Globe2, Landmark, Lock, Moon, Palette, Smartphone, Sparkles, Sun } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  BILLING_CURRENCIES,
  computeBillingAmount,
  FONT_METADATA,
  FONT_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PLAN_CONFIGS,
  THEME_PRESETS,
  type BillingCycle,
  type FontName,
  type PaymentMethod,
  type PlanTier,
  type PlatformBillingConfig,
  type ThemePresetName,
  type UpgradeRequest,
  type UserPrivate,
  type UserPublic,
  type Workspace,
} from '../../types';
import { PaymentCheckoutModal } from '../PaymentCheckoutModal';

interface AccountUsage {
  employees: number;
  candidates: number;
  jobs: number;
  policies: number;
  members: number;
}

interface AccountViewProps {
  user: User;
  userPub: UserPublic;
  userPriv: UserPrivate;
  workspace: Workspace | null;
  usage: AccountUsage;
  isAdmin: boolean;
  isPlatformAdmin: boolean;
  previewPlan: 'owner' | PlanTier;
  onChangePreviewPlan: (mode: 'owner' | PlanTier) => void;
  isDark: boolean;
  onToggleDarkMode: () => void;
  upgradeRequests: UpgradeRequest[];
  billingConfig: PlatformBillingConfig | null;
  onSaveBillingConfig: (cfg: Omit<PlatformBillingConfig, 'updatedAt'>) => Promise<void>;
  onSaveProfile: (updates: { displayName?: string; phone?: string; theme?: ThemePresetName; font?: FontName }) => Promise<void>;
  onRequestUpgrade: (payload: {
    targetPlan: 'growth' | 'enterprise';
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethod;
    transactionRef: string;
    amountInr: number;
    amountUsd: number;
    paymentCurrency: string;
    amountLocal: number;
    note: string;
  }) => Promise<void>;
  onCancelUpgradeRequest: (requestId: string) => Promise<void>;
  onResolveUpgradeRequest: (req: UpgradeRequest, decision: 'Approved' | 'Rejected') => Promise<void>;
  onChangeWorkspacePlan: (plan: PlanTier) => Promise<void>;
  onSignOut: () => Promise<void>;
  onToast: (msg: string) => void;
}

const USAGE_ITEMS: Array<{ key: keyof AccountUsage; label: string; limitKey: keyof typeof PLAN_CONFIGS.starter.limits }> = [
  { key: 'employees', label: 'Employees', limitKey: 'employees' },
  { key: 'candidates', label: 'Candidates', limitKey: 'candidates' },
  { key: 'jobs', label: 'Jobs', limitKey: 'jobs' },
  { key: 'policies', label: 'Policies', limitKey: 'policies' },
  { key: 'members', label: 'Team seats', limitKey: 'seats' },
];

export function AccountView({
  user,
  userPub,
  userPriv,
  workspace,
  usage,
  isAdmin,
  isPlatformAdmin,
  previewPlan,
  onChangePreviewPlan,
  isDark,
  onToggleDarkMode,
  upgradeRequests,
  billingConfig,
  onSaveBillingConfig,
  onSaveProfile,
  onRequestUpgrade,
  onCancelUpgradeRequest,
  onResolveUpgradeRequest,
  onChangeWorkspacePlan,
  onSignOut,
  onToast,
}: AccountViewProps) {
  const [displayName, setDisplayName] = useState(userPub.displayName || user.displayName || '');
  const [phone, setPhone] = useState(userPriv.phone || '');
  const [saving, setSaving] = useState(false);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const [billingCurrency, setBillingCurrency] = useState<string>(() => {
    const sym = workspace?.currency || '₹';
    const match = BILLING_CURRENCIES.find((c) => c.symbol.trim() === sym.trim() || c.code === sym.trim());
    return match ? match.code : 'INR';
  });
  const [checkoutPlan, setCheckoutPlan] = useState<'growth' | 'enterprise' | null>(null);
  const [resolvingId, setResolvingId] = useState('');

  // Owner receiving bank / UPI config state
  const [upiId, setUpiId] = useState(billingConfig?.upiId || '');
  const [payeeName, setPayeeName] = useState(billingConfig?.payeeName || '');
  const [bankAccountName, setBankAccountName] = useState(billingConfig?.bankAccountName || '');
  const [bankName, setBankName] = useState(billingConfig?.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(billingConfig?.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(billingConfig?.bankIfsc || '');
  const [savingBilling, setSavingBilling] = useState(false);

  useEffect(() => {
    setDisplayName(userPub.displayName || user.displayName || '');
  }, [userPub.displayName, user.displayName]);

  useEffect(() => {
    setPhone(userPriv.phone || '');
  }, [userPriv.phone]);

  useEffect(() => {
    setUpiId(billingConfig?.upiId || '');
    setPayeeName(billingConfig?.payeeName || '');
    setBankAccountName(billingConfig?.bankAccountName || '');
    setBankName(billingConfig?.bankName || '');
    setBankAccountNumber(billingConfig?.bankAccountNumber || '');
    setBankIfsc(billingConfig?.bankIfsc || '');
  }, [billingConfig]);

  const isPreviewing = isPlatformAdmin && previewPlan !== 'owner';
  const currentPlan: PlanTier = isPreviewing ? previewPlan : (workspace?.plan || 'starter');
  const planConfig = PLAN_CONFIGS[currentPlan];
  const hasPremiumAccess = (isPlatformAdmin && !isPreviewing) || planConfig.premiumThemes;
  const pendingRequest = upgradeRequests.find((r) => r.status === 'Pending') || null;
  const allPendingRequests = upgradeRequests.filter((r) => r.status === 'Pending');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({ displayName, phone });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBilling(true);
    try {
      await onSaveBillingConfig({
        upiId,
        payeeName,
        bankAccountName,
        bankName,
        bankAccountNumber,
        bankIfsc,
        supportContact: userPriv.email || user.email || '',
      });
    } finally {
      setSavingBilling(false);
    }
  };

  const scrollToPlans = () => {
    document.getElementById('account-plans-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Profile Hero Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="h-24" style={{ background: 'linear-gradient(120deg, var(--brand), #0f172a)' }} />
        <div className="px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-11 mb-4">
            <div className="w-20 h-20 rounded-full border-4 border-white dark:border-slate-900 overflow-hidden bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-2xl font-bold text-slate-700 dark:text-slate-200">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                (displayName[0] || 'U').toUpperCase()
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={scrollToPlans}
                className="btn-brand px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                {planConfig.name} plan
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{displayName || 'HR User'}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {userPriv.email || user.phoneNumber || 'Phone verified account'}
            {workspace ? ` · ${workspace.name}` : ''}
          </p>
        </div>
      </div>

      {/* Plan & Database Storage Section */}
      {workspace && (
        <section
          id="account-plans-section"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-brand" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Plan &amp; database storage</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pay in INR (Google Pay, PhonePe, Paytm, UPI, Bank) or USD, EUR, GBP, AED, SGD and more via Global Wire / Card Link.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Globe2 className="w-3.5 h-3.5 text-brand" />
                <select
                  aria-label="Billing currency"
                  value={billingCurrency}
                  onChange={(e) => setBillingCurrency(e.target.value)}
                  className="bg-transparent outline-none font-semibold text-xs cursor-pointer"
                >
                  {BILLING_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">
                      {c.code} ({c.symbol.trim()})
                    </option>
                  ))}
                </select>
              </label>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['monthly', 'annual'] as const).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBillingCycle(cycle)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      billingCycle === cycle
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cycle === 'annual' ? 'Annual (Save 17%)' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Owner-only Plan Preview Switcher */}
          {isPlatformAdmin && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Eye className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Owner preview mode (see what buyers see)
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Switch between customer tiers to test every lock badge across AI specialists, Policy Writer, Executive Brief, and themes without changing your real plan.
                  </div>
                </div>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                {(
                  [
                    { id: 'owner', label: 'Owner (all open)' },
                    { id: 'starter', label: 'Starter' },
                    { id: 'growth', label: 'Growth' },
                    { id: 'enterprise', label: 'Enterprise' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePreviewPlan(opt.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      previewPlan === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live storage meters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {USAGE_ITEMS.map(({ key, label, limitKey }) => {
              const count = usage[key];
              const max = planConfig.limits[limitKey];
              const pct = Math.min(100, Math.round((count / Math.max(1, max)) * 100));
              const nearLimit = pct >= 80;
              return (
                <div
                  key={key}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">{label}</span>
                    <span className={`font-mono-num font-semibold ${nearLimit ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}`}>
                      {count}/{max}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: nearLimit ? '#d97706' : 'var(--brand)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pending upgrade request banner */}
          {pendingRequest && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-sm">
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Payment verification pending: {PLAN_CONFIGS[pendingRequest.targetPlan].name} ({pendingRequest.billingCycle})
                </div>
                <div className="text-xs text-amber-800/80 dark:text-amber-300/80 flex flex-wrap gap-x-2 gap-y-0.5">
                  <span>By {pendingRequest.requestedByName}</span>
                  {pendingRequest.paymentMethod && (
                    <span>· {PAYMENT_METHOD_LABELS[pendingRequest.paymentMethod]}</span>
                  )}
                  {typeof pendingRequest.amountLocal === 'number' && pendingRequest.amountLocal > 0 && pendingRequest.paymentCurrency ? (
                    <span className="font-mono-num">
                      · {pendingRequest.paymentCurrency} {pendingRequest.amountLocal.toLocaleString('en-US')}
                    </span>
                  ) : typeof pendingRequest.amountInr === 'number' && pendingRequest.amountInr > 0 ? (
                    <span className="font-mono-num">· ₹{pendingRequest.amountInr.toLocaleString('en-IN')}</span>
                  ) : null}
                  {pendingRequest.transactionRef && (
                    <span className="font-mono-num font-semibold">· Ref: {pendingRequest.transactionRef}</span>
                  )}
                  {pendingRequest.note && <span>· “{pendingRequest.note}”</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isPlatformAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={resolvingId === pendingRequest.id}
                      onClick={async () => {
                        setResolvingId(pendingRequest.id);
                        try {
                          await onResolveUpgradeRequest(pendingRequest, 'Approved');
                        } finally {
                          setResolvingId('');
                        }
                      }}
                      className="btn-brand px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Verify &amp; activate
                    </button>
                    <button
                      type="button"
                      disabled={resolvingId === pendingRequest.id}
                      onClick={async () => {
                        setResolvingId(pendingRequest.id);
                        try {
                          await onResolveUpgradeRequest(pendingRequest, 'Rejected');
                        } finally {
                          setResolvingId('');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void onCancelUpgradeRequest(pendingRequest.id)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
                  >
                    Cancel request
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Plan comparison cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {(['starter', 'growth', 'enterprise'] as const).map((tier) => {
              const cfg = PLAN_CONFIGS[tier];
              const isCurrent = currentPlan === tier;
              const priceInr = billingCycle === 'annual' ? cfg.annualMonthlyPriceInr : cfg.monthlyPriceInr;
              const priceUsd = billingCycle === 'annual' ? cfg.annualMonthlyPrice : cfg.monthlyPrice;
              const displayPrice = computeBillingAmount(billingCurrency, priceUsd, priceInr);
              const isRecommended = tier === 'growth';
              const isDowngrade =
                (currentPlan === 'enterprise' && tier !== 'enterprise') ||
                (currentPlan === 'growth' && tier === 'starter');
              return (
                <div
                  key={tier}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-all duration-150 ${
                    isCurrent
                      ? 'border-brand bg-brand-soft shadow-sm'
                      : isRecommended
                      ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 shadow-sm hover:border-[var(--brand)]/60'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{cfg.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cfg.tagline}</p>
                      </div>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold text-brand whitespace-nowrap">Active</span>
                      )}
                      {!isCurrent && isRecommended && (
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          Popular
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
                          {displayPrice.formatted}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {priceUsd === 0 ? 'forever' : '/ month'}
                        </span>
                      </div>
                      {priceUsd > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                          {displayPrice.code === 'INR'
                            ? `Approx. $${priceUsd}/mo · GPay, PhonePe, Paytm, Bank`
                            : `Base: ₹${priceInr.toLocaleString('en-IN')} / $${priceUsd} USD · Global Wire or INR UPI`}
                        </div>
                      )}
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                      {cfg.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isCurrent ? (
                    <div className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Current plan
                    </div>
                  ) : tier === 'starter' || isDowngrade ? (
                    isPlatformAdmin ? (
                      <button
                        type="button"
                        onClick={() => void onChangeWorkspacePlan(tier)}
                        className="w-full py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Switch to {cfg.name}
                      </button>
                    ) : (
                      <div className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                        {tier === 'starter' ? 'Base tier' : 'Contact owner'}
                      </div>
                    )
                  ) : !isAdmin && !isPlatformAdmin ? (
                    <div className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                      Ask workspace admin
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={Boolean(pendingRequest) && !isPlatformAdmin}
                        onClick={() => setCheckoutPlan(tier)}
                        className={`w-full py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          isRecommended ? 'btn-brand' : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        {pendingRequest?.targetPlan === tier ? 'Verification pending' : `Pay & upgrade to ${cfg.name}`}
                      </button>
                      {isPlatformAdmin && (
                        <button
                          type="button"
                          onClick={() => void onChangeWorkspacePlan(tier)}
                          className="w-full py-1.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                        >
                          Owner: activate directly
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* AI & Feature Comparison Table */}
          <div className="pt-2 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Compare AI &amp; workspace features</h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Feature</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Starter</th>
                    <th className="px-3 py-2.5 font-semibold text-center text-brand">Growth</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {[
                    { label: 'AI Response modes', starter: 'Fast', growth: 'Fast + Balanced', enterprise: 'Fast + Balanced + Deep' },
                    { label: 'AI Specialist Chatbots', starter: '1 (Generalist)', growth: '4 Specialists', enterprise: 'All 5 incl. Strategist' },
                    { label: 'Resume matcher, JDs & emails', starter: true, growth: true, enterprise: true },
                    { label: 'AI Policy Writer (handbook drafts)', starter: false, growth: true, enterprise: true },
                    { label: 'AI Executive People Brief', starter: false, growth: false, enterprise: true },
                    { label: 'Custom Day/Night themes & fonts', starter: '4 themes', growth: 'All 10 + 6 fonts', enterprise: 'All 10 + 6 fonts' },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{row.label}</td>
                      {(['starter', 'growth', 'enterprise'] as const).map((col) => {
                        const val = row[col];
                        return (
                          <td key={col} className="px-3 py-2.5 text-center">
                            {val === true ? (
                              <Check className="w-4 h-4 text-emerald-600 inline-block" aria-label="Included" />
                            ) : val === false ? (
                              <span className="text-slate-400" aria-label="Not included">—</span>
                            ) : (
                              <span className={col === 'growth' ? 'font-semibold text-slate-900 dark:text-slate-100' : ''}>
                                {val}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Supported payment badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>Methods: Google Pay · PhonePe · Paytm · UPI QR · Bank Transfer · Global Wire (10 currencies)</span>
            <span>Direct-to-bank settlement</span>
          </div>

          {/* Extra pending requests list for platform admin */}
          {isPlatformAdmin && allPendingRequests.length > 1 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Additional pending verifications ({allPendingRequests.length - 1})
              </div>
              {allPendingRequests.slice(1).map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                >
                  <span>
                    {req.requestedByName} · <strong>{PLAN_CONFIGS[req.targetPlan].name}</strong>
                    {req.paymentMethod ? ` (${PAYMENT_METHOD_LABELS[req.paymentMethod]})` : ''}
                    {req.transactionRef ? ` · UTR: ${req.transactionRef}` : ''}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onResolveUpgradeRequest(req, 'Approved')}
                      className="btn-brand px-2.5 py-1 rounded text-xs font-semibold cursor-pointer"
                    >
                      Verify &amp; activate
                    </button>
                    <button
                      type="button"
                      onClick={() => void onResolveUpgradeRequest(req, 'Rejected')}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Owner-only Receiving Bank & UPI Configuration */}
      {isPlatformAdmin && (
        <form
          onSubmit={handleSaveBilling}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-brand" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Receiving bank &amp; UPI setup (owner only)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your own UPI ID and bank details here. When customers pay via Google Pay, PhonePe, Paytm, QR, or bank transfer, money goes straight into your linked bank account.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Your UPI ID (GPay / PhonePe / Paytm)</span>
              <input
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                maxLength={120}
                placeholder="yourname@okhdfcbank"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Payee / Business name *</span>
              <input
                required
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                maxLength={120}
                placeholder="Your Name or Company"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Bank account holder name (optional)</span>
              <input
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
                maxLength={120}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Bank name (optional)</span>
              <input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                maxLength={120}
                placeholder="e.g. HDFC Bank, SBI, ICICI"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Bank account number (optional)</span>
              <input
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                maxLength={40}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num text-sm"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">IFSC / Routing code (optional)</span>
              <input
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value)}
                maxLength={30}
                placeholder="e.g. HDFC0001234"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num text-sm uppercase"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingBilling}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingBilling ? 'Saving...' : 'Save payment details'}
            </button>
          </div>
        </form>
      )}

      {/* Custom Themes & Typography */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-brand" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Custom themes &amp; typography</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every theme includes a tailored Day and Night interface. Toggle below to preview and switch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Day / Night Mode Switcher */}
            <div
              role="group"
              aria-label="Interface brightness mode"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60"
            >
              <button
                type="button"
                aria-pressed={!isDark}
                onClick={() => {
                  if (isDark) onToggleDarkMode();
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  !isDark
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Day
              </button>
              <button
                type="button"
                aria-pressed={isDark}
                onClick={() => {
                  if (!isDark) onToggleDarkMode();
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  isDark
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Night
              </button>
            </div>

            {!hasPremiumAccess && (
              <button
                type="button"
                onClick={scrollToPlans}
                className="text-xs font-semibold text-brand inline-flex items-center gap-1 cursor-pointer hover:underline px-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Unlock 6 premium
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(Object.keys(THEME_PRESETS) as ThemePresetName[]).map((name) => {
            const preset = THEME_PRESETS[name];
            const isPremium = Boolean(preset?.premium);
            const locked = isPremium && !hasPremiumAccess;
            const selected = (userPriv.theme || 'Default') === name;

            const lightSwatch = preset
              ? preset.light
              : {
                  side: '#0f172a',
                  bg: '#f8fafc',
                  card: '#ffffff',
                  brand: workspace?.brandColor || '#0f766e',
                };
            const darkSwatch = preset
              ? preset.dark
              : {
                  side: '#020617',
                  bg: '#0f172a',
                  card: '#1e293b',
                  brand: workspace?.brandColor || '#14b8a6',
                };

            const activeSwatch = isDark ? darkSwatch : lightSwatch;
            const pairedSwatch = isDark ? lightSwatch : darkSwatch;

            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  if (locked) {
                    onToast(`${name} is a premium theme. Upgrade to Growth or Enterprise to unlock it.`);
                    scrollToPlans();
                    return;
                  }
                  void onSaveProfile({ theme: name });
                }}
                className={`rounded-xl border p-2.5 text-left space-y-2 transition-all cursor-pointer ${
                  selected
                    ? 'border-brand ring-2 ring-[var(--brand)]/25'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                } ${locked ? 'opacity-75' : ''}`}
              >
                {/* Live Active Mode Preview */}
                <div className="h-12 rounded-lg overflow-hidden border border-slate-200/70 dark:border-slate-700/70 flex flex-col">
                  <div className="flex-1 flex">
                    <div className="w-1/3 h-full" style={{ backgroundColor: activeSwatch.side }} />
                    <div className="flex-1 h-full flex items-center justify-center gap-1" style={{ backgroundColor: activeSwatch.bg }}>
                      <span className="w-5 h-3.5 rounded-sm border border-black/10" style={{ backgroundColor: activeSwatch.card }} />
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: activeSwatch.brand }} />
                    </div>
                  </div>
                  {/* Opposite Day/Night paired bar */}
                  <div className="h-2 flex border-t border-black/10" title={isDark ? 'Paired Day palette' : 'Paired Night palette'}>
                    <div className="w-1/3 h-full" style={{ backgroundColor: pairedSwatch.side }} />
                    <div className="flex-1 h-full" style={{ backgroundColor: pairedSwatch.bg }} />
                    <div className="w-1/4 h-full" style={{ backgroundColor: pairedSwatch.brand }} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{name}</span>
                  {locked ? (
                    <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                  ) : selected ? (
                    <Check className="w-3 h-3 text-brand shrink-0" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Typography Gallery */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Typography</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Choose the font style applied across headings, tables, and conversations.
              </div>
            </div>
            <span className="text-xs font-semibold text-brand">
              {userPriv.font || 'Plus Jakarta Sans'}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FONT_OPTIONS.map((fontName) => {
              const meta = FONT_METADATA[fontName];
              const selected = (userPriv.font || 'Plus Jakarta Sans') === fontName;
              const fontCss = `"${fontName}", ${meta.isSerif ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
              return (
                <button
                  key={fontName}
                  type="button"
                  onClick={() => void onSaveProfile({ font: fontName as FontName })}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1.5 ${
                    selected
                      ? 'border-brand bg-brand-soft ring-1 ring-[var(--brand)]/25'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="text-2xl font-bold leading-none text-slate-900 dark:text-slate-100"
                      style={{ fontFamily: fontCss }}
                    >
                      Aa
                    </span>
                    {selected && <Check className="w-4 h-4 text-brand shrink-0 mt-0.5" />}
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100" style={{ fontFamily: fontCss }}>
                    {fontName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {meta.style} · {meta.sample}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Profile Details Form */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 max-w-2xl"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Profile details</h2>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Display name</span>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={100}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Email</span>
          <input
            disabled
            value={userPriv.email || 'Not linked (signed in with phone)'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-500"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Phone number (private)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 010 9900"
            maxLength={32}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>

      {workspace && (
        <PaymentCheckoutModal
          open={Boolean(checkoutPlan)}
          plan={checkoutPlan}
          billingCycle={billingCycle}
          defaultCurrency={billingCurrency}
          workspaceName={workspace.name}
          billingConfig={billingConfig}
          onClose={() => setCheckoutPlan(null)}
          onSubmitProof={onRequestUpgrade}
          onToast={onToast}
        />
      )}
    </div>
  );
}
