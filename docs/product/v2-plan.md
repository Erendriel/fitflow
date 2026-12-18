# FitFlow v2: product plan (draft for review)

Status: proposed, 2026-12-10. Nothing here is built yet.

## 1. Where the market is

| Type | Examples | What they do well | Gap |
|---|---|---|---|
| Content library | Nike Training Club | Large free catalog of guided workouts | Little personalization, no reason to come back tomorrow |
| Algorithmic coach | Fitbod | Plans generated from history, goals and equipment | Solitary; no emotional hook |
| Squad / coach programs | Ladder | Structure plus a group training the same program | Pricey; social is passive |
| Community / competition | Strava | Social feed, segments, competition | Built for runners and cyclists; competition-first |
| Pet / companion | Finch (self-care) | A creature that grows when you keep habits | Not fitness; pet can feel demanding |
| Rest-aware | Gentler Streak | Rest days count toward the streak; readiness-based suggestions | No social, no content, no game layer |
| Language (the model to learn from) | Duolingo | Streaks, streak freezes, Friend Streaks, leagues, the mascot | Fear of loss: after a broken streak, many users stop instead of restarting |

Evidence worth designing around (company-reported or qualitative unless noted):
- Health and fitness apps keep roughly 3-8% of users at day 30 (AppsFlyer/Adjust via Business of Apps; Braze lists ~3.4-3.9%).
- Duolingo reports learners with a Friend Streak are 22% more likely to do their daily lesson, and that streak freezes ("slack") help motivation.
- UCL (Oct 2025) found users who lost a streak or missed a goal showed avoidant behaviour.
- A Lancaster preprint found competition-based gamification over-weights extrinsic motivation.

## 2. The differentiator

**"Duolingo makes you afraid to lose. FitFlow makes it easy to come back."**

Three ideas no single app above combines:

