/*
# Lock down handle_new_user function (authenticated role)

1. Purpose
- Follow-up to the previous revoke: the `authenticated` role still held EXECUTE
  on `handle_new_user()`. This removes it so no end user can call the
  SECURITY DEFINER function directly through the Data API.

2. Security changes
- Revoke EXECUTE from authenticated on `public.handle_new_user()`.

3. Notes
- Idempotent; the auth trigger continues to work (triggers don't need role
  EXECUTE grants). No data changes.
*/

revoke execute on function public.handle_new_user() from authenticated;