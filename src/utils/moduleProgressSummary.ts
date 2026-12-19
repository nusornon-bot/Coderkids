import type { PointTransaction } from '../types/index.ts';
import {
  computeGradeCurriculumProgress,
  type CurriculumGradeLevel,
} from './missionNavigation.ts';

export interface ModuleProgressState {
  safety: boolean;
  thinking: boolean;
  codingLab: boolean;
  showcase: boolean;
}

export type ModuleProgressKey = keyof ModuleProgressState;

export interface OverallModuleItem {
  key: ModuleProgressKey;
  order: number;
  shortNum: string;
  title: string;
  subtitle: string;
  done: boolean;
  isNextUp: boolean;
  completedMissions?: number;
  requiredMissions?: number;
  missionPercent?: number;
}

export interface OverallModuleProgressSummary {
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  totalCompletedMissions?: number;
  totalRequiredMissions?: number;
  gradeLevel?: CurriculumGradeLevel;
  requirementLabel?: string;
  encouragementText: string;
  nextModuleKey: ModuleProgressKey | null;
  nextModuleTitle: string | null;
  isAllCompleted: boolean;
  modules: OverallModuleItem[];
}

export interface GradeProgressOptions {
  claimedActivities?: readonly string[];
  gradeLevel?: CurriculumGradeLevel;
}

const MODULE_META: Array<{
  key: ModuleProgressKey;
  order: number;
  shortNum: string;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'safety',
    order: 1,
    shortNum: '01',
    title: 'ความปลอดภัย & PDPA',
    subtitle: 'พลเมืองดิจิทัลและการสืบค้น',
  },
  {
    key: 'thinking',
    order: 2,
    shortNum: '02',
    title: 'คิดเชิงคำนวณ & ผังงาน',
    subtitle: 'ตรรกะและอัลกอริทึม',
  },
  {
    key: 'codingLab',
    order: 3,
    shortNum: '03',
    title: 'Scratch & Micro:bit',
    subtitle: 'ลงมือเขียนโค้ดจริง',
  },
  {
    key: 'showcase',
    order: 4,
    shortNum: '04',
    title: 'โครงงาน & เกียรติบัตร',
    subtitle: 'สร้างสรรค์ผลงาน',
  },
];

export interface ModuleCardStatItem extends OverallModuleItem {
  txCategory: 'safety' | 'thinking' | 'coding' | 'showcase';
  standardCode: string;
  xpEarned: number;
  activityCount: number;
  completionPercent: number;
  statusText: string;
}

const MODULE_CARD_META: Record<
  ModuleProgressKey,
  { txCategory: 'safety' | 'thinking' | 'coding' | 'showcase'; standardCode: string; targetActivities: number }
> = {
  safety: { txCategory: 'safety', standardCode: 'ว 4.2 ป.4–ป.6/4', targetActivities: 3 },
  thinking: { txCategory: 'thinking', standardCode: 'ว 4.2 ป.4–ป.6/1', targetActivities: 3 },
  codingLab: { txCategory: 'coding', standardCode: 'ว 4.2 ป.4–ป.6/2', targetActivities: 3 },
  showcase: { txCategory: 'showcase', standardCode: 'ว 4.2 ป.4–ป.6/3–4', targetActivities: 3 },
};

const MODULE_GRADE_STANDARD_CODES: Record<CurriculumGradeLevel, Record<ModuleProgressKey, string>> = {
  'ป.4': {
    safety: 'ว 4.2 ป.4/5',
    thinking: 'ว 4.2 ป.4/1',
    codingLab: 'ว 4.2 ป.4/2',
    showcase: 'ว 4.2 ป.4/4',
  },
  'ป.5': {
    safety: 'ว 4.2 ป.4–ป.5/5',
    thinking: 'ว 4.2 ป.4–ป.5/1',
    codingLab: 'ว 4.2 ป.4–ป.5/2',
    showcase: 'ว 4.2 ป.4–ป.5/4',
  },
  'ป.6': {
    safety: 'ว 4.2 ป.4–ป.6/3–4',
    thinking: 'ว 4.2 ป.4–ป.6/1',
    codingLab: 'ว 4.2 ป.4–ป.6/2',
    showcase: 'ว 4.2 ป.4–ป.6/3–4',
  },
};

