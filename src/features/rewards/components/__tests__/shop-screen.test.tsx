import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Alert, type AlertButton } from 'react-native';

import type { ShopItem } from '@/infrastructure/repositories/economy-repository';

import { ShopScreen } from '../shop-screen';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
// economyErrorCode lives next to the repository, whose module creates the Supabase client.
jest.mock('@/infrastructure/supabase/client', () => ({ supabase: {} }));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
let mockOnline = true;
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isInternetReachable: mockOnline }) }));
jest.mock('@/features/coach', () => ({ CoachArt: () => null }));
jest.mock('@/features/workouts/hooks/use-plans', () => ({ usePlans: () => ({ data: undefined }) }));
let mockShields = 0;
jest.mock('@/features/retention/hooks/use-coach-state', () => ({
  useCoachState: () => ({ data: { streak: { shieldsHeld: mockShields } } }),
}));

const item = (code: string, kind: ShopItem['kind'], price: number, title = code): ShopItem => ({
  id: `id-${code}`,
  code,
  kind,
  title,
  price,
  plan_id: kind === 'program_unlock' ? 'plan-3' : null,
});
const items = [
  item('streak-shield', 'streak_shield', 100, 'Streak Shield'),
  item('band-coral', 'cosmetic', 60, 'Coral Sweatband'),
  item('band-gold', 'cosmetic', 120, 'Gold Sweatband'),
  item('outfit-boxer', 'cosmetic', 300, 'Title Fight'),
  item('outfit-yoga', 'cosmetic', 200, 'Yoga Flow'),
  item('program-03', 'program_unlock', 300, 'Unlock Mastery'),
];

type Query<T> = { data?: T; isPending: boolean; isError: boolean; refetch: jest.Mock };
const ok = <T,>(data: T): Query<T> => ({ data, isPending: false, isError: false, refetch: jest.fn() });
let mockShop: Query<{ items: ShopItem[]; owned: string[] }>;
let mockWallet: Query<{ coins: number; xp: number }>;
const mockMutate = jest.fn();
const mockSetCoach = jest.fn();
jest.mock('@/features/retention/hooks/use-economy', () => ({
  useShop: () => mockShop,
  useWallet: () => mockWallet,
  useCoachChoice: () => ({ data: { coach: 'sis', coach_outfit: 'outfit-yoga', coach_band: null } }),
  useSetCoach: () => ({ mutate: mockSetCoach }),
  usePurchase: () => ({ mutate: mockMutate, isPending: false }),
}));

const alertSpy = jest.spyOn(Alert, 'alert');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** Presses the confirm button of the last Alert. */
const confirmLastAlert = async () => {
  const buttons = alertSpy.mock.calls.at(-1)?.[2] as AlertButton[];
  await act(async () => buttons.at(-1)?.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockShields = 0;
  mockShop = ok({ items, owned: ['id-outfit-yoga', 'id-band-gold', 'id-program-03'] });
  mockWallet = ok({ coins: 150, xp: 120 });
});

test('loading shows skeletons only', async () => {
  mockShop = { isPending: true, isError: false, refetch: jest.fn() };
  await render(<ShopScreen />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
});

test('error offers a retry that refetches', async () => {
  mockShop = { isPending: false, isError: true, refetch: jest.fn() };
  await render(<ShopScreen />);
  await fireEvent.press(button('Try again'));
  expect(mockShop.refetch).toHaveBeenCalled();
  expect(mockWallet.refetch).toHaveBeenCalled();
});

test('empty catalog shows the empty state', async () => {
  mockShop = ok({ items: [], owned: [] });
  await render(<ShopScreen />);
  expect(screen.getByText('The shop is empty')).toBeTruthy();
});

test('shows the right control per item: buy, short, owned, equip, equipped', async () => {
  await render(<ShopScreen />);
  expect(screen.getByText('Balance')).toBeTruthy();
  expect(screen.getByText('0 of 2 held')).toBeTruthy();
  expect(button('Buy for 100')).toBeTruthy(); // shield
  expect(button('Buy for 60')).toBeTruthy(); // coral band
  expect(button('Need 150 more coins').props.accessibilityState).toMatchObject({ disabled: true }); // boxer
  expect(screen.getByText('Equipped')).toBeTruthy(); // yoga is worn
  expect(button('Equip')).toBeTruthy(); // gold band owned, not worn
  expect(screen.getByText('Owned')).toBeTruthy(); // program
});

test('equip writes the shop code to the coach', async () => {
  await render(<ShopScreen />);
  await fireEvent.press(button('Equip'));
  expect(mockSetCoach).toHaveBeenCalledWith({ coach_band: 'band-gold' }, expect.anything());
});

test('a full shield slot disables buying shields', async () => {
  mockShields = 2;
  await render(<ShopScreen />);
  expect(screen.getByText('2 of 2 held')).toBeTruthy();
  expect(button('Max shields held').props.accessibilityState).toMatchObject({ disabled: true });
});

test('buying confirms price and balance, then celebrates', async () => {
  await render(<ShopScreen />);
  await fireEvent.press(button('Buy for 60'));
  expect(alertSpy).toHaveBeenCalledWith('Buy Coral Sweatband?', "60 coins. You'll have 90 coins left.", expect.any(Array));
  await confirmLastAlert();
  expect(mockMutate).toHaveBeenCalledWith('id-band-coral', expect.anything());
  await act(async () => mockMutate.mock.calls[0][1].onSuccess(90));
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  expect(screen.getByText('Unlocked!')).toBeTruthy();
});

test('a server refusal shows friendly copy', async () => {
  await render(<ShopScreen />);
  await fireEvent.press(button('Buy for 100'));
  await confirmLastAlert();
  await act(async () => mockMutate.mock.calls[0][1].onError(new Error('shield_limit')));
  expect(alertSpy).toHaveBeenLastCalledWith('Shield slots full', expect.stringContaining('up to 2 shields'));
  expect(screen.queryByText('+1 shield')).toBeNull();
});

test('offline: a note, and buying is disabled', async () => {
  mockOnline = false;
  await render(<ShopScreen />);
  expect(screen.getByText("You're offline. Purchases need a connection.")).toBeTruthy();
  expect(button('Buy for 60').props.accessibilityState).toMatchObject({ disabled: true });
});
