interface SalesKitViewProps {
  onCopy: (text: string) => void;
}

const PITCH =
  'an all-in-one HR operations suite featuring AI Interviews (shareable, no-login voice/text interview links with adaptive follow-up questions, scored hiring reports, and side-by-side candidate ranking), AI resume matching, applicant tracking, onboarding checklists, leave approvals, a policy-grounded AI HR assistant, performance reviews, and payroll summaries';

const KIT_ITEMS: Array<{ title: string; body: string }> = [
  {
    title: '60-second demo script (lead with AI Interviews)',
    body: `1. Open AI Interviews > Create link and pick a role preset (or click "AI Interview" on any candidate in Recruitment).\n2. Generate role-specific questions with AI, then launch Preview live room so the buyer experiences the voice interview firsthand.\n3. Submit the interview and open the Scorecard: point out the 4 competency bars, standout quote, strengths, concerns, tab-switch count, and Strong Hire / Hire / Maybe / No Hire verdict.\n4. Switch to Compare & rank to show candidates ranked automatically side by side—then mention Starter includes 3 free interviews and Growth unlocks 50 plus ranking.`,
  },
  {
    title: 'Client handover checklist',
    body: `1. Invite the client's email address as Admin under Settings > Team access.\n2. Have the client customize their company name, brand colour, currency, and HR signatory.\n3. Upload or edit their company policies under Company Policies so the AI HR assistant reflects their exact rules.\n4. Configure their default interviewer name and welcome greeting under AI Interviews > Voice & defaults.\n5. Export a JSON backup periodically as an offline archive.`,
  },
  {
    title: 'Cold outreach email',
    body: `Subject: Screen candidates automatically with shareable AI interviews\n\nHi [name],\n\nI built ${PITCH}.\n\nInstead of spending hours on first-round phone screens, hiring teams send a one-click interview link by Gmail, Outlook, or email app—candidates answer by voice or text with zero login, and you get a structured hiring scorecard and ranked shortlist automatically.\n\nWould a 10-minute live demo be useful this week?\n\n[your name]`,
  },
  {
    title: 'LinkedIn message',
    body: `Hi [name], I built ${PITCH} for growing teams tired of manual first-round screening and scattered spreadsheets. Candidates open a simple link (no download or phone setup) and HR gets scored reports and rankings automatically. Happy to send a quick demo if useful!`,
  },
  {
    title: 'Proposal template',
    body: `Hello,\n\nI can deploy ${PITCH}, branded with your company name, colour palette, and HR policies. Delivery includes workspace setup, role-based interview templates, team invitations, and a handover guide.\n\nWhich role is your team hiring for right now? I can set up a live AI interview preview for it.`,
  },
  {
    title: 'Plan positioning cheat sheet',
    body: `• Starter (Free): Try the full suite + 3 AI Interviews to experience live links and scorecards.\n• Growth ($29/mo): 50 AI Interviews, side-by-side Candidate Ranking Matrix, AI Policy Writer, more seats, and premium themes.\n• Enterprise: High-volume AI Interviews (500), AI Executive Brief, maximum seats, and full customization.\n\nTip: Built-in browser voice works worldwide with zero setup; optional HD voices can be enabled anytime.`,
  },
];

export function SalesKitView({ onCopy }: SalesKitViewProps) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {KIT_ITEMS.map((item) => (
        <div
          key={item.title}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3"
        >
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</h2>
            <textarea
              readOnly
              rows={7}
              value={item.body}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onCopy(item.body)}
              className="btn-brand px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Copy text
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
