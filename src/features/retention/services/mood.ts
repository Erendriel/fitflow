/**
 * Coach mood (docs/product/v2-plan.md §10). Character-agnostic; first match wins:
 *   hyped   a workout completed today
 *   proud   a milestone / weekly target reached 0–2 days ago (`recentMilestoneDay`)
 *   happy   gap <= E                                   (gap = days since last workout, E = ceil(7 / daysPerWeek))
 *   chill   gap <= E + 1 and the weekly target is reachable
 *   bored   gap <= 2E
 *   grumpy  gap <= 3E, or the weekly target needs every remaining day
 *   angry   otherwise (includes "the target can no longer be reached")
 * Week math: remaining = days left in the ISO week including today; need = target − count.
 * reachable: remaining >= need; needs every day: remaining == need > 0; unreachable: remaining < need.
 * New users (no workout yet) are happy for 3 days (firstSeen + 0..2), then firstSeenDay acts as the last workout.
 */
import { daysBetween, isoWeekday, type DayKey } from '@/core/dates';

export type Mood = 'hyped' | 'proud' | 'happy' | 'chill' | 'bored' | 'grumpy' | 'angry';
export type CoachId = 'bro' | 'sis';

/** Best to worst, so index comparisons rank moods. */
export const MOODS: readonly Mood[] = ['hyped', 'proud', 'happy', 'chill', 'bored', 'grumpy', 'angry'];

export type MoodInput = {
  lastWorkoutDay: DayKey | null;
  firstSeenDay: DayKey;
  today: DayKey;
  daysPerWeek: number;
  weekCount: number;
  weekTarget: number;
  recentMilestoneDay: DayKey | null;
};

export const expectedGap = (daysPerWeek: number) => Math.ceil(7 / Math.min(7, Math.max(1, daysPerWeek)));

/** Weekly-target outlook for `today` given this week's count. */
export function targetOutlook(today: DayKey, weekCount: number, weekTarget: number) {
  const remaining = 7 - isoWeekday(today);
  const need = Math.max(0, weekTarget - weekCount);
  return { reachable: remaining >= need, needsEveryDay: need > 0 && remaining === need };
}

export function computeMood(input: MoodInput): Mood {
  const { lastWorkoutDay, firstSeenDay, today, daysPerWeek, weekCount, weekTarget, recentMilestoneDay } = input;
  if (lastWorkoutDay === today) return 'hyped';
  if (recentMilestoneDay !== null) {
    const ago = daysBetween(recentMilestoneDay, today);
    if (ago >= 0 && ago <= 2) return 'proud';
  }
  if (lastWorkoutDay === null && daysBetween(firstSeenDay, today) < 3) return 'happy';

  const gap = daysBetween(lastWorkoutDay ?? firstSeenDay, today);
  const e = expectedGap(daysPerWeek);
  const { reachable, needsEveryDay } = targetOutlook(today, weekCount, weekTarget);
  if (gap <= e) return 'happy';
  if (gap <= e + 1 && reachable) return 'chill';
  if (gap <= 2 * e) return 'bored';
  if (gap <= 3 * e || needsEveryDay) return 'grumpy';
  return 'angry';
}

// Guardrails: playful → dramatic, about showing up only. No body/weight talk, no profanity.
export const MOOD_LINES: Record<CoachId, Record<Mood, string[]>> = {
  bro: {
    hyped: [
      "LET'S GOOO! That session was elite.",
      'Absolute unit of effort today. Respect.',
      "You showed up and crushed it. That's my guy.",
      'Workout done. Legend status: confirmed.',
      'Big moves today. The squad rack salutes you.',
    ],
    proud: [
      'Weekly target smashed. I might tear up, bro.',
      "That's a milestone! I'm telling everyone at the gym.",
      'Consistency king. Proud of you, for real.',
      'You set a goal and bodied it. Respect.',
    ],
    happy: [
      'On schedule and looking sharp. Keep it rolling.',
      "Rest day? Earned it. We go again soon.",
      'Recovery is part of the program, champ.',
      'Feeling good about this week, bro.',
    ],
    chill: [
      'Easy does it. Next session whenever you are ready… soon, right?',
      "Still on track. Let's not get too comfy though.",
      "Plenty of time this week. I'm just stretching here.",
      'Chillin. Warming up the playlist for you.',
    ],
    bored: [
      "Bro. I've counted the dumbbells twice.",
      'The bench asked about you. I covered for you.',
      "I'm doing bicep curls with the remote out of boredom.",
      'Hey, quick 20 minutes? I already picked the music.',
      'Your workout is waiting like a dog at the door.',
    ],
    grumpy: [
      "Not mad. Just pacing. Loudly.",
      'The weekly target needs you EVERY day now. Lace up.',
      "I hyped you up to the whole gym. Don't make me a liar.",
      "I've started talking to the foam roller. It doesn't talk back.",
    ],
    angry: [
      'THIS IS A CODE RED, BRO. GET IN HERE.',
      "I've written you a 3-page letter. It just says 'workout?'",
      "The streak is crying. I'm crying. Even the kettlebell is crying.",
      'I flipped the yoga mat. Dramatically. Come back.',
      'Plot twist: one workout fixes everything. Go.',
    ],
  },
  sis: {
    hyped: [
      "Done and dusted. Honestly? Iconic.",
      'You did the thing. I knew you would.',
      'That session had main character energy.',
      "Workout logged. I'm adding it to your highlight reel.",
    ],
    proud: [
      'Target hit. Should I start calling you coach?',
      "A milestone! Framing this one.",
      'Consistent and unbothered. Love that for you.',
      'You promised yourself, you delivered. Respect.',
    ],
    happy: [
      'Right on schedule. Smart training looks like this.',
      'Rest is strategy. Enjoy it.',
      "You're ahead of the game. Stay there.",
      'All good here. Next round soon.',
    ],
    chill: [
      "Still on track. I'm watching, casually.",
      'No rush. But also, a little rush.',
      "Plenty of week left. Don't let it fool you.",
      'Relaxed, but my competitive side is stretching.',
    ],
    bored: [
      "I've reorganized your playlists. Twice. By tempo.",
      'Your sneakers texted me. They feel ignored.',
      "Bet you can't do one quick session today. Prove me wrong.",
      'I miss our sessions. Is that weird? Whatever.',
    ],
    grumpy: [
      'Every remaining day counts now. No pressure. Some pressure.',
      "I'm not grumpy, I'm strategically disappointed.",
      'Your week is slipping. Catch it.',
      "I've drafted three motivational speeches. Don't make me use them.",
    ],
    angry: [
      "Okay, I'm officially dramatic now. Come back.",
      "I've started a slow clap. It will stop when you train.",
      'This silence is louder than my playlist. One workout. Today.',
      "I'm writing a breakup song. Chorus: 'Where did you go?'",
      'Final plot twist: you show up and we both win.',
    ],
  },
};

/** Deterministic line for a seed (e.g. a day number), so a mood keeps one line for the day. */
export function pickLine(coach: CoachId, mood: Mood, seed: number): string {
  const lines = MOOD_LINES[coach][mood];
  return lines[Math.abs(Math.trunc(seed)) % lines.length];
}
