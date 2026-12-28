import { Building2, CheckCircle2, Copy, Globe2, QrCode, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BILLING_CURRENCIES,
  computeBillingAmount,
  PAYMENT_METHOD_LABELS,
  PLAN_CONFIGS,
  type BillingCycle,
  type PaymentMethod,
  type PlatformBillingConfig,
} from '../types';
import { Modal } from './Modal';

interface PaymentCheckoutModalProps {
  open: boolean;
  plan: 'growth' | 'enterprise' | null;
  billingCycle: BillingCycle;
  defaultCurrency?: string;
  workspaceName: string;
  billingConfig: PlatformBillingConfig | null;
  onClose: () => void;
  onSubmitProof: (payload: {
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
  onToast: (msg: string) => void;
}

const METHOD_LIST: Array<{ id: PaymentMethod; label: string; desc: string }> = [
  { id: 'gpay', label: 'Google Pay', desc: 'UPI (INR)' },
  { id: 'phonepe', label: 'PhonePe', desc: 'UPI (INR)' },
  { id: 'paytm', label: 'Paytm', desc: 'UPI (INR)' },
  { id: 'upi', label: 'Any UPI / QR', desc: 'BHIM, CRED (INR)' },
  { id: 'bank', label: 'Bank (India)', desc: 'IMPS / NEFT / RTGS' },
  { id: 'intl_bank', label: 'Global Wire', desc: 'USD, EUR, GBP & more' },
];

export function PaymentCheckoutModal({
  open,
  plan,
  billingCycle,
  defaultCurrency = 'INR',
  workspaceName,
  billingConfig,
  onClose,
  onSubmitProof,
  onToast,
}: PaymentCheckoutModalProps) {
  const [currency, setCurrency] = useState<string>(defaultCurrency || 'INR');
  const [method, setMethod] = useState<PaymentMethod>(
    (defaultCurrency || 'INR') === 'INR' ? 'gpay' : 'intl_bank'
  );
  const [txRef, setTxRef] = useState('');
  const [note, setNote] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const orderRef = useMemo(() => {
    if (!plan) return '';
    const code = plan === 'enterprise' ? 'ENT' : 'GRO';
    const tail = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `HR-${code}-${tail}`;
  }, [plan, open]);

  const cfg = plan ? PLAN_CONFIGS[plan] : null;
  const totalInr = cfg
    ? billingCycle === 'annual'
      ? cfg.annualMonthlyPriceInr * 12
      : cfg.monthlyPriceInr
    : 0;
  const totalUsd = cfg
    ? billingCycle === 'annual'
      ? cfg.annualMonthlyPrice * 12
      : cfg.monthlyPrice
    : 0;

  const localTotal = useMemo(
    () => computeBillingAmount(currency, totalUsd, totalInr),
    [currency, totalUsd, totalInr]
  );

  const hasUpi = Boolean(billingConfig?.upiId?.trim());
  const hasBank = Boolean(billingConfig?.bankAccountNumber?.trim() && billingConfig?.bankIfsc?.trim());
  const payeeName = billingConfig?.payeeName?.trim() || 'HR Operations Suite';
  const isUpiMethod = method === 'gpay' || method === 'phonepe' || method === 'paytm' || method === 'upi';

  const upiQuery = useMemo(() => {
    if (!hasUpi || !cfg) return '';
    const params = new URLSearchParams({
      pa: billingConfig!.upiId.trim(),
      pn: payeeName,
      am: totalInr.toFixed(2),
      cu: 'INR',
      tn: `${cfg.name} ${billingCycle} ${orderRef}`.slice(0, 60),
    });
    return params.toString();
  }, [hasUpi, billingConfig, payeeName, totalInr, cfg, billingCycle, orderRef]);

  const universalUpiUri = upiQuery ? `upi://pay?${upiQuery}` : '';
  const appDeepLink = useMemo(() => {
    if (!upiQuery) return '';
    if (method === 'gpay') return `tez://upi/pay?${upiQuery}`;
    if (method === 'phonepe') return `phonepe://pay?${upiQuery}`;
    if (method === 'paytm') return `paytmmp://pay?${upiQuery}`;
    return `upi://pay?${upiQuery}`;
  }, [method, upiQuery]);

  useEffect(() => {
    let active = true;
    if (!open || !universalUpiUri || !isUpiMethod) {
      setQrUrl('');
      return;
    }
    void QRCode.toDataURL(universalUpiUri, { width: 200, margin: 1 })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, universalUpiUri, isUpiMethod]);

  useEffect(() => {
    if (open) {
      const nextCur = BILLING_CURRENCIES.some((c) => c.code === defaultCurrency) ? defaultCurrency : 'INR';
      setCurrency(nextCur);
      setMethod(nextCur === 'INR' ? 'gpay' : 'intl_bank');
      setError('');
      setTxRef('');
      setNote('');
    }
  }, [open, plan, defaultCurrency]);

  const handleCurrencyChange = (nextCode: string) => {
    setCurrency(nextCode);
    if (nextCode === 'INR' && method === 'intl_bank') {
      setMethod('gpay');
    } else if (nextCode !== 'INR' && isUpiMethod) {
      setMethod('intl_bank');
    }
  };

  const copyValue = (val: string, label: string) => {
    if (!navigator.clipboard?.writeText) {
      onToast(`Copy manually: ${val}`);
      return;
    }
    void navigator.clipboard.writeText(val).then(
      () => onToast(`${label} copied.`),
      () => onToast(`Copy manually: ${val}`)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    const requiresRef = (method === 'bank' && hasBank) || (isUpiMethod && hasUpi);
    if (requiresRef && txRef.trim().length < 6) {
      setError('Enter the UTR / Transaction Reference ID from your payment app after paying.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmitProof({
        targetPlan: plan,
        billingCycle,
        paymentMethod: method,
        transactionRef: txRef.trim(),
        amountInr: totalInr,
        amountUsd: totalUsd,
        paymentCurrency: localTotal.code,
        amountLocal: localTotal.amount,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit payment reference.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!plan || !cfg) return null;

  return (
    <Modal open={open} title={`Upgrade ${workspaceName} to ${cfg.name}`} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Order summary + currency picker */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {cfg.name} Plan · {billingCycle === 'annual' ? 'Annual billing' : 'Monthly billing'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Reference: <span className="font-mono-num font-semibold">{orderRef}</span> · Direct bank settlement
            </div>
            <label className="inline-flex items-center gap-2 pt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <Globe2 className="w-3.5 h-3.5 text-brand" />
              <span>Pay in:</span>
              <select
                aria-label="Payment currency"
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                {BILLING_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label.split(' (')[0]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-100">
              {localTotal.formatted}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {localTotal.code === 'INR'
                ? `Approx. $${totalUsd.toLocaleString('en-US')} USD`
                : `Base: ₹${totalInr.toLocaleString('en-IN')} / $${totalUsd.toLocaleString('en-US')} USD`}{' '}
              {billingCycle === 'annual' ? 'per year' : 'per month'}
            </div>
          </div>
        </div>

        {/* Method selection */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">Choose payment method</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {METHOD_LIST.map((item) => {
              const active = method === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethod(item.id)}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-brand bg-brand-soft text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold leading-tight">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment instructions */}
        {method === 'intl_bank' ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Globe2 className="w-4 h-4 text-brand" />
              Global Wire / Card Link ({localTotal.code})
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Paying in <strong>{localTotal.formatted} ({localTotal.code})</strong> from outside India? Submit this upgrade request with your preferred billing contact below — the platform owner will reply with a direct international wire (SWIFT) or card invoice for your currency. Once settled, your {cfg.name} plan activates immediately.
            </p>
            {hasBank && (
              <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Beneficiary Name</div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {billingConfig?.bankAccountName || payeeName}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Bank &amp; Routing / IFSC</div>
                  <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {billingConfig?.bankName ? `${billingConfig.bankName} · ` : ''}
                    {billingConfig?.bankIfsc}
                  </div>
                </div>
              </div>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Note: Exchange rates shown for non-INR currencies are approximate estimates; your final invoice confirms the exact amount.
            </p>
          </div>
        ) : method === 'bank' ? (
          hasBank ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Building2 className="w-4 h-4 text-brand" />
                Bank Transfer Details (INR)
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Account Name</div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {billingConfig?.bankAccountName || payeeName}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Bank Name</div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {billingConfig?.bankName || '—'}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2 border border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Account Number</div>
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                      {billingConfig?.bankAccountNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(billingConfig?.bankAccountNumber || '', 'Account number')}
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    aria-label="Copy account number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2 border border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">IFSC / Routing Code</div>
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                      {billingConfig?.bankIfsc}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(billingConfig?.bankIfsc || '', 'IFSC code')}
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    aria-label="Copy IFSC code"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-800 dark:text-amber-200">
              Bank transfer details have not been added by the platform owner yet. Try a UPI method, Global Wire, or submit your request below and the owner will send instructions.
            </div>
          )
        ) : hasUpi ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 grid sm:grid-cols-[200px_1fr] gap-5 items-center">
            <div className="flex flex-col items-center gap-2">
              <div className="w-[200px] h-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-2">
                {qrUrl ? (
                  <img src={qrUrl} alt="UPI payment QR code" className="w-full h-full object-contain" />
                ) : (
                  <QrCode className="w-10 h-10 text-slate-400" />
                )}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Scan with Google Pay, PhonePe, Paytm, or any UPI app
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Pay ₹{totalInr.toLocaleString('en-IN')} with {PAYMENT_METHOD_LABELS[method]}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  UPI settles strictly in INR directly to <strong>{payeeName}</strong>&apos;s bank account with zero gateway fees.
                  {localTotal.code !== 'INR' && ` (Estimate shown in ${localTotal.code}: ${localTotal.formatted}.)`}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2 border border-slate-200 dark:border-slate-800 text-xs">
                <div className="min-w-0">
                  <div className="text-slate-500 dark:text-slate-400">UPI ID</div>
                  <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {billingConfig?.upiId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue(billingConfig?.upiId || '', 'UPI ID')}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={appDeepLink}
                  className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Open {PAYMENT_METHOD_LABELS[method]}
                </a>
                {method !== 'upi' && (
                  <a
                    href={universalUpiUri}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Other UPI app
                  </a>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                On desktop, scan the QR code from your phone. On mobile, tap Open {PAYMENT_METHOD_LABELS[method]}.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-800 dark:text-amber-200">
            The platform owner has not configured a receiving UPI ID yet. Owners can add their UPI ID (Google Pay, PhonePe, Paytm) under <strong>My account → Receiving bank &amp; UPI setup</strong>. You can still submit your upgrade request below.
          </div>
        )}

        {/* UTR / proof entry */}
        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {method === 'intl_bank'
                ? 'Wire / Payment reference (optional)'
                : method === 'bank'
                ? 'Bank UTR / Reference number'
                : '12-digit UPI UTR / Transaction ID'}
              {(method === 'bank' && hasBank) || (isUpiMethod && hasUpi) ? ' *' : method === 'intl_bank' ? '' : ' (optional)'}
            </span>
            <input
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              maxLength={100}
              placeholder={
                method === 'intl_bank'
                  ? 'SWIFT ref or leave blank to request invoice'
                  : method === 'bank'
                  ? 'e.g. IMPS401234567890'
                  : 'e.g. 432198765432'
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num text-sm"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {method === 'intl_bank' ? 'Billing email / country note' : 'Optional note'}
            </span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder={method === 'intl_bank' ? 'e.g. London UK · card link preferred' : 'Billing contact or team size'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-brand" />
            Plan activates once the owner verifies your request.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? 'Submitting...'
                : method === 'intl_bank' && !txRef.trim()
                ? 'Request invoice & upgrade'
                : 'Submit payment proof'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
