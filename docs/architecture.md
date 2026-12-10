# FitFlow: architecture

Status: **accepted**. Proposed 2026-12-09, implemented through 2026-12-10. See §10 for where the build differs from this proposal.

## 1. Spec review: deviations and gaps

| # | Spec | Proposal | Why |
|---|---|---|---|
| 1 | `app/` at repo root | `src/app/` | Expo SDK 58 default; keeps all source under `src/`. Same router, same behavior. |
| 2 | Entities list has no table for plan sessions | Add `plan_sessions` and `plan_session_exercises` | "Sessions" and "exercises per session" need their own rows for FKs, ordering and per-exercise sets/reps. jsonb would lose referential integrity. |
| 3 | Achievements | Definitions live in code; only unlocks are stored (`user_achievements`) | Five static rules; a table of definitions adds migrations without value. |
| 4 | Estimated calories | Skip in MVP, or add optional body weight to onboarding | A MET-based estimate needs body weight. Without it, any number would be made up. |
| 5 | Supabase session in SecureStore | SecureStore holds an encryption key; the encrypted session lives in `expo-sqlite/kv-store` | SecureStore values can exceed the platform size limit with Supabase sessions. To verify in Phase 2 whether `expo-crypto` offers AES in SDK 58; otherwise `aes-js` (the pattern in Supabase's docs). |
| 6 | E2E in CI | Maestro runs locally / EAS Workflows; GitHub Actions runs typecheck, lint, unit, integration (local Supabase in Docker) and `expo export` as build validation | Android emulators on GitHub runners are slow and flaky; EAS has first-class Maestro support. |

## 2. Architecture

```
src/
  app/                      # routes only (Expo Router)
  core/                     # framework-free domain: types, Result/errors, date utils (local day)
  features/
    auth/                   # screens' components, hooks, zod schemas
    onboarding/             # step components, draft store (zustand), schemas
    recommendation/         # pure engine + tests (no React, no IO)
    workouts/               # plan + session details, plan assignment
    exercises/              # library, filters (pure), favorites
    workout-player/         # state machine + timer math (pure), store, player UI
    progress/               # stats, streaks, achievements (pure), charts
    profile/
  shared/
    components/             # Button, Card, Text, TextField, Chip, Skeleton, EmptyState, ErrorState, ProgressRing, StatTile...
    layouts/                # Screen (safe area + scroll + keyboard), FormLayout
    theme/                  # tokens: colors, spacing, radius, typography, motion
  infrastructure/
    supabase/               # client, auth storage adapter, generated DB types
    db/                     # SQLite migrations, kv
    repositories/           # one module per aggregate; hides Supabase + SQLite
    sync/                   # outbox + flush on reconnect
supabase/
  migrations/  seed.sql  tests/ (pgTAP RLS tests)
.maestro/                   # E2E flows
```

Rules, applied:
- **Pure logic** (engine, state machine, timer, streaks, achievements, filters) is plain TypeScript with no React and no IO, 100% unit-testable.
- **Repositories** are function modules, not classes. Example: `exerciseRepository.list(filters)` reads Supabase, writes the SQLite cache, and falls back to the cache when offline.
- **TanStack Query** owns everything that comes from a repository. **Zustand** only owns client state that is not server data: the active workout player and the onboarding draft. Both are persisted to `expo-sqlite/kv-store` so an app kill does not lose them.
- **Zod** validates forms (with React Hook Form) and every row coming from Supabase or SQLite at the repository boundary.

## 3. Key flows

**Workout player.** The state machine is `not_started → in_progress ⇄ paused → completed | cancelled`, and both end states are terminal. Inside `in_progress` the current step is `{exerciseIndex, phase: 'work' | 'rest'}`. Transitions are a pure reducer that rejects invalid events (for example `pause` while `paused`, or anything after `completed`).

**Timer.** No incrementing counter. It stores `phaseStartedAt` and `pausedMs`, and computes `elapsed = now - phaseStartedAt - pausedMs`. A 250 ms interval only triggers re-renders. On `AppState` → active it recomputes, so background time counts correctly.

**No duplicate saves.** The session UUID is created on the client when the workout starts, and the save is an upsert on `id`. Retries, double taps and the outbox can all repeat the request safely. The `completed` state is terminal, so the UI cannot submit twice.

**Offline.**
- Catalog reads are cached in SQLite.
- Completed sessions are written to SQLite plus the outbox in one transaction, then flushed in order when connectivity returns (already built: `outbox.ts`, with tests).
- Last-write-wins per row. Sessions are append-only, so there is nothing to merge.

**Statistics.** Calculated from sessions in local SQLite, which include sessions not yet synced. Streaks use the user's **local calendar day**.

## 4. Database (Supabase Postgres)

```
auth.users 1─1 profiles(id PK=FK auth.users, name, age, created_at, updated_at)       -- created by trigger on sign-up
profiles   1─1 user_preferences(user_id PK/FK, goal, level, days_per_week 1-7, session_minutes, location, equipment[] , onboarded_at)
exercises(id, slug unique, name, description, instructions[], tips[], category, muscle_groups[], difficulty, equipment[], image_url, video_url?, default_reps?, default_seconds?)  -- CHECK: reps xor seconds
workout_plans(id, name, description, goal, level, weeks, sessions_per_week, location, equipment[])
workout_plans 1─N plan_sessions(id, plan_id, position, name, est_minutes)
plan_sessions 1─N plan_session_exercises(id, plan_session_id, exercise_id → exercises, position, sets, reps?, seconds?, rest_seconds)
profiles 1─N plan_assignments(id, user_id, plan_id, started_on, ended_on?)   -- partial unique index: one active per user
profiles 1─N workout_sessions(id client-UUID, user_id, plan_session_id?, status completed|cancelled, started_at, ended_at, active_seconds, created_at)
workout_sessions 1─N session_exercises(id, session_id, exercise_id, position, sets_done, reps_done?, seconds_done?, skipped)
user_favorites(user_id, exercise_id) PK both
user_achievements(user_id, code, unlocked_at) PK (user_id, code)
```
- Enums as Postgres `CHECK` or enum types. All ids `uuid`, `created_at/updated_at timestamptz` with an `updated_at` trigger.
- Indexes: `workout_sessions(user_id, started_at desc)`, `session_exercises(session_id)`, `plan_session_exercises(plan_session_id, position)`, GIN on `exercises(equipment)`.
- **RLS:**
  - Catalog tables (`exercises`, `workout_plans`, `plan_sessions`, `plan_session_exercises`): `select` for `authenticated`, no writes from the client.
  - User tables: every operation requires `user_id = auth.uid()`.
  - `session_exercises`: access through `exists (select 1 from workout_sessions s where s.id = session_id and s.user_id = auth.uid())`.
  - Covered by pgTAP tests (`supabase test db`).

## 5. Recommendation engine

`recommend(prefs, plans): Recommendation` is pure and deterministic.
1. **Hard filter:** the plan's required equipment ⊆ the user's equipment, and the plan's location matches (a `home` plan is allowed for gym users).
2. **Score:**
   - goal match: +40
   - level: exact +30, one level away +10
   - |sessions_per_week − days|: −8 per day of difference
   - |est_minutes − session_minutes|: −1 per 5 min
3. **Pick:** highest score; ties go to the lowest id, for determinism.
4. **Fallback:** if nothing passes the filter, use the bodyweight "general fitness" plan for the user's level, plus a `reason` the UI shows.

Table-driven unit tests cover every goal × level, plus the fallback case.

## 6. Navigation

```
src/app/_layout.tsx           providers; Stack with Stack.Protected guards
  (auth)/   sign-in, sign-up, forgot-password, reset-password     guard: no session
  (onboarding)/ [step]                                            guard: session && !onboarded
  (app)/                                                          guard: session && onboarded
    (tabs)/ home, workouts, progress, profile
    plan-session/[id]       workout details
    exercise/[id]           exercise details
    player/[sessionId]      fullScreenModal, swipe-to-dismiss off, confirm on cancel
    summary/[sessionId]
    profile/edit
```
The Workouts tab has a segmented control: **My plan | Library**, so the library does not need a fifth tab. Password recovery uses the deep link `fitflow://reset-password`.

## 7. Design system

- **Theme:** dark only (`userInterfaceStyle: dark`). Spec palette as tokens: `bg #101210`, `surface #1B1F1B`, `primary #C5F36B`, `secondary #8DAB54`, `text #F5F7F2`, `textMuted #92988E`, `error #FF6868`, `success #8DDC91`. Plus `surfaceRaised` and `border`, derived from surface.
- **Contrast:**
  - `textMuted` is 6.4:1 on `bg` and 5.7:1 on `surface`, so it passes AA for body text.
  - Text on primary buttons is dark `#101210` on `#C5F36B` (14.7:1), never white.
- **Tokens:**
  - Spacing on a 4 pt scale: 4, 8, 12, 16, 24, 32, 48.
  - Radius: 10 for controls, 16 for cards, 28 for sheets, pill.
  - Typography: one display face (proposal: Space Grotesk for numbers and titles), system font for body. Scale 34 / 28 / 22 / 17 / 15 / 13.
- **Motion and feedback:** Reanimated, 200–300 ms ease-out, and reduced-motion respected. Haptics: light on selection, success on set or workout complete, warning on cancel.
- **Components:** Button, IconButton, Text, Card, TextField, Chip, SegmentedControl, Skeleton, EmptyState, ErrorState, ProgressRing, StatTile, Badge, Screen.
- **Images:** exercise photos must come from openly licensed sources (Unsplash or Pexels license), with credits listed in the README.

## 8. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Supabase session too big for SecureStore | Auth breaks on Android | Encrypted kv pattern (§1 #5) |
| Timer while app is backgrounded/killed | Wrong times, lost session | Timestamp math; player state persisted; optional local notification at rest end (expo-notifications, later) |
| Deep links for password reset | Do not work in Expo Go | Use a development build from Phase 2 |
| Maestro needs Java 17+ (this machine has 11) | E2E can't run locally | Install JDK 17 for Maestro only, or run on EAS Workflows |
| Exercise image licensing | Portfolio legal risk | Only openly licensed photos, with credits |
| Streaks across time zones | Off-by-one days | Local-day math in `core/date`, tested around midnight and DST |
| Offline catalog freshness | Stale plans | Cache with `fetched_at`; refetch when online; catalog is read-only for users |
| Scope (8 phases) | Half-finished MVP | Each phase ends green (typecheck, lint, tests) and is committed; player and offline are the priority |
| Name "FitFlow" may already be used by other apps | Store listing conflict | Fine for a portfolio; rename before publishing to stores |

## 9. Roadmap

| Phase | Deliverable | Done when |
|---|---|---|
| 1 | Rename to fitflow, tokens, shared components, route groups, dark theme | All routes navigable, component tests pass |
| 2 | Supabase local (Docker) + migrations + RLS + seed + auth (4 screens) | pgTAP RLS tests pass; sign up, sign in, sign out and reset work on a dev build |
| 3 | Onboarding (RHF + Zod), preferences, recommendation engine, assignment | Engine tests pass; onboarding persists and assigns a plan |
| 4 | Exercise library, filters, details, favorites, plan/session details | Filter tests; works offline from cache |
| 5 | Player: state machine, timer, summary, idempotent save | Machine + timer tests; background/foreground verified on device |
| 6 | Progress, streaks, weekly goal, achievements, charts | Stats tests with fixed fixtures |
| 7 | Offline sync of sessions, error handling everywhere | Integration test: offline complete → reconnect → one row on server |
| 8 | Maestro flows, CI (typecheck, lint, unit, integration, export), EAS config, README, ADRs | CI green; README setup works from a clean clone |

**Agent plan:**
- Phases 1–2 run sequentially (foundation and shared contracts).
- Phases 3, 4 and 6 run in parallel. Each agent owns its `features/<x>` folder, and the repositories are already defined.
- Phase 5 (the player) gets its own agent with review from me.
- A QA agent writes the Maestro flows and the integration tests.
- A Supabase agent owns the migrations, RLS and pgTAP tests.

## 10. Implementation notes / deviations

What was actually built, where it differs from or adds to the proposal above:

- **Routes under `src/app/`** (§1 #1). Route groups `(auth)`, `(onboarding)`, `(app)/(tabs)`; the Workouts tab also hosts `change-plan`, and `profile/edit` lives inside the Profile tab stack. `reset-password` is a top-level route so the deep link works from any auth state.
- **`plan_sessions` and `plan_session_exercises`** tables exist as proposed (§1 #2), with `unique (…, position)` constraints that double as the lookup indexes.
- **`assign_plan(p_plan_id)` RPC** (not in the proposal): switches the active plan in one transaction, `security invoker` so RLS applies, idempotent when the plan is already active. See [ADR 0005](adr/0005-security-model.md).
- **Outbox is scoped per user.** SQLite migration 4 adds `outbox.user_id`; only the signed-in user's rows are flushed. The persisted player also refuses to resume another user's session.
- **Sessions are stored locally** in SQLite `workout_sessions` / `session_exercises` and are the source for history, stats, streaks and achievements. Server history is pulled once per launch (single page of up to 1000 rows).
- **Read-through SQLite cache** (`cache` table, `readThrough()`): network first, Zod-validated, cached copy on failure. Used for the catalog, active plan, plan sessions, preferences and favorites. No `fetched_at`-based staleness policy beyond "refetch when online".
- **Only sessions go through the outbox.** Favorites, preferences, plan assignment and achievement unlocks are online writes (favorites update optimistically and roll back on error).
- **No calories in the MVP** (§1 #4): no estimate is shown, and onboarding does not ask for body weight.
- **Encrypted session storage** (§1 #5): `expo-crypto` in SDK 58 provides AES-GCM, so `aes-js` was not needed. See [ADR 0004](adr/0004-encrypted-session-storage.md).
- **Recommendation engine** (§5) adds a safety rule (never more than one level above the user), location rules for outdoors users, and `full_gym` implying dumbbells and bands. See [ADR 0003](adr/0003-deterministic-recommendation-engine.md).
- **Player** (§3): the timer stores per-step pause time and catches up elapsed timed steps on foreground (`SYNC` event); `expo-keep-awake` keeps the screen on during an active workout; Android back asks for confirmation. See [ADR 0002](adr/0002-timestamp-based-workout-state-machine.md).
- **Achievements** are recomputed from local session history (deterministic unlock dates) and the five codes are pinned by a `CHECK` constraint on `user_achievements.code`.