export function computeOverallModuleProgressSummary(
  moduleProgress: ModuleProgressState,
  options?: GradeProgressOptions
): OverallModuleProgressSummary {
  const gradeSummary =
    options?.gradeLevel && Array.isArray(options?.claimedActivities)
      ? computeGradeCurriculumProgress(options.claimedActivities, options.gradeLevel)
      : null;

  const safeProgress: ModuleProgressState = gradeSummary
    ? {
        safety: gradeSummary.modules.safety.isDone,
        thinking: gradeSummary.modules.thinking.isDone,
        codingLab: gradeSummary.modules.codingLab.isDone,
        showcase: gradeSummary.modules.showcase.isDone,
      }
    : {
        safety: Boolean(moduleProgress?.safety),
        thinking: Boolean(moduleProgress?.thinking),
        codingLab: Boolean(moduleProgress?.codingLab),
        showcase: Boolean(moduleProgress?.showcase),
      };

  const firstIncomplete = MODULE_META.find((m) => !safeProgress[m.key]) || null;

  const modules: OverallModuleItem[] = MODULE_META.map((m) => {
    const gradeMod = gradeSummary?.modules[m.key];
    return {
      ...m,
      done: safeProgress[m.key],
      isNextUp: firstIncomplete?.key === m.key,
      completedMissions: gradeMod?.completedCount,
      requiredMissions: gradeMod?.totalCount,
      missionPercent: gradeMod?.percent,
    };
  });

  const completedCount = modules.filter((m) => m.done).length;
  const totalCount = MODULE_META.length;
  const progressPercent = gradeSummary
    ? gradeSummary.overallPercent
    : Math.round((completedCount / totalCount) * 100);
  const isAllCompleted = gradeSummary
    ? gradeSummary.isAllCompleted
    : completedCount === totalCount;

  let encouragementText = 'เริ่มต้นก้าวแรกสู่โลกวิทยาการคำนวณกันเลย!';
  if (isAllCompleted) {
    encouragementText = options?.gradeLevel
      ? `สุดยอด! ผ่านภารกิจหลักสูตรชั้น ${options.gradeLevel} ครบ 100% แล้ว`
      : 'สุดยอด! เรียนสำเร็จครบทั้ง 4 โมดูลหลักแล้ว';
  } else if (progressPercent >= 75 || completedCount === 3) {
    encouragementText = 'ยอดเยี่ยม! เหลืออีกนิดเดียวก็จะปลดล็อกเกียรติบัตรแล้ว';
  } else if (progressPercent >= 50 || completedCount === 2) {
    encouragementText = 'เก่งมาก! ผ่านมาครึ่งทางแล้ว ลุยต่อกันเลย';
  } else if (progressPercent > 0 || completedCount === 1) {
    encouragementText = 'เริ่มต้นได้เยี่ยมมาก! ทำภารกิจสะสมความก้าวหน้าต่อกันเถอะ';
  }

  return {
    completedCount,
    totalCount,
    progressPercent,
    totalCompletedMissions: gradeSummary?.totalCompletedMissions,
    totalRequiredMissions: gradeSummary?.totalRequiredMissions,
    gradeLevel: options?.gradeLevel,
    requirementLabel: gradeSummary?.requirementLabel,
    encouragementText,
    nextModuleKey: firstIncomplete ? firstIncomplete.key : null,
    nextModuleTitle: firstIncomplete ? firstIncomplete.title : null,
    isAllCompleted,
    modules,
  };
}

export function computeModuleCardStats(
  moduleProgress: ModuleProgressState,
  transactions: readonly Pick<PointTransaction, 'type' | 'amount' | 'category'>[] = [],
  options?: GradeProgressOptions
): ModuleCardStatItem[] {
  const overall = computeOverallModuleProgressSummary(moduleProgress, options);
  const earnTxs = Array.isArray(transactions)
    ? transactions.filter((t) => t && t.type === 'earn' && Number.isFinite(t.amount) && t.amount > 0)
    : [];

  return overall.modules.map((mod) => {
    const meta = MODULE_CARD_META[mod.key];
    const matchingTxs = earnTxs.filter((t) => t.category === meta.txCategory);
    const xpEarned = matchingTxs.reduce((sum, t) => sum + Math.max(0, Math.round(t.amount)), 0);
    const activityCount = matchingTxs.length;

    const completionPercent =
      typeof mod.missionPercent === 'number'
        ? mod.missionPercent
        : mod.done
        ? 100
        : activityCount > 0
        ? Math.min(85, Math.max(25, Math.round((activityCount / meta.targetActivities) * 85)))
        : 0;

    const hasProgress =
      typeof mod.completedMissions === 'number'
        ? mod.completedMissions > 0
        : activityCount > 0;

    const statusText = mod.done
      ? 'สำเร็จครบถ้วน'
      : hasProgress
      ? 'กำลังดำเนินการ'
      : mod.isNextUp
      ? 'แนะนำถัดไป'
      : 'รอเริ่มเรียน';

    const standardCode = options?.gradeLevel
      ? MODULE_GRADE_STANDARD_CODES[options.gradeLevel][mod.key]
      : meta.standardCode;

    return {
      ...mod,
      txCategory: meta.txCategory,
      standardCode,
      xpEarned,
      activityCount,
      completionPercent,
      statusText,
    };
  });
}
