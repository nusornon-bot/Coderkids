export interface StudentSnapshotState {
  canonicalKey: string;
  uid?: string;
  studentId: string;
  name: string;
  grade: string;
  avatar: string;
  points: number;
  completedModulesNum: number;
  completedModules: string;
  updatedAt: string;
  updatedAtMs: number;
  email: string;
}

export interface IncomingStudentSnapshot {
  uid?: string;
  studentId?: string;
  name: string;
  grade?: string;
  avatar?: string;
  points: number;
  completedModulesNum: number;
  updatedAt?: string;
  updatedAtMs?: number;
  email?: string;
}

export const DEFAULT_REALTIME_EVENT_MAX_AGE_MS = 30 * 60 * 1000; // 30 minutes

export function normalizeDisplayNameForMatch(name: string): string {
  return String(name || '')
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isSyntheticFirestoreStudentId(studentId?: string): boolean {
  return typeof studentId === 'string' && /^FS-[A-Z0-9]+$/i.test(studentId.trim());
}

/**
 * Finds an existing canonical key in the snapshot map across Sheet rows (email/studentId/name),
 * full Firestore telemetry (uid/email/studentId/displayName), and Zero-PII publicLeaderboard
 * onSnapshot updates (uid/displayName). Prevents double-tracking the same student under multiple keys.
 */
export function resolveStudentSnapshotKey(
  snapshots: Map<string, StudentSnapshotState>,
  incoming: Pick<IncomingStudentSnapshot, 'uid' | 'email' | 'studentId' | 'name'>
): string {
  const uid = (incoming.uid || '').trim();
  const email = (incoming.email || '').trim().toLowerCase();
  const studentId = (incoming.studentId || '').trim();
  const normName = normalizeDisplayNameForMatch(incoming.name);

  if (uid) {
    const directUidKey = `uid:${uid}`;
    if (snapshots.has(directUidKey)) return directUidKey;
    for (const [key, snap] of snapshots.entries()) {
      if (snap.uid && snap.uid === uid) return key;
    }
  }

  if (email) {
    const directEmailKey = `email:${email}`;
    if (snapshots.has(directEmailKey)) return directEmailKey;
    for (const [key, snap] of snapshots.entries()) {
      if (snap.email && snap.email.toLowerCase() === email) return key;
    }
  }

  if (studentId && !isSyntheticFirestoreStudentId(studentId)) {
    const directIdKey = `sid:${studentId.toLowerCase()}`;
    if (snapshots.has(directIdKey)) return directIdKey;
    for (const [key, snap] of snapshots.entries()) {
      if (snap.studentId && !isSyntheticFirestoreStudentId(snap.studentId) && snap.studentId.toLowerCase() === studentId.toLowerCase()) {
        return key;
      }
    }
  }

  if (normName) {
    for (const [key, snap] of snapshots.entries()) {
      if (normalizeDisplayNameForMatch(snap.name) === normName) {
        return key;
      }
    }
  }

  if (email) return `email:${email}`;
  if (uid) return `uid:${uid}`;
  if (studentId && !isSyntheticFirestoreStudentId(studentId)) return `sid:${studentId.toLowerCase()}`;
  return `name:${normName || 'unknown'}`;
}

/**
 * Monotonically merges an incoming student snapshot (from Google Sheet or Cloud Firestore)
 * with any previously recorded snapshot so stale/older Google Sheet data can NEVER overwrite
 * higher Cloud Firestore points or completed module counts.
 */
export function mergeStudentSnapshot(
  existing: StudentSnapshotState | undefined,
  incoming: IncomingStudentSnapshot,
  canonicalKey: string
): StudentSnapshotState {
  const incomingPoints = Math.max(0, Math.round(Number(incoming.points) || 0));
  const incomingMods = Math.max(0, Math.min(4, Math.round(Number(incoming.completedModulesNum) || 0)));
  const incomingUpdatedAtMs = Math.max(0, Number(incoming.updatedAtMs) || 0);

  const mergedPoints = existing ? Math.max(existing.points, incomingPoints) : incomingPoints;
  const mergedMods = existing ? Math.max(existing.completedModulesNum, incomingMods) : incomingMods;

  const incomingHasRealId =
    Boolean(incoming.studentId?.trim()) && !isSyntheticFirestoreStudentId(incoming.studentId);
  const existingHasRealId =
    Boolean(existing?.studentId?.trim()) && !isSyntheticFirestoreStudentId(existing?.studentId);

  const mergedStudentId = incomingHasRealId
    ? incoming.studentId!.trim()
    : existingHasRealId
    ? existing!.studentId
    : (incoming.studentId || existing?.studentId || '').trim();

  const shouldAdvanceTimestamp =
    !existing ||
    incomingPoints > existing.points ||
    incomingMods > existing.completedModulesNum ||
    incomingUpdatedAtMs > existing.updatedAtMs;

  return {
    canonicalKey,
    uid: (incoming.uid || existing?.uid || '').trim() || undefined,
    studentId: mergedStudentId,
    name: (incoming.name || existing?.name || 'ผู้เรียน Coder Kids').trim(),
    grade: (incoming.grade || existing?.grade || 'ป.4/1').trim(),
    avatar: (incoming.avatar || existing?.avatar || '🐱').trim() || '🐱',
    points: mergedPoints,
    completedModulesNum: mergedMods,
    completedModules: `${mergedMods}/4`,
    updatedAt: shouldAdvanceTimestamp
      ? (incoming.updatedAt || existing?.updatedAt || '').trim()
      : existing!.updatedAt,
    updatedAtMs: existing ? Math.max(existing.updatedAtMs, incomingUpdatedAtMs) : incomingUpdatedAtMs,
    email: (incoming.email || existing?.email || '').trim().toLowerCase(),
  };
}

/**
 * Checks whether a timestamp (in ms) represents a live/recent event rather than stale historical
 * records (e.g., from days/weeks earlier). When `updatedAtMs` is missing (0), returns true only if
 * `allowUnknownTimestamp` is explicitly enabled (for live in-session diffs without server timestamp).
 */
export function isRecentRealtimeEvent(
  updatedAtMs: number | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = DEFAULT_REALTIME_EVENT_MAX_AGE_MS,
  allowUnknownTimestamp: boolean = false
): boolean {
  if (!updatedAtMs || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) {
    return allowUnknownTimestamp;
  }
  const ageMs = nowMs - updatedAtMs;
  // Allow slight clock skew up to 5 minutes into the future
  if (ageMs < -5 * 60 * 1000) return true;
  return ageMs <= maxAgeMs;
}

/**
 * Best-effort parser for `YYYY-MM-DD HH:mm:ss` (Bangkok UTC+7) or ISO strings stored in Google Sheet Logs.
 * Returns 0 if unparseable (e.g. time-only strings).
 */
export function parseLogTimestampMs(rawTimestamp: string | undefined): number {
  const s = String(rawTimestamp || '').trim();
  if (!s) return 0;

  // Format: YYYY-MM-DD HH:mm(:ss)?
  const isoLike = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (isoLike) {
    const year = Number(isoLike[1]);
    const month = Number(isoLike[2]);
    const day = Number(isoLike[3]);
    const hour = Number(isoLike[4]);
    const min = Number(isoLike[5]);
    const sec = Number(isoLike[6] || '0');
    if (year >= 2020 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      // Bangkok is UTC+7
      return Date.UTC(year, month - 1, day, hour - 7, min, sec);
    }
  }

  return 0;
}

export interface StudentDeltaResult {
  eventType: 'module_complete' | 'mission_complete';
  pointsDiff: number;
  newCompletedModulesNum: number;
  newPoints: number;
}

export function detectStudentProgressDelta(
  prevSnap: StudentSnapshotState | undefined,
  incomingPointsRaw: number,
  incomingModsRaw: number
): StudentDeltaResult | null {
  if (!prevSnap) return null;
  const incomingPoints = Math.max(0, Math.round(Number(incomingPointsRaw) || 0));
  const incomingMods = Math.max(0, Math.min(4, Math.round(Number(incomingModsRaw) || 0)));

  if (incomingMods > prevSnap.completedModulesNum) {
    return {
      eventType: 'module_complete',
      pointsDiff: Math.max(50, incomingPoints - prevSnap.points),
      newCompletedModulesNum: incomingMods,
      newPoints: incomingPoints,
    };
  }

  if (incomingPoints > prevSnap.points) {
    return {
      eventType: 'mission_complete',
      pointsDiff: incomingPoints - prevSnap.points,
      newCompletedModulesNum: Math.max(prevSnap.completedModulesNum, incomingMods),
      newPoints: incomingPoints,
    };
  }

  return null;
}

/**
 * Evaluates notification deduplication BEFORE triggering floating toasts or sound effects,
 * preventing already-seen items from re-popping every polling interval.
 */
export function evaluateNotificationPush(
  existingIds: Set<string>,
  alertedIds: Set<string>,
  notifId: string,
  triggerAlert: boolean
): { shouldAddToList: boolean; shouldTriggerAlert: boolean } {
  const isAlreadyInList = existingIds.has(notifId);
  const wasAlreadyAlerted = alertedIds.has(notifId);

  return {
    shouldAddToList: !isAlreadyInList,
    shouldTriggerAlert: Boolean(triggerAlert && !isAlreadyInList && !wasAlreadyAlerted),
  };
}
