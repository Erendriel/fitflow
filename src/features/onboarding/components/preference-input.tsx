import { defaultTrainingDays } from '@/features/retention';

import {
  dayOptions,
  equipmentOptions,
  goals,
  labels,
  levels,
  locations,
  minuteOptions,
  toggleEquipment,
  type Draft,
  type PreferenceField,
} from '../schemas';
import { ChoiceList } from './choice-list';
import { NumberPicker } from './number-picker';

export const preferenceCopy: Record<PreferenceField, { title: string; subtitle: string }> = {
  goal: { title: "What's your main goal?", subtitle: 'Your plan is built around it.' },
  level: { title: 'How experienced are you?', subtitle: 'Be honest: we can always step it up.' },
  daysPerWeek: { title: 'How many days a week?', subtitle: 'Pick what you can keep up, not your best week.' },
  sessionMinutes: { title: 'How long per session?', subtitle: 'Including a short warm-up.' },
  location: { title: 'Where will you train?', subtitle: 'We match plans to the space you have.' },
  equipment: { title: 'What equipment do you have?', subtitle: 'Select all that apply.' },
};

const descriptions = {
  goal: {
    lose_weight: 'Burn fat with circuits and conditioning',
    build_muscle: 'Get stronger and add muscle',
    improve_endurance: 'Go longer with runs and intervals',
    stay_active: 'Light, regular sessions to keep moving',
    general_fitness: 'A balanced mix of strength and cardio',
  },
  level: {
    beginner: 'New to training, or coming back after a break',
    intermediate: 'Training regularly for a few months',
    advanced: 'Training consistently for a year or more',
  },
  location: {
    home: 'Living room, bedroom, any small space',
    gym: 'Machines, racks and free weights',
    outdoors: 'Park, track or trail',
  },
  equipment: {
    none: 'Bodyweight only',
    dumbbells: 'A pair or an adjustable set',
    resistance_bands: 'Loop or tube bands',
    full_gym: 'Barbells, machines and cables',
  },
} as const;

const choices = <T extends string>(values: readonly T[], field: keyof typeof descriptions) =>
  values.map((value) => ({
    value,
    label: (labels[field] as Record<T, string>)[value],
    description: (descriptions[field] as Record<T, string>)[value],
  }));

type Props = { field: PreferenceField; draft: Draft; onChange: (patch: Draft) => void };

/** The control for one preference. Shared by onboarding steps and the edit-profile screen. */
export function PreferenceInput({ field, draft, onChange }: Props) {
  switch (field) {
    case 'goal':
      return <ChoiceList options={choices(goals, 'goal')} isSelected={(v) => v === draft.goal} onSelect={(goal) => onChange({ goal })} />;
    case 'level':
      return <ChoiceList options={choices(levels, 'level')} isSelected={(v) => v === draft.level} onSelect={(level) => onChange({ level })} />;
    case 'location':
      return (
        <ChoiceList
          options={choices(locations, 'location')}
          isSelected={(v) => v === draft.location}
          onSelect={(location) => onChange({ location })}
        />
      );
    case 'equipment':
      return (
        <ChoiceList
          multiple
          options={choices(equipmentOptions, 'equipment')}
          isSelected={(v) => !!draft.equipment?.includes(v)}
          onSelect={(item) => onChange({ equipment: toggleEquipment(draft.equipment ?? [], item) })}
        />
      );
    case 'daysPerWeek':
      return (
        <NumberPicker
          options={dayOptions}
          value={draft.daysPerWeek}
          // A new weekly goal resets the picked weekdays to its default spread.
          onChange={(daysPerWeek) =>
            daysPerWeek !== draft.daysPerWeek && onChange({ daysPerWeek, trainingDays: defaultTrainingDays(daysPerWeek) })
          }
          describe={(n) => `${n} ${n === 1 ? 'day' : 'days'} a week`}
        />
      );
    case 'sessionMinutes':
      return (
        <NumberPicker
          options={minuteOptions}
          value={draft.sessionMinutes}
          unit="min"
          onChange={(sessionMinutes) => onChange({ sessionMinutes })}
          describe={(n) => `${n} minutes`}
        />
      );
  }
}
