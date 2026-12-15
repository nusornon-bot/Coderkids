import type { LeaderboardEntry, UserProfile } from '../types/index.ts';
import {
  matchesFlexibleSearch,
  normalizeThaiSearchText,
  parseThaiGradeAndRoom,
  sanitizeStudentNickname,
} from './studentSearchUtils.ts';
import { normalizeStudentMatchName } from './competencyAssessment.ts';

export type LeaderboardSortBy = 'skills' | 'points' | 'streak' | 'modules';
export type LeaderboardTableSortField = 'points' | 'skills' | 'grade' | 'modules' | 'streak';
export type LeaderboardSortDirection = 'asc' | 'desc';
export type LeaderboardGradeFilter = 'all' | 'p4' | 'p5' | 'p6';
export type LeaderboardPeriodFilter = 'all' | 'weekly' | 'school';

const THAI_PREFIX_RE = /^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว|นาง|ครู)\s*/;

export function getStudentInitial(name: string | undefined | null, fallback = '👤'): string {
  const clean = (name || '').trim().replace(THAI_PREFIX_RE, '').trim();
  if (!clean) {
    const raw = (name || '').trim();
    return raw ? Array.from(raw)[0] || fallback : fallback;
  }
  return Array.from(clean)[0] || fallback;
}

export function isStudentProfileRecord(p: UserProfile | null | undefined): p is UserProfile {
  if (!p) return false;
  if (p.role === 'admin') return false;
  if (typeof p.id === 'string' && (p.id.startsWith('admin_') || p.id === 'guest_learner')) {
    return false;
  }
  return Boolean(p.name && p.name.trim().length > 0);
}

function normalizeIdentityKey(entry: {
  id?: string;
  studentId?: string;
  contactEmail?: string;
  studentName?: string;
}): string {
  const sid = (entry.studentId || '').trim().toUpperCase();
  if (sid && sid !== '-' && sid !== 'N/A') {
    return `sid:${sid}`;
  }
  const email = (entry.contactEmail || '').trim().toLowerCase();
  if (email && email.includes('@')) {
    return `email:${email}`;
  }
  const id = (entry.id || '').trim();
  if (id) {
    return `id:${id}`;
  }
  return `name:${(entry.studentName || '').trim().toLowerCase()}`;
}

export function normalizeGradeBucket(grade: string | undefined | null): 'p4' | 'p5' | 'p6' | 'other' {
  return parseThaiGradeAndRoom(grade).gradeBucket;
}

function normalizeGradeToken(grade: string | undefined | null): string {
  const parsed = parseThaiGradeAndRoom(grade);
  if (parsed.gradeBucket !== 'other') {
    return parsed.fullGradeText.toLowerCase();
  }
  return normalizeThaiSearchText(grade).replace(/\s+/g, '');
}

function normalizeNameToken(name: string | undefined | null): string {
  return normalizeStudentMatchName(name ?? undefined);
}

function findMatchingEntryKey(
  mergedMap: Map<string, LeaderboardEntry>,
  candidate: { id?: string; studentId?: string; studentName?: string }
): string | null {
  const directKey = normalizeIdentityKey(candidate);
  if (mergedMap.has(directKey)) {
    return directKey;
  }
  const targetName = normalizeNameToken(candidate.studentName);
  if (!targetName) return null;

  for (const [k, existing] of mergedMap.entries()) {
    if (normalizeNameToken(existing.studentName) === targetName) {
      return k;
    }
  }
  return null;
}

