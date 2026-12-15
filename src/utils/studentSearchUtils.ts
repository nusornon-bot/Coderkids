/**
 * Shared Thai-aware grade/room parsing, search normalization, and statistics helpers.
 * Used consistently across ปพ.5, ศูนย์คุณครู ว 4.2, สถิติชั้นเรียน, โครงการ Coder Kids,
 * ทำเนียบจัดอันดับ (Leaderboard), จัดการโปรไฟล์, และระบบอื่นๆ
 */

const THAI_DIGITS_MAP: Record<string, string> = {
  '๐': '0',
  '๑': '1',
  '๒': '2',
  '๓': '3',
  '๔': '4',
  '๕': '5',
  '๖': '6',
  '๗': '7',
  '๘': '8',
  '๙': '9',
};

/**
 * Converts Thai numerals (๐-๙) to Arabic numerals (0-9) and normalizes whitespace/case.
 */
export function normalizeThaiSearchText(input: string | number | null | undefined): string {
  const raw = String(input ?? '');
  const withArabicDigits = raw.replace(/[๐-๙]/g, (ch) => THAI_DIGITS_MAP[ch] ?? ch);
  return withArabicDigits
    .toLowerCase()
    .replace(/ประถมศึกษาปีที่\s*/g, 'ป.')
    .replace(/ประถม\s*/g, 'ป.')
    .replace(/ป\s*\.\s*/g, 'ป.')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedGradeAndRoom {
  gradeLevelTag: 'ป.4' | 'ป.5' | 'ป.6';
  gradeBucket: 'p4' | 'p5' | 'p6' | 'other';
  room: string;
  fullGradeText: string;
}

/**
 * Accurately parses Thai elementary grade & room strings without confusing room numbers
 * (e.g., "ป.4/5" -> gradeLevelTag "ป.4", room "4/5", NOT "ป.5"!).
 * Supports: "ป.4/2", "4/2", "4-2", "ประถมศึกษาปีที่ 4 ห้อง 2", "ป. 5 / 6", "๔/๒", "ป.6"
 */
export function parseThaiGradeAndRoom(rawGrade?: string | null): ParsedGradeAndRoom {
  const normalized = normalizeThaiSearchText(rawGrade);

  // 1) Explicit grade/room pair: "4/2", "ป.4/5", "5-6", "6 ห้อง 2", "4 ห้อง 5"
  const pairMatch = normalized.match(/(?:ป\.?|p\.?\s*)?([456])\s*(?:\/|-|ห้อง\s*)(\d{1,2})/);
  if (pairMatch) {
    const gradeNum = pairMatch[1] as '4' | '5' | '6';
    const roomNum = String(parseInt(pairMatch[2], 10) || 1);
    const gradeLevelTag = `ป.${gradeNum}` as 'ป.4' | 'ป.5' | 'ป.6';
    const gradeBucket = `p${gradeNum}` as 'p4' | 'p5' | 'p6';
    const room = `${gradeNum}/${roomNum}`;
    return {
      gradeLevelTag,
      gradeBucket,
      room,
      fullGradeText: `ป.${room}`,
    };
  }

  // 2) Grade prefix without explicit room: "ป.6", "ป.5", "ป.4", "p6", "ชั้น 5"
  const prefixMatch = normalized.match(/(?:ป\.?|p\.?|ชั้น\s*)([456])(?:\b|[^\d]|$)/);
  if (prefixMatch) {
    const gradeNum = prefixMatch[1] as '4' | '5' | '6';
    const gradeLevelTag = `ป.${gradeNum}` as 'ป.4' | 'ป.5' | 'ป.6';
    const gradeBucket = `p${gradeNum}` as 'p4' | 'p5' | 'p6';
    const room = `${gradeNum}/1`;
    return {
      gradeLevelTag,
      gradeBucket,
      room,
      fullGradeText: `ป.${room}`,
    };
  }

  // 3) Standalone single grade digit (avoid matching range like "4-6" or "4–6")
  const isRange = /4\s*[-–—]\s*6/.test(normalized);
  if (!isRange) {
    const standaloneMatch = normalized.match(/(?:^|\s)([456])(?:\s|$)/);
    if (standaloneMatch) {
      const gradeNum = standaloneMatch[1] as '4' | '5' | '6';
      const gradeLevelTag = `ป.${gradeNum}` as 'ป.4' | 'ป.5' | 'ป.6';
      const gradeBucket = `p${gradeNum}` as 'p4' | 'p5' | 'p6';
      const room = `${gradeNum}/1`;
      return {
        gradeLevelTag,
        gradeBucket,
        room,
        fullGradeText: `ป.${room}`,
      };
    }
  }

  // Fallback default for unparseable/generic labels
  return {
    gradeLevelTag: 'ป.4',
    gradeBucket: 'other',
    room: '4/1',
    fullGradeText: 'ป.4/1',
  };
}

/**
 * Builds canonical searchable tokens for any grade string so queries like
 * "4/2", "ป.4/2", "4-2", "ห้อง 2", "ป.4", "ประถมศึกษาปีที่ 4/2" all match reliably.
 */
function expandThaiTitleVariants(text: string): string {
  const norm = normalizeThaiSearchText(text);
  if (!norm) return '';
  const canonical = norm
    .replace(/เด็กชาย\s*/g, 'ด.ช. ')
    .replace(/ด\s*\.\s*ช\s*\.\s*/g, 'ด.ช. ')
    .replace(/เด็กหญิง\s*/g, 'ด.ญ. ')
    .replace(/ด\s*\.\s*ญ\s*\.\s*/g, 'ด.ญ. ')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = canonical.replace(/(ด\.ช\.|ด\.ญ\.)\s+/g, '$1');
  return canonical === norm ? norm : `${norm} ${canonical} ${compact}`;
}

export function buildGradeSearchVariants(rawGrade?: string | null): string {
  const raw = String(rawGrade || '').trim();
  if (!raw) return '';
  const norm = normalizeThaiSearchText(raw);
  const parsed = parseThaiGradeAndRoom(raw);
  if (parsed.gradeBucket === 'other') {
    const anyGradePair = norm.match(/(?:ป\.?|p\.?\s*)?([1-6])\s*(?:\/|-|ห้อง\s*)(\d{1,2})/);
    if (anyGradePair) {
      const gNum = anyGradePair[1];
      const rNum = String(parseInt(anyGradePair[2], 10) || 1);
      return [
        norm,
        `ป.${gNum}/${rNum}`,
        `${gNum}/${rNum}`,
        `${gNum}-${rNum}`,
        `ป.${gNum}-${rNum}`,
        `ห้อง ${rNum}`,
        `ห้อง${rNum}`,
      ].join(' ');
    }
    return norm;
  }
  const [gNum, rNum] = parsed.room.split('/');
  return [
    norm,
    parsed.fullGradeText.toLowerCase(), // ป.4/2
    parsed.room, // 4/2
    `${gNum}-${rNum}`, // 4-2
    `ป.${gNum}-${rNum}`, // ป.4-2
    `ป.${gNum} ห้อง ${rNum}`, // ป.4 ห้อง 2
    `ห้อง ${rNum}`, // ห้อง 2
    `ห้อง${rNum}`, // ห้อง2
    `p${gNum}/${rNum}`,
    `p.${gNum}/${rNum}`,
  ].join(' ');
}

/**
 * Multi-token Thai-aware search matcher.
 * Every whitespace-separated token in `query` must match somewhere in the combined fields
 * (supporting Thai digits, flexible room notation like "4/2" / "ป.4/2" / "4-2" / "ห้อง 2",
 * and Thai student title aliases like "ด.ช." <-> "เด็กชาย", "ด.ญ." <-> "เด็กหญิง").
 */
export function matchesFlexibleSearch(
  query: string,
  fields: Array<string | number | null | undefined>,
  gradeFields: Array<string | null | undefined> = []
): boolean {
  const normQuery = normalizeThaiSearchText(query);
  if (!normQuery) return true;

  const haystackParts: string[] = [];
  for (const f of fields) {
    if (f !== null && f !== undefined && String(f).trim() !== '') {
      haystackParts.push(expandThaiTitleVariants(String(f)));
    }
  }
  for (const gf of gradeFields) {
    if (gf && gf.trim() !== '') {
      haystackParts.push(buildGradeSearchVariants(gf));
    }
  }

  const haystack = haystackParts.join(' ');
  const normalizedQueryWithTitles = normQuery
    .replace(/เด็กชาย\s*/g, 'ด.ช. ')
    .replace(/ด\s*\.\s*ช\s*\.\s*/g, 'ด.ช. ')
    .replace(/เด็กหญิง\s*/g, 'ด.ญ. ')
    .replace(/ด\s*\.\s*ญ\s*\.\s*/g, 'ด.ญ. ')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = normalizedQueryWithTitles.split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    if (haystack.includes(token)) return true;
    // Also allow hyphenated room query like "4-2" or "2-1" to match "4/2" or "2/1"
    if (/^[1-6]-\d{1,2}$/.test(token)) {
      return haystack.includes(token.replace('-', '/'));
    }
    return false;
  });
}

