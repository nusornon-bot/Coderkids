import { firebaseAuth } from './firestoreService.ts';
import {
  isPhpAuthenticated,
  isPhpBackendMode,
  phpListHomework,
  phpLoadLocalSyncItems,
  phpSaveLocalSyncItems,
  phpSubmitHomework,
} from './phpBackendClient.ts';

/**
 * Exact allowlist of browser localStorage keys automatically synchronized with MySQL (`user_local_kv`).
 * Strictly excludes authentication tokens, verified email flags, and transient session state.
 */
export const SYNCABLE_STUDENT_LOCAL_KEYS = [
  'coderkids_transactions',
  'coderkids_daily_journals',
  'coderkids_digital_citizenship_progress_v1',
  'coderkids_help_seeking_card_v1',
  'coderkids_library_progress',
  'coderkids_library_ai_summaries',
  'coderkids_onet_mistake_bank_v1',
  'coderkids_onet69_set_results',
  'coderkids_onet69_student_diagnostics',
  'coderkids_music_quests',
  'coderkids_custom_music_library',
  'coderkids_claimed_gallery_rewards',
  'coderkids_claimed_battle_close_xp_v1',
  'coderkids_battle_joined_rooms_v1',
  'coderkids_selected_stem_pack',
  'coderkids_selected_stem_project',
  'coderkids_liked_projects',
  'coderkids_points_integrity_v1',
  'coderkids_daily_earned_v1',
  'coderkids_daily_checkin_date_v2',
  'coderkids_theme',
  'coderkids_theme_mode',
  'coderkids_color_tone',
  'coderkids_sound_muted',
  'coderkids_speech_rate_v1',
  'coderkids_student_guided_pref_v1',
  'coderkids_onboarding_done_v1',
] as const;

export const SYNCABLE_TEACHER_LOCAL_KEYS = [
  'coderkids_academic_year_archives_v1',
  'coderkids_teacher_realtime_notifications_v1',
] as const;

const STUDENT_KEY_SET = new Set<string>(SYNCABLE_STUDENT_LOCAL_KEYS);
const TEACHER_KEY_SET = new Set<string>(SYNCABLE_TEACHER_LOCAL_KEYS);
const MAX_LOCAL_SYNC_VALUE_BYTES = 262144; // 256 KB per key (matches PHP server limit)

export function getSyncableLocalKeys(includeTeacherKeys: boolean): readonly string[] {
  return includeTeacherKeys
    ? [...SYNCABLE_STUDENT_LOCAL_KEYS, ...SYNCABLE_TEACHER_LOCAL_KEYS]
    : SYNCABLE_STUDENT_LOCAL_KEYS;
}

export function isSyncableLocalStorageKey(key: string, includeTeacherKeys: boolean): boolean {
  if (STUDENT_KEY_SET.has(key)) return true;
  if (includeTeacherKeys && TEACHER_KEY_SET.has(key)) return true;
  return false;
}

