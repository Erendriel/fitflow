@AGENTS.md

# FitFlow: project conventions

Premium dark-mode fitness app: onboarding → recommended plan → guided workout player → progress and achievements. Portfolio project that must show senior-level engineering. The approved design is `docs/architecture.md`; read it before working on a feature.

## Environment
- Node 22 is required (`.nvmrc`). On this machine `node -v` may show 20; prefix commands with
  `export PATH="/c/Users/EDGAR/AppData/Roaming/nvm/v22.24.0:$PATH";`.
- Checks before declaring done: `npm run typecheck`, `npx expo lint`, `npm test`.
- Supabase runs locally via Docker: `npx supabase start`. Never commit secrets; config goes in `.env` (documented in `.env.example`).

## Layers (see docs/architecture.md §2)
- `src/app/`: routes only. Thin screens: compose feature components and hooks, no business logic.
- `src/core/`: framework-free domain helpers (ids, local-day dates, Result types).
- `src/features/<feature>/`:
  - `services/`: pure TypeScript logic (no React, no IO) with `*.test.ts` next to it.
  - `components/`, `hooks/`, `schemas.ts` (Zod).
  - Optional `store.ts` (Zustand).
- `src/infrastructure/`:
  - `supabase/`: client and generated types.
  - `db/`: SQLite migrations; append, never edit.
  - `repositories/`: the only code that touches Supabase or SQLite. Plain function modules, not classes. Validate rows with Zod.
  - `sync/`: outbox.
- `src/shared/`:
  - `theme/`: the only place literal colors, sizes and spacing live.
  - `components/`, `layouts/`, `types/`.
- TanStack Query for everything that comes from a repository. Zustand only for client state (workout player, onboarding draft).
- Offline: writes that must reach the server go to SQLite plus `enqueue()` in the same transaction. Server writes are idempotent upserts keyed by client-generated UUIDs.

## Code rules
- TypeScript strict, no `any` (if unavoidable, add a one-line justification). No ignored errors: show them or rethrow.
- Small files and components. Composition over configuration.
- No hardcoded colors, font sizes or spacing outside `src/shared/theme`; import tokens from `@/shared/theme`.
- Install with `npx expo install`. No new dependency without a written reason.

## UI
- App copy in **English**. Dark only.
- Every data screen handles loading (Skeleton), empty (EmptyState), error (ErrorState with retry) and success.
- Interactive elements: `accessibilityRole`, a label when text is not enough, touch target ≥ 44pt, pressed feedback, and a light haptic on primary actions (`expo-haptics`).
- No decorative buttons: every control does something real.
- Animations use Reanimated and respect reduced motion.

## Project status (updated 2026-12-18)
Phase D (retention core, `docs/product/v2-plan.md` §10) is built and merged. Phases A, B, C, E, F, G are not started.
- **Done:** weekly streak + Comeback Quest + shields; XP/coin ledgers and shop (server-side RPCs, RLS, pgTAP); hour-based coach mood with planned training days, rest-day tips and a gravestone state (`gone`) with revive; local reminders (`src/features/notifications`, settings in Profile, cancelled on sign-out in `auth/session-provider.tsx`); coach choice, locker and training-day onboarding; Home coach card and session rewards.
- **Coach art:** illustrated PNG/WebP set for Gymbro (`bro`) and Gymsis (`sis`): 8 moods, physiques, ghosts, graves, and demos (squat, push-up, plank). Source PNGs go in `docs/coach/art/` as `<coach>-<kind>-<name>-<n>.png`; `scripts/build-coach-art.mjs` optimizes them into `assets/coach/` and generates `src/features/coach/art/generated.ts`; `registry.ts` maps state to image (`CoachArt` falls back to the SVG rig when there is none). Alternate versions rotate daily.
- **Shop MVP:** sells shields and programs only; outfits and bands stay inactive until their art exists.
- **Dev tools:** Profile → Developer (Expo Go only): preview any mood/physique, send a test notification in 10 s.
- **Pending:** 9 more exercise demos (user is generating them: `<coach>-demo-<exercise>-1/-2.png`, then re-run the art script and register); full check on the merged tree (typecheck, lint, tests, `supabase test db`, integration); `LICENSE` holder name (ask the user, do not guess); admin panel, nutrition, social, widgets (phases A-C, E-G).

## Session history
- **2026-12-10:** v2 market research and plan (`docs/product/v2-plan.md`); decisions: Laravel + React admin, two original coaches, build retention (D) first.
- **Phase D data layer:** weekly-streak, mood, levels and reminder-planner services; DB ledgers, rewards, shop, per-user timezone, fixes to level/streak formulas to match the client.
- **Coach rig:** SVG Gymbro/Gymsis with moods, physiques, outfits and demos; mood v2 by hours (skeleton near day end, grave after days), rest-day tips instead of nagging.
- **Integration:** `CoachArt`, Home card, session rewards, shop, locker, reminders and Profile settings; fixed outfit code mapping (`outfit-xxx`) and cancel-on-sign-out.
- **Illustrated art:** user-generated images wired in (51 assets, ~2.2 MB), picker uses happy portraits, demo frames aligned by silhouette, plank animates from push-up pose.
- **2026-12-18:** Profile Developer tools; mood portraits shown on Home bubble (120 px) and Profile avatar (72 px). Expo dev server was found stopped and needs restarting.