/**
 * Sorts room strings naturally (e.g. "ป.4/1", "ป.4/2", ..., "ป.4/10", "ป.5/1").
 */
export function sortThaiRoomLabels(rooms: readonly string[]): string[] {
  return [...rooms].sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
}

export interface PorPor5AggregateStats {
  count: number;
  averageScore: number;
  passedCount: number;
  passRate: number;
  avgRubricScore: string;
  countGrade4: number;
  countGrade35: number;
  countGrade2to3: number;
  countGrade1: number;
  pctGrade4: number;
  pctGrade35: number;
  pctGrade2to3: number;
  pctGrade1: number;
  avgPdpaPct: number;
  avgLogicPct: number;
  avgCodingPct: number;
  avgShowcasePct: number;
}

/**
 * Computes consistent, accurate PorPor5 statistics strictly from the provided student list.
 * Never falls back to an unfiltered list when `records` is empty (returns all zeros).
 */
export function computePorPor5AggregateStats(
  records: ReadonlyArray<{
    totalScore: number;
    rubricAvg: number;
    status: string;
    pdpaScore: number;
    logicScore: number;
    codingScore: number;
    showcaseScore: number;
  }>
): PorPor5AggregateStats {
  const count = records.length;
  if (count === 0) {
    return {
      count: 0,
      averageScore: 0,
      passedCount: 0,
      passRate: 0,
      avgRubricScore: '0.00',
      countGrade4: 0,
      countGrade35: 0,
      countGrade2to3: 0,
      countGrade1: 0,
      pctGrade4: 0,
      pctGrade35: 0,
      pctGrade2to3: 0,
      pctGrade1: 0,
      avgPdpaPct: 0,
      avgLogicPct: 0,
      avgCodingPct: 0,
      avgShowcasePct: 0,
    };
  }

  const totalScoreSum = records.reduce((acc, s) => acc + (Number(s.totalScore) || 0), 0);
  const rubricSum = records.reduce((acc, s) => acc + (Number(s.rubricAvg) || 0), 0);
  const passedCount = records.filter((s) => s.status === 'ผ่านเกณฑ์').length;

  const countGrade4 = records.filter((s) => s.totalScore >= 80).length;
  const countGrade35 = records.filter((s) => s.totalScore >= 75 && s.totalScore < 80).length;
  const countGrade2to3 = records.filter((s) => s.totalScore >= 50 && s.totalScore < 75).length;
  const countGrade1 = records.filter((s) => s.totalScore < 50).length;

  const pdpaSum = records.reduce((acc, s) => acc + (Number(s.pdpaScore) || 0), 0);
  const logicSum = records.reduce((acc, s) => acc + (Number(s.logicScore) || 0), 0);
  const codingSum = records.reduce((acc, s) => acc + (Number(s.codingScore) || 0), 0);
  const showcaseSum = records.reduce((acc, s) => acc + (Number(s.showcaseScore) || 0), 0);

  return {
    count,
    averageScore: Math.round(totalScoreSum / count),
    passedCount,
    passRate: Math.round((passedCount / count) * 100),
    avgRubricScore: (rubricSum / count).toFixed(2),
    countGrade4,
    countGrade35,
    countGrade2to3,
    countGrade1,
    pctGrade4: Math.round((countGrade4 / count) * 100),
    pctGrade35: Math.round((countGrade35 / count) * 100),
    pctGrade2to3: Math.round((countGrade2to3 / count) * 100),
    pctGrade1: Math.round((countGrade1 / count) * 100),
    avgPdpaPct: Math.round((pdpaSum / (count * 25)) * 100),
    avgLogicPct: Math.round((logicSum / (count * 25)) * 100),
    avgCodingPct: Math.round((codingSum / (count * 30)) * 100),
    avgShowcasePct: Math.round((showcaseSum / (count * 20)) * 100),
  };
}

