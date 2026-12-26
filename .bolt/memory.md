# Project memory

## Product intent & audience

- NYVIE AI v0.2 — Next.js workspace app (imported from GitHub `AnkitAkhil/nyvie-ai`, workspace root) with AI chat, task history, approvals, plans/usage, starter prompts, usage counter.
- Hard constraint: strict zero-cost development — no paid APIs, no billing, no auto-activated services without explicit user approval.
- Distinguish simulated vs live features clearly in the UI.

## Brand personality & voice

- Honest/transparency-focused product voice: live vs simulated features are explicitly labeled (badges, endpoint, README).

## Visual design & UX direction

- Dark UI throughout — preserve as-is; new components appended to existing dark theme styles.
- Views: chat workspace, task history, approvals, plans/usage; sidebar profile button opens sign-in modal.
- Capability badges at top of workspace indicate live (AI engine, research, accounts) vs simulated (approvals, Pro plan — previews that execute nothing).

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase (client + SSR server helper), Zod.
- **AI engine**: provider-independent engine with swappable adapters (OpenAI and Gemini adapters registered; demo fallback until a provider key is set). Keys only via server environment, never in code/frontend/GitHub.
- **Gemini adapter**: added dormant — active only when `GEMINI_API_KEY` exists in server env; optional `GEMINI_MODEL` env var overrides default model `gemini-2.0-flash` (free tier). Request runs server-side only, matching the OpenAI adapter pattern.
- **Research**: keyless Wikipedia API lookups live; auto-upgrades if a free-tier search key is added server-side; results cite source, never fabricated.
- **Auth & persistence**: Supabase schema applied as migration (7 tables, owner-only RLS, profile-creation auth trigger; trigger function's public execute revoked). Signed-in users get persisted conversations, task history, approvals, usage; guests work unsaved as before.
- Status endpoint reports live vs simulated truthfully without leaking key values.
- Runs in demo mode until an AI provider key is set; approvals & Pro plan remain simulated previews.
- User constraint: don't remove files or replace the project; preserve all existing features.
- **Gemini rollout process**: user requires report of exact secret name + explicit approval before activation; Supabase/auth/guest chat must not be touched during provider work. Awaiting key addition, then verify live AI path end to end.

## Open questions & assumptions

- `GEMINI_API_KEY` not yet added by user; activation pending their approval.
- Optional `GEMINI_MODEL` override — user hasn't chosen a different model yet.
- Optional free-tier search key for broader research coverage — not requested yet.
- Approvals/Pro plan remain simulated; whether to make them functional is undecided.