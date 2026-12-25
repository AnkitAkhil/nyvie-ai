# NYVIE AI v0.2 — Freemium / Dark UI

A responsive Next.js foundation for a public AI-agent product.

## What's new in v0.2
- Dark premium visual identity
- Freemium plan and usage interface (pricing/limits are placeholders)
- Task history view
- Approval center with approve/reject preview controls
- Zod request validation
- Supabase server client helper
- PostgreSQL schema with row-level security for profiles, conversations, messages, tasks, approvals, memory, and usage ledger
- Updated agent API route and safety boundaries

## Important implementation status
This is a development starter, not a deployed production service.
- Chat works in demo mode without credentials; live model responses require a server-side OpenAI API key.
- Task history, plan selection, usage counter, and approval queue are currently in browser memory only.
- Approval preview records a decision in the UI; it does not execute external actions.
- Supabase schema is supplied but not connected to the UI yet.
- No billing or payment processing is active.
- Browser automation, live web research, file uploads, native mobile apps, and background workers are not yet implemented.

## Run locally
Requirements: Node.js 20.9+ and npm.

```bash
npm install
cp .env.example .env.local
```

Set `OPENAI_API_KEY` in `.env.local` to enable live AI responses. To prepare Supabase, create a project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then run `supabase/schema.sql` in the Supabase SQL editor.

```bash
npm run dev
```

Open http://localhost:3000.

## Freemium design
The UI currently shows a free tier and a Pro preview. All quotas and prices are placeholders. Before launch, enforce limits on the server using authenticated user IDs and a transactional usage ledger. Never rely on browser-side counters for billing or quota enforcement.

## Security requirements before public launch
- Add Supabase Auth and server-side session validation to every private API route.
- Use RLS and test cross-account access isolation.
- Keep provider secrets server-side; never use `NEXT_PUBLIC_` for secret keys.
- Add rate limits, bot/abuse prevention, input/output limits, and audit logs.
- Build approvals as server-side, expiring, single-use records bound to exact tool arguments.
- Require explicit confirmation before send/publish/purchase/delete/account-change operations.
- Execute browser tools in isolated short-lived containers with domain restrictions.
- Add billing provider webhooks and server-side entitlement checks.
- Complete security review, privacy policy, terms, data deletion/export, and incident response before worldwide public release.

## Next milestones
1. Connect Supabase Auth and persistent conversations.
2. Add a server-side task orchestrator and durable worker queue.
3. Implement typed tools, allowlists, approval tokens, and audit events.
4. Add web search/browser execution and file processing.
5. Add user-controlled memory and scheduled jobs.
6. Add subscription checkout, webhooks, and usage enforcement.
7. Build Expo Android/iOS clients against the same API.