/**
 * Returns an honest Thai competency quality label & color tone for a percentage score.
 */
export function getCompetencyQualityMeta(
  percent: number,
  studentCount: number
): { label: string; colorClass: string } {
  if (studentCount <= 0) {
    return { label: 'ไม่มีข้อมูล', colorClass: 'text-slate-400 dark:text-slate-500' };
  }
  if (percent >= 80) {
    return { label: 'ดีเยี่ยม', colorClass: 'text-emerald-600 dark:text-emerald-400' };
  }
  if (percent >= 70) {
    return { label: 'ดี', colorClass: 'text-indigo-600 dark:text-indigo-400' };
  }
  if (percent >= 50) {
    return { label: 'ผ่านเกณฑ์', colorClass: 'text-amber-600 dark:text-amber-400' };
  }
  return { label: 'ควรปรับปรุง', colorClass: 'text-rose-600 dark:text-rose-400' };
}

const THAI_FORMAL_TITLE_PREFIX_RE = /^(?:เด็กชาย|เด็กหญิง|ด\s*\.\s*ช\s*\.|ด\s*\.\s*ญ\s*\.|นาย|นางสาว|น\s*\.\s*ส\s*\.|นาง)\s*/i;

/**
 * Strips redundant auto-generated nicknames (e.g. "เด็กชายนรบดี", "ด.ช.มูฮัมหมัดนาซรี",
 * exact duplicate of the student's formal first/full name, numeric student IDs, or placeholder text)
 * while preserving genuine nicknames such as "ภีม", "ภัทร", or "ดา".
 */
