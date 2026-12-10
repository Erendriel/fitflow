import { useState } from 'react';

import { MyPlan } from '@/features/workouts/components/my-plan';
import { WorkoutsSegments, type WorkoutsSegment } from '@/features/workouts/components/workouts-segments';
import { Screen } from '@/shared/layouts';

export default function WorkoutsScreen() {
  const [segment, setSegment] = useState<WorkoutsSegment>('plan');
  return (
    <Screen edges={[]}>
      <WorkoutsSegments value={segment} onChange={setSegment} />
      {segment === 'plan' ? <MyPlan /> : null /* TODO(lead): mount <ExerciseLibrary /> */}
    </Screen>
  );
}
