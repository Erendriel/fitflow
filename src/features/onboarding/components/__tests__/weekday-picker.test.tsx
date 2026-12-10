import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { formatTrainingDays, WeekdayPicker } from '../weekday-picker';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  NotificationFeedbackType: { Warning: 'warning' },
}));

const day = (name: string) => screen.getByRole('checkbox', { name });

beforeEach(() => jest.clearAllMocks());

test('marks picked days and reports a toggle, sorted Mon..Sun', async () => {
  const onChange = jest.fn();
  await render(<WeekdayPicker value={[5, 1]} count={3} onChange={onChange} />);
  expect(day('Monday').props.accessibilityState).toMatchObject({ checked: true });
  expect(day('Tuesday').props.accessibilityState).toMatchObject({ checked: false });
  expect(screen.getByText('2 of 3 days picked. Pick 1 more.')).toBeTruthy();
  await fireEvent.press(day('Wednesday'));
  expect(onChange).toHaveBeenCalledWith([1, 3, 5]);
  expect(Haptics.selectionAsync).toHaveBeenCalled();
});

test('when full, refuses a new day with a warning but still lets one be unpicked', async () => {
  const onChange = jest.fn();
  await render(<WeekdayPicker value={[1, 3, 5]} count={3} onChange={onChange} />);
  expect(screen.getByText('3 of 3 days picked')).toBeTruthy();
  expect(day('Tuesday').props.accessibilityState).toMatchObject({ disabled: true });
  await fireEvent.press(day('Tuesday'));
  expect(onChange).not.toHaveBeenCalled();
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('warning');
  await fireEvent.press(day('Friday'));
  expect(onChange).toHaveBeenCalledWith([1, 3]);
});

test('formatTrainingDays lists short names in week order', () => {
  expect(formatTrainingDays([7, 1, 3])).toBe('Mon, Wed, Sun');
});
