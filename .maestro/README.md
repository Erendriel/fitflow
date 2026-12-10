# FitFlow E2E (Maestro)

Black-box flows for the core journey. Selectors are visible text and accessibility labels, plus `testID`s on text inputs and the next-workout card.

| Flow | What it checks |
| --- | --- |
| `register.yaml` | A new account (unique email) signs in at once and lands on onboarding step 1. |
| `login.yaml` | Registers, signs out from onboarding, signs back in with the same credentials, lands on onboarding again. |
| `onboarding.yaml` | All 7 steps, plan reveal, Start: Home shows the next workout, the plan card and `0 of N workouts this week`. |
| `start-workout.yaml` | Home next workout, plan session, Start workout, player Start: first set with End workout, Pause and workout time. |
| `complete-workout.yaml` | One set, End workout, Finish now: summary (Completed / Ended early, Active time), Done: Home shows `1 of N workouts this week`. |
| `view-progress.yaml` | After one finished workout, the Progress tab shows `Workouts: 1` and a current streak of 1+ days. |

Every flow starts from a cleared app (`launchApp` with `clearState`) and registers its own throwaway user, so flows are independent and can run in any order or in shards. Shared steps live in `subflows/` (not run on their own: `maestro test <dir>` only runs top-level files).

## Parameters

| Variable | Default | Use |
| --- | --- | --- |
| `E2E_PASSWORD` | `fitflow-e2e-pass` | Password for the generated accounts (`e2e-<timestamp>@example.com`). |

Pass with `maestro test -e E2E_PASSWORD=... .maestro`.

## Run locally

Prerequisites:

1. **JDK 17 or newer** on `PATH` for Maestro (this machine has Java 11; install a JDK 17+ just for Maestro, or run on EAS).
2. **Maestro CLI**: see https://docs.maestro.dev (install instructions per OS).
3. **Local Supabase**: `npx supabase start`. Email confirmation must stay off (`auth.email.enable_confirmations: false` in `supabase/config.jsonc`, the default here) or sign-up never signs in.
4. **`.env` reachable from the device**: the Android emulator cannot reach the host's `127.0.0.1`; use `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:54321` (iOS Simulator can use `127.0.0.1`). `EXPO_PUBLIC_*` values are inlined at build time, so rebuild after changing them.
5. **App installed on a running emulator/simulator** with id `com.fitflow.app`:
   - Preferred: a release-like build, e.g. `npx expo run:android --variant release`, or the EAS `preview` APK (`npx eas-cli@latest build -p android --profile preview`, then install it). Its JS bundle is embedded, so `clearState` + launch goes straight into the app.
   - A development build also works, but `clearState` returns it to the dev-client launcher; connect it to `npx expo start` first and expect slower first loads (raise timeouts if needed). The `development` profile needs `expo-dev-client` installed (`npx expo install expo-dev-client`).

Run everything, or one flow:

```sh
maestro test .maestro
maestro test .maestro/onboarding.yaml
```

## Run on EAS

`.eas/workflows/e2e-android.yml` builds the `preview` APK and runs `.maestro` on an EAS Android Emulator (`type: maestro`, alpha). Start it manually:

```sh
npx eas-cli@latest workflow:run .eas/workflows/e2e-android.yml
```

One-time setup by the project owner:

1. `npx eas-cli@latest init` (links the project and writes `extra.eas.projectId` to the app config).
2. In the EAS **preview** environment, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (`npx eas-cli@latest env:create --environment preview ...` or the dashboard). They must point at a Supabase project the cloud emulator can reach, i.e. a hosted project with the migrations and seed applied and email confirmation off. Use separate values for `development` and `production`. No secrets go in `eas.json`; the anon key is public by design.
3. `npx eas-cli@latest workflow:validate .eas/workflows/e2e-android.yml` once logged in.

The workflow is not triggered from GitHub; GitHub Actions only runs typecheck, lint, unit and integration tests (see `docs/architecture.md`).
