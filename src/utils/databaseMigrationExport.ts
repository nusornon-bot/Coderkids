/**
 * Coder Kids Admin Database Migration Exporter (JSON & MySQL .sql)
 * Converts Firestore client-SDK snapshots into schema-exact MySQL 8.0 / MariaDB 10.6
 * idempotent INSERT statements matching php-mysql-export/schema.sql (no Service Account Key needed).
 */

export const MIGRATED_LOCKED_PASSWORD_HASH = '!MIGRATED_PASSWORD_RESET_REQUIRED!';

export type MigrationTableName =
  | 'users'
  | 'user_progress'
  | 'public_leaderboard'
  | 'saved_flowcharts'
  | 'studio_projects'
  | 'exam_history'
  | 'user_battle_stats'
  | 'porpor5_records'
  | 'showcase_projects'
  | 'showcase_reviews'
  | 'homework_submissions'
  | 'virtual_classrooms'
  | 'virtual_classroom_members'
  | 'virtual_classroom_assignments'
  | 'virtual_classroom_submissions'
  | 'virtual_classroom_schedules'
  | 'virtual_classroom_materials'
  | 'virtual_classroom_posts'
  | 'virtual_classroom_attendance'
  | 'virtual_classroom_poll_votes'
  | 'live_quiz_rooms'
  | 'live_quiz_participants'
  | 'battle_questions'
  | 'team_battle_rooms'
  | 'team_battle_participants'
  | 'team_battle_buzzes'
  | 'project2570_records'
  | 'project2570_surveys'
  | 'project2570_behavior_evals'
  | 'project2570_resource_logs'
  | 'classroom_policies'
  | 'user_local_kv';

export interface TableColumnSpec {
  table: MigrationTableName;
  labelTh: string;
  primaryKeys: readonly string[];
  columns: readonly string[];
}

/**
 * Exact table & column definitions synchronized with php-mysql-export/schema.sql.
 * Ordered so parent tables (users) appear before FK-dependent tables (user_progress).
 */
