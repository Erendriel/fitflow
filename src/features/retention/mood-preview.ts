import { create } from 'zustand';

import type { Physique } from '@/features/coach/services/physique';

import type { Mood } from './services/mood';

export type MoodPreview = { mood: Mood; physique: Physique | null };

/** Development only: forces the coach's mood and body so every state can be seen without waiting for the clock. */
export const useMoodPreview = create<{
  preview: MoodPreview | null;
  setPreview: (p: MoodPreview | null) => void;
}>()((set) => ({ preview: null, setPreview: (preview) => set({ preview }) }));

/** The day's states in order, as the coach goes through them. */
export const MOOD_PREVIEWS: readonly MoodPreview[] = [
  { mood: 'hyped', physique: 'buff' },
  { mood: 'proud', physique: 'fit' },
  { mood: 'happy', physique: 'fit' },
  { mood: 'chill', physique: 'fit' },
  { mood: 'bored', physique: 'lean' },
  { mood: 'grumpy', physique: 'skinny' },
  { mood: 'angry', physique: 'skeleton' },
  { mood: 'gone', physique: null },
];
