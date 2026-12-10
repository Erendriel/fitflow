/**
 * Coach mood v2 (hour-based, like Duolingo). Character-agnostic; evaluated top to bottom:
 *   1. Worked out today                         → hyped   (buff if a comeback was repaired recently or streak >= 4, else fit)
 *   2. missedTrainingDays >= 2                  → gone    (tombstone; no physique)
 *   3. missedTrainingDays == 1                  → angry   / skeleton, all day until they train
 *   4. Today is a training day (nothing missed), by local hour:
 *        < 12 happy/fit · 12–16 chill/fit · 16–19 bored/lean · 19–21 grumpy/skinny · >= 21 angry/skeleton
 *   5. Rest day (nothing missed)                → proud/fit if they trained yesterday, else chill/fit
 * missedTrainingDays = planned training days strictly before today and strictly after the last workout
 * (never on or before firstSeenDay). New users with no workout get a 1-day grace: counting starts after
 * firstSeenDay + 1. Today is never "missed": it decays by hour instead.
 * The physique here is authoritative; coach's `physiqueFor` is a mood-only fallback.
 */
import { addDays, daysBetween, toLocalDay, type DayKey } from '@/core/dates';
import type { Physique } from '@/features/coach/services/physique';

import { isTrainingDay } from './training-days';

export type Mood = 'hyped' | 'proud' | 'happy' | 'chill' | 'bored' | 'grumpy' | 'angry' | 'gone';
export type CoachId = 'bro' | 'sis';

/** Best to worst, so index comparisons rank moods. */
export const MOODS: readonly Mood[] = ['hyped', 'proud', 'happy', 'chill', 'bored', 'grumpy', 'angry', 'gone'];

export type MoodInput = {
  /** Current local time. */
  now: Date;
  lastWorkoutDay: DayKey | null;
  firstSeenDay: DayKey;
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  trainingDays: readonly number[];
  comebackRepairedRecently: boolean;
  /** Current weekly streak. */
  streak: number;
};

/** `physique` is null for `gone` (the coach is a tombstone). */
export type MoodResult = { mood: Mood; physique: Physique | null; missedTrainingDays: number };

/** Local hours where a training day's mood steps down. */
const DECAY: readonly [fromHour: number, mood: Mood, physique: Physique][] = [
  [0, 'happy', 'fit'],
  [12, 'chill', 'fit'],
  [16, 'bored', 'lean'],
  [19, 'grumpy', 'skinny'],
  [21, 'angry', 'skeleton'],
];

export function countMissedTrainingDays(
  { lastWorkoutDay, firstSeenDay, trainingDays }: Pick<MoodInput, 'lastWorkoutDay' | 'firstSeenDay' | 'trainingDays'>,
  today: DayKey,
): number {
  const graceEnd = lastWorkoutDay === null ? addDays(firstSeenDay, 1) : firstSeenDay;
  const after = lastWorkoutDay !== null && lastWorkoutDay > graceEnd ? lastWorkoutDay : graceEnd;
  let missed = 0;
  for (let day = addDays(after, 1); day < today; day = addDays(day, 1)) {
    if (isTrainingDay(day, trainingDays)) missed++;
  }
  return missed;
}

export function computeMood(input: MoodInput): MoodResult {
  const { now, lastWorkoutDay, trainingDays, comebackRepairedRecently, streak } = input;
  const today = toLocalDay(now);
  if (lastWorkoutDay === today) {
    return { mood: 'hyped', physique: comebackRepairedRecently || streak >= 4 ? 'buff' : 'fit', missedTrainingDays: 0 };
  }
  const missedTrainingDays = countMissedTrainingDays(input, today);
  if (missedTrainingDays >= 2) return { mood: 'gone', physique: null, missedTrainingDays };
  if (missedTrainingDays === 1) return { mood: 'angry', physique: 'skeleton', missedTrainingDays };
  if (isTrainingDay(today, trainingDays)) {
    const [, mood, physique] = DECAY.findLast(([from]) => now.getHours() >= from) ?? DECAY[0];
    return { mood, physique, missedTrainingDays };
  }
  const trainedYesterday = lastWorkoutDay !== null && daysBetween(lastWorkoutDay, today) === 1;
  return { mood: trainedYesterday ? 'proud' : 'chill', physique: 'fit', missedTrainingDays };
}