export function collectLocalStorageSyncSnapshot(
  storage: Pick<Storage, 'getItem'>,
  includeTeacherKeys: boolean
): Record<string, string> {
  const snapshot: Record<string, string> = {};
  for (const key of getSyncableLocalKeys(includeTeacherKeys)) {
    try {
      const value = storage.getItem(key);
      if (typeof value === 'string' && value.length <= MAX_LOCAL_SYNC_VALUE_BYTES) {
        snapshot[key] = value;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return snapshot;
}

export function diffLocalSyncSnapshots(
  current: Record<string, string>,
  baseline: Record<string, string>
): Record<string, string | null> {
  const changes: Record<string, string | null> = {};
  for (const [key, val] of Object.entries(current)) {
    if (baseline[key] !== val) {
      changes[key] = val;
    }
  }
  for (const key of Object.keys(baseline)) {
    if (!(key in current)) {
      changes[key] = null;
    }
  }
  return changes;
}

export interface MergeCloudLocalResult {
  toRestoreToLocal: Record<string, string>;
  toClearFromLocal: string[];
  toPushToCloud: Record<string, string>;
  mergedBaseline: Record<string, string>;
}

/**
 * Merges MySQL `user_local_kv` items with the current browser's `localStorage`.
 * - If another user previously used this shared device (`isSameOwnerOnDevice === false`),
 *   prevents leaking the previous user's local records into the new user's MySQL account:
 *   restores the new user's MySQL data and clears stale local keys.
 * - If it is the same user (or first login from a fresh guest session),
 *   restores missing keys from MySQL and pushes any local-only or offline-updated keys to MySQL.
 */
export function mergeCloudAndLocalSnapshots(
  cloudItems: Record<string, string>,
  localItems: Record<string, string>,
  isSameOwnerOnDevice: boolean
): MergeCloudLocalResult {
  const toRestoreToLocal: Record<string, string> = {};
  const toClearFromLocal: string[] = [];
  const toPushToCloud: Record<string, string> = {};
  const mergedBaseline: Record<string, string> = {};

  if (!isSameOwnerOnDevice) {
    for (const [key, cloudVal] of Object.entries(cloudItems)) {
      toRestoreToLocal[key] = cloudVal;
      mergedBaseline[key] = cloudVal;
    }
    for (const key of Object.keys(localItems)) {
      if (!(key in cloudItems)) {
        toClearFromLocal.push(key);
      }
    }
    return { toRestoreToLocal, toClearFromLocal, toPushToCloud, mergedBaseline };
  }

  const allKeys = new Set([...Object.keys(cloudItems), ...Object.keys(localItems)]);
  for (const key of allKeys) {
    const hasCloud = Object.prototype.hasOwnProperty.call(cloudItems, key);
    const hasLocal = Object.prototype.hasOwnProperty.call(localItems, key);

    if (hasCloud && !hasLocal) {
      toRestoreToLocal[key] = cloudItems[key];
      mergedBaseline[key] = cloudItems[key];
    } else if (!hasCloud && hasLocal) {
      toPushToCloud[key] = localItems[key];
      mergedBaseline[key] = localItems[key];
    } else if (hasCloud && hasLocal) {
      if (localItems[key] === cloudItems[key]) {
        mergedBaseline[key] = cloudItems[key];
      } else {
        // Same user edited locally (e.g., offline or before login) -> push latest local value to MySQL
        toPushToCloud[key] = localItems[key];
        mergedBaseline[key] = localItems[key];
      }
    }
  }

  return { toRestoreToLocal, toClearFromLocal, toPushToCloud, mergedBaseline };
}

/**
 * Automatically flushes any locally stored homework submissions (`coderkids_homework_submissions`)
 * that do not yet exist in MySQL (`homework_submissions`).
 */
export async function syncLocalHomeworkSubmissionsToMysql(): Promise<number> {
  if (!isPhpBackendMode() || !isPhpAuthenticated() || typeof localStorage === 'undefined') {
    return 0;
  }

  let localRecords: Array<{
    studentName?: string;
    studentClass?: string;
    topic?: string;
    title?: string;
    projectUrl?: string;
    reflection?: string;
  }> = [];

  try {
    const raw = localStorage.getItem('coderkids_homework_submissions');
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return 0;
    localRecords = parsed;
  } catch {
    return 0;
  }

  try {
    const remoteRecords = await phpListHomework();
    const remoteSignatures = new Set(
      remoteRecords.map((r) =>
        `${(r.studentName || '').trim().toLowerCase()}|${(r.topic || '').trim().toLowerCase()}|${(r.title || '').trim().toLowerCase()}`
      )
    );

    let pushed = 0;
    for (const item of localRecords.slice(0, 25)) {
      const studentName = String(item.studentName || '').trim();
      const title = String(item.title || '').trim();
      if (!studentName || !title) continue;
      const topic = String(item.topic || 'การบ้านวิทยาการคำนวณ').trim();
      const sig = `${studentName.toLowerCase()}|${topic.toLowerCase()}|${title.toLowerCase()}`;
      if (remoteSignatures.has(sig)) continue;

      const id = await phpSubmitHomework({
        studentName,
        studentClass: String(item.studentClass || 'ป.4/1').trim(),
        topic,
        title,
        projectUrl: String(item.projectUrl || '').trim(),
        reflection: String(item.reflection || '').trim(),
      });
      if (id) {
        remoteSignatures.add(sig);
        pushed += 1;
      }
    }
    return pushed;
  } catch {
    return 0;
  }
}

let cachedExpressMysqlConfigured: boolean | null = null;
let expressMysqlRetryAfterMs = 0;
const CLIENT_MYSQL_UNREACHABLE_COOLDOWN_MS = 5 * 60 * 1000;

async function getFirebaseAuthToken(): Promise<string | null> {
  try {
    const user = firebaseAuth.currentUser;
    if (!user || !user.emailVerified) return null;
    const token = await user.getIdToken();
    return token && token.trim() ? token : null;
  } catch {
    return null;
  }
}

async function loadLocalSyncItemsFromActiveBackend(): Promise<{
  configured: boolean;
  items: Record<string, string>;
} | null> {
  if (isPhpBackendMode()) {
    if (!isPhpAuthenticated()) return null;
    const res = await phpLoadLocalSyncItems();
    return res ? { configured: true, items: res.items } : null;
  }

  if (cachedExpressMysqlConfigured === false || Date.now() < expressMysqlRetryAfterMs) {
    return { configured: false, items: {} };
  }
  const idToken = await getFirebaseAuthToken();
  if (!idToken) return null;

  try {
    const res = await fetch('/api/mysql/local-sync', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.configured === false) {
      cachedExpressMysqlConfigured = false;
      return { configured: false, items: {} };
    }
    if (data?.reachable === false) {
      expressMysqlRetryAfterMs = Date.now() + CLIENT_MYSQL_UNREACHABLE_COOLDOWN_MS;
      return { configured: false, items: {} };
    }
    cachedExpressMysqlConfigured = true;
    return {
      configured: true,
      items: data?.items && typeof data.items === 'object' ? data.items : {},
    };
  } catch {
    return null;
  }
}

async function saveLocalSyncItemsToActiveBackend(
  items: Record<string, string | null>,
  options: { keepalive?: boolean } = {}
): Promise<{
  ok: boolean;
  configured: boolean;
  savedCount: number;
  deletedCount: number;
} | null> {
  if (isPhpBackendMode()) {
    if (!isPhpAuthenticated()) return null;
    const res = await phpSaveLocalSyncItems(items, options);
    return res
      ? { ok: res.ok, configured: true, savedCount: res.savedCount, deletedCount: res.deletedCount }
      : null;
  }

  if (cachedExpressMysqlConfigured === false || Date.now() < expressMysqlRetryAfterMs) {
    return { ok: false, configured: false, savedCount: 0, deletedCount: 0 };
  }
  const idToken = await getFirebaseAuthToken();
  if (!idToken) return null;

  try {
    const res = await fetch('/api/mysql/local-sync', {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ items }),
      keepalive: options.keepalive ? true : undefined,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.configured === false) {
      cachedExpressMysqlConfigured = false;
      return { ok: false, configured: false, savedCount: 0, deletedCount: 0 };
    }
    if (data?.reachable === false) {
      expressMysqlRetryAfterMs = Date.now() + CLIENT_MYSQL_UNREACHABLE_COOLDOWN_MS;
      return { ok: false, configured: false, savedCount: 0, deletedCount: 0 };
    }
    cachedExpressMysqlConfigured = true;
    return {
      ok: Boolean(data?.ok),
      configured: true,
      savedCount: Number(data?.savedCount || 0),
      deletedCount: Number(data?.deletedCount || 0),
    };
  } catch {
    return null;
  }
}

/**
 * Mirrors core user profile & progress to MySQL (`users` + `user_progress`) when running
 * in Firebase/Express mode with CODERKIDS_DB_* secrets configured on the server.
 */
export async function mirrorUserStateToExpressMysql(
  profile: Record<string, unknown>,
  progress: Record<string, unknown>
): Promise<boolean> {
  if (isPhpBackendMode()) return false;
  if (cachedExpressMysqlConfigured === false || Date.now() < expressMysqlRetryAfterMs) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const idToken = await getFirebaseAuthToken();
  if (!idToken) return false;

  try {
    const res = await fetch('/api/mysql/user-state', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ profile, progress }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.configured === false) {
      cachedExpressMysqlConfigured = false;
      return false;
    }
    if (data?.reachable === false) {
      expressMysqlRetryAfterMs = Date.now() + CLIENT_MYSQL_UNREACHABLE_COOLDOWN_MS;
      return false;
    }
    cachedExpressMysqlConfigured = true;
    return Boolean(data?.synced);
  } catch {
    return false;
  }
}

export interface StartMysqlLocalAutoSyncOptions {
  uid: string;
  isTeacher: boolean;
  isSameOwnerOnDevice: boolean;
  debounceMs?: number;
  onSynced?: (info: { savedCount: number; restoredCount: number }) => void;
}

export interface MysqlLocalAutoSyncHandle {
  flushNow: (options?: { keepalive?: boolean }) => Promise<void>;
  stop: () => void;
}

let activeStoragePatchCount = 0;
let originalSetItem: Storage['setItem'] | null = null;
let originalRemoveItem: Storage['removeItem'] | null = null;
const storageMutationListeners = new Set<(key: string) => void>();

function installLocalStorageObserver(listener: (key: string) => void): () => void {
  if (typeof window === 'undefined' || typeof Storage === 'undefined') {
    return () => {};
  }

  storageMutationListeners.add(listener);
  if (activeStoragePatchCount === 0) {
    originalSetItem = Storage.prototype.setItem;
    originalRemoveItem = Storage.prototype.removeItem;

    Storage.prototype.setItem = function patchedSetItem(this: Storage, key: string, value: string): void {
      originalSetItem!.call(this, key, value);
      if (this === window.localStorage) {
        for (const fn of storageMutationListeners) {
          try {
            fn(key);
          } catch {
            // Keep native storage call resilient
          }
        }
      }
    };

    Storage.prototype.removeItem = function patchedRemoveItem(this: Storage, key: string): void {
      originalRemoveItem!.call(this, key);
      if (this === window.localStorage) {
        for (const fn of storageMutationListeners) {
          try {
            fn(key);
          } catch {
            // Keep native storage call resilient
          }
        }
      }
    };
  }
  activeStoragePatchCount += 1;

  return () => {
    storageMutationListeners.delete(listener);
    activeStoragePatchCount = Math.max(0, activeStoragePatchCount - 1);
    if (activeStoragePatchCount === 0 && originalSetItem && originalRemoveItem) {
      Storage.prototype.setItem = originalSetItem;
      Storage.prototype.removeItem = originalRemoveItem;
      originalSetItem = null;
      originalRemoveItem = null;
    }
  };
}

/**
 * Starts automatic, real-time debounced synchronization between browser `localStorage`
 * and the PHP + MySQL `user_local_kv` table for the authenticated user.
 */
export function startMysqlLocalAutoSync(
  options: StartMysqlLocalAutoSyncOptions
): MysqlLocalAutoSyncHandle {
  const { uid, isTeacher, isSameOwnerOnDevice, debounceMs = 1200, onSynced } = options;

  let stopped = false;
  let hydrated = false;
  let disabledByServer = false;
  let isApplyingCloudRestore = false;
  let isFlushing = false;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let baseline: Record<string, string> = {};
  const pendingDirtyKeys = new Set<string>();

  const clearTimer = () => {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  };

  const flushNow = async (flushOpts: { keepalive?: boolean } = {}): Promise<void> => {
    clearTimer();
    if (stopped || disabledByServer || !hydrated || isFlushing) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (typeof localStorage === 'undefined') return;

    const currentSnapshot = collectLocalStorageSyncSnapshot(localStorage, isTeacher);
    const diff = diffLocalSyncSnapshots(currentSnapshot, baseline);
    const diffKeys = Object.keys(diff);
    if (diffKeys.length === 0) {
      pendingDirtyKeys.clear();
      return;
    }

    isFlushing = true;
    try {
      const result = await saveLocalSyncItemsToActiveBackend(diff, { keepalive: flushOpts.keepalive });
      if (result && !result.configured) {
        disabledByServer = true;
        return;
      }
      if (result?.ok) {
        for (const [k, v] of Object.entries(diff)) {
          if (v === null) {
            delete baseline[k];
          } else {
            baseline[k] = v;
          }
          pendingDirtyKeys.delete(k);
        }
        onSynced?.({ savedCount: result.savedCount + result.deletedCount, restoredCount: 0 });
      }
    } finally {
      isFlushing = false;
    }
  };

  const scheduleFlush = () => {
    if (stopped || disabledByServer || !hydrated) return;
    clearTimer();
    flushTimer = setTimeout(() => {
      void flushNow();
    }, debounceMs);
  };

  const handleKeyMutated = (key: string) => {
    if (stopped || disabledByServer || isApplyingCloudRestore) return;
    if (!isSyncableLocalStorageKey(key, isTeacher)) return;
    pendingDirtyKeys.add(key);
    scheduleFlush();
  };

  const removeStorageObserver = installLocalStorageObserver(handleKeyMutated);

  const onStorageEvent = (ev: StorageEvent) => {
    if (!ev.key) return;
    handleKeyMutated(ev.key);
  };

  const onOnline = () => {
    if (stopped || disabledByServer) return;
    void flushNow();
    if (isPhpBackendMode()) {
      void syncLocalHomeworkSubmissionsToMysql();
    }
  };

  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      void flushNow({ keepalive: true });
    }
  };

  const onPageHide = () => {
    void flushNow({ keepalive: true });
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorageEvent);
    window.addEventListener('online', onOnline);
    window.addEventListener('pagehide', onPageHide);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  // Initial hydration + merge with MySQL on login
  void (async () => {
    if (stopped || typeof localStorage === 'undefined') {
      return;
    }

    const cloudRes = await loadLocalSyncItemsFromActiveBackend();
    if (stopped || !uid) return;
    if (!cloudRes) return;
    if (!cloudRes.configured) {
      disabledByServer = true;
      return;
    }

    const localSnapshot = collectLocalStorageSyncSnapshot(localStorage, isTeacher);
    const cloudItems = cloudRes.items || {};
    const merged = mergeCloudAndLocalSnapshots(cloudItems, localSnapshot, isSameOwnerOnDevice);

    let restoredCount = 0;
    isApplyingCloudRestore = true;
    try {
      for (const [k, v] of Object.entries(merged.toRestoreToLocal)) {
        try {
          localStorage.setItem(k, v);
          restoredCount += 1;
        } catch {
          // Ignore quota errors
        }
      }
      for (const k of merged.toClearFromLocal) {
        try {
          localStorage.removeItem(k);
        } catch {
          // Ignore errors
        }
      }
    } finally {
      isApplyingCloudRestore = false;
    }

    baseline = { ...merged.mergedBaseline };
    hydrated = true;

    let savedCount = 0;
    if (
      Object.keys(merged.toPushToCloud).length > 0 &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      const saveRes = await saveLocalSyncItemsToActiveBackend(merged.toPushToCloud);
      if (saveRes && !saveRes.configured) {
        disabledByServer = true;
        return;
      }
      if (saveRes?.ok) {
        savedCount = saveRes.savedCount;
      } else {
        // Keep unsaved keys out of baseline so next online flush retries automatically
        for (const k of Object.keys(merged.toPushToCloud)) {
          if (Object.prototype.hasOwnProperty.call(cloudItems, k)) {
            baseline[k] = cloudItems[k];
          } else {
            delete baseline[k];
          }
          pendingDirtyKeys.add(k);
        }
      }
    }

    if (restoredCount > 0 || savedCount > 0) {
      onSynced?.({ savedCount, restoredCount });
    }

    if (isPhpBackendMode() && isSameOwnerOnDevice) {
      void syncLocalHomeworkSubmissionsToMysql();
    }

    if (pendingDirtyKeys.size > 0) {
      scheduleFlush();
    }
  })();

  return {
    flushNow,
    stop: () => {
      stopped = true;
      clearTimer();
      removeStorageObserver();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorageEvent);
        window.removeEventListener('online', onOnline);
        window.removeEventListener('pagehide', onPageHide);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    },
  };
}
