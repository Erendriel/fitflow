import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { MOODS } from '@/features/retention';

import { coachLabel } from '../../coaches';

import { CoachAvatar } from '../coach-avatar';
import { CoachFigure } from '../coach-figure';
import { CoachPicker } from '../coach-picker';
import { ExerciseDemo } from '../exercise-demo';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));

describe('CoachAvatar', () => {
  it.each(MOODS)('renders Gymbro and Gymsis looking %s', async (mood) => {
    await render(
      <>
        <CoachAvatar coach="bro" mood={mood} size={96} />
        <CoachAvatar coach="sis" mood={mood} size={64} physique="skeleton" outfit="superhero" band="band-gold" />
      </>,
    );
    expect(screen.getByRole('image', { name: coachLabel('bro', mood) })).toBeTruthy();
    expect(screen.getByRole('image', { name: coachLabel('sis', mood) })).toBeTruthy();
  });

  it('shows the grave when gone, and the coach again after the shake', async () => {
    jest.useFakeTimers();
    try {
      const view = await render(<CoachAvatar coach="sis" mood="gone" band="band-coral" size={96} />);
      expect(screen.getByRole('image', { name: 'Gymsis is gone. Train to bring them back' })).toBeTruthy();
      await view.rerender(<CoachAvatar coach="sis" mood="hyped" physique="buff" size={96} />);
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(screen.getByRole('image', { name: 'Gymsis looks hyped' })).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('CoachPicker', () => {
  it('marks the selected coach and reports a new choice with a haptic', async () => {
    const onChange = jest.fn();
    await render(<CoachPicker value="bro" onChange={onChange} />);
    expect(screen.getByRole('radio', { name: 'Gymbro' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('radio', { name: 'Gymsis' }).props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(screen.getByRole('radio', { name: 'Gymsis' }));
    expect(onChange).toHaveBeenCalledWith('sis');
    expect(Haptics.selectionAsync).toHaveBeenCalled();
  });
});

describe('CoachFigure', () => {
  it('renders a standing coach with every physique', async () => {
    for (const physique of ['buff', 'fit', 'lean', 'skinny', 'skeleton'] as const) {
      await render(<CoachFigure coach="sis" mood="angry" physique={physique} outfit="boxer" size={120} />);
      expect(screen.getByRole('image', { name: 'Gymsis looks angry' })).toBeTruthy();
    }
  });

  it('renders the grave for the gone mood', async () => {
    await render(<CoachFigure coach="bro" mood={'gone'} size={120} />);
    expect(screen.getByRole('image', { name: 'Gymbro is gone. Train to bring them back' })).toBeTruthy();
  });
});

describe('ExerciseDemo', () => {
  it('toggles play and pause', async () => {
    await render(<ExerciseDemo slug="push-up" coach="bro" size={160} />);
    expect(screen.getByRole('image', { name: 'Gymbro demonstrating push up' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pause push up demo' }));
    expect(screen.getByRole('button', { name: 'Play push up demo' })).toBeTruthy();
  });

  it('renders nothing for an exercise without a demo', async () => {
    await render(<ExerciseDemo slug="battle-ropes" coach="sis" size={160} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
