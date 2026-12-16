import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PointTransaction } from '../../types/index.ts';
import {
  BURST_WINDOW_MS,
  DAILY_EARNED_STORAGE_KEY,
  DEFAULT_STARTING_POINTS,
  MAX_AWARDS_PER_BURST_WINDOW,
  MAX_DAILY_STUDENT_XP,
  MAX_SINGLE_STUDENT_AWARD,
  MAX_SYSTEM_BATTLE_AWARD,
  POINTS_INTEGRITY_STORAGE_KEY,
  POINTS_STORAGE_KEY,
  countClaimedDailyActivitiesByPrefix,
  evaluatePointAward,
  getThailandDateKey,
  getThailandWeekKey,
  hasClaimedDailyActivity,
  hasCompletedDailyCheckIn,
  loadDailyEarnedTracker,
  loadVerifiedStoredPoints,
  makeAutoDailyActivityKey,
  makeDailyActivityKey,
  markDailyCheckInCompleted,
  mergeClaimedActivitiesFromStorage,
  persistClaimedActivitiesNow,
  persistPointsIntegrity,
  pruneExpiredDailyActivityKeys,
  saveDailyEarnedTracker,
  validatePointSpend,
  type DailyEarnedTracker,
} from '../antiCheatGuard.ts';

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

const SAMPLE_TXS: PointTransaction[] = [
  { id: 't1', amount: 30, description: 'เช็คอินรายวัน', category: 'classroom', timestamp: '10:00', type: 'earn' },
  { id: 't2', amount: 50, description: 'จบโมดูลที่ 1', category: 'safety', timestamp: '10:05', type: 'earn' },
  { id: 't3', amount: 15, description: 'ซื้อกรอบโปรไฟล์', category: 'showcase', timestamp: '10:10', type: 'spend' },
];

