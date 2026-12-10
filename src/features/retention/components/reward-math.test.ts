import { expectedReward, rewardLabel, type RewardSession } from './reward-math';

const base: RewardSession = {
  status: 'completed',
  activeSeconds: 22 * 60 + 30,
  anySkipped: false,
  hasExercises: true,
  rewardedEarlierToday: 0,
};

describe('expectedReward', () => {
  it.each<[string, Partial<RewardSession>, ReturnType<typeof expectedReward>]>([
    ['clean session: bonus coins, XP per whole minute', {}, { coins: 15, xp: 42 }],
    ['a skipped exercise loses the bonus', { anySkipped: true }, { coins: 10, xp: 42 }],
    ['no exercise rows: no bonus', { hasExercises: false }, { coins: 10, xp: 42 }],
    ['exactly 5 minutes counts', { activeSeconds: 300 }, { coins: 15, xp: 25 }],
    ['under 5 minutes pays nothing', { activeSeconds: 299 }, null],
    ['XP caps at 60 minutes', { activeSeconds: 3 * 3600 }, { coins: 15, xp: 80 }],
    ['cancelled pays nothing', { status: 'cancelled' }, null],
    ['third of the day still pays', { rewardedEarlierToday: 2 }, { coins: 15, xp: 42 }],
    ['fourth of the day pays nothing', { rewardedEarlierToday: 3 }, null],
  ])('%s', (_name, patch, expected) => {
    expect(expectedReward({ ...base, ...patch })).toEqual(expected);
  });

  it('labels the reward', () => {
    expect(rewardLabel({ coins: 15, xp: 42 })).toBe('+15 coins · +42 XP');
  });
});
