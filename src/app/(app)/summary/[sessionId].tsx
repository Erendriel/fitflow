import { useLocalSearchParams } from 'expo-router';

import { WorkoutSummary } from '@/features/workout-player';

export default function SummaryScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  return <WorkoutSummary sessionId={sessionId} />;
}
