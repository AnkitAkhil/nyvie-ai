/*
# Lock down handle_new_user function

1. Purpose
- The `handle_new_user` trigger function is SECURITY DEFINER and was left with
  default PUBLIC execute access, so signed-out or signed-in users could call it
  directly through the Data API. It's only meant to run from the auth trigger.

2. Security changes
- Revoke EXECUTE from PUBLIC and anon on `public.handle_new_user()`.
- The auth trigger itself still runs (Postgres triggers don't need EXECUTE grants
  to the calling role — only to the role the function runs as, which is the
  table owner via SECURITY DEFINER).

3. Notes
- Idempotent: safe to re-run.
- No data changes.
*/

revoke execute on function public.handle_new_user() from public;
revoke execute on function public.handle_new_user() from anon;