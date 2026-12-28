import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Globe2,
  LogOut,
  Mail,
  Mic,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import loginHero from '../assets/images/login_workspace_hero_1798387066933.jpg';
import { COUNTRY_DIAL_CODES, CURRENCY_OPTIONS, type WorkspaceInvite } from '../types';
import { AppLogo } from './AppLogo';
import { LegalModal, type LegalTab } from './LegalModal';

type AuthMode = 'signin' | 'signup' | 'forgot';
type AuthMethod = 'email' | 'phone';
type ForgotMethod = 'email' | 'phone';

const REMEMBER_EMAIL_KEY = 'hr_suite_remembered_email';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  onSendPhoneOtp: (phoneE164: string) => Promise<boolean>;
  onVerifyPhoneOtp: (code: string, isRecovery?: boolean) => Promise<void>;
  onResetPhoneOtp: () => void;
  onCompletePhonePasswordReset: (emailForLink: string, newPassword: string) => Promise<boolean>;
  onCancelPhoneRecovery: (continueSignedIn: boolean) => Promise<void>;
  phoneRecoveryActive: boolean;
  phoneRecoveryEmail: string;
  phoneRecoveryHasPassword: boolean;
  otpSentTo: string;
  signingIn: boolean;
  error: string;
  notice: string;
  clearFeedback: () => void;
  initialMode?: 'signin' | 'signup';
  onBackToHome?: () => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-teal-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export function AuthGate({
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onSendPhoneOtp,
  onVerifyPhoneOtp,
  onResetPhoneOtp,
  onCompletePhonePasswordReset,
  onCancelPhoneRecovery,
  phoneRecoveryActive,
  phoneRecoveryEmail,
  phoneRecoveryHasPassword,
  otpSentTo,
  signingIn,
  error,
  notice,
  clearFeedback,
  initialMode = 'signin',
  onBackToHome,
}: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [method, setMethod] = useState<AuthMethod>('email');
  const [forgotMethod, setForgotMethod] = useState<ForgotMethod>('email');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberEmail, setRememberEmail] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModal, setLegalModal] = useState<{ open: boolean; tab: LegalTab }>({ open: false, tab: 'terms' });
  const [localError, setLocalError] = useState('');
  const [resetEmailCooldown, setResetEmailCooldown] = useState(0);

  // Phone OTP & recovery state
  const [dialCode, setDialCode] = useState('+1');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [recoveryEmailInput, setRecoveryEmailInput] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');
  const [showRecoveryPw, setShowRecoveryPw] = useState(false);

  useEffect(() => {
    if (phoneRecoveryActive) {
      setMode('forgot');
      setForgotMethod('phone');
      setRecoveryEmailInput(phoneRecoveryEmail || '');
      setRecoveryPassword('');
      setRecoveryConfirm('');
      setLocalError('');
    }
  }, [phoneRecoveryActive, phoneRecoveryEmail]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => setResendCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (resetEmailCooldown <= 0) return;
    const t = window.setInterval(() => setResetEmailCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [resetEmailCooldown]);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const recoveryStrength = useMemo(() => getPasswordStrength(recoveryPassword), [recoveryPassword]);
  const displayError = localError || error;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError('');
    clearFeedback();
    if (next !== 'signup') {
      setConfirmPassword('');
    }
    if (next === 'forgot') {
      setForgotMethod(method === 'phone' ? 'phone' : 'email');
    } else {
      onResetPhoneOtp();
      setOtpCode('');
    }
  };

  const switchMethod = (next: AuthMethod) => {
    setMethod(next);
    setLocalError('');
    clearFeedback();
    if (next === 'email') {
      onResetPhoneOtp();
      setOtpCode('');
    }
  };

  const switchForgotMethod = (next: ForgotMethod) => {
    setForgotMethod(next);
    setLocalError('');
    clearFeedback();
    if (next === 'email') {
      onResetPhoneOtp();
      setOtpCode('');
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearFeedback();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLocalError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      const ok = await onPasswordReset(cleanEmail);
      if (ok) {
        setResetEmailCooldown(30);
      }
      return;
    }

    if (mode === 'signin') {
      try {
        if (rememberEmail) window.localStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
        else window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      } catch {
        // Ignore storage errors
      }
      await onEmailSignIn(cleanEmail, password);
      return;
    }

    // Sign up validation
    if (!fullName.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setLocalError('Please accept the terms of service to create your account.');
      return;
    }
    await onEmailSignUp(fullName.trim(), cleanEmail, password);
  };

  const handlePhoneSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLocalError('');
    clearFeedback();
    const digits = phoneInput.replace(/[^\d]/g, '');
    if (digits.length < 6 || digits.length > 15) {
      setLocalError('Please enter a valid mobile number.');
      return;
    }
    const e164 = `${dialCode}${digits}`;
    const ok = await onSendPhoneOtp(e164);
    if (ok) {
      setOtpCode('');
      setResendCooldown(30);
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearFeedback();
    const cleaned = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setLocalError('Enter the 6-digit verification code.');
      return;
    }
    await onVerifyPhoneOtp(cleaned, mode === 'forgot' && forgotMethod === 'phone');
  };

  const handlePhoneRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearFeedback();
    const targetEmail = (phoneRecoveryEmail || recoveryEmailInput).trim();
    if (!phoneRecoveryHasPassword && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setLocalError('Please enter a valid email address to link with your new password.');
      return;
    }
    if (recoveryPassword.length < 6) {
      setLocalError('New password must be at least 6 characters.');
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setLocalError('New passwords do not match.');
      return;
    }
    await onCompletePhonePasswordReset(targetEmail, recoveryPassword);
  };

  return (
    <div className="min-h-screen bg-slate-100/90 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6 md:p-10 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-40 dark:opacity-20"
        style={{
          background:
            'radial-gradient(60% 50% at 18% 15%, color-mix(in srgb, var(--brand) 18%, transparent), transparent 70%), radial-gradient(50% 45% at 88% 85%, color-mix(in srgb, var(--brand) 14%, transparent), transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1060px] grid md:grid-cols-[1.08fr_1fr] items-stretch bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(15,23,42,0.22)]">
        {/* Visual brand panel */}
        <div className="relative hidden md:flex flex-col justify-between min-h-[650px] bg-slate-900 overflow-hidden">
          <img
            src={loginHero}
            alt="Sunlit modern executive workspace"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/48 to-slate-950/32" />

          <div className="relative z-10 p-10 flex items-center gap-3 text-white">
            <AppLogo size="md" />
            <div>
              <div className="text-base font-bold tracking-tight leading-tight">Hyrloom</div>
              <div className="text-[11px] text-white/70">People &amp; Hiring Platform</div>
            </div>
          </div>

          <div className="relative z-10 p-10 pt-0 text-white space-y-6">
            <div className="space-y-3">
              <h1 className="text-[32px] font-extrabold leading-[1.15] tracking-tight text-balance">
                Modern people ops, built for global teams.
              </h1>
              <p className="text-sm text-slate-200/95 max-w-sm leading-relaxed">
                Unify hiring, onboarding, leave, payroll reviews, and your personalized HR assistant in one calm workspace.
              </p>
            </div>

            <div className="grid gap-3 pt-5 border-t border-white/15 text-xs text-slate-100/95">
              <div className="flex items-center gap-3">
                <Globe2 className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Multi-currency workspaces &amp; global billing</span>
              </div>
              <div className="flex items-center gap-3">
                <Mic className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Personal AI HR avatar with natural voice</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0" />
                <span>Role-based workspace access &amp; isolated records</span>
              </div>
            </div>
          </div>
        </div>

        {/* Auth form panel */}
        <div className="p-7 sm:p-10 md:p-12 flex flex-col justify-center bg-white dark:bg-slate-900">
          {onBackToHome && !phoneRecoveryActive && (
            <button
              type="button"
              onClick={onBackToHome}
              className="self-start mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to overview
            </button>
          )}
          {/* App icon + greeting */}
          <div className="flex items-center gap-3 mb-2 md:hidden">
            <AppLogo size="lg" />
            <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              Hyrloom
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              {phoneRecoveryActive
                ? 'Set new password'
                : mode === 'forgot'
                  ? 'Reset password'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Welcome back'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {phoneRecoveryActive
                ? phoneRecoveryHasPassword
                  ? 'Your phone number is verified. Choose a new password to finish signing in.'
                  : 'Your phone is verified. Link an email and password for easier sign-in anytime.'
                : mode === 'forgot'
                  ? 'Recover access using your email link or SMS phone verification.'
                  : mode === 'signup'
                    ? 'Create your account with email & password, phone OTP, or Google.'
                    : 'Sign in to continue to Hyrloom.'}
            </p>
          </div>

          {/* Mode switch (Sign in / Create account) */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 mb-5 border border-slate-200/70 dark:border-slate-700/50">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {/* Method switch (Email / Phone OTP) */}
          {mode !== 'forgot' && (
            <div className="flex gap-4 border-b border-slate-200 dark:border-slate-800 mb-5">
              <button
                type="button"
                onClick={() => switchMethod('email')}
                className={`pb-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  method === 'email'
                    ? 'border-brand text-brand'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Email & password
              </button>
              <button
                type="button"
                onClick={() => switchMethod('phone')}
                className={`pb-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  method === 'phone'
                    ? 'border-brand text-brand'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Phone OTP
              </button>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-200"
            >
              {displayError}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200"
            >
              {notice}
            </div>
          )}

          {/* Forgot Password Back Button & Method Switch */}
          {mode === 'forgot' && !phoneRecoveryActive && (
            <div className="mb-4 space-y-3">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to sign in
              </button>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/50">
                <button
                  type="button"
                  onClick={() => switchForgotMethod('email')}
                  className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    forgotMethod === 'email'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Via email link
                </button>
                <button
                  type="button"
                  onClick={() => switchForgotMethod('phone')}
                  className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    forgotMethod === 'phone'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Via phone OTP
                </button>
              </div>
            </div>
          )}

          {/* Post-OTP Set New Password Form */}
          {phoneRecoveryActive && (
            <form onSubmit={handlePhoneRecoverySubmit} className="space-y-3.5">
              {phoneRecoveryEmail ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                  Verified account: <strong className="text-slate-900 dark:text-slate-100">{phoneRecoveryEmail}</strong>
                </div>
              ) : (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Email address to link</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={recoveryEmailInput}
                    onChange={(e) => setRecoveryEmailInput(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
              )}

              <div className="space-y-1">
                <label htmlFor="recovery-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="recovery-password"
                    type={showRecoveryPw ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    aria-label={showRecoveryPw ? 'Hide password' : 'Show password'}
                    onClick={() => setShowRecoveryPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showRecoveryPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {recoveryPassword.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((bar) => (
                        <div
                          key={bar}
                          className={`h-1 rounded-full ${
                            recoveryStrength.score >= bar ? recoveryStrength.color : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Strength: <span className="font-semibold text-slate-700 dark:text-slate-300">{recoveryStrength.label}</span>
                    </div>
                  </div>
                )}
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Confirm new password</span>
                <input
                  type={showRecoveryPw ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={recoveryConfirm}
                  onChange={(e) => setRecoveryConfirm(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
                {recoveryConfirm.length > 0 && (
                  <span
                    className={`block text-[11px] font-medium ${
                      recoveryPassword === recoveryConfirm
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {recoveryPassword === recoveryConfirm ? 'Passwords match' : 'Passwords do not match'}
                  </span>
                )}
              </label>

              <button
                type="submit"
                disabled={signingIn}
                className="w-full btn-brand py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {signingIn ? 'Updating password...' : phoneRecoveryHasPassword ? 'Save new password & sign in' : 'Link email, set password & sign in'}
              </button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => void onCancelPhoneRecovery(true)}
                  className="font-semibold text-brand hover:underline cursor-pointer"
                >
                  Skip &amp; continue with phone
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onCancelPhoneRecovery(false);
                    switchMode('forgot');
                    switchForgotMethod('email');
                  }}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Reset via email instead
                </button>
              </div>
            </form>
          )}

          {/* Email Sign In / Sign Up / Forgot Password via Email */}
          {!phoneRecoveryActive && ((mode !== 'forgot' && method === 'email') || (mode === 'forgot' && forgotMethod === 'email')) && (
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">

              {mode === 'signup' && (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Full name</span>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    maxLength={100}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Email address</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              {mode !== 'forgot' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {mode === 'signup' && password.length > 0 && (
                    <div className="pt-1.5 space-y-1.5">
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((bar) => (
                          <div
                            key={bar}
                            className={`h-1 rounded-full ${
                              strength.score >= bar ? strength.color : 'bg-slate-200 dark:bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          Strength: <span className="font-semibold text-slate-700 dark:text-slate-300">{strength.label}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className={password.length >= 6 ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                            {password.length >= 6 ? '✓' : '·'} 6+ chars
                          </span>
                          <span className={/[A-Z]/.test(password) && /[a-z]/.test(password) ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                            {/[A-Z]/.test(password) && /[a-z]/.test(password) ? '✓' : '·'} Upper/lower
                          </span>
                          <span className={/\d|[^A-Za-z0-9]/.test(password) ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                            {/\d|[^A-Za-z0-9]/.test(password) ? '✓' : '·'} Number/symbol
                          </span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {mode === 'signup' && (
                <div className="space-y-1 text-xs">
                  <label htmlFor="auth-confirm-password" className="font-semibold text-slate-700 dark:text-slate-300">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordsMatch && (
                    <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Passwords match</div>
                  )}
                  {passwordsMismatch && (
                    <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">Passwords do not match</div>
                  )}
                </div>
              )}

              {mode === 'signin' && (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                    className="rounded"
                  />
                  <span>Remember my email</span>
                </label>
              )}

              {mode === 'signup' && (
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span>
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLegalModal({ open: true, tab: 'terms' });
                      }}
                      className="font-semibold text-brand underline underline-offset-2 hover:opacity-80 cursor-pointer"
                    >
                      Terms of Service
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLegalModal({ open: true, tab: 'privacy' });
                      }}
                      className="font-semibold text-brand underline underline-offset-2 hover:opacity-80 cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={signingIn || (mode === 'forgot' && resetEmailCooldown > 0)}
                className="w-full btn-brand py-2.5 px-4 rounded-xl text-sm font-semibold transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                {signingIn
                  ? 'Please wait...'
                  : mode === 'forgot'
                    ? resetEmailCooldown > 0
                      ? `Resend reset link in ${resetEmailCooldown}s`
                      : 'Send reset link'
                    : mode === 'signup'
                      ? 'Create account with email'
                      : 'Sign in'}
              </button>

              {mode === 'forgot' && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
                  We&apos;ll email you a secure one-time link to choose a new password. If it doesn&apos;t arrive, check your spam folder or switch to <strong>Via phone OTP</strong> above.
                </p>
              )}

              {mode === 'signin' && (
                <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-brand hover:underline cursor-pointer"
                  >
                    Create an account with email
                  </button>
                </p>
              )}

              {mode === 'signup' && (
                <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-brand hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>
              )}
            </form>
          )}

          {/* Phone Number OTP Flow (Sign in, Sign up, AND Forgot password via Phone) */}
          {!phoneRecoveryActive && ((mode !== 'forgot' && method === 'phone') || (mode === 'forgot' && forgotMethod === 'phone')) && (
            <div>
              {!otpSentTo ? (
                <form onSubmit={handlePhoneSend} className="space-y-3.5">
                  <div className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Mobile number</span>
                    <div className="flex gap-2">
                      <select
                        aria-label="Country dialing code"
                        value={dialCode}
                        onChange={(e) => setDialCode(e.target.value)}
                        className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {COUNTRY_DIAL_CODES.map((c) => (
                          <option key={`${c.iso}-${c.dial}`} value={c.dial}>
                            {c.iso} {c.dial}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        required
                        autoComplete="tel-national"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="415 555 2671"
                        className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-num text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="w-full btn-brand py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {signingIn
                      ? 'Sending OTP...'
                      : mode === 'forgot'
                        ? 'Send recovery OTP'
                        : 'Send 6-digit OTP'}
                  </button>
                  {mode === 'forgot' ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Enter the mobile number linked to your account. After verifying the 6-digit SMS code, you can immediately set a new password.
                    </p>
                  ) : (
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="font-semibold text-brand hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          switchMode('signup');
                          switchMethod('email');
                        }}
                        className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Use email instead
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleOtpVerify} className="space-y-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      Code sent to <span className="font-semibold font-mono-num text-slate-900 dark:text-slate-100">{otpSentTo}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetPhoneOtp();
                        setOtpCode('');
                      }}
                      className="text-brand font-semibold hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">6-digit verification code</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-3 text-center text-xl tracking-[0.45em] font-mono-num text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={signingIn || otpCode.length !== 6}
                    className="w-full btn-brand py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {signingIn
                      ? 'Verifying...'
                      : mode === 'forgot'
                        ? 'Verify & reset password'
                        : 'Verify & continue'}
                  </button>
                  <div className="text-center">
                    <button
                      type="button"
                      disabled={signingIn || resendCooldown > 0}
                      onClick={() => void handlePhoneSend()}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand disabled:opacity-50 cursor-pointer"
                    >
                      {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
          <div id="recaptcha-container" />

          {/* Social OAuth divider */}
          {mode !== 'forgot' && (
            <>
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <button
                type="button"
                disabled={signingIn}
                onClick={onGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, tab: 'terms' })}
              className="hover:text-slate-900 dark:hover:text-slate-200 underline-offset-2 hover:underline cursor-pointer"
            >
              Terms of Service
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setLegalModal({ open: true, tab: 'privacy' })}
              className="hover:text-slate-900 dark:hover:text-slate-200 underline-offset-2 hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
      <LegalModal
        open={legalModal.open}
        initialTab={legalModal.tab}
        onClose={() => setLegalModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}

interface EmailVerificationGateProps {
  email: string;
  busy: boolean;
  error: string;
  notice: string;
  onCheckVerified: () => Promise<void>;
  onResend: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function EmailVerificationGate({
  email,
  busy,
  error,
  notice,
  onCheckVerified,
  onResend,
  onSignOut,
}: EmailVerificationGateProps) {
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleResend = async () => {
    await onResend();
    setCooldown(30);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-5 shadow-lg">
        <div className="flex justify-center">
          <AppLogo size="xl" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">Verify your email</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            We sent a verification link to <span className="font-semibold text-slate-900 dark:text-slate-100">{email}</span>.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
            {notice}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onCheckVerified()}
            className="w-full btn-brand py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className="w-4 h-4" />
            {busy ? 'Checking...' : "I've verified my email"}
          </button>
          <button
            type="button"
            disabled={busy || cooldown > 0}
            onClick={() => void handleResend()}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend verification email'}
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            Sign out & use another account
          </button>
        </div>
      </div>
    </div>
  );
}

interface WorkspaceOnboardingProps {
  user: User;
  invites: WorkspaceInvite[];
  onCreate: (data: {
    companyName: string;
    currency: string;
    contactEmail: string;
    signerName: string;
    brandColor: string;
    withDemoData: boolean;
  }) => Promise<void>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (invite: WorkspaceInvite) => Promise<void>;
  onSignOut: () => Promise<void>;
  busy: boolean;
  error?: string;
}

export function WorkspaceOnboarding({
  user,
  invites,
  onCreate,
  onAcceptInvite,
  onDeclineInvite,
  onSignOut,
  busy,
  error,
}: WorkspaceOnboardingProps) {
  const [companyName, setCompanyName] = useState('');
  const [currency, setCurrency] = useState('$');
  const [contactEmail, setContactEmail] = useState(user.email || '');
  const [signerName, setSignerName] = useState(user.displayName || 'HR Manager');
  const [brandColor, setBrandColor] = useState('#0f766e');
  const [withDemoData, setWithDemoData] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    void onCreate({ companyName, currency, contactEmail, signerName, brandColor, withDemoData });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AppLogo size="md" />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">Set up your workspace</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signed in as {user.email || user.phoneNumber || 'verified account'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {invites.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Pending team invitations</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {invites.map((inv) => (
                <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{inv.workspaceName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Role: {inv.role}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAcceptInvite(inv)}
                      className="btn-brand px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Join workspace
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onDeclineInvite(inv)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Create a new company workspace</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Company name</span>
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Northwind Labs"
                maxLength={120}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">HR signatory name</span>
              <input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="HR Manager"
                maxLength={100}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">HR contact email</span>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="hr@company.com"
                maxLength={200}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="grid grid-cols-[1fr_76px] gap-3">
              <label className="block space-y-1.5 text-sm min-w-0">
                <span className="font-medium text-slate-700 dark:text-slate-300">Currency</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-slate-900 dark:text-slate-100 text-sm"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.symbol}>
                      {c.code} — {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Brand</span>
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-1 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={withDemoData}
              onChange={(e) => setWithDemoData(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>Pre-populate with sample jobs, candidates, employees, and leave requests.</span>
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={busy || !companyName.trim()}
              className="btn-brand px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Creating workspace...' : 'Create workspace'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
