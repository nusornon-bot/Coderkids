import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, firebaseAuth } from './firestoreService.ts';
import {
  getCurrentPhpUser,
  isPhpBackendMode,
  isPhpTeacher,
  phpGetClassroomPolicy,
  phpListAllStudentsTelemetry,
  phpListBattleQuestions,
  phpListClassroomAttendance,
  phpListExamHistory,
  phpListHomework,
  phpListPorPor5Records,
  phpListProject2570BehaviorEvals,
  phpListProject2570Records,
  phpListProject2570ResourceLogs,
  phpListProject2570Surveys,
  phpListPublicLeaderboard,
  phpListStudioProjects,
  phpListUserFlowcharts,
  phpListVirtualClassroomAssignments,
  phpListVirtualClassrooms,
  phpLoadBattlePoints,
  phpLoadLocalSyncItems,
  phpLoadUserState,
} from './phpBackendClient.ts';
import { collectLocalStorageSyncSnapshot } from './mysqlLocalAutoSync.ts';
import {
  MIGRATED_LOCKED_PASSWORD_HASH,
  buildMigrationSnapshot,
  clampInt,
  clampText,
  createEmptyMigrationDataset,
  toMySqlTimestamp,
  type MigrationExportSnapshot,
} from '../utils/databaseMigrationExport.ts';

export interface DatabaseExportProgress {
  completedSteps: number;
  totalSteps: number;
  currentLabel: string;
}

interface RawDoc {
  id: string;
  data: Record<string, unknown>;
}

const VALID_CODING_LEVELS = new Set(['Beginner', 'Intermediate', 'Advanced']);
const VALID_STAGES = new Set(['idea', 'draft', 'review', 'final']);
const VALID_TEAMS = new Set(['red', 'blue', 'green', 'yellow']);

async function safeListFirestore(
  pathSegments: [string, ...string[]],
  constraints: QueryConstraint[],
  warnings: string[],
  label: string
): Promise<RawDoc[]> {
  try {
    const colRef = collection(db, ...pathSegments);
    const snap = await getDocs(query(colRef, ...constraints));
    return snap.docs.map((d) => ({
      id: d.id,
      data: (d.data() || {}) as Record<string, unknown>,
    }));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    warnings.push(`ข้ามการดึง ${label}: ${msg}`);
    return [];
  }
}

