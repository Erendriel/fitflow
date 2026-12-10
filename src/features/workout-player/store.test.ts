import type { PrescribedExercise } from './services/steps';
import { launchDecision, usePlayerStore, type SessionIds } from './store';

jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>();
  return {
    __esModule: true,
    data,
    default: {
      getItemSync: (k: string) => data.get(k) ?? null,
      setItemSync: (k: string, v: string) => void data.set(k, v),
      removeItemSync: (k: string) => data.delete(k),
    },
  };
});
const kv = jest.requireMock<{ data: Map<string, string> }>('expo-sqlite/kv-store').data;

const exercises: PrescribedExercise[] = [
  { exerciseId: 'squat', name: 'Squat', sets: 2, reps: 10, seconds: null, restSeconds: 30 },
  { exerciseId: 'plank', name: 'Plank', sets: 1, reps: null, seconds: 30, restSeconds: 0 },
];
const ids: SessionIds = { sessionId: 's1', planSessionId: 'p1', name: 'Day 1', userId: 'u1', estMinutes: 20 };
const T0 = 1_700_000_000_000;

beforeEach(() => usePlayerStore.getState().clear());

describe('player store', () => {
  it('runs events through the state machine', () => {
    const s = usePlayerStore.getState();
    s.begin(ids, exercises);
    expect(s.dispatch({ type: 'START', now: T0 })).toBe(true);
    expect(s.dispatch({ type: 'COMPLETE_STEP', now: T0 + 20_000, reps: 8 })).toBe(true);
    const player = usePlayerStore.getState().active!.player;
    expect(player.status).toBe('in_progress');
    expect(player.results[0]).toMatchObject({ setsDone: 1, repsDone: 8 });
  });

  it('rejects invalid events and keeps the state', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const s = usePlayerStore.getState();
    s.begin(ids, exercises);
    const before = usePlayerStore.getState().active;
    expect(s.dispatch({ type: 'PAUSE', now: T0 })).toBe(false); // not started yet
    expect(usePlayerStore.getState().active).toBe(before);
  });

  it('ignores events when no workout is active', () => {
    expect(usePlayerStore.getState().dispatch({ type: 'START', now: T0 })).toBe(false);
  });

  it('persists every change and resumes it after an app restart', async () => {
    const s = usePlayerStore.getState();
    s.begin(ids, exercises);
    s.dispatch({ type: 'START', now: T0 });
    s.dispatch({ type: 'PAUSE', now: T0 + 5_000 });
    const saved = usePlayerStore.getState().active;
    expect(JSON.parse(kv.get('workout-player')!).state.active).toEqual(saved);

    usePlayerStore.setState({ active: null }, false); // simulate a fresh process...
    kv.set('workout-player', JSON.stringify({ state: { active: saved }, version: 1 })); // ...with the saved copy
    await usePlayerStore.persist.rehydrate();
    expect(usePlayerStore.getState().active).toEqual(saved);
    expect(usePlayerStore.getState().dispatch({ type: 'RESUME', now: T0 + 60_000 })).toBe(true);
  });

  it('clear removes the session from storage', () => {
    usePlayerStore.getState().begin(ids, exercises);
    usePlayerStore.getState().clear();
    expect(JSON.parse(kv.get('workout-player')!).state.active).toBeNull();
  });
});

describe('launchDecision', () => {
  const active = { ...ids, player: {} as never };
  it.each([
    ['nothing persisted', null, 's1', 'u1', 'start'],
    ['same session', active, 's1', 'u1', 'resume'],
    ['another session open', active, 's2', 'u1', 'conflict'],
    ["another account's leftover", active, 's2', 'u2', 'start'],
  ] as const)('%s -> %s', (_, a, sessionId, userId, out) => expect(launchDecision(a, sessionId, userId)).toBe(out));
});
