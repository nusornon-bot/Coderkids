import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';

export const MYSQL_STUDENT_LOCAL_KEYS = [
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

export const MYSQL_TEACHER_LOCAL_KEYS = [
  'coderkids_academic_year_archives_v1',
  'coderkids_teacher_realtime_notifications_v1',
] as const;

const STUDENT_KEY_SET = new Set<string>(MYSQL_STUDENT_LOCAL_KEYS);
const TEACHER_KEY_SET = new Set<string>(MYSQL_TEACHER_LOCAL_KEYS);
const MAX_BATCH_ITEMS = 40;
const MAX_VALUE_BYTES = 262144; // 256 KB per key
const MIGRATED_LOCKED_HASH = '!MIGRATED_PASSWORD_RESET_REQUIRED!';

export interface MysqlEnvConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export function getMysqlEnvConfig(env: NodeJS.ProcessEnv = process.env): MysqlEnvConfig | null {
  const host = (env.CODERKIDS_DB_HOST || '').trim();
  const database = (env.CODERKIDS_DB_NAME || '').trim();
  const user = (env.CODERKIDS_DB_USER || '').trim();
  const password = env.CODERKIDS_DB_PASS || '';
  const parsedPort = Number(env.CODERKIDS_DB_PORT || 3306);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3306;

  if (!host || !database || !user || !password) {
    return null;
  }
  return { host, port, database, user, password };
}

export function isMysqlSyncConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getMysqlEnvConfig(env) !== null;
}

export function isAllowedMysqlLocalKey(key: string, isTeacher: boolean): boolean {
  if (STUDENT_KEY_SET.has(key)) return true;
  if (isTeacher && TEACHER_KEY_SET.has(key)) return true;
  return false;
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof value === 'string' ? value : value == null ? fallback : String(value);
  const cleaned = raw.replace(/\0/g, '').trim();
  if (!cleaned) return fallback.slice(0, maxLen);
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeId(value: unknown, maxLen: number): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, maxLen);
}

let sharedPool: Pool | null = null;
let tablesReadyPromise: Promise<void> | null = null;
let mysqlCooldownUntilMs = 0;
let mysqlCooldownCode = '';

const MYSQL_UNREACHABLE_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const MYSQL_CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ECONNRESET',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_HOST_NOT_PRIVILEGED',
  'ER_DBACCESS_DENIED_ERROR',
]);

export function classifyMysqlConnectionError(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const code = String((err as { code?: unknown }).code || '').trim();
  if (code && MYSQL_CONNECTION_ERROR_CODES.has(code)) {
    return code;
  }
  const msg = String((err as { message?: unknown }).message || '');
  for (const known of MYSQL_CONNECTION_ERROR_CODES) {
    if (msg.includes(known)) return known;
  }
  return null;
}

export function isMysqlInCooldown(nowMs = Date.now()): boolean {
  return nowMs < mysqlCooldownUntilMs;
}

export function getMysqlCooldownStatus(nowMs = Date.now()): { inCooldown: boolean; reason: string } {
  if (nowMs < mysqlCooldownUntilMs) {
    return { inCooldown: true, reason: mysqlCooldownCode || 'UNREACHABLE' };
  }
  return { inCooldown: false, reason: '' };
}

export function markMysqlConnectionUnavailable(err: unknown, nowMs = Date.now()): string | null {
  const code = classifyMysqlConnectionError(err);
  if (!code) return null;
  mysqlCooldownUntilMs = nowMs + MYSQL_UNREACHABLE_COOLDOWN_MS;
  mysqlCooldownCode = code;
  tablesReadyPromise = null;
  return code;
}

export function resetMysqlCooldownForTests(): void {
  mysqlCooldownUntilMs = 0;
  mysqlCooldownCode = '';
}

function getMysqlPool(): Pool | null {
  const cfg = getMysqlEnvConfig();
  if (!cfg) return null;
  if (!sharedPool) {
    sharedPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 20,
      connectTimeout: 8000,
      charset: 'utf8mb4',
      timezone: 'Z',
    });
  }
  return sharedPool;
}

