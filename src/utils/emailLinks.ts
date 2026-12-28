const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Conservative cap so mailto: links never silently fail on desktop/mobile clients or browsers.
const MAX_MAILTO_BODY_CHARS = 1500;
const MAX_WEBMAIL_BODY_CHARS = 3500;

export function extractEmailAddress(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('mailto:')) {
    const withoutScheme = trimmed.slice(7).split('?')[0] || '';
    try {
      return decodeURIComponent(withoutScheme).trim();
    } catch {
      return withoutScheme.trim();
    }
  }
  return trimmed;
}

export function isValidEmail(raw?: string | null): boolean {
  const clean = extractEmailAddress(raw);
  return clean.length > 0 && clean.length <= 200 && EMAIL_REGEX.test(clean);
}

function clampText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const suffix = '\n\n[Message shortened to fit email link — paste full text if needed]';
  return `${text.slice(0, Math.max(0, maxChars - suffix.length)).trimEnd()}${suffix}`;
}

export function buildMailtoHref(params: {
  to?: string;
  subject: string;
  body: string;
}): string {
  const to = isValidEmail(params.to) ? extractEmailAddress(params.to) : '';
  const subject = params.subject.trim().slice(0, 200);
  const body = clampText(params.body, MAX_MAILTO_BODY_CHARS);
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildGmailComposeHref(params: {
  to?: string;
  subject: string;
  body: string;
}): string {
  const to = isValidEmail(params.to) ? extractEmailAddress(params.to) : '';
  const subject = params.subject.trim().slice(0, 200);
  const body = clampText(params.body, MAX_WEBMAIL_BODY_CHARS);
  const search = new URLSearchParams({
    view: 'cm',
    fs: '1',
    su: subject,
    body,
  });
  if (to) search.set('to', to);
  return `https://mail.google.com/mail/?${search.toString()}`;
}

export function buildOutlookComposeHref(params: {
  to?: string;
  subject: string;
  body: string;
}): string {
  const to = isValidEmail(params.to) ? extractEmailAddress(params.to) : '';
  const subject = params.subject.trim().slice(0, 200);
  const body = clampText(params.body, MAX_WEBMAIL_BODY_CHARS);
  const search = new URLSearchParams({
    subject,
    body,
  });
  if (to) search.set('to', to);
  return `https://outlook.office.com/mail/0/deeplink/compose?${search.toString()}`;
}

export function buildInterviewInviteEmail(params: {
  recipientName: string;
  jobTitle: string;
  company: string;
  senderName: string;
  shareUrl: string;
  questionCount: number;
}): { subject: string; body: string } {
  const mins = Math.max(5, params.questionCount * 3);
  const name = params.recipientName.trim() || 'there';
  const company = params.company.trim() || 'our team';
  const role = params.jobTitle.trim() || 'this role';
  const sender = params.senderName.trim() || 'HR Team';

  const subject = `Interview invitation: ${role} at ${company}`;
  const body = [
    `Hi ${name},`,
    '',
    `Thank you for your interest in the ${role} role at ${company}. We would like to invite you to complete a short voice/text AI interview at a time that works best for you.`,
    '',
    `Start your interview here:`,
    params.shareUrl,
    '',
    `What to expect:`,
    `- Takes about ${mins} minutes (${params.questionCount} questions)`,
    `- Works on any phone or laptop browser — no login or download required`,
    `- You can speak your answers or type them at your own pace`,
    '',
    `Please reply to this email if you have any questions.`,
    '',
    `Best regards,`,
    sender,
    company,
  ].join('\n');

  return { subject, body };
}

export function buildTeamInviteEmail(params: {
  inviteeEmail: string;
  workspaceName: string;
  role: 'admin' | 'member';
  senderName: string;
  appUrl: string;
}): { subject: string; body: string } {
  const workspace = params.workspaceName.trim() || 'our HR workspace';
  const sender = params.senderName.trim() || 'Your workspace admin';
  const roleLabel = params.role === 'admin' ? 'Admin' : 'Member';
  const cleanEmail = extractEmailAddress(params.inviteeEmail) || params.inviteeEmail.trim();

  const subject = `You're invited to join ${workspace}`;
  const body = [
    'Hi,',
    '',
    `${sender} invited you to join ${workspace} as ${roleLabel === 'Admin' ? 'an Admin' : 'a Member'}.`,
    '',
    'How to accept your invitation:',
    `1. Open the app: ${params.appUrl}`,
    `2. Sign in or create an account using this exact email address: ${cleanEmail}`,
    '3. Verify your email (if new), then click Accept on your workspace invitation banner.',
    '',
    'If you were not expecting this invitation, you can ignore this email or decline it in the app.',
    '',
    'Best regards,',
    sender,
    workspace,
  ].join('\n');

  return { subject, body };
}

export async function copyToClipboardSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy (works in restricted iframes)
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
