import { describe, expect, it } from 'vitest';
import { computeOverallModuleProgressSummary } from '../moduleProgressSummary.ts';

describe('moduleProgressSummary', () => {
  it('computes 0% and recommends Module 01 when no modules are completed', () => {
    const summary = computeOverallModuleProgressSummary({
      safety: false,
      thinking: false,
      codingLab: false,
      showcase: false,
    });

    expect(summary.completedCount).toBe(0);
    expect(summary.totalCount).toBe(4);
    expect(summary.progressPercent).toBe(0);
    expect(summary.isAllCompleted).toBe(false);
    expect(summary.nextModuleKey).toBe('safety');
    expect(summary.modules.map((m) => m.isNextUp)).toEqual([true, false, false, false]);
  });

  it('computes intermediate percentages (25%, 50%, 75%) and highlights the first incomplete module', () => {
    const oneDone = computeOverallModuleProgressSummary({
      safety: true,
      thinking: false,
      codingLab: false,
      showcase: false,
    });
    expect(oneDone.completedCount).toBe(1);
    expect(oneDone.progressPercent).toBe(25);
    expect(oneDone.nextModuleKey).toBe('thinking');
    expect(oneDone.modules.map((m) => m.isNextUp)).toEqual([false, true, false, false]);

    const twoDone = computeOverallModuleProgressSummary({
      safety: true,
      thinking: true,
      codingLab: false,
      showcase: false,
    });
    expect(twoDone.completedCount).toBe(2);
    expect(twoDone.progressPercent).toBe(50);
    expect(twoDone.nextModuleKey).toBe('codingLab');

    const threeDoneNonSequential = computeOverallModuleProgressSummary({
      safety: true,
      thinking: false,
      codingLab: true,
      showcase: true,
    });
    expect(threeDoneNonSequential.completedCount).toBe(3);
    expect(threeDoneNonSequential.progressPercent).toBe(75);
    expect(threeDoneNonSequential.nextModuleKey).toBe('thinking');
    expect(threeDoneNonSequential.modules.map((m) => m.done)).toEqual([true, false, true, true]);
  });

  it('computes 100% and sets isAllCompleted when all 4 modules are completed', () => {
    const allDone = computeOverallModuleProgressSummary({
      safety: true,
      thinking: true,
      codingLab: true,
      showcase: true,
    });

    expect(allDone.completedCount).toBe(4);
    expect(allDone.progressPercent).toBe(100);
    expect(allDone.isAllCompleted).toBe(true);
    expect(allDone.nextModuleKey).toBeNull();
    expect(allDone.modules.every((m) => m.done && !m.isNextUp)).toBe(true);
  });

  it('computes per-module XP, activity counts, and completion percentages from transactions and module flags', async () => {
    const { computeModuleCardStats } = await import('../moduleProgressSummary.ts');
    const stats = computeModuleCardStats(
      {
        safety: true,
        thinking: false,
        codingLab: false,
        showcase: false,
      },
      [
        { type: 'earn', amount: 30, category: 'safety' },
        { type: 'earn', amount: 25, category: 'safety' },
        { type: 'earn', amount: 40, category: 'thinking' },
        { type: 'spend', amount: 20, category: 'coding' },
        { type: 'earn', amount: 15, category: 'classroom' },
      ]
    );

    expect(stats).toHaveLength(4);
    expect(stats[0]).toMatchObject({
      key: 'safety',
      xpEarned: 55,
      activityCount: 2,
      completionPercent: 100,
      statusText: 'สำเร็จครบถ้วน',
    });
    expect(stats[1]).toMatchObject({
      key: 'thinking',
      xpEarned: 40,
      activityCount: 1,
      completionPercent: 28,
      statusText: 'กำลังดำเนินการ',
    });
    expect(stats[2]).toMatchObject({
      key: 'codingLab',
      xpEarned: 0,
      activityCount: 0,
      completionPercent: 0,
      statusText: 'รอเริ่มเรียน',
    });
  });
});