async function ensureSyncTables(pool: Pool): Promise<void> {
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS users (
          uid VARCHAR(64) NOT NULL PRIMARY KEY,
          email VARCHAR(160) NOT NULL UNIQUE,
          password_hash VARCHAR(255) NOT NULL,
          role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student',
          display_name VARCHAR(120) NOT NULL,
          nickname VARCHAR(60) NOT NULL DEFAULT '',
          avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
          avatar_id VARCHAR(64) NOT NULL DEFAULT 'avatar_cat',
          avatar_color VARCHAR(40) NOT NULL DEFAULT 'bg-indigo-100',
          grade VARCHAR(60) NOT NULL DEFAULT 'ป.4/1',
          school VARCHAR(120) NOT NULL DEFAULT 'โรงเรียนในโครงการ Coder Kids',
          student_id VARCHAR(64) NOT NULL DEFAULT '',
          bio VARCHAR(400) NOT NULL DEFAULT '',
          motto VARCHAR(200) NOT NULL DEFAULT '',
          coding_level VARCHAR(32) NOT NULL DEFAULT 'Beginner',
          selected_title VARCHAR(100) NOT NULL DEFAULT 'นักประดิษฐ์รุ่นเยาว์',
          theme_color VARCHAR(32) NOT NULL DEFAULT 'indigo',
          enrolled_classroom_code VARCHAR(20) NOT NULL DEFAULT '',
          points INT NOT NULL DEFAULT 0,
          streak_days INT NOT NULL DEFAULT 1,
          completed_modules_count TINYINT NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.execute(`
        CREATE TABLE IF NOT EXISTS user_progress (
          uid VARCHAR(64) NOT NULL PRIMARY KEY,
          points INT NOT NULL DEFAULT 0,
          module_progress JSON NOT NULL,
          unlocked_reward_ids JSON NOT NULL,
          claimed_activities JSON NOT NULL,
          unlocked_badge_ids JSON NOT NULL,
          enrolled_classroom_code VARCHAR(20) NOT NULL DEFAULT '',
          today_goal JSON NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          CONSTRAINT fk_progress_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.execute(`
        CREATE TABLE IF NOT EXISTS user_local_kv (
          uid VARCHAR(64) NOT NULL,
          storage_key VARCHAR(120) NOT NULL,
          storage_value MEDIUMTEXT NOT NULL,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (uid, storage_key),
          INDEX idx_user_local_kv_updated (uid, updated_at DESC),
          CONSTRAINT fk_user_local_kv_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    })().catch((err) => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  await tablesReadyPromise;
}

export async function pingMysqlSyncDatabase(): Promise<{ configured: boolean; connected: boolean }> {
  const pool = getMysqlPool();
  if (!pool) return { configured: false, connected: false };
  try {
    await pool.query('SELECT 1');
    return { configured: true, connected: true };
  } catch {
    return { configured: true, connected: false };
  }
}

export async function loadUserLocalKvFromMysql(
  uid: string,
  isTeacher: boolean
): Promise<{
  configured: boolean;
  reachable: boolean;
  reason?: string;
  items: Record<string, string>;
  timestamps: Record<string, string>;
}> {
  const pool = getMysqlPool();
  if (!pool) {
    return { configured: false, reachable: false, items: {}, timestamps: {} };
  }
  const cooldown = getMysqlCooldownStatus();
  if (cooldown.inCooldown) {
    return { configured: true, reachable: false, reason: cooldown.reason, items: {}, timestamps: {} };
  }

  const cleanUid = clampStr(uid, 64, '');
  if (!cleanUid) {
    return { configured: true, reachable: true, items: {}, timestamps: {} };
  }

  try {
    await ensureSyncTables(pool);
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT storage_key, storage_value, updated_at FROM user_local_kv WHERE uid = ? ORDER BY updated_at DESC LIMIT 60',
      [cleanUid]
    );

    const items: Record<string, string> = {};
    const timestamps: Record<string, string> = {};
    for (const row of rows) {
      const key = typeof row.storage_key === 'string' ? row.storage_key : '';
      if (key && isAllowedMysqlLocalKey(key, isTeacher)) {
        items[key] = typeof row.storage_value === 'string' ? row.storage_value : String(row.storage_value ?? '');
        timestamps[key] =
          row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? '');
      }
    }

    return { configured: true, reachable: true, items, timestamps };
  } catch (err) {
    const connCode = markMysqlConnectionUnavailable(err);
    if (connCode) {
      return { configured: true, reachable: false, reason: connCode, items: {}, timestamps: {} };
    }
    throw err;
  }
}

