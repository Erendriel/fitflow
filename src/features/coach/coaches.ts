import type { CoachId, Mood } from '@/features/retention';

export const COACHES: Record<CoachId, { name: string; tagline: string }> = {
  bro: { name: 'Gymbro', tagline: 'Loud, loyal hype. Your biggest fan at the rack.' },
  sis: { name: 'Gymsis', tagline: 'Sharp, witty, competitive. Keeps you honest.' },
};

export const coachLabel = (coach: CoachId, mood: Mood) => `${COACHES[coach].name} looks ${mood}`;