1. **A companion that reacts to your real training, not to opening the app.** Original mascot (name TBD) whose mood is computed from your plan: hyped after a workout, proud on a record, sleepy and fine on a planned rest day, then bored, grumpy and finally dramatically angry the longer you skip *planned* sessions. Rest days never anger it. Humor like Duo, but it only "pressures" you about what you committed to.
2. **Weekly streaks with a comeback, not a reset.** The streak counts weeks in which you hit your own target (from onboarding), not days. Missing a week does not drop you to zero: it opens a **Comeback Quest** (e.g. two workouts in four days) that repairs the streak. Repair is earned by training, never bought. Shields exist but cost coins earned by training.
3. **Squads with a shared goal, not a leaderboard.** 2-5 friends share one weekly target; the squad chest opens only if everyone hits theirs. Friends can send a nudge (pushes your friend's mascot to message them). Optional 1v1 or squad challenges (most workouts or minutes this week). Cooperation first, competition opt-in.

Plus the VShred-style layer that pure gamified apps lack: **real coach content** (routines, videos, nutrition plans) managed from an admin panel.

## 3. Economy

- **XP and levels:** from completed workouts (scaled by completion), quests and challenges.
- **Coins:** earned only by training actions (workout, weekly target, quest, squad chest, streak milestones 4/12/26/52 weeks).
- **Spend on:** unlocking premium programs and routines, streak shields (max 2 held), mascot cosmetics.
- No real-money purchases in v2 (prepared for later IAP). Server-authoritative ledger: coins are rows in a ledger table written only by database functions, never by the client.

## 4. Notifications and widgets

- Local notifications (`expo-notifications`) scheduled from the plan: reminder at the user's preferred time on planned days, mascot-voiced and escalating with mood. Hard caps: max 1 per day, quiet hours, one-tap "less of this", never on rest days.
- Server push (Supabase Edge Functions + cron): friend nudges, squad progress, challenge results, streak at risk on the last planned day of the week.
- iOS home screen widget (`expo-widgets`, stable since SDK 56): mascot mood, weekly progress, next workout.
- Live Activity during a workout: current exercise and rest countdown on the lock screen and Dynamic Island.
- Widgets, Live Activities and remote push need a development build, not Expo Go. Installing on your own iPhone needs an Apple Developer account (USD 99/year).
- Android widgets need a separate library (expo-widgets is iOS); later phase.

## 5. Nutrition

Coach-assigned meal plans: days → meals → recipes (ingredients, steps, photo, optional macros). The user sees "Today's meals" with check-offs, a weekly shopping list, and swaps between equivalent meals. Logging a planned meal counts toward a daily nutrition ring and quests. Not a calorie counter (consistent with the MVP decision; macros shown only if the coach enters them). Disclaimer: general guidance, not medical advice.

## 6. Admin panel (web)

Roles in Supabase: `user`, `coach`, `admin` (custom JWT claim + RLS).
- Exercises: CRUD, demo video and images upload (Supabase Storage), instructions, muscles, equipment.
- Routines and programs: drag-and-drop builder (sessions → exercises with sets/reps/time/rest), difficulty, cover image, coin price or free, draft/published.
- Nutrition: recipes, meal plans, assign to users or make public.
- Users: view progress, assign programs and meal plans (coach).
- Content moderation for squads (report/block).

## 7. UI refresh (from the references)

- Photo- and video-led cards with text over a dark gradient; duration and difficulty chips.
- Home: week day strip, "Continue workout" with % progress, mascot card, today's meals.
- Player: looping demo video per exercise, next-exercise thumbnail, big timer.
- Explore: categories with cover photos, featured programs, locked programs showing their coin price.
- Keep the current tokens (lime on near-black); add an orange accent for alerts/destructive and a "locked" style.

## 8. Phases

| Phase | Scope | Depends on |
|---|---|---|
| A | Media and roles: Storage buckets, roles/RLS, video in exercises, seed real demo images | - |
| B | Admin web: exercises, routines/programs, publish flow | A |
| C | UI refresh with real media; Explore; video player | A |
| D | **Done (2026-12-18).** Retention core: mascot + moods, weekly streak + Comeback Quest, XP/coins ledger, shop, local notifications | - |
| E | Nutrition: model, admin editor, Today's meals, shopping list | B |
| F | Social: profiles/usernames, friends, squads, nudges, challenges, server push | D |
| G | iOS widget + Live Activity (dev build) | D |

## 9. Decisions (2026-12-10)

1. Admin panel: **Laravel + React (Inertia)** against the same Supabase Postgres (adds the PHP project to the portfolio). Designed in phase B.
2. Mascot: two original coaches, Gymbro and Gymsis, drawn in SVG on a shared rig and animated with Reanimated; they also demonstrate exercises until videos exist.
3. Order: **D (retention) first**, then A/B/C, E, F, G.
4. Apple Developer account: available, so widgets, Live Activity and remote push stay in scope (phase G, dev build).

## 10. Phase D spec: retention core

### Coaches: Gymbro and Gymsis
Two original selectable coach characters (more later), chosen in onboarding and changeable in Profile:
- **Gymbro** (`bro`): hype, loud, gym slang, big-brother energy.
- **Gymsis** (`sis`): sharp, witty, competitive, supportive.

Both share one SVG skeletal rig (head, torso, upper/lower arms and legs) with different styling, so the same pose data animates either character. They have two jobs:
1. **Companion:** mood face, idle animation and voice lines (per character) on Home, notifications and the summary.
2. **Exercise demos:** each exercise gets 2-4 keyframe poses (joint angles) that Reanimated interpolates in a loop, shown in the exercise detail and the player until real videos exist.

Why not internet animations: free-exercise-db images have unknown provenance (maintainer: "usage at your own risk", issues #2 and #12), free Lottie gym characters would not match our coaches, and realistic 3D packs (e.g. MoveKit) are paid per clip. Our rig is original, license-free, tiny, and consistent with the characters.

Mood is a pure function of training data, recomputed on render (offline-safe):

| Mood | Rule (first match wins) |
|---|---|
| `hyped` | A workout completed today |
| `proud` | Streak milestone or weekly target reached in the last 2 days |
| `happy` | Days since last workout <= expected gap (7 / days_per_week, rounded up) |
| `chill` | Up to expected gap + 1 day, and the weekly target is still reachable |
| `bored` | Up to 2x expected gap |
| `grumpy` | Up to 3x expected gap, or the weekly target needs every remaining day |
| `angry` | Beyond that, or the weekly target can no longer be reached |

New users (no workouts yet) are `happy` for 3 days, then follow the rules. Each mood has a face, an idle animation (reduced-motion aware) and a pool of English lines.

### Weekly streak (replaces the daily streak)
- A week (Mon-Sun, local) is **hit** when completed workouts >= the user's weekly target.
- Streak = consecutive hit weeks ending with the last finished week, plus the current week if already hit.
- **Missed week:** if the user holds a shield, it is consumed and the week counts as protected. Otherwise a **Comeback Quest** opens for the next week: hit the target **plus one extra workout**. Success repairs the missed week; failure resets the streak to 0.
- Shields: max 2 held, bought with coins.
- Pure function over (sessions, target history, shield events), with unit tests for week boundaries, DST, and repair chains.

### XP and coins (server-authoritative)
- `coin_ledger` and `xp_ledger` rows are written only by database functions/triggers (clients have select-only RLS), each with a unique `(user_id, reason, ref)` so replays and sync retries never double-pay.
- A trigger on `workout_sessions` (completed, active_seconds >= 300) awards: 10 coins (+5 if no exercise skipped), XP = 20 + 1 per active minute (cap 60). Max 3 rewarded workouts per local day (anti-abuse; client-written sessions are otherwise trusted).
- Weekly target hit: 30 coins. Comeback repaired: 40. Streak milestones 4/12/26/52 weeks: 50/150/300/600. Week rewards are claimed through an RPC that recomputes the week server-side.
- Levels: level n needs `100 * n^1.5` total XP (rounded).
- Balance = sum of ledger (view), never a mutable column.

### Shop
- `shop_items` (kind: `streak_shield`, `program_unlock`, `cosmetic`), price in coins, active flag.
- `workout_plans.coin_price` (null = free). Locked programs are visible with their price; `assign_plan` refuses a locked plan.
- `purchase_item(item_id)` RPC: locks the user's ledger, checks balance, writes the debit and the unlock/shield row in one transaction; idempotent per request id.
- Cosmetics in v2 (coins only): 4 sweatband colors and 6 sporty outfits (track suit, runner, yoga, basketball, boxer, superhero) on top of the free starter outfit.
- Later: premium cosmetics bought with real money (IAP), and a personal avatar per user built with the same rig.

### Notifications (local, `expo-notifications`)
- Permission asked after the first completed workout, not at install.
- One reminder per day at most, at a user-chosen time (default 18:00), only when the mood would be `bored` or worse or the weekly target is at risk; voiced by the user's coach with the matching mood line.
- Quiet hours 21:00-08:00, never on the day a workout is done, toggle and time picker in Profile.
- Rescheduled after every workout save and app open (no server needed).

### Screens
- Home: coach card (mood, line, weekly progress dots, streak, shield count) at the top; Comeback Quest banner when open.
- Rewards tab or Profile section: level/XP bar, coin balance, shop, ledger history.
- Workout summary: coins and XP earned, level-up moment.
- Workouts: locked programs with coin price and an unlock flow.
