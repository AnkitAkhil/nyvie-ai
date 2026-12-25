# Project memory

## Product intent & audience

- NYVIE AI v0.2 — existing Next.js project imported from GitHub (AnkitAkhil/nyvie-ai) into `nyvie-ai-mvp` workspace; goal is to launch/preserve, not rebuild.
- Core features: workspace chat with AI, task history, approval center, plans/usage views, starter prompts, free-plan message counter, approval preview.
- Two AI endpoints plus a home page route.

## Brand personality & voice

- Not yet established from this turn.

## Visual design & UX direction

- Dark UI throughout — must be preserved as-is.
- Four main views: chat workspace, task history, approvals, plans/usage.

## Decisions, constraints & rationale

- Stack: Next.js 15, React 19, Supabase client library, Zod validation.
- App files were moved from `nyvie-ai-mvp` to the workspace root so the preview can run it.
- Fixed a single build error: explicit type annotation added to the Supabase server helper (typing mismatch with installed `@supabase/ssr` version). No other code changed.
- Runs in demo mode by design: chat replies with a demo message until an OpenAI API key is provided via server environment (never store keys in code or memory).
- User constraint: do not remove files or replace the project.

## Open questions & assumptions

- Supabase schema not yet connected — chat history and tasks are not persisted yet (per project roadmap).
- Live AI responses pending an OpenAI API key in the server environment.
- User may want Supabase persistence and live AI next; not yet requested.