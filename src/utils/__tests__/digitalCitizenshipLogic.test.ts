import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  evaluateWellnessPlan,
  evaluatePrivacySandbox,
  buildThaiCitationText,
  simulateLootBoxPull,
  LOOT_BOX_COST_BAHT,
  loadCompletedCitizenshipMissions,
  saveCompletedCitizenshipMissions,
  loadHelpSeekingCard,
  saveHelpSeekingCard,
} from '../digitalCitizenshipLogic';
import { SAFETY_QUIZ } from '../../data/learningData';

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

describe('digitalCitizenshipLogic', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  describe('evaluateWellnessPlan', () => {
    it('returns excellent 100% score for a balanced 24-hour plan', () => {
      const result = evaluateWellnessPlan({
        sleepHours: 9.5,
        studyHours: 8,
        offlinePlayHours: 3,
        eduScreenHours: 2,
        funScreenHours: 1.5,
        noScreenBeforeBed: true,
        headphoneVolumePercent: 55,
      });

      expect(result.isValid24Hours).toBe(true);
      expect(result.totalHours).toBe(24);
      expect(result.score).toBe(100);
      expect(result.passed).toBe(true);
      expect(result.level).toBe('excellent');
    });

    it('fails when total hours do not equal 24 or fun screen exceeds 2h', () => {
      const result = evaluateWellnessPlan({
        sleepHours: 6,
        studyHours: 7,
        offlinePlayHours: 0.5,
        eduScreenHours: 2,
        funScreenHours: 5,
        noScreenBeforeBed: false,
        headphoneVolumePercent: 85,
      });

      expect(result.isValid24Hours).toBe(false);
      expect(result.passed).toBe(false);
      expect(result.level).toBe('needs_improvement');
    });
  });

  describe('evaluatePrivacySandbox', () => {
    it('returns high_risk when all privacy toggles are off', () => {
      const res = evaluatePrivacySandbox({
        privateAccount: false,
        hideLocationTag: false,
        approvePhotoTags: false,
        hideSchoolUniformAndClass: false,
        useCartoonAvatar: false,
        blockStrangerDm: false,
      });
      expect(res.protectionScore).toBe(0);
      expect(res.exposureLevel).toBe('high_risk');
      expect(res.exposedItems).toHaveLength(6);
      expect(res.protectedItems).toHaveLength(0);
    });

    it('returns safe when 5 of 6 toggles are enabled (>= 80%)', () => {
      const res = evaluatePrivacySandbox({
        privateAccount: true,
        hideLocationTag: true,
        approvePhotoTags: true,
        hideSchoolUniformAndClass: true,
        useCartoonAvatar: false,
        blockStrangerDm: true,
      });
      expect(res.protectionScore).toBe(83);
      expect(res.exposureLevel).toBe('safe');
      expect(res.protectedItems).toHaveLength(5);
      expect(res.exposedItems).toHaveLength(1);
    });
  });

  describe('buildThaiCitationText', () => {
    it('builds Creative Commons attribution text cleanly', () => {
      const txt = buildThaiCitationText({
        workTitle: 'ภาพวงจรไฟฟ้า',
        creatorName: 'ครูสมชาย',
        sourceUrl: 'https://example.edu/circuit',
        license: 'CC BY',
        usedForNote: 'ประกอบสไลด์นำเสนอ',
      });
      expect(txt).toContain('ภาพวงจรไฟฟ้า');
      expect(txt).toContain('ครูสมชาย');
      expect(txt).toContain('CC BY');
      expect(txt).toContain('https://example.edu/circuit');
      expect(txt).toContain('ประกอบสไลด์นำเสนอ');
    });

    it('builds AI-Assisted transparency note', () => {
      const txt = buildThaiCitationText({
        workTitle: 'รายงานพลังงานสะอาด',
        creatorName: 'AI Tutor',
        sourceUrl: '',
        license: 'AI-Assisted',
        usedForNote: 'ตรวจคำสะกด',
      });
      expect(txt).toContain('หมายเหตุการใช้ AI');
      expect(txt).toContain('รายงานพลังงานสะอาด');
      expect(txt).toContain('ตรวจคำสะกด');
    });
  });

  describe('simulateLootBoxPull', () => {
    it('maps deterministic random values to legendary, rare, and common tiers', () => {
      const legendary = simulateLootBoxPull(0.01);
      expect(legendary.rarity).toBe('legendary');
      expect(legendary.costBaht).toBe(LOOT_BOX_COST_BAHT);

      const rare = simulateLootBoxPull(0.15);
      expect(rare.rarity).toBe('rare');

      const common = simulateLootBoxPull(0.5);
      expect(common.rarity).toBe('common');
    });
  });

  describe('persistence helpers', () => {
    it('saves and loads deduplicated completed mission IDs', () => {
      saveCompletedCitizenshipMissions(['wellness', 'grooming', 'wellness']);
      expect(loadCompletedCitizenshipMissions()).toEqual(['wellness', 'grooming']);
    });

    it('saves and loads help-seeking card data', () => {
      saveHelpSeekingCard({
        trustedAdult1Name: 'คุณแม่ส้ม',
        trustedAdult1Role: 'คุณแม่',
        trustedAdult2Name: 'ครูเมย์',
        trustedAdult2Role: 'ครูประจำชั้น',
        familySecretWord: 'มะม่วงสีทอง',
      });
      const loaded = loadHelpSeekingCard();
      expect(loaded.trustedAdult1Name).toBe('คุณแม่ส้ม');
      expect(loaded.familySecretWord).toBe('มะม่วงสีทอง');
    });
  });

  describe('SAFETY_QUIZ Digital Citizenship coverage', () => {
    it('contains 13 valid unique questions including 8 Digital Citizenship questions', () => {
      expect(SAFETY_QUIZ).toHaveLength(13);
      const ids = new Set(SAFETY_QUIZ.map((q) => q.id));
      expect(ids.size).toBe(13);

      const dcQuestions = SAFETY_QUIZ.filter((q) => q.topic?.includes('พลเมืองดิจิทัล'));
      expect(dcQuestions).toHaveLength(8);

      for (const q of SAFETY_QUIZ) {
        expect(q.options).toHaveLength(4);
        expect(q.correctAnswer).toBeGreaterThanOrEqual(0);
        expect(q.correctAnswer).toBeLessThan(4);
        expect(q.explanation.trim().length).toBeGreaterThan(10);
      }
    });
  });
});
