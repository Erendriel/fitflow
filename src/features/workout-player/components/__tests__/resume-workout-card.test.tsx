import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { usePlayerStore } from '../../store';
import { ResumeWorkoutCard } from '../resume-workout-card';

jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
let mockUserId = 'u1';
jest.mock('@/features/auth/session-provider', () => ({
  useSession: () => ({ session: { user: { id: mockUserId } } }),
}));

const ids = { sessionId: 's1', planSessionId: 'ps1', name: 'Upper body', userId: 'u1', estMinutes: 30 };
const exercises = [{ exerciseId: 'e1', name: 'Push-up', sets: 1, reps: 10, seconds: null, restSeconds: 0 }];

beforeEach(() => {
  mockUserId = 'u1';
  usePlayerStore.getState().clear();
});

test('hidden when no workout has started', async () => {
  usePlayerStore.getState().begin(ids, exercises); // overview only: not started
  await render(<ResumeWorkoutCard />);
  expect(screen.queryByRole('button')).toBeNull();
});

test('resumes an in-progress workout of the signed-in user', async () => {
  usePlayerStore.getState().begin(ids, exercises);
  usePlayerStore.getState().dispatch({ type: 'START', now: Date.now() });
  await render(<ResumeWorkoutCard />);
  await fireEvent.press(screen.getByRole('button', { name: 'Resume Upper body' }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/player/[sessionId]',
    params: { sessionId: 's1', planSessionId: 'ps1' },
  });
});

test("never offers another account's workout", async () => {
  usePlayerStore.getState().begin(ids, exercises);
  usePlayerStore.getState().dispatch({ type: 'START', now: Date.now() });
  mockUserId = 'someone-else';
  await render(<ResumeWorkoutCard />);
  expect(screen.queryByRole('button')).toBeNull();
});
