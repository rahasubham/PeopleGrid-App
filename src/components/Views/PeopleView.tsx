import { AlertTriangle, RotateCcw, Trash2, Users } from 'lucide-react';
import React, { useState } from 'react';
import { draftEmailApi } from '../../services/api';
import {
  DEPARTMENTS,
  EMPLOYEE_STATUSES,
  dayOffset,
  exportCsv,
  formatLogTime,
  formatMoney,
  type ChecklistTask,
  type ChecklistTemplate,
  type DeletedEmployeeRecord,
  type Department,
  type Employee,
  type EmployeeStatus,
  type Workspace,
} from '../../types';
import { Modal } from '../Modal';

interface PeopleViewProps {
  workspace: Workspace;
  employees: Employee[];
  deletedEmployees: DeletedEmployeeRecord[];
  templates: ChecklistTemplate[];
  isAdmin: boolean;
  searchQuery: string;
  onSaveEmployee: (data: Omit<Employee, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string | void>;
  onDeleteEmployee: (employee: Employee) => Promise<void>;
  onRestoreEmployee: (record: DeletedEmployeeRecord) => Promise<void>;
  onPermanentDeleteEmployee: (record: DeletedEmployeeRecord) => Promise<void>;
  onEmptyTrash: (records: DeletedEmployeeRecord[]) => Promise<void>;
  onUpdateChecklist: (employeeId: string, kind: 'onboardingTasks' | 'offboardingTasks', tasks: ChecklistTask[], nextStatus?: EmployeeStatus) => Promise<void>;
  onStartOffboarding: (employee: Employee) => Promise<void>;
  onSaveTemplate: (data: { name: string; tasks: string[] }, existingId?: string) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onShowText: (title: string, text: string, mailto?: string) => void;
  onToast: (msg: string) => void;
}

export function PeopleView({
  workspace,
  employees,
  deletedEmployees,
  templates,
  isAdmin,
  searchQuery,
  onSaveEmployee,
  onDeleteEmployee,
  onRestoreEmployee,
  onPermanentDeleteEmployee,
  onEmptyTrash,
  onUpdateChecklist,
  onStartOffboarding,
  onSaveTemplate,
  onDeleteTemplate,
  onShowText,
  onToast,
}: PeopleViewProps) {
  const [editingEmp, setEditingEmp] = useState<Partial<Employee> | null>(null);
  const [editingTpl, setEditingTpl] = useState<{ id?: string; name: string; tasksText: string } | null>(null);
  const [assignEmp, setAssignEmp] = useState<Employee | null>(null);
  const [selectedTplId, setSelectedTplId] = useState(templates[0]?.id || '');
  const [busyWelcome, setBusyWelcome] = useState('');
  const [showBin, setShowBin] = useState(false);
  const [confirmDeleteEmp, setConfirmDeleteEmp] = useState<Employee | null>(null);
  const [confirmPurgeRec, setConfirmPurgeRec] = useState<DeletedEmployeeRecord | null>(null);
  const [confirmEmptyBin, setConfirmEmptyBin] = useState(false);
  const [binBusyId, setBinBusyId] = useState('');

  const q = searchQuery.trim().toLowerCase();
  const filtered = employees.filter(
    (e) => !q || `${e.name} ${e.role} ${e.dept} ${e.email || ''} ${e.status}`.toLowerCase().includes(q)
  );
  const filteredTrash = deletedEmployees.filter(
    (e) => !q || `${e.name} ${e.role} ${e.dept} ${e.email || ''} ${e.status} ${e.deletedByName || ''}`.toLowerCase().includes(q)
  );

  const toggleTask = async (emp: Employee, kind: 'onboardingTasks' | 'offboardingTasks', index: number) => {
    const list = [...(emp[kind] || [])];
    list[index] = { ...list[index], d: !list[index].d };
    const allDone = list.length > 0 && list.every((item) => item.d);
    const nextStatus: EmployeeStatus | undefined = allDone ? (kind === 'offboardingTasks' ? 'Exited' : 'Active') : undefined;
    await onUpdateChecklist(emp.id, kind, list, nextStatus);
  };

  const handleWelcome = async (emp: Employee) => {
    setBusyWelcome(emp.id);
    try {
      const { subject, body } = await draftEmailApi({
        kind: 'Welcome Email',
        recipientName: emp.name,
        roleTitle: emp.role,
        company: workspace.name,
        signer: workspace.signerName || 'HR Manager',
        contactEmail: workspace.contactEmail || '',
        currency: workspace.currency,
        dept: emp.dept,
        startDate: emp.startDate,
        tasks: (emp.onboardingTasks || []).slice(0, 20).map((t) => t.t),
      });
      onShowText(subject, body, emp.email || '');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not draft welcome email.');
    } finally {
      setBusyWelcome('');
    }
  };

  const renderChecklistCard = (emp: Employee, kind: 'onboardingTasks' | 'offboardingTasks') => {
    const tasks = emp[kind] || [];
    const done = tasks.filter((t) => t.d).length;
    const pct = tasks.length ? Math.round((100 * done) / tasks.length) : 0;
    return (
      <div
        key={`${kind}-${emp.id}`}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{emp.name}</h3>
          <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
            {done}/{tasks.length} ({pct}%)
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--brand)' }} />
        </div>
        <div className="space-y-1.5">
          {tasks.map((task, idx) => (
            <label key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={task.d}
                onChange={() => void toggleTask(emp, kind, idx)}
                className="mt-1 rounded"
              />
              <span className={task.d ? 'line-through text-slate-400 dark:text-slate-500' : ''}>{task.t}</span>
            </label>
          ))}
        </div>
      </div>
    );
  };

