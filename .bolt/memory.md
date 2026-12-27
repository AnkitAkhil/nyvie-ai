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
- Capability badges indicate live (AI engine, research, accounts) vs simulated (approvals, Pro plan); top badge flips from "Simulated responses" to "Live AI via gemini" when the key is active.

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase (client + SSR helper), Zod.
- **AI engine**: provider-independent with swappable adapters (OpenAI + Gemini registered; demo fallback when no provider key). Keys only via server environment, never in code/frontend/GitHub.
- **Gemini adapter (migrated)**: uses Google's Interactions API (`POST /v1beta/interactions`) with model `gemini-3.8-flash` (replaces retired `gemini-2.0-flash`). Stateless mode (`store: false`) — history sent as input steps (last 8 turns), system prompt via `system_instruction`. Key header: `x-goog-api-key`. Direct-fetch implementation, matching the OpenAI adapter pattern; `@google/genai` SDK deliberately not installed (no new dependencies). Server-side only requests.
- **Research**: keyless Wikipedia lookups live; auto-upgrades if a free-tier search key is added; citations never fabricated.
- **Auth & persistence**: Supabase migration (7 tables, owner-only RLS, profile-creation trigger with revoked public execute). Signed-in users get persisted conversations/history/approvals/usage; guests unsaved.
- Status endpoint reports live vs simulated truthfully without leaking key values.
- User constraints: don't remove files or replace the project; don't rebuild the app — make only targeted changes for Gemini compatibility.
- **Environment config lesson**: Bolt *secrets* only reach database server functions, not the Next.js server process — API keys must be a project **environment variable** (`.env`/`.env.local`), not a secret. App reads exactly `GEMINI_API_KEY`.
- `.gitignore` created from scratch covering dependencies, build output, all `.env*`. `.env.local` exists in project root; user pastes the key themselves — never request, insert, or display key values.
- Gemini activation: report exact variable name + explicit user approval before activation; never print key values.

## Open questions & assumptions

- Gemini migration to Interactions API + `gemini-3.8-flash` passes build, but no live reply verified yet — user must send a test message; if Google returns another error, adjust adapter.
- Optional `GEMINI_MODEL` override — user hasn't chosen a different model (default now `gemini-3.8-flash`).
- Optional free-tier search key for broader research coverage — not requested yet.
- Approvals/Pro plan remain simulated; making them functional is undecided.