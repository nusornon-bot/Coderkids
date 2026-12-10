import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Flame,
  HeartHandshake,
  MessageCircle,
  Printer,
  Swords,
  TrendingUp,
  X,
} from 'lucide-react';
import type { PointTransaction, UserProfile } from '../types/index.ts';
import type { ModuleProgressState } from '../utils/moduleProgressSummary.ts';
import { loadMistakeBank } from '../utils/onetMistakeBank.ts';
import { loadBattlePointsState } from '../utils/battlePointsStore.ts';
import {
  hydrateExamHistoryFromCloud,
  loadExamHistory,
  type LocalExamAttemptRecord,
} from '../utils/examHistoryStore.ts';
import {
  buildParentSummaryDigest,
  formatParentSummaryForLine,
} from '../utils/parentSummaryDigest.ts';
import { soundEffects } from '../utils/soundEffects.ts';
import { printElementInIframe } from '../utils/printDocument.ts';

interface ParentSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  points: number;
  moduleProgress: ModuleProgressState;
  transactions?: PointTransaction[];
}

export const ParentSummaryModal: React.FC<ParentSummaryModalProps> = ({
  isOpen,
  onClose,
  profile,
  points,
  moduleProgress,
  transactions = [],
}) => {
  const [copiedLine, setCopiedLine] = useState(false);
  const [examHistory, setExamHistory] = useState<LocalExamAttemptRecord[]>(() => loadExamHistory());
  const summaryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setExamHistory(loadExamHistory());
    void hydrateExamHistoryFromCloud().then((list) => setExamHistory(list));
  }, [isOpen]);

  const digest = useMemo(() => {
    const mistakeEntries = loadMistakeBank(profile.name);
    const battlePointsState = loadBattlePointsState();
    return buildParentSummaryDigest({
      profile,
      points,
      moduleProgress,
      transactions,
      mistakeEntries,
      battlePointsState,
      examHistory,
    });
  }, [profile, points, moduleProgress, transactions, examHistory]);

  if (!isOpen) return null;

  const handleCopyForLine = async () => {
    soundEffects.play('click');
    const text = formatParentSummaryForLine(digest);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLine(true);
      setTimeout(() => setCopiedLine(false), 3000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-summary-title"
      onClick={onClose}
    >
      <div
        ref={summaryRef}
        data-print-container="true"
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-6 print:border-none print:shadow-none print:max-h-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                รายงานพัฒนาการฉบับผู้ปกครอง · อ่านเข้าใจง่ายใน 1 นาที
              </div>
              <h2 id="parent-summary-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                สรุปการเรียนรู้ของน้อง {digest.studentName}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleCopyForLine}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {copiedLine ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLine ? 'คัดลอกข้อความแล้ว!' : 'คัดลอกส่ง LINE ผู้ปกครอง'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                printElementInIframe(summaryRef.current, {
                  title: `สรุปพัฒนาการผู้ปกครอง - ${digest.studentName}`,
                  orientation: 'portrait',
                  marginMm: 10,
                  preserveColors: false,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>พิมพ์ 1 หน้า</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างสรุปผู้ปกครอง"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Plain-Language Overview Banner */}
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {digest.grade} · {digest.school}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{digest.overallVerdict}</span>
            </div>
          </div>

          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed font-medium">
            {digest.headlinePraise}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">โมดูลที่ผ่านแล้ว</div>
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums">
                {digest.completedModulesCount} / 4
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">กิจกรรมที่ทำสำเร็จ</div>
              <div className="text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums">
                {digest.totalActivitiesCount} กิจกรรม
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">ความสม่ำเสมอ</div>
              <div className="text-lg font-black text-orange-600 dark:text-orange-400 font-mono tabular-nums inline-flex items-center gap-1">
                <Flame className="w-4 h-4" />
                <span>{digest.streakDays} วัน</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">คลังแก้ข้อผิด O-NET</div>
              <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
                แก้ได้ {digest.onetMasteredMistakes} · รอทวน {digest.onetPendingMistakes}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">คะแนนสมรภูมิ Live Battle (แยกกระเป๋า)</div>
                  <div className="text-sm font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                    {digest.battlePointsTotal.toLocaleString()} Battle XP
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">ประวัติสอบจำลอง O-NET 30 ข้อ</div>
                  <div className="text-sm font-black text-indigo-700 dark:text-indigo-300 font-mono tabular-nums">
                    {digest.mockOnetAttemptCount > 0 && digest.mockOnetBestPercent !== null
                      ? `สูงสุด ${digest.mockOnetBestPercent}% · ล่าสุด ${digest.mockOnetLatestPercent}% (${digest.mockOnetAttemptCount} ครั้ง)`
                      : 'ยังไม่ได้ทำแบบทดสอบจำลอง'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Domains + Home Tips */}
        <div className="space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            พัฒนาการ 4 ด้าน &amp; แนวทางชวนลูกพูดคุยที่บ้าน
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {digest.domains.map((domain) => {
              const StatusIcon =
                domain.level === 'excellent'
                  ? CheckCircle2
                  : domain.level === 'good'
                  ? TrendingUp
                  : Compass;
              return (
                <div
                  key={domain.key}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{domain.title}</h4>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                        domain.level === 'excellent'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : domain.level === 'good'
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span>{domain.statusLabel}</span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {domain.plainSummary}
                  </p>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{domain.homeTip}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