export const MIGRATION_TABLE_SPECS: readonly TableColumnSpec[] = [
  {
    table: 'users',
    labelTh: 'บัญชีผู้ใช้และสิทธิ์ (users)',
    primaryKeys: ['uid'],
    columns: [
      'uid',
      'email',
      'password_hash',
      'role',
      'display_name',
      'nickname',
      'avatar_emoji',
      'avatar_id',
      'avatar_color',
      'grade',
      'school',
      'student_id',
      'bio',
      'motto',
      'coding_level',
      'selected_title',
      'theme_color',
      'enrolled_classroom_code',
      'points',
      'streak_days',
      'completed_modules_count',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'user_progress',
    labelTh: 'ความก้าวหน้าการเรียน (user_progress)',
    primaryKeys: ['uid'],
    columns: [
      'uid',
      'points',
      'module_progress',
      'unlocked_reward_ids',
      'claimed_activities',
      'unlocked_badge_ids',
      'enrolled_classroom_code',
      'today_goal',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'public_leaderboard',
    labelTh: 'กระดานผู้นำ (public_leaderboard)',
    primaryKeys: ['uid'],
    columns: [
      'uid',
      'display_name',
      'nickname',
      'avatar_emoji',
      'avatar_color',
      'grade',
      'school',
      'classroom_code',
      'badge_title',
      'points',
      'completed_modules_count',
      'streak_days',
      'skill_scores',
      'status',
      'updated_at',
    ],
  },
  {
    table: 'saved_flowcharts',
    labelTh: 'ผังงานที่บันทึก (saved_flowcharts)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'title',
      'mission_id',
      'template_id',
      'display_mode',
      'snap_to_grid',
      'nodes_json',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'studio_projects',
    labelTh: 'โปรเจกต์สตูดิโอโค้ด (studio_projects)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'studio_type',
      'title',
      'preset_id',
      'code_content',
      'blocks_json',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'exam_history',
    labelTh: 'ประวัติการสอบ O-NET / Arena (exam_history)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'uid',
      'exam_mode',
      'title',
      'score',
      'max_score',
      'percent',
      'correct_count',
      'total_questions',
      'duration_seconds',
      'tab_switch_count',
      'weakest_indicator',
      'indicator_summary',
      'notes',
      'created_at',
    ],
  },
  {
    table: 'user_battle_stats',
    labelTh: 'คะแนนสนามประลอง (user_battle_stats)',
    primaryKeys: ['uid'],
    columns: [
      'uid',
      'total_battle_points',
      'coding_battle_points',
      'onet_battle_points',
      'team_battle_points',
      'quick_battle_points',
      'unlocked_reward_ids',
      'claimed_activities',
      'recent_logs',
      'updated_at',
    ],
  },
  {
    table: 'porpor5_records',
    labelTh: 'แบบบันทึก ปพ.5 (porpor5_records)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'student_id',
      'name',
      'grade_room',
      'pdpa_score',
      'logic_score',
      'coding_score',
      'showcase_score',
      'total_score',
      'grade_level',
      'status',
      'indicator1',
      'indicator2',
      'indicator3',
      'indicator4',
      'attendance_percent',
      'notes',
      'teacher_uid',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'showcase_projects',
    labelTh: 'คลังผลงานสร้างสรรค์ (showcase_projects)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'author_name',
      'author_avatar',
      'grade',
      'category',
      'tool',
      'title',
      'description',
      'code_highlights',
      'reflection_note',
      'tags_json',
      'stage',
      'project_url',
      'thumbnail_url',
      'images_json',
      'likes_count',
      'rubric_evaluation',
      'status',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'showcase_reviews',
    labelTh: 'รีวิวผลงาน 2 Stars & Wish (showcase_reviews)',
    primaryKeys: ['id'],
    columns: ['id', 'project_id', 'reviewer_id', 'reviewer_name', 'star1', 'star2', 'wish', 'created_at'],
  },
  {
    table: 'homework_submissions',
    labelTh: 'งานส่งการบ้าน (homework_submissions)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'student_name',
      'student_class',
      'topic',
      'title',
      'project_url',
      'reflection',
      'status',
      'grade_score',
      'teacher_feedback',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'virtual_classrooms',
    labelTh: 'ห้องเรียนเสมือนจริง (virtual_classrooms)',
    primaryKeys: ['room_code'],
    columns: [
      'room_code',
      'name',
      'teacher_name',
      'host_uid',
      'grade',
      'school',
      'description',
      'students_count',
      'status',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'virtual_classroom_members',
    labelTh: 'สมาชิกห้องเรียน (virtual_classroom_members)',
    primaryKeys: ['room_code', 'member_id'],
    columns: ['room_code', 'member_id', 'display_name', 'avatar_emoji', 'grade', 'role', 'joined_at'],
  },
  {
    table: 'virtual_classroom_assignments',
    labelTh: 'ภารกิจ/การบ้านห้องเรียน (virtual_classroom_assignments)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'room_code',
      'title',
      'module_key',
      'due_date',
      'teacher_note',
      'reward_points',
      'max_score',
      'created_by_uid',
      'created_at',
    ],
  },
  {
    table: 'virtual_classroom_submissions',
    labelTh: 'การส่งงานในห้องเรียน (virtual_classroom_submissions)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'room_code',
      'assignment_id',
      'student_member_id',
      'student_name',
      'submission_text',
      'submission_url',
      'submission_file_name',
      'status',
      'score',
      'teacher_feedback',
      'submitted_at',
      'updated_at',
    ],
  },
  {
    table: 'virtual_classroom_schedules',
    labelTh: 'ตารางเรียน (virtual_classroom_schedules)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'room_code',
      'day_of_week',
      'day_label',
      'start_time',
      'end_time',
      'period',
      'subject_code',
      'subject_name',
      'topic',
      'unit_title',
      'room_location',
      'teacher_name',
      'online_meet_url',
      'color_theme',
      'created_by_uid',
      'created_at',
    ],
  },
  {
    table: 'virtual_classroom_materials',
    labelTh: 'สื่อการสอนดิจิทัล (virtual_classroom_materials)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'room_code',
      'title',
      'description',
      'file_type',
      'file_type_label',
      'file_name',
      'file_size',
      'external_url',
      'uploaded_by',
      'unit_topic',
      'tags_json',
      'preview_snippet',
      'downloads_count',
      'created_by_uid',
      'created_at',
    ],
  },
  {
    table: 'virtual_classroom_posts',
    labelTh: 'ประกาศห้องเรียน (virtual_classroom_posts)',
    primaryKeys: ['id'],
    columns: ['id', 'room_code', 'author_id', 'author_name', 'author_role', 'content', 'badge', 'likes', 'created_at'],
  },
  {
    table: 'virtual_classroom_attendance',
    labelTh: 'การเช็กชื่อเข้าเรียน (virtual_classroom_attendance)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'room_code',
      'student_id',
      'student_name',
      'grade',
      'status',
      'method',
      'bonus_points',
      'recorded_by_uid',
      'session_date',
      'created_at',
    ],
  },
  {
    table: 'virtual_classroom_poll_votes',
    labelTh: 'ผลโหวตโพลห้องเรียน (virtual_classroom_poll_votes)',
    primaryKeys: ['id'],
    columns: ['id', 'room_code', 'poll_id', 'option_id', 'voter_uid', 'voter_name', 'created_at', 'updated_at'],
  },
  {
    table: 'live_quiz_rooms',
    labelTh: 'ห้องแข่งขัน Live Quiz (live_quiz_rooms)',
    primaryKeys: ['room_code'],
    columns: [
      'room_code',
      'host_uid',
      'host_name',
      'title',
      'stage',
      'current_question_index',
      'status',
      'platform_set',
      'difficulty',
      'question_count',
      'question_ids_json',
      'total_participants',
      'final_top_winners_json',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'live_quiz_participants',
    labelTh: 'ผู้เข้าแข่งขัน Live Quiz (live_quiz_participants)',
    primaryKeys: ['room_code', 'user_id'],
    columns: [
      'room_code',
      'user_id',
      'display_name',
      'avatar',
      'score',
      'streak',
      'last_answer_index',
      'has_answered_first_question',
      'updated_at',
    ],
  },
  {
    table: 'battle_questions',
    labelTh: 'คลังคำถามประลองโค้ด (battle_questions)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'platform',
      'difficulty',
      'title',
      'code_snippet',
      'options_json',
      'correct_index',
      'explanation',
      'status',
      'created_by_uid',
      'created_by_name',
      'created_at',
    ],
  },
  {
    table: 'team_battle_rooms',
    labelTh: 'ห้องแข่งขันทีม (team_battle_rooms)',
    primaryKeys: ['room_code'],
    columns: [
      'room_code',
      'host_uid',
      'host_name',
      'title',
      'stage',
      'current_question_index',
      'current_phase',
      'team_scores_json',
      'active_buzz_team_id',
      'active_buzz_student_name',
      'status',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'team_battle_participants',
    labelTh: 'ผู้เล่นทีมแบตเทิล (team_battle_participants)',
    primaryKeys: ['room_code', 'user_id'],
    columns: [
      'room_code',
      'user_id',
      'display_name',
      'team_id',
      'buzz_count',
      'has_answered_first_question',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'team_battle_buzzes',
    labelTh: 'คิวกดปุ่มตอบทีมแบตเทิล (team_battle_buzzes)',
    primaryKeys: ['id'],
    columns: ['id', 'room_code', 'participant_id', 'display_name', 'team_id', 'question_index', 'buzz_order_ms', 'created_at'],
  },
  {
    table: 'project2570_records',
    labelTh: 'บันทึกโครงการ 2570 (project2570_records)',
    primaryKeys: ['id'],
    columns: ['id', 'record_type', 'activity_no', 'title', 'payload_json', 'status', 'teacher_uid', 'created_at', 'updated_at'],
  },
  {
    table: 'project2570_surveys',
    labelTh: 'แบบสอบถามโครงการ 2570 (project2570_surveys)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'respondent_name',
      'grade_room',
      'q1_content',
      'q2_coding_fun',
      'q3_safety_aware',
      'q4_tools_media',
      'q5_overall',
      'q6_search_present',
      'q7_digital_resources',
      'q8_self_learning',
      'favorite_activity',
      'suggestion',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'project2570_behavior_evals',
    labelTh: 'ประเมินพฤติกรรม 2570 (project2570_behavior_evals)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'owner_id',
      'evaluator_role',
      'student_name',
      'grade_room',
      'activity_no',
      'date_text',
      'safe_usage',
      'ethics_copyright',
      'media_literacy',
      'digital_empathy',
      'discussion_participation',
      'discussion_reasoning',
      'notes',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'project2570_resource_logs',
    labelTh: 'สถิติใช้แหล่งเรียนรู้ 2570 (project2570_resource_logs)',
    primaryKeys: ['owner_id'],
    columns: [
      'owner_id',
      'student_name',
      'grade_room',
      'total_visits',
      'unique_resources_count',
      'visited_resources_json',
      'last_resource_title',
      'last_access_date_text',
      'self_skill_access',
      'self_skill_search',
      'self_skill_apply',
      'self_skill_self_learn',
      'updated_at',
    ],
  },
  {
    table: 'classroom_policies',
    labelTh: 'นโยบายและจังหวะการเรียน (classroom_policies)',
    primaryKeys: ['id'],
    columns: [
      'id',
      'academic_year',
      'guided_student_mode_default',
      'locked_modules_json',
      'hidden_labs_json',
      'teacher_notice',
      'pacing_label',
      'status',
      'updated_by_uid',
      'created_at',
      'updated_at',
    ],
  },
  {
    table: 'user_local_kv',
    labelTh: 'ข้อมูลเบราว์เซอร์ที่ซิงก์อัตโนมัติ (user_local_kv)',
    primaryKeys: ['uid', 'storage_key'],
    columns: ['uid', 'storage_key', 'storage_value', 'updated_at'],
  },
] as const;

export type MigrationDataset = Record<MigrationTableName, Record<string, unknown>[]>;

export interface MigrationExportMetadata {
  source: 'firestore-client-admin' | 'php-api-admin';
  exportedAt: string;
  exportedByEmail: string;
  exportedByUid: string;
  firebaseProjectId?: string;
  firestoreDatabaseId?: string;
  warnings: string[];
}

export interface MigrationExportSnapshot {
  schemaVersion: 'coderkids-mysql-v1';
  metadata: MigrationExportMetadata;
  tableCounts: Record<MigrationTableName, number>;
  totalRows: number;
  tables: MigrationDataset;
}

export function createEmptyMigrationDataset(): MigrationDataset {
  const ds = {} as MigrationDataset;
  for (const spec of MIGRATION_TABLE_SPECS) {
    ds[spec.table] = [];
  }
  return ds;
}

/**
 * Safely converts Firestore Timestamp / Date / ISO string / epoch ms into
 * MySQL TIMESTAMP format ('YYYY-MM-DD HH:MM:SS' in UTC).
 */
export function toMySqlTimestamp(value: unknown, fallbackNowIso?: string): string {
  let d: Date | null = null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    d = value;
  } else if (
    value &&
    typeof value === 'object' &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      const converted = (value as { toDate: () => Date }).toDate();
      if (converted instanceof Date && !Number.isNaN(converted.getTime())) {
        d = converted;
      }
    } catch {
      d = null;
    }
  } else if (
    value &&
    typeof value === 'object' &&
    typeof (value as { seconds?: unknown }).seconds === 'number'
  ) {
    const secs = (value as { seconds: number }).seconds;
    const candidate = new Date(secs * 1000);
    if (!Number.isNaN(candidate.getTime())) d = candidate;
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    const candidate = new Date(value > 1e12 ? value : value * 1000);
    if (!Number.isNaN(candidate.getTime())) d = candidate;
  } else if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const candidate = new Date(trimmed);
    if (!Number.isNaN(candidate.getTime())) d = candidate;
  }

  if (!d) {
    d = fallbackNowIso ? new Date(fallbackNowIso) : new Date();
    if (Number.isNaN(d.getTime())) d = new Date();
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  );
}

