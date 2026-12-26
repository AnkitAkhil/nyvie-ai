# Project memory

## Product intent & audience

- NYVIE AI v0.2 — Next.js workspace app (GitHub `AnkitAkhil/nyvie-ai`, workspace root) with AI chat, task history, approvals, plans/usage, starter prompts, usage counter.
- Hard constraint: strict zero-cost development — no paid APIs, no billing, no auto-activated services without explicit user approval.
- Distinguish simulated vs live features clearly in the UI.

## Brand personality & voice

- Honest/transparency-focused voice: live vs simulated features explicitly labeled (badges, status endpoint, README).

## Visual design & UX direction

- Dark UI throughout; new components appended to existing dark theme styles.
- Views: chat workspace, task history, approvals, plans/usage; sidebar profile button opens sign-in modal.
- Capability badges indicate live (AI engine, research, accounts) vs simulated (approvals, Pro plan).

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase (client + SSR helper), Zod.
- **AI engine**: provider-independent with swappable adapters (OpenAI + Gemini registered; demo fallback when no provider key). Keys only via server environment, never in code/frontend/GitHub.
- **Gemini adapter**: dormant until `GEMINI_API_KEY` present in server env; optional `GEMINI_MODEL` overrides default `gemini-2.0-flash` (free tier). Server-side only requests.
- **Research**: keyless Wikipedia lookups live; auto-upgrades if a free-tier search key is added; citations never fabricated.
- **Auth & persistence**: Supabase migration (7 tables, owner-only RLS, profile-creation trigger with revoked public execute). Signed-in users get persisted conversations/history/approvals/usage; guests unsaved.
- Status endpoint reports live vs simulated truthfully without leaking key values.
- User constraints: don't remove files or replace the project; don't touch Supabase/auth/guest chat during provider work.
- **Environment config lesson (resolved bug)**: user added `GEMINI_API_KEY` as a Bolt *secret*, but Bolt secrets only reach database server functions — not the Next.js server process. App showed "Simulated responses" despite key existing. Fix: add the key as a project **environment variable** (`.env`), not a secret; no code change needed; no redeploy required — env vars available immediately on preview reload. Adapter/status routes verified correct; app reads exactly `GEMINI_API_KEY`.
- Gemini activation process: report exact variable name + get explicit user approval before activation; never print key values.

## Open questions & assumptions

- User must re-add `GEMINI_API_KEY` as an environment variable (not a secret); activation of live Gemini path pending, then verify end to end.
- Optional `GEMINI_MODEL` override — user hasn't chosen a different model.
- Optional free-tier search key for broader research coverage — not requested yet.
- Approvals/Pro plan remain simulated; making them functional is undecided.