import { describe, expect, it } from 'vitest';
import {
  classifyMysqlConnectionError,
  getMysqlCooldownStatus,
  getMysqlEnvConfig,
  isAllowedMysqlLocalKey,
  isMysqlInCooldown,
  isMysqlSyncConfigured,
  markMysqlConnectionUnavailable,
  MYSQL_STUDENT_LOCAL_KEYS,
  MYSQL_TEACHER_LOCAL_KEYS,
  resetMysqlCooldownForTests,
} from '../mysqlLocalSyncStore';
import {
  SYNCABLE_STUDENT_LOCAL_KEYS,
  SYNCABLE_TEACHER_LOCAL_KEYS,
} from '../../src/services/mysqlLocalAutoSync';

describe('mysqlLocalSyncStore', () => {
  it('requires all four CODERKIDS_DB_* credentials from environment variables and defaults port safely', () => {
    expect(getMysqlEnvConfig({})).toBeNull();
    expect(isMysqlSyncConfigured({})).toBe(false);
    expect(
      getMysqlEnvConfig({
        CODERKIDS_DB_HOST: 'db.example.test',
        CODERKIDS_DB_NAME: 'school_db',
        CODERKIDS_DB_USER: 'school_user',
      })
    ).toBeNull();

    const parsed = getMysqlEnvConfig({
      CODERKIDS_DB_HOST: 'db.example.test',
      CODERKIDS_DB_PORT: '3307',
      CODERKIDS_DB_NAME: 'school_db',
      CODERKIDS_DB_USER: 'school_user',
      CODERKIDS_DB_PASS: 'example-secret-value',
    });
    expect(parsed).toEqual({
      host: 'db.example.test',
      port: 3307,
      database: 'school_db',
      user: 'school_user',
      password: 'example-secret-value',
    });

    const fallbackPort = getMysqlEnvConfig({
      CODERKIDS_DB_HOST: 'db.example.test',
      CODERKIDS_DB_PORT: 'invalid',
      CODERKIDS_DB_NAME: 'school_db',
      CODERKIDS_DB_USER: 'school_user',
      CODERKIDS_DB_PASS: 'example-secret-value',
    });
    expect(fallbackPort?.port).toBe(3306);
  });

  it('keeps server-side allowlist 100% synchronized with client allowlist and blocks auth keys', () => {
    expect([...MYSQL_STUDENT_LOCAL_KEYS]).toEqual([...SYNCABLE_STUDENT_LOCAL_KEYS]);
    expect([...MYSQL_TEACHER_LOCAL_KEYS]).toEqual([...SYNCABLE_TEACHER_LOCAL_KEYS]);

    expect(isAllowedMysqlLocalKey('coderkids_daily_journals', false)).toBe(true);
    expect(isAllowedMysqlLocalKey('coderkids_academic_year_archives_v1', false)).toBe(false);
    expect(isAllowedMysqlLocalKey('coderkids_academic_year_archives_v1', true)).toBe(true);
    expect(isAllowedMysqlLocalKey('coderkids_sheets_access_token', true)).toBe(false);
    expect(isAllowedMysqlLocalKey('coderkids_verified_google_email', true)).toBe(false);
    expect(isAllowedMysqlLocalKey('__proto__', true)).toBe(false);
  });

  it('activates a 5-minute cooldown when remote MySQL refuses connections (ECONNREFUSED)', () => {
    resetMysqlCooldownForTests();
    const now = 1_700_000_000_000;
    expect(isMysqlInCooldown(now)).toBe(false);
    expect(classifyMysqlConnectionError({ code: 'ECONNREFUSED' })).toBe('ECONNREFUSED');

    const code = markMysqlConnectionUnavailable({ code: 'ECONNREFUSED' }, now);
    expect(code).toBe('ECONNREFUSED');
    expect(isMysqlInCooldown(now + 1000)).toBe(true);
    expect(getMysqlCooldownStatus(now + 1000)).toEqual({
      inCooldown: true,
      reason: 'ECONNREFUSED',
    });
    expect(isMysqlInCooldown(now + 6 * 60 * 1000)).toBe(false);
    resetMysqlCooldownForTests();
  });
});
