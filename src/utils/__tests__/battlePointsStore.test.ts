import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  LIVE_BATTLE_POINTS_STORAGE_KEY,
  MAX_SINGLE_BATTLE_POINT_AWARD,
  awardLiveBattlePoints,
  BATTLE_REWARD_ITEMS,
  createEmptyBattlePointsState,
  loadBattlePointsState,
  redeemBattleReward,
  sanitizeBattlePointsState,
} from '../battlePointsStore.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('battlePointsStore (isolated Live Battle XP ledger)', () => {
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalLocalStorage !== undefined) {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it('tracks Coding Battle and O-NET Battle XP separately without touching main learning points storage', () => {
    localStorage.setItem('coderkids_points', '150');
    localStorage.setItem('coderkids_transactions', JSON.stringify([{ id: 'main_1', amount: 150 }]));

    const r1 = awardLiveBattlePoints({
      mode: 'coding',
      amount: 60,
      reason: 'อันดับ 1 Coding Battle',
      roomCode: 'CODE12',
      uniqueKey: 'battle_podium_coding_CODE12',
      nowMs: 1700000000000,
    });
    expect(r1.awarded).toBe(true);
    expect(r1.awardedAmount).toBe(60);
    expect(r1.state.codingBattlePoints).toBe(60);
    expect(r1.state.onetBattlePoints).toBe(0);
    expect(r1.state.totalBattlePoints).toBe(60);

    const r2 = awardLiveBattlePoints({
      mode: 'onet',
      amount: 90,
      reason: 'อันดับ 1 O-NET Battle',
      roomCode: 'ONET88',
      uniqueKey: 'battle_podium_onet_ONET88',
      nowMs: 1700000005000,
    });
    expect(r2.awarded).toBe(true);
    expect(r2.state.codingBattlePoints).toBe(60);
    expect(r2.state.onetBattlePoints).toBe(90);
    expect(r2.state.totalBattlePoints).toBe(150);
    expect(r2.state.transactions).toHaveLength(2);
    expect(r2.state.transactions[0].roomCode).toBe('ONET88');

    // Main learning XP pool must remain completely untouched
    expect(localStorage.getItem('coderkids_points')).toBe('150');
    expect(JSON.parse(localStorage.getItem('coderkids_transactions') || '[]')).toHaveLength(1);
    expect(loadBattlePointsState().totalBattlePoints).toBe(150);
  });

  it('deduplicates repeated awards sharing the same uniqueKey and ignores non-positive amounts', () => {
    const first = awardLiveBattlePoints({
      mode: 'coding',
      amount: 45,
      reason: 'รางวัลห้อง 111222',
      roomCode: '111222',
      uniqueKey: 'battle_close_coding_111222',
    });
    expect(first.awarded).toBe(true);

    const dup = awardLiveBattlePoints({
      mode: 'coding',
      amount: 45,
      reason: 'รางวัลซ้ำ',
      roomCode: '111222',
      uniqueKey: 'battle_close_coding_111222',
    });
    expect(dup.awarded).toBe(false);
    expect(dup.reasonCode).toBe('duplicate_unique_key');
    expect(dup.state.codingBattlePoints).toBe(45);

    const zero = awardLiveBattlePoints({
      mode: 'onet',
      amount: 0,
      reason: 'ไม่มีแต้ม',
    });
    expect(zero.awarded).toBe(false);
    expect(zero.reasonCode).toBe('invalid_amount');

    const capped = awardLiveBattlePoints({
      mode: 'onet',
      amount: 99999,
      reason: 'โบนัสสูงสุด',
    });
    expect(capped.awarded).toBe(true);
    expect(capped.awardedAmount).toBe(MAX_SINGLE_BATTLE_POINT_AWARD);
  });

  it('tracks team & quick modes and redeems battle rewards strictly from battle wallet', () => {
    localStorage.setItem('coderkids_points', '500');
    awardLiveBattlePoints({ mode: 'team', amount: 45, reason: 'Team Win', roomCode: 'TEAM01' });
    const afterQuick = awardLiveBattlePoints({ mode: 'quick', amount: 30, reason: 'Buzzer Win' });
    expect(afterQuick.state.teamBattlePoints).toBe(45);
    expect(afterQuick.state.quickBattlePoints).toBe(30);
    expect(afterQuick.state.totalBattlePoints).toBe(75);

    const item60 = BATTLE_REWARD_ITEMS.find((i) => i.cost === 60)!;
    const redeemed = redeemBattleReward(item60);
    expect(redeemed.success).toBe(true);
    expect(redeemed.state.totalBattlePoints).toBe(15);
    expect(redeemed.state.unlockedRewardIds).toContain(item60.id);

    const expensive = BATTLE_REWARD_ITEMS.find((i) => i.cost === 300)!;
    const failed = redeemBattleReward(expensive);
    expect(failed.success).toBe(false);
    expect(localStorage.getItem('coderkids_points')).toBe('500');
  });

  it('recovers cleanly from corrupted JSON or invalid payloads', () => {
    localStorage.setItem(LIVE_BATTLE_POINTS_STORAGE_KEY, '{not-valid-json');
    expect(loadBattlePointsState()).toEqual(createEmptyBattlePointsState());

    const sanitized = sanitizeBattlePointsState({
      codingBattlePoints: -10,
      onetBattlePoints: 25,
      totalBattlePoints: 5,
      transactions: 'bad-type',
      claimedKeys: ['  key_a ', 123, ''],
      unlockedRewardIds: ['battle_title_lightning', ''],
    });
    expect(sanitized.codingBattlePoints).toBe(0);
    expect(sanitized.onetBattlePoints).toBe(25);
    expect(sanitized.totalBattlePoints).toBe(5);
    expect(sanitized.transactions).toEqual([]);
    expect(sanitized.claimedKeys).toEqual(['key_a']);
    expect(sanitized.unlockedRewardIds).toEqual(['battle_title_lightning']);
  });
});
