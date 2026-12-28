import React, { useState } from 'react';
import { generateReviewTemplateApi } from '../../services/api';
import { DEPARTMENTS, exportCsv, formatMoney, type Employee, type Workspace } from '../../types';
import { Modal } from '../Modal';

interface PayrollViewProps {
  workspace: Workspace;
  employees: Employee[];
  onShowText: (title: string, text: string) => void;
  onToast: (msg: string) => void;
}

const COMPETENCIES = ['Quality', 'Delivery', 'Teamwork', 'Communication'] as const;

export function PayrollView({ workspace, employees, onShowText, onToast }: PayrollViewProps) {
  const [showReview, setShowReview] = useState(false);
  const [empId, setEmpId] = useState('');
  const [ratings, setRatings] = useState<Record<string, number>>({
    Quality: 3,
    Delivery: 3,
    Teamwork: 3,
    Communication: 3,
  });
  const [highlights, setHighlights] = useState('');
  const [generating, setGenerating] = useState(false);

  const selectedEmpId = empId && employees.some((e) => e.id === empId) ? empId : employees[0]?.id || '';

  const rows = DEPARTMENTS.map((dept) => {
    const staff = employees.filter((e) => e.dept === dept && e.status !== 'Exited');
    const annual = staff.reduce((acc, e) => acc + (Number(e.salary) || 0), 0);
    return { dept, count: staff.length, monthly: annual / 12, annual };
  });
  const totalHeadcount = rows.reduce((acc, r) => acc + r.count, 0);
  const totalAnnual = rows.reduce((acc, r) => acc + r.annual, 0);

  const handleGenerateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === selectedEmpId);
    if (!emp) {
      onToast('Add an employee first.');
      return;
    }
    setGenerating(true);
    try {
      const template = await generateReviewTemplateApi({
        employeeName: emp.name,
        role: emp.role,
        dept: emp.dept,
        signer: workspace.signerName || 'HR Manager',
        ratings,
        highlights: highlights.trim() || undefined,
      });
      setShowReview(false);
      setHighlights('');
      onShowText(`Performance review: ${emp.name}`, template);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not generate review template.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowReview(true)}
          className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Generate review
        </button>
        <button
          type="button"
          onClick={() =>
            exportCsv('payroll-summary', [
              ['Department', 'People', 'Monthly gross', 'Annual gross'],
              ...rows.map((r) => [r.dept, r.count, r.monthly.toFixed(2), r.annual]),
              ['Total', totalHeadcount, (totalAnnual / 12).toFixed(2), totalAnnual],
            ])
          }
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
        >
          Export payroll CSV
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4 text-right">People</th>
              <th className="py-3 px-4 text-right">Monthly gross</th>
              <th className="py-3 px-4 text-right">Annual gross</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {rows.map((r) => (
              <tr key={r.dept} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{r.dept}</td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">{r.count}</td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatMoney(workspace.currency, r.monthly)}
                </td>
                <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {formatMoney(workspace.currency, r.annual)}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-50 dark:bg-slate-800/60 font-bold">
              <td className="py-3 px-4 text-slate-900 dark:text-slate-100">Total</td>
              <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100">{totalHeadcount}</td>
              <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100">
                {formatMoney(workspace.currency, totalAnnual / 12)}
              </td>
              <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100">
                {formatMoney(workspace.currency, totalAnnual)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Estimate of gross salaries for active and onboarding staff only. Excludes taxes and statutory deductions.
      </p>

      <Modal open={showReview} title="Generate performance review" onClose={() => setShowReview(false)}>
        <form onSubmit={handleGenerateReview} className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Employee</span>
            <select
              value={selectedEmpId}
              onChange={(e) => setEmpId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — {e.role}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            {COMPETENCIES.map((c) => (
              <label key={c} className="block space-y-1 text-sm">
                <span className="font-medium">{c} (1–5)</span>
                <select
                  value={ratings[c]}
                  onChange={(e) => setRatings((prev) => ({ ...prev, [c]: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-num"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">Key achievements or focus areas (optional)</span>
            <textarea
              rows={3}
              maxLength={1500}
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="e.g. Led Q4 migration ahead of schedule, mentored 2 junior hires, wants to improve stakeholder updates."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReview(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating || !employees.length}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {generating ? 'Generating...' : 'Generate template'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
