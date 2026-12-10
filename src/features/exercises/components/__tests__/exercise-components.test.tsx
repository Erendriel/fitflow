import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import type { Exercise } from '../../schemas';
import { emptyFilters, type ExerciseFilters as Filters } from '../../services/filter-exercises';
import { ExerciseCard } from '../exercise-card';
import { ExerciseFilters } from '../exercise-filters';
import { FavoriteToggle } from '../favorite-toggle';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
// FavoriteButton (same module as FavoriteToggle) pulls in the app's Supabase client.
jest.mock('@/infrastructure/supabase/client', () => ({ supabase: {} }));

const pushUp: Exercise = {
  id: 'e1',
  slug: 'push-up',
  name: 'Push-up',
  description: 'A classic.',
  instructions: [],
  tips: [],
  category: 'chest',
  muscle_groups: ['chest'],
  difficulty: 'beginner',
  equipment: ['none'],
  image_url: null,
  video_url: null,
  default_reps: 12,
  default_seconds: null,
};

describe('ExerciseCard', () => {
  it('shows name, difficulty and target, and opens on press', async () => {
    const onPress = jest.fn();
    await render(<ExerciseCard exercise={pushUp} favorite={false} onPress={onPress} />);
    expect(screen.getByText('Push-up')).toBeTruthy();
    expect(screen.getByText('Beginner')).toBeTruthy();
    expect(screen.getByText('12 reps')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Push-up, Chest, Beginner, 12 reps' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('announces favorites', async () => {
    await render(<ExerciseCard exercise={{ ...pushUp, default_reps: null, default_seconds: 30 }} favorite onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Push-up, Chest, Beginner, 30 sec, Favorite' })).toBeTruthy();
  });
});

describe('FavoriteToggle', () => {
  it.each([
    [false, 'Add to favorites'],
    [true, 'Remove from favorites'],
  ])('selected=%p is labelled "%s" and toggles with a haptic', async (selected, name) => {
    const onToggle = jest.fn();
    await render(<FavoriteToggle selected={selected} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name });
    expect(button.props.accessibilityState).toEqual({ selected });
    await fireEvent.press(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalled();
  });
});

describe('ExerciseFilters', () => {
  const setup = async (filters: Partial<Filters> = {}) => {
    const onChange = jest.fn();
    await render(
      <ExerciseFilters filters={{ ...emptyFilters, ...filters }} onChange={onChange} resultCount={3} fromCache={false} />,
    );
    return onChange;
  };

  it('selects a category and shows the result count', async () => {
    const onChange = await setup();
    expect(screen.getByText('3 exercises')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Chest' }));
    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters, category: 'chest' });
  });

  it('deselects the selected category', async () => {
    const onChange = await setup({ category: 'chest' });
    const chip = screen.getByRole('button', { name: 'Chest' });
    expect(chip.props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(chip);
    expect(onChange).toHaveBeenCalledWith(emptyFilters);
  });

  it('toggles equipment and favorites independently', async () => {
    const onChange = await setup({ equipment: ['dumbbells'] });
    await fireEvent.press(screen.getByRole('button', { name: 'Bands' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, equipment: ['dumbbells', 'resistance_bands'] });
    await fireEvent.press(screen.getByRole('button', { name: 'Dumbbells' }));
    expect(onChange).toHaveBeenLastCalledWith(emptyFilters);
    await fireEvent.press(screen.getByRole('button', { name: 'Favorites' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...emptyFilters, equipment: ['dumbbells'], favoritesOnly: true });
  });

  it('clears every filter at once', async () => {
    const onChange = await setup({ query: 'press', difficulty: 'advanced', favoritesOnly: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Clear all' }));
    expect(onChange).toHaveBeenCalledWith(emptyFilters);
  });

  it('shows the offline indicator for cached data', async () => {
    const onChange = jest.fn();
    await render(<ExerciseFilters filters={emptyFilters} onChange={onChange} resultCount={1} fromCache />);
    expect(screen.getByText('1 exercise')).toBeTruthy();
    expect(screen.getByText('Offline. Showing saved exercises.')).toBeTruthy();
  });
});
