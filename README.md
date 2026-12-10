# FitFlow

FitFlow is a dark-mode mobile fitness app built with Expo and Supabase. A short onboarding produces a recommended training plan, a guided player runs each workout set by set with timers and rests, and progress, streaks and achievements are computed from the user's history. It is offline-first: a workout can be completed and saved with no connection and syncs later.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Key engineering decisions](#key-engineering-decisions)
- [Folder structure](#folder-structure)
- [Database design](#database-design)
- [Getting started](#getting-started)
- [Testing](#testing)
- [CI/CD](#cicd)
- [Roadmap](#roadmap)
- [License](#license)

## Features

- **Auth:** sign up, sign in, sign out, forgot password, and password reset through the `fitflow://reset-password` deep link (PKCE).
- **Onboarding:** multi-step form (name and age, goal, level, days per week, session length, location, equipment) validated with React Hook Form and Zod; the draft survives an app restart.
- **Plan recommendation:** a deterministic engine picks one of 10 seeded plans and explains why. The plan can be changed later from Workouts or after editing the profile.
- **Workouts:** "My plan" with ordered sessions and session details, plus an exercise library (40 exercises) with search, category, difficulty, equipment and favorites filters.
- **Guided workout player:** timed and rep-based sets, rest periods, pause/resume, skip and previous exercise, haptic cues, screen kept awake, confirmation on Android back. A killed or backgrounded app resumes the same workout with correct times.
- **Workout summary** after each session, saved locally first and uploaded when online.
- **Progress:** totals, current and longest streak (local calendar days), weekly goal, weekly chart, history list and five achievements.
- **Profile:** view and edit profile and training preferences.
- **Offline:** catalog, active plan, preferences and favorites are served from a SQLite cache when the network is unavailable.

## Screenshots

The images below are placeholders: the files under `docs/screenshots/` have not been captured yet.

| Onboarding | Recommended plan | Home |
|---|---|---|
| ![Onboarding](docs/screenshots/onboarding.png) | ![Plan reveal](docs/screenshots/plan-reveal.png) | ![Home](docs/screenshots/home.png) |
| **Exercise library** | **Workout player** | **Progress** |
| ![Exercise library](docs/screenshots/library.png) | ![Workout player](docs/screenshots/player.png) | ![Progress](docs/screenshots/progress.png) |

## Technology stack

| Area | Choice | Why |
|---|---|---|
| Runtime | Expo SDK 58 (`expo ~58.1.2`), React Native 0.88, React 19.3 | Managed native builds (CNG), first-party modules, React Compiler enabled in `app.json` |
| Language | TypeScript ~6.0, strict | Types shared from the generated Supabase schema to the UI |
| Navigation | Expo Router ~58.0 (typed routes) | File-based routes in `src/app`, `Stack.Protected` guards for auth and onboarding |
| Server state | TanStack Query 5 | Caching, retries, invalidation for everything that comes from a repository |
| Client state | Zustand 5 (persisted) | Only the workout player and the onboarding draft |
| Forms and validation | React Hook Form 7 + Zod 4 | One schema for form validation and for rows read from Supabase/SQLite |
| Backend | Supabase (`@supabase/supabase-js` 2), Postgres with RLS | Auth + Postgres without a custom API server; authorization enforced in the database |
| Local storage | `expo-sqlite` (tables, outbox, cache, kv-store) | Offline source of truth for sessions, read-through cache, persisted stores |
| Secrets on device | `expo-secure-store` + `expo-crypto` (AES-GCM) | Encrypted auth session; only the key lives in Keychain/Keystore |
| UI | Reanimated 4, Gesture Handler 3, `react-native-svg`, `expo-image`, `expo-haptics`, Space Grotesk | Motion that respects reduced motion, charts and progress rings, haptic feedback |
| Device | `expo-keep-awake`, `expo-network` | Screen on during workouts; sync on reconnect |
| Testing | Jest 30 + `jest-expo`, React Native Testing Library 14, pgTAP, Maestro | Unit/component, integration against local Supabase, database tests, E2E |
| Tooling | ESLint 9 (`eslint-config-expo`), Supabase CLI 3 (devDependency), GitHub Actions, EAS | Lint, local database in Docker, CI, cloud builds |

## Architecture

```mermaid
flowchart TD
    subgraph UI["src/app (routes) + features/*/components"]
        Screens["Thin screens"]
    end
    subgraph State["features/*/hooks, store.ts"]
        Query["TanStack Query"]
        Zustand["Zustand: player, onboarding draft"]
    end
    subgraph Domain["features/*/services, src/core"]
        Pure["Pure logic: state machine, recommendation, stats, filters"]
    end
    subgraph Infra["src/infrastructure"]
        Repos["repositories/"]
        Sync["sync/: outbox flush + history pull"]
        SQLite[("SQLite: sessions, outbox, cache, kv")]
    end
    Supabase[("Supabase: Auth + Postgres with RLS")]

    Screens --> Query
    Screens --> Zustand
    Query --> Repos
    Zustand --> Pure
    Query --> Pure
    Repos --> SQLite
    Repos --> Supabase
    Sync --> SQLite
    Sync --> Supabase
```

Screens in `src/app` only compose feature components and hooks. Hooks read and write through **repositories** (`src/infrastructure/repositories`), the only code that touches Supabase or SQLite; every row is validated with Zod at that boundary. **TanStack Query** owns all repository data; **Zustand** only holds client state (the active workout and the onboarding draft), persisted to `expo-sqlite/kv-store`. Server reads use a **read-through SQLite cache**: network first, cached copy when the fetch fails. A finished workout is written to local SQLite tables and an **outbox** row in one transaction; the outbox is flushed in order when the device is online, and server history is pulled once per launch. Local sessions are the source for history, stats and achievements. On the server, **row level security** restricts every user table to `auth.uid()` and makes the catalog read-only. Details: [docs/architecture.md](docs/architecture.md).

## Key engineering decisions

| Decision | ADR |
|---|---|
| Offline-first storage: SQLite + outbox, read-through cache for server data | [0001](docs/adr/0001-offline-first-with-outbox.md) |
| Timestamp-based workout timer as a pure, validated state machine with catch-up of elapsed timed steps | [0002](docs/adr/0002-timestamp-based-workout-state-machine.md) |
| Deterministic recommendation engine: hard filters, weighted score, beginner safety rule, stable tie-break, fallback | [0003](docs/adr/0003-deterministic-recommendation-engine.md) |
| Encrypted auth session: AES-GCM key in SecureStore, sealed session in SQLite kv | [0004](docs/adr/0004-encrypted-session-storage.md) |
| Security model: RLS on every table, read-only catalog, `assign_plan` security-invoker RPC, pgTAP tests | [0005](docs/adr/0005-security-model.md) |
| Idempotent writes: client-generated UUIDs, `INSERT OR IGNORE` locally, upsert with `ignoreDuplicates` on the server | [0001](docs/adr/0001-offline-first-with-outbox.md), [0002](docs/adr/0002-timestamp-based-workout-state-machine.md) |
| Outbox scoped per user, so a shared phone never pushes one account's data under another | [0005](docs/adr/0005-security-model.md) |

## Folder structure

```
src/
  app/                    # Expo Router routes only
    (auth)/               # sign-in, sign-up, forgot-password
    (onboarding)/         # onboarding
    (app)/                # signed in + onboarded
      (tabs)/             # index (home), workouts, progress, profile
      exercise/[id]  plan-session/[id]  player/[sessionId]  summary/[sessionId]
    reset-password.tsx    # deep link target
  core/                   # framework-free: ids, local-day dates
  features/
    auth/  onboarding/  recommendation/  workouts/  exercises/
    workout-player/  progress/  profile/
      services/           # pure logic + *.test.ts
      components/ hooks/ schemas.ts store.ts
  infrastructure/
    supabase/             # client, encrypted storage adapter, generated types
    db/                   # SQLite migrations, read-through cache
    repositories/         # Supabase/SQLite access + *.integration.test.ts
    sync/                 # outbox, session sync provider
  shared/
    components/ layouts/ theme/
supabase/
  migrations/  tests/ (pgTAP)  seed.sql  IMAGE_CREDITS.md  config.jsonc
docs/
  architecture.md  adr/
.github/workflows/ci.yml
.maestro/                 # E2E flows
```

## Database design

```mermaid
erDiagram
    AUTH_USERS ||--|| profiles : "trigger creates"
    profiles ||--o| user_preferences : has
    profiles ||--o{ plan_assignments : has
    workout_plans ||--o{ plan_assignments : "assigned in"
    workout_plans ||--o{ plan_sessions : contains
    plan_sessions ||--o{ plan_session_exercises : contains
    exercises ||--o{ plan_session_exercises : "prescribed in"
    profiles ||--o{ workout_sessions : logs
    plan_sessions |o--o{ workout_sessions : "performed as"
    workout_sessions ||--o{ session_exercises : contains
    exercises ||--o{ session_exercises : "performed in"
    profiles ||--o{ user_favorites : has
    exercises ||--o{ user_favorites : "favorited in"
    profiles ||--o{ user_achievements : unlocks

    profiles {
        uuid id PK
        text name
        int age
    }
    user_preferences {
        uuid user_id PK
        fitness_goal goal
        experience_level level
        int days_per_week
        int session_minutes
        training_location location
        equipment_list equipment
    }
    exercises {
        uuid id PK
        text slug UK
        text name
        exercise_category category
        experience_level difficulty
        equipment_list equipment
        int default_reps
        int default_seconds
        text image_url
    }
    workout_plans {
        uuid id PK
        text name
        fitness_goal goal
        experience_level level
        int weeks
        int sessions_per_week
        training_location location
    }
    plan_sessions {
        uuid id PK
        uuid plan_id FK
        int position
        int est_minutes
    }
    plan_session_exercises {
        uuid id PK
        uuid plan_session_id FK
        uuid exercise_id FK
        int position
        int sets
        int reps
        int seconds
        int rest_seconds
    }
    plan_assignments {
        uuid id PK
        uuid user_id FK
        uuid plan_id FK
        date started_on
        date ended_on
    }
    workout_sessions {
        uuid id PK
        uuid user_id FK
        uuid plan_session_id FK
        session_status status
        timestamptz started_at
        timestamptz ended_at
        int active_seconds
    }
    session_exercises {
        uuid id PK
        uuid session_id FK
        uuid exercise_id FK
        int position
        int sets_done
        int reps_done
        int seconds_done
        boolean skipped
    }
    user_favorites {
        uuid user_id PK
        uuid exercise_id PK
    }
    user_achievements {
        uuid user_id PK
        text code PK
        timestamptz unlocked_at
    }
```

Every table also has `created_at` / `updated_at` (maintained by a trigger). Notable constraints: reps XOR seconds on exercises and plan exercises; at most one active plan assignment per user (partial unique index on `ended_on is null`); achievement codes pinned by a `CHECK`.

**Row level security** ([migration](supabase/migrations/20261210035308_rls_and_grants.sql)):

- RLS is enabled on all 11 tables, and default grants are narrowed: `anon` has no table access.
- Catalog (`exercises`, `workout_plans`, `plan_sessions`, `plan_session_exercises`): `select` for authenticated users, no writes.
- User tables: every operation requires `user_id = auth.uid()`; `session_exercises` is checked through its parent session; `profiles` allows select/update of the own row (rows are created by the sign-up trigger).
- `assign_plan(p_plan_id)` switches the active plan atomically as `security invoker`, so RLS still applies.

## Getting started

### Prerequisites

- **Node 22** (`.nvmrc` pins 22.24.0; `package.json` requires `>=22.13`). With nvm: `nvm use`.
- **Docker**, for the local Supabase stack.
- **Supabase CLI**: installed as a devDependency, run with `npx supabase`.
- A device or emulator: Android Studio (Android emulator) or Xcode (iOS simulator, macOS only), or EAS to build in the cloud.
- **Use a development build, not Expo Go.** Expo Go only ships its bundled native modules, and the `fitflow://` scheme used by password-reset links needs the app's own build. Build locally with `npx expo run:android` / `npx expo run:ios`, or with EAS (see [CI/CD](#cicd)).

### Installation

```bash
git clone <repo-url> fitflow && cd fitflow
nvm use
npm ci
cp .env.example .env
```

### Environment variables

Defined in [`.env.example`](.env.example). `EXPO_PUBLIC_*` values are bundled into the app, so only public keys belong here.

| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | yes | Supabase API URL. Local default: `http://127.0.0.1:54321` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase publishable/anon key. Validated at startup with Zod |

### Running locally

```bash
npx supabase start            # Postgres, Auth and API in Docker; applies migrations and seed.sql
npx supabase status -o env    # copy API_URL and PUBLISHABLE_KEY (or ANON_KEY) into .env
npx expo start                # then open the development build on a device or emulator
```

`npx supabase db reset` re-applies all migrations and the seed (40 exercises, 10 plans, 34 plan sessions).

**Android emulator:** `127.0.0.1` points at the emulator itself. Set `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321` to reach Supabase on the host. On a physical device, use the host's LAN IP.

## Testing

| Suite | Command | Current count |
|---|---|---|
| Unit + component (Jest, `jest-expo`) | `npm test` | 291 tests in 25 suites |
| Integration (Jest in Node, real local Supabase) | see below | 15 tests in 5 suites |
| Database (pgTAP) | `npx supabase test db` | 85 assertions in 4 files |
| E2E (Maestro) | see `.maestro/` | flows run on a development build |

- **Unit and component tests** sit next to the code (`*.test.ts`, `__tests__/*.test.tsx`): state machine, timer clock, recommendation engine, stats, streaks, achievements, filters, outbox, cache, schemas and shared components.
- **Integration tests** (`src/infrastructure/repositories/*.integration.test.ts`) hit the local Supabase API: sign-up and profile trigger, cross-user isolation, idempotent session replay, idempotent favorites, plan assignment and offline cache. They need the stack running:

  ```bash
  npx supabase start
  set -a; . ./.env; set +a
  SUPABASE_URL=$EXPO_PUBLIC_SUPABASE_URL SUPABASE_ANON_KEY=$EXPO_PUBLIC_SUPABASE_ANON_KEY npm run test:integration
  ```

- **pgTAP tests** (`supabase/tests/`) cover schema and grants, RLS on every user table, constraints, and `assign_plan`.
- **E2E:** Maestro flows live in `.maestro/`; follow the README in that folder to run them against a development build. Maestro requires Java 17+.

Before pushing: `npm run typecheck`, `npx expo lint`, `npm test`.

## CI/CD

GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)) runs on pushes to `main` and on pull requests, cancelling superseded runs:

| Job | Steps |
|---|---|
| `check` | `npm ci`, `npm run typecheck`, `npx expo lint`, `npm test -- --ci`, then `npx expo export` for Android and iOS as build validation (the JS bundle must compile) |
| `database` | `npm ci`, `npx supabase start` (Docker on the runner), `npx supabase test db`, then the integration suite with keys from `npx supabase status -o env` |

Native builds use EAS; build profiles live in `eas.json`. By design, Maestro flows run locally or on EAS rather than on GitHub runners, where Android emulators are slow and flaky ([architecture.md §1](docs/architecture.md#1-spec-review-deviations-and-gaps)).

## Roadmap

Next steps:

- **Nutrition coach module.**
- **Push notifications** for rest-end and streak reminders (rest currently ends silently while the app is in the background).
- **Dead-letter handling for the outbox:** a row the server permanently rejects blocks the rows behind it. `attempts` and `last_error` are already recorded.
- **Paginated history pull:** the first sync on a new device fetches one page of up to 1000 sessions.
- **Image coverage:** 12 of 40 exercises have no verified image yet (`image_url` is null).
- **Localization:** app copy is English only.
- **Web admin** for the catalog; today exercises and plans change only through migrations or `seed.sql`.

### Known limitations

- Not yet verified on physical devices.
- No calorie estimates, by design: a credible estimate needs body weight, which onboarding does not collect.
- Only workout sessions are queued offline. Favorites, preferences, plan changes and achievement unlocks need a connection.
- Sync is last-write-wins per row; sessions are append-only, so no user work is lost, but there is no multi-device merge for editable records.
- Dark mode only.

## License

MIT, see [LICENSE](LICENSE). Exercise images are hot-linked from Unsplash under the Unsplash License; credits in [supabase/IMAGE_CREDITS.md](supabase/IMAGE_CREDITS.md).
