import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  EXAM_HISTORY_STORAGE_KEY,
  loadExamHistory,
  recordExamAttempt,
} from '../examHistoryStore.ts';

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

describe('examHistoryStore', () => {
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

  it('records mock_onet and exam_arena attempts locally sorted chronologically', async () => {
    await recordExamAttempt({
      examMode: 'mock_onet',
      title: 'จำลองสอบ O-NET ชุดที่ 1',
      score: 21,
      maxScore: 30,
      percent: 70,
      correctCount: 21,
      totalQuestions: 30,
      durationSeconds: 950,
      tabSwitchCount: 0,
      weakestIndicator: 'ว 4.2 ป.6/2',
      nowMs: 1700000000000,
    });

    await recordExamAttempt({
      examMode: 'exam_arena',
      title: 'สนามสอบ O-NET ป.6',
      score: 12,
      maxScore: 15,
      percent: 80,
      correctCount: 12,
      totalQuestions: 15,
      durationSeconds: 300,
      tabSwitchCount: 1,
      weakestIndicator: 'ว 4.2 ป.6/4',
      nowMs: 1700000500000,
    });

    const loaded = loadExamHistory();
    expect(loaded).toHaveLength(2);
    expect(loaded[0].examMode).toBe('mock_onet');
    expect(loaded[0].percent).toBe(70);
    expect(loaded[1].examMode).toBe('exam_arena');
    expect(loaded[1].tabSwitchCount).toBe(1);
  });

  it('handles corrupted storage gracefully and clamps percent between 0 and 100', async () => {
    localStorage.setItem(EXAM_HISTORY_STORAGE_KEY, '{broken-json');
    expect(loadExamHistory()).toEqual([]);

    const rec = await recordExamAttempt({
      examMode: 'mock_onet',
      title: 'Test Clamping',
      score: 30,
      maxScore: 30,
      percent: 140,
      correctCount: 30,
      totalQuestions: 30,
      durationSeconds: 100,
      tabSwitchCount: -2,
      weakestIndicator: 'ไม่มี',
      nowMs: 1700001000000,
    });
    expect(rec.percent).toBe(100);
    expect(rec.tabSwitchCount).toBe(0);
  });
});
