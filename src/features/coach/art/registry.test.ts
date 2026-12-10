import { artFor, demoArtFor, type ArtQuery, type ArtRegistry } from './registry';

const art: ArtRegistry = {
  'bro-grave': 1,
  'bro-mood-happy': 2,
  'bro-outfit-boxer': 3,
  'bro-physique-buff': 4,
  'bro-physique-lean': 5,
  'bro-outfit-starter': 6,
};
const q = (p: Partial<ArtQuery>): ArtQuery => ({ coach: 'bro', mood: 'happy', variant: 'full', ...p });

describe('artFor', () => {
  it.each<[string, Partial<ArtQuery>, unknown]>([
    ['gone is the grave (full)', { mood: 'gone', physique: null }, 1],
    ['gone bust without a ghost uses the grave', { mood: 'gone', variant: 'bust' }, 1],
    ['bust uses the mood picture', { variant: 'bust' }, 2],
    ['bust without that mood falls back', { variant: 'bust', mood: 'angry' }, null],
    ['fit wears the outfit', { physique: 'fit', outfit: 'boxer' }, 3],
    ['buff wears the outfit', { physique: 'buff', outfit: 'boxer' }, 3],
    ['null outfit is the starter kit', { physique: 'fit', outfit: null }, 6],
    ['buff without outfit art uses physique-buff', { physique: 'buff', outfit: 'yoga' }, 4],
    ['fit without outfit or physique art uses the mood bust', { physique: 'fit', outfit: 'yoga' }, 2],
    ['no body or mood art falls back to the rig', { physique: 'fit', outfit: 'yoga', mood: 'angry' }, null],
    ['lean ignores the outfit', { physique: 'lean', outfit: 'boxer' }, 5],
    ['missing physique art uses the mood bust', { physique: 'skeleton' }, 2],
    ['the other coach has no art', { coach: 'sis', physique: 'buff', outfit: 'boxer' }, null],
  ])('%s', (_name, query, expected) => {
    expect(artFor(q(query), art)).toBe(expected);
  });

  it('the shipped registry covers every mood and physique for both coaches', () => {
    for (const coach of ['bro', 'sis'] as const) {
      for (const physique of ['buff', 'fit', 'lean', 'skinny', 'skeleton'] as const) {
        expect(artFor({ coach, mood: 'happy', physique, variant: 'full' })).not.toBeNull();
      }
      for (const mood of ['proud', 'happy', 'chill', 'bored', 'grumpy', 'angry', 'gone'] as const) {
        expect(artFor({ coach, mood, variant: 'bust' })).not.toBeNull();
      }
    }
  });
});

describe('alternative versions', () => {
  const art: ArtRegistry = { 'bro-mood-happy': [11, 12], 'bro-outfit-boxer': 21 };
  test('picks a version by seed, stable for the same seed', () => {
    expect(artFor({ coach: 'bro', mood: 'happy', variant: 'bust', seed: 4 }, art)).toBe(11);
    expect(artFor({ coach: 'bro', mood: 'happy', variant: 'bust', seed: 5 }, art)).toBe(12);
    expect(artFor({ coach: 'bro', mood: 'happy', variant: 'bust', seed: 5 }, art)).toBe(12);
  });
  test('outfit ids resolve to their pictures', () => {
    expect(
      artFor({ coach: 'bro', mood: 'happy', variant: 'full', physique: 'fit', outfit: 'boxer' }, art),
    ).toBe(21);
  });
});

test('gone bust prefers the ghost portrait', () => {
  const art: ArtRegistry = { 'sis-grave': 1, 'sis-mood-gone': 9 };
  expect(artFor({ coach: 'sis', mood: 'gone', variant: 'bust' }, art)).toBe(9);
  expect(artFor({ coach: 'sis', mood: 'gone', variant: 'full' }, art)).toBe(1);
});

describe('demoArtFor', () => {
  const art: ArtRegistry = { 'bro-demo-push-up': [31, 32], 'bro-demo-bodyweight-squat': 41 };
  test('frames in order', () => expect(demoArtFor('bro', 'push-up', art)).toEqual([31, 32]));
  test('a single picture is one frame', () =>
    expect(demoArtFor('bro', 'bodyweight-squat', art)).toEqual([41]));
  test('plank is the push-up start frame', () => expect(demoArtFor('bro', 'plank', art)).toEqual([31]));
  test('plank art of its own wins', () =>
    expect(demoArtFor('bro', 'plank', { ...art, 'bro-demo-plank': [51, 52] })).toEqual([51, 52]));
  test('no art falls back', () => {
    expect(demoArtFor('sis', 'push-up', art)).toBeNull();
    expect(demoArtFor('bro', 'burpee', art)).toBeNull();
  });
});
