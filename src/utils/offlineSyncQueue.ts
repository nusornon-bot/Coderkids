export type OfflineSyncJobType =
  | 'user_progress'
  | 'exam_attempt'
  | 'porpor5_records'
  | 'classroom_attendance'
  | 'classroom_policy'
  | 'poll_vote';

export interface OfflineSyncQueueItem {
  id: string;
  type: OfflineSyncJobType;
  dedupeKey: string;
  label: string;
  payload: Record<string, unknown>;
  createdAtIso: string;
  attempts: number;
  lastError?: string;
}

export type OfflineSyncExecutor = (item: OfflineSyncQueueItem) => Promise<boolean>;

const QUEUE_STORAGE_KEY = 'coderkids_offline_sync_queue_v1';
const MAX_QUEUE_ITEMS = 60;
const MAX_ATTEMPTS = 8;

export const OFFLINE_SYNC_QUEUE_EVENT = 'coderkids-offline-sync-queue-updated';

const executors = new Map<OfflineSyncJobType, OfflineSyncExecutor>();
let isFlushing = false;

function readQueue(): OfflineSyncQueueItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflineSyncQueueItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.type === 'string' && typeof item.dedupeKey === 'string')
    );
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineSyncQueueItem[]): void {
  const bounded = items.slice(-MAX_QUEUE_ITEMS);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(bounded));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_QUEUE_EVENT, { detail: bounded }));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function listOfflineSyncQueue(): OfflineSyncQueueItem[] {
  return readQueue();
}

export function getOfflineSyncQueueCount(): number {
  return readQueue().length;
}

export function registerOfflineSyncExecutor(
  type: OfflineSyncJobType,
  executor: OfflineSyncExecutor
): () => void {
  executors.set(type, executor);
  return () => {
    if (executors.get(type) === executor) {
      executors.delete(type);
    }
  };
}

export function enqueueOfflineSyncItem(params: {
  type: OfflineSyncJobType;
  dedupeKey: string;
  label: string;
  payload: Record<string, unknown>;
}): OfflineSyncQueueItem {
  const existing = readQueue();
  const nextItem: OfflineSyncQueueItem = {
    id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: params.type,
    dedupeKey: params.dedupeKey.trim().slice(0, 120) || `${params.type}_${Date.now()}`,
    label: params.label.trim().slice(0, 120) || params.type,
    payload: params.payload,
    createdAtIso: new Date().toISOString(),
    attempts: 0,
  };

  // Deduplicate by (type + dedupeKey) so latest state replaces stale queued payload
  const filtered = existing.filter(
    (item) => !(item.type === nextItem.type && item.dedupeKey === nextItem.dedupeKey)
  );
  filtered.push(nextItem);
  writeQueue(filtered);
  return nextItem;
}

export function clearOfflineSyncQueue(): void {
  writeQueue([]);
}

export interface FlushOfflineSyncResult {
  syncedCount: number;
  remainingCount: number;
  skippedNoExecutor: number;
}

export async function flushOfflineSyncQueue(
  overrideExecutors?: Partial<Record<OfflineSyncJobType, OfflineSyncExecutor>>
): Promise<FlushOfflineSyncResult> {
  if (isFlushing) {
    return { syncedCount: 0, remainingCount: readQueue().length, skippedNoExecutor: 0 };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { syncedCount: 0, remainingCount: readQueue().length, skippedNoExecutor: 0 };
  }

  isFlushing = true;
  let syncedCount = 0;
  let skippedNoExecutor = 0;

  try {
    const queue = readQueue();
    if (queue.length === 0) {
      return { syncedCount: 0, remainingCount: 0, skippedNoExecutor: 0 };
    }

    const remaining: OfflineSyncQueueItem[] = [];
    for (const item of queue) {
      const executor = overrideExecutors?.[item.type] || executors.get(item.type);
      if (!executor) {
        skippedNoExecutor += 1;
        remaining.push(item);
        continue;
      }

      try {
        const ok = await executor(item);
        if (ok) {
          syncedCount += 1;
        } else {
          const nextAttempts = item.attempts + 1;
          if (nextAttempts < MAX_ATTEMPTS) {
            remaining.push({ ...item, attempts: nextAttempts, lastError: 'sync_returned_false' });
          }
        }
      } catch (err) {
        const nextAttempts = item.attempts + 1;
        if (nextAttempts < MAX_ATTEMPTS) {
          remaining.push({
            ...item,
            attempts: nextAttempts,
            lastError: err instanceof Error ? err.message.slice(0, 120) : 'network_error',
          });
        }
      }
    }

    writeQueue(remaining);
    return { syncedCount, remainingCount: remaining.length, skippedNoExecutor };
  } finally {
    isFlushing = false;
  }
}

export function subscribeOfflineSyncQueue(
  listener: (items: OfflineSyncQueueItem[]) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onUpdate = () => listener(readQueue());
  window.addEventListener(OFFLINE_SYNC_QUEUE_EVENT, onUpdate);
  window.addEventListener('storage', onUpdate);
  return () => {
    window.removeEventListener(OFFLINE_SYNC_QUEUE_EVENT, onUpdate);
    window.removeEventListener('storage', onUpdate);
  };
}
