import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  ListChecks,
  ShieldCheck,
  Brain,
  Code2,
  Rocket,
} from 'lucide-react';
import {
  CoreModuleKey,
  type CurriculumGradeLevel,
  getGradeRequirementLabel,
  getModuleSubMissionsForGrade,
  SubMissionMeta,
  SubMissionProgress,
  getSubMissionProgress,
} from '../utils/missionNavigation.ts';
import { mergeClaimedActivitiesFromStorage } from '../utils/antiCheatGuard.ts';
import { soundEffects } from '../utils/soundEffects.ts';

export interface SubMissionReportItem {
  meta: SubMissionMeta;
  progress: SubMissionProgress;
  status: 'completed' | 'in_progress' | 'not_started';
}

export interface ModuleMissionReportGroup {
  moduleKey: CoreModuleKey;
  title: string;
  subtitle: string;
  accentClass: string;
  barClass: string;
  items: SubMissionReportItem[];
  completedCount: number;
  pendingCount: number;
  totalCount: number;
  percent: number;
}

export interface AllModulesMissionReport {
  groups: ModuleMissionReportGroup[];
  totalCompleted: number;
  totalPending: number;
  totalSubMissions: number;
  overallPercent: number;
}

const MODULE_META_INFO: Array<{
  moduleKey: CoreModuleKey;
  title: string;
  subtitle: string;
  accentClass: string;
  barClass: string;
}> = [
  {
    moduleKey: 'safety',
    title: 'โมดูลที่ 1: ความปลอดภัยดิจิทัล & PDPA',
    subtitle: 'กฎหมาย PDPA รหัสผ่าน มารยาท สืบค้น & พลเมืองดิจิทัล',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
  },
  {
    moduleKey: 'thinking',
    title: 'โมดูลที่ 2: คิดเป็นลำดับขั้น & ผังงาน',
    subtitle: '4 เสาหลัก Flowchart เขาวงกต Binary Search & สตอรีบอร์ด',
    accentClass: 'text-sky-600 dark:text-sky-400',
    barClass: 'bg-sky-500',
  },
  {
    moduleKey: 'codingLab',
    title: 'โมดูลที่ 3: ปฏิบัติการ Scratch & Micro:bit',
    subtitle: 'Scratch Studio บอร์ดจำลอง เพลง Synth คลังโจทย์ & แก้บั๊ก',
    accentClass: 'text-indigo-600 dark:text-indigo-400',
    barClass: 'bg-indigo-500',
  },
  {
    moduleKey: 'showcase',
    title: 'โมดูลที่ 4: แสดงผลงาน & จัดการข้อมูล',
    subtitle: 'คลังผลงาน 2 Stars & Wish สะท้อนคิด บันทึก & Data Lab',
    accentClass: 'text-purple-600 dark:text-purple-400',
    barClass: 'bg-purple-500',
  },
];

export function buildAllModulesMissionReport(
  claimedActivities: readonly string[],
  gradeLevel?: CurriculumGradeLevel
): AllModulesMissionReport {
  let totalCompleted = 0;
  let totalSubMissions = 0;

  const groups: ModuleMissionReportGroup[] = MODULE_META_INFO.map((modInfo) => {
    const submissions = getModuleSubMissionsForGrade(modInfo.moduleKey, gradeLevel);
    let completedCount = 0;

    const items: SubMissionReportItem[] = submissions.map((meta) => {
      const progress = getSubMissionProgress(claimedActivities, meta);
      const status: SubMissionReportItem['status'] = progress.isDone
        ? 'completed'
        : progress.completed > 0
        ? 'in_progress'
        : 'not_started';

      if (progress.isDone) {
        completedCount += 1;
      }

      return { meta, progress, status };
    });

    const totalCount = items.length;
    const pendingCount = totalCount - completedCount;
    const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    totalCompleted += completedCount;
    totalSubMissions += totalCount;

    return {
      ...modInfo,
      items,
      completedCount,
      pendingCount,
      totalCount,
      percent,
    };
  });

  const totalPending = totalSubMissions - totalCompleted;
  const overallPercent =
    totalSubMissions > 0 ? Math.round((totalCompleted / totalSubMissions) * 100) : 0;

  return {
    groups,
    totalCompleted,
    totalPending,
    totalSubMissions,
    overallPercent,
  };
}

interface PendingMissionsReportProps {
  claimedActivities?: readonly string[];
  gradeLevel?: CurriculumGradeLevel;
  onNavigate: (moduleKey: string, subSection?: string) => void;
}

const ModuleIcon: React.FC<{ moduleKey: CoreModuleKey; className?: string }> = ({
  moduleKey,
  className = 'w-4 h-4',
}) => {
  if (moduleKey === 'safety') return <ShieldCheck className={className} />;
  if (moduleKey === 'thinking') return <Brain className={className} />;
  if (moduleKey === 'codingLab') return <Code2 className={className} />;
  return <Rocket className={className} />;
};

