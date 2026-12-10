import { useLocalSearchParams } from 'expo-router';

import { PlanSessionDetail } from '@/features/workouts/components/plan-session-detail';

export default function PlanSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlanSessionDetail id={id} />;
}
