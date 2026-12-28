import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Eye,
  LineChart,
  Mail,
  Menu,
  Mic,
  Moon,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Sun,
  User as UserIcon,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppLogo } from './components/AppLogo';
import { AuthGate, EmailVerificationGate, WorkspaceOnboarding } from './components/AuthGate';
import { CandidateInterviewRoom } from './components/CandidateInterviewRoom';
import { LandingPage } from './components/LandingPage';
import { LegalModal, type LegalTab } from './components/LegalModal';
import { TextOutputModal } from './components/Modal';
import { ResumeScannerModal } from './components/ResumeScannerModal';
import { TeamInviteEmailModal } from './components/TeamInviteEmailModal';
import { AccountView } from './components/Views/AccountView';
import { AssistantView } from './components/Views/AssistantView';
import { DashboardView } from './components/Views/DashboardView';
import { InterviewsView } from './components/Views/InterviewsView';
import { LeaveView } from './components/Views/LeaveView';
import { PayrollView } from './components/Views/PayrollView';
import { PeopleView } from './components/Views/PeopleView';
import { PoliciesView } from './components/Views/PoliciesView';
import { RecruitmentView } from './components/Views/RecruitmentView';
import { SalesKitView } from './components/Views/SalesKitView';
import { SettingsView } from './components/Views/SettingsView';
import { auth, formatErrorMessage, googleProvider } from './firebase';
import {
  acceptInvite,
  cancelUpgradeRequest,
  createLeave,
  createUpgradeRequest,
  createWorkspace,
  decideLeave,
  declineInvite,
  deleteCandidate,
  deleteEmployee,
  deleteJob,
  deleteLeave,
  deletePolicy,
  deleteTemplate,
  emptyEmployeeTrash,
  ensureUserProfile,
  importBackupJson,
  inviteMember,
  listIncomingInvites,
  listMyMemberships,
  moveCandidateStage,
  permanentlyDeleteTrashedEmployee,
  removeMember,
  resolveUpgradeRequest,
  restoreDeletedEmployee,
  revokeInvite,
  saveBillingConfig,
  saveCandidate,
  saveEmployee,
  saveJob,
  savePolicy,
  saveTemplate,
  seedDemoData,
  startOffboardingEmployee,
  subscribeBillingConfig,
  subscribeWorkspace,
  updateEmployeeChecklist,
  updateMemberRole,
  updateUserProfile,
  updateWorkspacePlan,
  updateWorkspaceSettings,
  type WorkspaceBundle,
} from './services/firestoreService';
import {
  PLAN_CONFIGS,
  THEME_PRESETS,
  type Candidate,
  type DeletedEmployeeRecord,
  type Employee,
  type MemberRole,
  type PlanTier,
  type PlatformBillingConfig,
  type UserPrivate,
  type UserPublic,
  type WorkspaceInvite,
  type WorkspaceMembershipIndex,
} from './types';

type ViewKey = 'dash' | 'ats' | 'interviews' | 'people' | 'leave' | 'help' | 'pay' | 'bot' | 'set' | 'kit' | 'me';

const NAV_ITEMS: Array<{ key: ViewKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dash', label: 'Dashboard', icon: LineChart },
  { key: 'ats', label: 'Recruitment', icon: UserPlus },
  { key: 'interviews', label: 'AI Interviews', icon: Mic },
  { key: 'people', label: 'Employees', icon: Users },
  { key: 'leave', label: 'Leave', icon: CalendarDays },
  { key: 'help', label: 'Company policies', icon: BookOpen },
  { key: 'pay', label: 'Reviews & payroll', icon: Wallet },
  { key: 'bot', label: 'AI HR assistant', icon: Bot },
  { key: 'set', label: 'Settings', icon: Settings },
  { key: 'kit', label: 'Sales kit', icon: Rocket },
  { key: 'me', label: 'My account', icon: UserIcon },
];

const EMPTY_BUNDLE: WorkspaceBundle = {
  workspace: null,
  members: [],
  pendingInvites: [],
  jobs: [],
  candidates: [],
  employees: [],
  deletedEmployees: [],
  leaves: [],
  policies: [],
  templates: [],
  activityLogs: [],
  upgradeRequests: [],
  interviews: [],
  interviewSettings: null,
};

function readPublicInterviewToken(): string {
  if (typeof window === 'undefined') return '';
  const raw = new URLSearchParams(window.location.search).get('interview') || '';
  return /^int_[a-zA-Z0-9_-]{20,64}$/.test(raw) ? raw : '';
}

