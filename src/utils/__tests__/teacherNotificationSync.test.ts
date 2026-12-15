import { describe, expect, it } from 'vitest';
import {
  StudentSnapshotState,
  resolveStudentSnapshotKey,
  mergeStudentSnapshot,
  isRecentRealtimeEvent,
  parseLogTimestampMs,
  detectStudentProgressDelta,
  evaluateNotificationPush,
} from '../teacherNotificationSync.ts';

describe('teacherNotificationSync', () => {
  it('prevents stale Google Sheet rows from overwriting higher Cloud Firestore points (no repeated +825 XP loop)', () => {
    const snapshots = new Map<string, StudentSnapshotState>();

    // 1. Initial Cloud Firestore baseline has 825 XP and 2/4 modules
    const fsKey = resolveStudentSnapshotKey(snapshots, {
      uid: 'uid_muneer',
      email: '10894@anubalnara.ac.th',
      studentId: '10894',
      name: 'เด็กชายมูนีร ซาโยะ',
    });
    snapshots.set(
      fsKey,
      mergeStudentSnapshot(
        undefined,
        {
          uid: 'uid_muneer',
          email: '10894@anubalnara.ac.th',
          studentId: '10894',
          name: 'เด็กชายมูนีร ซาโยะ',
          points: 825,
          completedModulesNum: 2,
          updatedAt: '04 ธ.ค. 09:35',
          updatedAtMs: Date.UTC(2026, 11, 4, 2, 35),
        },
        fsKey
      )
    );

    // 2. Subsequent poll reads Google Sheet where the student still has 0 XP (stale Sheet row)
    const sheetKey = resolveStudentSnapshotKey(snapshots, {
      email: '10894@anubalnara.ac.th',
      studentId: '10894',
      name: 'เด็กชายมูนีร ซาโยะ',
    });
    expect(sheetKey).toBe(fsKey);

    const prevBeforeSheet = snapshots.get(sheetKey);
    expect(detectStudentProgressDelta(prevBeforeSheet, 0, 0)).toBeNull();

    snapshots.set(
      sheetKey,
      mergeStudentSnapshot(
        prevBeforeSheet,
        {
          email: '10894@anubalnara.ac.th',
          studentId: '10894',
          name: 'เด็กชายมูนีร ซาโยะ',
          points: 0,
          completedModulesNum: 0,
          updatedAt: '01 ธ.ค. 08:00',
        },
        sheetKey
      )
    );

    // Points & module count MUST remain 825 and 2 (never regressed to 0)
    const afterSheet = snapshots.get(sheetKey)!;
    expect(afterSheet.points).toBe(825);
    expect(afterSheet.completedModulesNum).toBe(2);

    // 3. Cloud Firestore poll runs immediately after with same 825 XP -> ZERO delta, NO false alert
    expect(detectStudentProgressDelta(afterSheet, 825, 2)).toBeNull();
  });

  it('matches Zero-PII publicLeaderboard onSnapshot entries to the same canonical student snapshot via uid or displayName', () => {
    const snapshots = new Map<string, StudentSnapshotState>();
    const sheetKey = resolveStudentSnapshotKey(snapshots, {
      email: '10895@anubalnara.ac.th',
      studentId: '10895',
      name: 'เด็กหญิงศุภาวรรณ ตั้งใจ',
    });
    snapshots.set(
      sheetKey,
      mergeStudentSnapshot(
        undefined,
        {
          email: '10895@anubalnara.ac.th',
          studentId: '10895',
          name: 'เด็กหญิงศุภาวรรณ ตั้งใจ',
          points: 360,
          completedModulesNum: 1,
        },
        sheetKey
      )
    );

    // Zero-PII publicLeaderboard item only has uid & displayName (no email/studentId)
    const liveKey = resolveStudentSnapshotKey(snapshots, {
      uid: 'uid_supawan',
      name: 'เด็กหญิงศุภาวรรณ ตั้งใจ',
    });
    expect(liveKey).toBe(sheetKey);
    expect(detectStudentProgressDelta(snapshots.get(liveKey), 360, 1)).toBeNull();

    // When student actually completes a new mission (+40 XP -> 400 XP), delta is cleanly +40 XP
    const liveDelta = detectStudentProgressDelta(snapshots.get(liveKey), 400, 1);
    expect(liveDelta).toEqual({
      eventType: 'mission_complete',
      pointsDiff: 40,
      newCompletedModulesNum: 1,
      newPoints: 400,
    });
  });

  it('suppresses historical events (e.g. 04 Dec / 11 Dec when today is 14 Dec) from triggering live toast alerts', () => {
    const nowDec14 = Date.UTC(2026, 11, 14, 14, 40, 0); // 14 Dec 2026 21:40 BKK
    const dec04 = Date.UTC(2026, 11, 4, 2, 35, 0);
    const dec11 = Date.UTC(2026, 11, 11, 2, 47, 0);
    const twoMinutesAgo = nowDec14 - 2 * 60 * 1000;

    expect(isRecentRealtimeEvent(dec04, nowDec14)).toBe(false);
    expect(isRecentRealtimeEvent(dec11, nowDec14)).toBe(false);
    expect(isRecentRealtimeEvent(twoMinutesAgo, nowDec14)).toBe(true);
    expect(isRecentRealtimeEvent(0, nowDec14, undefined, false)).toBe(false);
    expect(isRecentRealtimeEvent(0, nowDec14, undefined, true)).toBe(true);
  });

  it('parses Google Sheet YYYY-MM-DD HH:mm:ss timestamps accurately in Asia/Bangkok (UTC+7)', () => {
    const parsed = parseLogTimestampMs('2026-12-14 21:35:00');
    expect(parsed).toBe(Date.UTC(2026, 11, 14, 14, 35, 0));
    expect(parseLogTimestampMs('21:35:00')).toBe(0);
  });

  it('prevents duplicate notification IDs from re-triggering toast popups and sounds', () => {
    const existingIds = new Set<string>(['fs_stu_pts_email:10894@anubalnara.ac.th_825']);
    const alertedIds = new Set<string>();

    // Already in notification feed -> neither re-add nor re-fire toast/sound
    expect(
      evaluateNotificationPush(
        existingIds,
        alertedIds,
        'fs_stu_pts_email:10894@anubalnara.ac.th_825',
        true
      )
    ).toEqual({
      shouldAddToList: false,
      shouldTriggerAlert: false,
    });

    // Previously alerted ID (even if user cleared list) -> do not re-fire toast
    alertedIds.add('old_cleared_id');
    expect(evaluateNotificationPush(new Set(), alertedIds, 'old_cleared_id', true)).toEqual({
      shouldAddToList: true,
      shouldTriggerAlert: false,
    });

    // Brand new live event -> add to list AND trigger toast
    expect(evaluateNotificationPush(existingIds, alertedIds, 'live_new_id', true)).toEqual({
      shouldAddToList: true,
      shouldTriggerAlert: true,
    });
  });
});
