import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, formatErrorMessage, handleFirestoreError, OperationType, reportFirestoreError } from '../firebase';
import {
  DEFAULT_POLICIES,
  DEFAULT_TEMPLATES,
  OFFBOARDING_DEFAULTS,
  PLAN_CONFIGS,
  dayOffset,
  inviteKeyFor,
  safeId,
  type ActivityLog,
  type ArchivedLeaveSnapshot,
  type BillingCycle,
  type Candidate,
  type ChecklistTask,
  type ChecklistTemplate,
  type DeletedEmployeeRecord,
  type Department,
  type Employee,
  type FontName,
  type InterviewAnswer,
  type InterviewFocus,
  type InterviewQuestion,
  type InterviewRecord,
  type InterviewScorecard,
  type InterviewSessionDoc,
  type InterviewSettings,
  type Job,
  type JobLevel,
  type LeaveRequest,
  type LeaveStatus,
  type MemberRole,
  type PaymentMethod,
  type PlanTier,
  type PlatformBillingConfig,
  type Policy,
  type ThemePresetName,
  type UpgradeRequest,
  type UserPrivate,
  type UserPublic,
  type Workspace,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceMembershipIndex,
} from '../types';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

// --- User Profile ---
export async function ensureUserProfile(user: User): Promise<{ pub: UserPublic; priv: UserPrivate }> {
  const pubPath = `users/${user.uid}`;
  const privPath = `users/${user.uid}/private/profile`;
  const pubRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users', user.uid, 'private', 'profile');

  try {
    const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
    let pub: UserPublic;
    let priv: UserPrivate;

    if (!pubSnap.exists()) {
      pub = {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || user.phoneNumber || 'HR User').slice(0, 100),
        photoURL: (user.photoURL || '').slice(0, 500),
      };
      await setDoc(pubRef, {
        ...pub,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      pub = pubSnap.data() as UserPublic;
    }

    if (!privSnap.exists()) {
      priv = {
        uid: user.uid,
        email: (user.email || '').toLowerCase(),
        phone: (user.phoneNumber || '').slice(0, 32),
        theme: 'Default',
        font: 'Plus Jakarta Sans',
      };
      await setDoc(privRef, {
        ...priv,
        updatedAt: serverTimestamp(),
      });
    } else {
      priv = privSnap.data() as UserPrivate;
    }

    return { pub, priv };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${pubPath} / ${privPath}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    phone?: string;
    theme?: ThemePresetName;
    font?: FontName;
    defaultWorkspaceId?: string;
    avatarMode?: 'default' | 'personal';
    avatarSource?: 'profile' | 'custom';
    customAvatarData?: string;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const pubUpdates: Record<string, unknown> = {};
    if (updates.displayName !== undefined) pubUpdates.displayName = updates.displayName.trim().slice(0, 100);
    if (updates.defaultWorkspaceId !== undefined) pubUpdates.defaultWorkspaceId = updates.defaultWorkspaceId.slice(0, 128);
    if (Object.keys(pubUpdates).length > 0) {
      batch.update(doc(db, 'users', uid), { ...pubUpdates, updatedAt: serverTimestamp() });
    }

    const privUpdates: Record<string, unknown> = {};
    if (updates.phone !== undefined) privUpdates.phone = updates.phone.trim().slice(0, 32);
    if (updates.theme !== undefined) privUpdates.theme = updates.theme;
    if (updates.font !== undefined) privUpdates.font = updates.font;
    if (updates.avatarMode !== undefined) privUpdates.avatarMode = updates.avatarMode;
    if (updates.avatarSource !== undefined) privUpdates.avatarSource = updates.avatarSource;
    if (updates.customAvatarData !== undefined) {
      const val = updates.customAvatarData.trim();
      if (val && !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val)) {
        throw new Error('Only JPEG, PNG, or WebP avatar images are supported.');
      }
      if (val.length > 60000) {
        throw new Error('Avatar image is too large after compression. Try a simpler image.');
      }
      privUpdates.customAvatarData = val;
    }
    if (Object.keys(privUpdates).length > 0) {
      batch.update(doc(db, 'users', uid, 'private', 'profile'), { ...privUpdates, updatedAt: serverTimestamp() });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- Workspace & Memberships ---
export async function listMyMemberships(uid: string): Promise<WorkspaceMembershipIndex[]> {
  const path = `users/${uid}/memberships`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(25)));
    return snap.docs.map((d) => d.data() as WorkspaceMembershipIndex);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listIncomingInvites(email: string): Promise<WorkspaceInvite[]> {
  if (!email) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'invites'), where('email', '==', email.toLowerCase()), limit(20))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkspaceInvite, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invites');
  }
}

export async function createWorkspace(params: {
  user: User;
  displayName: string;
  companyName: string;
  currency: string;
  contactEmail: string;
  signerName: string;
  brandColor?: string;
  withDemoData?: boolean;
}): Promise<string> {
  const workspaceId = safeId('ws');
  const now = serverTimestamp();
  const cleanName = params.companyName.trim().slice(0, 120) || 'My Company';
  const cleanCurrency = params.currency.trim().slice(0, 8) || '$';
  const cleanColor = /^#[0-9a-fA-F]{6}$/.test(params.brandColor || '') ? params.brandColor! : '#0f766e';
  const cleanEmail = params.contactEmail.trim().slice(0, 200);
  const cleanSigner = params.signerName.trim().slice(0, 100) || params.displayName;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), {
      id: workspaceId,
      ownerId: params.user.uid,
      name: cleanName,
      brandColor: cleanColor,
      currency: cleanCurrency,
      contactEmail: cleanEmail,
      signerName: cleanSigner,
      botName: 'Asha, your HR assistant',
      botPersona: 'Be warm, clear, and concise.',
      defaultLanguage: 'en-US',
      voiceGender: 'female',
      darkMode: false,
      showSalesKit: false,
      plan: 'starter',
      seatsLimit: 10,
      seeded: false,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'workspaces', workspaceId, 'members', params.user.uid), {
      uid: params.user.uid,
      workspaceId,
      displayName: params.displayName.trim().slice(0, 100) || 'Owner',
      role: 'owner',
      joinedAt: now,
    });

    batch.set(doc(db, 'users', params.user.uid, 'memberships', workspaceId), {
      workspaceId,
      workspaceName: cleanName,
      role: 'owner',
      joinedAt: now,
    });

    batch.update(doc(db, 'users', params.user.uid), {
      defaultWorkspaceId: workspaceId,
      updatedAt: now,
    });

    await batch.commit();

    // Seed default policies and templates (plus optional sample records)
    await seedBaselineDefaults(workspaceId, params.user.uid, params.displayName);
    if (params.withDemoData) {
      await seedDemoData(workspaceId, params.user.uid, params.displayName);
    }

    return workspaceId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

