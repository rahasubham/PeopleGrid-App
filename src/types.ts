export type Department = 'Engineering' | 'Sales' | 'Marketing' | 'Operations' | 'HR' | 'Finance';
export type JobLevel = 'Junior' | 'Mid' | 'Senior' | 'Lead';
export type JobStatus = 'Open' | 'Closed';
export type CandidateStage = 'Applied' | 'Screening' | 'Interview' | 'Offer' | 'Hired' | 'Rejected';
export type EmployeeStatus = 'Active' | 'Onboarding' | 'Offboarding' | 'Exited';
export type LeaveType = 'PTO' | 'Sick' | 'Casual' | 'Unpaid';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';
export type MemberRole = 'owner' | 'admin' | 'member';
export type PlanTier = 'starter' | 'growth' | 'enterprise';
export type AiPerformanceMode = 'fast' | 'balanced' | 'deep';
export type AiSpecialistId = 'generalist' | 'recruiter' | 'compliance' | 'coach' | 'strategist';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentMethod = 'gpay' | 'phonepe' | 'paytm' | 'upi' | 'bank' | 'intl_bank';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  gpay: 'Google Pay',
  phonepe: 'PhonePe',
  paytm: 'Paytm',
  upi: 'Any UPI / QR',
  bank: 'Bank Transfer (India)',
  intl_bank: 'Global Wire / Card Link',
};

export interface BillingCurrency {
  code: string;
  symbol: string;
  label: string;
  ratePerUsd: number;
  decimals: number;
}

export const BILLING_CURRENCIES: BillingCurrency[] = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)', ratePerUsd: 84, decimals: 0 },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD)', ratePerUsd: 1, decimals: 0 },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR)', ratePerUsd: 0.92, decimals: 0 },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP)', ratePerUsd: 0.79, decimals: 0 },
  { code: 'AED', symbol: 'AED ', label: 'UAE Dirham (AED)', ratePerUsd: 3.67, decimals: 0 },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar (SGD)', ratePerUsd: 1.34, decimals: 0 },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (CAD)', ratePerUsd: 1.38, decimals: 0 },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (AUD)', ratePerUsd: 1.52, decimals: 0 },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (JPY)', ratePerUsd: 152, decimals: 0 },
  { code: 'SAR', symbol: 'SAR ', label: 'Saudi Riyal (SAR)', ratePerUsd: 3.75, decimals: 0 },
];

export function computeBillingAmount(
  currencyCode: string,
  amountUsd: number,
  amountInr: number
): { code: string; symbol: string; amount: number; formatted: string } {
  const cur = BILLING_CURRENCIES.find((c) => c.code === currencyCode) || BILLING_CURRENCIES[0];
  const raw = cur.code === 'INR' ? amountInr : cur.code === 'USD' ? amountUsd : amountUsd * cur.ratePerUsd;
  const amount = Math.round(raw);
  const locale = cur.code === 'INR' ? 'en-IN' : 'en-US';
  return {
    code: cur.code,
    symbol: cur.symbol,
    amount,
    formatted: `${cur.symbol}${amount.toLocaleString(locale)}`,
  };
}
export type ThemePresetName =
  | 'Default'
  | 'Midnight'
  | 'Forest'
  | 'Sunset'
  | 'Ocean'
  | 'Royal'
  | 'Graphite'
  | 'Rose'
  | 'Amber'
  | 'Nord';
export type FontName =
  | 'Plus Jakarta Sans'
  | 'Inter'
  | 'DM Sans'
  | 'Manrope'
  | 'Lora'
  | 'Playfair Display';

