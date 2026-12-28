import React, { useState } from 'react';
import {
  LEAVE_TYPES,
  dayOffset,
  exportCsv,
  type Employee,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from '../../types';
import { Modal } from '../Modal';

interface LeaveViewProps {
  employees: Employee[];
  leaves: LeaveRequest[];
  isAdmin: boolean;
  onCreateLeave: (params: { employeeId: string; employeeName: string; type: LeaveType; fromDate: string; toDate: string; days: number; notes?: string }) => Promise<void>;
  onDecideLeave: (leaveId: string, decision: Extract<LeaveStatus, 'Approved' | 'Rejected'>) => Promise<void>;
  onDeleteLeave: (leaveId: string) => Promise<void>;
  onToast: (msg: string) => void;
  showCreateModal: boolean;
  setShowCreateModal: (open: boolean) => void;
}

export function LeaveView({
  employees,
  leaves,
  isAdmin,
  onCreateLeave,
  onDecideLeave,
  onDeleteLeave,
  onToast,
  showCreateModal,
  setShowCreateModal,
}: LeaveViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [employeeId, setEmployeeId] = useState('');
  const [type, setType] = useState<LeaveType>('PTO');
  const [fromDate, setFromDate] = useState(dayOffset(1));
  const [toDate, setToDate] = useState(dayOffset(1));
  const [days, setDays] = useState(1);
  const [notes, setNotes] = useState('');
  const [busyId, setBusyId] = useState('');

  const activeEmps = employees.filter((e) => e.status !== 'Exited');
  const selectedEmpId = employeeId && activeEmps.some((e) => e.id === employeeId) ? employeeId : activeEmps[0]?.id || '';
  const filtered = leaves.filter((l) => !statusFilter || l.status === statusFilter);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = activeEmps.find((x) => x.id === selectedEmpId);
    if (!emp) {
      onToast('Add an active employee first.');
      return;
    }
    if (toDate < fromDate || days <= 0) {
      onToast('Check the leave dates and working days.');
      return;
    }
    await onCreateLeave({
      employeeId: emp.id,
      employeeName: emp.name,
      type,
      fromDate,
      toDate,
      days,
      notes,
    });
    setNotes('');
    setDays(1);
    setShowCreateModal(false);
  };

  const handleDecide = async (leaveId: string, decision: 'Approved' | 'Rejected') => {
    setBusyId(leaveId);
    try {
      await onDecideLeave(leaveId, decision);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update leave request.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            Log leave
          </button>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {st || 'All'}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            exportCsv('leave-requests', [
              ['Employee', 'Type', 'From', 'To', 'Days', 'Status', 'Notes'],
              ...filtered.map((l) => [l.employeeName, l.type, l.fromDate, l.toDate, l.days, l.status, l.notes || '']),
            ])
          }
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
        >
          Export CSV
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Dates</th>
              <th className="py-3 px-4 text-right">Days</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {filtered.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{l.employeeName}</td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{l.type}</td>
                <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {l.fromDate} to {l.toDate}
                </td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">{l.days}</td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <span
                    className={
                      l.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : l.status === 'Rejected'
                        ? 'text-red-700 dark:text-red-400 font-medium'
                        : 'text-amber-700 dark:text-amber-400 font-medium'
                    }
                  >
                    {l.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    {l.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={() => void handleDecide(l.id, 'Approved')}
                          className="px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={() => void handleDecide(l.id, 'Rejected')}
                          className="px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-900 text-xs font-medium text-amber-800 dark:text-amber-300 cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void onDeleteLeave(l.id)}
                        className="px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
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
                  No leave requests match this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showCreateModal} title="Log leave request" onClose={() => setShowCreateModal(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Employee</span>
            <select
              value={selectedEmpId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              {activeEmps.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.leaveBalance} days left)
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Leave type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as LeaveType)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Working days</span>
              <input
                type="number"
                min={0.5}
                max={365}
                step="0.5"
                required
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">From date</span>
              <input
                type="date"
                required
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">To date</span>
              <input
                type="date"
                required
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Notes (optional)</span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
              Submit request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
