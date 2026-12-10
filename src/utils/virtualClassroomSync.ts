import type { ClassroomAssignment, VirtualClassroomRoom } from '../types/index.ts';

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

export interface VirtualClassroomMemberLike {
  memberId: string;
  displayName: string;
  avatarEmoji?: string;
  role: 'student' | 'teacher';
}

export interface StudentHomeworkSummaryEntry {
  memberId: string;
  displayName: string;
  avatarEmoji: string;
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
 * Filters the unified student homework directory by search query and homework status.
 * When filtering by a specific homework status (not_submitted / submitted / graded),
 * teachers are automatically excluded so only students are shown.
 */
export function filterStudentHomeworkDirectory(
  entries: readonly StudentHomeworkSummaryEntry[],
  options: {
    searchQuery?: string;
    statusFilter?: StudentHomeworkFilterStatus;
  }
): StudentHomeworkSummaryEntry[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const statusFilter = options.statusFilter || 'all';

  return entries.filter((entry) => {
    if (statusFilter !== 'all') {
      if (entry.role !== 'student') return false;
      if (entry.homeworkStatus !== statusFilter) return false;
    }

    if (!q) return true;
    const matchesIdentity =
      entry.displayName.toLowerCase().includes(q) ||
      entry.memberId.toLowerCase().includes(q);
    if (matchesIdentity) return true;

    return entry.submissions.some(
      (s) =>
        (s.submissionText || '').toLowerCase().includes(q) ||
        (s.submissionFileName || '').toLowerCase().includes(q)
    );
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
  const q = (options.searchQuery || '').trim().toLowerCase();
  const statusFilter = options.statusFilter || 'all';

  return submissions.filter((sub) => {
    if (statusFilter !== 'all' && sub.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      (sub.studentName || '').toLowerCase().includes(q) ||
      (sub.studentMemberId || '').toLowerCase().includes(q) ||
      (sub.submissionText || '').toLowerCase().includes(q) ||
      (sub.submissionFileName || '').toLowerCase().includes(q)
    );
  });
}