async function safeGetFirestoreDoc(
  pathSegments: [string, ...string[]]
): Promise<Record<string, unknown> | null> {
  try {
    const snap = await getDoc(doc(db, ...pathSegments));
    if (!snap.exists()) return null;
    return (snap.data() || {}) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isSafeDocId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function normalizeEmailForUser(rawEmail: unknown, uid: string, usedEmails: Set<string>): string {
  const cleaned = clampText(rawEmail, 160, '').toLowerCase();
  const base =
    cleaned && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)
      ? cleaned
      : `${clampText(uid, 64, 'user').toLowerCase()}@migrated.coderkids.local`;
  if (!usedEmails.has(base)) {
    usedEmails.add(base);
    return base;
  }
  const fallback = `${clampText(uid, 48, 'user').toLowerCase()}.${usedEmails.size}@migrated.coderkids.local`;
  usedEmails.add(fallback);
  return fallback;
}

async function collectFromPhpBackend(
  onProgress?: (p: DatabaseExportProgress) => void
): Promise<MigrationExportSnapshot> {
  const user = getCurrentPhpUser();
  if (!user || !isPhpTeacher()) {
    throw new Error('กรุณาเข้าสู่ระบบด้วยบัญชีคุณครู/แอดมินก่อนส่งออกข้อมูลทั้งระบบ');
  }

  const dataset = createEmptyMigrationDataset();
  const warnings: string[] = [];
  const nowIso = new Date().toISOString();
  const totalSteps = 10;
  let step = 0;
  const tick = (label: string) => {
    step += 1;
    onProgress?.({ completedSteps: step, totalSteps, currentLabel: label });
  };

  tick('กำลังดึงข้อมูลผู้ใช้และกระดานผู้นำ...');
  const [students, leaderboard, ownState] = await Promise.all([
    phpListAllStudentsTelemetry(),
    phpListPublicLeaderboard(),
    phpLoadUserState(),
  ]);
  const usedEmails = new Set<string>();
  const seenUids = new Set<string>();

  const pushUser = (u: {
    uid: string;
    email?: string;
    role: 'student' | 'teacher' | 'admin';
    displayName: string;
    nickname?: string;
    avatarEmoji?: string;
    grade?: string;
    school?: string;
    studentId?: string;
    points?: number;
    streakDays?: number;
    completedModulesCount?: number;
    enrolledClassroomCode?: string;
  }) => {
    const uid = clampText(u.uid, 64, '');
    if (!uid || seenUids.has(uid)) return;
    seenUids.add(uid);
    dataset.users.push({
      uid,
      email: normalizeEmailForUser(u.email, uid, usedEmails),
      password_hash: MIGRATED_LOCKED_PASSWORD_HASH,
      role: u.role,
      display_name: clampText(u.displayName, 120, 'ผู้เรียน Coder Kids'),
      nickname: clampText(u.nickname, 60, ''),
      avatar_emoji: clampText(u.avatarEmoji, 16, '🦊'),
      avatar_id: 'avatar_cat',
      avatar_color: 'bg-indigo-100',
      grade: clampText(u.grade, 60, 'ป.4/1'),
      school: clampText(u.school, 120, ''),
      student_id: clampText(u.studentId, 64, ''),
      bio: '',
      motto: '',
      coding_level: 'Beginner',
      selected_title: 'นักประดิษฐ์รุ่นเยาว์',
      theme_color: 'indigo',
      enrolled_classroom_code: clampText(u.enrolledClassroomCode, 20, ''),
      points: clampInt(u.points, 0, 1000000, 0),
      streak_days: clampInt(u.streakDays, 0, 3650, 1),
      completed_modules_count: clampInt(u.completedModulesCount, 0, 4, 0),
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  };

  pushUser({
    uid: user.uid,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    nickname: user.nickname,
    avatarEmoji: user.avatarEmoji,
    grade: user.grade,
    school: user.school,
    studentId: user.studentId,
    points: user.points,
    streakDays: user.streakDays,
    completedModulesCount: user.completedModulesCount,
    enrolledClassroomCode: user.enrolledClassroomCode,
  });

  for (const s of students) {
    pushUser({
      uid: s.uid,
      role: 'student',
      displayName: s.name || s.displayName || 'ผู้เรียน',
      nickname: s.nickname,
      avatarEmoji: s.avatar || s.avatarEmoji,
      grade: s.grade,
      school: s.school,
      studentId: s.studentId,
      points: s.points,
      streakDays: s.streakDays,
      completedModulesCount: s.completedModulesCount,
      enrolledClassroomCode: s.enrolledClassroomCode,
    });
    dataset.user_progress.push({
      uid: clampText(s.uid, 64, ''),
      points: clampInt(s.points, 0, 1000000, 0),
      module_progress: JSON.stringify(
        s.moduleProgress || { safety: false, thinking: false, codingLab: false, showcase: false }
      ),
      unlocked_reward_ids: JSON.stringify([]),
      claimed_activities: JSON.stringify(Array.isArray(s.claimedActivities) ? s.claimedActivities : []),
      unlocked_badge_ids: JSON.stringify(Array.isArray(s.unlockedBadgeIds) ? s.unlockedBadgeIds : []),
      enrolled_classroom_code: clampText(s.enrolledClassroomCode, 20, ''),
      today_goal: null,
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(s.updatedAt, nowIso),
    });
  }

  if (ownState?.progress && !dataset.user_progress.some((p) => p.uid === user.uid)) {
    dataset.user_progress.push({
      uid: clampText(user.uid, 64, ''),
      points: clampInt(ownState.progress.points, 0, 1000000, 0),
      module_progress: JSON.stringify(ownState.progress.moduleProgress),
      unlocked_reward_ids: JSON.stringify(ownState.progress.unlockedRewardIds || []),
      claimed_activities: JSON.stringify(ownState.progress.claimedActivities || []),
      unlocked_badge_ids: JSON.stringify(ownState.progress.unlockedBadgeIds || []),
      enrolled_classroom_code: clampText(ownState.progress.enrolledClassroomCode, 20, ''),
      today_goal: ownState.progress.todayGoal ? JSON.stringify(ownState.progress.todayGoal) : null,
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }

  for (const lb of leaderboard) {
    dataset.public_leaderboard.push({
      uid: clampText(lb.id, 64, ''),
      display_name: clampText(lb.studentName, 120, 'ผู้เรียน'),
      nickname: clampText(lb.nickname, 60, ''),
      avatar_emoji: clampText(lb.avatarEmoji, 16, '🦊'),
      avatar_color: clampText(lb.avatarColor, 40, 'bg-indigo-100'),
      grade: clampText(lb.grade, 60, 'ป.4/1'),
      school: clampText(lb.school, 120, ''),
      classroom_code: clampText(lb.classroomCode, 20, ''),
      badge_title: clampText(lb.badgeTitle, 100, ''),
      points: clampInt(lb.points, 0, 1000000, 0),
      completed_modules_count: clampInt(lb.completedModules, 0, 4, 0),
      streak_days: clampInt(lb.streakDays, 0, 3650, 1),
      skill_scores: lb.skillScores ? JSON.stringify(lb.skillScores) : null,
      status: 'active',
      updated_at: toMySqlTimestamp(nowIso),
    });
  }

  tick('กำลังดึงผังงานและสตูดิโอโค้ด...');
  const [flowcharts, studioProjects, battleStats, examHistory] = await Promise.all([
    phpListUserFlowcharts(),
    phpListStudioProjects(),
    phpLoadBattlePoints(),
    phpListExamHistory(),
  ]);
  for (const f of flowcharts) {
    dataset.saved_flowcharts.push({
      id: clampText(f.id, 64, ''),
      owner_id: clampText(user.uid, 64, ''),
      title: clampText(f.title, 140, 'ผังงาน'),
      mission_id: clampText(f.missionId, 64, ''),
      template_id: clampText(f.templateId, 64, ''),
      display_mode: f.displayMode === 'text' ? 'text' : 'visual',
      snap_to_grid: f.snapToGrid ? 1 : 0,
      nodes_json: JSON.stringify(f.nodes || []),
      created_at: toMySqlTimestamp(f.updatedAt, nowIso),
      updated_at: toMySqlTimestamp(f.updatedAt, nowIso),
    });
  }
  for (const sp of studioProjects) {
    dataset.studio_projects.push({
      id: clampText(sp.id, 64, ''),
      owner_id: clampText(sp.ownerId || user.uid, 64, ''),
      studio_type: ['scratch', 'microbit', 'python'].includes(sp.studioType) ? sp.studioType : 'scratch',
      title: clampText(sp.title, 140, 'โปรเจกต์'),
      preset_id: clampText(sp.presetId, 64, ''),
      code_content: String(sp.codeContent || ''),
      blocks_json: sp.blocksJson ?? null,
      created_at: toMySqlTimestamp(sp.createdAt, nowIso),
      updated_at: toMySqlTimestamp(sp.updatedAt, nowIso),
    });
  }
  if (battleStats) {
    dataset.user_battle_stats.push({
      uid: clampText(battleStats.uid || user.uid, 64, ''),
      total_battle_points: clampInt(battleStats.totalBattlePoints, 0, 1000000, 0),
      coding_battle_points: clampInt(battleStats.codingBattlePoints, 0, 1000000, 0),
      onet_battle_points: clampInt(battleStats.onetBattlePoints, 0, 1000000, 0),
      team_battle_points: clampInt(battleStats.teamBattlePoints, 0, 1000000, 0),
      quick_battle_points: clampInt(battleStats.quickBattlePoints, 0, 1000000, 0),
      unlocked_reward_ids: JSON.stringify(battleStats.unlockedRewardIds || []),
      claimed_activities: JSON.stringify(battleStats.claimedActivities || []),
      recent_logs: JSON.stringify(battleStats.recentLogs || []),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }
  for (const ex of examHistory) {
    dataset.exam_history.push({
      id: clampText(ex.id, 64, ''),
      uid: clampText(ex.uid || user.uid, 64, ''),
      exam_mode: ex.examMode === 'mock_onet' ? 'mock_onet' : 'exam_arena',
      title: clampText(ex.title, 140, 'แบบทดสอบ'),
      score: clampInt(ex.score, 0, 200, 0),
      max_score: clampInt(ex.maxScore, 1, 200, 10),
      percent: clampInt(ex.percent, 0, 100, 0),
      correct_count: clampInt(ex.correctCount, 0, 200, 0),
      total_questions: clampInt(ex.totalQuestions, 0, 200, 0),
      duration_seconds: clampInt(ex.durationSeconds, 0, 86400, 0),
      tab_switch_count: clampInt(ex.tabSwitchCount, 0, 500, 0),
      weakest_indicator: clampText(ex.weakestIndicator, 120, ''),
      indicator_summary: JSON.stringify(ex.indicatorSummary || []),
      notes: clampText(ex.notes, 300, ''),
      created_at: toMySqlTimestamp(ex.createdAt, nowIso),
    });
  }

  tick('กำลังดึง ปพ.5 และการบ้าน...');
  const [porpor5, homework] = await Promise.all([phpListPorPor5Records(), phpListHomework()]);
  for (const r of porpor5) {
    dataset.porpor5_records.push({
      id: clampText(r.id || r.studentId, 64, ''),
      student_id: clampText(r.studentId, 64, ''),
      name: clampText(r.name, 120, ''),
      grade_room: clampText(r.gradeRoom, 40, 'ป.4/1'),
      pdpa_score: clampInt(r.pdpaScore, 0, 100, 0),
      logic_score: clampInt(r.logicScore, 0, 100, 0),
      coding_score: clampInt(r.codingScore, 0, 100, 0),
      showcase_score: clampInt(r.showcaseScore, 0, 100, 0),
      total_score: clampInt(r.totalScore, 0, 100, 0),
      grade_level: clampText(r.gradeLevel, 40, ''),
      status: clampText(r.status, 32, 'ผ่านเกณฑ์'),
      indicator1: clampInt(r.indicator1, 0, 4, 0),
      indicator2: clampInt(r.indicator2, 0, 4, 0),
      indicator3: clampInt(r.indicator3, 0, 4, 0),
      indicator4: clampInt(r.indicator4, 0, 4, 0),
      attendance_percent: clampInt(r.attendancePercent, 0, 100, 100),
      notes: clampText(r.notes, 300, ''),
      teacher_uid: clampText(user.uid, 64, ''),
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }
  for (const hw of homework) {
    dataset.homework_submissions.push({
      id: clampText(hw.id, 64, ''),
      owner_id: clampText(hw.ownerId, 64, ''),
      student_name: clampText(hw.studentName, 120, ''),
      student_class: clampText(hw.studentClass, 60, ''),
      topic: clampText(hw.topic, 200, ''),
      title: clampText(hw.title, 160, ''),
      project_url: clampText(hw.projectUrl, 400, ''),
      reflection: clampText(hw.reflection, 1000, ''),
      status: hw.status === 'graded' ? 'graded' : 'pending',
      grade_score: hw.gradeScore != null ? clampInt(hw.gradeScore, 0, 100, 0) : null,
      teacher_feedback: clampText(hw.teacherFeedback, 600, ''),
      created_at: toMySqlTimestamp(hw.createdAt, nowIso),
      updated_at: toMySqlTimestamp(hw.updatedAt, nowIso),
    });
  }

  tick('กำลังดึงห้องเรียนเสมือนจริง...');
  const rooms = await phpListVirtualClassrooms();
  for (const room of rooms) {
    const rc = clampText(room.code, 20, '').toUpperCase();
    if (!rc) continue;
    dataset.virtual_classrooms.push({
      room_code: rc,
      name: clampText(room.name, 140, 'ห้องเรียน'),
      teacher_name: clampText(room.teacherName, 120, user.displayName),
      host_uid: clampText(user.uid, 64, ''),
      grade: clampText(room.grade, 80, 'ป.4'),
      school: clampText(room.school, 120, ''),
      description: clampText(room.description, 500, ''),
      students_count: clampInt(room.studentsCount, 0, 1000, 0),
      status: 'active',
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
    const [asgs, atts] = await Promise.all([
      phpListVirtualClassroomAssignments(rc),
      phpListClassroomAttendance(rc),
    ]);
    for (const a of asgs) {
      dataset.virtual_classroom_assignments.push({
        id: clampText(a.id, 64, ''),
        room_code: rc,
        title: clampText(a.title, 200, 'ภารกิจ'),
        module_key: clampText(a.moduleKey, 32, 'general'),
        due_date: clampText(a.dueDate, 80, ''),
        teacher_note: clampText(a.teacherNote, 1000, ''),
        reward_points: clampInt(a.rewardPoints, 0, 10000, 30),
        max_score: clampInt(a.maxScore, 1, 1000, 10),
        created_by_uid: clampText(user.uid, 64, ''),
        created_at: toMySqlTimestamp(nowIso),
      });
    }
    for (const att of atts) {
      dataset.virtual_classroom_attendance.push({
        id: clampText(att.id, 64, ''),
        room_code: rc,
        student_id: clampText(att.student_id || att.studentId, 64, ''),
        student_name: clampText(att.student_name || att.studentName, 120, ''),
        grade: clampText(att.grade, 40, 'ป.4/1'),
        status: ['present', 'late', 'excused'].includes(att.status) ? att.status : 'present',
        method: att.method === 'manual_teacher' ? 'manual_teacher' : 'qr_scan',
        bonus_points: clampInt(att.bonus_points ?? att.bonusPoints, 0, 100, 10),
        recorded_by_uid: clampText(att.recorded_by_uid || user.uid, 64, ''),
        session_date: clampText(att.session_date || att.sessionDate, 20, nowIso.slice(0, 10)),
        created_at: toMySqlTimestamp(att.created_at, nowIso),
      });
    }
  }

  tick('กำลังดึงคลังข้อสอบ Battle...');
  const questions = await phpListBattleQuestions();
  for (const q of questions) {
    dataset.battle_questions.push({
      id: clampText(q.id, 64, ''),
      platform: q.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch',
      difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'easy',
      title: clampText(q.title, 200, ''),
      code_snippet: clampText(q.codeSnippet, 1500, ''),
      options_json: JSON.stringify(q.options || []),
      correct_index: clampInt(q.correctIndex, 0, 3, 0),
      explanation: clampText(q.explanation, 600, ''),
      status: 'active',
      created_by_uid: clampText(q.createdByUid || user.uid, 64, ''),
      created_by_name: clampText(q.createdByName || user.displayName, 120, ''),
      created_at: toMySqlTimestamp(nowIso),
    });
  }

  tick('กำลังดึงข้อมูลโครงการ 2570 (บันทึก)...');
  const p2570Recs = await phpListProject2570Records();
  for (const r of p2570Recs) {
    dataset.project2570_records.push({
      id: clampText(r.id, 64, ''),
      record_type: clampText(r.recordType, 48, 'practice_session'),
      activity_no: clampInt(r.activityNo, 1, 4, 1),
      title: clampText(r.title, 200, ''),
      payload_json: typeof r.payloadJson === 'string' ? r.payloadJson : JSON.stringify(r.payloadJson || {}),
      status: r.status === 'archived' ? 'archived' : 'active',
      teacher_uid: clampText(user.uid, 64, ''),
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }

  tick('กำลังดึงข้อมูลโครงการ 2570 (แบบสอบถาม)...');
  const p2570Surveys = await phpListProject2570Surveys();
  for (const s of p2570Surveys) {
    dataset.project2570_surveys.push({
      id: clampText(s.id, 64, ''),
      owner_id: clampText(s.ownerId, 64, ''),
      respondent_name: clampText(s.respondentName, 120, ''),
      grade_room: clampText(s.gradeRoom, 40, 'ป.4/1'),
      q1_content: clampInt(s.q1Content, 1, 5, 5),
      q2_coding_fun: clampInt(s.q2CodingFun, 1, 5, 5),
      q3_safety_aware: clampInt(s.q3SafetyAware, 1, 5, 5),
      q4_tools_media: clampInt(s.q4ToolsMedia, 1, 5, 5),
      q5_overall: clampInt(s.q5Overall, 1, 5, 5),
      q6_search_present: clampInt(s.q6SearchPresent, 1, 5, 5),
      q7_digital_resources: clampInt(s.q7DigitalResources, 1, 5, 5),
      q8_self_learning: clampInt(s.q8SelfLearning, 1, 5, 5),
      favorite_activity: clampInt(s.favoriteActivity, 1, 4, 1),
      suggestion: clampText(s.suggestion, 400, ''),
      created_at: toMySqlTimestamp(s.createdAt, nowIso),
      updated_at: toMySqlTimestamp(s.createdAt, nowIso),
    });
  }

  tick('กำลังดึงข้อมูลโครงการ 2570 (พฤติกรรมและแหล่งเรียนรู้)...');
  const [p2570Beh, p2570Res] = await Promise.all([
    phpListProject2570BehaviorEvals(),
    phpListProject2570ResourceLogs(),
  ]);
  for (const e of p2570Beh) {
    dataset.project2570_behavior_evals.push({
      id: clampText(e.id, 64, ''),
      owner_id: clampText(e.ownerId, 64, ''),
      evaluator_role: clampText(e.evaluatorRole, 24, 'student'),
      student_name: clampText(e.studentName, 120, ''),
      grade_room: clampText(e.gradeRoom, 40, 'ป.4/1'),
      activity_no: clampInt(e.activityNo, 1, 4, 1),
      date_text: clampText(e.dateText, 40, ''),
      safe_usage: clampInt(e.safeUsage, 1, 4, 4),
      ethics_copyright: clampInt(e.ethicsCopyright, 1, 4, 4),
      media_literacy: clampInt(e.mediaLiteracy, 1, 4, 4),
      digital_empathy: clampInt(e.digitalEmpathy, 1, 4, 4),
      discussion_participation: clampInt(e.discussionParticipation, 1, 4, 4),
      discussion_reasoning: clampInt(e.discussionReasoning, 1, 4, 4),
      notes: clampText(e.notes, 400, ''),
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }
  for (const l of p2570Res) {
    dataset.project2570_resource_logs.push({
      owner_id: clampText(l.ownerId, 64, ''),
      student_name: clampText(l.studentName, 120, ''),
      grade_room: clampText(l.gradeRoom, 40, 'ป.4/1'),
      total_visits: clampInt(l.totalVisits, 0, 100000, 0),
      unique_resources_count: clampInt(l.uniqueResourcesCount, 0, 1000, 0),
      visited_resources_json: JSON.stringify(l.visitedResources || []),
      last_resource_title: clampText(l.lastResourceTitle, 140, ''),
      last_access_date_text: clampText(l.lastAccessDateText, 40, ''),
      self_skill_access: l.selfSkillAccess != null ? clampInt(l.selfSkillAccess, 1, 4, 3) : null,
      self_skill_search: l.selfSkillSearch != null ? clampInt(l.selfSkillSearch, 1, 4, 3) : null,
      self_skill_apply: l.selfSkillApply != null ? clampInt(l.selfSkillApply, 1, 4, 3) : null,
      self_skill_self_learn: l.selfSkillSelfLearn != null ? clampInt(l.selfSkillSelfLearn, 1, 4, 3) : null,
      updated_at: toMySqlTimestamp(nowIso),
    });
  }

  tick('กำลังดึงนโยบายห้องเรียน...');
  const policy = await phpGetClassroomPolicy();
  if (policy) {
    dataset.classroom_policies.push({
      id: 'default',
      academic_year: clampText(policy.academicYear, 10, '2569'),
      guided_student_mode_default: policy.guidedStudentModeDefault ? 1 : 0,
      locked_modules_json: JSON.stringify(policy.lockedModules || []),
      hidden_labs_json: JSON.stringify(policy.hiddenLabs || []),
      teacher_notice: clampText(policy.teacherNotice, 300, ''),
      pacing_label: clampText(policy.pacingLabel, 120, ''),
      status: policy.status === 'archived' ? 'archived' : 'active',
      updated_by_uid: clampText(policy.updatedByUid || user.uid, 64, ''),
      created_at: toMySqlTimestamp(nowIso),
      updated_at: toMySqlTimestamp(nowIso),
    });
  }

  const localSyncRes = await phpLoadLocalSyncItems();
  if (localSyncRes?.items) {
    for (const [storageKey, storageValue] of Object.entries(localSyncRes.items)) {
      dataset.user_local_kv.push({
        uid: clampText(user.uid, 64, ''),
        storage_key: clampText(storageKey, 120, ''),
        storage_value: String(storageValue),
        updated_at: toMySqlTimestamp(localSyncRes.timestamps?.[storageKey], nowIso),
      });
    }
  }

  tick('จัดเตรียมไฟล์ส่งออกเรียบร้อย');
  return buildMigrationSnapshot(dataset, {
    source: 'php-api-admin',
    exportedAt: nowIso,
    exportedByEmail: user.email,
    exportedByUid: user.uid,
    warnings,
  });
}

/**
 * Collects all Firestore collections & subcollections accessible to the currently
 * authenticated Admin user using the client SDK — NO Firebase Service Account Key needed.
 */
export async function exportFullDatabaseForAdmin(
  onProgress?: (progress: DatabaseExportProgress) => void
): Promise<MigrationExportSnapshot> {
  if (isPhpBackendMode()) {
    return collectFromPhpBackend(onProgress);
  }

  const currentUser = firebaseAuth.currentUser;
  if (!currentUser || !currentUser.emailVerified || !isSafeDocId(currentUser.uid)) {
    throw new Error(
      'กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน (Google ที่ยืนยันอีเมลแล้ว) ก่อนกดส่งออกฐานข้อมูลจาก Firestore'
    );
  }

  const dataset = createEmptyMigrationDataset();
  const warnings: string[] = [];
  const nowIso = new Date().toISOString();
  const totalSteps = 13;
  let step = 0;
  const tick = (label: string) => {
    step += 1;
    onProgress?.({ completedSteps: step, totalSteps, currentLabel: label });
  };

  // 1. Admins & Public Leaderboard
  tick('กำลังดึงรายชื่อแอดมินและกระดานผู้นำ (admins, publicLeaderboard)...');
  const [adminDocs, leaderboardDocs] = await Promise.all([
    safeListFirestore(['admins'], [limit(200)], warnings, 'admins'),
    safeListFirestore(['publicLeaderboard'], [limit(500)], warnings, 'publicLeaderboard'),
  ]);

  const adminRoleByUid = new Map<string, { email: string; role: 'admin' | 'teacher' }>();
  for (const a of adminDocs) {
    const uid = clampText(a.data.uid || a.id, 64, '');
    if (!uid) continue;
    adminRoleByUid.set(uid, {
      email: clampText(a.data.email, 160, '').toLowerCase(),
      role: a.data.role === 'teacher' ? 'teacher' : 'admin',
    });
  }

  const leaderboardByUid = new Map<string, Record<string, unknown>>();
  for (const lb of leaderboardDocs) {
    const uid = clampText(lb.data.uid || lb.id, 64, '');
    if (!uid) continue;
    leaderboardByUid.set(uid, lb.data);
    dataset.public_leaderboard.push({
      uid,
      display_name: clampText(lb.data.displayName, 120, 'ผู้เรียน'),
      nickname: clampText(lb.data.nickname, 60, ''),
      avatar_emoji: clampText(lb.data.avatarEmoji, 16, '🦊'),
      avatar_color: clampText(lb.data.avatarColor, 40, 'bg-indigo-100'),
      grade: clampText(lb.data.grade, 60, 'ป.4/1'),
      school: clampText(lb.data.school, 120, ''),
      classroom_code: clampText(lb.data.classroomCode, 20, ''),
      badge_title: clampText(lb.data.badgeTitle, 100, ''),
      points: clampInt(lb.data.points, 0, 1000000, 0),
      completed_modules_count: clampInt(lb.data.completedModulesCount, 0, 4, 0),
      streak_days: clampInt(lb.data.streakDays, 0, 3650, 1),
      skill_scores: lb.data.skillScores ? JSON.stringify(lb.data.skillScores) : null,
      status: lb.data.status === 'hidden' ? 'hidden' : 'active',
      updated_at: toMySqlTimestamp(lb.data.updatedAt, nowIso),
    });
  }

  // 2. Showcase Projects & Peer Reviews
  tick('กำลังดึงคลังผลงานสร้างสรรค์และรีวิว (showcaseProjects)...');
  const showcaseDocs = await safeListFirestore(
    ['showcaseProjects'],
    [where('status', '==', 'published'), limit(500)],
    warnings,
    'showcaseProjects'
  );
  const discoveredUids = new Set<string>([
    currentUser.uid,
    ...adminRoleByUid.keys(),
    ...leaderboardByUid.keys(),
  ]);

  for (const p of showcaseDocs) {
    const ownerId = clampText(p.data.ownerId, 64, '');
    if (isSafeDocId(ownerId)) discoveredUids.add(ownerId);
    const stageRaw = String(p.data.stage || 'final');
    dataset.showcase_projects.push({
      id: clampText(p.id, 64, ''),
      owner_id: ownerId || currentUser.uid,
      author_name: clampText(p.data.authorName, 120, 'ผู้เรียน'),
      author_avatar: clampText(p.data.authorAvatar, 16, '🦊'),
      grade: clampText(p.data.grade, 40, 'ป.4/1'),
      category: clampText(p.data.category, 40, 'Scratch'),
      tool: clampText(p.data.tool || p.data.category, 40, 'Scratch'),
      title: clampText(p.data.title, 140, 'โครงงาน'),
      description: clampText(p.data.description, 1000, ''),
      code_highlights: clampText(p.data.codeHighlights, 1500, ''),
      reflection_note: clampText(p.data.reflectionNote, 1000, ''),
      tags_json: JSON.stringify(Array.isArray(p.data.tags) ? p.data.tags : []),
      stage: VALID_STAGES.has(stageRaw) ? stageRaw : 'final',
      project_url: clampText(p.data.projectUrl, 400, ''),
      thumbnail_url: clampText(p.data.thumbnailUrl, 500, ''),
      images_json: JSON.stringify(Array.isArray(p.data.images) ? p.data.images : []),
      likes_count: clampInt(p.data.likesCount, 0, 1000000, 0),
      rubric_evaluation: p.data.rubricEvaluation ? JSON.stringify(p.data.rubricEvaluation) : null,
      status: p.data.status === 'archived' ? 'archived' : 'published',
      created_at: toMySqlTimestamp(p.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(p.data.updatedAt, nowIso),
    });

    if (isSafeDocId(p.id)) {
      const reviews = await safeListFirestore(
        ['showcaseProjects', p.id, 'reviews'],
        [where('projectId', '==', p.id), limit(100)],
        warnings,
        `showcaseProjects/${p.id}/reviews`
      );
      for (const rev of reviews) {
        dataset.showcase_reviews.push({
          id: clampText(rev.id, 64, ''),
          project_id: clampText(p.id, 64, ''),
          reviewer_id: clampText(rev.data.reviewerId, 64, ''),
          reviewer_name: clampText(rev.data.reviewerName, 120, 'เพื่อนร่วมชั้น'),
          star1: clampText(rev.data.star1, 300, ''),
          star2: clampText(rev.data.star2, 300, ''),
          wish: clampText(rev.data.wish, 300, ''),
          created_at: toMySqlTimestamp(rev.data.createdAt, nowIso),
        });
      }
    }
  }

  // 3. Homework & PorPor 5
  tick('กำลังดึงการบ้านและแบบบันทึก ปพ.5 (homeworkSubmissions, porpor5Records)...');
  const [homeworkDocs, porpor5Docs] = await Promise.all([
    safeListFirestore(['homeworkSubmissions'], [limit(500)], warnings, 'homeworkSubmissions'),
    safeListFirestore(['porpor5Records'], [limit(500)], warnings, 'porpor5Records'),
  ]);
  for (const hw of homeworkDocs) {
    const ownerId = clampText(hw.data.ownerId, 64, '');
    if (isSafeDocId(ownerId)) discoveredUids.add(ownerId);
    dataset.homework_submissions.push({
      id: clampText(hw.id, 64, ''),
      owner_id: ownerId || currentUser.uid,
      student_name: clampText(hw.data.studentName, 120, ''),
      student_class: clampText(hw.data.studentClass, 60, ''),
      topic: clampText(hw.data.topic, 200, ''),
      title: clampText(hw.data.title, 160, ''),
      project_url: clampText(hw.data.projectUrl, 400, ''),
      reflection: clampText(hw.data.reflection, 1000, ''),
      status: hw.data.status === 'graded' ? 'graded' : 'pending',
      grade_score: hw.data.gradeScore != null ? clampInt(hw.data.gradeScore, 0, 100, 0) : null,
      teacher_feedback: clampText(hw.data.teacherFeedback, 600, ''),
      created_at: toMySqlTimestamp(hw.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(hw.data.updatedAt, nowIso),
    });
  }
  for (const pp of porpor5Docs) {
    dataset.porpor5_records.push({
      id: clampText(pp.id, 64, ''),
      student_id: clampText(pp.data.studentId || pp.id, 64, ''),
      name: clampText(pp.data.name, 120, ''),
      grade_room: clampText(pp.data.gradeRoom, 40, 'ป.4/1'),
      pdpa_score: clampInt(pp.data.pdpaScore, 0, 100, 0),
      logic_score: clampInt(pp.data.logicScore, 0, 100, 0),
      coding_score: clampInt(pp.data.codingScore, 0, 100, 0),
      showcase_score: clampInt(pp.data.showcaseScore, 0, 100, 0),
      total_score: clampInt(pp.data.totalScore, 0, 100, 0),
      grade_level: clampText(pp.data.gradeLevel, 40, ''),
      status: clampText(pp.data.status, 32, 'ผ่านเกณฑ์'),
      indicator1: clampInt(pp.data.indicator1, 0, 4, 0),
      indicator2: clampInt(pp.data.indicator2, 0, 4, 0),
      indicator3: clampInt(pp.data.indicator3, 0, 4, 0),
      indicator4: clampInt(pp.data.indicator4, 0, 4, 0),
      attendance_percent: clampInt(pp.data.attendancePercent, 0, 100, 100),
      notes: clampText(pp.data.notes, 300, ''),
      teacher_uid: clampText(pp.data.teacherUid || currentUser.uid, 64, ''),
      created_at: toMySqlTimestamp(pp.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(pp.data.updatedAt, nowIso),
    });
  }

  // 4. Virtual Classrooms & Subcollections
  tick('กำลังดึงห้องเรียนเสมือนจริงและข้อมูลย่อย (virtualClassrooms)...');
  const classroomDocs = await safeListFirestore(
    ['virtualClassrooms'],
    [where('status', '==', 'active'), limit(100)],
    warnings,
    'virtualClassrooms'
  );
  for (const room of classroomDocs) {
    const rc = clampText(room.data.roomCode || room.id, 20, '').toUpperCase();
    if (!rc) continue;
    dataset.virtual_classrooms.push({
      room_code: rc,
      name: clampText(room.data.name, 140, 'ห้องเรียน Coder Kids'),
      teacher_name: clampText(room.data.teacherName, 120, ''),
      host_uid: clampText(room.data.hostUid || currentUser.uid, 64, ''),
      grade: clampText(room.data.grade, 80, 'ป.4'),
      school: clampText(room.data.school, 120, ''),
      description: clampText(room.data.description, 500, ''),
      students_count: clampInt(room.data.studentsCount, 0, 1000, 0),
      status: room.data.status === 'archived' ? 'archived' : 'active',
      created_at: toMySqlTimestamp(room.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(room.data.updatedAt, nowIso),
    });

    const [members, assignments, submissions, schedules, materials, posts, attendance, pollVotes] =
      await Promise.all([
        safeListFirestore(['virtualClassrooms', rc, 'members'], [where('roomCode', '==', rc), limit(300)], warnings, `${rc}/members`),
        safeListFirestore(['virtualClassrooms', rc, 'assignments'], [where('roomCode', '==', rc), limit(200)], warnings, `${rc}/assignments`),
        safeListFirestore(['virtualClassrooms', rc, 'submissions'], [where('roomCode', '==', rc), limit(500)], warnings, `${rc}/submissions`),
        safeListFirestore(['virtualClassrooms', rc, 'schedules'], [where('roomCode', '==', rc), limit(100)], warnings, `${rc}/schedules`),
        safeListFirestore(['virtualClassrooms', rc, 'materials'], [where('roomCode', '==', rc), limit(200)], warnings, `${rc}/materials`),
        safeListFirestore(['virtualClassrooms', rc, 'posts'], [where('roomCode', '==', rc), limit(200)], warnings, `${rc}/posts`),
        safeListFirestore(['virtualClassrooms', rc, 'attendance'], [where('roomCode', '==', rc), limit(500)], warnings, `${rc}/attendance`),
        safeListFirestore(['virtualClassrooms', rc, 'pollVotes'], [where('roomCode', '==', rc), limit(500)], warnings, `${rc}/pollVotes`),
      ]);

    for (const m of members) {
      const mid = clampText(m.data.memberId || m.id, 64, '');
      if (isSafeDocId(mid) && !mid.startsWith('guest_')) discoveredUids.add(mid);
      dataset.virtual_classroom_members.push({
        room_code: rc,
        member_id: mid,
        display_name: clampText(m.data.displayName, 120, 'สมาชิก'),
        avatar_emoji: clampText(m.data.avatarEmoji, 16, '🦊'),
        grade: clampText(m.data.grade, 80, 'ป.4/1'),
        role: m.data.role === 'teacher' ? 'teacher' : 'student',
        joined_at: toMySqlTimestamp(m.data.joinedAt || m.data.createdAt, nowIso),
      });
    }
    for (const a of assignments) {
      dataset.virtual_classroom_assignments.push({
        id: clampText(a.id, 64, ''),
        room_code: rc,
        title: clampText(a.data.title, 200, 'ภารกิจ'),
        module_key: clampText(a.data.moduleKey, 32, 'general'),
        due_date: clampText(a.data.dueDate, 80, ''),
        teacher_note: clampText(a.data.teacherNote, 1000, ''),
        reward_points: clampInt(a.data.rewardPoints, 0, 10000, 30),
        max_score: clampInt(a.data.maxScore, 1, 1000, 10),
        created_by_uid: clampText(a.data.createdByUid || currentUser.uid, 64, ''),
        created_at: toMySqlTimestamp(a.data.createdAt, nowIso),
      });
    }
    for (const s of submissions) {
      dataset.virtual_classroom_submissions.push({
        id: clampText(s.id, 64, ''),
        room_code: rc,
        assignment_id: clampText(s.data.assignmentId, 64, ''),
        student_member_id: clampText(s.data.studentMemberId, 64, ''),
        student_name: clampText(s.data.studentName, 120, ''),
        submission_text: clampText(s.data.submissionText, 1000, ''),
        submission_url: clampText(s.data.submissionUrl, 400, ''),
        submission_file_name: clampText(s.data.submissionFileName, 200, ''),
        status: s.data.status === 'graded' ? 'graded' : 'submitted',
        score: s.data.score != null ? clampInt(s.data.score, 0, 1000, 0) : null,
        teacher_feedback: clampText(s.data.teacherFeedback, 600, ''),
        submitted_at: toMySqlTimestamp(s.data.createdAt, nowIso),
        updated_at: toMySqlTimestamp(s.data.updatedAt, nowIso),
      });
    }
    for (const sc of schedules) {
      dataset.virtual_classroom_schedules.push({
        id: clampText(sc.id, 64, ''),
        room_code: rc,
        day_of_week: clampText(sc.data.dayOfWeek, 20, 'monday'),
        day_label: clampText(sc.data.dayLabel, 40, 'วันจันทร์'),
        start_time: clampText(sc.data.startTime, 20, '09:00'),
        end_time: clampText(sc.data.endTime, 20, '10:00'),
        period: clampInt(sc.data.period, 1, 20, 1),
        subject_code: clampText(sc.data.subjectCode, 40, 'ว14101'),
        subject_name: clampText(sc.data.subjectName, 120, 'วิทยาการคำนวณ'),
        topic: clampText(sc.data.topic, 200, ''),
        unit_title: clampText(sc.data.unitTitle, 140, ''),
        room_location: clampText(sc.data.roomLocation, 120, ''),
        teacher_name: clampText(sc.data.teacherName, 120, ''),
        online_meet_url: clampText(sc.data.onlineMeetUrl, 400, ''),
        color_theme: clampText(sc.data.colorTheme, 80, 'indigo'),
        created_by_uid: clampText(sc.data.createdByUid || currentUser.uid, 64, ''),
        created_at: toMySqlTimestamp(sc.data.createdAt, nowIso),
      });
    }
    for (const mat of materials) {
      dataset.virtual_classroom_materials.push({
        id: clampText(mat.id, 64, ''),
        room_code: rc,
        title: clampText(mat.data.title, 200, ''),
        description: clampText(mat.data.description, 800, ''),
        file_type: clampText(mat.data.fileType, 24, 'pdf'),
        file_type_label: clampText(mat.data.fileTypeLabel, 80, 'PDF'),
        file_name: clampText(mat.data.fileName, 160, 'document'),
        file_size: clampText(mat.data.fileSize, 40, ''),
        external_url: clampText(mat.data.externalUrl, 400, ''),
        uploaded_by: clampText(mat.data.uploadedBy, 120, ''),
        unit_topic: clampText(mat.data.unitTopic, 160, ''),
        tags_json: JSON.stringify(Array.isArray(mat.data.tags) ? mat.data.tags : []),
        preview_snippet: clampText(mat.data.previewSnippet, 2000, ''),
        downloads_count: clampInt(mat.data.downloadsCount, 0, 1000000, 0),
        created_by_uid: clampText(mat.data.createdByUid || currentUser.uid, 64, ''),
        created_at: toMySqlTimestamp(mat.data.createdAt, nowIso),
      });
    }
    for (const post of posts) {
      dataset.virtual_classroom_posts.push({
        id: clampText(post.id, 64, ''),
        room_code: rc,
        author_id: clampText(post.data.authorId, 64, ''),
        author_name: clampText(post.data.authorName, 120, ''),
        author_role: post.data.authorRole === 'teacher' ? 'teacher' : 'student',
        content: clampText(post.data.content, 1000, ''),
        badge: clampText(post.data.badge, 60, ''),
        likes: clampInt(post.data.likes, 0, 1000000, 0),
        created_at: toMySqlTimestamp(post.data.createdAt, nowIso),
      });
    }
    for (const att of attendance) {
      dataset.virtual_classroom_attendance.push({
        id: clampText(att.id, 64, ''),
        room_code: rc,
        student_id: clampText(att.data.studentId, 64, ''),
        student_name: clampText(att.data.studentName, 120, ''),
        grade: clampText(att.data.grade, 40, 'ป.4/1'),
        status: ['present', 'late', 'excused'].includes(String(att.data.status))
          ? String(att.data.status)
          : 'present',
        method: att.data.method === 'manual_teacher' ? 'manual_teacher' : 'qr_scan',
        bonus_points: clampInt(att.data.bonusPoints, 0, 100, 10),
        recorded_by_uid: clampText(att.data.recordedByUid || currentUser.uid, 64, ''),
        session_date: clampText(att.data.sessionDate, 20, nowIso.slice(0, 10)),
        created_at: toMySqlTimestamp(att.data.createdAt, nowIso),
      });
    }
    for (const pv of pollVotes) {
      dataset.virtual_classroom_poll_votes.push({
        id: clampText(pv.id, 128, ''),
        room_code: rc,
        poll_id: clampText(pv.data.pollId, 64, ''),
        option_id: clampText(pv.data.optionId, 64, ''),
        voter_uid: clampText(pv.data.voterUid, 64, ''),
        voter_name: clampText(pv.data.voterName, 120, 'ผู้เรียน'),
        created_at: toMySqlTimestamp(pv.data.createdAt, nowIso),
        updated_at: toMySqlTimestamp(pv.data.updatedAt, nowIso),
      });
    }
  }

  // 5. Live Quiz Rooms & Participants
  tick('กำลังดึงห้องแข่งขัน Live Quiz และผู้เข้าแข่ง (liveRooms)...');
  const liveRooms = await safeListFirestore(
    ['liveRooms'],
    [where('status', '==', 'active'), limit(100)],
    warnings,
    'liveRooms'
  );
  for (const lr of liveRooms) {
    const rc = clampText(lr.data.roomCode || lr.id, 12, '').toUpperCase();
    if (!rc) continue;
    dataset.live_quiz_rooms.push({
      room_code: rc,
      host_uid: clampText(lr.data.hostUid || currentUser.uid, 64, ''),
      host_name: clampText(lr.data.hostName, 120, ''),
      title: clampText(lr.data.title, 140, 'Live Quiz'),
      stage: ['lobby', 'question', 'reveal', 'podium'].includes(String(lr.data.stage))
        ? String(lr.data.stage)
        : 'lobby',
      current_question_index: clampInt(lr.data.currentQuestionIndex, 0, 50, 0),
      status: lr.data.status === 'closed' ? 'closed' : 'active',
      platform_set: clampText(lr.data.platformSet, 32, 'mixed'),
      difficulty: clampText(lr.data.difficulty, 24, 'all'),
      question_count: clampInt(lr.data.questionCount, 1, 50, 5),
      question_ids_json: JSON.stringify(Array.isArray(lr.data.questionIds) ? lr.data.questionIds : []),
      total_participants: clampInt(lr.data.totalParticipants, 0, 500, 0),
      final_top_winners_json: lr.data.finalTopWinners ? JSON.stringify(lr.data.finalTopWinners) : null,
      created_at: toMySqlTimestamp(lr.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(lr.data.updatedAt, nowIso),
    });

    const parts = await safeListFirestore(
      ['liveRooms', rc, 'participants'],
      [where('roomCode', '==', rc), limit(200)],
      warnings,
      `liveRooms/${rc}/participants`
    );
    for (const part of parts) {
      dataset.live_quiz_participants.push({
        room_code: rc,
        user_id: clampText(part.data.userId || part.id, 64, ''),
        display_name: clampText(part.data.displayName, 120, 'ผู้เล่น'),
        avatar: clampText(part.data.avatar, 16, '⚡'),
        score: clampInt(part.data.score, 0, 100000, 0),
        streak: clampInt(part.data.streak, 0, 100, 0),
        last_answer_index: clampInt(part.data.lastAnswerIndex, -1, 10, -1),
        has_answered_first_question: part.data.hasAnsweredFirstQuestion ? 1 : 0,
        updated_at: toMySqlTimestamp(part.data.updatedAt, nowIso),
      });
    }
  }

  // 6. Battle Questions
  tick('กำลังดึงคลังคำถามประลองโค้ด (battleQuestions)...');
  const battleQDocs = await safeListFirestore(
    ['battleQuestions'],
    [where('status', '==', 'active'), limit(500)],
    warnings,
    'battleQuestions'
  );
  for (const q of battleQDocs) {
    dataset.battle_questions.push({
      id: clampText(q.id, 64, ''),
      platform: q.data.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch',
      difficulty: ['easy', 'medium', 'hard'].includes(String(q.data.difficulty))
        ? String(q.data.difficulty)
        : 'easy',
      title: clampText(q.data.title, 200, ''),
      code_snippet: clampText(q.data.codeSnippet, 1500, ''),
      options_json: JSON.stringify(Array.isArray(q.data.options) ? q.data.options : []),
      correct_index: clampInt(q.data.correctIndex, 0, 3, 0),
      explanation: clampText(q.data.explanation, 600, ''),
      status: q.data.status === 'archived' ? 'archived' : 'active',
      created_by_uid: clampText(q.data.createdByUid || currentUser.uid, 64, ''),
      created_by_name: clampText(q.data.createdByName, 120, ''),
      created_at: toMySqlTimestamp(q.data.createdAt, nowIso),
    });
  }

  // 7. Team Battle Rooms & Subcollections
  tick('กำลังดึงห้องแข่งขันทีมและคิวกดปุ่ม (teamBattleRooms)...');
  const teamRooms = await safeListFirestore(
    ['teamBattleRooms'],
    [limit(100)],
    warnings,
    'teamBattleRooms'
  );
  for (const tr of teamRooms) {
    const rc = clampText(tr.data.roomCode || tr.id, 12, '').toUpperCase();
    if (!rc) continue;
    dataset.team_battle_rooms.push({
      room_code: rc,
      host_uid: clampText(tr.data.hostUid || currentUser.uid, 64, ''),
      host_name: clampText(tr.data.hostName, 120, ''),
      title: clampText(tr.data.title, 140, 'Team Battle'),
      stage: ['lobby', 'question', 'podium'].includes(String(tr.data.stage))
        ? String(tr.data.stage)
        : 'lobby',
      current_question_index: clampInt(tr.data.currentQuestionIndex, 0, 50, 0),
      current_phase: ['answering', 'buzzer', 'locked', 'revealed'].includes(String(tr.data.currentPhase))
        ? String(tr.data.currentPhase)
        : 'answering',
      team_scores_json: JSON.stringify(
        tr.data.teamScores || { red: 0, blue: 0, green: 0, yellow: 0 }
      ),
      active_buzz_team_id: clampText(tr.data.activeBuzzTeamId, 20, ''),
      active_buzz_student_name: clampText(tr.data.activeBuzzStudentName, 120, ''),
      status: tr.data.status === 'closed' ? 'closed' : 'active',
      created_at: toMySqlTimestamp(tr.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(tr.data.updatedAt, nowIso),
    });

    const [tParts, tBuzzes] = await Promise.all([
      safeListFirestore(['teamBattleRooms', rc, 'participants'], [where('roomCode', '==', rc), limit(200)], warnings, `teamBattleRooms/${rc}/participants`),
      safeListFirestore(['teamBattleRooms', rc, 'buzzes'], [where('roomCode', '==', rc), limit(200)], warnings, `teamBattleRooms/${rc}/buzzes`),
    ]);
    for (const tp of tParts) {
      const teamId = String(tp.data.teamId || 'red');
      dataset.team_battle_participants.push({
        room_code: rc,
        user_id: clampText(tp.data.userId || tp.id, 64, ''),
        display_name: clampText(tp.data.displayName, 120, 'ผู้เล่น'),
        team_id: VALID_TEAMS.has(teamId) ? teamId : 'red',
        buzz_count: clampInt(tp.data.buzzCount, 0, 500, 0),
        has_answered_first_question: tp.data.hasAnsweredFirstQuestion ? 1 : 0,
        created_at: toMySqlTimestamp(tp.data.createdAt, nowIso),
        updated_at: toMySqlTimestamp(tp.data.updatedAt, nowIso),
      });
    }
    for (const tb of tBuzzes) {
      const teamId = String(tb.data.teamId || 'red');
      dataset.team_battle_buzzes.push({
        id: clampText(tb.id, 64, ''),
        room_code: rc,
        participant_id: clampText(tb.data.participantId, 64, ''),
        display_name: clampText(tb.data.displayName, 120, ''),
        team_id: VALID_TEAMS.has(teamId) ? teamId : 'red',
        question_index: clampInt(tb.data.questionIndex, 0, 50, 0),
        buzz_order_ms: clampInt(tb.data.buzzOrderMs, 0, Number.MAX_SAFE_INTEGER, 0),
        created_at: toMySqlTimestamp(tb.data.createdAt, nowIso),
      });
    }
  }

  // 8. Project 2570 Records & Surveys
  tick('กำลังดึงข้อมูลโครงการ 2570 (บันทึกและแบบสอบถาม)...');
  const [p2570Recs, p2570Surveys] = await Promise.all([
    safeListFirestore(['project2570Records'], [limit(500)], warnings, 'project2570Records'),
    safeListFirestore(['project2570Surveys'], [limit(500)], warnings, 'project2570Surveys'),
  ]);
  for (const r of p2570Recs) {
    dataset.project2570_records.push({
      id: clampText(r.id, 64, ''),
      record_type: clampText(r.data.recordType, 48, 'practice_session'),
      activity_no: clampInt(r.data.activityNo, 1, 4, 1),
      title: clampText(r.data.title, 200, ''),
      payload_json:
        typeof r.data.payloadJson === 'string'
          ? r.data.payloadJson
          : JSON.stringify(r.data.payloadJson || {}),
      status: r.data.status === 'archived' ? 'archived' : 'active',
      teacher_uid: clampText(r.data.teacherUid || currentUser.uid, 64, ''),
      created_at: toMySqlTimestamp(r.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(r.data.updatedAt, nowIso),
    });
  }
  for (const s of p2570Surveys) {
    const ownerId = clampText(s.data.ownerId, 64, '');
    if (isSafeDocId(ownerId)) discoveredUids.add(ownerId);
    dataset.project2570_surveys.push({
      id: clampText(s.id, 64, ''),
      owner_id: ownerId || currentUser.uid,
      respondent_name: clampText(s.data.respondentName, 120, ''),
      grade_room: clampText(s.data.gradeRoom, 40, 'ป.4/1'),
      q1_content: clampInt(s.data.q1Content, 1, 5, 5),
      q2_coding_fun: clampInt(s.data.q2CodingFun, 1, 5, 5),
      q3_safety_aware: clampInt(s.data.q3SafetyAware, 1, 5, 5),
      q4_tools_media: clampInt(s.data.q4ToolsMedia, 1, 5, 5),
      q5_overall: clampInt(s.data.q5Overall, 1, 5, 5),
      q6_search_present: clampInt(s.data.q6SearchPresent, 1, 5, 5),
      q7_digital_resources: clampInt(s.data.q7DigitalResources, 1, 5, 5),
      q8_self_learning: clampInt(s.data.q8SelfLearning, 1, 5, 5),
      favorite_activity: clampInt(s.data.favoriteActivity, 1, 4, 1),
      suggestion: clampText(s.data.suggestion, 400, ''),
      created_at: toMySqlTimestamp(s.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(s.data.updatedAt, nowIso),
    });
  }

  // 9. Project 2570 Behavior Evals & Resource Logs
  tick('กำลังดึงข้อมูลโครงการ 2570 (ประเมินพฤติกรรมและแหล่งเรียนรู้)...');
  const [p2570Beh, p2570Res] = await Promise.all([
    safeListFirestore(['project2570BehaviorEvals'], [limit(500)], warnings, 'project2570BehaviorEvals'),
    safeListFirestore(['project2570ResourceLogs'], [limit(500)], warnings, 'project2570ResourceLogs'),
  ]);
  for (const e of p2570Beh) {
    const ownerId = clampText(e.data.ownerId, 64, '');
    if (isSafeDocId(ownerId)) discoveredUids.add(ownerId);
    dataset.project2570_behavior_evals.push({
      id: clampText(e.id, 64, ''),
      owner_id: ownerId || currentUser.uid,
      evaluator_role: clampText(e.data.evaluatorRole, 24, 'student'),
      student_name: clampText(e.data.studentName, 120, ''),
      grade_room: clampText(e.data.gradeRoom, 40, 'ป.4/1'),
      activity_no: clampInt(e.data.activityNo, 1, 4, 1),
      date_text: clampText(e.data.dateText, 40, ''),
      safe_usage: clampInt(e.data.safeUsage, 1, 4, 4),
      ethics_copyright: clampInt(e.data.ethicsCopyright, 1, 4, 4),
      media_literacy: clampInt(e.data.mediaLiteracy, 1, 4, 4),
      digital_empathy: clampInt(e.data.digitalEmpathy, 1, 4, 4),
      discussion_participation: clampInt(e.data.discussionParticipation, 1, 4, 4),
      discussion_reasoning: clampInt(e.data.discussionReasoning, 1, 4, 4),
      notes: clampText(e.data.notes, 400, ''),
      created_at: toMySqlTimestamp(e.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(e.data.updatedAt, nowIso),
    });
  }
  for (const l of p2570Res) {
    const ownerId = clampText(l.data.ownerId || l.id, 64, '');
    if (isSafeDocId(ownerId)) discoveredUids.add(ownerId);
    dataset.project2570_resource_logs.push({
      owner_id: ownerId,
      student_name: clampText(l.data.studentName, 120, ''),
      grade_room: clampText(l.data.gradeRoom, 40, 'ป.4/1'),
      total_visits: clampInt(l.data.totalVisits, 0, 100000, 0),
      unique_resources_count: clampInt(l.data.uniqueResourcesCount, 0, 1000, 0),
      visited_resources_json: JSON.stringify(
        Array.isArray(l.data.visitedResources) ? l.data.visitedResources : []
      ),
      last_resource_title: clampText(l.data.lastResourceTitle, 140, ''),
      last_access_date_text: clampText(l.data.lastAccessDateText, 40, ''),
      self_skill_access: l.data.selfSkillAccess != null ? clampInt(l.data.selfSkillAccess, 1, 4, 3) : null,
      self_skill_search: l.data.selfSkillSearch != null ? clampInt(l.data.selfSkillSearch, 1, 4, 3) : null,
      self_skill_apply: l.data.selfSkillApply != null ? clampInt(l.data.selfSkillApply, 1, 4, 3) : null,
      self_skill_self_learn: l.data.selfSkillSelfLearn != null ? clampInt(l.data.selfSkillSelfLearn, 1, 4, 3) : null,
      updated_at: toMySqlTimestamp(l.data.updatedAt, nowIso),
    });
  }

  // 10. Classroom Policies
  tick('กำลังดึงนโยบายห้องเรียน (classroomPolicies)...');
  const policyDocs = await safeListFirestore(
    ['classroomPolicies'],
    [limit(20)],
    warnings,
    'classroomPolicies'
  );
  for (const pol of policyDocs) {
    dataset.classroom_policies.push({
      id: clampText(pol.id, 32, 'default'),
      academic_year: clampText(pol.data.academicYear, 10, '2569'),
      guided_student_mode_default: pol.data.guidedStudentModeDefault ? 1 : 0,
      locked_modules_json: JSON.stringify(
        Array.isArray(pol.data.lockedModules) ? pol.data.lockedModules : []
      ),
      hidden_labs_json: JSON.stringify(Array.isArray(pol.data.hiddenLabs) ? pol.data.hiddenLabs : []),
      teacher_notice: clampText(pol.data.teacherNotice, 300, ''),
      pacing_label: clampText(pol.data.pacingLabel, 120, ''),
      status: pol.data.status === 'archived' ? 'archived' : 'active',
      updated_by_uid: clampText(pol.data.updatedByUid || currentUser.uid, 64, ''),
      created_at: toMySqlTimestamp(pol.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(pol.data.updatedAt, nowIso),
    });
  }

  // 11–13. Hydrate per-user profiles, private info, progress, battleStats, examHistory (batched)
  const uidList = Array.from(discoveredUids).filter((u) => isSafeDocId(u)).slice(0, 300);
  const usedEmails = new Set<string>();
  tick(`กำลังดึงโปรไฟล์ ความก้าวหน้า และประวัติสอบของผู้ใช้ ${uidList.length} บัญชี...`);

  const batchSize = 15;
  for (let i = 0; i < uidList.length; i += batchSize) {
    const batch = uidList.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (uid) => {
        const [pubDoc, privDoc, progDoc, battleDoc, examDocs] = await Promise.all([
          safeGetFirestoreDoc(['users', uid, 'public', 'profile']),
          safeGetFirestoreDoc(['users', uid, 'private', 'info']),
          safeGetFirestoreDoc(['users', uid, 'progress', 'state']),
          safeGetFirestoreDoc(['users', uid, 'battleStats', 'state']),
          safeListFirestore(['users', uid, 'examHistory'], [limit(80)], warnings, `users/${uid}/examHistory`),
        ]);

        const lb = leaderboardByUid.get(uid);
        const adminEntry = adminRoleByUid.get(uid);
        const isCurrent = uid === currentUser.uid;
        const emailRaw =
          privDoc?.contactEmail ||
          adminEntry?.email ||
          (isCurrent ? currentUser.email : '');
        const role: 'student' | 'teacher' | 'admin' = adminEntry
          ? adminEntry.role
          : privDoc?.role === 'teacher'
            ? 'teacher'
            : isCurrent
              ? 'admin'
              : 'student';
        const codingLevelRaw = String(pubDoc?.codingLevel || 'Beginner');

        dataset.users.push({
          uid: clampText(uid, 64, ''),
          email: normalizeEmailForUser(emailRaw, uid, usedEmails),
          password_hash: MIGRATED_LOCKED_PASSWORD_HASH,
          role,
          display_name: clampText(
            pubDoc?.displayName || lb?.displayName || (isCurrent ? currentUser.displayName : '') || 'ผู้เรียน Coder Kids',
            120,
            'ผู้เรียน Coder Kids'
          ),
          nickname: clampText(pubDoc?.nickname || lb?.nickname, 60, ''),
          avatar_emoji: clampText(pubDoc?.avatarEmoji || lb?.avatarEmoji, 16, '🦊'),
          avatar_id: clampText(pubDoc?.avatarId, 64, 'avatar_cat'),
          avatar_color: clampText(lb?.avatarColor, 40, 'bg-indigo-100'),
          grade: clampText(pubDoc?.grade || lb?.grade, 60, 'ป.4/1'),
          school: clampText(pubDoc?.school || lb?.school, 120, ''),
          student_id: clampText(privDoc?.studentId, 64, ''),
          bio: clampText(privDoc?.bio, 400, ''),
          motto: clampText(privDoc?.motto, 200, ''),
          coding_level: VALID_CODING_LEVELS.has(codingLevelRaw) ? codingLevelRaw : 'Beginner',
          selected_title: clampText(pubDoc?.selectedTitle || lb?.badgeTitle, 100, 'นักประดิษฐ์รุ่นเยาว์'),
          theme_color: clampText(pubDoc?.themeColor, 32, 'indigo'),
          enrolled_classroom_code: clampText(
            pubDoc?.enrolledClassroomCode || progDoc?.enrolledClassroomCode || lb?.classroomCode,
            20,
            ''
          ),
          points: clampInt(progDoc?.points ?? pubDoc?.points ?? lb?.points, 0, 1000000, 0),
          streak_days: clampInt(pubDoc?.streakDays ?? lb?.streakDays, 0, 3650, 1),
          completed_modules_count: clampInt(
            pubDoc?.completedModulesCount ?? lb?.completedModulesCount,
            0,
            4,
            0
          ),
          created_at: toMySqlTimestamp(pubDoc?.createdAt || privDoc?.createdAt || lb?.createdAt, nowIso),
          updated_at: toMySqlTimestamp(pubDoc?.updatedAt || progDoc?.updatedAt || lb?.updatedAt, nowIso),
        });

        if (progDoc) {
          dataset.user_progress.push({
            uid: clampText(uid, 64, ''),
            points: clampInt(progDoc.points, 0, 1000000, 0),
            module_progress: JSON.stringify(
              progDoc.moduleProgress || {
                safety: false,
                thinking: false,
                codingLab: false,
                showcase: false,
              }
            ),
            unlocked_reward_ids: JSON.stringify(
              Array.isArray(progDoc.unlockedRewardIds) ? progDoc.unlockedRewardIds : []
            ),
            claimed_activities: JSON.stringify(
              Array.isArray(progDoc.claimedActivities) ? progDoc.claimedActivities : []
            ),
            unlocked_badge_ids: JSON.stringify(
              Array.isArray(progDoc.unlockedBadgeIds) ? progDoc.unlockedBadgeIds : []
            ),
            enrolled_classroom_code: clampText(progDoc.enrolledClassroomCode, 20, ''),
            today_goal: progDoc.todayGoal ? JSON.stringify(progDoc.todayGoal) : null,
            created_at: toMySqlTimestamp(progDoc.createdAt, nowIso),
            updated_at: toMySqlTimestamp(progDoc.updatedAt, nowIso),
          });
        }

        if (battleDoc) {
          dataset.user_battle_stats.push({
            uid: clampText(uid, 64, ''),
            total_battle_points: clampInt(battleDoc.totalBattlePoints, 0, 1000000, 0),
            coding_battle_points: clampInt(battleDoc.codingBattlePoints, 0, 1000000, 0),
            onet_battle_points: clampInt(battleDoc.onetBattlePoints, 0, 1000000, 0),
            team_battle_points: clampInt(battleDoc.teamBattlePoints, 0, 1000000, 0),
            quick_battle_points: clampInt(battleDoc.quickBattlePoints, 0, 1000000, 0),
            unlocked_reward_ids: JSON.stringify(
              Array.isArray(battleDoc.unlockedRewardIds) ? battleDoc.unlockedRewardIds : []
            ),
            claimed_activities: JSON.stringify(
              Array.isArray(battleDoc.claimedActivities) ? battleDoc.claimedActivities : []
            ),
            recent_logs: JSON.stringify(Array.isArray(battleDoc.recentLogs) ? battleDoc.recentLogs : []),
            updated_at: toMySqlTimestamp(battleDoc.updatedAt, nowIso),
          });
        }

        for (const ex of examDocs) {
          dataset.exam_history.push({
            id: clampText(ex.id, 64, ''),
            uid: clampText(uid, 64, ''),
            exam_mode: ex.data.examMode === 'mock_onet' ? 'mock_onet' : 'exam_arena',
            title: clampText(ex.data.title, 140, 'แบบทดสอบ'),
            score: clampInt(ex.data.score, 0, 200, 0),
            max_score: clampInt(ex.data.maxScore, 1, 200, 10),
            percent: clampInt(ex.data.percent, 0, 100, 0),
            correct_count: clampInt(ex.data.correctCount, 0, 200, 0),
            total_questions: clampInt(ex.data.totalQuestions, 0, 200, 0),
            duration_seconds: clampInt(ex.data.durationSeconds, 0, 86400, 0),
            tab_switch_count: clampInt(ex.data.tabSwitchCount, 0, 500, 0),
            weakest_indicator: clampText(ex.data.weakestIndicator, 120, ''),
            indicator_summary: JSON.stringify(
              Array.isArray(ex.data.indicatorSummary) ? ex.data.indicatorSummary : []
            ),
            notes: clampText(ex.data.notes, 300, ''),
            created_at: toMySqlTimestamp(ex.data.createdAt, nowIso),
          });
        }
      })
    );
  }

  // 12. Current admin's own flowcharts & studio projects (rules restrict listing to ownerId == request.auth.uid)
  tick('กำลังดึงผังงานและโปรเจกต์สตูดิโอของบัญชีปัจจุบัน...');
  const [myFlowcharts, myStudio] = await Promise.all([
    safeListFirestore(
      ['users', currentUser.uid, 'flowcharts'],
      [where('ownerId', '==', currentUser.uid), limit(100)],
      warnings,
      'users/self/flowcharts'
    ),
    safeListFirestore(
      ['users', currentUser.uid, 'studioProjects'],
      [where('ownerId', '==', currentUser.uid), limit(100)],
      warnings,
      'users/self/studioProjects'
    ),
  ]);
  for (const fc of myFlowcharts) {
    dataset.saved_flowcharts.push({
      id: clampText(fc.id, 64, ''),
      owner_id: clampText(currentUser.uid, 64, ''),
      title: clampText(fc.data.title, 140, 'ผังงาน'),
      mission_id: clampText(fc.data.missionId, 64, ''),
      template_id: clampText(fc.data.templateId, 64, ''),
      display_mode: fc.data.displayMode === 'text' ? 'text' : 'visual',
      snap_to_grid: fc.data.snapToGrid ? 1 : 0,
      nodes_json: JSON.stringify(Array.isArray(fc.data.nodes) ? fc.data.nodes : []),
      created_at: toMySqlTimestamp(fc.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(fc.data.updatedAt, nowIso),
    });
  }
  for (const sp of myStudio) {
    const st = String(sp.data.studioType || 'scratch');
    dataset.studio_projects.push({
      id: clampText(sp.id, 64, ''),
      owner_id: clampText(currentUser.uid, 64, ''),
      studio_type: ['scratch', 'microbit', 'python'].includes(st) ? st : 'scratch',
      title: clampText(sp.data.title, 140, 'โปรเจกต์'),
      preset_id: clampText(sp.data.presetId, 64, ''),
      code_content: String(sp.data.codeContent || ''),
      blocks_json: typeof sp.data.blocksJson === 'string' ? sp.data.blocksJson : null,
      created_at: toMySqlTimestamp(sp.data.createdAt, nowIso),
      updated_at: toMySqlTimestamp(sp.data.updatedAt, nowIso),
    });
  }

  if (typeof localStorage !== 'undefined') {
    const localSnap = collectLocalStorageSyncSnapshot(localStorage, true);
    for (const [storageKey, storageValue] of Object.entries(localSnap)) {
      dataset.user_local_kv.push({
        uid: clampText(currentUser.uid, 64, ''),
        storage_key: clampText(storageKey, 120, ''),
        storage_value: storageValue,
        updated_at: toMySqlTimestamp(nowIso),
      });
    }
  }

  tick('สร้างสรุปข้อมูลสำหรับส่งออก JSON / SQL เสร็จสมบูรณ์');

  return buildMigrationSnapshot(dataset, {
    source: 'firestore-client-admin',
    exportedAt: nowIso,
    exportedByEmail: currentUser.email || '',
    exportedByUid: currentUser.uid,
    firebaseProjectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    warnings,
  });
}
