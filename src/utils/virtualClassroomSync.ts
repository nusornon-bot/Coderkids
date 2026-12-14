import type {
  ClassroomAssignment,
  LeaderboardEntry,
  UserProfile,
  VirtualClassroomRoom,
} from '../types/index.ts';
import { matchesFlexibleSearch, parseThaiGradeAndRoom } from './studentSearchUtils.ts';

export const BUILT_IN_VIRTUAL_ROOM_CODES = ['COD-2026', 'CK-P4-02', 'CYBER-401'] as const;

export function normalizeVirtualRoomCode(raw: string): string {
  return String(raw || '').trim().toUpperCase();
}

export function isValidVirtualRoomCode(raw: string): boolean {
  const clean = normalizeVirtualRoomCode(raw);
  return /^[A-Z0-9_-]{3,20}$/.test(clean);
}

export function isBuiltInDefaultRoomCode(raw: string): boolean {
  const clean = normalizeVirtualRoomCode(raw);
  return (BUILT_IN_VIRTUAL_ROOM_CODES as readonly string[]).includes(clean);
}

export function mergeVirtualClassrooms(
  localRooms: readonly VirtualClassroomRoom[],
  cloudRooms: readonly VirtualClassroomRoom[]
): VirtualClassroomRoom[] {
  const byCode = new Map<string, VirtualClassroomRoom>();

  // Cloud rooms take precedence so cross-device updates override stale local snapshots
  for (const room of cloudRooms) {
    const code = normalizeVirtualRoomCode(room.code);
    if (!code) continue;
    byCode.set(code, { ...room, code });
  }

  for (const room of localRooms) {
    const code = normalizeVirtualRoomCode(room.code);
    if (!code) continue;
    if (!byCode.has(code)) {
      byCode.set(code, { ...room, code });
    }
  }

  const merged = Array.from(byCode.values());
  // Sort custom/cloud non-default rooms before built-in default rooms while keeping relative order
  merged.sort((a, b) => {
    const aBuiltIn = isBuiltInDefaultRoomCode(a.code) ? 1 : 0;
    const bBuiltIn = isBuiltInDefaultRoomCode(b.code) ? 1 : 0;
    if (aBuiltIn !== bBuiltIn) return aBuiltIn - bBuiltIn;
    return 0;
  });
  return merged;
}

export interface VirtualClassroomSubmissionRecord {
  id: string;
  roomCode: string;
  assignmentId: string;
  studentMemberId: string;
  studentName: string;
  submissionText: string;
  submissionUrl?: string;
  submissionFileName?: string;
  status: 'submitted' | 'graded';
  score?: number;
  teacherFeedback?: string;
  submittedAt: string;
}

export function mergeAssignmentsWithSubmissions(
  assignments: readonly ClassroomAssignment[],
  submissions: readonly VirtualClassroomSubmissionRecord[],
  preferLatestSubmissionForTeacher = false
): ClassroomAssignment[] {
  const subMap = new Map<string, VirtualClassroomSubmissionRecord>();
  for (const sub of submissions) {
    if (!subMap.has(sub.assignmentId) || preferLatestSubmissionForTeacher) {
      if (!subMap.has(sub.assignmentId)) {
        subMap.set(sub.assignmentId, sub);
      }
    }
  }

  return assignments.map((assignment) => {
    const matched = subMap.get(assignment.id);
    if (!matched) return assignment;
    return {
      ...assignment,
      status: matched.status,
      submissionDate: matched.submittedAt,
      submissionText: matched.submissionText,
      ...(matched.submissionUrl ? { submissionUrl: matched.submissionUrl } : {}),
      ...(matched.submissionFileName ? { submissionFileName: matched.submissionFileName } : {}),
      ...(typeof matched.score === 'number' ? { score: matched.score } : {}),
      ...(matched.teacherFeedback ? { teacherFeedback: matched.teacherFeedback } : {}),
    };
  });
}

