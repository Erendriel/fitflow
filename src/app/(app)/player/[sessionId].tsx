import { useLocalSearchParams } from 'expo-router';

import { WorkoutPlayer } from '@/features/workout-player';

export default function PlayerScreen() {
  const { sessionId, planSessionId } = useLocalSearchParams<{ sessionId: string; planSessionId?: string }>();
  return <WorkoutPlayer sessionId={sessionId} planSessionId={planSessionId ?? ''} />;
}
