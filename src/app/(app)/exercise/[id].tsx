import { useLocalSearchParams } from 'expo-router';

import { ExerciseDetail } from '@/features/exercises';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExerciseDetail id={id} />;
}