export function buildMergedLeaderboardEntries(params: {
  initialEntries: readonly LeaderboardEntry[];
  cloudEntries?: readonly LeaderboardEntry[];
  profile: UserProfile;
  profiles: readonly UserProfile[];
  currentUserPoints: number;
  completedModulesCount: number;
  sortBy: LeaderboardSortBy;
  getSkillMetrics?: (entry: LeaderboardEntry) => TableSkillSortMetrics;
}): LeaderboardEntry[] {
  const {
    initialEntries,
    cloudEntries = [],
    profile,
    profiles,
    currentUserPoints,
    completedModulesCount,
    sortBy,
    getSkillMetrics,
  } = params;

  const isCurrentStudent = isStudentProfileRecord(profile);

  const userEntry: LeaderboardEntry | null = isCurrentStudent
    ? {
        id: profile.id || 'current_user',
        studentName: profile.name || 'ผู้เรียนปัจจุบัน',
        nickname: sanitizeStudentNickname(profile.name, profile.nickname),
        studentId: profile.studentId || '-',
        avatarColor: 'bg-indigo-600',
        avatarEmoji: profile.avatarEmoji || '🐱',
        grade: profile.grade || 'ประถมศึกษาปีที่ 4/1',
        school: profile.school || 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: profile.enrolledClassroomCode || 'COD-2026',
        badgeTitle:
          profile.selectedTitle ||
          (completedModulesCount >= 3 ? 'ระดับผู้เชี่ยวชาญ (Master)' : 'กำลังพัฒนาฝีมือ (Rising Star)'),
        points: Math.max(0, Math.round(currentUserPoints || 0)),
        completedModules: Math.max(0, Math.min(4, Math.round(completedModulesCount || 0))),
        streakDays: Math.max(1, Math.round(profile.streakDays || 1)),
        isCurrentUser: true,
      }
    : null;

  const currentUserKey = userEntry
    ? normalizeIdentityKey({
        id: profile.id,
        studentId: profile.studentId,
        contactEmail: profile.contactEmail,
        studentName: profile.name,
      })
    : '';
  const currentUserNameToken = isCurrentStudent ? normalizeNameToken(profile.name) : '';

  const mergedMap = new Map<string, LeaderboardEntry>();

  for (const entry of initialEntries) {
    const key = normalizeIdentityKey({
      id: entry.id,
      studentId: entry.studentId,
      studentName: entry.studentName,
    });
    mergedMap.set(key, {
      ...entry,
      points: Math.max(0, Math.round(entry.points || 0)),
      completedModules: Math.max(0, Math.min(4, Math.round(entry.completedModules || 0))),
    });
  }

  for (const entry of cloudEntries) {
    if (!entry.studentName || !entry.studentName.trim()) continue;
    if (
      isCurrentStudent &&
      (entry.isCurrentUser ||
        entry.id === profile.id ||
        (currentUserNameToken && normalizeNameToken(entry.studentName) === currentUserNameToken))
    ) {
      continue;
    }

    const existingKey = findMatchingEntryKey(mergedMap, {
      id: entry.id,
      studentId: entry.studentId,
      studentName: entry.studentName,
    });
    const normalizedCloud: LeaderboardEntry = {
      ...entry,
      nickname: sanitizeStudentNickname(entry.studentName, entry.nickname),
      points: Math.max(0, Math.round(entry.points || 0)),
      completedModules: Math.max(0, Math.min(4, Math.round(entry.completedModules || 0))),
      streakDays: Math.max(1, Math.round(entry.streakDays || 1)),
      isCurrentUser: false,
    };

    if (existingKey) {
      const existing = mergedMap.get(existingKey)!;
      const mergedCompleted = Math.max(existing.completedModules, normalizedCloud.completedModules);
      const mergedSkillScores = resolveMergedSkillScores(
        normalizedCloud.skillScores,
        existing.skillScores,
        mergedCompleted
      );
      mergedMap.set(existingKey, {
        ...existing,
        ...normalizedCloud,
        studentId:
          existing.studentId && existing.studentId !== '-'
            ? existing.studentId
            : normalizedCloud.studentId,
        points: Math.max(existing.points, normalizedCloud.points),
        completedModules: mergedCompleted,
        streakDays: Math.max(existing.streakDays || 1, normalizedCloud.streakDays || 1),
        skillScores: mergedSkillScores,
      });
    } else {
      const key = normalizeIdentityKey({
        id: entry.id,
        studentId: entry.studentId,
        studentName: entry.studentName,
      });
      mergedMap.set(key, {
        ...normalizedCloud,
        skillScores: resolveMergedSkillScores(
          normalizedCloud.skillScores,
          undefined,
          normalizedCloud.completedModules
        ),
      });
    }
  }

  for (const p of profiles) {
    if (!isStudentProfileRecord(p)) continue;
    const key = normalizeIdentityKey({
      id: p.id,
      studentId: p.studentId,
      contactEmail: p.contactEmail,
      studentName: p.name,
    });

    // Skip duplicate profile entry for the active user so live points take precedence
    if (
      isCurrentStudent &&
      (p.id === profile.id ||
        (currentUserKey && key === currentUserKey) ||
        (currentUserNameToken && normalizeNameToken(p.name) === currentUserNameToken))
    ) {
      continue;
    }

    const realPoints =
      typeof p.points === 'number' && Number.isFinite(p.points)
        ? Math.max(0, Math.round(p.points))
        : 0;
    const realModules =
      typeof p.completedModulesCount === 'number' && Number.isFinite(p.completedModulesCount)
        ? Math.max(0, Math.min(4, Math.round(p.completedModulesCount)))
        : 0;

    const sheetEntry: LeaderboardEntry = {
      id: p.id,
      studentName: p.name,
      nickname: sanitizeStudentNickname(p.name, p.nickname),
      studentId: p.studentId || '-',
      avatarColor:
        p.themeColor === 'amber'
          ? 'bg-amber-500'
          : p.themeColor === 'emerald'
          ? 'bg-emerald-500'
          : 'bg-indigo-500',
      avatarEmoji: p.avatarEmoji || '🤖',
      grade: p.grade || 'ประถมศึกษาปีที่ 4/1',
      school: p.school || 'โรงเรียนอนุบาลนราธิวาส',
      classroomCode: p.enrolledClassroomCode || 'COD-2026',
      badgeTitle: p.selectedTitle || 'นักคิดสร้างสรรค์',
      points: realPoints,
      completedModules: realModules,
      streakDays: Math.max(1, Math.round(p.streakDays || 1)),
      isCurrentUser: false,
    };

    const existingKey = findMatchingEntryKey(mergedMap, {
      id: p.id,
      studentId: p.studentId,
      studentName: p.name,
    });
    if (existingKey && existingKey !== key) {
      const existing = mergedMap.get(existingKey)!;
      const mergedCompleted = Math.max(existing.completedModules, sheetEntry.completedModules);
      const mergedSkillScores = resolveMergedSkillScores(
        existing.skillScores,
        sheetEntry.skillScores,
        mergedCompleted
      );
      mergedMap.set(existingKey, {
        ...existing,
        ...sheetEntry,
        id: existing.id,
        points: Math.max(existing.points, sheetEntry.points),
        completedModules: mergedCompleted,
        streakDays: Math.max(existing.streakDays || 1, sheetEntry.streakDays || 1),
        skillScores: mergedSkillScores,
      });
    } else {
      mergedMap.set(key, sheetEntry);
    }
  }

  if (userEntry) {
    if (currentUserNameToken) {
      for (const [k, existing] of Array.from(mergedMap.entries())) {
        if (normalizeNameToken(existing.studentName) === currentUserNameToken) {
          mergedMap.delete(k);
        }
      }
    }
    mergedMap.set(currentUserKey || userEntry.id, userEntry);
  }

  const list = Array.from(mergedMap.values());
  return rankLeaderboardEntries(list, { sortBy, getSkillMetrics });
}