export const PendingMissionsReport: React.FC<PendingMissionsReportProps> = ({
  claimedActivities,
  gradeLevel,
  onNavigate,
}) => {
  const effectiveClaimed = useMemo(() => {
    const base = Array.isArray(claimedActivities) ? [...claimedActivities] : [];
    return mergeClaimedActivitiesFromStorage(base);
  }, [claimedActivities]);

  const report = useMemo(
    () => buildAllModulesMissionReport(effectiveClaimed, gradeLevel),
    [effectiveClaimed, gradeLevel]
  );

  const [filterMode, setFilterMode] = useState<'pending' | 'all'>(
    report.totalPending > 0 ? 'pending' : 'all'
  );

  const handleGoToMission = (moduleKey: CoreModuleKey, subTab: string) => {
    soundEffects.play('click');
    onNavigate(moduleKey, subTab);
  };

  return (
    <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {gradeLevel
                  ? `รายงานภารกิจย่อยและกิจกรรมที่ยังไม่ผ่าน (หลักสูตรชั้น ${gradeLevel})`
                  : 'รายงานภารกิจย่อยและกิจกรรมที่ยังไม่ผ่าน (ทั้ง 4 โมดูล)'}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  report.totalPending === 0
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                }`}
              >
                สำเร็จแล้ว {report.totalCompleted} / {report.totalSubMissions} ภารกิจ ({report.overallPercent}%)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {gradeLevel ? `${getGradeRequirementLabel(gradeLevel)} · ` : ''}
              {report.totalPending > 0
                ? `เหลือภารกิจที่ยังไม่เริ่มหรือยังทำไม่ครบอีก ${report.totalPending} รายการ — กดปุ่ม "ไปทำต่อ" เพื่อเข้าสู่หน้านั้นได้ทันที`
                : 'ยอดเยี่ยม! นักเรียนทำภารกิจย่อยและกิจกรรมครบทุกส่วนในทั้ง 4 โมดูลแล้ว'}
            </p>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div
          role="group"
          aria-label="ตัวกรองรายการภารกิจย่อย"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit shrink-0"
        >
          <button
            type="button"
            onClick={() => setFilterMode('pending')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'pending'
                ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            ยังไม่ทำ / ไม่ผ่าน ({report.totalPending})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            ดูทั้งหมด ({report.totalSubMissions})
          </button>
        </div>
      </div>

      {/* All-Completed Celebration Notice when viewing pending */}
      {filterMode === 'pending' && report.totalPending === 0 && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>ไม่มีภารกิจค้างทำ! นักเรียนผ่านครบทั้ง {report.totalSubMissions} ภารกิจย่อยเรียบร้อยแล้ว</span>
          </div>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            ดูรายการทั้งหมด
          </button>
        </div>
      )}

      {/* 4 Modules Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {report.groups.map((group) => {
          const visibleItems =
            filterMode === 'pending'
              ? group.items.filter((item) => item.status !== 'completed')
              : group.items;

          return (
            <div
              key={group.moduleKey}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3 flex flex-col"
            >
              {/* Module Header */}
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className={`mt-0.5 shrink-0 ${group.accentClass}`}>
                      <ModuleIcon moduleKey={group.moduleKey} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {group.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 tabular-nums ${
                      group.pendingCount === 0
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {group.completedCount}/{group.totalCount} ผ่านแล้ว
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      group.pendingCount === 0 ? 'bg-emerald-500' : group.barClass
                    }`}
                    style={{ width: `${group.percent}%` }}
                  />
                </div>
              </div>

              {/* Sub-missions List */}
              {visibleItems.length === 0 ? (
                <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>ทำครบทุกภารกิจในโมดูลนี้แล้ว</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleGoToMission(group.moduleKey, group.items[0].meta.subTab)}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer inline-flex items-center gap-1 shrink-0"
                  >
                    <span>ทบทวน</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {visibleItems.map(({ meta, progress, status }) => {
                    const isMultiPartPending = status !== 'completed' && progress.total > 1;

                    return (
                      <li
                        key={`${meta.moduleKey}_${meta.subTab}`}
                        className={`p-3 rounded-xl border transition-colors ${
                          status === 'completed'
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-900/60'
                            : status === 'in_progress'
                            ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {status === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            ) : status === 'in_progress' ? (
                              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {meta.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                <span>ระดับ {meta.gradeLevel}</span>
                                <span aria-hidden="true"> · </span>
                                <span>{meta.indicatorCode}</span>
                              </div>
                              <div className="text-[11px] mt-0.5">
                                {status === 'completed' ? (
                                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                    ✓ ผ่านภารกิจเรียบร้อยแล้ว
                                  </span>
                                ) : status === 'in_progress' ? (
                                  <span className="text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                                    ทำไปแล้ว {progress.completed}/{progress.total} ส่วน · ยังไม่ครบ
                                  </span>
                                ) : (
                                  <span className="text-slate-500 dark:text-slate-400">
                                    ยังไม่เริ่มทำ{progress.total > 1 ? ` (${progress.total} ส่วนย่อย)` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleGoToMission(meta.moduleKey, meta.subTab)}
                            className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap ${
                              status === 'completed'
                                ? 'bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                            }`}
                          >
                            <span>
                              {status === 'completed'
                                ? 'เข้าไปทบทวน'
                                : status === 'in_progress'
                                ? 'ไปทำต่อ'
                                : 'เริ่มทำเลย'}
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Specific missing sub-activities breakdown */}
                        {isMultiPartPending && progress.missingLabels.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 pl-6 space-y-1">
                            <div className="font-semibold text-amber-800 dark:text-amber-300">
                              ส่วนที่ยังไม่ผ่าน / ค้างทำ ({progress.missingLabels.length}):
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                              {progress.missingLabels.map((missingLabel) => (
                                <span key={missingLabel} className="inline-flex items-center gap-1">
                                  <span className="text-amber-600 dark:text-amber-400">○</span>
                                  <span>{missingLabel}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
