# Project memory

## Product intent & audience

- NYVIE AI v0.2 — Next.js workspace app (imported from GitHub `AnkitAkhil/nyvie-ai`, workspace root) with AI chat, task history, approvals, plans/usage, starter prompts, usage counter.
- Hard constraint: strict zero-cost development — no paid APIs, no billing, no auto-activated services without explicit user approval.
- Distinguish simulated vs live features clearly in the UI.

## Brand personality & voice

- Honest/transparency-focused product voice: live vs simulated features are explicitly labeled (badges, endpoint, README).

## Visual design & UX direction

- Dark UI throughout — preserve as-is; new components (auth modal, research panel, capability badges) were appended to the existing dark theme styles.
- Views: chat workspace, task history, approvals, plans/usage; sidebar profile button opens sign-in modal.
- Capability badges at top of workspace indicate live (AI engine, research, accounts) vs simulated (approvals, Pro plan — previews that execute nothing).

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase (client + SSR server helper), Zod.
- **AI engine**: provider-independent engine with swappable adapters (OpenAI adapter first; demo fallback). Adding free-tier providers (e.g. Groq, OpenRouter) is minimal change; keys only via server environment, never in code/frontend/GitHub.
- **Research**: keyless Wikipedia API lookups live; auto-upgrades if a free-tier search key is added server-side; results cite source, never fabricated.
- **Auth & persistence**: Supabase schema applied as migration (7 tables, owner-only RLS, profile-creation auth trigger; public/served execute on trigger function revoked after advisor warnings). Signed-in users get persisted conversations, task history, approvals, usage; guests work unsaved as before.
- Status endpoint reports live vs simulated truthfully without leaking key values.
- Runs in demo mode until an AI provider key is set in server environment; approvals & Pro plan remain simulated previews.
- User constraint: don't remove files or replace the project; preserve all existing features.
- Build passes; minor fix: explicit type on Supabase server helper; OpenAI adapter model field made accessible.

## Open questions & assumptions

- Which free-tier AI provider the user will pick (Groq/OpenRouter suggested); no key added yet.
- Optional free-tier search key for broader research coverage — not requested yet.
- Approvals/Pro plan remain simulated; whether to make them functional is undecided.