import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '../button';
import { Chip } from '../chip';
import { EmptyState } from '../empty-state';
import { ErrorState } from '../error-state';
import { ProgressRing } from '../progress-ring';
import { TextField } from '../text-field';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button title="Start" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['disabled', { disabled: true }, { disabled: true, busy: false }],
    ['loading', { loading: true }, { disabled: true, busy: true }],
  ])('blocks onPress when %s', async (_, props, state) => {
    const onPress = jest.fn();
    await render(<Button title="Save" onPress={onPress} {...props} />);
    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.props.accessibilityState).toEqual(state);
  });
});

describe('Chip', () => {
  it('exposes the selected state', async () => {
    await render(<Chip label="Strength" selected onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Strength' }).props.accessibilityState).toEqual({ selected: true });
  });
});

describe('TextField', () => {
  it('shows the label and error', async () => {
    await render(<TextField label="Email" error="Enter a valid email" />);
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Enter a valid email')).toBeTruthy();
  });
});

describe('ProgressRing', () => {
  it.each([
    [-0.5, 0],
    [0.42, 42],
    [1.7, 100],
  ])('clamps progress %p to %p', async (progress, now) => {
    await render(<ProgressRing progress={progress} accessibilityLabel="Weekly goal" />);
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 0, max: 100, now });
  });
});

describe('ErrorState', () => {
  it('calls onRetry from "Try again"', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState onRetry={onRetry} />);
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState', () => {
  it('runs the action', async () => {
    const onPress = jest.fn();
    await render(<EmptyState title="No workouts yet" action={{ label: 'Browse plans', onPress }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Browse plans' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