export async function saveUserLocalKvToMysql(params: {
  uid: string;
  email: string;
  displayName?: string;
  isTeacher: boolean;
  items: Record<string, unknown>;
}): Promise<{
  configured: boolean;
  reachable: boolean;
  reason?: string;
  savedCount: number;
  deletedCount: number;
  skippedCount: number;
}> {
  const pool = getMysqlPool();
  if (!pool) {
    return { configured: false, reachable: false, savedCount: 0, deletedCount: 0, skippedCount: 0 };
  }
  const cooldown = getMysqlCooldownStatus();
  if (cooldown.inCooldown) {
    return {
      configured: true,
      reachable: false,
      reason: cooldown.reason,
      savedCount: 0,
      deletedCount: 0,
      skippedCount: 0,
    };
  }

  const cleanUid = clampStr(params.uid, 64, '');
  if (!cleanUid) {
    throw new Error('Invalid uid');
  }

  const entries = Object.entries(params.items);
  if (entries.length > MAX_BATCH_ITEMS) {
    throw new Error(`Too many sync items (max ${MAX_BATCH_ITEMS})`);
  }

  let conn;
  try {
    await ensureSyncTables(pool);
    conn = await pool.getConnection();
  } catch (err) {
    const connCode = markMysqlConnectionUnavailable(err);
    if (connCode) {
      return {
        configured: true,
        reachable: false,
        reason: connCode,
        savedCount: 0,
        deletedCount: 0,
        skippedCount: 0,
      };
    }
    throw err;
  }

  let savedCount = 0;
  let deletedCount = 0;
  let skippedCount = 0;

  try {
    await conn.beginTransaction();

    const safeEmail = clampStr(params.email, 160, `${cleanUid}@migrated.coderkids.local`).toLowerCase();
    const safeName = clampStr(params.displayName, 120, safeEmail.split('@')[0] || 'ผู้เรียน');
    const role = params.isTeacher ? 'teacher' : 'student';

    // Ensure parent row exists in `users` so FK constraint on `user_local_kv` always succeeds
    // without overwriting existing password_hash or role.
    await conn.execute(
      `INSERT IGNORE INTO users (uid, email, password_hash, role, display_name)
       VALUES (?, ?, ?, ?, ?)`,
      [cleanUid, safeEmail, MIGRATED_LOCKED_HASH, role, safeName]
    );

    for (const [rawKey, rawVal] of entries) {
      const key = rawKey.trim();
      if (!key || !isAllowedMysqlLocalKey(key, params.isTeacher)) {
        skippedCount += 1;
        continue;
      }

      if (rawVal === null) {
        await conn.execute('DELETE FROM user_local_kv WHERE uid = ? AND storage_key = ?', [cleanUid, key]);
        deletedCount += 1;
        continue;
      }

      const strVal = typeof rawVal === 'string' ? rawVal : JSON.stringify(rawVal);
      if (typeof strVal !== 'string' || Buffer.byteLength(strVal, 'utf8') > MAX_VALUE_BYTES) {
        skippedCount += 1;
        continue;
      }

      await conn.execute(
        `INSERT INTO user_local_kv (uid, storage_key, storage_value)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE storage_value = VALUES(storage_value)`,
        [cleanUid, key, strVal]
      );
      savedCount += 1;
    }

    await conn.commit();
    return { configured: true, reachable: true, savedCount, deletedCount, skippedCount };
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback error
    }
    const connCode = markMysqlConnectionUnavailable(err);
    if (connCode) {
      return {
        configured: true,
        reachable: false,
        reason: connCode,
        savedCount: 0,
        deletedCount: 0,
        skippedCount: 0,
      };
    }
    throw err;
  } finally {
    conn.release();
  }
}

