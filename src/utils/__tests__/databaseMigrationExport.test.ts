import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildMigrationJsonExport,
  buildMigrationSnapshot,
  buildMigrationSqlExport,
  clampInt,
  clampText,
  createEmptyMigrationDataset,
  escapeMySqlString,
  MIGRATED_LOCKED_PASSWORD_HASH,
  MIGRATION_TABLE_SPECS,
  toMySqlLiteral,
  toMySqlTimestamp,
} from '../databaseMigrationExport';

function parseSchemaSqlTables(sql: string): Map<string, Set<string>> {
  const tableColumns = new Map<string, Set<string>>();
  const createTableRegex = /CREATE TABLE IF NOT EXISTS\s+`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]*?)\)\s*ENGINE=/gi;
  let match: RegExpExecArray | null;

  while ((match = createTableRegex.exec(sql)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const cols = new Set<string>();

    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('--')) continue;
      if (/^(PRIMARY KEY|UNIQUE KEY|KEY|INDEX|CONSTRAINT|FOREIGN KEY)\b/i.test(line)) {
        continue;
      }
      const colMatch = line.match(/^`?([a-zA-Z0-9_]+)`?\s+/);
      if (colMatch) {
        cols.add(colMatch[1]);
      }
    }

    tableColumns.set(tableName, cols);
  }

  return tableColumns;
}

describe('databaseMigrationExport', () => {
  describe('escapeMySqlString & toMySqlLiteral', () => {
    it('escapes SQL injection payloads, quotes, backslashes, and control characters safely', () => {
      const payload = "O'Reilly'; DROP TABLE users;--\nLine2\r\t\"quoted\"\\slash\0\x1a";
      const escaped = escapeMySqlString(payload);

      expect(escaped).toBe("O\\'Reilly\\'; DROP TABLE users;--\\nLine2\\r\\t\\\"quoted\\\"\\\\slash\\0\\Z");
      expect(toMySqlLiteral(payload)).toBe(`'${escaped}'`);
    });

    it('preserves Thai Unicode text and emojis cleanly', () => {
      const thai = 'ด.ช. ภานุวัฒน์ ป.6/3 🚀 เกมเขาวงกต';
      expect(toMySqlLiteral(thai)).toBe(`'${thai}'`);
    });

    it('serializes primitives, nullish values, non-finite numbers, and JSON values properly', () => {
      expect(toMySqlLiteral(null)).toBe('NULL');
      expect(toMySqlLiteral(undefined)).toBe('NULL');
      expect(toMySqlLiteral(true)).toBe('1');
      expect(toMySqlLiteral(false)).toBe('0');
      expect(toMySqlLiteral(42)).toBe('42');
      expect(toMySqlLiteral(3.14)).toBe('3.14');
      expect(toMySqlLiteral(Number.NaN)).toBe('0');
      expect(toMySqlLiteral(Number.POSITIVE_INFINITY)).toBe('0');
      expect(toMySqlLiteral({ note: "it's ok" })).toBe('\'{\\"note\\":\\"it\\\'s ok\\"}\'');
    });
  });

  describe('toMySqlTimestamp', () => {
    it('converts Date, Firestore Timestamp-like objects, epoch values, and strings to UTC MySQL TIMESTAMP', () => {
      expect(toMySqlTimestamp(new Date('2026-05-10T08:30:45.000Z'))).toBe('2026-05-10 08:30:45');
      expect(
        toMySqlTimestamp({ toDate: () => new Date('2026-06-01T12:00:00.000Z') })
      ).toBe('2026-06-01 12:00:00');
      expect(toMySqlTimestamp({ seconds: 1700000000 })).toBe('2023-11-14 22:13:20');
      expect(toMySqlTimestamp(1700000000000)).toBe('2023-11-14 22:13:20');
      expect(toMySqlTimestamp('2026-07-15 09:05:00')).toBe('2026-07-15 09:05:00');
      expect(toMySqlTimestamp('2026-07-15T09:05:00Z')).toBe('2026-07-15 09:05:00');
      expect(toMySqlTimestamp(null, '2026-01-02T03:04:05.000Z')).toBe('2026-01-02 03:04:05');
    });
  });

  describe('clampText & clampInt', () => {
    it('clamps strings and strips null bytes', () => {
      expect(clampText('  สวัสดี\0โลก  ', 5)).toBe('สวัสด');
      expect(clampText('', 10, 'fallback')).toBe('fallback');
      expect(clampText(null, 4, 'default')).toBe('defa');
    });

    it('clamps integers within bounds and handles invalid numbers', () => {
      expect(clampInt(150, 0, 100)).toBe(100);
      expect(clampInt(-5, 0, 100)).toBe(0);
      expect(clampInt(42.6, 0, 100)).toBe(43);
      expect(clampInt('not-a-number', 0, 100, 10)).toBe(10);
    });
  });

  describe('buildMigrationSnapshot, buildMigrationJsonExport & buildMigrationSqlExport', () => {
    it('builds consistent JSON and idempotent MySQL dumps in FK-safe order', () => {
      const dataset = createEmptyMigrationDataset();
      const ts = '2026-08-20 10:00:00';

      dataset.users.push({
        uid: 'u_admin_1',
        email: 'admin@school.ac.th',
        password_hash: MIGRATED_LOCKED_PASSWORD_HASH,
        role: 'admin',
        display_name: "ครูสมชาย 'โค้ดเดอร์'",
        nickname: 'ครูชาย',
        avatar_emoji: '👨‍🏫',
        avatar_id: 'teacher',
        avatar_color: '#4f46e5',
        grade: 'ครูผู้สอน',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        student_id: '',
        bio: '',
        motto: '',
        coding_level: 'Pro',
        selected_title: 'Admin',
        theme_color: 'indigo',
        enrolled_classroom_code: 'ROOM01',
        points: 1200,
        streak_days: 7,
        completed_modules_count: 4,
        created_at: ts,
        updated_at: ts,
      });

      dataset.user_progress.push({
        uid: 'u_admin_1',
        points: 1200,
        module_progress: JSON.stringify({ logic: 100 }),
        unlocked_reward_ids: JSON.stringify(['r1']),
        claimed_activities: JSON.stringify(['a1']),
        unlocked_badge_ids: JSON.stringify(['b1']),
        enrolled_classroom_code: 'ROOM01',
        today_goal: JSON.stringify({ target: 3 }),
        created_at: ts,
        updated_at: ts,
      });

      const snapshot = buildMigrationSnapshot(dataset, {
        source: 'firestore-client-admin',
        exportedAt: '2026-08-20T10:00:00.000Z',
        exportedByEmail: 'admin@school.ac.th',
        exportedByUid: 'u_admin_1',
        firebaseProjectId: 'gen-lang-client-0756366544',
        firestoreDatabaseId: 'ai-studio-coderkids-test',
        warnings: ['sample warning'],
      });

      expect(snapshot.schemaVersion).toBe('coderkids-mysql-v1');
      expect(snapshot.totalRows).toBe(2);
      expect(snapshot.tableCounts.users).toBe(1);
      expect(snapshot.tableCounts.user_progress).toBe(1);
      expect(snapshot.tableCounts.showcase_projects).toBe(0);

      const jsonText = buildMigrationJsonExport(snapshot);
      const parsed = JSON.parse(jsonText);
      expect(parsed.schemaVersion).toBe('coderkids-mysql-v1');
      expect(parsed.totalRows).toBe(2);
      expect(parsed.tables.users[0].password_hash).toBe(MIGRATED_LOCKED_PASSWORD_HASH);

      const sqlDefault = buildMigrationSqlExport(snapshot);
      expect(sqlDefault).toContain('SET NAMES utf8mb4;');
      expect(sqlDefault).toContain('SET FOREIGN_KEY_CHECKS = 0;');
      expect(sqlDefault).toContain('START TRANSACTION;');
      expect(sqlDefault).toContain('COMMIT;');
      expect(sqlDefault).toContain('SET FOREIGN_KEY_CHECKS = 1;');
      expect(sqlDefault).not.toContain('TRUNCATE TABLE');
      expect(sqlDefault).toContain("INSERT INTO `users`");
      expect(sqlDefault).toContain("ON DUPLICATE KEY UPDATE");
      expect(sqlDefault).toContain(MIGRATED_LOCKED_PASSWORD_HASH);
      expect(sqlDefault).toContain("ครูสมชาย \\'โค้ดเดอร์\\'");

      // Parent table (users) must appear before child FK table (user_progress)
      expect(sqlDefault.indexOf('INSERT INTO `users`')).toBeLessThan(
        sqlDefault.indexOf('INSERT INTO `user_progress`')
      );

      // Optional truncate mode must emit TRUNCATE in reverse FK order (child before parent)
      const sqlWithTruncate = buildMigrationSqlExport(snapshot, { includeTruncate: true });
      expect(sqlWithTruncate).toContain('TRUNCATE TABLE `user_progress`;');
      expect(sqlWithTruncate).toContain('TRUNCATE TABLE `users`;');
      expect(sqlWithTruncate.indexOf('TRUNCATE TABLE `user_progress`;')).toBeLessThan(
        sqlWithTruncate.indexOf('TRUNCATE TABLE `users`;')
      );
    });
  });

  describe('Schema parity with php-mysql-export/schema.sql', () => {
    it('matches every exported table, column, and primary key in php-mysql-export/schema.sql', () => {
      const schemaPath = path.resolve(process.cwd(), 'php-mysql-export/schema.sql');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      const sqlTables = parseSchemaSqlTables(schemaSql);

      expect(MIGRATION_TABLE_SPECS.length).toBe(32);

      for (const spec of MIGRATION_TABLE_SPECS) {
        const columnsInSchema = sqlTables.get(spec.table);
        expect(columnsInSchema, `Missing table "${spec.table}" in php-mysql-export/schema.sql`).toBeDefined();

        for (const pk of spec.primaryKeys) {
          expect(
            spec.columns.includes(pk),
            `Primary key "${pk}" is missing from spec.columns for table "${spec.table}"`
          ).toBe(true);
        }

        for (const col of spec.columns) {
          expect(
            columnsInSchema?.has(col),
            `Column "${spec.table}.${col}" not found in php-mysql-export/schema.sql`
          ).toBe(true);
        }
      }
    });
  });
});
