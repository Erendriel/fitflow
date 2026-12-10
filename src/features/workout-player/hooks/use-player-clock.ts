import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { canTransition, currentStep, stepRemainingMs, type PlayerState } from '../services/session-machine';
import { usePlayerStore } from '../store';

import { useNow } from './use-now';

const TICK_MS = 250;
const REST_WARNING_MS = 3_000;

const sync = () => {
  const player = usePlayerStore.getState().active?.player;
  if (player && canTransition(player, 'SYNC')) usePlayerStore.getState().dispatch({ type: 'SYNC', now: Date.now() });
};

/**
 * Drives the player's clock: re-renders ~4x a second while running, catches up after the
 * app was backgrounded or killed, and auto-advances timed steps that reach zero.
 * Returns `now` for the selectors.
 */
export function usePlayerClock(player: PlayerState) {
  const now = useNow(TICK_MS, player.status === 'in_progress');
  const remaining = stepRemainingMs(player, now);
  const step = currentStep(player);
  const running = player.status === 'in_progress';
  const warnedStep = useRef(-1);

  // Mount (incl. resume after a kill) and every return to the foreground.
  useEffect(() => {
    sync();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!running || remaining === null) return;
    if (remaining === 0) {
      if (step.kind === 'work') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      sync();
    } else if (step.kind === 'rest' && remaining <= REST_WARNING_MS && warnedStep.current !== player.stepIndex) {
      warnedStep.current = player.stepIndex;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [running, remaining, step.kind, player.stepIndex]);

  return now;
}