export function sanitizeStudentNickname(
  fullName: string | null | undefined,
  rawNickname: string | null | undefined
): string {
  const nick = String(rawNickname ?? '').trim();
  if (!nick) return '';

  // Placeholder or pure numeric student ID (e.g. "11858" or "ผู้เรียนปัจจุบัน")
  if (nick === 'ผู้เรียนปัจจุบัน' || /^\d+$/.test(nick)) {
    return '';
  }

  // Real nicknames never begin with Thai formal prefixes like "เด็กชาย", "เด็กหญิง", "ด.ช.", "ด.ญ."
  if (THAI_FORMAL_TITLE_PREFIX_RE.test(nick)) {
    return '';
  }

  const cleanFull = String(fullName ?? '')
    .trim()
    .replace(THAI_FORMAL_TITLE_PREFIX_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanFull) return nick;

  const compactNick = nick.replace(/\s+/g, '').toLowerCase();
  const compactFull = cleanFull.replace(/\s+/g, '').toLowerCase();
  const firstName = (cleanFull.split(' ')[0] || '').toLowerCase();

  if (compactNick === compactFull || (firstName && compactNick === firstName)) {
    return '';
  }

  return nick;
}

/**
 * Formats a student's display name with optional nickname in parentheses,
 * automatically omitting redundant/duplicate nicknames.
 */
export function formatStudentDisplayName(
  fullName: string | null | undefined,
  rawNickname?: string | null | undefined
): string {
  const cleanName = String(fullName ?? '').trim();
  const safeNick = sanitizeStudentNickname(cleanName, rawNickname);
  if (!cleanName) return safeNick;
  return safeNick ? `${cleanName} (${safeNick})` : cleanName;
}