export function filterAndRankLeaderboardEntries(
  allEntries: readonly LeaderboardEntry[],
  filters: {
    selectedGrade: LeaderboardGradeFilter;
    selectedClassroomCode: string;
    filterPeriod: LeaderboardPeriodFilter;
    searchQuery: string;
    currentUserGrade?: string;
    currentUserSchool?: string;
  }
): LeaderboardEntry[] {
  const {
    selectedGrade,
    selectedClassroomCode,
    filterPeriod,
    searchQuery,
    currentUserGrade,
    currentUserSchool,
  } = filters;

  const targetGradeToken = normalizeGradeToken(currentUserGrade);
  const targetSchool = (currentUserSchool || '').trim().toLowerCase();
  const hasSpecificRoom = Boolean(
    targetGradeToken && !targetGradeToken.includes('4-6') && !targetGradeToken.includes('กลุ่มสาระ')
  );

  return allEntries
    .filter((item) => {
      if (selectedGrade !== 'all') {
        if (normalizeGradeBucket(item.grade) !== selectedGrade) {
          return false;
        }
      }

      if (selectedClassroomCode !== 'all') {
        if ((item.classroomCode || '').toUpperCase() !== selectedClassroomCode.toUpperCase()) {
          return false;
        }
      }

      if (filterPeriod === 'weekly') {
        if ((item.streakDays || 0) < 2 && !item.isCurrentUser) {
          return false;
        }
      } else if (filterPeriod === 'school') {
        if (hasSpecificRoom) {
          if (normalizeGradeToken(item.grade) !== targetGradeToken && !item.isCurrentUser) {
            return false;
          }
        } else if (targetSchool) {
          if ((item.school || '').trim().toLowerCase() !== targetSchool && !item.isCurrentUser) {
            return false;
          }
        }
      }

      if (searchQuery.trim()) {
        const matched = matchesFlexibleSearch(
          searchQuery,
          [item.studentName, item.nickname, item.studentId, item.school, item.classroomCode],
          [item.grade]
        );
        if (!matched) {
          return false;
        }
      }

      return true;
    })
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

export function computePointsGapToTop3(params: {
  userRank: number | null;
  top3: LeaderboardEntry | undefined;
  currentUserPoints: number;
  sortBy: LeaderboardSortBy;
}): number | null {
  const { userRank, top3, currentUserPoints, sortBy } = params;
  if (userRank === null || userRank <= 3 || !top3 || sortBy !== 'points') {
    return null;
  }
  const diff = top3.points - currentUserPoints;
  if (diff < 0) return null;
  return diff + 1;
}

function hasPositiveSkillScores(skillScores?: LeaderboardEntry['skillScores']): boolean {
  if (!skillScores) return false;
  return (
    skillScores.safety > 0 ||
    skillScores.thinking > 0 ||
    skillScores.codingLab > 0 ||
    skillScores.showcase > 0
  );
}

function resolveMergedSkillScores(
  primary: LeaderboardEntry['skillScores'],
  secondary: LeaderboardEntry['skillScores'],
  mergedCompletedModules: number
): LeaderboardEntry['skillScores'] {
  if (hasPositiveSkillScores(primary)) return primary;
  if (hasPositiveSkillScores(secondary)) return secondary;
  if (mergedCompletedModules > 0) return undefined;
  return primary ?? secondary;
}

export const LEADERBOARD_PAGE_SIZE = 20;

export interface PaginatedLeaderboardResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateLeaderboardEntries<T>(
  entries: readonly T[],
  requestedPage: number,
  pageSize = LEADERBOARD_PAGE_SIZE
): PaginatedLeaderboardResult<T> {
  const safePageSize = Math.max(1, Math.round(pageSize));
  const totalItems = entries.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const page = Math.max(1, Math.min(totalPages, Math.round(requestedPage || 1)));
  const startOffset = (page - 1) * safePageSize;
  const items = entries.slice(startOffset, startOffset + safePageSize);
  const startIndex = totalItems === 0 ? 0 : startOffset + 1;
  const endIndex = totalItems === 0 ? 0 : Math.min(totalItems, startOffset + items.length);

  return {
    items,
    page,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}

export function buildPaginationItems(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const safeCurrent = Math.max(1, Math.min(totalPages, currentPage));
  const pages: Array<number | 'ellipsis'> = [1];

  let windowStart = Math.max(2, safeCurrent - 1);
  let windowEnd = Math.min(totalPages - 1, safeCurrent + 1);

  if (safeCurrent <= 3) {
    windowStart = 2;
    windowEnd = 4;
  } else if (safeCurrent >= totalPages - 2) {
    windowStart = totalPages - 3;
    windowEnd = totalPages - 1;
  }

  if (windowStart > 2) {
    pages.push('ellipsis');
  }

  for (let p = windowStart; p <= windowEnd; p++) {
    pages.push(p);
  }

  if (windowEnd < totalPages - 1) {
    pages.push('ellipsis');
  }

  pages.push(totalPages);
  return pages;
}

export function parseGradeSortKey(grade: string | undefined | null): number {
  const parsed = parseThaiGradeAndRoom(grade);
  if (parsed.gradeBucket === 'other') {
    return 9999;
  }
  const gradeNum =
    parsed.gradeBucket === 'p4' ? 4 : parsed.gradeBucket === 'p5' ? 5 : 6;
  const roomPart = parsed.room.split('/')[1];
  const roomNum = Number.parseInt(roomPart || '1', 10);
  const safeRoom = Number.isFinite(roomNum) && roomNum > 0 ? roomNum : 1;
  return gradeNum * 100 + safeRoom;
}

export interface TableSkillSortMetrics {
  average: number;
  strongestScore: number;
}

function getFallbackSkillAverage(entry: LeaderboardEntry): number {
  const s = entry.skillScores;
  if (!s) return 0;
  const sum =
    (Number.isFinite(s.safety) ? Math.max(0, s.safety) : 0) +
    (Number.isFinite(s.thinking) ? Math.max(0, s.thinking) : 0) +
    (Number.isFinite(s.codingLab) ? Math.max(0, s.codingLab) : 0) +
    (Number.isFinite(s.showcase) ? Math.max(0, s.showcase) : 0);
  return Math.round(sum / 4);
}

/**
 * Ranks leaderboard entries according to the active ranking criterion and assigns 1-based `rank`.
 * For `'skills'` (default): prioritizes 4-competency evaluation (ว 4.2 สสวท.) first,
 * then cumulative points (คะแนนสะสม) as the secondary tie-breaker.
 */
export function rankLeaderboardEntries<T extends LeaderboardEntry>(
  entries: readonly T[],
  options: {
    sortBy: LeaderboardSortBy;
    getSkillMetrics?: (entry: T) => TableSkillSortMetrics;
  }
): T[] {
  const { sortBy, getSkillMetrics } = options;
  const resolveAvg = (entry: T): number =>
    getSkillMetrics ? getSkillMetrics(entry).average : getFallbackSkillAverage(entry);

  return [...entries]
    .sort((a, b) => {
      if (sortBy === 'skills') {
        const avgDiff = resolveAvg(b) - resolveAvg(a);
        if (avgDiff !== 0) return avgDiff;
        return (
          b.points - a.points ||
          b.completedModules - a.completedModules ||
          (b.streakDays || 0) - (a.streakDays || 0) ||
          a.studentName.localeCompare(b.studentName, 'th')
        );
      }
      if (sortBy === 'streak') {
        return (
          (b.streakDays || 0) - (a.streakDays || 0) ||
          resolveAvg(b) - resolveAvg(a) ||
          b.points - a.points ||
          b.completedModules - a.completedModules ||
          a.studentName.localeCompare(b.studentName, 'th')
        );
      }
      if (sortBy === 'modules') {
        return (
          b.completedModules - a.completedModules ||
          resolveAvg(b) - resolveAvg(a) ||
          b.points - a.points ||
          (b.streakDays || 0) - (a.streakDays || 0) ||
          a.studentName.localeCompare(b.studentName, 'th')
        );
      }
      return (
        b.points - a.points ||
        resolveAvg(b) - resolveAvg(a) ||
        b.completedModules - a.completedModules ||
        (b.streakDays || 0) - (a.streakDays || 0) ||
        a.studentName.localeCompare(b.studentName, 'th')
      );
    })
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));
}