export async function mirrorUserStateToMysql(params: {
  uid: string;
  email: string;
  isTeacher: boolean;
  profile: Record<string, unknown>;
  progress: Record<string, unknown>;
}): Promise<{ configured: boolean; reachable: boolean; synced: boolean; reason?: string }> {
  const pool = getMysqlPool();
  if (!pool) return { configured: false, reachable: false, synced: false };
  const cooldown = getMysqlCooldownStatus();
  if (cooldown.inCooldown) {
    return { configured: true, reachable: false, synced: false, reason: cooldown.reason };
  }

  const cleanUid = clampStr(params.uid, 64, '');
  if (!cleanUid) return { configured: true, reachable: true, synced: false };

  let conn;
  try {
    await ensureSyncTables(pool);
    conn = await pool.getConnection();
  } catch (err) {
    const connCode = markMysqlConnectionUnavailable(err);
    if (connCode) {
      return { configured: true, reachable: false, synced: false, reason: connCode };
    }
    throw err;
  }

  try {
    await conn.beginTransaction();

    const safeEmail = clampStr(params.email, 160, `${cleanUid}@migrated.coderkids.local`).toLowerCase();
    const role = params.isTeacher ? 'teacher' : 'student';
    const p = params.profile || {};
    const prog = params.progress || {};

    const mpRaw = (prog.moduleProgress && typeof prog.moduleProgress === 'object'
      ? prog.moduleProgress
      : {}) as Record<string, unknown>;
    const moduleProgress = {
      safety: Boolean(mpRaw.safety),
      thinking: Boolean(mpRaw.thinking),
      codingLab: Boolean(mpRaw.codingLab),
      showcase: Boolean(mpRaw.showcase),
    };
    const completedCount =
      Number(moduleProgress.safety) +
      Number(moduleProgress.thinking) +
      Number(moduleProgress.codingLab) +
      Number(moduleProgress.showcase);

    const points = clampInt(prog.points, 0, 1_000_000, 0);
    const classroomCode = sanitizeId(prog.enrolledClassroomCode ?? p.enrolledClassroomCode, 20);
    const displayName = clampStr(p.name ?? p.displayName, 120, safeEmail.split('@')[0] || 'ผู้เรียน');
    const nickname = clampStr(p.nickname, 60, '');
    const avatarEmoji = clampStr(p.avatarEmoji, 16, '🦊');
    const avatarId = clampStr(p.avatarId, 64, 'avatar_cat');
    const grade = clampStr(p.grade, 60, 'ป.4/1');
    const school = clampStr(p.school, 120, 'โรงเรียนอนุบาลนราธิวาส');
    const studentId = clampStr(p.studentId, 64, '');
    const bio = clampStr(p.bio, 400, '');
    const motto = clampStr(p.motto, 200, '');
    const codingLevel = ['Beginner', 'Intermediate', 'Advanced'].includes(String(p.codingLevel || ''))
      ? String(p.codingLevel)
      : 'Beginner';
    const selectedTitle = clampStr(p.selectedTitle, 100, 'นักประดิษฐ์รุ่นเยาว์');
    const themeColor = clampStr(p.themeColor, 32, 'indigo');
    const streakDays = clampInt(p.streakDays, 0, 3650, 1);

    await conn.execute(
      `INSERT INTO users (
         uid, email, password_hash, role, display_name, nickname, avatar_emoji, avatar_id,
         grade, school, student_id, bio, motto, coding_level, selected_title, theme_color,
         enrolled_classroom_code, points, streak_days, completed_modules_count
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         display_name = VALUES(display_name),
         nickname = VALUES(nickname),
         avatar_emoji = VALUES(avatar_emoji),
         avatar_id = VALUES(avatar_id),
         grade = VALUES(grade),
         school = VALUES(school),
         student_id = VALUES(student_id),
         bio = VALUES(bio),
         motto = VALUES(motto),
         coding_level = VALUES(coding_level),
         selected_title = VALUES(selected_title),
         theme_color = VALUES(theme_color),
         enrolled_classroom_code = VALUES(enrolled_classroom_code),
         points = VALUES(points),
         streak_days = VALUES(streak_days),
         completed_modules_count = VALUES(completed_modules_count)`,
      [
        cleanUid,
        safeEmail,
        MIGRATED_LOCKED_HASH,
        role,
        displayName,
        nickname,
        avatarEmoji,
        avatarId,
        grade,
        school,
        studentId,
        bio,
        motto,
        codingLevel,
        selectedTitle,
        themeColor,
        classroomCode,
        points,
        streakDays,
        completedCount,
      ]
    );

    const rewards = Array.isArray(prog.unlockedRewardIds) ? prog.unlockedRewardIds.slice(0, 200) : [];
    const claimed = Array.isArray(prog.claimedActivities) ? prog.claimedActivities.slice(0, 500) : [];
    const badges = Array.isArray(prog.unlockedBadgeIds) ? prog.unlockedBadgeIds.slice(0, 100) : [];
    const todayGoalJson = prog.todayGoal ? JSON.stringify(prog.todayGoal) : null;

    await conn.execute(
      `INSERT INTO user_progress (
         uid, points, module_progress, unlocked_reward_ids, claimed_activities,
         unlocked_badge_ids, enrolled_classroom_code, today_goal
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         points = VALUES(points),
         module_progress = VALUES(module_progress),
         unlocked_reward_ids = VALUES(unlocked_reward_ids),
         claimed_activities = VALUES(claimed_activities),
         unlocked_badge_ids = VALUES(unlocked_badge_ids),
         enrolled_classroom_code = VALUES(enrolled_classroom_code),
         today_goal = VALUES(today_goal)`,
      [
        cleanUid,
        points,
        JSON.stringify(moduleProgress),
        JSON.stringify(rewards),
        JSON.stringify(claimed),
        JSON.stringify(badges),
        classroomCode,
        todayGoalJson,
      ]
    );

    await conn.commit();
    return { configured: true, reachable: true, synced: true };
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback error
    }
    const connCode = markMysqlConnectionUnavailable(err);
    if (connCode) {
      return { configured: true, reachable: false, synced: false, reason: connCode };
    }
    throw err;
  } finally {
    conn.release();
  }
}

export async function closeMysqlSyncPool(): Promise<void> {
  if (sharedPool) {
    const poolToClose = sharedPool;
    sharedPool = null;
    tablesReadyPromise = null;
    try {
      await poolToClose.end();
    } catch {
      // ignore close errors during shutdown
    }
  }
}
