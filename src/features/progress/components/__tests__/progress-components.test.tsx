import { fireEvent, render, screen } from '@testing-library/react-native';

import { addDays, toLocalDay } from '@/core/dates';
import type { StoredSession } from '@/infrastructure/repositories/session-repository';

import { computeProgress } from '../../services/progress';
import { session } from '../../services/test-utils';
import { AchievementsGrid } from '../achievements-grid';
import { ProgressScreen, ProgressView } from '../progress-screen';
import { SummaryProgress } from '../summary-progress';
import { WeeklyChart, weeklyChartLabel } from '../weekly-chart';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../../hooks/use-progress', () => ({ useProgressStats: jest.fn() }));

const { useProgressStats } = jest.requireMock<{ useProgressStats: jest.Mock }>('../../hooks/use-progress');
const { router } = jest.requireMock<{ router: { push: jest.Mock } }>('expo-router');

// Wednesday 9 Dec 2026, 18:00 local. Sessions at local noon so the device's zone never matters.
const now = new Date(2026, 11, 9, 18);
const at = (daysAgo: number, over: Partial<StoredSession> = {}) =>
  session(new Date(2026, 11, 9 - daysAgo, 12).toISOString(), over);

// Mon, Tue, Wed this week (3-day streak), one last week, one cancelled.
const fixtures: StoredSession[] = [
  at(0, { activeSeconds: 1500, name: 'Upper body' }),
  at(0, { status: 'cancelled', name: 'Core' }),
  at(1, { activeSeconds: 2100 }),
  at(2, { activeSeconds: 1800 }),
  at(8, { activeSeconds: 1200 }),
];
const stats = computeProgress(fixtures, { now, target: 4 });

beforeEach(() => jest.clearAllMocks());

describe('ProgressView', () => {
  it('renders stats computed from the sessions', async () => {
    await render(<ProgressView stats={stats} sessions={fixtures} />);
    expect(screen.getByLabelText('Workouts: 4')).toBeTruthy();
    expect(screen.getByLabelText('Minutes: 110')).toBeTruthy();
    expect(screen.getByLabelText('Avg length: 28 min')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: '3 of 4 workouts this week' })).toBeTruthy();
    expect(screen.getByLabelText('Current streak 3 days. Longest streak 3 days.')).toBeTruthy();
    expect(screen.getByText('Upper body')).toBeTruthy();
    expect(screen.getByText('Cancelled')).toBeTruthy();
  });

  it('limits history and expands with Show all', async () => {
    const many = Array.from({ length: 7 }, (_, i) => at(i, { name: `Workout ${i}` }));
    await render(<ProgressView stats={computeProgress(many, { now, target: 4 })} sessions={many} />);
    expect(screen.queryByText('Workout 6')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getByText('Workout 6')).toBeTruthy();
  });
});

describe('ProgressScreen states', () => {
  const base = { stats: undefined, sessions: undefined, isPending: false, isError: false, refetch: jest.fn() };

  it('shows the empty state with a CTA', async () => {
    useProgressStats.mockReturnValue({ ...base, sessions: [], stats: computeProgress([], { now, target: 3 }) });
    await render(<ProgressScreen />);
    expect(screen.getByText('No workouts yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start your first workout' }));
    expect(router.push).toHaveBeenCalledWith('/workouts');
  });

  it('shows an error with retry', async () => {
    useProgressStats.mockReturnValue({ ...base, isError: true });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(base.refetch).toHaveBeenCalled();
  });
});

describe('AchievementsGrid', () => {
  it('labels locked and unlocked badges and expands the requirement', async () => {
    await render(<AchievementsGrid achievements={stats.achievements} />);
    expect(screen.getByRole('button', { name: /^First Step, Unlocked / })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Consistency, Unlocked / })).toBeTruthy();
    const locked = screen.getByRole('button', { name: 'Getting Stronger, Locked · 4/10' });
    expect(screen.queryByText('Complete 10 workouts.')).toBeNull();
    await fireEvent.press(locked);
    expect(screen.getByText('Complete 10 workouts.')).toBeTruthy();
    expect(locked.props.accessibilityState).toMatchObject({ expanded: true });
  });
});

describe('WeeklyChart', () => {
  it('exposes an accessible summary of the bars', async () => {
    await render(<WeeklyChart weeks={stats.weeks} target={4} />);
    const chart = screen.getByRole('image');
    expect(chart.props.accessibilityLabel).toBe(weeklyChartLabel(stats.weeks, 4));
    expect(chart.props.accessibilityLabel).toMatch(/^Workouts per week, last 8 weeks, 4 in total, goal 4 per week\./);
    expect(chart.props.accessibilityLabel).toMatch(/this week: 3\.$/);
  });
});

describe('SummaryProgress', () => {
  it('shows achievements unlocked by the given session only', async () => {
    const first = at(0);
    useProgressStats.mockReturnValue({
      stats: computeProgress([first], { now, target: 3 }),
      sessions: [first],
      isPending: false,
      isError: false,
    });
    await render(<SummaryProgress sessionId={first.id} />);
    expect(screen.getByLabelText('Achievement unlocked: First Step. Complete your first workout.')).toBeTruthy();
    expect(screen.getByText('1 of 3 workouts this week')).toBeTruthy();
  });

  it('renders nothing on error', async () => {
    useProgressStats.mockReturnValue({ isError: true, isPending: false });
    await render(<SummaryProgress sessionId="x" />);
    expect(screen.toJSON()).toBeNull();
  });
});

// Keeps the fixtures honest: they must fall on the expected local days.
test('fixture days', () => {
  expect(toLocalDay(fixtures[0].startedAt)).toBe(toLocalDay(now));
  expect(toLocalDay(fixtures[4].startedAt)).toBe(addDays(toLocalDay(now), -8));
});
