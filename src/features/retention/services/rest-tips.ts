import type { CoachId } from './mood';

/**
 * Gentle rest-day tips (one per rest day, never pushy). `{nextDay}` is replaced with the weekday name of
 * the next training day. Guardrails: no body/weight talk, no shaming, general guidance only.
 */
export const REST_TIPS: Record<CoachId, string[]> = {
  bro: [
    'Rest today. {nextDay} we go all in.',
    'Tamales are amazing, but not every day is a cheat day.',
    'Water check, bro. Agua fresca counts, just go easy on the sugar.',
    'Muscles grow while you rest. Today we grow.',
    'Ten minutes of stretching tonight. Your {nextDay} self says thanks.',
    'Sleep is the best supplement. Eight hours, champ.',
    'Tacos tonight? Add extra veggies and a squeeze of lime. Legend move.',
    'Take a walk after lunch. Even abuelita does her laps around the plaza.',
    'Rest day, not couch-forever day. A short walk keeps the engine warm.',
    'Beans and rice: a classic team, like you and {nextDay}\'s workout.',
    'Foam roll for five minutes. Hurts so good.',
    'Hydrate like it\'s a hot afternoon in Monterrey.',
    'Chill today. {nextDay} I bring the hype.',
  ],
  sis: [
    'Rest today. {nextDay} we go all in.',
    'Tamales are amazing, but not every day is a cheat day.',
    'Hydration check. Jamaica water counts, keep the sugar light.',
    'Recovery is part of the plan. Enjoy it without guilt.',
    'Stretch your hips and hamstrings tonight. Future you will notice.',
    'Bedtime is a training tool. Protect it.',
    'Add an extra serving of veggies to your tacos. Easy win.',
    'A gentle walk after dinner, like a stroll through the zócalo.',
    'Rest is strategic. {nextDay}, we compete again.',
    'Prep a protein for {nextDay}: eggs, beans, chicken, your call.',
    'Fruit with chile and lime beats a sugar rush. Just saying.',
    'Screens off a bit earlier tonight. Sleep loves that.',
    'Breathe deep for a minute. Calm is a skill too.',
  ],
};
