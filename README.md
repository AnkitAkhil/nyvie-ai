# NYVIE AI v0.2 — Freemium / Dark UI

A responsive Next.js foundation for a public AI-agent product, built to a **zero-cost** requirement: every connected capability runs on free tiers or keyless public APIs, with paid services strictly disabled.

## What works right now (live)

- **Chat workspace** — dark UI, streaming-style typing indicator, starter prompts
- **Supabase authentication** — free email/password sign-up + sign-in, session-aware sidebar
- **Persistent storage** — conversations, messages, task history, approvals, and a usage ledger saved to Supabase (free tier) when signed in; guest use stays in-browser
- **Web research (keyless, free)** — the magnifier button in the composer runs real lookups against Wikipedia's public API; no account or key needed
- **Usage counter** — free-plan allowance enforced in the UI, backed by the usage ledger when signed in

## What's clearly labeled simulated

- **AI responses** fall back to a built-in demo engine when no AI provider key is configured. The topbar and composer chip show "Live AI" vs "Simulated responses" so nothing pretends to be a real model.
- **Approval center** records decisions (also persisted when signed in) but never executes external actions.
- **Pro plan / billing** — placeholders only. No billing provider, no payments, no auto-charges. Nothing will ever be purchased without explicit approval.

## Provider-independent AI engine

All AI calls go through a small provider interface (`lib/ai/`):

- `types.ts` — the `AIProvider` contract
- `openai-provider.ts` — OpenAI adapter (active only when `OPENAI_API_KEY` is set server-side)
- `demo-provider.ts` — zero-credential fallback
- `index.ts` — registry; first configured provider wins, demo otherwise

To switch or add a free-tier provider (OpenRouter, Groq, etc.), implement the interface and add one line to the registry — no other code changes. Keys come only from server environment variables, never code, never the frontend, never committed.

## Web research

`lib/research/index.ts` tries, in order:

1. A configured free-tier search provider (`SEARCH_API_KEY` server-side, e.g. Tavily free tier) if present
2. Wikipedia's keyless public API (default, zero cost)

Results are always real data; the response labels which mode produced them. No search results are ever fabricated.

## Supabase

Schema lives in `supabase/schema.sql` (also applied via migration). Tables: profiles, conversations, messages, agent_tasks, action_approvals, user_memory, usage_ledger — all with row-level security, owner-scoped policies, and least-privilege grants. A trigger creates a profile automatically for each new account. The client only ever holds the public anon key; secrets stay server-side.

## Run locally

Requirements: Node.js 20.9+ and npm.

```bash
npm install
```

Optional server environment variables (all free-tier, none required):

- `OPENAI_API_KEY` / `OPENAI_MODEL` — live AI responses (paid service: requires explicit approval before use)
- `SEARCH_API_KEY` — broader web search via a free-tier provider

```bash
npm run dev
```

Open http://localhost:3000.

## Security requirements before public launch

- Add rate limits, bot/abuse prevention, and audit logs on the auth and agent routes.
- Build approvals as server-side, expiring, single-use records bound to exact tool arguments.
- Require explicit confirmation before send/publish/purchase/delete/account-change operations.
- Add billing provider webhooks and server-side entitlement checks if a paid plan is ever approved.
- Complete a security review, privacy policy, terms, and data deletion/export flow before worldwide public release.

## Next milestones

1. User-selectable AI provider settings UI.
2. Server-side task orchestrator with typed tools, allowlists, approval tokens, audit events.
3. Full-file web research with citations inside chat replies.
4. User-controlled memory and scheduled jobs (schema already in place).
5. Expo Android/iOS clients against the same API.
