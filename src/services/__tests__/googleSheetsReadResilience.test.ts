import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  readProfilesFromGoogleSheet,
  readLogsFromGoogleSheet,
  resetSheetReadCooldown,
  mergeProfilesWithCloudTelemetryForSheet,
  STUDENTS_SHEET_TITLE,
  LOGS_SHEET_TITLE,
  TARGET_SPREADSHEET_ID,
} from '../googleSheetsService.ts';
import type { UserProfile } from '../../types/index.ts';

describe('Google Sheets resilient reading & Firestore sync merge', () => {
  const originalFetch = globalThis.fetch;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetSheetReadCooldown();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    consoleErrorSpy.mockRestore();
  });

  it('does not throw or log console.error when network fetch fails with TypeError: Failed to fetch', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as any;

    const [studentsRes, logsRes] = await Promise.all([
      readProfilesFromGoogleSheet(TARGET_SPREADSHEET_ID, STUDENTS_SHEET_TITLE),
      readLogsFromGoogleSheet(TARGET_SPREADSHEET_ID),
    ]);

    expect(studentsRes).toEqual({ rows: [], sheetTitle: STUDENTS_SHEET_TITLE });
    expect(logsRes).toEqual({ rows: [], sheetTitle: LOGS_SHEET_TITLE });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('reads CSV rows via same-origin /api/sheets/read proxy without calling docs.google.com directly', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          source: 'public_gviz',
          rows: [],
          csvText: '"เลขประจำตัว","ชื่อ-นามสกุล"\n"10001","ด.ช. กิตติ"\n',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchMock as any;

    const res = await readProfilesFromGoogleSheet(TARGET_SPREADSHEET_ID, STUDENTS_SHEET_TITLE);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain('/api/sheets/read?');
    expect(calledUrl).not.toContain('docs.google.com');
    expect(res.rows).toEqual([
      ['เลขประจำตัว', 'ชื่อ-นามสกุล'],
      ['10001', 'ด.ช. กิตติ'],
    ]);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('applies cooldown after auth_required response and bypasses cooldown when forceRefresh is true', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ ok: false, reason: 'auth_required', rows: [], csvText: '' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchMock as any;

    await readProfilesFromGoogleSheet(TARGET_SPREADSHEET_ID, STUDENTS_SHEET_TITLE);
    await readProfilesFromGoogleSheet(TARGET_SPREADSHEET_ID, STUDENTS_SHEET_TITLE);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await readProfilesFromGoogleSheet(TARGET_SPREADSHEET_ID, STUDENTS_SHEET_TITLE, {
      forceRefresh: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('merges live Cloud Firestore student telemetry with local profiles using authentic points & module counts (no fake defaults)', () => {
    const localProfiles: UserProfile[] = [
      {
        id: 'admin_nusorn',
        name: 'นุสรณ์ อ่อนทอง',
        nickname: 'ครูนุสรณ์',
        studentId: 'ADMIN-2569-01',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        grade: 'ครูผู้สอน',
        avatarId: 'avatar_shield',
        avatarEmoji: '👨‍🏫',
        themeColor: 'indigo',
        bio: '',
        motto: '',
        codingLevel: 'Advanced',
        techInterests: [],
        selectedTitle: '',
        contactEmail: 'nusornon@gmail.com',
        joinedDate: '2026-01-01',
        streakDays: 1,
        unlockedRewardIds: [],
        role: 'admin',
      },
      {
        id: 'prof_1',
        name: 'นักเรียนตัวอย่าง',
        nickname: 'เดโม',
        studentId: 'DEMO-1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        grade: 'ป.4/1',
        avatarId: 'avatar_cat',
        avatarEmoji: '🐱',
        themeColor: 'indigo',
        bio: '',
        motto: '',
        codingLevel: 'Beginner',
        techInterests: [],
        selectedTitle: '',
        joinedDate: '2026-01-01',
        streakDays: 1,
        unlockedRewardIds: [],
        role: 'student',
      },
      {
        id: 'sheet_10894',
        name: 'พณสร ไทยจินดา',
        nickname: '',
        studentId: '10894',
        school: 'อนุบาลนราธิวาส',
        grade: 'ป.5/5',
        avatarId: 'avatar_cat',
        avatarEmoji: '🐱',
        themeColor: 'indigo',
        bio: '',
        motto: '',
        codingLevel: 'Beginner',
        techInterests: [],
        selectedTitle: '',
        contactEmail: '10894@anubalnara.ac.th',
        joinedDate: '2026-01-01',
        streakDays: 1,
        unlockedRewardIds: [],
        points: 0,
        completedModulesCount: 0,
        role: 'student',
      },
    ];

    const merged = mergeProfilesWithCloudTelemetryForSheet(localProfiles, [
      {
        uid: 'uid_10894',
        studentId: '10894',
        displayName: 'พณสร ไทยจินดา',
        nickname: 'พณสร',
        grade: 'ป.5/5',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        email: '10894@anubalnara.ac.th',
        points: 65,
        moduleProgress: { safety: false, thinking: false, codingLab: false, showcase: false },
        unlockedBadgesCount: 0,
      },
      {
        uid: 'uid_10900',
        studentId: '10900',
        displayName: 'ด.ญ. นารา วิทยาการ',
        nickname: 'นารา',
        grade: 'ป.6/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        email: '10900@anubalnara.ac.th',
        points: 210,
        moduleProgress: { safety: true, thinking: true, codingLab: true, showcase: false },
        unlockedBadgesCount: 3,
      },
    ]);

    // Admin and demo prof_1 must be excluded when real students exist
    expect(merged).toHaveLength(2);

    const stu10894 = merged.find((m) => m.profile.studentId === '10894');
    const stu10900 = merged.find((m) => m.profile.studentId === '10900');

    expect(stu10894?.profile.points).toBe(65);
    expect(stu10894?.profile.completedModulesCount).toBe(0);
    expect(stu10894?.badgesSummary).toEqual([]);

    expect(stu10900?.profile.points).toBe(210);
    expect(stu10900?.profile.completedModulesCount).toBe(3);
    expect(stu10900?.badgesSummary).toEqual(['ปลดล็อก 3 เหรียญตรา']);
  });
});

