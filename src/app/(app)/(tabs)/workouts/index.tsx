import { useState } from 'react';

import { ExerciseLibrary } from '@/features/exercises';
import { MyPlan } from '@/features/workouts/components/my-plan';
import { WorkoutsSegments, type WorkoutsSegment } from '@/features/workouts/components/workouts-segments';
import { Screen } from '@/shared/layouts';

export default function WorkoutsScreen() {
  const [segment, setSegment] = useState<WorkoutsSegment>('plan');
  const segments = <WorkoutsSegments value={segment} onChange={setSegment} />;

  // Each segment owns the scroll view (the library is virtualized), and it is the
  // screen's first scrollable child so the native large title collapses on iOS.
  if (segment === 'library') return <ExerciseLibrary header={segments} />;
  return (
    <Screen edges={[]} contentInsetAdjustmentBehavior="automatic">
      {segments}
      <MyPlan />
    </Screen>
  );
}
