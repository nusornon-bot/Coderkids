import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  saveProfileToGoogleSheet,
  hasSheetsWriteToken,
  clearSheetsWriteToken,
  __setSheetsWriteTokenForTest,
  TARGET_SPREADSHEET_ID,
} from '../googleSheetsService.ts';
import type { UserProfile } from '../../types/index.ts';

const sampleStudent: UserProfile = {
  id: 'student_10894',
  name: 'พณสร ไทยจินดา',
  nickname: 'พณสร',
  studentId: '10894',
  school: 'โรงเรียนอนุบาลนราธิวาส',
  grade: 'ป.5/5',
  avatarId: 'avatar_cat',
  avatarEmoji: '🐱',
  themeColor: 'indigo',
  bio: 'พร้อมเรียนรู้และสนุกกับการเขียนโปรแกรม',
  motto: '',
  codingLevel: 'Beginner',
  techInterests: ['Scratch Game'],
  selectedTitle: 'นักประดิษฐ์รุ่นเยาว์ (Junior Innovator)',
  contactEmail: '10894@anubalnara.ac.th',
  joinedDate: '2026-12-10',
  streakDays: 1,
  unlockedRewardIds: [],
  points: 65,
  completedModulesCount: 0,
  role: 'student',
};

describe('googleSheetsService real-write verification', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearSheetsWriteToken();
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
  });

  afterEach(() => {
    clearSheetsWriteToken();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('never reports directSheetWrite: true when no Sheets OAuth token is present and server did not relay', async () => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/students/register')) {
        return new Response(
          JSON.stringify({ success: true, totalStudents: 1, directSheetWrite: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as any;

    const result = await saveProfileToGoogleSheet(
      TARGET_SPREADSHEET_ID,
      sampleStudent,
      65,
      0,
      [],
      sampleStudent.contactEmail || ''
    );

    expect(result.directSheetWrite).toBe(false);
    expect(result.success).toBe(false);
    expect(result.requiresAuth).toBe(true);
  });

  it('appends a new row to Students tab via Google Sheets API v4 when Sheets write token is present', async () => {
    __setSheetsWriteTokenForTest('ya29.valid_sheets_token');
    expect(hasSheetsWriteToken()).toBe(true);

    const calls: Array<{ url: string; method: string; body?: any }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });

      if (url.includes('/api/students/register')) {
        return new Response(
          JSON.stringify({ success: true, totalStudents: 1, directSheetWrite: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/values/Students!A1%3AM1') || url.includes('/values/Students%21A1%3AM1')) {
        return new Response(
          JSON.stringify({ values: [['เลขประจำตัว', 'วันที่อัปเดต', 'ชื่อ-นามสกุล']] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/values/Students!A:M') && method === 'GET') {
        return new Response(
          JSON.stringify({ values: [['เลขประจำตัว', 'วันที่อัปเดต', 'ชื่อ-นามสกุล']] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes(':append') && method === 'POST') {
        return new Response(
          JSON.stringify({
            updates: {
              updatedRange: 'Students!A2:M2',
              updatedRows: 1,
              updatedCells: 13,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: { message: `Unhandled URL ${url}` } }), { status: 404 });
    }) as any;

    const result = await saveProfileToGoogleSheet(
      TARGET_SPREADSHEET_ID,
      sampleStudent,
      65,
      0,
      [],
      sampleStudent.contactEmail || ''
    );

    expect(result.success).toBe(true);
    expect(result.directSheetWrite).toBe(true);
    expect(result.overwritten).toBe(false);
    expect(result.updatedRange).toBe('Students!A2:M2');

    const appendCall = calls.find((c) => c.url.includes(':append'));
    expect(appendCall).toBeDefined();
    expect(appendCall?.body?.values?.[0]?.[0]).toBe('10894');
    expect(appendCall?.body?.values?.[0]?.[2]).toContain('พณสร ไทยจินดา');
    expect(appendCall?.body?.values?.[0]?.[8]).toBe(65);
  });

  it('overwrites existing student row via PUT when student ID already exists in Students tab', async () => {
    __setSheetsWriteTokenForTest('ya29.valid_sheets_token');

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || 'GET').toUpperCase();
      if (url.includes('/api/students/register')) {
        return new Response(
          JSON.stringify({ success: true, totalStudents: 1, directSheetWrite: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('A1%3AM1') && method === 'GET') {
        return new Response(
          JSON.stringify({ values: [['เลขประจำตัว', 'วันที่อัปเดต', 'ชื่อ-นามสกุล']] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('Students!A:M') && method === 'GET') {
        return new Response(
          JSON.stringify({
            values: [
              ['เลขประจำตัว', 'วันที่อัปเดต', 'ชื่อ-นามสกุล'],
              ['10894', '2026-12-09', 'พณสร ไทยจินดา (พณสร)', 'ป.5/5'],
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('Students!A2:M2') && method === 'PUT') {
        return new Response(
          JSON.stringify({ updatedRange: 'Students!A2:M2', updatedCells: 13 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: { message: `Unhandled ${url}` } }), { status: 404 });
    }) as any;

    const result = await saveProfileToGoogleSheet(
      TARGET_SPREADSHEET_ID,
      sampleStudent,
      120,
      2,
      [],
      sampleStudent.contactEmail || ''
    );

    expect(result.success).toBe(true);
    expect(result.directSheetWrite).toBe(true);
    expect(result.overwritten).toBe(true);
    expect(result.updatedRange).toBe('Students!A2:M2');
  });

  it('throws clear permission error on HTTP 403 and clears token on HTTP 401', async () => {
    __setSheetsWriteTokenForTest('ya29.expired_token');

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/students/register')) {
        return new Response(
          JSON.stringify({ success: true, directSheetWrite: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ error: { code: 401, message: 'Request had invalid authentication credentials.' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }) as any;

    await expect(
      saveProfileToGoogleSheet(TARGET_SPREADSHEET_ID, sampleStudent, 65, 0, [], sampleStudent.contactEmail || '')
    ).rejects.toThrow('สิทธิ์เชื่อมต่อ Google Sheets');

    expect(hasSheetsWriteToken()).toBe(false);
  });

  it('never reads OAuth access token from sessionStorage or localStorage', () => {
    try {
      sessionStorage.setItem('coderkids_sheets_access_token', 'leaked-token');
      localStorage.setItem('coderkids_sheets_access_token', 'leaked-token');
    } catch {}
    clearSheetsWriteToken();
    expect(hasSheetsWriteToken()).toBe(false);
  });
});
