# HR Operations Suite

**HR Operations Suite** is an all-in-one HR workspace for managing hiring, AI-powered candidate interviews, employees, leave requests, company policies, payroll summaries, and day-to-day HR questions—all in one clean, browser-based app.

It is designed so **each company gets its own private workspace** with custom branding, team roles, and secure cloud storage. You can use it internally for one company or offer it to multiple client companies from the same account.

---

## Who Is It For?

- **Small & growing businesses** replacing scattered spreadsheets, emails, and documents with one organized HR tool.
- **HR teams & recruiters** who want faster candidate screening, structured scorecards, and instant offer/outreach drafts.
- **Agencies & HR consultants** managing multiple client workspaces with white-label branding and an optional built-in Sales Kit.

---

## Complete Feature Overview

### 1. Dashboard & Executive People Brief
- Real-time snapshot of open jobs, candidates, active employees, pending leave requests, and recent workspace activity.
- Quick action buttons to jump straight into adding employees, scanning resumes, opening recruitment, or logging leave.
- **AI Executive People Brief** *(Enterprise plan)* — generates an easy-to-read leadership summary of hiring, workforce trends, and pending HR actions.

### 2. Recruitment (ATS) & Resume Scanner
- Create and manage open job postings by department, level, skills, and job description.
- Track candidates across hiring stages from application through offer.
- **AI Resume Scanner** — upload or paste a resume (including PDF files) to match candidates against job requirements.
- Built-in drafting helpers for outreach and offer messages.
- Launch an **AI Interview** directly from any candidate record in one click.

### 3. AI Interviews (No Login Required for Candidates)
- Generate a **unique, shareable interview link** for any candidate or employee.
- Candidates open the link directly in any phone or laptop browser—**no account or app download required**.
- Supports both **voice and text answers**, adaptive follow-up questions, and built-in browser speech (with optional ElevenLabs HD voice).
- Tracks interview duration and focus/tab switches for fairness transparency.
- **Live Preview Mode** lets HR teams test an interview before sending it out.
- **AI Hiring Scorecards** automatically summarize strengths, gaps, overall score, and a clear recommendation (e.g., *No Hire* instead of ambiguous labels).
- **Candidate Comparison & Ranking Matrix** *(Growth & Enterprise plans)* to compare interviewees side by side.
- **Send Interview Invite** opens a pre-filled invite email directly in **Gmail**, **Outlook**, your **default email app**, or lets you copy the message/link—supporting both **candidates** and **employees**.

### 4. Employees, Onboarding & Offboarding
- Full employee directory with role, department, compensation, status, and contact details.
- Structured onboarding and offboarding checklists per employee.
- **Recycle Bin** — deleted employees and their archived leave records can be restored anytime or permanently removed by admins.

### 5. Leave Management
- Submit, review, approve, or decline employee leave requests in one queue.
- Automatically tracks employee leave history and archives records safely if an employee is removed.

### 6. Company Policies
- Maintain a central handbook of company policies inside the workspace.
- **AI Policy Writer** *(Growth & Enterprise plans)* drafts clean, ready-to-edit HR policies tailored to your company.
- Your saved policies are also used as context by the AI HR Assistant so answers reflect your real rules.

### 7. Reviews & Payroll Summaries
- Clear monthly and annual payroll summary breakdowns across your team using your workspace's chosen currency.
- Quick review and signatory formatting using your configured HR manager details.

### 8. AI HR Assistant
- Ask everyday HR questions, get help drafting employee messages, or brainstorm processes using your workspace's real policies and data.
- **5 AI Specialist Modes** (depending on plan): Generalist, Recruiter, Compliance, Coach, and Strategist.
- **3 AI Thinking Modes** (depending on plan): Fast, Balanced, and Deep.
- Voice playback, customizable assistant name/persona, language selection, and chat export.

### 9. Multi-Company Workspaces & Team Access Control
- Create multiple company workspaces under one account and switch between them smoothly from the **workspace header menu** at the top of the sidebar.
- Three access levels: **Owner**, **Admin**, and **Member**.
- Invite colleagues by email right under **Settings → Team access & roles** with ready-to-send email invites (Gmail, Outlook, email app, or copy link).
- Invited users—both **new sign-ups** and **existing signed-in members**—see an in-app banner where they can click **Accept** or **Decline**.
- Track active members, pending invitations, and seat limits in real time.

### 10. White-Label Branding, Themes & Customization
- Customize your company name, brand color, currency, HR signatory, and contact email.
- **Day / Night Mode** toggle in the top header.
- Up to **10 color themes** *(4 classic on Starter, all 10 on Growth & Enterprise)* plus typography choices.
- Global quick search bar in the header to jump instantly to any employee, candidate, or job.

