import type { LeaderboardEntry, ShowcaseProject } from '../types/index.ts';
import type { LocalExamAttemptRecord } from './examHistoryStore.ts';
import type { PorPor5StudentRecord } from './porPor5SyncStore.ts';

export type CompetencyKey = 'safety' | 'thinking' | 'codingLab' | 'showcase';

export interface CompetencyScoresMap {
  safety: number;
  thinking: number;
  codingLab: number;
  showcase: number;
}

export interface ModuleProgressFlags {
  safety?: boolean;
  thinking?: boolean;
  codingLab?: boolean;
  showcase?: boolean;
}

export interface GradedHomeworkEvidence {
  id: string;
  topic: string;
  title: string;
  gradeScore: number;
}

export type CompetencyAssessmentSource = 'telemetry' | 'porpor5' | 'cloud' | 'summary';

export interface EvaluatedCompetencies extends CompetencyScoresMap {
  average: number;
  source: CompetencyAssessmentSource;
  sourceLabel: string;
  isEstimated: boolean;
  matchedShowcaseCount: number;
}

function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function normalizeStudentMatchName(rawName?: string): string {
  return String(rawName || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว|น\.ส\.)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function filterShowcaseProjectsForStudent(
  showcaseProjects: readonly ShowcaseProject[] | undefined,
  studentName?: string
): ShowcaseProject[] {
  if (!Array.isArray(showcaseProjects) || showcaseProjects.length === 0) return [];
  const target = normalizeStudentMatchName(studentName);
  if (!target) return [];

  return showcaseProjects.filter((proj) => {
    const projName = normalizeStudentMatchName(proj?.studentName);
    if (!projName) return false;
    return projName === target;
  });
}

export function extractDomainExamPercents(exams: readonly LocalExamAttemptRecord[]): {
  pdpa: number | null;
  logic: number | null;
  coding: number | null;
  showcase: number | null;
  general: number | null;
} {
  const buckets = {
    pdpa: [] as number[],
    logic: [] as number[],
    coding: [] as number[],
    showcase: [] as number[],
    general: [] as number[],
  };

  for (const exam of exams) {
    if (!exam) continue;
    const pctVal = Math.max(0, Math.min(100, Number(exam.percent) || 0));
    let matchedIndicator = false;

    for (const rawItem of exam.indicatorSummary || []) {
      const match = String(rawItem || '').match(/(?:\/|ป\.\d\/)([1-4])\s*[:=]\s*(\d+(?:\.\d+)?)/);
      if (!match) continue;
      const indNum = Number(match[1]);
      const indPct = Math.max(0, Math.min(100, Number(match[2]) || 0));
      if (indNum === 1) buckets.logic.push(indPct);
      else if (indNum === 2) buckets.coding.push(indPct);
      else if (indNum === 3) buckets.showcase.push(indPct);
      else if (indNum === 4) buckets.pdpa.push(indPct);
      matchedIndicator = true;
    }

    if (!matchedIndicator) {
      const title = (exam.title || '').toLowerCase();
      if (/pdpa|ปลอดภัย|พลเมืองดิจิทัล|ไซเบอร์|มารยาท/.test(title)) {
        buckets.pdpa.push(pctVal);
      } else if (/คิดเชิงคำนวณ|ผังงาน|ตรรกะ|อัลกอริทึม/.test(title)) {
        buckets.logic.push(pctVal);
      } else if (/scratch|micro:?bit|coding|โค้ด|โปรแกรม/.test(title)) {
        buckets.coding.push(pctVal);
      } else if (/โครงงาน|นำเสนอ|สืบค้น|showcase/.test(title)) {
        buckets.showcase.push(pctVal);
      } else {
        buckets.general.push(pctVal);
      }
    }
  }

  const avg = (arr: number[]): number | null =>
    arr.length > 0 ? arr.reduce((sum, n) => sum + n, 0) / arr.length : null;

  return {
    pdpa: avg(buckets.pdpa),
    logic: avg(buckets.logic),
    coding: avg(buckets.coding),
    showcase: avg(buckets.showcase),
    general: avg(buckets.general),
  };
}

export function extractDomainHomeworkPercents(homeworkList: readonly GradedHomeworkEvidence[]): {
  pdpa: number | null;
  logic: number | null;
  coding: number | null;
  showcase: number | null;
  general: number | null;
} {
  const buckets = {
    pdpa: [] as number[],
    logic: [] as number[],
    coding: [] as number[],
    showcase: [] as number[],
    general: [] as number[],
  };

  for (const hw of homeworkList) {
    if (!hw || !(Number(hw.gradeScore) > 0)) continue;
    const pct = Math.max(0, Math.min(100, Math.round((Number(hw.gradeScore) / 5) * 100)));
    const text = `${hw.topic || ''} ${hw.title || ''}`.toLowerCase();
    if (/pdpa|ปลอดภัย|พลเมืองดิจิทัล|ไซเบอร์|มารยาท/.test(text)) {
      buckets.pdpa.push(pct);
    } else if (/ผังงาน|flowchart|unplugged|คิดเชิงคำนวณ|ตรรกะ|อัลกอริทึม|binary|เลขฐานสอง/.test(text)) {
      buckets.logic.push(pct);
    } else if (/scratch|micro:?bit|python|javascript|coding|โค้ด|โปรแกรม|ai|machine learning|music/.test(text)) {
      buckets.coding.push(pct);
    } else if (/โครงงาน|stem|5e|canvas|นำเสนอ|วิเคราะห์ข้อมูล|csv|iot data|showcase/.test(text)) {
      buckets.showcase.push(pct);
    } else {
      buckets.general.push(pct);
    }
  }

  const avg = (arr: number[]): number | null =>
    arr.length > 0 ? arr.reduce((sum, n) => sum + n, 0) / arr.length : null;

  return {
    pdpa: avg(buckets.pdpa),
    logic: avg(buckets.logic),
    coding: avg(buckets.coding),
    showcase: avg(buckets.showcase),
    general: avg(buckets.general),
  };
}

export function combineDomainEvidencePercents(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  return valid.reduce((sum, n) => sum + n, 0) / valid.length;
}

export function computeDomainScoreOutOf(params: {
  completed: boolean;
  domainEvidencePct: number | null;
  generalExamPct: number | null;
  xpFactor: number;
  maxScore: number;
}): number {
  const { completed, domainEvidencePct, generalExamPct, xpFactor, maxScore } = params;
  if (completed) {
    const qualityRatio =
      domainEvidencePct !== null
        ? domainEvidencePct / 100
        : generalExamPct !== null
        ? generalExamPct / 100
        : xpFactor;
    return Math.max(
      Math.round(maxScore * 0.8),
      Math.min(maxScore, Math.round(maxScore * (0.8 + 0.2 * qualityRatio)))
    );
  }
  if (domainEvidencePct !== null) {
    return Math.max(
      0,
      Math.min(Math.round(maxScore * 0.4), Math.round(maxScore * 0.4 * (domainEvidencePct / 100)))
    );
  }
  return 0;
}

export function computeCompetencyAverage(scores: CompetencyScoresMap): number {
  return Math.round((scores.safety + scores.thinking + scores.codingLab + scores.showcase) / 4);
}

/**
 * Computes authentic 0-100% competency scores directly from real learning telemetry:
 * completed modules, domain exams, graded homework, and authored Showcase Gallery projects.
 * Uncompleted modules without real domain evidence strictly score 0%.
 */
export function computeAuthenticCompetenciesFromTelemetry(params: {
  moduleProgress?: ModuleProgressFlags;
  points?: number;
  examHistory?: readonly LocalExamAttemptRecord[];
  gradedHomework?: readonly GradedHomeworkEvidence[];
  showcaseProjects?: readonly ShowcaseProject[];
  studentName?: string;
}): EvaluatedCompetencies {
  const mp = params.moduleProgress || {};
  const pts = Math.max(0, Math.round(Number(params.points) || 0));
  const xpFactor = Math.min(1, pts / 300);
  const exams = params.examHistory || [];
  const homeworkList = params.gradedHomework || [];
  const matchedProjects = filterShowcaseProjectsForStudent(params.showcaseProjects, params.studentName);

  const domainExams = extractDomainExamPercents(exams);
  const domainHw = extractDomainHomeworkPercents(homeworkList);
  const showcaseWorkPct =
    matchedProjects.length > 0 ? Math.min(100, 75 + Math.min(25, matchedProjects.length * 10)) : null;

  const safety = computeDomainScoreOutOf({
    completed: Boolean(mp.safety),
    domainEvidencePct: combineDomainEvidencePercents([domainExams.pdpa, domainHw.pdpa]),
    generalExamPct: domainExams.general,
    xpFactor,
    maxScore: 100,
  });

  const thinking = computeDomainScoreOutOf({
    completed: Boolean(mp.thinking),
    domainEvidencePct: combineDomainEvidencePercents([domainExams.logic, domainHw.logic]),
    generalExamPct: domainExams.general,
    xpFactor,
    maxScore: 100,
  });

  const codingLab = computeDomainScoreOutOf({
    completed: Boolean(mp.codingLab),
    domainEvidencePct: combineDomainEvidencePercents([domainExams.coding, domainHw.coding]),
    generalExamPct: domainExams.general,
    xpFactor,
    maxScore: 100,
  });

  const showcase = computeDomainScoreOutOf({
    completed: Boolean(mp.showcase),
    domainEvidencePct: combineDomainEvidencePercents([domainExams.showcase, domainHw.showcase, showcaseWorkPct]),
    generalExamPct: domainExams.general,
    xpFactor,
    maxScore: 100,
  });

  return {
    safety,
    thinking,
    codingLab,
    showcase,
    average: computeCompetencyAverage({ safety, thinking, codingLab, showcase }),
    source: 'telemetry',
    sourceLabel: 'คำนวณจากความคืบหน้า 4 โมดูล ผลสอบ และผลงานจริง',
    isEstimated: false,
    matchedShowcaseCount: matchedProjects.length,
  };
}

export function findMatchingPorPor5Record(
  roster: readonly PorPor5StudentRecord[] | undefined,
  entry: Pick<LeaderboardEntry, 'studentId' | 'studentName'>
): PorPor5StudentRecord | undefined {
  if (!Array.isArray(roster) || roster.length === 0) return undefined;
  const targetId = String(entry.studentId || '').trim().toLowerCase();
  const targetName = normalizeStudentMatchName(entry.studentName);

  return roster.find((rec) => {
    const recId = String(rec.studentId || '').trim().toLowerCase();
    if (targetId && targetId !== '-' && recId && recId === targetId) {
      return true;
    }
    const recName = normalizeStudentMatchName(rec.name);
    return Boolean(targetName && recName && recName === targetName);
  });
}

function porPor5HasAuthenticEvidence(rec: PorPor5StudentRecord): boolean {
  if (rec.isManualOverride) return true;
  if (rec.completedModules && Object.values(rec.completedModules).some(Boolean)) return true;
  if (Array.isArray(rec.examAttempts) && rec.examAttempts.length > 0) return true;
  if (Array.isArray(rec.gradedHomework) && rec.gradedHomework.length > 0) return true;
  return false;
}

export function porPor5ToCompetencies(
  rec: PorPor5StudentRecord,
  matchedShowcaseCount = 0
): EvaluatedCompetencies {
  const safety = clampPct((Number(rec.pdpaScore) / 25) * 100);
  const thinking = clampPct((Number(rec.logicScore) / 25) * 100);
  const codingLab = clampPct((Number(rec.codingScore) / 30) * 100);
  let showcase = clampPct((Number(rec.showcaseScore) / 20) * 100);

  if (showcase === 0 && matchedShowcaseCount > 0 && !rec.isManualOverride) {
    const showcaseWorkPct = Math.min(100, 75 + Math.min(25, matchedShowcaseCount * 10));
    showcase = clampPct(0.4 * showcaseWorkPct);
  }

  return {
    safety,
    thinking,
    codingLab,
    showcase,
    average: computeCompetencyAverage({ safety, thinking, codingLab, showcase }),
    source: 'porpor5',
    sourceLabel: rec.isManualOverride
      ? 'ซิงก์ตรงจากผลการประเมินของคุณครูในระเบียน ปพ.5'
      : 'ซิงก์ตรงจากระเบียน ปพ.5 & ผลสอบจริง',
    isEstimated: false,
    matchedShowcaseCount,
  };
}

/**
 * Computes consistent, non-fabricated 4-competency percentages for any Leaderboard entry.
 * Priority:
 *  1. Current user live telemetry (`moduleProgress`, `examHistory`, `showcaseProjects`)
 *  2. Manual teacher override in PorPor 5 (`porPor5Record.isManualOverride`)
 *  3. Real `entry.skillScores` synced from Cloud Firestore `/publicLeaderboard`
 *  4. Matching PorPor 5 record with real telemetry (`completedModules`, `examAttempts`, `gradedHomework`)
 *  5. Bounded summary fallback strictly derived from `completedModules` (0..4), `points`, and matched Showcase projects (NO hash!)
 */
export function computeLeaderboardCompetencies(params: {
  entry: LeaderboardEntry;
  isCurrentUser: boolean;
  moduleProgress?: ModuleProgressFlags;
  currentUserPoints?: number;
  examHistory?: readonly LocalExamAttemptRecord[];
  gradedHomework?: readonly GradedHomeworkEvidence[];
  showcaseProjects?: readonly ShowcaseProject[];
  porPor5Record?: PorPor5StudentRecord;
}): EvaluatedCompetencies {
  const { entry, isCurrentUser, porPor5Record } = params;
  const matchedProjects = filterShowcaseProjectsForStudent(params.showcaseProjects, entry.studentName);
  const matchedCount = matchedProjects.length;

  // 1. Live telemetry for current user
  if (isCurrentUser && params.moduleProgress) {
    return computeAuthenticCompetenciesFromTelemetry({
      moduleProgress: params.moduleProgress,
      points: params.currentUserPoints ?? entry.points,
      examHistory: params.examHistory,
      gradedHomework: params.gradedHomework,
      showcaseProjects: params.showcaseProjects,
      studentName: entry.studentName,
    });
  }

  const completedCount = Math.max(0, Math.min(4, Math.round(entry.completedModules || 0)));

  // 2. Manual teacher override in PorPor 5 takes precedence over auto telemetry
  // Guard: an untouched 0/0/0/0 saved record must not mask a student who has already completed modules
  if (porPor5Record && porPor5Record.isManualOverride) {
    const manualEvaluated = porPor5ToCompetencies(porPor5Record, matchedCount);
    if (manualEvaluated.average > 0 || completedCount === 0) {
      return manualEvaluated;
    }
  }

  // 3. Real per-domain skillScores published by the student to Cloud Firestore
  // Guard: stale all-zero skillScores published before module hydration must not mask completedModules > 0
  if (entry.skillScores) {
    const safety = clampPct(entry.skillScores.safety);
    const thinking = clampPct(entry.skillScores.thinking);
    const codingLab = clampPct(entry.skillScores.codingLab);
    let showcase = clampPct(entry.skillScores.showcase);
    if (showcase === 0 && matchedCount > 0) {
      const showcaseWorkPct = Math.min(100, 75 + Math.min(25, matchedCount * 10));
      showcase = clampPct(0.4 * showcaseWorkPct);
    }

    const hasPositiveCloudScore = safety > 0 || thinking > 0 || codingLab > 0 || showcase > 0;
    if (hasPositiveCloudScore || completedCount === 0) {
      return {
        safety,
        thinking,
        codingLab,
        showcase,
        average: computeCompetencyAverage({ safety, thinking, codingLab, showcase }),
        source: 'cloud',
        sourceLabel: 'ซิงก์สมรรถนะ 4 ด้านจากข้อมูลจริงบน Cloud Firestore',
        isEstimated: false,
        matchedShowcaseCount: matchedCount,
      };
    }
  }

  // 4. PorPor 5 record backed by authentic telemetry
  if (porPor5Record && porPor5HasAuthenticEvidence(porPor5Record)) {
    const porPor5Evaluated = porPor5ToCompetencies(porPor5Record, matchedCount);
    if (porPor5Evaluated.average > 0 || completedCount === 0) {
      return porPor5Evaluated;
    }
  }

  // 5. Honest summary fallback (strictly bounded by completedModules 0..4 and real Showcase Gallery works; never hashed)
  const xpRatio = Math.min(1, Math.max(0, Number(entry.points) || 0) / 1500);
  const completedDomainQuality = Math.round(80 + xpRatio * 15); // 80..95% per completed domain when exact exam split isn't synced yet
  const showcaseWorkPartial =
    matchedCount > 0 ? Math.min(40, Math.round(40 * (Math.min(100, 75 + matchedCount * 10) / 100))) : 0;

  let safety = 0;
  let thinking = 0;
  let codingLab = 0;
  let showcase = showcaseWorkPartial;

  if (completedCount === 4) {
    safety = completedDomainQuality;
    thinking = completedDomainQuality;
    codingLab = completedDomainQuality;
    showcase =
      matchedCount > 0
        ? Math.min(100, Math.max(85, 84 + Math.min(16, matchedCount * 4 + Math.round(xpRatio * 4))))
        : 80;
  } else if (completedCount > 0) {
    const coreCoverage = Math.min(1, completedCount / 3);
    const coreScore = Math.round(completedDomainQuality * coreCoverage);
    safety = coreScore;
    thinking = coreScore;
    codingLab = coreScore;
    if (completedCount === 3 && matchedCount > 0) {
      // Wait: if 3/4 modules completed AND student published Showcase works, showcase could be partial or one of the 3
      showcase = Math.max(showcaseWorkPartial, Math.min(82, 65 + matchedCount * 5));
    } else if (matchedCount === 0) {
      // Strictly 0% if < 4/4 modules completed and 0 works in Showcase Gallery
      showcase = 0;
    }
  }

  return {
    safety,
    thinking,
    codingLab,
    showcase,
    average: computeCompetencyAverage({ safety, thinking, codingLab, showcase }),
    source: 'summary',
    sourceLabel: `สรุปจากภารกิจที่ผ่าน (${completedCount}/4 โมดูล) & ชิ้นงาน Showcase (${matchedCount} ชิ้น)`,
    isEstimated: true,
    matchedShowcaseCount: matchedCount,
  };
}

export function getCompetencyProficiencyTier(score: number): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  textClass: string;
} {
  if (score >= 80) {
    return {
      label: 'ระดับเชี่ยวชาญ (Master)',
      shortLabel: 'เชี่ยวชาญ (Master)',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
      textClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (score >= 60) {
    return {
      label: 'ระดับดี / ชำนาญ (Proficient)',
      shortLabel: 'ชำนาญ (Proficient)',
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700',
      textClass: 'text-sky-600 dark:text-sky-400',
    };
  }
  if (score >= 50) {
    return {
      label: 'ผ่านเกณฑ์พื้นฐาน (Passing)',
      shortLabel: 'ผ่านเกณฑ์',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (score > 0) {
    return {
      label: 'กำลังพัฒนา (Developing)',
      shortLabel: 'กำลังพัฒนา',
      badgeClass: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700',
      textClass: 'text-orange-600 dark:text-orange-400',
    };
  }
  return {
    label: 'ยังไม่มีคะแนนประเมิน',
    shortLabel: 'รอประเมิน',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    textClass: 'text-slate-500 dark:text-slate-400',
  };
}
