import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockSignInWithPopup = vi.fn();

vi.mock('firebase/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/auth')>();
  return {
    ...actual,
    signInWithPopup: (...args: any[]) => mockSignInWithPopup(...args),
  };
});

import {
  googleSignIn,
  syncAllToGoogleSheet,
  saveProfileToGoogleSheet,
  clearSheetsWriteToken,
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
  bio: 'พร้อมเรียนรู้',
  motto: '',
  codingLevel: 'Beginner',
  techInterests: ['Scratch Game'],
  selectedTitle: 'นักประดิษฐ์รุ่นเยาว์',
  contactEmail: '10894@anubalnara.ac.th',
  joinedDate: '2026-12-10',
  streakDays: 1,
  unlockedRewardIds: [],
  points: 65,
  completedModulesCount: 0,
  role: 'student',
};

describe('googleSignIn & popup-blocked handling', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearSheetsWriteToken();
    mockSignInWithPopup.mockReset();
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

  it('maps auth/popup-blocked to a friendly Thai error without calling console.error', async () => {
    const consoleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const popupBlockedError = Object.assign(
      new Error('Firebase: Error (auth/popup-blocked).'),
      { code: 'auth/popup-blocked' }
    );
    mockSignInWithPopup.mockRejectedValueOnce(popupBlockedError);

    let caught: any = null;
    try {
      await googleSignIn(false);
    } catch (err) {
      caught = err;
    }

    expect(caught).not.toBeNull();
    expect(caught.code).toBe('auth/popup-blocked');
    expect(caught.message).toContain('auth/popup-blocked');
    expect(caught.message).toContain('ป๊อปอัป');
    expect(consoleErrSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
  });

  it('calls signInWithPopup BEFORE async fetch in syncAllToGoogleSheet to preserve user-click gesture', async () => {
    const callOrder: string[] = [];

    mockSignInWithPopup.mockImplementationOnce(async () => {
      callOrder.push('signInWithPopup');
      const err: any = new Error('Firebase: Error (auth/popup-blocked).');
      err.code = 'auth/popup-blocked';
      throw err;
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      callOrder.push(`fetch:${String(input)}`);
      return new Response(JSON.stringify({ success: true, directSheetWrite: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as any;

    const consoleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const res = await syncAllToGoogleSheet(TARGET_SPREADSHEET_ID, [sampleStudent]);

    expect(callOrder[0]).toBe('signInWithPopup');
    expect(callOrder.some((c) => c.startsWith('fetch:/api/students/register'))).toBe(true);
    expect(res.success).toBe(false);
    expect(res.requiresAuth).toBe(true);
    expect(res.message).toContain('auth/popup-blocked');
    expect(consoleErrSpy).not.toHaveBeenCalled();
  });

  it('calls signInWithPopup BEFORE async fetch in saveProfileToGoogleSheet when interactiveAuth is true', async () => {
    const callOrder: string[] = [];

    mockSignInWithPopup.mockImplementationOnce(async () => {
      callOrder.push('signInWithPopup');
      const err: any = new Error('Firebase: Error (auth/popup-blocked).');
      err.code = 'auth/popup-blocked';
      throw err;
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      callOrder.push(`fetch:${String(input)}`);
      return new Response(JSON.stringify({ success: true, directSheetWrite: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as any;

    const consoleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const res = await saveProfileToGoogleSheet(
      TARGET_SPREADSHEET_ID,
      sampleStudent,
      65,
      0,
      [],
      sampleStudent.contactEmail || '',
      { interactiveAuth: true }
    );

    expect(callOrder[0]).toBe('signInWithPopup');
    expect(res.success).toBe(false);
    expect(res.directSheetWrite).toBe(false);
    expect(res.requiresAuth).toBe(true);
    expect(res.message).toContain('auth/popup-blocked');
    expect(consoleErrSpy).not.toHaveBeenCalled();
  });
});
