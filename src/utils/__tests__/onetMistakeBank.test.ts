import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildMockOnetExamQuestions,
  getIndicatorRemedialLab,
  getMistakeBankSummary,
  getPendingMistakeQuestionIds,
  loadMistakeBank,
  recordExamOutcomeInMistakeBank,
} from '../onetMistakeBank.ts';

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

describe('onetMistakeBank', () => {
  beforeEach(() => {
    if (typeof localStorage === 'undefined') {
      vi.stubGlobal('localStorage', createMemoryStorage());
    } else {
      localStorage.clear();
    }
  });

  it('records wrong answers and marks them mastered once answered correctly', () => {
    recordExamOutcomeInMistakeBank({
      studentKey: 'เด็กหญิงสมใจ',
      source: 'examArena',
      answers: [
        { questionId: 101, indicator: 'ว 4.2 ป.6/1', category: 'thinking', isCorrect: false, setId: 'set11' },
        { questionId: 102, indicator: 'ว 4.2 ป.6/4', category: 'safety', isCorrect: true, setId: 'set11' },
      ],
    });

    expect(getPendingMistakeQuestionIds('เด็กหญิงสมใจ')).toEqual([101]);
    let summary = getMistakeBankSummary('เด็กหญิงสมใจ');
    expect(summary.pendingCount).toBe(1);
    expect(summary.masteredCount).toBe(0);
    expect(summary.topWeakIndicator?.indicator).toBe('ว 4.2 ป.6/1');

    // Now student retries question 101 and gets it right
    recordExamOutcomeInMistakeBank({
      studentKey: 'เด็กหญิงสมใจ',
      source: 'examArena',
      answers: [
        { questionId: 101, indicator: 'ว 4.2 ป.6/1', category: 'thinking', isCorrect: true, setId: 'set11' },
      ],
    });

    expect(getPendingMistakeQuestionIds('เด็กหญิงสมใจ')).toEqual([]);
    const entries = loadMistakeBank('เด็กหญิงสมใจ');
    expect(entries[0].mastered).toBe(true);
    summary = getMistakeBankSummary('เด็กหญิงสมใจ');
    expect(summary.masteredCount).toBe(1);
  });

  it('maps indicators to appropriate remedial labs', () => {
    expect(getIndicatorRemedialLab('ว 4.2 ป.6/4').moduleKey).toBe('safety');
    expect(getIndicatorRemedialLab('ว 4.2 ป.6/1').moduleKey).toBe('thinking');
    expect(getIndicatorRemedialLab('ว 4.2 ป.6/2').subSection).toBe('debugLab');
  });

  it('builds a unique 30-question mock exam without duplicate IDs', () => {
    const samplePool = Array.from({ length: 60 }, (_, idx) => ({
      id: idx + 1,
      indicator: idx % 3 === 0 ? 'ว 4.2 ป.4/1' : idx % 3 === 1 ? 'ว 4.2 ป.6/1' : 'ว 4.2 ป.6/4',
    }));
    const selected = buildMockOnetExamQuestions(samplePool, 30);
    expect(selected).toHaveLength(30);
    expect(new Set(selected.map((q) => q.id)).size).toBe(30);
  });
});
