import { Alert } from 'react-native';

import type { PlayerState } from '../services/session-machine';

type EndActions = { finish: () => void; cancel: () => void; discard: () => void };

/**
 * "End workout": finish now (saved as done so far), cancel (saved as cancelled) or keep going.
 * Cancelling with no set done also offers to discard it, so empty sessions don't clutter history.
 */
export function confirmEndWorkout(player: PlayerState, { finish, cancel, discard }: EndActions) {
  const anySetDone = player.results.some((r) => r.setsDone > 0);
  Alert.alert('End workout?', 'Finish now to save what you have done, or cancel this workout.', [
    { text: 'Finish now', onPress: finish },
    {
      text: 'Cancel workout',
      style: 'destructive',
      onPress: () =>
        anySetDone
          ? cancel()
          : Alert.alert('No sets done yet', 'Save this workout as cancelled, or discard it?', [
              { text: 'Save as cancelled', onPress: cancel },
              { text: 'Discard', style: 'destructive', onPress: discard },
            ]),
    },
    { text: 'Keep going', style: 'cancel' },
  ]);
}