/**
 * Escapes arbitrary strings for MySQL / MariaDB single-quoted string literals.
 * Prevents broken syntax and SQL injection when importing exported dumps.
 */
export function escapeMySqlString(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    switch (ch) {
      case '\0':
        out += '\\0';
        break;
      case '\b':
        out += '\\b';
        break;
      case '\t':
        out += '\\t';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\r':
        out += '\\r';
        break;
      case '\x1a':
        out += '\\Z';
        break;
      case '\\':
        out += '\\\\';
        break;
      case "'":
        out += "\\'";
        break;
      case '"':
        out += '\\"';
        break;
      default:
        out += ch;
        break;
    }
  }
  return out;
}

export function toMySqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '0';
    return String(value);
  }
  if (typeof value === 'string') {
    return `'${escapeMySqlString(value)}'`;
  }
  return `'${escapeMySqlString(JSON.stringify(value))}'`;
}

export function clampText(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value : value == null ? fallback : String(value);
  const cleaned = str.replace(/\0/g, '').trim();
  if (!cleaned) return fallback.slice(0, maxLen);
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function buildMigrationSnapshot(
  tables: MigrationDataset,
  metadata: MigrationExportMetadata
): MigrationExportSnapshot {
  const tableCounts = {} as Record<MigrationTableName, number>;
  let totalRows = 0;
  for (const spec of MIGRATION_TABLE_SPECS) {
    const count = Array.isArray(tables[spec.table]) ? tables[spec.table].length : 0;
    tableCounts[spec.table] = count;
    totalRows += count;
  }
  return {
    schemaVersion: 'coderkids-mysql-v1',
    metadata,
    tableCounts,
    totalRows,
    tables,
  };
}

export function buildMigrationJsonExport(snapshot: MigrationExportSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

export interface SqlExportOptions {
  includeTruncate?: boolean;
}

/**
 * Generates an idempotent MySQL 8.0+ / MariaDB 10.6+ SQL dump matching php-mysql-export/schema.sql.
 * Uses `INSERT INTO ... ON DUPLICATE KEY UPDATE ...` so re-importing is safe.
 */
export function buildMigrationSqlExport(
  snapshot: MigrationExportSnapshot,
  options: SqlExportOptions = {}
): string {
  const lines: string[] = [
    '-- ============================================================================',
    '-- Coder Kids Database Migration Dump (MySQL 8.0+ / MariaDB 10.6+)',
    `-- Generated At : ${snapshot.metadata.exportedAt}`,
    `-- Source       : ${snapshot.metadata.source}`,
    ...(snapshot.metadata.firebaseProjectId
      ? [`-- Firebase Proj: ${snapshot.metadata.firebaseProjectId}`]
      : []),
    ...(snapshot.metadata.firestoreDatabaseId
      ? [`-- Firestore DB : ${snapshot.metadata.firestoreDatabaseId}`]
      : []),
    `-- Total Rows   : ${snapshot.totalRows}`,
    '-- Note: Import php-mysql-export/schema.sql FIRST, then import this file.',
    '-- Note: Migrated users carry a locked password placeholder and must reset/register',
    '--       their PHP password on first setup; no Firebase secrets were exported.',
    '-- ============================================================================',
    '',
    'SET NAMES utf8mb4;',
    'SET time_zone = "+00:00";',
    'SET FOREIGN_KEY_CHECKS = 0;',
    'START TRANSACTION;',
    '',
  ];

  if (options.includeTruncate) {
    lines.push('-- Optional clean-slate truncate (reverse FK order)');
    for (let i = MIGRATION_TABLE_SPECS.length - 1; i >= 0; i--) {
      const spec = MIGRATION_TABLE_SPECS[i];
      if ((snapshot.tables[spec.table] || []).length > 0) {
        lines.push(`TRUNCATE TABLE \`${spec.table}\`;`);
      }
    }
    lines.push('');
  }

  for (const spec of MIGRATION_TABLE_SPECS) {
    const rows = snapshot.tables[spec.table] || [];
    if (rows.length === 0) continue;

    lines.push(`-- Table: ${spec.table} (${rows.length} rows)`);
    const colList = spec.columns.map((c) => `\`${c}\``).join(', ');
    const pkSet = new Set(spec.primaryKeys);
    const updateCols = spec.columns.filter((c) => !pkSet.has(c));
    const updateClause =
      updateCols.length > 0
        ? ` ON DUPLICATE KEY UPDATE ${updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ')}`
        : '';

    for (const row of rows) {
      const values = spec.columns.map((col) => toMySqlLiteral(row[col])).join(', ');
      lines.push(`INSERT INTO \`${spec.table}\` (${colList}) VALUES (${values})${updateClause};`);
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  lines.push('');
  return lines.join('\n');
}
