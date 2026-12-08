import { describe, expect, it } from 'vitest';
import {
  buildParentSummaryDigest,
  formatParentSummaryForLine,
} from '../parentSummaryDigest.ts';
import type { UserProfile } from '../../types/index.ts';
import { createEmptyBattlePointsState } from '../battlePointsStore.ts';
import type { LocalExamAttemptRecord } from '../examHistoryStore.ts';

const SAMPLE_PROFILE: UserProfile = {
  id: 'stu_101',
  name: 'ด.ช. พณสร ไทยจินดา',
  nickname: 'ต้นกล้า',
  studentId: '10894',
  grade: 'ป.5/1',
  school: 'โรงเรียนอนุบาลนราธิวาส',
  avatarId: 'cat_coder',
  avatarEmoji: '🐱',
  bio: 'นักเขียนโปรแกรมรุ่นจิ๋ว',
  joinedDate: '2026-01-01',
  streakDays: 5,
  unlockedRewardIds: [],
  selectedTitle: 'นักเขียนโค้ดฝึกหัด',
  points: 220,
};

describe('parentSummaryDigest', () => {
  it('computes battlePointsTotal, mockOnetBestPercent, and mockOnetLatestPercent accurately', () => {
    const battleState = {
      ...createEmptyBattlePointsState(),
      codingBattlePoints: 60,
      onetBattlePoints: 80,
      teamBattlePoints: 40,
      quickBattlePoints: 20,
      totalBattlePoints: 200,
    };

    const examHistory: LocalExamAttemptRecord[] = [
      {
        id: 'e1',
        examMode: 'mock_onet',
        title: 'Mock 1',
        score: 24,
        maxScore: 30,
        percent: 80,
        correctCount: 24,
        totalQuestions: 30,
        durationSeconds: 800,
        tabSwitchCount: 0,
        weakestIndicator: 'ว 4.2 ป.6/2',
        indicatorSummary: [],
        createdAtMs: 1000,
        dateLabel: '10 พ.ย.',
      },
      {
        id: 'e2',
        examMode: 'exam_arena',
        title: 'Arena Practice',
        score: 15,
        maxScore: 15,
        percent: 100,
        correctCount: 15,
        totalQuestions: 15,
        durationSeconds: 300,
        tabSwitchCount: 0,
        weakestIndicator: 'ไม่มี',
        indicatorSummary: [],
        createdAtMs: 2000,
        dateLabel: '11 พ.ย.',
      },
      {
        id: 'e3',
        examMode: 'mock_onet',
        title: 'Mock 2',
        score: 21,
        maxScore: 30,
        percent: 70,
        correctCount: 21,
        totalQuestions: 30,
        durationSeconds: 750,
        tabSwitchCount: 0,
        weakestIndicator: 'ว 4.2 ป.6/1',
        indicatorSummary: [],
        createdAtMs: 3000,
        dateLabel: '12 พ.ย.',
      },
    ];

    const digest = buildParentSummaryDigest({
      profile: SAMPLE_PROFILE,
      points: 220,
      moduleProgress: { safety: true, thinking: true, codingLab: false, showcase: false },
      transactions: [],
      battlePointsState: battleState,
      examHistory,
    });

    expect(digest.battlePointsTotal).toBe(200);
    expect(digest.mockOnetAttemptCount).toBe(2);
    expect(digest.mockOnetBestPercent).toBe(80);
    expect(digest.mockOnetLatestPercent).toBe(70);
    expect(digest.completedModulesCount).toBe(2);

    const lineText = formatParentSummaryForLine(digest);
    expect(lineText).toContain('200 Battle XP');
    expect(lineText).toContain('ทำแล้ว 2 ครั้ง');
    expect(lineText).toContain('สูงสุด 80%');
    expect(lineText).toContain('ล่าสุด 70%');
  });
});
