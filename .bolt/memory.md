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
- Friendly, polite error message in chat when AI providers fail — no raw errors shown to users; pattern extended to HTML-error-page and upstream-parse failures ("AI engine is busy, please try again").

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase (client + SSR helper), Zod.
- **AI engine**: provider-independent with swappable adapters (OpenAI + Gemini registered; demo fallback when no provider key). Keys only via server environment, never in code/frontend/GitHub.
- **Gemini adapter (migrated)**: Google Interactions API (`POST /v1beta/interactions`), model `gemini-3.8-flash`. Stateless mode (`store: false`), history as input steps (last 8 turns), system prompt via `system_instruction`, key header `x-goog-api-key`. Direct-fetch, server-side only; `@google/genai` SDK deliberately not installed.
- **Reliability layer (added)**: retries with exponential backoff (max 2 retries, ~0.8s then ~1.6s) for temporary errors only (429 rate limit + 5xx incl. 503). Other 4xx (invalid key, malformed request) fail immediately — never retried or fallen back. Fallback model: `gemini-3.5-flash-lite` (verified free-tier, ~500 req/day) used only when primary is unavailable after retries. Same key, same server-side path. Users informed fallback may give slightly simpler answers; free-tier daily quotas still apply.
- **HTML-instead-of-JSON bug (fixed)**: frontend parsed every API response with bare `response.json()`; slow Gemini + long retry chains could exceed the preview proxy's timeout, which returned an HTML error page → "Unexpected token '<'" crash. Fixes: (1) frontend checks content type / parses defensively before JSON parse (chat, research, sign-in paths), surfaces friendly retry message; (2) per-attempt 25s timeout on Gemini calls, whole retry+fallback chain capped ~70s so app always responds in time and as JSON; (3) upstream HTML responses (Google under load) treated as retryable failure.
- **Research**: keyless Wikipedia lookups live; auto-upgrades if a free-tier search key is added; citations never fabricated.
- **Auth & persistence**: Supabase migration (7 tables, owner-only RLS, profile-creation trigger with revoked public execute). Signed-in users get persisted conversations/history/approvals/usage; guests unsaved — both preserved through all changes.
- Status endpoint reports live vs simulated truthfully without leaking key values.
- User constraints: don't remove files or replace the project; don't rebuild the app — targeted changes only.
- **Environment config lesson**: Bolt *secrets* only reach database server functions, not the Next.js server process — API keys must be a project **environment variable** (`.env`/`.env.local`), not a secret. App reads exactly `GEMINI_API_KEY`.
- `.gitignore` covers dependencies, build output, all `.env*`. `.env.local` in project root; user pastes the key themselves — never request, insert, or display key values.
- Gemini activation: report exact variable name + explicit user approval before activation; never print key values.
- **Logging rule**: server-side error logging logs status + trimmed message only — never API keys or conversation contents.

## Open questions & assumptions

- Retry/fallback logic passes build; retry and timeout paths (including the HTML-page fix) need live verification — user should send several consecutive messages to confirm.
- Optional `GEMINI_MODEL` override — user hasn't chosen a different model (default `gemini-3.8-flash`).
- Optional free-tier search key for broader research coverage — not requested yet.
- Approvals/Pro plan remain simulated; making them functional is undecided.