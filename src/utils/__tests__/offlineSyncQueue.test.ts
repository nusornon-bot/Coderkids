import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  clearOfflineSyncQueue,
  enqueueOfflineSyncItem,
  flushOfflineSyncQueue,
  getOfflineSyncQueueCount,
  listOfflineSyncQueue,
} from '../offlineSyncQueue.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

describe('offlineSyncQueue', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    clearOfflineSyncQueue();
  });

  it('enqueues items and deduplicates by (type + dedupeKey)', () => {
    enqueueOfflineSyncItem({
      type: 'user_progress',
      dedupeKey: 'progress_u1',
      label: 'First save',
      payload: { points: 100 },
    });
    enqueueOfflineSyncItem({
      type: 'user_progress',
      dedupeKey: 'progress_u1',
      label: 'Latest save',
      payload: { points: 250 },
    });
    enqueueOfflineSyncItem({
      type: 'poll_vote',
      dedupeKey: 'poll_COD-2026_p1',
      label: 'Poll vote',
      payload: { optionId: 'opt_1' },
    });

    const items = listOfflineSyncQueue();
    expect(items).toHaveLength(2);
    expect(getOfflineSyncQueueCount()).toBe(2);
    const prog = items.find((i) => i.type === 'user_progress');
    expect(prog?.payload.points).toBe(250);
    expect(prog?.label).toBe('Latest save');
  });

  it('flushes succeeded items and retains failed items with incremented attempt counter', async () => {
    enqueueOfflineSyncItem({
      type: 'poll_vote',
      dedupeKey: 'poll_ok',
      label: 'Vote OK',
      payload: { optionId: 'a' },
    });
    enqueueOfflineSyncItem({
      type: 'classroom_attendance',
      dedupeKey: 'att_retry',
      label: 'Attendance Retry',
      payload: { studentId: 'CK-01' },
    });

    const result = await flushOfflineSyncQueue({
      poll_vote: async () => true,
      classroom_attendance: async () => false,
    });

    expect(result.syncedCount).toBe(1);
    expect(result.remainingCount).toBe(1);

    const remaining = listOfflineSyncQueue();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].type).toBe('classroom_attendance');
    expect(remaining[0].attempts).toBe(1);
  });

  it('skips items with no registered executor without dropping them', async () => {
    enqueueOfflineSyncItem({
      type: 'classroom_policy',
      dedupeKey: 'policy_1',
      label: 'Policy update',
      payload: { academicYear: '2570' },
    });

    const result = await flushOfflineSyncQueue({});
    expect(result.syncedCount).toBe(0);
    expect(result.skippedNoExecutor).toBe(1);
    expect(result.remainingCount).toBe(1);
  });
});
