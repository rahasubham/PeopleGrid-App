import { Mail } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  CURRENCY_OPTIONS,
  downloadFile,
  type Candidate,
  type Employee,
  type Job,
  type LeaveRequest,
  type MemberRole,
  type Policy,
  type Workspace,
  type WorkspaceInvite,
  type WorkspaceMember,
} from '../../types';

interface SettingsViewProps {
  workspace: Workspace;
  myRole: MemberRole;
  myUid: string;
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  jobs: Job[];
  candidates: Candidate[];
  employees: Employee[];
  leaves: LeaveRequest[];
  policies: Policy[];
  onSaveSettings: (updates: Partial<Workspace>) => Promise<void>;
  onInviteMember: (email: string, role: 'admin' | 'member') => Promise<boolean>;
  onEmailInvite: (invite: WorkspaceInvite) => void;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (member: WorkspaceMember, role: 'admin' | 'member') => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onImportBackup: (rawJson: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export function SettingsView({
  workspace,
  myRole,
  myUid,
  members,
  pendingInvites,
  jobs,
  candidates,
  employees,
  leaves,
  policies,
  onSaveSettings,
  onInviteMember,
  onEmailInvite,
  onRevokeInvite,
  onUpdateMemberRole,
  onRemoveMember,
  onLoadDemo,
  onImportBackup,
  onToast,
}: SettingsViewProps) {
  const isAdmin = myRole === 'owner' || myRole === 'admin';
  const isOwner = myRole === 'owner';

  const [name, setName] = useState(workspace.name);
  const [brandColor, setBrandColor] = useState(workspace.brandColor);
  const [currency, setCurrency] = useState(workspace.currency);
  const [contactEmail, setContactEmail] = useState(workspace.contactEmail || '');
  const [signerName, setSignerName] = useState(workspace.signerName || '');
  const [showSalesKit, setShowSalesKit] = useState(Boolean(workspace.showSalesKit));

  useEffect(() => {
    setName(workspace.name);
    setBrandColor(workspace.brandColor);
    setCurrency(workspace.currency);
    setContactEmail(workspace.contactEmail || '');
    setSignerName(workspace.signerName || '');
    setShowSalesKit(Boolean(workspace.showSalesKit));
  }, [workspace.id, workspace.name, workspace.brandColor, workspace.currency, workspace.contactEmail, workspace.signerName, workspace.showSalesKit]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member');
  const [inviting, setInviting] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await onSaveSettings({ name, brandColor, currency, contactEmail, signerName, showSalesKit });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadFile(
      `${workspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'hr'}-backup.json`,
      JSON.stringify({ workspace, jobs, candidates, employees, leaves, policies }, null, 2),
      'application/json'
    );
    onToast('Backup downloaded.');
  };

  const handleImport = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      onToast('Could not read the selected backup file.');
    };
    reader.onload = async () => {
      try {
        await onImportBackup(String(reader.result || ''));
        onToast('Backup imported to workspace.');
      } catch (err) {
        onToast(err instanceof Error && err.message ? err.message : 'Could not import that backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Workspace branding */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Company & white-label settings</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAdmin ? 'Customize branding, email defaults, and workspace visibility.' : 'Only workspace admins can modify company settings.'}
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Company name</span>
            <input
              required
              disabled={!isAdmin}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-60"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">HR signatory</span>
            <input
              disabled={!isAdmin}
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-60"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Company HR email</span>
            <input
              type="email"
              disabled={!isAdmin}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-60"
            />
          </label>
          <div className="grid grid-cols-[1fr_84px] gap-3">
            <label className="block space-y-1 text-sm min-w-0">
              <span className="font-medium">Currency</span>
              <select
                disabled={!isAdmin}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm disabled:opacity-60"
              >
                {!CURRENCY_OPTIONS.some((c) => c.symbol === currency) && (
                  <option value={currency}>{currency}</option>
                )}
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.symbol}>
                    {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Brand</span>
              <input
                type="color"
                disabled={!isAdmin}
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-1 cursor-pointer disabled:opacity-60"
              />
            </label>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            disabled={!isAdmin}
            checked={showSalesKit}
            onChange={(e) => setShowSalesKit(e.target.checked)}
            className="rounded"
          />
          <span>Show Freelancer & Agency Sales Kit in navigation</span>
        </label>

        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save settings'}
            </button>
          </div>
        )}
      </form>

      {/* Plan & Seat Allocation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Workspace plan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current tier: <span className="capitalize font-semibold text-slate-900 dark:text-slate-100">{workspace.plan}</span> ·{' '}
              <span className="font-mono-num">
                {members.length} / {workspace.seatsLimit} seats used
              </span>
            </p>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          {[
            { tier: 'Starter', audience: 'For early-stage teams', limit: 'Up to 10 team seats', detail: 'Fast HR Generalist bot, ATS & resume matcher' },
            { tier: 'Growth', audience: 'For scaling operations', limit: 'Up to 50 team seats', detail: '4 AI specialist bots, AI Policy Writer & 10 themes' },
            { tier: 'Enterprise', audience: 'For multi-branch firms', limit: 'Up to 500 team seats', detail: 'Deep AI, Strategist bot & AI Executive People Brief' },
          ].map((p) => (
            <div
              key={p.tier}
              className={`p-3.5 rounded-lg border ${
                workspace.plan === p.tier.toLowerCase()
                  ? 'border-brand bg-brand-soft'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
              } space-y-1`}
            >
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{p.tier}</div>
              <div className="text-slate-600 dark:text-slate-300">{p.audience}</div>
              <div className="font-mono-num text-slate-500 dark:text-slate-400">{p.limit}</div>
              <div className="text-slate-500 dark:text-slate-400">{p.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Team Members & RBAC */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Team access & roles</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Invite colleagues by email. Saving an invite unlocks it inside their account right away and opens a ready-to-send email via Gmail, Outlook, or your email app.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          {members.map((m) => (
            <div key={m.uid} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{m.displayName}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400"> · {m.role}{m.uid === myUid ? ' (you)' : ''}</span>
              </div>
              {isOwner && m.uid !== myUid && (
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Role for ${m.displayName}`}
                    value={m.role === 'owner' ? 'admin' : m.role}
                    onChange={(e) => void onUpdateMemberRole(m, e.target.value as 'admin' | 'member')}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                  >
                    <option value="admin">Admin</option>
                    <option value="member">Member</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void onRemoveMember(m.uid)}
                    className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {isAdmin && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!inviteEmail.trim() || inviting) return;
              if (members.length + pendingInvites.length >= workspace.seatsLimit) {
                onToast('Seat limit reached for this workspace plan.');
                return;
              }
              setInviting(true);
              try {
                const ok = await onInviteMember(inviteEmail, inviteRole);
                if (ok) setInviteEmail('');
              } finally {
                setInviting(false);
              }
            }}
            className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <input
              type="email"
              required
              disabled={inviting}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm disabled:opacity-60"
            />
            <select
              aria-label="Invite role"
              disabled={inviting}
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'admin' | 'member')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm disabled:opacity-60"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              <Mail className="w-4 h-4" />
              {inviting ? 'Saving invite...' : 'Invite & email'}
            </button>
          </form>
        )}

        {isAdmin && pendingInvites.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Pending invitations ({pendingInvites.length})
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                {members.length + pendingInvites.length} / {workspace.seatsLimit} seats reserved
              </div>
            </div>
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm py-2 px-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-800 dark:text-slate-200 break-all">{inv.email}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 capitalize"> · {inv.role}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEmailInvite(inv)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Email invite
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRevokeInvite(inv.id)}
                    className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data backup & sample loader */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Data backup & sample records</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
          >
            Export JSON backup
          </button>
          <label className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer">
            Import backup
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                handleImport(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {isAdmin && !workspace.seeded && (
            <button
              type="button"
              onClick={() => void onLoadDemo()}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Load sample HR data
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