const atLocal = (day: DayKey, hour: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour);
};

/**
 * Next local hour boundary (midnight or a decay hour) after `now` where the mood would change, assuming
 * no new workout. Null when nothing changes within 8 days (e.g. `gone` stays gone).
 */
export function nextMoodChangeAt(now: Date, input: Omit<MoodInput, 'now'>): Date | null {
  const current = computeMood({ ...input, now });
  const today = toLocalDay(now);
  for (let i = 0; i <= 8; i++) {
    for (const [hour] of DECAY) {
      const at = atLocal(addDays(today, i), hour);
      if (at <= now) continue;
      const next = computeMood({ ...input, now: at });
      if (next.mood !== current.mood || next.physique !== current.physique) return at;
    }
  }
  return null;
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
      'Yesterday was elite. Still proud, bro.',
      "Rest day after a big session? That's how champions do it.",
      'Consistency king. Proud of you, for real.',
      'You set a goal and bodied it. Respect.',
    ],
    happy: [
      "Training day, bro! Let's get after it.",
      'Fresh morning, fresh gains. You in?',
      "Today's the day. I already stretched for both of us.",
      'Good morning, champ. The session is calling.',
    ],
    chill: [
      'Easy does it. Plenty of day left.',
      "Still on track. Let's not get too comfy though.",
      "Chillin. Warming up the playlist for you.",
      'Rest day vibes. Recovery is part of the program.',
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
      "The day is running out, bro. Lace up.",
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
    gone: [
      'Here lies Gymbro. Died waiting for leg day.',
      'RIP Gymbro. Last words: "one more set… with you."',
      "Spooky news: I'm a ghost now. One workout brings me back.",
      'The cobwebs on my tombstone are doing more reps than us.',
      "I'll rise from the grave for one session. Just one. Deal?",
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
      "Yesterday's session? Still thinking about it.",
      'Rest day earned. Framing yesterday.',
      'Consistent and unbothered. Love that for you.',
      'You promised yourself, you delivered. Respect.',
    ],
    happy: [
      'Training day. Smart people start early.',
      "Morning! Today's session has your name on it.",
      "You're ahead of the game. Stay there.",
      'All good here. Round one today?',
    ],
    chill: [
      "Still on track. I'm watching, casually.",
      'No rush. But also, a little rush.',
      'Rest is strategy. Enjoy it.',
      'Relaxed, but my competitive side is stretching.',
    ],
    bored: [
      "I've reorganized your playlists. Twice. By tempo.",
      'Your sneakers texted me. They feel ignored.',
      "Bet you can't do one quick session today. Prove me wrong.",
      'I miss our sessions. Is that weird? Whatever.',
    ],
    grumpy: [
      'The day is slipping. Catch it.',
      "I'm not grumpy, I'm strategically disappointed.",
      'Evening already. No pressure. Some pressure.',
      "I've drafted three motivational speeches. Don't make me use them.",
    ],
    angry: [
      "Okay, I'm officially dramatic now. Come back.",
      "I've started a slow clap. It will stop when you train.",
      'This silence is louder than my playlist. One workout. Today.',
      "I'm writing a breakup song. Chorus: 'Where did you go?'",
      'Final plot twist: you show up and we both win.',
    ],
    gone: [
      'Here lies Gymsis. Cause of death: waiting.',
      'RIP Gymsis. She was right about everything. Come prove it.',
      "I'm a ghost now. Honestly, it's very dramatic. One workout revives me.",
      'The spiders moved into my tombstone. They train more than us.',
      'Haunting your phone until you train. Nothing personal.',
    ],
  },
};

/** Deterministic line for a seed (e.g. a day number), so a mood keeps one line for the day. */
export function pickLine(coach: CoachId, mood: Mood, seed: number): string {
  const lines = MOOD_LINES[coach][mood];
  return lines[Math.abs(Math.trunc(seed)) % lines.length];
}