export function sortLeaderboardTableEntries<T extends LeaderboardEntry>(
  entries: readonly T[],
  options: {
    field: LeaderboardTableSortField;
    direction: LeaderboardSortDirection;
    getSkillMetrics?: (entry: T) => TableSkillSortMetrics;
  }
): T[] {
  const { field, direction, getSkillMetrics } = options;
  const dir = direction === 'asc' ? 1 : -1;
  const resolveAvg = (entry: T): number =>
    getSkillMetrics ? getSkillMetrics(entry).average : getFallbackSkillAverage(entry);

  return [...entries].sort((a, b) => {
    if (field === 'skills') {
      const aMetrics = getSkillMetrics?.(a) ?? { average: getFallbackSkillAverage(a), strongestScore: 0 };
      const bMetrics = getSkillMetrics?.(b) ?? { average: getFallbackSkillAverage(b), strongestScore: 0 };
      const avgDiff = (aMetrics.average - bMetrics.average) * dir;
      if (avgDiff !== 0) return avgDiff;
      const ptsDiff = (a.points - b.points) * dir;
      if (ptsDiff !== 0) return ptsDiff;
      const strongestDiff = (aMetrics.strongestScore - bMetrics.strongestScore) * dir;
      if (strongestDiff !== 0) return strongestDiff;
      return (
        b.completedModules - a.completedModules ||
        (b.streakDays || 0) - (a.streakDays || 0) ||
        a.studentName.localeCompare(b.studentName, 'th')
      );
    }

    if (field === 'grade') {
      const gradeDiff = (parseGradeSortKey(a.grade) - parseGradeSortKey(b.grade)) * dir;
      if (gradeDiff !== 0) return gradeDiff;
      return (
        resolveAvg(b) - resolveAvg(a) ||
        b.points - a.points ||
        b.completedModules - a.completedModules ||
        a.studentName.localeCompare(b.studentName, 'th')
      );
    }

    if (field === 'modules') {
      const modDiff = (a.completedModules - b.completedModules) * dir;
      if (modDiff !== 0) return modDiff;
      return (
        resolveAvg(b) - resolveAvg(a) ||
        b.points - a.points ||
        (b.streakDays || 0) - (a.streakDays || 0) ||
        a.studentName.localeCompare(b.studentName, 'th')
      );
    }

    if (field === 'streak') {
      const streakDiff = ((a.streakDays || 0) - (b.streakDays || 0)) * dir;
      if (streakDiff !== 0) return streakDiff;
      return (
        resolveAvg(b) - resolveAvg(a) ||
        b.points - a.points ||
        b.completedModules - a.completedModules ||
        a.studentName.localeCompare(b.studentName, 'th')
      );
    }

    // Default: points
    const ptsDiff = (a.points - b.points) * dir;
    if (ptsDiff !== 0) return ptsDiff;
    return (
      resolveAvg(b) - resolveAvg(a) ||
      b.completedModules - a.completedModules ||
      (b.streakDays || 0) - (a.streakDays || 0) ||
      a.studentName.localeCompare(b.studentName, 'th')
    );
  });
}


