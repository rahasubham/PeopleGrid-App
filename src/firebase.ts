import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Use HTTP long-polling instead of fragile WebChannel streaming to prevent
// "RPC 'Listen' stream transport errored" behind proxies, mobile networks, and preview iframes.
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: { timeoutSeconds: 25 },
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function buildFirestoreError(error: unknown, operationType: OperationType, path: string | null): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo = buildFirestoreError(error, operationType, path);
  throw new Error(JSON.stringify(errInfo));
}

export function reportFirestoreError(error: unknown, operationType: OperationType, path: string | null): Error {
  const errInfo = buildFirestoreError(error, operationType, path);
  return new Error(JSON.stringify(errInfo));
}

export function formatErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!err) return fallback;
  let raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';

  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed.error) raw = parsed.error;
  } catch {
    // Plain message
  }

  const lower = `${code} ${raw}`.toLowerCase();
  if (lower.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
  }
  if (lower.includes('auth/unauthorized-domain')) {
    return 'This domain is not authorized for authentication yet in Firebase Authentication.';
  }
  if (lower.includes('auth/network-request-failed')) {
    return 'Network error while contacting authentication. Check your connection and try again.';
  }
  if (
    lower.includes('auth/invalid-credential') ||
    lower.includes('auth/wrong-password') ||
    lower.includes('auth/user-not-found')
  ) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (lower.includes('auth/email-already-in-use')) {
    return 'An account already exists with this email. Try signing in or resetting your password.';
  }
  if (lower.includes('auth/weak-password')) {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (lower.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a few minutes before trying again.';
  }
  if (lower.includes('auth/operation-not-allowed')) {
    return 'This sign-in method is not enabled yet in Firebase Console. Enable Email/Password or Phone authentication to use it.';
  }
  if (lower.includes('auth/invalid-phone-number')) {
    return 'Please enter a valid phone number with country code (for example +1 415 555 2671).';
  }
  if (lower.includes('auth/invalid-verification-code')) {
    return 'That verification code is incorrect. Please check the SMS and try again.';
  }
  if (lower.includes('auth/code-expired')) {
    return 'That verification code has expired. Please request a new OTP.';
  }
  if (lower.includes('auth/missing-verification-code')) {
    return 'Please enter the 6-digit verification code.';
  }
  if (lower.includes('auth/captcha-check-failed')) {
    return 'Security check failed. Please refresh the page and try again.';
  }
  if (lower.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (lower.includes('auth/credential-already-in-use')) {
    return 'This email is already linked to a different account. Use the Email tab in Forgot password to send a reset link there.';
  }
  if (lower.includes('auth/provider-already-linked')) {
    return 'This account already has an email and password linked. Try signing in with your email.';
  }
  if (lower.includes('auth/user-disabled')) {
    return 'This account has been disabled. Please contact your administrator.';
  }
  if (lower.includes('auth/requires-recent-login')) {
    return 'For security, please sign out and sign in again to complete this action.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'You do not have permission to perform this action in this workspace.';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource_exhausted')) {
    return 'Daily quota limit reached. Please try again later or upgrade your plan.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable')) {
    return 'Unable to reach the database right now. Check your internet connection and retry.';
  }
  if (lower.includes('not-found')) {
    return 'The requested record no longer exists.';
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}...` : raw || fallback;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
