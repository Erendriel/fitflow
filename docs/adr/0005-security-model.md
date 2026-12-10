# ADR 0005: Security model (RLS, read-only catalog, per-user outbox)

**Status:** accepted · 2026-12-10

## Context
The app talks to Supabase directly with the public anon key; there is no custom API server. Any authorization that is not enforced in Postgres can be bypassed by calling PostgREST directly. The device can also be shared by several accounts.

## Decision
- **RLS on every table** ([`20261210035308_rls_and_grants.sql`](../../supabase/migrations/20261210035308_rls_and_grants.sql)). `auth.uid()` is wrapped in `(select ...)` so it is evaluated once per statement.
- **Grants narrowed on top of RLS.** Supabase's default privileges are revoked from `anon` and `authenticated`, then only what is needed is granted back. `anon` gets nothing in `public`.
- **Catalog is read-only.** `exercises`, `workout_plans`, `plan_sessions`, `plan_session_exercises`: `select` for `authenticated`, no write grant.
- **User tables are owner-only.** `user_preferences`, `plan_assignments`, `workout_sessions`, `user_favorites`, `user_achievements`: select/insert/update/delete require `user_id = auth.uid()`; `user_id` defaults to `auth.uid()`. `profiles`: select and update own row only; rows are created by the `handle_new_user` security-definer trigger on `auth.users`, whose execute right is revoked from client roles. `session_exercises` is checked through its parent `workout_sessions` row.
- **`assign_plan(p_plan_id)` is `security invoker`** ([`20261210040653_assign_plan.sql`](../../supabase/migrations/20261210040653_assign_plan.sql)), so RLS still applies inside it. It rejects anonymous callers (`42501`), locks the caller's profile row to serialize concurrent calls, returns the existing row if that plan is already active, otherwise ends the active assignment and inserts the new one. A partial unique index guarantees at most one active assignment per user. Execute is granted to `authenticated` only.
- **pgTAP tests** in [`supabase/tests/`](../../supabase/tests) cover schema and catalog grants, cross-user isolation on every user table, constraints, and `assign_plan` (85 assertions).
- **Per-user outbox scoping.** Outbox rows carry `user_id` (SQLite migration 4 in [`schema.ts`](../../src/infrastructure/db/schema.ts)); `flushOutbox` only sends rows of the signed-in user. Without this, a session queued by account A could be pushed after account B signs in on the same phone and fail RLS forever or, worse, be attributed to B. The persisted workout player also refuses to resume another user's session.

## Consequences
- Authorization lives in one place (Postgres) and is tested there, not in the client.
- Catalog changes require a migration or seed change; there is no admin UI.
- Integration tests ([`*.integration.test.ts`](../../src/infrastructure/repositories)) additionally check cross-user reads and writes through the real API.
- Queued rows from a signed-out account stay on the device until that account signs in again.
