import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  collectLocalStorageSyncSnapshot,
  diffLocalSyncSnapshots,
  isSyncableLocalStorageKey,
  mergeCloudAndLocalSnapshots,
  SYNCABLE_STUDENT_LOCAL_KEYS,
  SYNCABLE_TEACHER_LOCAL_KEYS,
} from '../mysqlLocalAutoSync';

function createMemoryStorage(initial: Record<string, string> = {}): Pick<Storage, 'getItem'> {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
  };
}

describe('mysqlLocalAutoSync', () => {
  describe('allowlist & security boundaries', () => {
    it('strictly blocks auth/session/secret keys and enforces teacher-only keys', () => {
      expect(isSyncableLocalStorageKey('coderkids_daily_journals', false)).toBe(true);
      expect(isSyncableLocalStorageKey('coderkids_onet_mistake_bank_v1', false)).toBe(true);

      // Auth/secret keys must NEVER be synced via localStorage KV
      expect(isSyncableLocalStorageKey('coderkids_sheets_access_token', true)).toBe(false);
      expect(isSyncableLocalStorageKey('coderkids_verified_google_email', true)).toBe(false);
      expect(isSyncableLocalStorageKey('coderkids_is_logged_in', true)).toBe(false);
      expect(isSyncableLocalStorageKey('coderkids_direct_google_user', true)).toBe(false);
      expect(isSyncableLocalStorageKey('arbitrary_untrusted_key', true)).toBe(false);

      // Teacher-only keys allowed only for teacher/admin role
      expect(isSyncableLocalStorageKey('coderkids_academic_year_archives_v1', false)).toBe(false);
      expect(isSyncableLocalStorageKey('coderkids_academic_year_archives_v1', true)).toBe(true);
    });

    it('matches the PHP /api/users/local-sync allowlist verbatim', () => {
      const phpHandlerPath = path.resolve(process.cwd(), 'php-mysql-export/api/handlers/learning.php');
      const phpSource = fs.readFileSync(phpHandlerPath, 'utf8');

      for (const key of SYNCABLE_STUDENT_LOCAL_KEYS) {
        expect(phpSource, `Student sync key "${key}" missing in PHP handler`).toContain(`'${key}'`);
      }
      for (const key of SYNCABLE_TEACHER_LOCAL_KEYS) {
        expect(phpSource, `Teacher sync key "${key}" missing in PHP handler`).toContain(`'${key}'`);
      }
    });

    it('skips oversized localStorage entries (> 256 KB) when collecting snapshots', () => {
      const storage = createMemoryStorage({
        coderkids_daily_journals: JSON.stringify([{ text: 'สวัสดี' }]),
        coderkids_library_ai_summaries: 'x'.repeat(270000),
        coderkids_sheets_access_token: 'secret-token-must-not-sync',
      });

      const snap = collectLocalStorageSyncSnapshot(storage, false);
      expect(snap.coderkids_daily_journals).toBe(JSON.stringify([{ text: 'สวัสดี' }]));
      expect(snap.coderkids_library_ai_summaries).toBeUndefined();
      expect(snap.coderkids_sheets_access_token).toBeUndefined();
    });
  });

  describe('diffLocalSyncSnapshots', () => {
    it('computes minimal delta (adds, updates, deletes) and skips unchanged keys', () => {
      const baseline = {
        coderkids_theme: 'dark',
        coderkids_daily_journals: '[{"id":"1"}]',
        coderkids_sound_muted: 'true',
      };
      const current = {
        coderkids_theme: 'dark',
        coderkids_daily_journals: '[{"id":"1"},{"id":"2"}]',
        coderkids_music_quests: '["q1"]',
      };

      const diff = diffLocalSyncSnapshots(current, baseline);
      expect(diff).toEqual({
        coderkids_daily_journals: '[{"id":"1"},{"id":"2"}]',
        coderkids_music_quests: '["q1"]',
        coderkids_sound_muted: null,
      });
    });
  });

  describe('mergeCloudAndLocalSnapshots', () => {
    it('restores missing MySQL keys and pushes local/offline edits for the same user', () => {
      const cloud = {
        coderkids_theme: 'light',
        coderkids_library_progress: '{"book1":100}',
        coderkids_daily_journals: '[{"id":"old"}]',
      };
      const local = {
        coderkids_theme: 'light',
        coderkids_daily_journals: '[{"id":"old"},{"id":"offline_new"}]',
        coderkids_onet_mistake_bank_v1: '["q5"]',
      };

      const merged = mergeCloudAndLocalSnapshots(cloud, local, true);
      expect(merged.toRestoreToLocal).toEqual({
        coderkids_library_progress: '{"book1":100}',
      });
      expect(merged.toClearFromLocal).toEqual([]);
      expect(merged.toPushToCloud).toEqual({
        coderkids_daily_journals: '[{"id":"old"},{"id":"offline_new"}]',
        coderkids_onet_mistake_bank_v1: '["q5"]',
      });
    });

    it('isolates shared school computers so previous user local data is NEVER pushed to a different account', () => {
      const newUserCloud = {
        coderkids_theme: 'dark',
        coderkids_daily_journals: '[{"id":"student_b"}]',
      };
      const previousUserLocal = {
        coderkids_theme: 'light',
        coderkids_daily_journals: '[{"id":"student_a"}]',
        coderkids_onet_mistake_bank_v1: '["student_a_only"]',
      };

      const merged = mergeCloudAndLocalSnapshots(newUserCloud, previousUserLocal, false);
      expect(merged.toPushToCloud).toEqual({});
      expect(merged.toRestoreToLocal).toEqual(newUserCloud);
      expect(merged.toClearFromLocal).toEqual(['coderkids_onet_mistake_bank_v1']);
    });
  });
});