export default function App() {
  const publicInterviewToken = useMemo(() => readPublicInterviewToken(), []);
  if (publicInterviewToken) {
    return <CandidateInterviewRoom token={publicInterviewToken} />;
  }
  return <WorkspaceApp />;
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authScreen, setAuthScreen] = useState<'landing' | 'signin' | 'signup'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('login') === '1') return 'signin';
      if (params.get('signup') === '1') return 'signup';
    }
    return 'landing';
  });
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [phoneRecoveryActive, setPhoneRecoveryActive] = useState(false);
  const [phoneRecoveryEmail, setPhoneRecoveryEmail] = useState('');
  const [phoneRecoveryHasPassword, setPhoneRecoveryHasPassword] = useState(false);
  const phoneRecoveryRef = useRef(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const [userPub, setUserPub] = useState<UserPublic | null>(null);
  const [userPriv, setUserPriv] = useState<UserPrivate | null>(null);
  const [memberships, setMemberships] = useState<WorkspaceMembershipIndex[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<WorkspaceInvite[]>([]);
  const [activeWsId, setActiveWsId] = useState('');
  const [showNewWsModal, setShowNewWsModal] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);

  const [bundle, setBundle] = useState<WorkspaceBundle>(EMPTY_BUNDLE);
  const [billingConfig, setBillingConfig] = useState<PlatformBillingConfig | null>(null);
  const [wsLoaded, setWsLoaded] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [view, setView] = useState<ViewKey>('dash');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const wsMenuRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [textModal, setTextModal] = useState<{ open: boolean; title: string; text: string; mailto?: string }>({
    open: false,
    title: '',
    text: '',
  });
  const [legalModal, setLegalModal] = useState<{ open: boolean; tab: LegalTab }>({ open: false, tab: 'terms' });
  const [teamInviteModal, setTeamInviteModal] = useState<WorkspaceInvite | null>(null);
  const [previewPlan, setPreviewPlan] = useState<'owner' | PlanTier>('owner');
  const [prefillInterviewCandId, setPrefillInterviewCandId] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [welcomeMsg, setWelcomeMsg] = useState<{ name: string; initial: string } | null>(null);
  const [localDark, setLocalDark] = useState<boolean | null>(() => {
    try {
      const saved = window.localStorage.getItem('hr_suite_theme_mode');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // Ignore storage access errors
    }
    return null;
  });
  const toastTimer = useRef<number | null>(null);
  const welcomeTimer = useRef<number | null>(null);
  const welcomedUidRef = useRef<string>('');

  const toast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 3600);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (welcomeTimer.current) window.clearTimeout(welcomeTimer.current);
    };
  }, []);

  // Keep canonical URL and og:url synced with the active origin for SEO
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrlMeta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta');
      ogUrlMeta.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrlMeta);
    }
    ogUrlMeta.setAttribute('content', canonicalUrl);
  }, []);

  useEffect(() => {
    if (!wsMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wsMenuRef.current && !wsMenuRef.current.contains(e.target as Node)) {
        setWsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWsMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [wsMenuOpen]);

  const handleSwitchWorkspace = (target: WorkspaceMembershipIndex) => {
    setWsMenuOpen(false);
    if (!user || target.workspaceId === activeWsId) return;
    setActiveWsId(target.workspaceId);
    setSearchQuery('');
    setPrefillInterviewCandId('');
    setSidebarOpen(false);
    toast(`Switched to ${target.workspaceName}.`);
    void runAction(() => updateUserProfile(user.uid, { defaultWorkspaceId: target.workspaceId }));
  };

  const runAction = async (fn: () => Promise<void>, successMsg?: string) => {
    try {
      await fn();
      if (successMsg) toast(successMsg);
    } catch (err) {
      toast(formatErrorMessage(err));
    }
  };

  const copyText = (text: string) => {
    void (navigator.clipboard?.writeText(text).then(
      () => toast('Copied to clipboard.'),
      () => toast('Select the text and copy manually.')
    ) ?? toast('Select the text and copy manually.'));
  };

  const clearRecaptcha = useCallback(() => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      // Ignore already-cleared widget
    }
    recaptchaRef.current = null;
    const container = document.getElementById('recaptcha-container');
    if (container) container.innerHTML = '';
  }, []);

  const loadAccountProfile = useCallback(async (targetUser: User) => {
    setProfileBusy(true);
    setAuthError('');
    try {
      const [{ pub, priv }, mems, invs] = await Promise.all([
        ensureUserProfile(targetUser),
        listMyMemberships(targetUser.uid),
        targetUser.emailVerified && targetUser.email ? listIncomingInvites(targetUser.email) : Promise.resolve([]),
      ]);
      setUserPub(pub);
      setUserPriv(priv);
      setMemberships(mems);
      setIncomingInvites(invs);
      const preferred =
        pub.defaultWorkspaceId && mems.some((m) => m.workspaceId === pub.defaultWorkspaceId)
          ? pub.defaultWorkspaceId
          : mems[0]?.workspaceId || '';
      setActiveWsId(preferred);
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Unable to load account profile.'));
    } finally {
      setProfileBusy(false);
    }
  }, []);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserPub(null);
        setUserPriv(null);
        setMemberships([]);
        setIncomingInvites([]);
        setActiveWsId('');
        setBundle(EMPTY_BUNDLE);
        setWsLoaded(false);
        setSyncError('');
        setLocalDark(null);
        setPreviewPlan('owner');
        setAuthError('');
        setAuthNotice('');
        setOtpSentTo('');
        setPhoneRecoveryActive(false);
        setPhoneRecoveryEmail('');
        setPhoneRecoveryHasPassword(false);
        phoneRecoveryRef.current = false;
        setWelcomeMsg(null);
        welcomedUidRef.current = '';
        confirmationRef.current = null;
        return;
      }
      // Stay on the AuthGate password reset step while the user sets a new password after phone OTP verification
      if (phoneRecoveryRef.current) {
        return;
      }
      // Require email verification before touching Firestore for email/password accounts
      if (!nextUser.emailVerified && !nextUser.phoneNumber) {
        return;
      }
      await loadAccountProfile(nextUser);
    });
    return () => {
      unsub();
      clearRecaptcha();
    };
  }, [loadAccountProfile, clearRecaptcha]);

  // Show a welcome message once per verified login session
  useEffect(() => {
    if (!user || !userPub) return;
    if (!user.emailVerified && !user.phoneNumber) return;
    if (welcomedUidRef.current === user.uid) return;
    welcomedUidRef.current = user.uid;
    const displayName = (userPub.displayName || user.displayName || 'there').trim();
    const initial = (displayName[0] || 'U').toUpperCase();
    setWelcomeMsg({ name: displayName, initial });
    if (welcomeTimer.current) window.clearTimeout(welcomeTimer.current);
    welcomeTimer.current = window.setTimeout(() => setWelcomeMsg(null), 5500);
  }, [user, userPub]);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.workspaceId === activeWsId) || null,
    [memberships, activeWsId]
  );
  const myRole: MemberRole = activeMembership?.role || 'member';
  const isAdmin = myRole === 'owner' || myRole === 'admin';
  const isPlatformAdmin = Boolean(user?.emailVerified && user.email?.toLowerCase() === 'sr1104970@gmail.com');
  const isPreviewingPlan = isPlatformAdmin && previewPlan !== 'owner';
  const effectiveIsPlatformAdmin = isPlatformAdmin && !isPreviewingPlan;
  const effectivePlan: PlanTier = isPreviewingPlan ? previewPlan : (bundle.workspace?.plan || 'starter');

  // Subscribe to active workspace collections
  useEffect(() => {
    if (!authReady || !user || !activeWsId || !activeMembership) {
      setBundle(EMPTY_BUNDLE);
      setWsLoaded(false);
      setSyncError('');
      return;
    }
    setWsLoaded(false);
    setSyncError('');
    const unsub = subscribeWorkspace(
      activeWsId,
      activeMembership.role,
      (partial) => {
        setBundle((prev) => ({ ...prev, ...partial }));
        if ('workspace' in partial) setWsLoaded(true);
      },
      (err) => {
        setSyncError(formatErrorMessage(err, 'Unable to sync workspace data.'));
        setWsLoaded(true);
      },
      isPlatformAdmin,
      user.uid
    );
    return unsub;
  }, [authReady, user, activeWsId, activeMembership?.role, isPlatformAdmin, retryKey]);

  // Subscribe to platform billing configuration (UPI / bank transfer details)
  useEffect(() => {
    if (!authReady || !user || (!user.emailVerified && !user.phoneNumber)) {
      setBillingConfig(null);
      return;
    }
    return subscribeBillingConfig(
      (cfg) => setBillingConfig(cfg),
      () => {}
    );
  }, [authReady, user]);

  // Apply workspace brand color, Day/Night mode, custom theme palette, and typography
  const effectiveDark = localDark !== null ? localDark : Boolean(bundle.workspace?.darkMode);
  const toggleDarkMode = useCallback(() => {
    const next = !effectiveDark;
    setLocalDark(next);
    try {
      window.localStorage.setItem('hr_suite_theme_mode', next ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
    if (bundle.workspace && isAdmin) {
      void runAction(() => updateWorkspaceSettings(bundle.workspace!.id, { darkMode: next }));
    }
  }, [effectiveDark, bundle.workspace, isAdmin]);

  useEffect(() => {
    const root = document.documentElement;
    const rawPreset = userPriv?.theme ? THEME_PRESETS[userPriv.theme] : null;
    const hasPremiumThemes = effectiveIsPlatformAdmin || PLAN_CONFIGS[effectivePlan].premiumThemes;
    const preset = rawPreset && (!rawPreset.premium || hasPremiumThemes) ? rawPreset : null;
    const isDark = effectiveDark;
    root.classList.toggle('dark', isDark);

    if (preset) {
      const palette = isDark ? preset.dark : preset.light;
      root.style.setProperty('--brand', palette.brand);
      root.setAttribute('data-custom-theme', 'true');
      root.style.setProperty('--theme-bg', palette.bg);
      root.style.setProperty('--theme-card', palette.card);
      root.style.setProperty('--theme-surface', palette.surface);
      root.style.setProperty('--theme-text', palette.text);
      root.style.setProperty('--theme-muted', palette.muted);
      root.style.setProperty('--theme-border', palette.border);
      root.style.setProperty('--theme-side', palette.side);
      root.style.setProperty('--theme-side-text', palette.sideText);
      root.style.setProperty('--theme-side-muted', palette.sideMuted);
      root.style.setProperty('--theme-side-border', palette.sideBorder);
      root.style.setProperty('--theme-input', palette.inputBg);
    } else {
      root.style.setProperty('--brand', bundle.workspace?.brandColor || '#0f766e');
      root.removeAttribute('data-custom-theme');
      [
        '--theme-bg',
        '--theme-card',
        '--theme-surface',
        '--theme-text',
        '--theme-muted',
        '--theme-border',
        '--theme-side',
        '--theme-side-text',
        '--theme-side-muted',
        '--theme-side-border',
        '--theme-input',
      ].forEach((prop) => root.style.removeProperty(prop));
    }

    const fontFamily = userPriv?.font || 'Plus Jakarta Sans';
    const isSerif = fontFamily === 'Lora' || fontFamily === 'Playfair Display';
    root.style.setProperty('--font-ui', `"${fontFamily}", system-ui, -apple-system, ${isSerif ? 'Georgia, serif' : 'sans-serif'}`);
  }, [bundle.workspace?.brandColor, effectivePlan, effectiveDark, userPriv?.theme, userPriv?.font, effectiveIsPlatformAdmin]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithPopup(auth, googleProvider);
      clearRecaptcha();
      setOtpSentTo('');
      confirmationRef.current = null;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(formatErrorMessage(err, 'Sign-in failed. Please try again.'));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Could not sign in with email and password.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignUp = async (name: string, email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
      await sendEmailVerification(cred.user);
      setAuthNotice('Verification email sent. Check your inbox and spam folder to activate your account.');
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Could not create your account.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string): Promise<boolean> => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(`Password reset link sent to ${email}. Check your inbox and spam folder.`);
      return true;
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Could not send password reset email.'));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendPhoneOtp = async (phoneE164: string): Promise<boolean> => {
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, phoneE164, verifier);
      confirmationRef.current = result;
      setOtpSentTo(phoneE164);
      setAuthNotice('6-digit OTP sent via SMS.');
      return true;
    } catch (err) {
      clearRecaptcha();
      setAuthError(formatErrorMessage(err, 'Could not send OTP to that phone number.'));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleVerifyPhoneOtp = async (code: string, isRecovery = false) => {
    if (!confirmationRef.current) {
      setAuthError('Session expired. Please request a new OTP code.');
      setOtpSentTo('');
      return;
    }
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    if (isRecovery) {
      phoneRecoveryRef.current = true;
    }
    try {
      const cred = await confirmationRef.current.confirm(code);
      clearRecaptcha();
      setOtpSentTo('');
      confirmationRef.current = null;
      if (isRecovery) {
        const linkedEmail = cred.user.email || '';
        const hasPassword = cred.user.providerData.some((p) => p.providerId === 'password');
        setPhoneRecoveryEmail(linkedEmail);
        setPhoneRecoveryHasPassword(hasPassword);
        setPhoneRecoveryActive(true);
        setAuthNotice(
          linkedEmail
            ? `Phone verified for ${linkedEmail}. Choose your new password below.`
            : 'Phone verified! Add an email and password to enable email sign-in, or continue directly.'
        );
      }
    } catch (err) {
      if (isRecovery) {
        phoneRecoveryRef.current = false;
        setPhoneRecoveryActive(false);
      }
      setAuthError(formatErrorMessage(err, 'Invalid verification code. Please try again.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompletePhonePasswordReset = async (emailForLink: string, newPassword: string): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) {
      setAuthError('Your verification session expired. Please verify your phone number again.');
      phoneRecoveryRef.current = false;
      setPhoneRecoveryActive(false);
      return false;
    }
    setSigningIn(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const hasPassword = current.providerData.some((p) => p.providerId === 'password');
      if (hasPassword) {
        await updatePassword(current, newPassword);
      } else {
        const targetEmail = (current.email || emailForLink).trim();
        if (!targetEmail) {
          setAuthError('Please enter an email address to link with your new password.');
          return false;
        }
        await linkWithCredential(current, EmailAuthProvider.credential(targetEmail, newPassword));
        if (!current.emailVerified) {
          try {
            await sendEmailVerification(current);
          } catch {
            // Non-blocking: phone verification already lets the user access the app
          }
        }
      }
      phoneRecoveryRef.current = false;
      setPhoneRecoveryActive(false);
      setPhoneRecoveryEmail('');
      setPhoneRecoveryHasPassword(false);
      setAuthNotice('');
      await current.reload();
      await current.getIdToken(true);
      setUser(auth.currentUser);
      await loadAccountProfile(auth.currentUser || current);
      toast('Password updated! You are signed in.');
      return true;
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Could not update your password. Please try again.'));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleCancelPhoneRecovery = async (continueSignedIn: boolean) => {
    phoneRecoveryRef.current = false;
    setPhoneRecoveryActive(false);
    setPhoneRecoveryEmail('');
    setPhoneRecoveryHasPassword(false);
    setAuthError('');
    setAuthNotice('');
    if (continueSignedIn && auth.currentUser) {
      await loadAccountProfile(auth.currentUser);
    } else if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const handleResetPhoneOtp = () => {
    clearRecaptcha();
    confirmationRef.current = null;
    setOtpSentTo('');
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setProfileBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('Verification email sent again. Please check your inbox.');
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Could not resend verification email.'));
    } finally {
      setProfileBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser) return;
    setProfileBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (auth.currentUser.emailVerified) {
        setUser(auth.currentUser);
        await loadAccountProfile(auth.currentUser);
      } else {
        setAuthNotice('Email not verified yet. Click the link in your inbox, then try again.');
      }
    } catch (err) {
      setAuthError(formatErrorMessage(err, 'Unable to check verification status.'));
    } finally {
      setProfileBusy(false);
    }
  };

  const handleSignOut = async () => {
    await runAction(async () => {
      clearRecaptcha();
      confirmationRef.current = null;
      setOtpSentTo('');
      await signOut(auth);
      setView('dash');
      setLocalDark(null);
      setAuthError('');
      setAuthNotice('');
      setSyncError('');
    });
  };

  const refreshMemberships = async (uid: string, email: string, selectWsId?: string) => {
    const [mems, invs] = await Promise.all([listMyMemberships(uid), listIncomingInvites(email)]);
    setMemberships(mems);
    setIncomingInvites(invs);
    if (selectWsId) setActiveWsId(selectWsId);
    else if (!mems.some((m) => m.workspaceId === activeWsId)) setActiveWsId(mems[0]?.workspaceId || '');
  };

  const handleCreateWorkspace = async (data: {
    companyName: string;
    currency: string;
    contactEmail: string;
    signerName: string;
    brandColor: string;
    withDemoData: boolean;
  }) => {
    if (!user) return;
    setProfileBusy(true);
    setAuthError('');
    try {
      const wsId = await createWorkspace({
        user,
        displayName: userPub?.displayName || user.displayName || 'Owner',
        ...data,
      });
      await refreshMemberships(user.uid, user.email || '', wsId);
      setShowNewWsModal(false);
      setView('dash');
      toast('Workspace created.');
    } catch (err) {
      const msg = formatErrorMessage(err, 'Could not create workspace.');
      setAuthError(msg);
      toast(msg);
    } finally {
      setProfileBusy(false);
    }
  };

  const handleAcceptInvite = async (invite: WorkspaceInvite) => {
    if (!user) return;
    setProfileBusy(true);
    setAuthError('');
    try {
      await acceptInvite(invite, user, userPub?.displayName || user.displayName || 'Member');
      await refreshMemberships(user.uid, user.email || '', invite.workspaceId);
      setView('dash');
      toast(`Joined ${invite.workspaceName}.`);
    } catch (err) {
      const msg = formatErrorMessage(err, 'Could not accept invitation.');
      setAuthError(msg);
      toast(msg);
    } finally {
      setProfileBusy(false);
    }
  };

  const handleDeclineInvite = async (invite: WorkspaceInvite) => {
    if (!user) return;
    setProfileBusy(true);
    setAuthError('');
    try {
      await declineInvite(invite);
      await refreshMemberships(user.uid, user.email || '');
      toast('Invitation declined.');
    } catch (err) {
      const msg = formatErrorMessage(err, 'Could not decline invitation.');
      setAuthError(msg);
      toast(msg);
    } finally {
      setProfileBusy(false);
    }
  };

  const actorName = userPub?.displayName || user?.displayName || 'User';

  // Global quick search results
  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return [
      ...bundle.employees
        .filter((e) => `${e.name} ${e.role} ${e.dept}`.toLowerCase().includes(q))
        .map((e) => ({ id: e.id, title: e.name, meta: `Employee · ${e.role}`, target: 'people' as ViewKey })),
      ...bundle.candidates
        .filter((c) => `${c.name} ${c.stage}`.toLowerCase().includes(q))
        .map((c) => ({ id: c.id, title: c.name, meta: `Candidate · ${c.stage}`, target: 'ats' as ViewKey })),
      ...bundle.jobs
        .filter((j) => `${j.title} ${j.dept}`.toLowerCase().includes(q))
        .map((j) => ({ id: j.id, title: j.title, meta: `Job · ${j.dept}`, target: 'ats' as ViewKey })),
    ].slice(0, 8);
  }, [searchQuery, bundle.employees, bundle.candidates, bundle.jobs]);

  const visibleIncomingInvites = useMemo(
    () => incomingInvites.filter((inv) => !memberships.some((m) => m.workspaceId === inv.workspaceId)),
    [incomingInvites, memberships]
  );

  const visibleNav = NAV_ITEMS.filter((item) => item.key !== 'kit' || Boolean(bundle.workspace?.showSalesKit));
  const currentNav = visibleNav.find((n) => n.key === view) || NAV_ITEMS[0];

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading workspace...</div>
      </div>
    );
  }

  if (!user || phoneRecoveryActive) {
    if (!phoneRecoveryActive && authScreen === 'landing') {
      return (
        <LandingPage
          onSignIn={() => {
            setAuthError('');
            setAuthNotice('');
            setAuthScreen('signin');
          }}
          onStartFree={() => {
            setAuthError('');
            setAuthNotice('');
            setAuthScreen('signup');
          }}
          contactEmail={billingConfig?.supportContact}
        />
      );
    }
    return (
      <AuthGate
        initialMode={authScreen === 'signup' ? 'signup' : 'signin'}
        onBackToHome={() => {
          setAuthError('');
          setAuthNotice('');
          setAuthScreen('landing');
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        onSendPhoneOtp={handleSendPhoneOtp}
        onVerifyPhoneOtp={handleVerifyPhoneOtp}
        onResetPhoneOtp={handleResetPhoneOtp}
        onCompletePhonePasswordReset={handleCompletePhonePasswordReset}
        onCancelPhoneRecovery={handleCancelPhoneRecovery}
        phoneRecoveryActive={phoneRecoveryActive}
        phoneRecoveryEmail={phoneRecoveryEmail}
        phoneRecoveryHasPassword={phoneRecoveryHasPassword}
        otpSentTo={otpSentTo}
        signingIn={signingIn}
        error={authError}
        notice={authNotice}
        clearFeedback={() => {
          setAuthError('');
          setAuthNotice('');
        }}
      />
    );
  }

  if (!user.emailVerified && !user.phoneNumber) {
    return (
      <EmailVerificationGate
        email={user.email || ''}
        busy={profileBusy}
        error={authError}
        notice={authNotice}
        onCheckVerified={handleCheckVerification}
        onResend={handleResendVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  if (profileBusy && !activeWsId && !userPub) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">Preparing your account...</div>
      </div>
    );
  }

  if (!activeWsId || showNewWsModal) {
    return (
      <WorkspaceOnboarding
        user={user}
        invites={visibleIncomingInvites}
        onCreate={handleCreateWorkspace}
        onAcceptInvite={handleAcceptInvite}
        onDeclineInvite={handleDeclineInvite}
        onSignOut={showNewWsModal ? async () => setShowNewWsModal(false) : handleSignOut}
        busy={profileBusy}
        error={authError}
      />
    );
  }

  const ws = bundle.workspace;

  return (
    <div className="app-shell min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform duration-200 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div ref={wsMenuRef} className="app-sidebar-border relative px-4 py-4 border-b border-slate-800">
          <div className="flex items-center justify-between gap-2">
            {memberships.length > 1 ? (
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={wsMenuOpen}
                aria-label="Switch company workspace"
                title="Switch company workspace"
                onClick={() => setWsMenuOpen((prev) => !prev)}
                className="app-sidebar-item flex-1 min-w-0 flex items-center gap-3 px-2 py-1.5 -mx-1 rounded-xl hover:bg-slate-800/80 text-left transition-colors"
              >
                <AppLogo size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="app-sidebar-title text-sm font-bold text-white truncate">{ws?.name || 'Workspace'}</div>
                  <div className="app-sidebar-muted text-[11px] text-slate-400 capitalize truncate">
                    {myRole} · {memberships.length} workspaces
                  </div>
                </div>
                <ChevronsUpDown
                  className={`app-sidebar-muted w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                    wsMenuOpen ? 'scale-105 text-white' : ''
                  }`}
                />
              </button>
            ) : (
              <div className="flex items-center gap-3 min-w-0 px-1 py-1">
                <AppLogo size="sm" />
                <div className="min-w-0">
                  <div className="app-sidebar-title text-sm font-bold text-white truncate">{ws?.name || 'Workspace'}</div>
                  <div className="app-sidebar-muted text-[11px] text-slate-400 capitalize truncate">{myRole} access</div>
                </div>
              </div>
            )}
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setSidebarOpen(false)}
              className="app-sidebar-muted md:hidden p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {memberships.length > 1 && wsMenuOpen && (
            <div
              role="listbox"
              aria-label="Company workspaces"
              className="app-sidebar-select absolute left-3 right-3 top-full mt-2 z-50 rounded-xl bg-slate-800 border border-slate-700 shadow-xl overflow-hidden"
            >
              <div className="app-sidebar-border px-3 py-2 border-b border-slate-700/80 flex items-center justify-between">
                <span className="app-sidebar-muted text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Switch workspace
                </span>
                <span className="app-sidebar-muted text-[10px] text-slate-400">{memberships.length} total</span>
              </div>
              <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                {memberships.map((m) => {
                  const selected = m.workspaceId === activeWsId;
                  return (
                    <button
                      key={m.workspaceId}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSwitchWorkspace(m)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                        selected ? 'app-sidebar-title font-semibold' : 'app-sidebar-item text-slate-200 hover:bg-slate-700/50'
                      }`}
                      style={
                        selected ? { backgroundColor: 'color-mix(in srgb, var(--brand) 18%, transparent)' } : undefined
                      }
                    >
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                        style={{ backgroundColor: selected ? 'var(--brand)' : 'rgba(100, 116, 139, 0.45)' }}
                      >
                        {(m.workspaceName.trim()[0] || 'W').toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="app-sidebar-title block text-xs font-semibold truncate">{m.workspaceName}</span>
                        <span className="app-sidebar-muted block text-[10px] capitalize text-slate-400 truncate">
                          {m.role} access
                        </span>
                      </span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand)' }} />}
                    </button>
                  );
                })}
              </div>
              <div className="app-sidebar-border p-1.5 border-t border-slate-700/80">
                <button
                  type="button"
                  onClick={() => {
                    setWsMenuOpen(false);
                    setShowNewWsModal(true);
                  }}
                  className="app-sidebar-item w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-700/50"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>New company workspace</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map(({ key, label, icon: Icon }) => {
            const active = view === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setView(key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-white shadow-sm' : 'app-sidebar-item text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
                style={active ? { backgroundColor: 'var(--brand)' } : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="app-sidebar-border p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setShowNewWsModal(true)}
            className="app-sidebar-item w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <span>New company workspace</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Layout */}
      <div className="md:pl-64 flex flex-col min-h-screen">
        <header className="app-header sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 md:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employees, candidates, jobs..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              />
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-30">
                  {searchHits.length ? (
                    searchHits.map((hit) => (
                      <button
                        key={`${hit.target}-${hit.id}`}
                        type="button"
                        onMouseDown={() => {
                          setView(hit.target);
                          setSearchFocused(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-sm cursor-pointer"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">{hit.title}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{hit.meta}</span>
                      </button>
                    ))
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">No matches found.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              title={effectiveDark ? 'Switch to Day mode' : 'Switch to Night mode'}
              aria-label={effectiveDark ? 'Switch to Day mode' : 'Switch to Night mode'}
              onClick={toggleDarkMode}
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
            >
              {effectiveDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{effectiveDark ? 'Day' : 'Night'}</span>
            </button>
            <button
              type="button"
              aria-label="My account"
              onClick={() => setView('me')}
              className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                actorName[0]?.toUpperCase() || 'U'
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-6">
          {isPreviewingPlan && (
            <div
              role="status"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200"
            >
              <div className="flex items-center gap-2 font-medium">
                <Eye className="w-4 h-4 shrink-0" />
                <span>
                  Previewing as <strong>{PLAN_CONFIGS[effectivePlan].name}</strong> customer — lock badges and upgrade prompts match what buyers see.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPlan('owner')}
                className="px-2.5 py-1 rounded-md border border-amber-400/70 dark:border-amber-700 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
              >
                Exit preview
              </button>
            </div>
          )}

          {visibleIncomingInvites.length > 0 && (
            <div className="space-y-2">
              {visibleIncomingInvites.map((inv) => (
                <div
                  key={inv.id}
                  role="status"
                  className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950 dark:text-emerald-100"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Mail className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span className="leading-snug">
                      You&apos;ve been invited to join <strong>{inv.workspaceName}</strong> as{' '}
                      <strong className="capitalize">{inv.role}</strong>.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={profileBusy}
                      onClick={() => void handleAcceptInvite(inv)}
                      className="btn-brand px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-60"
                    >
                      {profileBusy ? 'Joining...' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      disabled={profileBusy}
                      onClick={() => void handleDeclineInvite(inv)}
                      className="px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-60"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {ws?.name || 'Workspace'} / {currentNav.label}
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
                {currentNav.label}
              </h1>
            </div>
          </div>

          {!wsLoaded ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : syncError || !ws ? (
            <div
              role="alert"
              className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-2xl p-8 max-w-xl mx-auto text-center space-y-4"
            >
              <div className="w-11 h-11 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {syncError ? 'Unable to sync workspace data' : 'Workspace not found'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {syncError || 'This workspace could not be loaded or you no longer have access to it.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRetryKey((k) => k + 1)}
                  className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry sync
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewWsModal(true)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Create workspace
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <>
              {view === 'dash' && (
                <DashboardView
                  workspaceId={ws.id}
                  companyName={ws.name}
                  canUseExecutiveBrief={effectiveIsPlatformAdmin || PLAN_CONFIGS[effectivePlan].aiExecutiveBrief}
                  jobs={bundle.jobs}
                  candidates={bundle.candidates}
                  employees={bundle.employees}
                  leaves={bundle.leaves}
                  activityLogs={bundle.activityLogs}
                  onAddEmployee={() => setView('people')}
                  onScanResume={() => setShowScanner(true)}
                  onGoRecruitment={() => setView('ats')}
                  onLogLeave={() => {
                    setView('leave');
                    setShowLeaveModal(true);
                  }}
                  onGoUpgrade={() => setView('me')}
                  onToast={toast}
                />
              )}

              {view === 'ats' && (
                <RecruitmentView
                  workspace={ws}
                  jobs={bundle.jobs}
                  candidates={bundle.candidates}
                  searchQuery={searchQuery}
                  onSaveJob={(data, id) =>
                    runAction(async () => {
                      await saveJob(ws.id, user.uid, actorName, data, id);
                    }, id ? 'Job updated.' : 'Job added.')
                  }
                  onDeleteJob={(id) => runAction(() => deleteJob(ws.id, id), 'Job deleted.')}
                  onSaveCandidate={(data, id) =>
                    runAction(async () => {
                      await saveCandidate(ws.id, user.uid, actorName, data, id);
                    }, id ? 'Candidate updated.' : 'Candidate added.')
                  }
                  onMoveStage={(cand: Candidate, stage) =>
                    runAction(
                      () => moveCandidateStage(ws.id, user.uid, actorName, cand.id, cand.name, stage),
                      `Moved to ${stage}.`
                    )
                  }
                  onDeleteCandidate={(id) => runAction(() => deleteCandidate(ws.id, id), 'Candidate deleted.')}
                  onOpenScanner={() => setShowScanner(true)}
                  onStartAiInterview={(cand) => {
                    setPrefillInterviewCandId(cand.id);
                    setView('interviews');
                  }}
                  onShowText={(title, text, mailto) => setTextModal({ open: true, title, text, mailto })}
                  onToast={toast}
                />
              )}

              {view === 'people' && (
                <PeopleView
                  workspace={ws}
                  employees={bundle.employees}
                  deletedEmployees={bundle.deletedEmployees}
                  templates={bundle.templates}
                  isAdmin={isAdmin}
                  searchQuery={searchQuery}
                  onSaveEmployee={async (data, id) => {
                    try {
                      const empId = await saveEmployee(ws.id, user.uid, actorName, data, id);
                      toast(id ? 'Employee updated.' : 'Employee added.');
                      return empId;
                    } catch (err) {
                      toast(formatErrorMessage(err));
                    }
                  }}
                  onDeleteEmployee={(emp: Employee) =>
                    runAction(async () => {
                      const { archivedLeaveCount } = await deleteEmployee(ws.id, user.uid, actorName, emp);
                      toast(
                        archivedLeaveCount > 0
                          ? `${emp.name} moved to recycle bin (${archivedLeaveCount} leave record${archivedLeaveCount === 1 ? '' : 's'} archived).`
                          : `${emp.name} moved to recycle bin.`
                      );
                    })
                  }
                  onRestoreEmployee={(rec: DeletedEmployeeRecord) =>
                    runAction(async () => {
                      const { restoredLeaveCount } = await restoreDeletedEmployee(ws.id, user.uid, actorName, rec);
                      toast(
                        restoredLeaveCount > 0
                          ? `${rec.name} restored with ${restoredLeaveCount} leave record${restoredLeaveCount === 1 ? '' : 's'}.`
                          : `${rec.name} restored to active employees.`
                      );
                    })
                  }
                  onPermanentDeleteEmployee={(rec: DeletedEmployeeRecord) =>
                    runAction(
                      () => permanentlyDeleteTrashedEmployee(ws.id, user.uid, actorName, rec),
                      `${rec.name} permanently deleted.`
                    )
                  }
                  onEmptyTrash={(records: DeletedEmployeeRecord[]) =>
                    runAction(() => emptyEmployeeTrash(ws.id, user.uid, actorName, records), 'Recycle bin emptied.')
                  }
                  onUpdateChecklist={(empId, kind, tasks, nextStatus) =>
                    runAction(() => updateEmployeeChecklist(ws.id, empId, kind, tasks, nextStatus))
                  }
                  onStartOffboarding={(emp: Employee) =>
                    runAction(
                      () => startOffboardingEmployee(ws.id, user.uid, actorName, emp),
                      `Offboarding started for ${emp.name}.`
                    )
                  }
                  onSaveTemplate={(data, id) =>
                    runAction(() => saveTemplate(ws.id, user.uid, data, id), 'Template saved.')
                  }
                  onDeleteTemplate={(id) => runAction(() => deleteTemplate(ws.id, id), 'Template deleted.')}
                  onShowText={(title, text, mailto) => setTextModal({ open: true, title, text, mailto })}
                  onToast={toast}
                />
              )}

              {view === 'leave' && (
                <LeaveView
                  employees={bundle.employees}
                  leaves={bundle.leaves}
                  isAdmin={isAdmin}
                  showCreateModal={showLeaveModal}
                  setShowCreateModal={setShowLeaveModal}
                  onCreateLeave={(params) =>
                    runAction(() => createLeave(ws.id, user.uid, actorName, params), 'Leave request logged.')
                  }
                  onDecideLeave={async (leaveId, decision) => {
                    try {
                      await decideLeave(ws.id, user.uid, actorName, leaveId, decision);
                      toast(`Leave ${decision.toLowerCase()}.`);
                    } catch (err) {
                      throw new Error(formatErrorMessage(err, 'Could not update leave request.'));
                    }
                  }}
                  onDeleteLeave={(id) => runAction(() => deleteLeave(ws.id, id), 'Leave request deleted.')}
                  onToast={toast}
                />
              )}

              {view === 'help' && (
                <PoliciesView
                  workspaceId={ws.id}
                  companyName={ws.name}
                  policies={bundle.policies}
                  isAdmin={isAdmin}
                  canUseAiWriter={effectiveIsPlatformAdmin || PLAN_CONFIGS[effectivePlan].aiPolicyWriter}
                  onSavePolicy={(data, id) =>
                    runAction(() => savePolicy(ws.id, user.uid, actorName, data, id), 'Policy saved.')
                  }
                  onDeletePolicy={(id) => runAction(() => deletePolicy(ws.id, id), 'Policy deleted.')}
                  onAskAssistant={() => setView('bot')}
                  onGoUpgrade={() => setView('me')}
                  onToast={toast}
                />
              )}

              {view === 'pay' && (
                <PayrollView
                  workspace={ws}
                  employees={bundle.employees}
                  onShowText={(title, text) => setTextModal({ open: true, title, text })}
                  onToast={toast}
                />
              )}

              {view === 'bot' && (
                <AssistantView
                  workspace={{ ...ws, plan: effectivePlan }}
                  policies={bundle.policies}
                  employees={bundle.employees}
                  leaves={bundle.leaves}
                  jobs={bundle.jobs}
                  candidates={bundle.candidates}
                  isPlatformAdmin={effectiveIsPlatformAdmin}
                  userDisplayName={actorName}
                  userPhotoUrl={userPub?.photoURL || user.photoURL || ''}
                  userPriv={userPriv}
                  onSaveAvatarPrefs={async (updates) => {
                    await updateUserProfile(user.uid, updates);
                    setUserPriv((prev) => (prev ? { ...prev, ...updates } : prev));
                  }}
                  onGoUpgrade={() => setView('me')}
                  onSaveBotPrefs={(updates) =>
                    runAction(async () => {
                      if (isAdmin) {
                        await updateWorkspaceSettings(ws.id, updates);
                        toast('Assistant settings saved.');
                      } else {
                        toast('Preference applied for this session.');
                      }
                    })
                  }
                  onToast={toast}
                />
              )}

              {view === 'interviews' && (
                <InterviewsView
                  workspace={{ ...ws, plan: effectivePlan }}
                  currentUid={user.uid}
                  actorName={actorName}
                  isAdmin={isAdmin}
                  isPlatformAdmin={effectiveIsPlatformAdmin}
                  jobs={bundle.jobs}
                  candidates={bundle.candidates}
                  employees={bundle.employees}
                  interviews={bundle.interviews}
                  interviewSettings={bundle.interviewSettings}
                  prefillCandidateId={prefillInterviewCandId}
                  onClearPrefill={() => setPrefillInterviewCandId('')}
                  onMoveCandidateStage={(cand: Candidate, stage) =>
                    runAction(
                      () => moveCandidateStage(ws.id, user.uid, actorName, cand.id, cand.name, stage),
                      `Moved to ${stage}.`
                    )
                  }
                  onHireCandidate={(empData) =>
                    runAction(async () => {
                      await saveEmployee(ws.id, user.uid, actorName, empData);
                    })
                  }
                  onShowText={(title, text, mailto) => setTextModal({ open: true, title, text, mailto })}
                  onGoUpgrade={() => setView('me')}
                  onToast={toast}
                />
              )}

              {view === 'set' && (
                <SettingsView
                  workspace={ws}
                  myRole={myRole}
                  myUid={user.uid}
                  members={bundle.members}
                  pendingInvites={bundle.pendingInvites}
                  jobs={bundle.jobs}
                  candidates={bundle.candidates}
                  employees={bundle.employees}
                  leaves={bundle.leaves}
                  policies={bundle.policies}
                  onSaveSettings={(updates) =>
                    runAction(() => updateWorkspaceSettings(ws.id, updates), 'Workspace settings saved.')
                  }
                  onInviteMember={async (email, role) => {
                    try {
                      const created = await inviteMember({
                        workspaceId: ws.id,
                        workspaceName: ws.name,
                        email,
                        role,
                        invitedByUid: user.uid,
                        actorName,
                        currentUserEmail: user.email,
                      });
                      setTeamInviteModal(created);
                      toast(`Invitation saved for ${created.email}. Send the email to notify them.`);
                      return true;
                    } catch (err) {
                      toast(formatErrorMessage(err));
                      return false;
                    }
                  }}
                  onEmailInvite={(inv) => setTeamInviteModal(inv)}
                  onRevokeInvite={(inviteId) =>
                    runAction(() => revokeInvite(ws.id, inviteId), 'Invitation revoked.')
                  }
                  onUpdateMemberRole={(member, role) =>
                    runAction(() => updateMemberRole(ws.id, member, role), 'Member role updated.')
                  }
                  onRemoveMember={(uid) => runAction(() => removeMember(ws.id, uid), 'Member removed.')}
                  onLoadDemo={() =>
                    runAction(() => seedDemoData(ws.id, user.uid, actorName), 'Sample HR dataset loaded.')
                  }
                  onImportBackup={async (rawJson) => {
                    try {
                      await importBackupJson(ws.id, user.uid, actorName, rawJson);
                    } catch (err) {
                      throw new Error(formatErrorMessage(err, 'Could not import that backup file.'));
                    }
                  }}
                  onToast={toast}
                />
              )}

              {view === 'kit' && <SalesKitView onCopy={copyText} />}

              {view === 'me' && userPub && userPriv && (
                <AccountView
                  user={user}
                  userPub={userPub}
                  userPriv={userPriv}
                  workspace={ws}
                  usage={{
                    employees: bundle.employees.length,
                    candidates: bundle.candidates.length,
                    jobs: bundle.jobs.length,
                    policies: bundle.policies.length,
                    members: bundle.members.length,
                  }}
                  isAdmin={isAdmin}
                  isPlatformAdmin={isPlatformAdmin}
                  previewPlan={previewPlan}
                  onChangePreviewPlan={(mode) => {
                    setPreviewPlan(mode);
                    toast(
                      mode === 'owner'
                        ? 'Exited preview — back to Owner access.'
                        : `Previewing as ${PLAN_CONFIGS[mode].name} customer.`
                    );
                  }}
                  isDark={effectiveDark}
                  onToggleDarkMode={toggleDarkMode}
                  upgradeRequests={bundle.upgradeRequests}
                  billingConfig={billingConfig}
                  onSaveBillingConfig={(cfg) =>
                    runAction(() => saveBillingConfig(cfg), 'Receiving UPI & bank details saved.')
                  }
                  onSaveProfile={(updates) =>
                    runAction(async () => {
                      await updateUserProfile(user.uid, updates);
                      setUserPub((prev) =>
                        prev && updates.displayName ? { ...prev, displayName: updates.displayName } : prev
                      );
                      setUserPriv((prev) => (prev ? { ...prev, ...updates } : prev));
                    }, 'Account updated.')
                  }
                  onRequestUpgrade={async (payload) => {
                    try {
                      await createUpgradeRequest({
                        workspaceId: ws.id,
                        workspaceName: ws.name,
                        uid: user.uid,
                        actorName,
                        email: userPriv.email || user.email || '',
                        targetPlan: payload.targetPlan,
                        billingCycle: payload.billingCycle,
                        paymentMethod: payload.paymentMethod,
                        transactionRef: payload.transactionRef,
                        amountInr: payload.amountInr,
                        amountUsd: payload.amountUsd,
                        paymentCurrency: payload.paymentCurrency,
                        amountLocal: payload.amountLocal,
                        note: payload.note,
                      });
                      toast(`Payment reference submitted for ${PLAN_CONFIGS[payload.targetPlan].name}.`);
                    } catch (err) {
                      throw new Error(formatErrorMessage(err, 'Could not submit payment reference.'));
                    }
                  }}
                  onCancelUpgradeRequest={(reqId) =>
                    runAction(() => cancelUpgradeRequest(ws.id, reqId), 'Upgrade request cancelled.')
                  }
                  onResolveUpgradeRequest={(req, decision) =>
                    runAction(
                      () => resolveUpgradeRequest(ws.id, req, decision, user.uid, actorName),
                      decision === 'Approved'
                        ? `${PLAN_CONFIGS[req.targetPlan].name} plan activated.`
                        : 'Upgrade request declined.'
                    )
                  }
                  onChangeWorkspacePlan={(plan) =>
                    runAction(
                      () => updateWorkspacePlan(ws.id, plan, user.uid, actorName),
                      `Switched workspace to ${PLAN_CONFIGS[plan].name}.`
                    )
                  }
                  onSignOut={handleSignOut}
                  onToast={toast}
                />
              )}
            </>
          )}

          <footer className="pt-8 pb-2 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} Hyrloom</span>
            <div className="flex items-center gap-3">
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
          </footer>
        </main>
      </div>

      {/* Global Resume Scanner Modal */}
      {ws && (
        <ResumeScannerModal
          open={showScanner}
          jobs={bundle.jobs}
          onClose={() => setShowScanner(false)}
          onAddCandidate={async (payload) => {
            try {
              await saveCandidate(ws.id, user.uid, actorName, {
                name: payload.name,
                email: payload.email,
                jobId: payload.jobId,
                stage: 'Screening',
                interviewDate: '',
                rating: payload.rating,
                notes: payload.notes,
                matchScore: payload.matchScore,
              });
              toast(`${payload.name} added to Screening.`);
            } catch (err) {
              throw new Error(formatErrorMessage(err, 'Could not save candidate.'));
            }
          }}
          onToast={toast}
        />
      )}

      {/* Text Output Modal (JDs, Emails, Reviews, Employee Record) */}
      <TextOutputModal
        open={textModal.open}
        title={textModal.title}
        text={textModal.text}
        mailto={textModal.mailto}
        onClose={() => setTextModal({ open: false, title: '', text: '' })}
        onCopy={copyText}
      />

      {/* Legal Modal (Terms of Service & Privacy Policy) */}
      <LegalModal
        open={legalModal.open}
        initialTab={legalModal.tab}
        contact={billingConfig?.supportContact}
        onClose={() => setLegalModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Team Workspace Invite Email Composer */}
      <TeamInviteEmailModal
        open={Boolean(teamInviteModal)}
        invite={teamInviteModal}
        workspaceName={ws?.name || 'Workspace'}
        senderName={actorName}
        appUrl={typeof window !== 'undefined' ? window.location.origin : ''}
        onClose={() => setTeamInviteModal(null)}
        onToast={toast}
      />

      {/* Welcome Banner on Login */}
      {welcomeMsg && (
        <div
          role="status"
          aria-live="polite"
          className="welcome-banner-enter fixed top-5 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,440px)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl px-4 py-3.5 flex items-center gap-3"
        >
          <div
            className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-bold text-white select-none"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            {welcomeMsg.initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-50 leading-snug">
              Welcome {welcomeMsg.name} to Hyrloom
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Your workspace is ready. Let&apos;s get started.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setWelcomeMsg(null)}
            aria-label="Dismiss welcome message"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
