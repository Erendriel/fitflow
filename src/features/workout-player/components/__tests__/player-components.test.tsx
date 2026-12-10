import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { createPlayer, transition, type PlayerEvent, type PlayerState } from '../../services/session-machine';
import type { PrescribedExercise } from '../../services/steps';
import { ActiveWorkout } from '../active-workout';
import { Countdown } from '../countdown';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('@/features/exercises', () => ({ useExercise: () => ({ data: null }) }));
jest.mock('@/features/retention/hooks/use-economy', () => ({ useCoachChoice: () => ({ data: undefined }) }));
jest.mock('@/features/exercises/components/exercise-image', () => ({ ExerciseImage: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const exercises: PrescribedExercise[] = [
  { exerciseId: 'squat', name: 'Squat', sets: 2, reps: 10, seconds: null, restSeconds: 30 },
  { exerciseId: 'plank', name: 'Plank', sets: 1, reps: null, seconds: 45, restSeconds: 0 },
];
const T0 = 1_700_000_000_000;

function started(): PlayerState {
  const r = transition(createPlayer(exercises), { type: 'START', now: T0 });
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

async function renderPlayer(player = started()) {
  const dispatch = jest.fn<void, [PlayerEvent]>();
  const onDiscard = jest.fn();
  await render(<ActiveWorkout player={player} now={T0 + 1_000} dispatch={dispatch} onDiscard={onDiscard} />);
  return { dispatch, onDiscard };
}

/** Presses the button with `text` in the most recent Alert.alert call. */
const pressAlert = (alert: jest.SpyInstance, text: string) =>
  (alert.mock.calls.at(-1)![2] as AlertButton[]).find((b) => b.text === text)!.onPress!();

describe('Countdown', () => {
  it.each([
    [65_000, '1:05', '1 minute 5 seconds'],
    [9_200, '0:10', '10 seconds'],
    [0, '0:00', '0 seconds'],
  ])('shows %p ms as %s', async (ms, face, spoken) => {
    await render(<Countdown remainingMs={ms} totalMs={90_000} label="Rest" size={200} />);
    expect(screen.getByText(face)).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: `Rest: ${spoken} remaining` })).toBeTruthy();
  });
});

describe('ActiveWorkout', () => {
  it('shows the set and target reps', async () => {
    await renderPlayer();
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.getByText(/Set 1 of 2/)).toBeTruthy();
    expect(screen.getByText('10')).toBeTruthy();
  });

  it('"Done set" completes the step with the adjusted reps', async () => {
    const { dispatch } = await renderPlayer();
    await fireEvent.press(screen.getByRole('button', { name: 'One rep more' }));
    await fireEvent.press(screen.getByRole('button', { name: 'One rep more' }));
    await fireEvent.press(screen.getByRole('button', { name: 'One rep less' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done set' }));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'COMPLETE_STEP', reps: 11 }));
  });

  it('disables Previous on the first exercise', async () => {
    const { dispatch } = await renderPlayer();
    const previous = screen.getByRole('button', { name: 'Previous' });
    expect(previous.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(previous);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('enables Previous on a later exercise', async () => {
    const r = transition(started(), { type: 'SKIP_EXERCISE', now: T0 + 500 });
    if (!r.ok) throw new Error(r.reason);
    const { dispatch } = await renderPlayer(r.state);
    await fireEvent.press(screen.getByRole('button', { name: 'Previous' }));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'PREVIOUS_EXERCISE' }));
  });

  it('pauses, and a paused player offers Resume and blocks Done set', async () => {
    const { dispatch } = await renderPlayer();
    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'PAUSE' }));

    const r = transition(started(), { type: 'PAUSE', now: T0 + 500 });
    if (!r.ok) throw new Error(r.reason);
    await renderPlayer(r.state);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done set' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  describe('End workout', () => {
    let alert: jest.SpyInstance;
    beforeEach(() => (alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})));
    afterEach(() => alert.mockRestore());

    it('asks before ending; "Keep going" changes nothing', async () => {
      const { dispatch } = await renderPlayer();
      await fireEvent.press(screen.getByRole('button', { name: 'End workout' }));
      expect(alert).toHaveBeenCalledTimes(1);
      const buttons = (alert.mock.calls[0][2] as AlertButton[]).map((b) => b.text);
      expect(buttons).toEqual(['Finish now', 'Cancel workout', 'Keep going']);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('"Finish now" dispatches FINISH', async () => {
      const { dispatch } = await renderPlayer();
      await fireEvent.press(screen.getByRole('button', { name: 'End workout' }));
      pressAlert(alert, 'Finish now');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'FINISH' }));
    });

    it('with no set done, cancelling offers to discard', async () => {
      const { dispatch, onDiscard } = await renderPlayer();
      await fireEvent.press(screen.getByRole('button', { name: 'End workout' }));
      pressAlert(alert, 'Cancel workout');
      pressAlert(alert, 'Discard');
      expect(onDiscard).toHaveBeenCalled();
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('with sets done, cancelling saves it as cancelled', async () => {
      const r = transition(started(), { type: 'COMPLETE_STEP', now: T0 + 500 });
      if (!r.ok) throw new Error(r.reason);
      const { dispatch } = await renderPlayer(r.state);
      await fireEvent.press(screen.getByRole('button', { name: 'End workout' }));
      pressAlert(alert, 'Cancel workout');
      expect(alert).toHaveBeenCalledTimes(1);
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'CANCEL' }));
    });
  });
});