async function seedBaselineDefaults(workspaceId: string, uid: string, actorName: string): Promise<void> {
  const now = serverTimestamp();
  const batch = writeBatch(db);
  for (const p of DEFAULT_POLICIES) {
    const id = safeId('pol');
    batch.set(doc(db, 'workspaces', workspaceId, 'policies', id), {
      title: p.title,
      category: p.category,
      content: p.content,
      updatedBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  for (const t of DEFAULT_TEMPLATES) {
    const id = safeId('tpl');
    batch.set(doc(db, 'workspaces', workspaceId, 'templates', id), {
      name: t.name,
      tasks: t.tasks,
      updatedBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  batch.set(doc(db, 'workspaces', workspaceId, 'activityLogs', safeId('log')), {
    action: 'Workspace created with default policies and onboarding templates',
    entityType: 'workspace',
    actorId: uid,
    actorName: actorName.slice(0, 100),
    createdAt: now,
  });
  await batch.commit();
}

export async function seedDemoData(workspaceId: string, uid: string, actorName: string): Promise<void> {
  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (wsSnap.exists() && (wsSnap.data() as Workspace).seeded) {
      throw new Error('Sample HR data has already been loaded for this workspace.');
    }
    const now = serverTimestamp();
    const batch = writeBatch(db);

    const jobDefs = [
      { id: 'job_fe', title: 'Frontend Developer', dept: 'Engineering', level: 'Mid', skills: 'javascript, react, typescript, css, git' },
      { id: 'job_sales', title: 'Sales Executive', dept: 'Sales', level: 'Junior', skills: 'crm, negotiation, prospecting, cold outreach' },
      { id: 'job_mkt', title: 'Marketing Lead', dept: 'Marketing', level: 'Senior', skills: 'seo, content strategy, analytics, demand gen' },
    ];
    for (const j of jobDefs) {
      batch.set(doc(db, 'workspaces', workspaceId, 'jobs', j.id), {
        title: j.title,
        dept: j.dept,
        level: j.level,
        skills: j.skills,
        status: 'Open',
        jd: '',
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    const candDefs = [
      { id: 'cand_1', name: 'Asha Rao', email: 'asha@example.com', jobId: 'job_fe', stage: 'Interview', interviewDate: dayOffset(3), rating: '4' },
      { id: 'cand_2', name: 'Liam Chen', email: 'liam@example.com', jobId: 'job_fe', stage: 'Applied', interviewDate: '', rating: '' },
      { id: 'cand_3', name: 'Maria Gomez', email: 'maria@example.com', jobId: 'job_sales', stage: 'Screening', interviewDate: '', rating: '3' },
      { id: 'cand_4', name: 'Omar Ali', email: 'omar@example.com', jobId: 'job_mkt', stage: 'Offer', interviewDate: '', rating: '5' },
      { id: 'cand_5', name: 'Nina Patel', email: 'nina@example.com', jobId: 'job_sales', stage: 'Applied', interviewDate: '', rating: '' },
      { id: 'cand_6', name: 'Tom Becker', email: 'tom@example.com', jobId: 'job_fe', stage: 'Rejected', interviewDate: '', rating: '2' },
    ];
    for (const c of candDefs) {
      const { id, ...candData } = c;
      batch.set(doc(db, 'workspaces', workspaceId, 'candidates', id), {
        ...candData,
        notes: '',
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    const standardTasks = DEFAULT_TEMPLATES[0].tasks;
    const empDefs = [
      { id: 'emp_1', name: 'Priya Sen', role: 'Engineering Manager', dept: 'Engineering', salary: 95000, bal: 18, rev: 15, status: 'Active', tasks: [] as ChecklistTask[] },
      { id: 'emp_2', name: 'Daniel Kim', role: 'Developer', dept: 'Engineering', salary: 78000, bal: 17, rev: 40, status: 'Active', tasks: [] as ChecklistTask[] },
      { id: 'emp_3', name: 'Sara Lopez', role: 'Account Executive', dept: 'Sales', salary: 62000, bal: 16, rev: 55, status: 'Active', tasks: [] as ChecklistTask[] },
      { id: 'emp_4', name: 'James Okoro', role: 'Designer', dept: 'Marketing', salary: 66000, bal: 15, rev: 85, status: 'Active', tasks: [] as ChecklistTask[] },
      { id: 'emp_5', name: 'Mei Tan', role: 'HR Generalist', dept: 'HR', salary: 58000, bal: 14, rev: 110, status: 'Onboarding', tasks: standardTasks.map((t, idx) => ({ t, d: idx < 1 })) },
      { id: 'emp_6', name: 'Ravi Das', role: 'Accountant', dept: 'Finance', salary: 61000, bal: 13, rev: 135, status: 'Onboarding', tasks: standardTasks.map((t, idx) => ({ t, d: idx < 2 })) },
    ];
    for (const [idx, e] of empDefs.entries()) {
      batch.set(doc(db, 'workspaces', workspaceId, 'employees', e.id), {
        name: e.name,
        role: e.role,
        dept: e.dept,
        email: `${e.name.split(' ')[0].toLowerCase()}@example.com`,
        salary: e.salary,
        startDate: dayOffset(-400 + idx * 75),
        status: e.status,
        leaveBalance: e.bal,
        nextReviewDate: dayOffset(e.rev),
        onboardingTasks: e.tasks,
        offboardingTasks: [],
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();

    // Commit leave records in a follow-up batch so employee references already exist
    const leaveBatch = writeBatch(db);
    leaveBatch.set(doc(db, 'workspaces', workspaceId, 'leaves', 'leave_1'), {
      employeeId: 'emp_2',
      employeeName: 'Daniel Kim',
      type: 'PTO',
      fromDate: dayOffset(7),
      toDate: dayOffset(9),
      days: 3,
      status: 'Pending',
      notes: 'Family travel',
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
    leaveBatch.set(doc(db, 'workspaces', workspaceId, 'leaves', 'leave_2'), {
      employeeId: 'emp_3',
      employeeName: 'Sara Lopez',
      type: 'Sick',
      fromDate: dayOffset(-5),
      toDate: dayOffset(-5),
      days: 1,
      status: 'Approved',
      notes: 'Medical rest',
      decidedBy: uid,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
    leaveBatch.update(doc(db, 'workspaces', workspaceId), {
      seeded: true,
      updatedAt: now,
    });
    leaveBatch.set(doc(db, 'workspaces', workspaceId, 'activityLogs', safeId('log')), {
      action: 'Sample HR dataset loaded',
      entityType: 'workspace',
      actorId: uid,
      actorName: actorName.slice(0, 100),
      createdAt: now,
    });
    await leaveBatch.commit();
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been loaded')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

export async function updateWorkspaceSettings(
  workspaceId: string,
  updates: Partial<
    Pick<
      Workspace,
      | 'name'
      | 'brandColor'
      | 'currency'
      | 'contactEmail'
      | 'signerName'
      | 'botName'
      | 'botPersona'
      | 'defaultLanguage'
      | 'voiceGender'
      | 'darkMode'
      | 'showSalesKit'
    >
  >
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      ...stripUndefined(updates as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Team Invites & Roles ---
export async function inviteMember(params: {
  workspaceId: string;
  workspaceName: string;
  email: string;
  role: 'admin' | 'member';
  invitedByUid: string;
  actorName: string;
  currentUserEmail?: string | null;
}): Promise<WorkspaceInvite> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (params.currentUserEmail && cleanEmail === params.currentUserEmail.trim().toLowerCase()) {
    throw new Error('You are already a member of this workspace. Invite a colleague\'s email address instead.');
  }
  const invId = inviteKeyFor(params.workspaceId, cleanEmail);
  const now = serverTimestamp();
  try {
    const existingInvite = await getDoc(doc(db, 'workspaces', params.workspaceId, 'pendingInvites', invId));
    if (existingInvite.exists()) {
      throw new Error('An invitation is already pending for that email address. Click "Email invite" below to resend.');
    }
    const batch = writeBatch(db);
    const payload = {
      email: cleanEmail,
      workspaceId: params.workspaceId,
      workspaceName: params.workspaceName.slice(0, 120),
      role: params.role,
      invitedBy: params.invitedByUid,
      createdAt: now,
    };
    batch.set(doc(db, 'invites', invId), payload);
    batch.set(doc(db, 'workspaces', params.workspaceId, 'pendingInvites', invId), payload);
    batch.set(doc(db, 'workspaces', params.workspaceId, 'activityLogs', safeId('log')), {
      action: `Invited ${cleanEmail} as ${params.role}`,
      entityType: 'member',
      actorId: params.invitedByUid,
      actorName: params.actorName.slice(0, 100),
      createdAt: now,
    });
    await batch.commit();
    return {
      id: invId,
      email: cleanEmail,
      workspaceId: params.workspaceId,
      workspaceName: payload.workspaceName,
      role: params.role,
      invitedBy: params.invitedByUid,
    };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already pending') || err.message.includes('already a member'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `invites/${invId}`);
  }
}

export async function revokeInvite(workspaceId: string, inviteId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'invites', inviteId));
    batch.delete(doc(db, 'workspaces', workspaceId, 'pendingInvites', inviteId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invites/${inviteId}`);
  }
}

export async function acceptInvite(invite: WorkspaceInvite, user: User, displayName: string): Promise<void> {
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', invite.workspaceId, 'members', user.uid), {
      uid: user.uid,
      workspaceId: invite.workspaceId,
      displayName: displayName.trim().slice(0, 100) || 'Member',
      role: invite.role,
      joinedAt: now,
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', invite.workspaceId), {
      workspaceId: invite.workspaceId,
      workspaceName: invite.workspaceName,
      role: invite.role,
      joinedAt: now,
    });
    batch.delete(doc(db, 'invites', invite.id));
    batch.delete(doc(db, 'workspaces', invite.workspaceId, 'pendingInvites', invite.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${invite.workspaceId}/members/${user.uid}`);
  }
}

export async function declineInvite(invite: WorkspaceInvite): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'invites', invite.id));
    batch.delete(doc(db, 'workspaces', invite.workspaceId, 'pendingInvites', invite.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invites/${invite.id}`);
  }
}

export async function updateMemberRole(workspaceId: string, member: WorkspaceMember, newRole: 'admin' | 'member'): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', workspaceId, 'members', member.uid), {
      role: newRole,
    });
    batch.update(doc(db, 'users', member.uid, 'memberships', workspaceId), {
      role: newRole,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}/members/${member.uid}`);
  }
}

export async function removeMember(workspaceId: string, memberUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', workspaceId, 'members', memberUid));
    batch.delete(doc(db, 'users', memberUid, 'memberships', workspaceId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/members/${memberUid}`);
  }
}

// --- Activity Log Helper ---
export async function logActivity(workspaceId: string, uid: string, actorName: string, action: string, entityType: string): Promise<void> {
  const path = `workspaces/${workspaceId}/activityLogs`;
  try {
    await setDoc(doc(db, path, safeId('log')), {
      action: action.slice(0, 300),
      entityType: entityType.slice(0, 40),
      actorId: uid,
      actorName: actorName.slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log failure shouldn't crash primary UX
  }
}

// --- Jobs ---
export async function saveJob(
  workspaceId: string,
  uid: string,
  actorName: string,
  data: Omit<Job, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('job');
  const path = `workspaces/${workspaceId}/jobs/${id}`;
  try {
    const payload = stripUndefined({
      title: data.title.trim().slice(0, 120),
      dept: data.dept,
      level: data.level,
      skills: (data.skills || '').slice(0, 500),
      status: data.status,
      jd: (data.jd || '').slice(0, 10000),
    });
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'jobs', id), { ...payload, updatedAt: serverTimestamp() });
      void logActivity(workspaceId, uid, actorName, `Updated job: ${data.title}`, 'job');
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'jobs', id), {
        ...payload,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(workspaceId, uid, actorName, `Added job: ${data.title}`, 'job');
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteJob(workspaceId: string, jobId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/jobs/${jobId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'jobs', jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Candidates ---
export async function saveCandidate(
  workspaceId: string,
  uid: string,
  actorName: string,
  data: Omit<Candidate, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('cand');
  const path = `workspaces/${workspaceId}/candidates/${id}`;
  try {
    const payload = stripUndefined({
      name: data.name.trim().slice(0, 120),
      email: (data.email || '').trim().slice(0, 200),
      jobId: (data.jobId || '').slice(0, 128),
      stage: data.stage,
      interviewDate: (data.interviewDate || '').slice(0, 20),
      rating: (data.rating || '').slice(0, 4),
      notes: (data.notes || '').slice(0, 5000),
      matchScore: typeof data.matchScore === 'number' && Number.isFinite(data.matchScore)
        ? Math.round(Math.min(100, Math.max(0, data.matchScore)))
        : undefined,
    });
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'candidates', id), { ...payload, updatedAt: serverTimestamp() });
      void logActivity(workspaceId, uid, actorName, `Updated candidate: ${data.name}`, 'candidate');
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'candidates', id), {
        ...payload,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(workspaceId, uid, actorName, `Added candidate: ${data.name}`, 'candidate');
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function moveCandidateStage(workspaceId: string, uid: string, actorName: string, candidateId: string, name: string, stage: Candidate['stage']): Promise<void> {
  const path = `workspaces/${workspaceId}/candidates/${candidateId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'candidates', candidateId), {
      stage,
      updatedAt: serverTimestamp(),
    });
    void logActivity(workspaceId, uid, actorName, `Moved ${name} to ${stage}`, 'candidate');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCandidate(workspaceId: string, candidateId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/candidates/${candidateId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'candidates', candidateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Employees ---
export async function saveEmployee(
  workspaceId: string,
  uid: string,
  actorName: string,
  data: Omit<Employee, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('emp');
  const path = `workspaces/${workspaceId}/employees/${id}`;
  try {
    const payload = stripUndefined({
      name: data.name.trim().slice(0, 120),
      role: data.role.trim().slice(0, 120),
      dept: data.dept,
      email: (data.email || '').trim().slice(0, 200),
      salary: Math.max(0, Math.min(100000000, Number(data.salary) || 0)),
      startDate: (data.startDate || '').slice(0, 20),
      status: data.status,
      leaveBalance: Math.max(0, Math.min(365, Number(data.leaveBalance) || 0)),
      nextReviewDate: (data.nextReviewDate || '').slice(0, 20),
      onboardingTasks: (data.onboardingTasks || []).slice(0, 20).map((t) => ({ t: t.t.slice(0, 200), d: Boolean(t.d) })),
      offboardingTasks: (data.offboardingTasks || []).slice(0, 20).map((t) => ({ t: t.t.slice(0, 200), d: Boolean(t.d) })),
    });
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'employees', id), { ...payload, updatedAt: serverTimestamp() });
      void logActivity(workspaceId, uid, actorName, `Updated employee: ${data.name}`, 'employee');
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'employees', id), {
        ...payload,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(workspaceId, uid, actorName, `Added employee: ${data.name}`, 'employee');
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateEmployeeChecklist(
  workspaceId: string,
  employeeId: string,
  kind: 'onboardingTasks' | 'offboardingTasks',
  tasks: ChecklistTask[],
  nextStatus?: Employee['status']
): Promise<void> {
  const path = `workspaces/${workspaceId}/employees/${employeeId}`;
  try {
    const clean = tasks.slice(0, 20).map((t) => ({ t: t.t.slice(0, 200), d: Boolean(t.d) }));
    const updates: Record<string, unknown> = { [kind]: clean, updatedAt: serverTimestamp() };
    if (nextStatus) updates.status = nextStatus;
    await updateDoc(doc(db, 'workspaces', workspaceId, 'employees', employeeId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function startOffboardingEmployee(workspaceId: string, uid: string, actorName: string, employee: Employee): Promise<void> {
  const tasks = employee.offboardingTasks?.length
    ? employee.offboardingTasks
    : OFFBOARDING_DEFAULTS.map((t) => ({ t, d: false }));
  await updateEmployeeChecklist(workspaceId, employee.id, 'offboardingTasks', tasks, 'Offboarding');
  void logActivity(workspaceId, uid, actorName, `Offboarding started: ${employee.name}`, 'employee');
}

export async function deleteEmployee(
  workspaceId: string,
  uid: string,
  actorName: string,
  employee: Employee
): Promise<{ archivedLeaveCount: number }> {
  const trashPath = `workspaces/${workspaceId}/employeeTrash/${employee.id}`;
  try {
    const leaveSnap = await getDocs(
      query(collection(db, 'workspaces', workspaceId, 'leaves'), where('employeeId', '==', employee.id), limit(250))
    );
    const archivedLeaves: ArchivedLeaveSnapshot[] = leaveSnap.docs.map((d) => {
      const l = d.data() as Omit<LeaveRequest, 'id'>;
      return stripUndefined({
        id: d.id,
        type: l.type,
        fromDate: l.fromDate,
        toDate: l.toDate,
        days: l.days,
        status: l.status,
        notes: l.notes || '',
        decidedBy: l.decidedBy || undefined,
        createdBy: l.createdBy || uid,
      }) as ArchivedLeaveSnapshot;
    });

    const batch = writeBatch(db);
    const trashRef = doc(db, 'workspaces', workspaceId, 'employeeTrash', employee.id);
    const empRef = doc(db, 'workspaces', workspaceId, 'employees', employee.id);

    batch.set(
      trashRef,
      stripUndefined({
        originalId: employee.id,
        name: employee.name.slice(0, 120),
        role: employee.role.slice(0, 120),
        dept: employee.dept,
        email: (employee.email || '').slice(0, 200),
        salary: Math.max(0, Math.min(100000000, Number(employee.salary) || 0)),
        startDate: (employee.startDate || '').slice(0, 20),
        status: employee.status,
        leaveBalance: Math.max(0, Math.min(365, Number(employee.leaveBalance) || 0)),
        nextReviewDate: (employee.nextReviewDate || '').slice(0, 20),
        onboardingTasks: (employee.onboardingTasks || []).slice(0, 40),
        offboardingTasks: (employee.offboardingTasks || []).slice(0, 40),
        createdBy: employee.createdBy || uid,
        archivedLeaves,
        deletedBy: uid,
        deletedByName: (actorName || 'Admin').slice(0, 100),
        deletedAt: serverTimestamp(),
      })
    );

    batch.delete(empRef);
    for (const leaveDoc of leaveSnap.docs) {
      batch.delete(leaveDoc.ref);
    }

    await batch.commit();
    void logActivity(
      workspaceId,
      uid,
      actorName,
      `Moved ${employee.name} to recycle bin (${archivedLeaves.length} leave record${archivedLeaves.length === 1 ? '' : 's'} archived)`,
      'employee'
    );
    return { archivedLeaveCount: archivedLeaves.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, trashPath);
  }
}

export async function restoreDeletedEmployee(
  workspaceId: string,
  uid: string,
  actorName: string,
  record: DeletedEmployeeRecord
): Promise<{ restoredLeaveCount: number }> {
  const empPath = `workspaces/${workspaceId}/employees/${record.originalId}`;
  try {
    const batch = writeBatch(db);
    const empRef = doc(db, 'workspaces', workspaceId, 'employees', record.originalId);
    const trashRef = doc(db, 'workspaces', workspaceId, 'employeeTrash', record.id);

    batch.set(
      empRef,
      stripUndefined({
        name: record.name.slice(0, 120),
        role: record.role.slice(0, 120),
        dept: record.dept,
        email: (record.email || '').slice(0, 200),
        salary: Math.max(0, Math.min(100000000, Number(record.salary) || 0)),
        startDate: (record.startDate || '').slice(0, 20),
        status: record.status,
        leaveBalance: Math.max(0, Math.min(365, Number(record.leaveBalance) || 0)),
        nextReviewDate: (record.nextReviewDate || '').slice(0, 20),
        onboardingTasks: (record.onboardingTasks || []).slice(0, 40),
        offboardingTasks: (record.offboardingTasks || []).slice(0, 40),
        createdBy: record.createdBy || uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const leavesToRestore = (record.archivedLeaves || []).slice(0, 250);
    for (const leave of leavesToRestore) {
      const leaveId = leave.id || safeId('leave');
      const leaveRef = doc(db, 'workspaces', workspaceId, 'leaves', leaveId);
      batch.set(
        leaveRef,
        stripUndefined({
          employeeId: record.originalId,
          employeeName: record.name.slice(0, 120),
          type: leave.type,
          fromDate: leave.fromDate,
          toDate: leave.toDate,
          days: Math.max(0.5, Math.min(365, Number(leave.days) || 1)),
          status: leave.status || 'Pending',
          notes: (leave.notes || '').slice(0, 1000),
          decidedBy: leave.decidedBy || undefined,
          createdBy: leave.createdBy || uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    batch.delete(trashRef);
    await batch.commit();
    void logActivity(
      workspaceId,
      uid,
      actorName,
      `Restored ${record.name} from recycle bin (${leavesToRestore.length} leave record${leavesToRestore.length === 1 ? '' : 's'})`,
      'employee'
    );
    return { restoredLeaveCount: leavesToRestore.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, empPath);
  }
}

export async function permanentlyDeleteTrashedEmployee(
  workspaceId: string,
  uid: string,
  actorName: string,
  record: DeletedEmployeeRecord
): Promise<void> {
  const path = `workspaces/${workspaceId}/employeeTrash/${record.id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'employeeTrash', record.id));
    void logActivity(workspaceId, uid, actorName, `Permanently deleted ${record.name} from recycle bin`, 'employee');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function emptyEmployeeTrash(
  workspaceId: string,
  uid: string,
  actorName: string,
  records: DeletedEmployeeRecord[]
): Promise<void> {
  const path = `workspaces/${workspaceId}/employeeTrash`;
  try {
    if (!records.length) return;
    for (let i = 0; i < records.length; i += 450) {
      const chunk = records.slice(i, i + 450);
      const batch = writeBatch(db);
      for (const rec of chunk) {
        batch.delete(doc(db, 'workspaces', workspaceId, 'employeeTrash', rec.id));
      }
      await batch.commit();
    }
    void logActivity(
      workspaceId,
      uid,
      actorName,
      `Emptied recycle bin (${records.length} employee${records.length === 1 ? '' : 's'} permanently deleted)`,
      'employee'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Leaves (atomic transaction for approval!) ---
export async function createLeave(
  workspaceId: string,
  uid: string,
  actorName: string,
  params: {
    employeeId: string;
    employeeName: string;
    type: LeaveRequest['type'];
    fromDate: string;
    toDate: string;
    days: number;
    notes?: string;
  }
): Promise<void> {
  const id = safeId('leave');
  const path = `workspaces/${workspaceId}/leaves/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'leaves', id), {
      employeeId: params.employeeId,
      employeeName: params.employeeName.slice(0, 120),
      type: params.type,
      fromDate: params.fromDate,
      toDate: params.toDate,
      days: Math.max(0.5, Math.min(365, Number(params.days) || 1)),
      status: 'Pending',
      notes: (params.notes || '').slice(0, 1000),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void logActivity(workspaceId, uid, actorName, `Leave logged for ${params.employeeName} (${params.days}d)`, 'leave');
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function decideLeave(
  workspaceId: string,
  uid: string,
  actorName: string,
  leaveId: string,
  decision: Extract<LeaveStatus, 'Approved' | 'Rejected'>
): Promise<void> {
  const leaveRef = doc(db, 'workspaces', workspaceId, 'leaves', leaveId);
  try {
    let empName = '';
    await runTransaction(db, async (tx) => {
      const leaveSnap = await tx.get(leaveRef);
      if (!leaveSnap.exists()) throw new Error('Leave request not found.');
      const leave = leaveSnap.data() as Omit<LeaveRequest, 'id'>;
      empName = leave.employeeName;
      if (leave.status !== 'Pending') {
        throw new Error('This leave request has already been decided.');
      }

      if (decision === 'Approved' && leave.type !== 'Unpaid') {
        const empRef = doc(db, 'workspaces', workspaceId, 'employees', leave.employeeId);
        const empSnap = await tx.get(empRef);
        if (!empSnap.exists()) throw new Error('Employee record no longer exists.');
        const emp = empSnap.data() as Omit<Employee, 'id'>;
        const currentBalance = Number(emp.leaveBalance) || 0;
        if (currentBalance < leave.days) {
          throw new Error(`Insufficient leave balance (${currentBalance} days available, ${leave.days} requested).`);
        }
        tx.update(empRef, {
          leaveBalance: Math.max(0, currentBalance - leave.days),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(leaveRef, {
        status: decision,
        decidedBy: uid,
        updatedAt: serverTimestamp(),
      });
    });
    void logActivity(workspaceId, uid, actorName, `${decision} leave for ${empName}`, 'leave');
  } catch (err) {
    if (err instanceof Error && (err.message.includes('Insufficient') || err.message.includes('already been decided') || err.message.includes('not found') || err.message.includes('no longer exists'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}/leaves/${leaveId}`);
  }
}

export async function deleteLeave(workspaceId: string, leaveId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'leaves', leaveId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/leaves/${leaveId}`);
  }
}

// --- Policies ---
export async function savePolicy(
  workspaceId: string,
  uid: string,
  actorName: string,
  data: { title: string; content: string; category?: string },
  existingId?: string
): Promise<void> {
  const id = existingId || safeId('pol');
  const path = `workspaces/${workspaceId}/policies/${id}`;
  try {
    const payload = {
      title: data.title.trim().slice(0, 120),
      content: data.content.trim().slice(0, 10000),
      category: (data.category || 'General').trim().slice(0, 60),
      updatedBy: uid,
    };
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'policies', id), { ...payload, updatedAt: serverTimestamp() });
      void logActivity(workspaceId, uid, actorName, `Updated policy: ${data.title}`, 'policy');
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'policies', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(workspaceId, uid, actorName, `Added policy: ${data.title}`, 'policy');
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePolicy(workspaceId: string, policyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'policies', policyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/policies/${policyId}`);
  }
}

// --- Templates ---
export async function saveTemplate(
  workspaceId: string,
  uid: string,
  data: { name: string; tasks: string[] },
  existingId?: string
): Promise<void> {
  const id = existingId || safeId('tpl');
  const path = `workspaces/${workspaceId}/templates/${id}`;
  try {
    const payload = {
      name: data.name.trim().slice(0, 100),
      tasks: data.tasks.map((t) => t.trim().slice(0, 200)).filter(Boolean).slice(0, 20),
      updatedBy: uid,
    };
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'templates', id), { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'templates', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTemplate(workspaceId: string, templateId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'templates', templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/templates/${templateId}`);
  }
}

// --- Import Backup JSON (validated chunked writes) ---
export async function importBackupJson(
  workspaceId: string,
  uid: string,
  actorName: string,
  rawJson: string
): Promise<void> {
  let parsed: {
    jobs?: Array<Record<string, unknown>>;
    cands?: Array<Record<string, unknown>>;
    candidates?: Array<Record<string, unknown>>;
    emps?: Array<Record<string, unknown>>;
    employees?: Array<Record<string, unknown>>;
    policies?: Array<Record<string, unknown>>;
    pol?: Record<string, string>;
  };
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }

  const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
  const candidates = Array.isArray(parsed.candidates) ? parsed.candidates : Array.isArray(parsed.cands) ? parsed.cands : [];
  const employees = Array.isArray(parsed.employees) ? parsed.employees : Array.isArray(parsed.emps) ? parsed.emps : [];
  const policiesList = Array.isArray(parsed.policies) ? parsed.policies : [];
  const now = serverTimestamp();

  const batch = writeBatch(db);
  for (const j of jobs.slice(0, 80)) {
    const id = safeId('job');
    const dept = (['Engineering', 'Sales', 'Marketing', 'Operations', 'HR', 'Finance'].includes(String(j.dept))
      ? String(j.dept)
      : 'Operations') as Department;
    batch.set(doc(db, 'workspaces', workspaceId, 'jobs', id), {
      title: String(j.title || 'Untitled Role').slice(0, 120),
      dept,
      level: ['Junior', 'Mid', 'Senior', 'Lead'].includes(String(j.level)) ? String(j.level) : 'Mid',
      skills: String(j.skills || '').slice(0, 500),
      status: j.status === 'Closed' ? 'Closed' : 'Open',
      jd: String(j.jd || '').slice(0, 10000),
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  for (const c of candidates.slice(0, 80)) {
    const id = safeId('cand');
    batch.set(doc(db, 'workspaces', workspaceId, 'candidates', id), {
      name: String(c.name || 'Unnamed Candidate').slice(0, 120),
      email: String(c.email || '').slice(0, 200),
      jobId: String(c.jobId || c.job || '').slice(0, 128),
      stage: ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'].includes(String(c.stage))
        ? String(c.stage)
        : 'Applied',
      interviewDate: String(c.interviewDate || c.idate || '').slice(0, 20),
      rating: String(c.rating || '').slice(0, 4),
      notes: String(c.notes || '').slice(0, 5000),
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  for (const e of employees.slice(0, 80)) {
    const id = safeId('emp');
    const dept = (['Engineering', 'Sales', 'Marketing', 'Operations', 'HR', 'Finance'].includes(String(e.dept))
      ? String(e.dept)
      : 'Operations') as Department;
    batch.set(doc(db, 'workspaces', workspaceId, 'employees', id), {
      name: String(e.name || 'Employee').slice(0, 120),
      role: String(e.role || 'Staff').slice(0, 120),
      dept,
      email: String(e.email || '').slice(0, 200),
      salary: Math.max(0, Math.min(100000000, Number(e.salary) || 0)),
      startDate: String(e.startDate || e.start || '').slice(0, 20),
      status: ['Active', 'Onboarding', 'Offboarding', 'Exited'].includes(String(e.status)) ? String(e.status) : 'Active',
      leaveBalance: Math.max(0, Math.min(365, Number(e.leaveBalance ?? e.balance) || 20)),
      nextReviewDate: String(e.nextReviewDate || e.review || '').slice(0, 20),
      onboardingTasks: [],
      offboardingTasks: [],
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });
  }
  let importedPolicies = 0;
  for (const p of policiesList.slice(0, 40)) {
    const title = String(p.title || '').trim().slice(0, 120);
    const content = String(p.content || '').trim().slice(0, 10000);
    if (!title || !content) continue;
    batch.set(doc(db, 'workspaces', workspaceId, 'policies', safeId('pol')), {
      title,
      content,
      category: String(p.category || 'Imported').slice(0, 60),
      updatedBy: uid,
      createdAt: now,
      updatedAt: now,
    });
    importedPolicies += 1;
  }
  if (!importedPolicies && parsed.pol && typeof parsed.pol === 'object') {
    for (const [title, content] of Object.entries(parsed.pol).slice(0, 20)) {
      batch.set(doc(db, 'workspaces', workspaceId, 'policies', safeId('pol')), {
        title: title.slice(0, 120),
        content: String(content).slice(0, 10000),
        category: 'Imported',
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
      importedPolicies += 1;
    }
  }
  batch.set(doc(db, 'workspaces', workspaceId, 'activityLogs', safeId('log')), {
    action: `Imported backup (${jobs.length} jobs, ${candidates.length} candidates, ${employees.length} employees, ${importedPolicies} policies)`,
    entityType: 'workspace',
    actorId: uid,
    actorName: actorName.slice(0, 100),
    createdAt: now,
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

// --- Platform Billing Config (owner configures receiving UPI/bank details) ---
export function subscribeBillingConfig(
  onChange: (cfg: PlatformBillingConfig | null) => void,
  onError?: (err: Error) => void
): () => void {
  const ref = doc(db, 'platformConfig', 'billing');
  return onSnapshot(
    ref,
    (snap) => {
      onChange(snap.exists() ? (snap.data() as PlatformBillingConfig) : null);
    },
    (err) => {
      const wrapped = reportFirestoreError(err, OperationType.GET, 'platformConfig/billing');
      onError?.(wrapped);
    }
  );
}

export async function saveBillingConfig(config: Omit<PlatformBillingConfig, 'updatedAt'>): Promise<void> {
  const cleanUpi = config.upiId.trim();
  if (cleanUpi && !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9._-]{2,}$/.test(cleanUpi)) {
    throw new Error('Enter a valid UPI ID (for example: yourname@okhdfcbank).');
  }
  const cleanPayee = config.payeeName.trim().slice(0, 120);
  if (!cleanPayee) {
    throw new Error('Enter a payee or business name.');
  }
  try {
    await setDoc(doc(db, 'platformConfig', 'billing'), {
      upiId: cleanUpi.slice(0, 120),
      payeeName: cleanPayee,
      bankAccountName: (config.bankAccountName || '').trim().slice(0, 120),
      bankName: (config.bankName || '').trim().slice(0, 120),
      bankAccountNumber: (config.bankAccountNumber || '').trim().slice(0, 40),
      bankIfsc: (config.bankIfsc || '').trim().toUpperCase().slice(0, 30),
      supportContact: (config.supportContact || '').trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'platformConfig/billing');
  }
}

// --- Workspace Plans & Upgrade Requests ---
export async function createUpgradeRequest(params: {
  workspaceId: string;
  workspaceName: string;
  uid: string;
  actorName: string;
  email?: string;
  targetPlan: 'growth' | 'enterprise';
  billingCycle: BillingCycle;
  paymentMethod?: PaymentMethod;
  transactionRef?: string;
  amountInr?: number;
  amountUsd?: number;
  paymentCurrency?: string;
  amountLocal?: number;
  note?: string;
}): Promise<string> {
  const id = safeId('upg');
  const path = `workspaces/${params.workspaceId}/upgradeRequests/${id}`;
  try {
    const now = serverTimestamp();
    await setDoc(
      doc(db, 'workspaces', params.workspaceId, 'upgradeRequests', id),
      stripUndefined({
        workspaceId: params.workspaceId,
        workspaceName: params.workspaceName.trim().slice(0, 120) || 'Workspace',
        requestedBy: params.uid,
        requestedByName: params.actorName.trim().slice(0, 100) || 'Admin',
        requestedByEmail: (params.email || '').trim().toLowerCase().slice(0, 200),
        targetPlan: params.targetPlan,
        billingCycle: params.billingCycle,
        paymentMethod: params.paymentMethod,
        transactionRef: params.transactionRef?.trim().slice(0, 100) || undefined,
        amountInr: typeof params.amountInr === 'number' ? Math.max(0, Math.round(params.amountInr)) : undefined,
        amountUsd: typeof params.amountUsd === 'number' ? Math.max(0, Math.round(params.amountUsd)) : undefined,
        paymentCurrency: params.paymentCurrency?.trim().toUpperCase().slice(0, 8) || undefined,
        amountLocal: typeof params.amountLocal === 'number' ? Math.max(0, Math.round(params.amountLocal)) : undefined,
        note: (params.note || '').trim().slice(0, 500),
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
      })
    );
    void logActivity(
      params.workspaceId,
      params.uid,
      params.actorName,
      `Submitted ${params.paymentMethod ? params.paymentMethod.toUpperCase() + ' ' : ''}upgrade request for ${PLAN_CONFIGS[params.targetPlan].name} (${params.billingCycle})`,
      'billing'
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelUpgradeRequest(workspaceId: string, requestId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/upgradeRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'upgradeRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function resolveUpgradeRequest(
  workspaceId: string,
  req: UpgradeRequest,
  decision: 'Approved' | 'Rejected',
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'workspaces', workspaceId, 'upgradeRequests', req.id), {
      status: decision,
      updatedAt: now,
    });
    if (decision === 'Approved') {
      batch.update(doc(db, 'workspaces', workspaceId), {
        plan: req.targetPlan,
        seatsLimit: PLAN_CONFIGS[req.targetPlan].limits.seats,
        updatedAt: now,
      });
    }
    await batch.commit();
    void logActivity(
      workspaceId,
      actorUid,
      actorName,
      `${decision} upgrade request for ${PLAN_CONFIGS[req.targetPlan].name}`,
      'billing'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}/upgradeRequests/${req.id}`);
  }
}

export async function updateWorkspacePlan(
  workspaceId: string,
  plan: PlanTier,
  actorUid: string,
  actorName: string
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      plan,
      seatsLimit: PLAN_CONFIGS[plan].limits.seats,
      updatedAt: serverTimestamp(),
    });
    void logActivity(workspaceId, actorUid, actorName, `Switched workspace plan to ${PLAN_CONFIGS[plan].name}`, 'billing');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Live Subscription (bounded queries with cleanup) ---
export interface WorkspaceBundle {
  workspace: Workspace | null;
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  jobs: Job[];
  candidates: Candidate[];
  employees: Employee[];
  deletedEmployees: DeletedEmployeeRecord[];
  leaves: LeaveRequest[];
  policies: Policy[];
  templates: ChecklistTemplate[];
  activityLogs: ActivityLog[];
  upgradeRequests: UpgradeRequest[];
  interviews: InterviewRecord[];
  interviewSettings: InterviewSettings | null;
}

export const DEFAULT_INTERVIEW_SETTINGS: InterviewSettings = {
  interviewerName: 'Maya (AI Interviewer)',
  greeting:
    "Welcome! Thanks for taking a few minutes to chat with us. I'll ask you a short set of role-specific questions—take your time and speak or type naturally.",
  defaultFocus: 'balanced',
  defaultQuestionCount: 5,
  enableFollowUps: true,
};

export function subscribeWorkspace(
  workspaceId: string,
  role: MemberRole,
  onChange: (partial: Partial<WorkspaceBundle>) => void,
  onError?: (err: Error) => void,
  isPlatformAdmin = false,
  currentUid = ''
): () => void {
  const unsubs: Array<() => void> = [];
  const base = `workspaces/${workspaceId}`;
  const emitErr = (err: unknown, op: OperationType, path: string) => {
    const wrapped = reportFirestoreError(err, op, path);
    onError?.(wrapped);
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'workspaces', workspaceId),
      (snap) => {
        onChange({ workspace: snap.exists() ? (snap.data() as Workspace) : null });
      },
      (err) => emitErr(err, OperationType.GET, base)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/members`), limit(100)),
      (snap) => {
        onChange({ members: snap.docs.map((d) => d.data() as WorkspaceMember) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/members`)
    )
  );

  if (role === 'owner' || role === 'admin') {
    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/pendingInvites`), limit(50)),
        (snap) => {
          onChange({
            pendingInvites: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkspaceInvite, 'id'>) })),
          });
        },
        (err) => emitErr(err, OperationType.LIST, `${base}/pendingInvites`)
      )
    );
  } else {
    onChange({ pendingInvites: [] });
  }

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/jobs`), limit(200)),
      (snap) => {
        onChange({ jobs: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Job, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/jobs`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/candidates`), limit(250)),
      (snap) => {
        onChange({ candidates: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Candidate, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/candidates`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/employees`), limit(250)),
      (snap) => {
        onChange({ employees: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/employees`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/leaves`), limit(250)),
      (snap) => {
        onChange({ leaves: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/leaves`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/policies`), limit(50)),
      (snap) => {
        onChange({ policies: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Policy, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/policies`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/templates`), limit(30)),
      (snap) => {
        onChange({ templates: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChecklistTemplate, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/templates`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/activityLogs`), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        onChange({ activityLogs: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) })) });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/activityLogs`)
    )
  );

  if (role === 'owner' || role === 'admin') {
    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/employeeTrash`), orderBy('deletedAt', 'desc'), limit(100)),
        (snap) => {
          onChange({
            deletedEmployees: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeletedEmployeeRecord, 'id'>) })),
          });
        },
        (err) => emitErr(err, OperationType.LIST, `${base}/employeeTrash`)
      )
    );
  } else {
    onChange({ deletedEmployees: [] });
  }

  if (role === 'owner' || role === 'admin' || isPlatformAdmin) {
    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/upgradeRequests`), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          onChange({
            upgradeRequests: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UpgradeRequest, 'id'>) })),
          });
        },
        (err) => emitErr(err, OperationType.LIST, `${base}/upgradeRequests`)
      )
    );
  } else {
    onChange({ upgradeRequests: [] });
  }

  // Real-time AI Interviews settings & records
  unsubs.push(
    onSnapshot(
      doc(db, `${base}/settings/interviews`),
      (snap) => {
        onChange({ interviewSettings: snap.exists() ? (snap.data() as InterviewSettings) : null });
      },
      (err) => {
        reportFirestoreError(err, OperationType.GET, `${base}/settings/interviews`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, `${base}/interviews`), orderBy('createdAt', 'desc'), limit(80)),
      (snap) => {
        onChange({
          interviews: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InterviewRecord, 'id'>) })),
        });
      },
      (err) => emitErr(err, OperationType.LIST, `${base}/interviews`)
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

// --- AI Interviews & Public Shareable Session Links ---
export async function saveInterviewSettings(
  workspaceId: string,
  uid: string,
  settings: Omit<InterviewSettings, 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = `workspaces/${workspaceId}/settings/interviews`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'settings', 'interviews'),
      stripUndefined({
        interviewerName: (settings.interviewerName || DEFAULT_INTERVIEW_SETTINGS.interviewerName).trim().slice(0, 100),
        greeting: (settings.greeting || DEFAULT_INTERVIEW_SETTINGS.greeting).trim().slice(0, 600),
        defaultFocus: settings.defaultFocus,
        defaultQuestionCount: settings.defaultQuestionCount,
        enableFollowUps: Boolean(settings.enableFollowUps),
        voiceId: settings.voiceId ? settings.voiceId.trim().slice(0, 80) : undefined,
        voiceName: settings.voiceName ? settings.voiceName.trim().slice(0, 100) : undefined,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function sanitizeQuestions(questions: InterviewQuestion[]): InterviewQuestion[] {
  return questions.slice(0, 10).map((q, idx) => {
    const out: InterviewQuestion = {
      id: (q.id || `q${idx + 1}`).slice(0, 40),
      text: q.text.trim().slice(0, 600),
      competency: q.competency,
    };
    const hint = q.followUpHint?.trim().slice(0, 240);
    if (hint) out.followUpHint = hint;
    return out;
  });
}

function sanitizeAnswers(answers: InterviewAnswer[]): InterviewAnswer[] {
  return answers.slice(0, 15).map((a) => {
    const out: InterviewAnswer = {
      questionId: a.questionId.slice(0, 40),
      questionText: a.questionText.slice(0, 600),
      answerText: a.answerText.slice(0, 4000),
      durationSec: Math.max(0, Math.min(3600, Math.round(a.durationSec || 0))),
      answeredAt: (a.answeredAt || new Date().toISOString()).slice(0, 40),
    };
    if (a.followUpQuestion) out.followUpQuestion = a.followUpQuestion.slice(0, 600);
    if (a.followUpAnswer) out.followUpAnswer = a.followUpAnswer.slice(0, 3000);
    return out;
  });
}

function sanitizeScorecard(sc: InterviewScorecard): InterviewScorecard {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const out: InterviewScorecard = {
    overallScore: clamp(sc.overallScore),
    recommendation: sc.recommendation,
    competencies: {
      roleFit: clamp(sc.competencies.roleFit),
      communication: clamp(sc.competencies.communication),
      problemSolving: clamp(sc.competencies.problemSolving),
      cultureAlignment: clamp(sc.competencies.cultureAlignment),
    },
    summary: sc.summary.trim().slice(0, 1800),
    strengths: (sc.strengths || []).slice(0, 10).map((s) => s.trim().slice(0, 280)).filter(Boolean),
    redFlags: (sc.redFlags || []).slice(0, 10).map((s) => s.trim().slice(0, 280)).filter(Boolean),
    nextRoundQuestions: (sc.nextRoundQuestions || []).slice(0, 8).map((s) => s.trim().slice(0, 280)).filter(Boolean),
    questionReviews: (sc.questionReviews || []).slice(0, 12).map((r) => ({
      questionId: r.questionId.slice(0, 40),
      score: clamp(r.score),
      note: r.note.trim().slice(0, 320),
    })),
    evaluatedAt: (sc.evaluatedAt || new Date().toISOString()).slice(0, 40),
  };
  const quote = sc.standoutQuote?.trim().slice(0, 550);
  if (quote) out.standoutQuote = quote;
  return out;
}

export async function createInterview(params: {
  workspace: Workspace;
  actorUid: string;
  actorName: string;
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
  questions: InterviewQuestion[];
}): Promise<string> {
  const id = safeId('ivw');
  const workspaceId = params.workspace.id;
  const path = `workspaces/${workspaceId}/interviews/${id}`;
  const cleanQuestions = sanitizeQuestions(params.questions);
  const safeBrand = /^#[0-9a-fA-F]{6}$/.test(params.workspace.brandColor || '')
    ? params.workspace.brandColor
    : '#0f766e';

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'workspaces', workspaceId, 'interviews', id),
      stripUndefined({
        token: params.token,
        jobId: params.jobId ? params.jobId.slice(0, 128) : undefined,
        jobTitle: params.jobTitle.trim().slice(0, 140),
        jobLevel: params.jobLevel,
        dept: params.dept,
        candidateId: params.candidateId ? params.candidateId.slice(0, 128) : undefined,
        candidateName: params.candidateName.trim().slice(0, 120),
        candidateEmail: params.candidateEmail ? params.candidateEmail.trim().slice(0, 200) : undefined,
        interviewerName: params.interviewerName.trim().slice(0, 100),
        greeting: params.greeting.trim().slice(0, 600),
        focus: params.focus,
        language: (params.language || 'en-US').slice(0, 16),
        voiceId: params.voiceId ? params.voiceId.trim().slice(0, 80) : undefined,
        voiceName: params.voiceName ? params.voiceName.trim().slice(0, 100) : undefined,
        enableFollowUps: Boolean(params.enableFollowUps),
        isPreview: params.isPreview ? true : undefined,
        status: 'invited',
        questions: cleanQuestions,
        answers: [],
        tabSwitches: 0,
        durationSec: 0,
        createdBy: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    batch.set(
      doc(db, 'interviewSessions', params.token),
      stripUndefined({
        token: params.token,
        workspaceId,
        interviewId: id,
        companyName: params.workspace.name.trim().slice(0, 120),
        brandColor: safeBrand,
        jobTitle: params.jobTitle.trim().slice(0, 140),
        jobLevel: params.jobLevel,
        dept: params.dept,
        candidateName: params.candidateName.trim().slice(0, 120),
        interviewerName: params.interviewerName.trim().slice(0, 100),
        greeting: params.greeting.trim().slice(0, 600),
        focus: params.focus,
        language: (params.language || 'en-US').slice(0, 16),
        voiceId: params.voiceId ? params.voiceId.trim().slice(0, 80) : undefined,
        enableFollowUps: Boolean(params.enableFollowUps),
        status: 'invited',
        questions: cleanQuestions,
        answers: [],
        tabSwitches: 0,
        durationSec: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await batch.commit();
    void logActivity(
      workspaceId,
      params.actorUid,
      params.actorName,
      `Created AI interview for ${params.candidateName.trim()} (${params.jobTitle.trim()})`,
      'interview'
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function getInterviewSessionByToken(token: string): Promise<InterviewSessionDoc | null> {
  if (!/^int_[a-zA-Z0-9_-]{20,64}$/.test(token)) return null;
  const snap = await getDoc(doc(db, 'interviewSessions', token));
  if (!snap.exists()) return null;
  return snap.data() as InterviewSessionDoc;
}

export async function markInterviewSessionStarted(token: string): Promise<void> {
  await updateDoc(doc(db, 'interviewSessions', token), {
    status: 'in_progress',
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function completeInterviewSession(
  token: string,
  params: {
    answers: InterviewAnswer[];
    tabSwitches: number;
    durationSec: number;
    scorecard: InterviewScorecard;
  }
): Promise<void> {
  const cleanCard = sanitizeScorecard(params.scorecard);
  const safeTabSwitches = Number.isFinite(params.tabSwitches)
    ? Math.max(0, Math.min(1000, Math.round(params.tabSwitches)))
    : 0;
  const safeDuration = Number.isFinite(params.durationSec)
    ? Math.max(1, Math.min(28800, Math.round(params.durationSec)))
    : 1;
  await updateDoc(
    doc(db, 'interviewSessions', token),
    stripUndefined({
      status: 'completed',
      answers: sanitizeAnswers(params.answers),
      tabSwitches: safeTabSwitches,
      durationSec: safeDuration,
      overallScore: cleanCard.overallScore,
      recommendation: cleanCard.recommendation,
      scorecard: cleanCard,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
}

function isFirestoreTimestamp(val: unknown): boolean {
  return Boolean(
    val &&
      typeof val === 'object' &&
      ('toDate' in val && typeof (val as { toDate?: unknown }).toDate === 'function' ||
        'seconds' in val && typeof (val as { seconds?: unknown }).seconds === 'number')
  );
}

export async function syncInterviewFromSessionDetailed(
  workspaceId: string,
  interview: InterviewRecord
): Promise<{ updated: boolean; error?: string }> {
  let step: 'read_session' | 'update_interview' = 'read_session';
  try {
    const sess = await getInterviewSessionByToken(interview.token);
    if (!sess) return { updated: false };
    const sessAnswers = Array.isArray(sess.answers) ? sess.answers : [];
    const recAnswers = Array.isArray(interview.answers) ? interview.answers : [];
    const needsUpdate =
      sess.status !== interview.status ||
      sessAnswers.length !== recAnswers.length ||
      (sess.status === 'completed' && !interview.scorecard && Boolean(sess.scorecard));
    if (!needsUpdate) return { updated: false };
    const payload: Record<string, unknown> = {
      status: sess.status === 'invited' || sess.status === 'in_progress' || sess.status === 'completed'
        ? sess.status
        : 'in_progress',
      answers: sanitizeAnswers(sessAnswers),
      tabSwitches: Math.max(0, Math.min(1000, Math.round(Number(sess.tabSwitches) || 0))),
      durationSec: Math.max(0, Math.min(28800, Math.round(Number(sess.durationSec) || 0))),
      updatedAt: serverTimestamp(),
    };
    if (sess.scorecard) {
      const cleanCard = sanitizeScorecard(sess.scorecard);
      payload.scorecard = cleanCard;
      payload.overallScore = cleanCard.overallScore;
      payload.recommendation = cleanCard.recommendation;
    }
    if (isFirestoreTimestamp(sess.startedAt)) {
      payload.startedAt = sess.startedAt;
    }
    if (isFirestoreTimestamp(sess.completedAt)) {
      payload.completedAt = sess.completedAt;
    } else if (sess.status === 'completed') {
      payload.completedAt = serverTimestamp();
    }
    step = 'update_interview';
    await updateDoc(doc(db, 'workspaces', workspaceId, 'interviews', interview.id), payload);
    return { updated: true };
  } catch (err) {
    const rawCode =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
    const msg = formatErrorMessage(err, 'Could not sync interview submission.');
    console.warn(`Interview sync failed [${step}] (${rawCode || 'unknown'}):`, interview.id, err);
    return {
      updated: false,
      error: `${msg}${rawCode ? ` (${step}: ${rawCode})` : ` (${step})`}`,
    };
  }
}

export async function syncInterviewFromSession(
  workspaceId: string,
  interview: InterviewRecord
): Promise<boolean> {
  const res = await syncInterviewFromSessionDetailed(workspaceId, interview);
  return res.updated;
}

export async function updateInterviewRecord(
  workspaceId: string,
  interviewId: string,
  updates: Partial<{
    candidateEmail: string;
    hrNotes: string;
    scorecard: InterviewScorecard;
    answers: InterviewAnswer[];
    status: 'invited' | 'in_progress' | 'completed';
    tabSwitches: number;
    durationSec: number;
    completed: boolean;
  }>
): Promise<void> {
  const path = `workspaces/${workspaceId}/interviews/${interviewId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.candidateEmail !== undefined) payload.candidateEmail = updates.candidateEmail.trim().slice(0, 200);
    if (updates.hrNotes !== undefined) payload.hrNotes = updates.hrNotes.slice(0, 5000);
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.answers !== undefined) payload.answers = sanitizeAnswers(updates.answers);
    if (updates.tabSwitches !== undefined) {
      payload.tabSwitches = Math.max(0, Math.min(1000, Math.round(updates.tabSwitches)));
    }
    if (updates.durationSec !== undefined) {
      payload.durationSec = Math.max(0, Math.min(28800, Math.round(updates.durationSec)));
    }
    if (updates.scorecard !== undefined) {
      const cleanCard = sanitizeScorecard(updates.scorecard);
      payload.scorecard = cleanCard;
      payload.overallScore = cleanCard.overallScore;
      payload.recommendation = cleanCard.recommendation;
    }
    if (updates.completed) payload.completedAt = serverTimestamp();
    await updateDoc(doc(db, 'workspaces', workspaceId, 'interviews', interviewId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInterview(
  workspaceId: string,
  interviewId: string,
  token: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/interviews/${interviewId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', workspaceId, 'interviews', interviewId));
    if (/^int_[a-zA-Z0-9_-]{20,64}$/.test(token)) {
      batch.delete(doc(db, 'interviewSessions', token));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