export type StudentHomeworkStatus = 'not_submitted' | 'submitted' | 'graded';
export type StudentHomeworkFilterStatus = 'all' | StudentHomeworkStatus;
export type StudentGradeLevelFilter = 'all' | 'p4' | 'p5' | 'p6';

export interface VirtualClassroomMemberLike {
  memberId: string;
  displayName: string;
  avatarEmoji?: string;
  grade?: string;
  role: 'student' | 'teacher';
}

export interface StudentHomeworkSummaryEntry {
  memberId: string;
  displayName: string;
  avatarEmoji: string;
  grade?: string;
  role: 'student' | 'teacher';
  homeworkStatus: StudentHomeworkStatus;
  submittedCount: number;
  pendingGradingCount: number;
  gradedCount: number;
  totalAssignments: number;
  latestSubmission?: VirtualClassroomSubmissionRecord;
  submissions: VirtualClassroomSubmissionRecord[];
}

/**
 * Combines classroom members and homework submissions into a unified directory
 * with per-student homework submission status (across all assignments or a single selected assignment).
 */
export function buildStudentHomeworkDirectory(
  members: readonly VirtualClassroomMemberLike[],
  submissions: readonly VirtualClassroomSubmissionRecord[],
  assignments: readonly ClassroomAssignment[],
  selectedAssignmentId: string = 'all'
): StudentHomeworkSummaryEntry[] {
  const scopedAssignments =
    selectedAssignmentId && selectedAssignmentId !== 'all'
      ? assignments.filter((a) => a.id === selectedAssignmentId)
      : assignments;
  const scopedAssignmentIds = new Set(scopedAssignments.map((a) => a.id));
  const totalAssignments = scopedAssignments.length;

  const entryMap = new Map<string, VirtualClassroomMemberLike>();
  const nameToId = new Map<string, string>();

  for (const m of members) {
    if (!m?.memberId) continue;
    entryMap.set(m.memberId, {
      memberId: m.memberId,
      displayName: (m.displayName || 'ผู้เรียน Coder Kids').trim() || 'ผู้เรียน Coder Kids',
      avatarEmoji: m.avatarEmoji || (m.role === 'teacher' ? '👩‍🏫' : '🐱'),
      grade: m.grade ? String(m.grade).trim() : undefined,
      role: m.role === 'teacher' ? 'teacher' : 'student',
    });
    const normName = (m.displayName || '').trim().toLowerCase();
    if (normName && !nameToId.has(normName)) {
      nameToId.set(normName, m.memberId);
    }
  }

  // Group submissions by student key (include students who submitted even if not in members list)
  const subsByStudent = new Map<string, VirtualClassroomSubmissionRecord[]>();
  for (const sub of submissions) {
    if (selectedAssignmentId !== 'all' && sub.assignmentId !== selectedAssignmentId) {
      continue;
    }
    if (selectedAssignmentId === 'all' && scopedAssignmentIds.size > 0 && !scopedAssignmentIds.has(sub.assignmentId)) {
      // Keep submissions for cloud/custom assignments even if assignments list is empty, otherwise scope to room assignments
      continue;
    }

    const normSubName = (sub.studentName || '').trim().toLowerCase();
    let targetKey = sub.studentMemberId;
    if (!entryMap.has(targetKey)) {
      const matchedByName = normSubName ? nameToId.get(normSubName) : undefined;
      if (matchedByName) {
        targetKey = matchedByName;
      } else {
        entryMap.set(targetKey, {
          memberId: targetKey,
          displayName: (sub.studentName || 'นักเรียน Coder Kids').trim() || 'นักเรียน Coder Kids',
          avatarEmoji: '🐱',
          role: 'student',
        });
        if (normSubName) {
          nameToId.set(normSubName, targetKey);
        }
      }
    }

    const list = subsByStudent.get(targetKey) || [];
    list.push(sub);
    subsByStudent.set(targetKey, list);
  }

  const results: StudentHomeworkSummaryEntry[] = [];
  for (const [memberId, member] of entryMap.entries()) {
    const studentSubs = subsByStudent.get(memberId) || [];
    // Deduplicate by assignmentId (latest submission per assignment)
    const byAssignment = new Map<string, VirtualClassroomSubmissionRecord>();
    for (const sub of studentSubs) {
      if (!byAssignment.has(sub.assignmentId)) {
        byAssignment.set(sub.assignmentId, sub);
      }
    }
    const uniqueSubs = Array.from(byAssignment.values());
    const pendingGradingCount = uniqueSubs.filter((s) => s.status === 'submitted').length;
    const gradedCount = uniqueSubs.filter((s) => s.status === 'graded').length;
    const submittedCount = uniqueSubs.length;

    let homeworkStatus: StudentHomeworkStatus = 'not_submitted';
    if (pendingGradingCount > 0) {
      homeworkStatus = 'submitted';
    } else if (gradedCount > 0) {
      homeworkStatus = 'graded';
    }

    const latestSubmission =
      uniqueSubs.find((s) => s.status === 'submitted') || uniqueSubs[0];

    results.push({
      memberId,
      displayName: member.displayName,
      avatarEmoji: member.avatarEmoji || '🐱',
      grade: member.grade,
      role: member.role,
      homeworkStatus,
      submittedCount,
      pendingGradingCount,
      gradedCount,
      totalAssignments,
      latestSubmission,
      submissions: uniqueSubs,
    });
  }

  const statusOrder: Record<StudentHomeworkStatus, number> = {
    submitted: 0,
    not_submitted: 1,
    graded: 2,
  };

  results.sort((a, b) => {
    if (a.role !== b.role) return a.role === 'student' ? -1 : 1;
    if (a.role === 'student' && statusOrder[a.homeworkStatus] !== statusOrder[b.homeworkStatus]) {
      return statusOrder[a.homeworkStatus] - statusOrder[b.homeworkStatus];
    }
    return a.displayName.localeCompare(b.displayName, 'th');
  });

  return results;
}

