# ADR 0003: Deterministic recommendation engine

**Status:** accepted · 2026-12-10

## Context
After onboarding the app assigns one plan from a small seeded catalog (10 plans). The choice must be explainable to the user, reproducible in tests, and safe for beginners. An ML model or a remote service would add no value at this catalog size and would be untestable offline.

## Decision
[`recommend(prefs, plans)`](../../src/features/recommendation/services/recommend.ts) is a pure function.

1. **Hard filters** (`isEligible`):
   - every item of the plan's equipment is available to the user. `none` (bodyweight) is always available; `full_gym` also implies `dumbbells` and `resistance_bands`.
   - the plan's location is allowed: `home → home`; `gym → gym, home`; `outdoors → outdoors, home`. Gym plans are never offered outside a gym.
   - **safety rule:** the plan is at most one level above the user's level.
2. **Score** (`weights` constant):
   - goal match: +40
   - level: exact +30, one level away +10
   - `−8` per day of difference between `sessions_per_week` and the user's days per week
   - `−1` per 5 minutes between the plan's mean session length and the user's session length (fractional, so closer durations still win)
3. **Tie-break:** highest score first, then lowest plan id, so the result never depends on input order.
4. **Fallback:** if no plan passes the filters, pick the bodyweight-only `general_fitness` plan for the user's level, with `reason: 'fallback'`. If even that is missing it throws.

The result carries `reason` (`exact`, `closest` or `fallback`) and a human-readable `explanation` that the plan reveal screen shows.

## Consequences
- Table-driven unit tests ([`recommend.test.ts`](../../src/features/recommendation/services/recommend.test.ts)) run against a fixture of the seeded plans.
- Weights are code, not data: tuning them is a code change with tests, not a remote config.
- Adding plans to the seed can change recommendations for existing users only when they re-run onboarding or change plan; the assignment itself is stored.