describe('antiCheatGuard', () => {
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

  describe('LocalStorage points integrity & tamper detection', () => {
    it('accepts valid signed points integrity envelope matching ledger', () => {
      const ledgerNet = 30 + 50 - 15; // 65
      localStorage.setItem(POINTS_STORAGE_KEY, String(ledgerNet));
      persistPointsIntegrity(ledgerNet, SAMPLE_TXS.length, 2);

      const res = loadVerifiedStoredPoints(SAMPLE_TXS, 2);
      expect(res.tampered).toBe(false);
      expect(res.points).toBe(ledgerNet);
    });

    it('detects manual localStorage point inflation and restores ledger total', () => {
      localStorage.setItem(POINTS_STORAGE_KEY, '99999');
      persistPointsIntegrity(65, SAMPLE_TXS.length, 2);

      const res = loadVerifiedStoredPoints(SAMPLE_TXS, 2);
      expect(res.tampered).toBe(true);
      expect(res.points).toBe(65);
    });

    it('detects legacy inflated points without an integrity envelope', () => {
      localStorage.setItem(POINTS_STORAGE_KEY, '50000');
      const res = loadVerifiedStoredPoints(SAMPLE_TXS, 2);
      expect(res.tampered).toBe(true);
      expect(res.points).toBe(65);
    });

    it('recovers safely when stored points is negative, NaN, or oversized', () => {
      localStorage.setItem(POINTS_STORAGE_KEY, '-500');
      expect(loadVerifiedStoredPoints(SAMPLE_TXS, 0)).toEqual({
        points: DEFAULT_STARTING_POINTS,
        tampered: true,
      });

      localStorage.setItem(POINTS_STORAGE_KEY, 'not-a-number');
      expect(loadVerifiedStoredPoints([], 0)).toEqual({
        points: DEFAULT_STARTING_POINTS,
        tampered: true,
      });

      localStorage.setItem(POINTS_STORAGE_KEY, '99999999');
      localStorage.removeItem(POINTS_INTEGRITY_STORAGE_KEY);
      expect(loadVerifiedStoredPoints(SAMPLE_TXS, 0).tampered).toBe(true);
    });
  });

  describe('evaluatePointAward protections', () => {
    const emptyTracker = (): DailyEarnedTracker => ({
      dateKey: getThailandDateKey(),
      totalEarned: 0,
      reasonCounts: {},
    });

    it('rejects zero, negative, NaN, and Infinity amounts', () => {
      for (const badAmount of [0, -10, NaN, Infinity, -Infinity]) {
        const result = evaluatePointAward({
          amount: badAmount,
          reason: 'ทดสอบส่งค่าไม่ถูกต้อง',
          category: 'quiz',
          claimedActivities: [],
          recentAwardTimestamps: [],
          lastActionTimestamps: new Map(),
          dailyTracker: emptyTracker(),
        });
        expect(result.allowed).toBe(false);
        expect(result.reasonCode).toBe('invalid_amount');
      }
    });

    it('caps single student awards at MAX_SINGLE_STUDENT_AWARD (200) or MAX_SYSTEM_BATTLE_AWARD (250) with allowLargeReward', () => {
      const tooBigNormal = evaluatePointAward({
        amount: MAX_SINGLE_STUDENT_AWARD + 1,
        reason: 'ส่งงาน lab',
        category: 'lab',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: emptyTracker(),
      });
      expect(tooBigNormal.allowed).toBe(false);
      expect(tooBigNormal.reasonCode).toBe('exceeds_single_cap');

      const allowedBattle = evaluatePointAward({
        amount: MAX_SYSTEM_BATTLE_AWARD,
        reason: 'ชนะอันดับ 1',
        category: 'quiz',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: emptyTracker(),
        options: { allowLargeReward: true, uniqueKey: 'battle_room_1' },
      });
      expect(allowedBattle.allowed).toBe(true);
      expect(allowedBattle.sanitizedAmount).toBe(MAX_SYSTEM_BATTLE_AWARD);

      const teacherOverride = evaluatePointAward({
        amount: 500,
        reason: 'ครูกดให้คะแนนพิเศษ',
        category: 'quiz',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: emptyTracker(),
        options: { isTeacher: true },
      });
      expect(teacherOverride.allowed).toBe(true);
      expect(teacherOverride.sanitizedAmount).toBe(500);
    });

    it('deduplicates repeated claims with identical uniqueKey', () => {
      const result = evaluatePointAward({
        amount: 25,
        reason: 'ทำใบงานสำเร็จ',
        category: 'lab',
        claimedActivities: ['worksheet_p5_u1'],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: emptyTracker(),
        options: { uniqueKey: 'worksheet_p5_u1' },
      });
      expect(result.allowed).toBe(false);
      expect(result.reasonCode).toBe('duplicate_unique_key');
    });

    it('enforces action cooldown and 6-per-60s burst limit', () => {
      const now = 1_000_000;
      const actionMap = new Map<string, number>();
      actionMap.set('lab:ฝึกเขียนโค้ด python', now - 2_000);

      const cooledDown = evaluatePointAward({
        amount: 15,
        reason: 'ฝึกเขียนโค้ด Python',
        category: 'lab',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: actionMap,
        dailyTracker: emptyTracker(),
        nowMs: now,
      });
      expect(cooledDown.allowed).toBe(false);
      expect(cooledDown.reasonCode).toBe('rate_limited');

      const burstTimestamps = Array.from(
        { length: MAX_AWARDS_PER_BURST_WINDOW },
        (_, idx) => now - (idx + 1) * 2_000
      );
      expect(burstTimestamps.every((ts) => now - ts < BURST_WINDOW_MS)).toBe(true);

      const bursted = evaluatePointAward({
        amount: 15,
        reason: 'กิจกรรมใหม่',
        category: 'game',
        claimedActivities: [],
        recentAwardTimestamps: burstTimestamps,
        lastActionTimestamps: new Map(),
        dailyTracker: emptyTracker(),
        nowMs: now,
      });
      expect(bursted.allowed).toBe(false);
      expect(bursted.reasonCode).toBe('burst_limit');
    });

    it('enforces strict 1/day limit on both one-shot keywords and generic student reasons', () => {
      const tracker: DailyEarnedTracker = {
        dateKey: getThailandDateKey(),
        totalEarned: 100,
        reasonCounts: {
          'quiz:ทำข้อสอบกลางภาค': 1,
          'lab:ทดลองรันโค้ด': 1,
        },
      };

      const repeatExam = evaluatePointAward({
        amount: 30,
        reason: 'ทำข้อสอบกลางภาค',
        category: 'quiz',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: tracker,
      });
      expect(repeatExam.allowed).toBe(false);
      expect(repeatExam.reasonCode).toBe('daily_reason_limit');

      const repeatGeneric = evaluatePointAward({
        amount: 20,
        reason: 'ทดลองรันโค้ด',
        category: 'lab',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: tracker,
      });
      expect(repeatGeneric.allowed).toBe(false);
      expect(repeatGeneric.reasonCode).toBe('daily_reason_limit');
    });

    it('auto-assigns a persisted daily claim key for generic student awards so clearing dailyTracker cannot bypass 1x/day', () => {
      const dateKey = '2026-12-10';
      const first = evaluatePointAward({
        amount: 15,
        reason: 'ทดลองรันโค้ด Scratch',
        category: 'coding',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: { dateKey, totalEarned: 0, reasonCounts: {} },
        nowMs: 100_000,
      });
      expect(first.allowed).toBe(true);
      expect(first.claimKey).toBe(makeAutoDailyActivityKey('coding', 'ทดลองรันโค้ด Scratch', dateKey));
      expect(first.claimKey!.length).toBeLessThanOrEqual(120);

      // Even if the student clears localStorage dailyTracker, cloud-synced claimedActivities blocks repeat same day
      const repeatAfterWipe = evaluatePointAward({
        amount: 15,
        reason: 'ทดลองรันโค้ด Scratch',
        category: 'coding',
        claimedActivities: [first.claimKey!],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: { dateKey, totalEarned: 0, reasonCounts: {} },
        nowMs: 200_000,
      });
      expect(repeatAfterWipe.allowed).toBe(false);
      expect(repeatAfterWipe.reasonCode).toBe('daily_activity_claimed');
    });

    it('caps remaining daily XP budget at MAX_DAILY_STUDENT_XP (600) and blocks when full', () => {
      const almostFull: DailyEarnedTracker = {
        dateKey: getThailandDateKey(),
        totalEarned: MAX_DAILY_STUDENT_XP - 10,
        reasonCounts: {},
      };
      const partial = evaluatePointAward({
        amount: 50,
        reason: 'ชนะภารกิจพิเศษ',
        category: 'game',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: almostFull,
        options: { uniqueKey: 'special_1' },
      });
      expect(partial.allowed).toBe(true);
      expect(partial.sanitizedAmount).toBe(10);
      expect(partial.nextDailyTracker?.totalEarned).toBe(MAX_DAILY_STUDENT_XP);

      const full = evaluatePointAward({
        amount: 20,
        reason: 'อีกภารกิจ',
        category: 'game',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: partial.nextDailyTracker!,
        options: { uniqueKey: 'special_2' },
      });
      expect(full.allowed).toBe(false);
      expect(full.reasonCode).toBe('daily_xp_cap');
    });
  });

  describe('validatePointSpend', () => {
    it('rejects negative/zero spend, insufficient points, and duplicate non-shop unlocks', () => {
      expect(
        validatePointSpend({
          currentPoints: 100,
          amount: -50,
          rewardId: 'badge_1',
          unlockedRewardIds: [],
        }).valid
      ).toBe(false);

      expect(
        validatePointSpend({
          currentPoints: 40,
          amount: 50,
          rewardId: 'badge_1',
          unlockedRewardIds: [],
        }).valid
      ).toBe(false);

      expect(
        validatePointSpend({
          currentPoints: 200,
          amount: 50,
          rewardId: 'badge_1',
          unlockedRewardIds: ['badge_1'],
        }).valid
      ).toBe(false);

      expect(
        validatePointSpend({
          currentPoints: 200,
          amount: 50,
          rewardId: 'avatar_shop',
          unlockedRewardIds: ['avatar_shop'],
        })
      ).toEqual({ valid: true, sanitizedAmount: 50 });
    });
  });

  describe('Daily check-in, date keys, and daily tracker persistence', () => {
    it('shares daily check-in completion flag across widgets for the same Thailand date', () => {
      const today = getThailandDateKey();
      expect(/^\d{4}-\d{2}-\d{2}$/.test(today)).toBe(true);
      expect(/^\d{4}-W\d{2}$/.test(getThailandWeekKey())).toBe(true);

      expect(hasCompletedDailyCheckIn(today)).toBe(false);
      markDailyCheckInCompleted(today);
      expect(hasCompletedDailyCheckIn(today)).toBe(true);
      expect(hasCompletedDailyCheckIn('2099-01-01')).toBe(false);
    });

    it('resets daily tracker when stored dateKey does not match today', () => {
      localStorage.setItem(
        DAILY_EARNED_STORAGE_KEY,
        JSON.stringify({ dateKey: '2020-01-01', totalEarned: 600, reasonCounts: { a: 3 } })
      );
      const fresh = loadDailyEarnedTracker('2026-11-22');
      expect(fresh).toEqual({ dateKey: '2026-11-22', totalEarned: 0, reasonCounts: {} });

      saveDailyEarnedTracker({ dateKey: '2026-11-22', totalEarned: 120, reasonCounts: { x: 1 } });
      expect(loadDailyEarnedTracker('2026-11-22').totalEarned).toBe(120);
    });

    it('allows repeating core module activities while awarding points strictly once per day and resetting next day', () => {
      const day1Tracker: DailyEarnedTracker = {
        dateKey: '2026-12-10',
        totalEarned: 0,
        reasonCounts: {},
      };

      const firstRun = evaluatePointAward({
        amount: 25,
        reason: 'รันสคริปต์บล็อก Scratch สำเร็จ',
        category: 'coding',
        claimedActivities: [],
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: day1Tracker,
        options: { dailyActivityId: 'mod3_scratch_studio' },
        nowMs: 100_000,
      });

      expect(firstRun.allowed).toBe(true);
      expect(firstRun.sanitizedAmount).toBe(25);
      expect(firstRun.claimKey).toBe('daily_mod_2026-12-10__mod3_scratch_studio');

      const claimedAfterFirst = [firstRun.claimKey!];
      expect(hasClaimedDailyActivity(claimedAfterFirst, 'mod3_scratch_studio', '2026-12-10')).toBe(true);
      expect(hasClaimedDailyActivity(claimedAfterFirst, 'mod3_scratch_studio', '2026-12-11')).toBe(false);
      expect(countClaimedDailyActivitiesByPrefix(claimedAfterFirst, 'mod3_scratch', '2026-12-10')).toBe(1);

      // Replaying the same activity later on the same day is blocked from earning extra points (even for teacher preview)
      const secondRunSameDay = evaluatePointAward({
        amount: 25,
        reason: 'รันสคริปต์บล็อก Scratch สำเร็จ',
        category: 'coding',
        claimedActivities: claimedAfterFirst,
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: firstRun.nextDailyTracker!,
        options: { dailyActivityId: 'mod3_scratch_studio', isTeacher: true },
        nowMs: 200_000,
      });

      expect(secondRunSameDay.allowed).toBe(false);
      expect(secondRunSameDay.reasonCode).toBe('daily_activity_claimed');

      // Different activity on the same day earns points immediately
      const otherActivitySameDay = evaluatePointAward({
        amount: 20,
        reason: 'ทดลองเล่นบอร์ด Micro:bit V2 และเซ็นเซอร์',
        category: 'coding',
        claimedActivities: claimedAfterFirst,
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: firstRun.nextDailyTracker!,
        options: { dailyActivityId: 'mod3_microbit_sim' },
        nowMs: 100_500,
      });

      expect(otherActivitySameDay.allowed).toBe(true);
      expect(otherActivitySameDay.sanitizedAmount).toBe(20);

      // Next day: the exact same activity can earn points once again
      const nextDayTracker: DailyEarnedTracker = {
        dateKey: '2026-12-11',
        totalEarned: 0,
        reasonCounts: {},
      };
      const nextDayRun = evaluatePointAward({
        amount: 25,
        reason: 'รันสคริปต์บล็อก Scratch สำเร็จ',
        category: 'coding',
        claimedActivities: claimedAfterFirst,
        recentAwardTimestamps: [],
        lastActionTimestamps: new Map(),
        dailyTracker: nextDayTracker,
        options: { dailyActivityId: 'mod3_scratch_studio' },
        nowMs: 300_000,
      });

      expect(nextDayRun.allowed).toBe(true);
      expect(nextDayRun.claimKey).toBe('daily_mod_2026-12-11__mod3_scratch_studio');
    });

    it('prunes expired daily activity keys older than 30 days while keeping lifetime keys intact', () => {
      const today = new Date('2026-12-10T12:00:00+07:00');
      const input = [
        'module_complete_safety',
        'onboarding_wizard_complete_v1',
        makeDailyActivityKey('mod1_pdpa_lab', '2026-10-01'), // expired (> 30 days)
        makeDailyActivityKey('mod1_pdpa_lab', '2026-12-05'), // recent (5 days)
        makeDailyActivityKey('mod1_pdpa_lab', '2026-12-10'), // today
      ];

      const pruned = pruneExpiredDailyActivityKeys(input, 30, today);
      expect(pruned).toEqual([
        'module_complete_safety',
        'onboarding_wizard_complete_v1',
        'daily_mod_2026-12-05__mod1_pdpa_lab',
        'daily_mod_2026-12-10__mod1_pdpa_lab',
      ]);
    });

    it('merges claimedActivities synchronously from localStorage to block cross-tab double-claiming', () => {
      // Tab A claims an activity and persists synchronously
      persistClaimedActivitiesNow(['daily_mod_2026-12-10__buddy_cheer', 'module_complete_safety']);

      // Tab B still has stale in-memory state ['module_complete_safety']
      const merged = mergeClaimedActivitiesFromStorage(['module_complete_safety']);
      expect(merged).toContain('daily_mod_2026-12-10__buddy_cheer');
      expect(merged).toContain('module_complete_safety');
    });
  });
});