  const onboardingCards = employees.filter((e) => (e.onboardingTasks?.length || 0) > 0 && e.status !== 'Exited');
  const offboardingCards = employees.filter((e) => (e.offboardingTasks?.length || 0) > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setEditingEmp({
              name: '',
              role: '',
              dept: 'Engineering',
              email: '',
              salary: 65000,
              startDate: dayOffset(0),
              status: 'Onboarding',
              leaveBalance: 20,
              nextReviewDate: dayOffset(90),
              onboardingTasks: [],
              offboardingTasks: [],
            })
          }
          className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Add employee
        </button>
        <button
          type="button"
          onClick={() => setEditingTpl({ name: '', tasksText: '' })}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
        >
          New template
        </button>
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setEditingTpl({ id: tpl.id, name: tpl.name, tasksText: tpl.tasks.join('; ') })}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
          >
            Edit {tpl.name}
          </button>
        ))}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowBin((v) => !v)}
            className={`px-4 py-2 rounded-lg border text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              showBin
                ? 'border-brand bg-brand-soft text-slate-900 dark:text-slate-100'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
            }`}
          >
            {showBin ? <Users className="w-4 h-4 text-brand" /> : <Trash2 className="w-4 h-4 text-slate-500" />}
            <span>{showBin ? `Active employees (${employees.length})` : `Recycle bin (${deletedEmployees.length})`}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            exportCsv('employees', [
              ['Name', 'Role', 'Department', 'Email', 'Salary', 'Start', 'Status', 'Leave balance'],
              ...employees.map((e) => [e.name, e.role, e.dept, e.email, e.salary, e.startDate, e.status, e.leaveBalance]),
            ])
          }
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap ml-auto"
        >
          Export CSV
        </button>
      </div>

      {showBin && isAdmin ? (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-brand" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Employee recycle bin</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deleted employees and their leave records are completely removed from active tables, payroll, dashboard metrics, and AI context. Restore any record here in one click, or delete it permanently.
              </p>
            </div>
            {deletedEmployees.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmEmptyBin(true)}
                className="px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer whitespace-nowrap"
              >
                Empty bin ({deletedEmployees.length})
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Archived data</th>
                  <th className="py-3 px-4">Deleted</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredTrash.map((rec) => {
                  const busy = binBusyId === rec.id;
                  const leaveCount = rec.archivedLeaves?.length || 0;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{rec.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {rec.role}
                          {rec.email ? ` · ${rec.email}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <div>{rec.dept}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{rec.status}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <div className="font-mono-num">{formatMoney(workspace.currency, rec.salary)} / yr · {rec.leaveBalance}d left</div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {leaveCount} leave record{leaveCount === 1 ? '' : 's'} archived
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        <div>{formatLogTime(rec.deletedAt)}</div>
                        {rec.deletedByName && <div>by {rec.deletedByName}</div>}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBinBusyId(rec.id);
                              try {
                                await onRestoreEmployee(rec);
                              } finally {
                                setBinBusyId('');
                              }
                            }}
                            className="btn-brand px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {busy ? 'Restoring...' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmPurgeRec(rec)}
                            className="px-2.5 py-1.5 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer disabled:opacity-50"
                          >
                            Delete forever
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filteredTrash.length && (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                      {deletedEmployees.length
                        ? 'No deleted employees match your search.'
                        : 'Recycle bin is empty. Deleted employees will appear here so you can restore them anytime.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Leave days</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {filtered.map((emp) => (
              <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{emp.name}</td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{emp.role}</td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{emp.dept}</td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <span
                    className={
                      emp.status === 'Active'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : emp.status === 'Exited'
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-amber-700 dark:text-amber-400 font-medium'
                    }
                  >
                    {emp.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {emp.leaveBalance}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onShowText(
                          `Employee record: ${emp.name}`,
                          [
                            `Name: ${emp.name}`,
                            `Role: ${emp.role}`,
                            `Department: ${emp.dept}`,
                            `Email: ${emp.email || '—'}`,
                            `Salary: ${formatMoney(workspace.currency, emp.salary)}`,
                            `Start date: ${emp.startDate || '—'}`,
                            `Status: ${emp.status}`,
                            `Leave balance: ${emp.leaveBalance} days`,
                            `Next review: ${emp.nextReviewDate || '—'}`,
                          ].join('\n')
                        )
                      }
                      className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTplId(templates[0]?.id || '');
                        setAssignEmp(emp);
                      }}
                      className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Checklist
                    </button>
                    <button
                      type="button"
                      disabled={busyWelcome === emp.id}
                      onClick={() => void handleWelcome(emp)}
                      className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                    >
                      {busyWelcome === emp.id ? 'Drafting...' : 'Welcome'}
                    </button>
                    {emp.status !== 'Exited' && (
                      <button
                        type="button"
                        onClick={() => void onStartOffboarding(emp)}
                        className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        Offboard
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingEmp(emp)}
                      className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEmp(emp)}
                        className="px-2 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                  No employees found. Add your first team member to begin onboarding.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {onboardingCards.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Active onboarding checklists</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {onboardingCards.map((emp) => renderChecklistCard(emp, 'onboardingTasks'))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Offboarding checklists</h2>
        {offboardingCards.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-4">
            {offboardingCards.map((emp) => renderChecklistCard(emp, 'offboardingTasks'))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select Offboard on an employee record to launch an exit interview and handover checklist.
          </p>
        )}
      </section>
        </>
      )}

      {/* Move to Recycle Bin Confirmation Modal */}
      <Modal
        open={Boolean(confirmDeleteEmp)}
        title={confirmDeleteEmp ? `Move ${confirmDeleteEmp.name} to recycle bin?` : 'Move to recycle bin'}
        onClose={() => setConfirmDeleteEmp(null)}
      >
        {confirmDeleteEmp && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1 leading-relaxed">
                <p className="font-semibold">This removes the employee from all live tables and records:</p>
                <p>
                  Their profile, onboarding/offboarding checklists, and linked leave requests will be cleared from active employees, leave logs, payroll, dashboard KPIs, and AI assistant context.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              You can restore <strong>{confirmDeleteEmp.name}</strong> and all archived leave records anytime from the <strong>Recycle bin</strong> tab.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteEmp(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={binBusyId === confirmDeleteEmp.id}
                onClick={async () => {
                  const target = confirmDeleteEmp;
                  setBinBusyId(target.id);
                  try {
                    await onDeleteEmployee(target);
                    setConfirmDeleteEmp(null);
                  } finally {
                    setBinBusyId('');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {binBusyId === confirmDeleteEmp.id ? 'Moving...' : 'Move to recycle bin'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Permanent Delete Single Confirmation Modal */}
      <Modal
        open={Boolean(confirmPurgeRec)}
        title={confirmPurgeRec ? `Permanently delete ${confirmPurgeRec.name}?` : 'Delete forever'}
        onClose={() => setConfirmPurgeRec(null)}
      >
        {confirmPurgeRec && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              This will permanently erase <strong>{confirmPurgeRec.name}</strong> and their{' '}
              <strong>{confirmPurgeRec.archivedLeaves?.length || 0}</strong> archived leave record
              {(confirmPurgeRec.archivedLeaves?.length || 0) === 1 ? '' : 's'} from the recycle bin. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPurgeRec(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={binBusyId === confirmPurgeRec.id}
                onClick={async () => {
                  const target = confirmPurgeRec;
                  setBinBusyId(target.id);
                  try {
                    await onPermanentDeleteEmployee(target);
                    setConfirmPurgeRec(null);
                  } finally {
                    setBinBusyId('');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {binBusyId === confirmPurgeRec.id ? 'Deleting...' : 'Delete forever'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Empty Recycle Bin Confirmation Modal */}
      <Modal
        open={confirmEmptyBin}
        title="Empty employee recycle bin?"
        onClose={() => setConfirmEmptyBin(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            This will permanently delete all <strong>{deletedEmployees.length}</strong> archived employee record
            {deletedEmployees.length === 1 ? '' : 's'} and their leave snapshots. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmEmptyBin(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={binBusyId === '__empty__'}
              onClick={async () => {
                setBinBusyId('__empty__');
                try {
                  await onEmptyTrash(deletedEmployees);
                  setConfirmEmptyBin(false);
                } finally {
                  setBinBusyId('');
                }
              }}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {binBusyId === '__empty__' ? 'Emptying...' : 'Empty recycle bin'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Employee Modal */}
      <Modal
        open={Boolean(editingEmp)}
        title={editingEmp?.id ? 'Edit employee' : 'Add employee'}
        onClose={() => setEditingEmp(null)}
      >
        {editingEmp && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveEmployee(
                {
                  name: editingEmp.name || '',
                  role: editingEmp.role || '',
                  dept: (editingEmp.dept || 'Engineering') as Department,
                  email: editingEmp.email || '',
                  salary: Number(editingEmp.salary) || 0,
                  startDate: editingEmp.startDate || '',
                  status: (editingEmp.status || 'Active') as EmployeeStatus,
                  leaveBalance: Number(editingEmp.leaveBalance) || 0,
                  nextReviewDate: editingEmp.nextReviewDate || '',
                  onboardingTasks: editingEmp.onboardingTasks || [],
                  offboardingTasks: editingEmp.offboardingTasks || [],
                },
                editingEmp.id
              );
              setEditingEmp(null);
            }}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Full name</span>
                <input
                  required
                  value={editingEmp.name || ''}
                  onChange={(e) => setEditingEmp({ ...editingEmp, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Role</span>
                <input
                  required
                  value={editingEmp.role || ''}
                  onChange={(e) => setEditingEmp({ ...editingEmp, role: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Department</span>
                <select
                  value={editingEmp.dept || 'Engineering'}
                  onChange={(e) => setEditingEmp({ ...editingEmp, dept: e.target.value as Department })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Status</span>
                <select
                  value={editingEmp.status || 'Active'}
                  onChange={(e) => setEditingEmp({ ...editingEmp, status: e.target.value as EmployeeStatus })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  {EMPLOYEE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Work email</span>
              <input
                type="email"
                value={editingEmp.email || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Annual salary ({workspace.currency})</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={editingEmp.salary ?? 0}
                  onChange={(e) => setEditingEmp({ ...editingEmp, salary: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Leave balance (days)</span>
                <input
                  type="number"
                  min={0}
                  max={365}
                  step="any"
                  value={editingEmp.leaveBalance ?? 20}
                  onChange={(e) => setEditingEmp({ ...editingEmp, leaveBalance: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Start date</span>
                <input
                  type="date"
                  value={editingEmp.startDate || ''}
                  onChange={(e) => setEditingEmp({ ...editingEmp, startDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Next review date</span>
                <input
                  type="date"
                  value={editingEmp.nextReviewDate || ''}
                  onChange={(e) => setEditingEmp({ ...editingEmp, nextReviewDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                Save employee
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Template Modal */}
      <Modal
        open={Boolean(editingTpl)}
        title={editingTpl?.id ? 'Edit checklist template' : 'New checklist template'}
        onClose={() => setEditingTpl(null)}
      >
        {editingTpl && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const tasks = editingTpl.tasksText
                .split(';')
                .map((s) => s.trim())
                .filter(Boolean);
              if (!editingTpl.name.trim() || !tasks.length) {
                onToast('Enter a template name and at least one task.');
                return;
              }
              await onSaveTemplate({ name: editingTpl.name, tasks }, editingTpl.id);
              setEditingTpl(null);
            }}
          >
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Template name</span>
              <input
                required
                value={editingTpl.name}
                onChange={(e) => setEditingTpl({ ...editingTpl, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Tasks (separated by semicolons)</span>
              <textarea
                rows={4}
                required
                value={editingTpl.tasksText}
                onChange={(e) => setEditingTpl({ ...editingTpl, tasksText: e.target.value })}
                placeholder="IT setup; Sign NDA; Policy sign-off; Agree 30-day goals"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="flex items-center justify-between gap-2 pt-2">
              {editingTpl.id && isAdmin ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteTemplate(editingTpl.id!);
                    setEditingTpl(null);
                  }}
                  className="px-3 py-2 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-400 cursor-pointer"
                >
                  Delete template
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTpl(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                  Save template
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Assign Checklist Modal */}
      <Modal
        open={Boolean(assignEmp)}
        title={assignEmp ? `Assign onboarding checklist to ${assignEmp.name}` : 'Assign checklist'}
        onClose={() => setAssignEmp(null)}
      >
        {assignEmp && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const tpl = templates.find((t) => t.id === selectedTplId);
              if (!tpl) return;
              await onUpdateChecklist(
                assignEmp.id,
                'onboardingTasks',
                tpl.tasks.map((t) => ({ t, d: false })),
                'Onboarding'
              );
              setAssignEmp(null);
            }}
          >
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Choose template</span>
              <select
                value={selectedTplId}
                onChange={(e) => setSelectedTplId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.tasks.length} tasks)
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignEmp(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                Assign
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
