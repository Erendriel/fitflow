import type { Mood } from '@/features/retention';

/** Coach body shape: the coach "wastes away" while waiting for the user. Cartoon gag, never about the user's body. */
export type Physique = 'buff' | 'fit' | 'lean' | 'skinny' | 'skeleton';

/** Ordered thickest → thinnest, so neighbours can morph into each other. */
export const PHYSIQUES: readonly Physique[] = ['buff', 'fit', 'lean', 'skinny', 'skeleton'];

export type PhysiqueInput = { mood: Mood; comebackRepairedRecently: boolean; streak: number };

export function physiqueFor({ mood, comebackRepairedRecently, streak }: PhysiqueInput): Physique {
  switch (mood) {
    case 'hyped':
    case 'proud':
      return comebackRepairedRecently || streak >= 4 ? 'buff' : 'fit';
    case 'happy':
    case 'chill':
      return 'fit';
    case 'bored':
      return 'lean';
    case 'grumpy':
      return 'skinny';
    default:
      return 'skeleton'; // angry, and 'gone' once it lands (the grave hides the body anyway)
  }
}