### 11. Built-In Sales Kit *(Optional)*
- Toggle **Show Freelancer & Agency Sales Kit in navigation** in Settings to access a ready-to-use 60-second demo script, outreach templates, proposal guide, and plan cheat sheet focused on selling HR Operations Suite and AI Interviews.

### 12. Data Backup & Sample Data
- Load realistic sample HR data with one click to test every screen immediately.
- **Export JSON backup** to save a full copy of your workspace records to your computer anytime, and **Import backup** to restore it later.

### 13. Accounts, Sign-In & Billing
- Sign in with **Google**, **Email & Password** (with email verification & password reset), or **Phone OTP** (with SMS password recovery).
- Built-in **My Account** page showing current plan usage, upgrade requests, UPI/bank receiving details configuration, and Terms of Service / Privacy Policy.

---

## Plans & Included Limits

| Feature | Starter (Free) | Growth | Enterprise |
| --- | :---: | :---: | :---: |
| Employees | Up to 25 | Up to 250 | Up to 2,500 |
| Candidates | Up to 50 | Up to 500 | Up to 5,000 |
| Open Jobs | Up to 10 | Up to 50 | Up to 200 |
| Policies | Up to 10 | Up to 30 | Up to 50 |
| Team Seats | Up to 10 | Up to 50 | Up to 500 |
| AI Interviews | 3 | 50 | 500 |
| Candidate Comparison Matrix | — | Included | Included |
| AI Thinking Modes | Fast | Fast + Balanced | Fast + Balanced + Deep |
| AI Specialist Bots | 1 (Generalist) | 4 | All 5 (incl. Strategist) |
| AI Policy Writer | — | Included | Included |
| AI Executive People Brief | — | — | Included |
| Color Themes | 4 Classic | All 10 | All 10 |

*(Default monthly/annual pricing is configurable in the app: Starter $0 / ₹0, Growth $29/mo / ₹2,400/mo, Enterprise $99/mo / ₹7,900/mo.)*

---

## How Email Invites Work

To avoid fragile email server credentials or hidden sending failures, **no background SMTP server is required**:

- **Interview Invites** (for candidates or employees) and **Team Workspace Invites** both open a pre-filled composer modal.
- One click launches **Gmail**, **Outlook**, or your **default email app**, or lets you copy the link or full email text.
- Team invitations are saved immediately in the cloud database, so the invited colleague sees an **Accept / Decline** banner as soon as they sign in with that email.

---

## Running or Hosting the App Yourself

> **Important note on hosting:** Because this app includes a **Node.js backend server** (`server.ts`) to run AI features and keep API keys private, **static-only hosts like GitHub Pages cannot run the full app**. To host it externally, deploy the repository to a Node.js host (such as Render, Railway, Fly.io, or Google Cloud Run).

### Prerequisites
- Node.js (v20+ recommended)
- A Firebase project with **Authentication** and **Cloud Firestore** enabled
- A **Gemini API key** (for AI Assistant, Resume Scanner, Policy Writer, Executive Brief, and AI Interviews)
- *(Optional)* An **ElevenLabs API key** for HD neural voice in AI Interviews (built-in browser voice works automatically without it)

### Environment Variables
Copy `.env.example` to `.env` and fill in your values (never commit `.env` with real secrets):

| Variable | Required | Purpose |
| --- | :---: | --- |
| `GEMINI_API_KEY` | Yes | Powers all server-side AI features |
| `APP_URL` | Yes | Public URL where the app is hosted |
| `ELEVENLABS_API_KEY` | No | Optional HD neural voice for AI Interviews |

### Commands

```bash
# Install dependencies
npm install

# Run in development mode (starts Express server + Vite frontend)
npm run dev

# Type-check the codebase
npm run lint

# Build the production frontend
npm run build

# Start the production server
npm start
```

After deploying to a custom domain, add that domain to your **Firebase Console → Authentication → Settings → Authorized domains** so sign-in continues to work.

---

## Security & Privacy Highlights

- **Private Server-Side AI:** All Gemini (and optional ElevenLabs) API calls run strictly through backend server routes so secret API keys are never exposed in the browser.
- **Multi-Tenant Data Isolation:** Firestore security rules verify workspace membership, verified email identity, and role permissions (*Owner*, *Admin*, *Member*) on every database read and write.
- **Public Interview Links:** Shareable `?interview=<token>` links grant scoped access only to that specific interview session—never to the company's private workspace data.
- **Full Data Ownership:** Admins can export a complete JSON backup of their workspace records at any time from **Settings**.
