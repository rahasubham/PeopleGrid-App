import { Lock, Sparkles } from 'lucide-react';
import React, { useState } from 'react';
import { draftPolicyApi } from '../../services/api';
import type { Policy } from '../../types';
import { Modal } from '../Modal';

interface PoliciesViewProps {
  workspaceId: string;
  companyName: string;
  policies: Policy[];
  isAdmin: boolean;
  canUseAiWriter: boolean;
  onSavePolicy: (data: { title: string; content: string; category?: string }, existingId?: string) => Promise<void>;
  onDeletePolicy: (policyId: string) => Promise<void>;
  onAskAssistant: () => void;
  onGoUpgrade: () => void;
  onToast: (msg: string) => void;
}

export function PoliciesView({
  workspaceId,
  companyName,
  policies,
  isAdmin,
  canUseAiWriter,
  onSavePolicy,
  onDeletePolicy,
  onAskAssistant,
  onGoUpgrade,
  onToast,
}: PoliciesViewProps) {
  const [editing, setEditing] = useState<{ id?: string; title: string; category: string; content: string } | null>(null);
  const [showAiWriter, setShowAiWriter] = useState(false);
  const [topic, setTopic] = useState('');
  const [region, setRegion] = useState('Global');
  const [category, setCategory] = useState('Workplace');
  const [tone, setTone] = useState<'Balanced' | 'Formal' | 'Friendly'>('Balanced');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');

  const handleOpenWriter = () => {
    if (!canUseAiWriter) {
      onToast('AI Policy Writer is included in Growth and Enterprise plans.');
      onGoUpgrade();
      return;
    }
    setDraftError('');
    setShowAiWriter(true);
  };

  const handleDraftPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setDrafting(true);
    setDraftError('');
    try {
      const draft = await draftPolicyApi({
        workspaceId,
        topic: topic.trim(),
        category: category.trim() || 'General',
        region: region.trim() || 'Global',
        tone,
        company: companyName,
      });
      setShowAiWriter(false);
      setTopic('');
      setEditing({ title: draft.title, category: draft.category, content: draft.content });
      onToast('Policy draft ready — review and save.');
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Could not draft policy. Please try again.');
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing({ title: '', category: 'General', content: '' })}
          className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          Add policy
        </button>
        <button
          type="button"
          onClick={handleOpenWriter}
          className={`px-4 py-2 rounded-lg border text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
            canUseAiWriter
              ? 'border-brand/40 bg-brand-soft text-slate-900 dark:text-slate-100 hover:opacity-90'
              : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-400'
          }`}
        >
          {canUseAiWriter ? <Sparkles className="w-4 h-4 text-brand" /> : <Lock className="w-3.5 h-3.5 text-slate-500" />}
          <span>AI Policy Writer</span>
          {!canUseAiWriter && <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">· Growth</span>}
        </button>
        <button
          type="button"
          onClick={onAskAssistant}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
        >
          Ask the AI HR assistant
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {policies.map((p) => (
          <article
            key={p.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">{p.category || 'Company Policy'}</div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{p.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{p.content}</p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditing({ id: p.id, title: p.title, category: p.category || 'General', content: p.content })}
                className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Edit
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => void onDeletePolicy(p.id)}
                  className="px-3 py-1.5 rounded-md border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
                >
                  Delete
                </button>
              )}
            </div>
          </article>
        ))}
        {!policies.length && (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No company policies published yet. Add your first policy (or generate one with AI Policy Writer) to ground the AI HR assistant.
          </div>
        )}
      </div>

      {/* AI Policy Writer Modal */}
      <Modal open={showAiWriter} title="AI Policy Writer" onClose={() => setShowAiWriter(false)}>
        <form onSubmit={handleDraftPolicy} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Describe the policy you need and AI will draft a complete, structured version you can review and save to your handbook.
          </p>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Policy topic</span>
            <input
              required
              minLength={2}
              maxLength={200}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Hybrid & remote work guidelines, Expense reimbursement, Notice period"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Category</span>
              <input
                maxLength={80}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Workplace"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Region</span>
              <input
                maxLength={100}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="India, US, EU, Global"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Tone</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as 'Balanced' | 'Formal' | 'Friendly')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
              >
                <option value="Balanced">Balanced</option>
                <option value="Formal">Formal</option>
                <option value="Friendly">Friendly</option>
              </select>
            </label>
          </div>
          {draftError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-200">
              {draftError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAiWriter(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={drafting || !topic.trim()}
              className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {drafting ? 'Drafting...' : 'Draft with AI'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit policy' : 'Add company policy'} onClose={() => setEditing(null)}>
        {editing && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await onSavePolicy({ title: editing.title, category: editing.category, content: editing.content }, editing.id);
              setEditing(null);
            }}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Policy title</span>
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Category</span>
                <input
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Policy text</span>
              <textarea
                rows={10}
                required
                value={editing.content}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer">
                Save policy
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
