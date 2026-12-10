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