export const DEPARTMENTS: Department[] = ['Engineering', 'Sales', 'Marketing', 'Operations', 'HR', 'Finance'];
export const JOB_LEVELS: JobLevel[] = ['Junior', 'Mid', 'Senior', 'Lead'];
export const STAGES: CandidateStage[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
export const EMPLOYEE_STATUSES: EmployeeStatus[] = ['Active', 'Onboarding', 'Offboarding', 'Exited'];
export const LEAVE_TYPES: LeaveType[] = ['PTO', 'Sick', 'Casual', 'Unpaid'];
export const FONT_OPTIONS: FontName[] = [
  'Plus Jakarta Sans',
  'Inter',
  'DM Sans',
  'Manrope',
  'Lora',
  'Playfair Display',
];

export const FONT_METADATA: Record<FontName, { style: string; sample: string; isSerif?: boolean }> = {
  'Plus Jakarta Sans': { style: 'Geometric Sans', sample: 'Clean & balanced HR workspace' },
  Inter: { style: 'Precision UI Sans', sample: 'Crisp clarity for dense tables' },
  'DM Sans': { style: 'Friendly Modern Sans', sample: 'Warm, approachable team hub' },
  Manrope: { style: 'Minimalist Sans', sample: 'Sharp executive readability' },
  Lora: { style: 'Contemporary Serif', sample: 'Editorial polish & calm tone', isSerif: true },
  'Playfair Display': { style: 'Refined Display Serif', sample: 'Classic luxury leadership feel', isSerif: true },
};

export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan (¥)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'NZD', symbol: 'NZ$', label: 'New Zealand Dollar (NZ$)' },
  { code: 'CHF', symbol: 'CHF', label: 'Swiss Franc (CHF)' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar (S$)' },
  { code: 'HKD', symbol: 'HK$', label: 'Hong Kong Dollar (HK$)' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'SAR', symbol: 'SAR', label: 'Saudi Riyal (SAR)' },
  { code: 'QAR', symbol: 'QAR', label: 'Qatari Riyal (QAR)' },
  { code: 'KWD', symbol: 'KD', label: 'Kuwaiti Dinar (KD)' },
  { code: 'BHD', symbol: 'BD', label: 'Bahraini Dinar (BD)' },
  { code: 'OMR', symbol: 'OMR', label: 'Omani Rial (OMR)' },
  { code: 'KRW', symbol: '₩', label: 'South Korean Won (₩)' },
  { code: 'TWD', symbol: 'NT$', label: 'New Taiwan Dollar (NT$)' },
  { code: 'THB', symbol: '฿', label: 'Thai Baht (฿)' },
  { code: 'IDR', symbol: 'Rp', label: 'Indonesian Rupiah (Rp)' },
  { code: 'MYR', symbol: 'RM', label: 'Malaysian Ringgit (RM)' },
  { code: 'PHP', symbol: '₱', label: 'Philippine Peso (₱)' },
  { code: 'VND', symbol: '₫', label: 'Vietnamese Dong (₫)' },
  { code: 'PKR', symbol: 'Rs', label: 'Pakistani Rupee (Rs)' },
  { code: 'BDT', symbol: '৳', label: 'Bangladeshi Taka (৳)' },
  { code: 'LKR', symbol: 'LKR', label: 'Sri Lankan Rupee (LKR)' },
  { code: 'NPR', symbol: 'NPR', label: 'Nepalese Rupee (NPR)' },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand (R)' },
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira (₦)' },
  { code: 'KES', symbol: 'KSh', label: 'Kenyan Shilling (KSh)' },
  { code: 'GHS', symbol: 'GH₵', label: 'Ghanaian Cedi (GH₵)' },
  { code: 'EGP', symbol: 'E£', label: 'Egyptian Pound (E£)' },
  { code: 'BRL', symbol: 'R$', label: 'Brazilian Real (R$)' },
  { code: 'MXN', symbol: 'MX$', label: 'Mexican Peso (MX$)' },
  { code: 'ARS', symbol: 'AR$', label: 'Argentine Peso (AR$)' },
  { code: 'CLP', symbol: 'CL$', label: 'Chilean Peso (CL$)' },
  { code: 'COP', symbol: 'CO$', label: 'Colombian Peso (CO$)' },
  { code: 'TRY', symbol: '₺', label: 'Turkish Lira (₺)' },
  { code: 'ILS', symbol: '₪', label: 'Israeli Shekel (₪)' },
  { code: 'PLN', symbol: 'zł', label: 'Polish Zloty (zł)' },
  { code: 'SEK', symbol: 'SEK', label: 'Swedish Krona (SEK)' },
  { code: 'NOK', symbol: 'NOK', label: 'Norwegian Krone (NOK)' },
  { code: 'DKK', symbol: 'DKK', label: 'Danish Krone (DKK)' },
  { code: 'CZK', symbol: 'Kč', label: 'Czech Koruna (Kč)' },
  { code: 'HUF', symbol: 'Ft', label: 'Hungarian Forint (Ft)' },
  { code: 'RON', symbol: 'lei', label: 'Romanian Leu (lei)' },
  { code: 'RUB', symbol: '₽', label: 'Russian Ruble (₽)' },
];

export interface CountryDialCode {
  iso: string;
  name: string;
  dial: string;
}