/**
 * Filters the unified student homework directory by search query, homework status, and grade level.
 * When filtering by a specific homework status or grade level (ป.4 / ป.5 / ป.6),
 * teachers are automatically excluded so only matching students are shown.
 */
export function filterStudentHomeworkDirectory(
  entries: readonly StudentHomeworkSummaryEntry[],
  options: {
    searchQuery?: string;
    statusFilter?: StudentHomeworkFilterStatus;
    gradeFilter?: StudentGradeLevelFilter;
  }
): StudentHomeworkSummaryEntry[] {
  const q = (options.searchQuery || '').trim();
  const statusFilter = options.statusFilter || 'all';
  const gradeFilter = options.gradeFilter || 'all';

  return entries.filter((entry) => {
    if (gradeFilter !== 'all') {
      if (entry.role !== 'student') return false;
      if (parseThaiGradeAndRoom(entry.grade).gradeBucket !== gradeFilter) return false;
    }

    if (statusFilter !== 'all') {
      if (entry.role !== 'student') return false;
      if (entry.homeworkStatus !== statusFilter) return false;
    }

    if (!q) return true;
    return matchesFlexibleSearch(
      q,
      [
        entry.displayName,
        entry.memberId,
        ...entry.submissions.flatMap((s) => [s.submissionText, s.submissionFileName]),
      ],
      [entry.grade]
    );
  });
}

/**
 * Generates a Firestore-rule-safe VirtualClassroom memberId matching ^[a-zA-Z0-9_-]{1,128}$.
 */
