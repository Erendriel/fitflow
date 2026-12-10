import type { CoachId, Mood } from '@/features/retention';

/** Mood plus 'gone' (missed 2+ planned days: gravestone). Stays valid once retention's Mood gains 'gone'. */
export type CoachMood = Mood | 'gone';
export type LiveMood = Exclude<CoachMood, 'gone'>;

export const COACHES: Record<CoachId, { name: string; tagline: string }> = {
  bro: { name: 'Gymbro', tagline: 'Loud, loyal hype. Your biggest fan at the rack.' },
  sis: { name: 'Gymsis', tagline: 'Sharp, witty, competitive. Keeps you honest.' },
};

export const coachLabel = (coach: CoachId, mood: CoachMood) =>
  mood === 'gone' ? `${COACHES[coach].name} is gone. Train to bring them back` : `${COACHES[coach].name} looks ${mood}`;