export const COUNTRY_DIAL_CODES: CountryDialCode[] = [
  { iso: 'US', name: 'United States', dial: '+1' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'NZ', name: 'New Zealand', dial: '+64' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'ES', name: 'Spain', dial: '+34' },
  { iso: 'IT', name: 'Italy', dial: '+39' },
  { iso: 'NL', name: 'Netherlands', dial: '+31' },
  { iso: 'CH', name: 'Switzerland', dial: '+41' },
  { iso: 'SE', name: 'Sweden', dial: '+46' },
  { iso: 'NO', name: 'Norway', dial: '+47' },
  { iso: 'DK', name: 'Denmark', dial: '+45' },
  { iso: 'PL', name: 'Poland', dial: '+48' },
  { iso: 'AE', name: 'United Arab Emirates', dial: '+971' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { iso: 'QA', name: 'Qatar', dial: '+974' },
  { iso: 'SG', name: 'Singapore', dial: '+65' },
  { iso: 'HK', name: 'Hong Kong', dial: '+852' },
  { iso: 'JP', name: 'Japan', dial: '+81' },
  { iso: 'KR', name: 'South Korea', dial: '+82' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'ID', name: 'Indonesia', dial: '+62' },
  { iso: 'MY', name: 'Malaysia', dial: '+60' },
  { iso: 'PH', name: 'Philippines', dial: '+63' },
  { iso: 'TH', name: 'Thailand', dial: '+66' },
  { iso: 'VN', name: 'Vietnam', dial: '+84' },
  { iso: 'PK', name: 'Pakistan', dial: '+92' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880' },
  { iso: 'LK', name: 'Sri Lanka', dial: '+94' },
  { iso: 'BR', name: 'Brazil', dial: '+55' },
  { iso: 'MX', name: 'Mexico', dial: '+52' },
  { iso: 'AR', name: 'Argentina', dial: '+54' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'KE', name: 'Kenya', dial: '+254' },
  { iso: 'EG', name: 'Egypt', dial: '+20' },
  { iso: 'TR', name: 'Turkey', dial: '+90' },
  { iso: 'IL', name: 'Israel', dial: '+972' },
];

export const OFFBOARDING_DEFAULTS = [
  'Return devices',
  'Revoke system access',
  'Exit interview: why are you leaving?',
  'Exit interview: what should we improve?',
  'Knowledge handover',
  'Send final settlement',
];

export interface ChecklistTask {
  t: string;
  d: boolean;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  photoURL?: string;
  defaultWorkspaceId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  theme?: ThemePresetName;
  font?: FontName;
  avatarMode?: 'default' | 'personal';
  avatarSource?: 'profile' | 'custom';
  customAvatarData?: string;
  updatedAt?: unknown;
}

export interface WorkspaceMembershipIndex {
  workspaceId: string;
  workspaceName: string;
  role: MemberRole;
  joinedAt?: unknown;
}

export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  brandColor: string;
  currency: string;
  contactEmail?: string;
  signerName?: string;
  botName?: string;
  botPersona?: string;
  defaultLanguage?: string;
  voiceGender?: 'female' | 'male';
  darkMode?: boolean;
  showSalesKit?: boolean;
  plan: PlanTier;
  seatsLimit: number;
  seeded?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceMember {
  uid: string;
  workspaceId: string;
  displayName: string;
  role: MemberRole;
  joinedAt?: unknown;
}

export interface WorkspaceInvite {
  id: string;
  email: string;
  workspaceId: string;
  workspaceName: string;
  role: 'admin' | 'member';
  invitedBy: string;
  createdAt?: unknown;
}

export interface Job {
  id: string;
  title: string;
  dept: Department;
  level: JobLevel;
  skills?: string;
  status: JobStatus;
  jd?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Candidate {
  id: string;
  name: string;
  email?: string;
  jobId?: string;
  stage: CandidateStage;
  interviewDate?: string;
  rating?: string;
  notes?: string;
  matchScore?: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  dept: Department;
  email?: string;
  salary: number;
  startDate?: string;
  status: EmployeeStatus;
  leaveBalance: number;
  nextReviewDate?: string;
  onboardingTasks?: ChecklistTask[];
  offboardingTasks?: ChecklistTask[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ArchivedLeaveSnapshot {
  id: string;
  type: LeaveType;
  fromDate: string;
  toDate: string;
  days: number;
  status: LeaveStatus;
  notes?: string;
  decidedBy?: string;
  createdBy: string;
}

export interface DeletedEmployeeRecord {
  id: string;
  originalId: string;
  name: string;
  role: string;
  dept: Department;
  email?: string;
  salary: number;
  startDate?: string;
  status: EmployeeStatus;
  leaveBalance: number;
  nextReviewDate?: string;
  onboardingTasks?: ChecklistTask[];
  offboardingTasks?: ChecklistTask[];
  createdBy: string;
  archivedLeaves: ArchivedLeaveSnapshot[];
  deletedBy: string;
  deletedByName?: string;
  deletedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  type: LeaveType;
  fromDate: string;
  toDate: string;
  days: number;
  status: LeaveStatus;
  notes?: string;
  decidedBy?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Policy {
  id: string;
  title: string;
  content: string;
  category?: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  tasks: string[];
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  action: string;
  entityType?: string;
  actorId: string;
  actorName?: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface ResumeMatchResult {
  score: number;
  recommendation?: string;
  summary?: string;
  candidateName?: string;
  candidateEmail?: string;
  matched: string[];
  missing: string[];
  strengths: string[];
  flags: string[];
  questions: string[];
  jobId: string;
  jobTitle: string;
}

export interface ChatTurn {
  u: string;
  a: string;
}

export type InterviewStatus = 'invited' | 'in_progress' | 'completed';
export type InterviewFocus = 'balanced' | 'technical' | 'behavioral' | 'leadership';
export type InterviewRecommendation = 'Strong Hire' | 'Hire' | 'Maybe' | 'Pass';

export function formatInterviewRecommendation(rec?: string): string {
  if (!rec) return 'Pending';
  if (rec === 'Pass') return 'No Hire';
  return rec;
}

export interface InterviewQuestion {
  id: string;
  text: string;
  competency: 'Role Fit' | 'Communication' | 'Problem Solving' | 'Culture Alignment';
  followUpHint?: string;
}

export interface InterviewAnswer {
  questionId: string;
  questionText: string;
  answerText: string;
  followUpQuestion?: string;
  followUpAnswer?: string;
  durationSec: number;
  answeredAt: string;
}

export interface InterviewQuestionReview {
  questionId: string;
  score: number;
  note: string;
}

export interface InterviewScorecard {
  overallScore: number;
  recommendation: InterviewRecommendation;
  competencies: {
    roleFit: number;
    communication: number;
    problemSolving: number;
    cultureAlignment: number;
  };
  summary: string;
  strengths: string[];
  redFlags: string[];
  standoutQuote?: string;
  nextRoundQuestions: string[];
  questionReviews: InterviewQuestionReview[];
  evaluatedAt: string;
}

export interface InterviewRecord {
  id: string;
  token: string;
  jobId?: string;
  jobTitle: string;
  jobLevel: JobLevel;
  dept: Department;
  candidateId?: string;
  candidateName: string;
  candidateEmail?: string;
  interviewerName: string;
  greeting: string;
  focus: InterviewFocus;
  language: string;
  voiceId?: string;
  voiceName?: string;
  enableFollowUps: boolean;
  isPreview?: boolean;
  status: InterviewStatus;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  overallScore?: number;
  recommendation?: InterviewRecommendation;
  scorecard?: InterviewScorecard;
  tabSwitches: number;
  durationSec: number;
  hrNotes?: string;
  createdBy: string;
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: { seconds?: number; toDate?: () => Date } | null;
  startedAt?: { seconds?: number; toDate?: () => Date } | null;
  completedAt?: { seconds?: number; toDate?: () => Date } | null;
}

export interface InterviewSessionDoc {
  token: string;
  workspaceId: string;
  interviewId: string;
  companyName: string;
  brandColor: string;
  jobTitle: string;
  jobLevel: JobLevel;
  dept: Department;
  candidateName: string;
  interviewerName: string;
  greeting: string;
  focus: InterviewFocus;
  language: string;
  voiceId?: string;
  enableFollowUps: boolean;
  status: InterviewStatus;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  overallScore?: number;
  recommendation?: InterviewRecommendation;
  scorecard?: InterviewScorecard;
  tabSwitches: number;
  durationSec: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  startedAt?: unknown;
  completedAt?: unknown;
}

export interface InterviewSettings {
  interviewerName: string;
  greeting: string;
  defaultFocus: InterviewFocus;
  defaultQuestionCount: 3 | 5 | 7;
  enableFollowUps: boolean;
  voiceId?: string;
  voiceName?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface InterviewRolePreset {
  id: string;
  label: string;
  dept: Department;
  level: JobLevel;
  focus: InterviewFocus;
  skills: string;
  questions: InterviewQuestion[];
}

export const INTERVIEW_ROLE_PRESETS: InterviewRolePreset[] = [
  {
    id: 'swe',
    label: 'Software Engineer',
    dept: 'Engineering',
    level: 'Senior',
    focus: 'technical',
    skills: 'TypeScript, React, APIs, System Design, Testing',
    questions: [
      { id: 'q1', text: 'Walk me through the most technically challenging system or feature you built recently and the key trade-offs you made.', competency: 'Problem Solving' },
      { id: 'q2', text: 'How do you approach debugging a production outage or tricky performance regression under time pressure?', competency: 'Role Fit' },
      { id: 'q3', text: 'Tell me about a time you disagreed with a technical decision from a teammate or lead. How did you handle it?', competency: 'Communication' },
      { id: 'q4', text: 'How do you decide what to test, automate, or refactor versus shipping quickly for users?', competency: 'Role Fit' },
      { id: 'q5', text: 'What kind of engineering team culture brings out your best work?', competency: 'Culture Alignment' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales Executive',
    dept: 'Sales',
    level: 'Mid',
    focus: 'behavioral',
    skills: 'Discovery, Closing, Pipeline Management, Negotiation',
    questions: [
      { id: 'q1', text: 'Walk me through a deal you won from cold outreach or tough competition. What turned the tide?', competency: 'Role Fit' },
      { id: 'q2', text: 'A prospect says your pricing is 30% higher than a competitor. How do you respond right on the call?', competency: 'Problem Solving' },
      { id: 'q3', text: 'Tell me about a quarter where you fell behind quota. What concrete changes did you make?', competency: 'Culture Alignment' },
      { id: 'q4', text: 'How do you explain a complex product value proposition clearly in under 30 seconds?', competency: 'Communication' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing Manager',
    dept: 'Marketing',
    level: 'Mid',
    focus: 'balanced',
    skills: 'Demand Gen, Content, Paid Acquisition, Analytics',
    questions: [
      { id: 'q1', text: 'Describe a campaign you led that delivered measurable revenue or qualified pipeline. What numbers moved?', competency: 'Role Fit' },
      { id: 'q2', text: 'If you had a small budget and 30 days to generate leads for a new launch, how would you prioritize channels?', competency: 'Problem Solving' },
      { id: 'q3', text: 'How do you translate messy campaign data into a clear story for leadership and sales?', competency: 'Communication' },
      { id: 'q4', text: 'Share an experiment that flopped and what you took forward into your next launch.', competency: 'Culture Alignment' },
    ],
  },
  {
    id: 'ops',
    label: 'Operations Lead',
    dept: 'Operations',
    level: 'Lead',
    focus: 'leadership',
    skills: 'Process Design, Cross-functional Execution, KPIs, Vendor Management',
    questions: [
      { id: 'q1', text: 'Tell me about a broken operational process you redesigned. How did you measure success afterward?', competency: 'Problem Solving' },
      { id: 'q2', text: 'How do you align teams with competing deadlines without becoming a bottleneck yourself?', competency: 'Communication' },
      { id: 'q3', text: 'Describe a tough decision you made with incomplete data that impacted daily operations.', competency: 'Role Fit' },
      { id: 'q4', text: 'How do you coach team members who are overwhelmed or missing targets?', competency: 'Culture Alignment' },
    ],
  },
  {
    id: 'support',
    label: 'Customer Success',
    dept: 'Operations',
    level: 'Junior',
    focus: 'behavioral',
    skills: 'Client Empathy, Retention, Troubleshooting, Written Clarity',
    questions: [
      { id: 'q1', text: 'Tell me about a time an upset customer contacted you. How did you calm them down and resolve the issue?', competency: 'Communication' },
      { id: 'q2', text: 'When three urgent tickets hit at once, how do you decide which one comes first?', competency: 'Problem Solving' },
      { id: 'q3', text: 'How would you spot early signs that a customer is thinking about canceling?', competency: 'Role Fit' },
      { id: 'q4', text: 'What makes a great teammate when handing off issues across shifts or departments?', competency: 'Culture Alignment' },
    ],
  },
];

export function generateInterviewToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `int_${hex}`;
}

export interface ElevenLabsVoice {
  voiceId: string;
  name: string;
  category?: string;
  accent?: string;
  gender?: string;
  previewUrl?: string;
}

export interface PlatformBillingConfig {
  upiId: string;
  payeeName: string;
  bankAccountName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  supportContact?: string;
  updatedAt?: unknown;
}

export interface UpgradeRequest {
  id: string;
  workspaceId: string;
  workspaceName: string;
  requestedBy: string;
  requestedByName: string;
  requestedByEmail?: string;
  targetPlan: 'growth' | 'enterprise';
  billingCycle: BillingCycle;
  paymentMethod?: PaymentMethod;
  transactionRef?: string;
  amountInr?: number;
  amountUsd?: number;
  paymentCurrency?: string;
  amountLocal?: number;
  note?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt?: { seconds?: number; toDate?: () => Date } | null;
  updatedAt?: unknown;
}

export interface AiSpecialistMeta {
  id: AiSpecialistId;
  name: string;
  shortDesc: string;
  minPlan: PlanTier;
  samplePrompt: string;
}

export const AI_SPECIALISTS: AiSpecialistMeta[] = [
  {
    id: 'generalist',
    name: 'HR Generalist',
    shortDesc: 'Policies, leave balances & quick Q&A',
    minPlan: 'starter',
    samplePrompt: 'Summarize our leave policy in 3 short bullets.',
  },
  {
    id: 'recruiter',
    name: 'Talent Recruiter',
    shortDesc: 'Screening rubrics, scorecards & outreach',
    minPlan: 'growth',
    samplePrompt: 'Write a 5-point screening rubric for a Senior Engineer.',
  },
  {
    id: 'compliance',
    name: 'Policy Compliance',
    shortDesc: 'Documentation checks & neutral phrasing',
    minPlan: 'growth',
    samplePrompt: 'What documentation should HR keep for a performance plan?',
  },
  {
    id: 'coach',
    name: 'Employee Coach',
    shortDesc: '1:1 agendas, feedback & onboarding plans',
    minPlan: 'growth',
    samplePrompt: 'Draft a constructive 1:1 agenda for a new hire at day 30.',
  },
  {
    id: 'strategist',
    name: 'Executive Strategist',
    shortDesc: 'Org design, retention & board-ready memos',
    minPlan: 'enterprise',
    samplePrompt: 'Outline a quarterly retention & hiring priority memo.',
  },
];

export interface PlanConfig {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  monthlyPriceInr: number;
  annualMonthlyPriceInr: number;
  limits: {
    employees: number;
    candidates: number;
    jobs: number;
    policies: number;
    seats: number;
    aiInterviews: number;
  };
  aiModes: AiPerformanceMode[];
  aiSpecialists: AiSpecialistId[];
  aiPolicyWriter: boolean;
  aiExecutiveBrief: boolean;
  aiInterviewCompare: boolean;
  premiumThemes: boolean;
  highlights: string[];
}

export const PLAN_CONFIGS: Record<PlanTier, PlanConfig> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    tagline: 'For small teams getting organized',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    monthlyPriceInr: 0,
    annualMonthlyPriceInr: 0,
    limits: {
      employees: 25,
      candidates: 50,
      jobs: 10,
      policies: 10,
      seats: 10,
      aiInterviews: 3,
    },
    aiModes: ['fast'],
    aiSpecialists: ['generalist'],
    aiPolicyWriter: false,
    aiExecutiveBrief: false,
    aiInterviewCompare: false,
    premiumThemes: false,
    highlights: [
      'Up to 25 employees & 50 candidates',
      '3 AI Voice Interviews with scorecards',
      'Fast HR Generalist AI & resume matcher',
      '4 classic themes & typography',
    ],
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    tagline: 'More storage, themes, and AI specialists',
    monthlyPrice: 29,
    annualMonthlyPrice: 24,
    monthlyPriceInr: 2400,
    annualMonthlyPriceInr: 1999,
    limits: {
      employees: 250,
      candidates: 500,
      jobs: 50,
      policies: 30,
      seats: 50,
      aiInterviews: 50,
    },
    aiModes: ['fast', 'balanced'],
    aiSpecialists: ['generalist', 'recruiter', 'compliance', 'coach'],
    aiPolicyWriter: true,
    aiExecutiveBrief: false,
    aiInterviewCompare: true,
    premiumThemes: true,
    highlights: [
      '50 AI Voice Interviews + candidate ranking matrix',
      'Up to 250 employees & 500 candidates',
      'Fast + Balanced AI + 4 specialist bots',
      'AI Policy Writer & all 10 Day/Night themes',
    ],
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Full AI suite & large-scale storage',
    monthlyPrice: 99,
    annualMonthlyPrice: 79,
    monthlyPriceInr: 7900,
    annualMonthlyPriceInr: 6499,
    limits: {
      employees: 2500,
      candidates: 5000,
      jobs: 200,
      policies: 50,
      seats: 500,
      aiInterviews: 500,
    },
    aiModes: ['fast', 'balanced', 'deep'],
    aiSpecialists: ['generalist', 'recruiter', 'compliance', 'coach', 'strategist'],
    aiPolicyWriter: true,
    aiExecutiveBrief: true,
    aiInterviewCompare: true,
    premiumThemes: true,
    highlights: [
      '500 AI Voice Interviews + full ranking & export',
      'Up to 2,500 employees & 5,000 candidates',
      'Deep AI + all 5 specialist bots incl. Strategist',
      'AI Executive Brief, Policy Writer & 10 themes',
    ],
  },
};

export interface ThemePalette {
  bg: string;
  card: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  brand: string;
  side: string;
  sideText: string;
  sideMuted: string;
  sideBorder: string;
  inputBg: string;
}

export interface ThemePresetDefinition {
  label: string;
  light: ThemePalette;
  dark: ThemePalette;
  premium?: boolean;
}

export const THEME_PRESETS: Record<ThemePresetName, null | ThemePresetDefinition> = {
  Default: null,
  Midnight: {
    label: 'Midnight',
    light: {
      bg: '#f2f4fb',
      card: '#ffffff',
      surface: '#e8ecf8',
      text: '#111936',
      muted: '#525f87',
      border: '#d3daf0',
      brand: '#4f46e5',
      side: '#e6ebf8',
      sideText: '#141d3c',
      sideMuted: '#4e5b84',
      sideBorder: '#cdd6ee',
      inputBg: '#f7f8fd',
    },
    dark: {
      bg: '#0b1020',
      card: '#131b33',
      surface: '#1b2442',
      text: '#eaf0ff',
      muted: '#9ba8d0',
      border: '#27335c',
      brand: '#6366f1',
      side: '#070b17',
      sideText: '#e6ecff',
      sideMuted: '#8f9dc6',
      sideBorder: '#1c2544',
      inputBg: '#0e1428',
    },
  },
  Forest: {
    label: 'Forest',
    light: {
      bg: '#f1f6f2',
      card: '#ffffff',
      surface: '#e5efe7',
      text: '#13261b',
      muted: '#4d6657',
      border: '#d0e0d4',
      brand: '#15803d',
      side: '#e6f0e8',
      sideText: '#12291b',
      sideMuted: '#476351',
      sideBorder: '#cadccb',
      inputBg: '#f7faf8',
    },
    dark: {
      bg: '#0b1711',
      card: '#112219',
      surface: '#182f23',
      text: '#e7f4ec',
      muted: '#92b39f',
      border: '#233f30',
      brand: '#22c55e',
      side: '#07110c',
      sideText: '#e4f2e9',
      sideMuted: '#86a994',
      sideBorder: '#193124',
      inputBg: '#0d1b14',
    },
  },
  Sunset: {
    label: 'Sunset',
    light: {
      bg: '#fdf4f4',
      card: '#ffffff',
      surface: '#f8e7e8',
      text: '#2e1620',
      muted: '#78505f',
      border: '#efd5d9',
      brand: '#be185d',
      side: '#f7e7ea',
      sideText: '#331222',
      sideMuted: '#7a4f61',
      sideBorder: '#e8cbd1',
      inputBg: '#fef9f9',
    },
    dark: {
      bg: '#180d14',
      card: '#24141e',
      surface: '#301b28',
      text: '#fcebf2',
      muted: '#c59aae',
      border: '#442639',
      brand: '#ec4899',
      side: '#12080e',
      sideText: '#f9e6ee',
      sideMuted: '#ba8ea3',
      sideBorder: '#351c2c',
      inputBg: '#1c1017',
    },
  },
  Ocean: {
    label: 'Ocean',
    premium: true,
    light: {
      bg: '#eef6fb',
      card: '#ffffff',
      surface: '#e0eef7',
      text: '#0e2436',
      muted: '#486881',
      border: '#c7dced',
      brand: '#0369a1',
      side: '#e2eff8',
      sideText: '#0b2235',
      sideMuted: '#42647e',
      sideBorder: '#c0d8ea',
      inputBg: '#f6fafd',
    },
    dark: {
      bg: '#081521',
      card: '#0e2030',
      surface: '#152c42',
      text: '#e6f3fc',
      muted: '#8fb2cc',
      border: '#1f3b54',
      brand: '#38bdf8',
      side: '#050e17',
      sideText: '#e3f1fb',
      sideMuted: '#86a9c3',
      sideBorder: '#162d42',
      inputBg: '#0a1826',
    },
  },
  Royal: {
    label: 'Royal',
    premium: true,
    light: {
      bg: '#f5f2fd',
      card: '#ffffff',
      surface: '#ece6fa',
      text: '#1f1538',
      muted: '#615286',
      border: '#dbd1f6',
      brand: '#6d28d9',
      side: '#ede8fa',
      sideText: '#1e113c',
      sideMuted: '#5d4d82',
      sideBorder: '#d3c8f2',
      inputBg: '#faf8fe',
    },
    dark: {
      bg: '#130d24',
      card: '#1d1435',
      surface: '#281d47',
      text: '#f1ebff',
      muted: '#b2a2d6',
      border: '#37285e',
      brand: '#8b5cf6',
      side: '#0d081a',
      sideText: '#eee7ff',
      sideMuted: '#a696cb',
      sideBorder: '#2a1d4a',
      inputBg: '#160f2a',
    },
  },
  Graphite: {
    label: 'Graphite',
    premium: true,
    light: {
      bg: '#f3f4f6',
      card: '#ffffff',
      surface: '#e8eaee',
      text: '#14171d',
      muted: '#525866',
      border: '#d6dae2',
      brand: '#059669',
      side: '#eaecf0',
      sideText: '#14171d',
      sideMuted: '#4e5563',
      sideBorder: '#d2d6df',
      inputBg: '#f9fafb',
    },
    dark: {
      bg: '#101216',
      card: '#181b21',
      surface: '#22262f',
      text: '#f2f4f7',
      muted: '#9ca3af',
      border: '#2d323e',
      brand: '#10b981',
      side: '#0a0b0e',
      sideText: '#eef0f4',
      sideMuted: '#9199a7',
      sideBorder: '#1f232c',
      inputBg: '#13161b',
    },
  },
  Rose: {
    label: 'Rose',
    premium: true,
    light: {
      bg: '#fff4f6',
      card: '#ffffff',
      surface: '#fbe6eb',
      text: '#2c121b',
      muted: '#7a4d5c',
      border: '#f3ccd6',
      brand: '#e11d48',
      side: '#fae8ed',
      sideText: '#30101b',
      sideMuted: '#7a4c5c',
      sideBorder: '#edc4d0',
      inputBg: '#fff9fa',
    },
    dark: {
      bg: '#190b10',
      card: '#25121a',
      surface: '#321924',
      text: '#ffeef2',
      muted: '#cb9aa8',
      border: '#472333',
      brand: '#fb7185',
      side: '#12070b',
      sideText: '#fde9ee',
      sideMuted: '#bf8e9d',
      sideBorder: '#371b27',
      inputBg: '#1d0d13',
    },
  },
  Amber: {
    label: 'Amber',
    premium: true,
    light: {
      bg: '#fcf8ef',
      card: '#ffffff',
      surface: '#f4ecd8',
      text: '#2c1f0a',
      muted: '#725c3a',
      border: '#eadbbd',
      brand: '#b45309',
      side: '#f5eddc',
      sideText: '#2c1d08',
      sideMuted: '#6f5937',
      sideBorder: '#e3d2b0',
      inputBg: '#fefcf7',
    },
    dark: {
      bg: '#181209',
      card: '#231b0e',
      surface: '#302514',
      text: '#fdf3e2',
      muted: '#c4ae86',
      border: '#45351e',
      brand: '#f59e0b',
      side: '#110c06',
      sideText: '#fbeed8',
      sideMuted: '#b8a179',
      sideBorder: '#342815',
      inputBg: '#1c150a',
    },
  },
  Nord: {
    label: 'Nord',
    premium: true,
    light: {
      bg: '#eef2f6',
      card: '#f9fbfd',
      surface: '#e2e8f0',
      text: '#242933',
      muted: '#536073',
      border: '#d1d9e4',
      brand: '#4c709e',
      side: '#e4eaf2',
      sideText: '#242933',
      sideMuted: '#4e5b6e',
      sideBorder: '#cbd4e1',
      inputBg: '#ffffff',
    },
    dark: {
      bg: '#1c222d',
      card: '#252c3a',
      surface: '#2e3748',
      text: '#e6eaf1',
      muted: '#a4b1c5',
      border: '#3a4457',
      brand: '#81a1c1',
      side: '#151a23',
      sideText: '#e4e8f0',
      sideMuted: '#99a7bd',
      sideBorder: '#293140',
      inputBg: '#1f2531',
    },
  },
};

export const SUPPORTED_LANGUAGES: Record<string, [string, string]> = {
  'en-US': ['English', 'Hello, how can I help you?'],
  'hi-IN': ['हिन्दी', 'नमस्ते, मैं आपकी क्या मदद कर सकती हूँ?'],
  'es-ES': ['Español', 'Hola, ¿en qué puedo ayudarte?'],
  'fr-FR': ['Français', 'Bonjour, comment puis-je vous aider ?'],
  'de-DE': ['Deutsch', 'Hallo, wie kann ich helfen?'],
  'pt-BR': ['Português', 'Olá, como posso ajudar?'],
  'ar-SA': ['العربية', 'مرحبًا، كيف يمكنني المساعدة؟'],
  'zh-CN': ['中文', '您好，有什么可以帮您？'],
  'zh-TW': ['繁體中文', '您好，有什麼可以幫您？'],
  'ja-JP': ['日本語', 'こんにちは。ご用件をお聞かせください。'],
  'ko-KR': ['한국어', '안녕하세요, 무엇을 도와드릴까요?'],
  'bn-IN': ['বাংলা', 'নমস্কার, আমি কীভাবে সাহায্য করতে পারি?'],
  'ur-PK': ['اردو', 'السلام علیکم، میں کیسے مدد کر سکتا ہوں؟'],
  'ta-IN': ['தமிழ்', 'வணக்கம், நான் எப்படி உதவலாம்?'],
  'te-IN': ['తెలుగు', 'నమస్కారం, నేను ఎలా సహాయపడగలను?'],
  'mr-IN': ['मराठी', 'नमस्कार, मी कशी मदत करू?'],
  'gu-IN': ['ગુજરાતી', 'નમસ્તે, હું કેવી રીતે મદદ કરી શકું?'],
  'kn-IN': ['ಕನ್ನಡ', 'ನಮಸ್ಕಾರ, ನಾನು ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?'],
  'ml-IN': ['മലയാളം', 'നമസ്കാരം, ഞാൻ എങ്ങനെ സഹായിക്കണം?'],
  'pa-IN': ['ਪੰਜਾਬੀ', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ?'],
  'it-IT': ['Italiano', 'Ciao, come posso aiutarti?'],
  'nl-NL': ['Nederlands', 'Hallo, hoe kan ik helpen?'],
  'pl-PL': ['Polski', 'Dzień dobry, w czym mogę pomóc?'],
  'tr-TR': ['Türkçe', 'Merhaba, nasıl yardımcı olabilirim?'],
  'vi-VN': ['Tiếng Việt', 'Xin chào, tôi có thể giúp gì cho bạn?'],
  'th-TH': ['ไทย', 'สวัสดี ให้ช่วยอะไรได้บ้าง'],
  'id-ID': ['Bahasa Indonesia', 'Halo, ada yang bisa saya bantu?'],
  'ms-MY': ['Bahasa Melayu', 'Helo, boleh saya bantu?'],
  'fil-PH': ['Filipino', 'Kumusta, paano ako makakatulong?'],
  'ru-RU': ['Русский', 'Здравствуйте, чем могу помочь?'],
  'uk-UA': ['Українська', 'Вітаю, чим можу допомогти?'],
  'fa-IR': ['فارسی', 'سلام، چطور می‌توانم کمک کنم؟'],
  'he-IL': ['עברית', 'שלום, איך אפשר לעזור?'],
  'el-GR': ['Ελληνικά', 'Γεια σας, πώς μπορώ να βοηθήσω;'],
  'ro-RO': ['Română', 'Bună ziua, cu ce vă pot ajuta?'],
  'cs-CZ': ['Čeština', 'Dobrý den, jak vám mohu pomoci?'],
  'hu-HU': ['Magyar', 'Üdvözlöm, miben segíthetek?'],
  'sv-SE': ['Svenska', 'Hej, hur kan jag hjälpa till?'],
  'da-DK': ['Dansk', 'Hej, hvordan kan jeg hjælpe?'],
  'nb-NO': ['Norsk', 'Hei, hvordan kan jeg hjelpe?'],
  'fi-FI': ['Suomi', 'Hei, miten voin auttaa?'],
  'sw-KE': ['Kiswahili', 'Habari, nikusaidieje?'],
};

export const DEFAULT_POLICIES: Array<{ title: string; category: string; content: string }> = [
  {
    title: 'Leave Policy',
    category: 'Time Off',
    content: 'Employees receive 20 days of paid leave per year. Sick leave must be reported before the workday starts. Request planned leave two weeks in advance. Unpaid leave needs manager approval.',
  },
  {
    title: 'Remote/Hybrid Work',
    category: 'Work Arrangements',
    content: 'Hybrid staff work in the office two days per week. Remote workers must be reachable during core hours from 10am to 4pm. Use the company VPN for company data.',
  },
  {
    title: 'Code of Conduct',
    category: 'Culture',
    content: 'Treat everyone with respect. Harassment and discrimination are not tolerated. Report concerns to HR in confidence.',
  },
  {
    title: 'Expense Reimbursement',
    category: 'Finance',
    content: 'Submit expenses with receipts within 30 days. Manager approval is required before large purchases. Reimbursements are paid with the next payroll.',
  },
  {
    title: 'Payroll Schedule',
    category: 'Compensation',
    content: 'Salaries are paid monthly on the last working day. Payslips are emailed on pay day. Report payroll errors to HR within one week.',
  },
];

export const DEFAULT_TEMPLATES: Array<{ name: string; tasks: string[] }> = [
  {
    name: 'Standard',
    tasks: [
      'IT setup (laptop, email, accounts)',
      'Sign NDA and documents',
      'Policy sign-off',
      'Agree 30-day goals',
    ],
  },
  {
    name: 'Remote',
    tasks: [
      'Ship equipment',
      'VPN access',
      'Sign NDA',
      'Remote policy sign-off',
      '30-day goals',
    ],
  },
];

export function dayOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 864e5).toLocaleDateString('en-CA');
}

export function safeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function inviteKeyFor(workspaceId: string, email: string): string {
  const cleaned = email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `${workspaceId}__${cleaned}`.slice(0, 128);
}

export function formatMoney(currency: string, amount: number): string {
  const formatted = Math.round(amount || 0).toLocaleString();
  const c = (currency || '$').trim();
  const needsSpace = /^[A-Za-z]{2,}$/.test(c);
  return needsSpace ? `${c} ${formatted}` : `${c}${formatted}`;
}

export function formatLogTime(ts: ActivityLog['createdAt']): string {
  if (!ts) return 'Just now';
  try {
    if (typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleDateString('en-CA');
    }
    if (typeof ts.seconds === 'number') {
      return new Date(ts.seconds * 1000).toLocaleDateString('en-CA');
    }
  } catch {
    return '';
  }
  return '';
}

export function downloadFile(filename: string, text: string, mimeType: string): void {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(name: string, rows: Array<Array<string | number | undefined | null>>): void {
  const sanitizeCell = (v: string | number | undefined | null) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const body = rows.map((row) => row.map(sanitizeCell).join(',')).join('\n');
  downloadFile(`${name}.csv`, body, 'text/csv;charset=utf-8');
}