export function makeSafeClassroomMemberId(rawId?: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 2 && /^[a-zA-Z0-9_-]{1,128}$/.test(cleaned)) {
    return cleaned;
  }
  return `roster_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface ClassroomStudentCandidate {
  memberId: string;
  displayName: string;
  studentId?: string;
  grade: string;
  avatarEmoji: string;
  source: 'cloud' | 'sheet';
  alreadyInRoom: boolean;
}

/**
 * Builds a deduplicated directory of real students (from Cloud Firestore leaderboard + Google Sheets profiles)
 * that a teacher can pick from when adding students into a Virtual Classroom.
 */
export function buildAvailableStudentsForClassroom(params: {
  cloudStudents: readonly LeaderboardEntry[];
  sheetProfiles: readonly UserProfile[];
  existingMembers: readonly VirtualClassroomMemberLike[];
}): ClassroomStudentCandidate[] {
  const { cloudStudents, sheetProfiles, existingMembers } = params;

  const existingIds = new Set<string>();
  const existingNames = new Set<string>();
  for (const m of existingMembers) {
    if (m.memberId) existingIds.add(m.memberId.trim());
    const n = (m.displayName || '').trim().toLowerCase();
    if (n) existingNames.add(n);
  }

  const byKey = new Map<string, ClassroomStudentCandidate>();
  const seenNames = new Map<string, string>();

  for (const entry of cloudStudents) {
    const name = (entry.studentName || '').trim();
    if (!name) continue;
    const memberId = makeSafeClassroomMemberId(entry.id);
    const normName = name.toLowerCase();
    const alreadyInRoom = existingIds.has(memberId) || existingNames.has(normName);

    byKey.set(memberId, {
      memberId,
      displayName: name,
      studentId: entry.studentId && entry.studentId !== '-' ? entry.studentId : undefined,
      grade: (entry.grade || 'ประถมศึกษาปีที่ 4/1').trim(),
      avatarEmoji: entry.avatarEmoji || '🐱',
      source: 'cloud',
      alreadyInRoom,
    });
    if (!seenNames.has(normName)) {
      seenNames.set(normName, memberId);
    }
  }

  for (const p of sheetProfiles) {
    if (!p || p.role === 'admin') continue;
    if (typeof p.id === 'string' && (p.id.startsWith('admin_') || p.id === 'guest_learner')) {
      continue;
    }
    const name = (p.name || '').trim();
    if (!name) continue;
    const normName = name.toLowerCase();
    const matchedKey = seenNames.get(normName);
    const cleanStudentId = p.studentId && p.studentId !== '-' ? p.studentId.trim() : undefined;

    if (matchedKey && byKey.has(matchedKey)) {
      const existing = byKey.get(matchedKey)!;
      byKey.set(matchedKey, {
        ...existing,
        studentId: existing.studentId || cleanStudentId,
        grade: existing.grade || (p.grade || 'ประถมศึกษาปีที่ 4/1').trim(),
      });
      continue;
    }

    const memberId = makeSafeClassroomMemberId(
      cleanStudentId ? `stu_${cleanStudentId}` : p.id || name
    );
    const alreadyInRoom = existingIds.has(memberId) || existingNames.has(normName);
    byKey.set(memberId, {
      memberId,
      displayName: name,
      studentId: cleanStudentId,
      grade: (p.grade || 'ประถมศึกษาปีที่ 4/1').trim(),
      avatarEmoji: p.avatarEmoji || '🐱',
      source: 'sheet',
      alreadyInRoom,
    });
    seenNames.set(normName, memberId);
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.alreadyInRoom !== b.alreadyInRoom) return a.alreadyInRoom ? 1 : -1;
    return a.displayName.localeCompare(b.displayName, 'th');
  });
}

/**
 * Filters student submissions inside a specific assignment card for the teacher view.
 */
export function filterAssignmentSubmissionsForTeacher(
  submissions: readonly VirtualClassroomSubmissionRecord[],
  options: {
    searchQuery?: string;
    statusFilter?: 'all' | 'submitted' | 'graded';
  }
): VirtualClassroomSubmissionRecord[] {
  const q = (options.searchQuery || '').trim();
  const statusFilter = options.statusFilter || 'all';

  return submissions.filter((sub) => {
    if (statusFilter !== 'all' && sub.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return matchesFlexibleSearch(q, [
      sub.studentName,
      sub.studentMemberId,
      sub.submissionText,
      sub.submissionFileName,
    ]);
  });
}
