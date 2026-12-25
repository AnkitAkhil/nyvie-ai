/*
# NYVIE AI v0.2 — full starter schema (profiles, chats, tasks, approvals, memory, usage)

1. New Tables
- `profiles` — per-user profile (display name, plan). Row keyed by auth user id.
- `conversations` — one row per chat session (title, owner).
- `messages` — chat messages, role user|assistant, 20k char cap, belongs to a conversation.
- `agent_tasks` — task history rows (title, status, plan steps, result).
- `action_approvals` — approval-queue records (action type, payload, risk, status, expiry).
- `user_memory` — key/value memory per user (jsonb value, source).
- `usage_ledger` — append-only usage rows (feature, units, period month).

2. Security
- RLS enabled on all seven tables.
- Owner-scoped policies (auth.uid()) for authenticated role, split per verb (select/insert/update/delete) — no FOR ALL.
- usage_ledger is append-only for users: select + insert only (no update/delete).
- service_role granted full access (bypasses RLS but still needs grants) for future edge functions.
- Profile auto-creation trigger on new auth users (security definer, pinned search_path).

3. Grants
- authenticated granted the minimum CRUD each table's policies allow.
- service_role granted full CRUD on all tables.

4. Notes
- Safe to re-run: IF NOT EXISTS on tables, DROP POLICY IF EXISTS before each CREATE POLICY.
- No columns dropped, no data destroyed.
*/

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);

create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  title text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled')),
  plan jsonb not null default '[]'::jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.action_approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid references public.agent_tasks(id) on delete cascade,
  action_type text not null,
  action_payload jsonb not null,
  risk_summary text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'expired', 'executed')),
  expires_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.user_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  memory_key text not null,
  memory_value jsonb not null,
  source text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, memory_key)
);

create table if not exists public.usage_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  feature text not null,
  units integer not null default 1 check (units > 0),
  period_start date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now()
);

-- Indexes for common lookups
create index if not exists idx_conversations_user on public.conversations(user_id);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at);
create index if not exists idx_agent_tasks_user on public.agent_tasks(user_id, created_at);
create index if not exists idx_action_approvals_user on public.action_approvals(user_id, status);
create index if not exists idx_user_memory_user on public.user_memory(user_id);
create index if not exists idx_usage_ledger_user_period on public.usage_ledger(user_id, period_start);

-- Row level security on every table
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.action_approvals enable row level security;
alter table public.user_memory enable row level security;
alter table public.usage_ledger enable row level security;

-- Profiles: owner-only, keyed by id
drop policy if exists "profile_select_own" on public.profiles;
create policy "profile_select_own" on public.profiles for select to authenticated using (auth.uid() = id);

drop policy if exists "profile_insert_own" on public.profiles;
create policy "profile_insert_own" on public.profiles for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profile_update_own" on public.profiles;
create policy "profile_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profile_delete_own" on public.profiles;
create policy "profile_delete_own" on public.profiles for delete to authenticated using (auth.uid() = id);

-- Conversations
drop policy if exists "conversation_select_own" on public.conversations;
create policy "conversation_select_own" on public.conversations for select to authenticated using (auth.uid() = user_id);

drop policy if exists "conversation_insert_own" on public.conversations;
create policy "conversation_insert_own" on public.conversations for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "conversation_update_own" on public.conversations;
create policy "conversation_update_own" on public.conversations for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "conversation_delete_own" on public.conversations;
create policy "conversation_delete_own" on public.conversations for delete to authenticated using (auth.uid() = user_id);

-- Messages
drop policy if exists "message_select_own" on public.messages;
create policy "message_select_own" on public.messages for select to authenticated using (auth.uid() = user_id);

drop policy if exists "message_insert_own" on public.messages;
create policy "message_insert_own" on public.messages for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "message_update_own" on public.messages;
create policy "message_update_own" on public.messages for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "message_delete_own" on public.messages;
create policy "message_delete_own" on public.messages for delete to authenticated using (auth.uid() = user_id);

-- Agent tasks
drop policy if exists "task_select_own" on public.agent_tasks;
create policy "task_select_own" on public.agent_tasks for select to authenticated using (auth.uid() = user_id);

drop policy if exists "task_insert_own" on public.agent_tasks;
create policy "task_insert_own" on public.agent_tasks for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "task_update_own" on public.agent_tasks;
create policy "task_update_own" on public.agent_tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "task_delete_own" on public.agent_tasks;
create policy "task_delete_own" on public.agent_tasks for delete to authenticated using (auth.uid() = user_id);

-- Approvals
drop policy if exists "approval_select_own" on public.action_approvals;
create policy "approval_select_own" on public.action_approvals for select to authenticated using (auth.uid() = user_id);

drop policy if exists "approval_insert_own" on public.action_approvals;
create policy "approval_insert_own" on public.action_approvals for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "approval_update_own" on public.action_approvals;
create policy "approval_update_own" on public.action_approvals for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "approval_delete_own" on public.action_approvals;
create policy "approval_delete_own" on public.action_approvals for delete to authenticated using (auth.uid() = user_id);

-- Memory
drop policy if exists "memory_select_own" on public.user_memory;
create policy "memory_select_own" on public.user_memory for select to authenticated using (auth.uid() = user_id);

drop policy if exists "memory_insert_own" on public.user_memory;
create policy "memory_insert_own" on public.user_memory for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "memory_update_own" on public.user_memory;
create policy "memory_update_own" on public.user_memory for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "memory_delete_own" on public.user_memory;
create policy "memory_delete_own" on public.user_memory for delete to authenticated using (auth.uid() = user_id);

-- Usage ledger: append-only for users (select + insert only)
drop policy if exists "usage_select_own" on public.usage_ledger;
create policy "usage_select_own" on public.usage_ledger for select to authenticated using (auth.uid() = user_id);

drop policy if exists "usage_insert_own" on public.usage_ledger;
create policy "usage_insert_own" on public.usage_ledger for insert to authenticated with check (auth.uid() = user_id);

-- Grants: minimum CRUD matching the policies
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert, update, delete on public.agent_tasks to authenticated;
grant select, insert, update, delete on public.action_approvals to authenticated;
grant select, insert, update, delete on public.user_memory to authenticated;
grant select, insert on public.usage_ledger to authenticated;

-- service_role full access for edge functions (bypasses RLS, still needs grants)
grant select, insert, update, delete on all tables in schema public to service_role;

-- Profile auto-creation on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();