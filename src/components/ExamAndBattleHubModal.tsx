import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Brain,
  FileText,
  GraduationCap,
  Rocket,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { soundEffects } from '../utils/soundEffects.ts';
import type { LiveBattlePointsState } from '../utils/battlePointsStore.ts';

export type ExamBattleHubSection = 'practice' | 'battle';

export interface ExamAndBattleHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: ExamBattleHubSection;
  battlePoints?: LiveBattlePointsState;
  onOpenExamArena?: () => void;
  onOpenFullMockOnet?: () => void;
  onOpenSmartExam?: () => void;
  onOpenBebras?: () => void;
  onOpenDailyMicroChallenge?: () => void;
  onOpenOnetBattle?: () => void;
  onOpenClassroomBattle?: () => void;
  onOpenLiveQuizBattle?: () => void;
  onOpenTeamBattle?: () => void;
}

interface HubItem {
  id: string;
  title: string;
  meta: string;
  desc: string;
  cta: string;
  battlePointsBadge?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  onLaunch?: () => void;
}

export const ExamAndBattleHubModal: React.FC<ExamAndBattleHubModalProps> = ({
  isOpen,
  onClose,
  initialSection = 'practice',
  battlePoints,
  onOpenExamArena,
  onOpenFullMockOnet,
  onOpenSmartExam,
  onOpenBebras,
  onOpenDailyMicroChallenge,
  onOpenOnetBattle,
  onOpenClassroomBattle,
  onOpenLiveQuizBattle,
  onOpenTeamBattle,
}) => {
  const [section, setSection] = useState<ExamBattleHubSection>(initialSection);

  useEffect(() => {
    if (isOpen) {
      setSection(initialSection);
    }
  }, [isOpen, initialSection]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const launchAndClose = (fn?: () => void) => {
    if (!fn) return;
    soundEffects.play('click');
    onClose();
    fn();
  };

  const practiceItems: HubItem[] = [
    {
      id: 'exam_arena',
      title: 'คลังข้อสอบ O-NET ป.6 (23 ชุด · 230 ข้อ)',
      meta: 'ว 4.2 ป.4/1, ป.6/1, ป.6/4 & พลเมืองดิจิทัล · เฉลยละเอียดทุกข้อ',
      desc: 'ฝึกทำข้อสอบเชิงสถานการณ์ คิดวิเคราะห์ สังเคราะห์ พร้อมจับเวลาเสมือนจริงและสะสมคะแนน XP',
      cta: 'เริ่มทำข้อสอบ O-NET',
      icon: GraduationCap,
      accentClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      onLaunch: onOpenExamArena,
    },
    {
      id: 'full_mock_onet',
      title: 'สอบจำลอง O-NET เสมือนจริง 30 ข้อ (45 นาที)',
      meta: 'สุ่มคละทุกตัวชี้วัด · กระดาษคำตอบ 1–30 · วิเคราะห์จุดอ่อน',
      desc: 'จำลองสนามสอบจริงพร้อมตัวจับเวลา 45 นาที ปักธงข้ามข้อ และบันทึกข้อที่ผิดเข้าคลังทบทวนอัตโนมัติ',
      cta: 'เริ่มสอบจำลอง 30 ข้อ',
      icon: Timer,
      accentClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      onLaunch: onOpenFullMockOnet,
    },
    {
      id: 'smart_exam',
      title: 'จัดชุดข้อสอบอัจฉริยะ & พิมพ์ใบสอบ A4',
      meta: 'เลือกตัวชี้วัด · สุ่มข้ออัตโนมัติ · Export PDF',
      desc: 'สร้างชุดข้อสอบเฉพาะตัวชี้วัดที่ต้องการทบทวน หรือสั่งพิมพ์ใบสอบพร้อมเฉลยสำหรับใช้ในห้องเรียน',
      cta: 'เปิด Smart Exam',
      icon: FileText,
      accentClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      onLaunch: onOpenSmartExam,
    },
    {
      id: 'bebras',
      title: 'จำลองโจทย์ Bebras Thinking Challenge',
      meta: 'การคิดเชิงคำนวณ · ระดับประถมศึกษา',
      desc: 'ฝึกแก้โจทย์ตรรกะและรูปแบบปัญหาสากลระดับนานาชาติ เสริมทักษะการคิดอย่างเป็นระบบ',
      cta: 'เข้าสู่สนาม Bebras',
      icon: Brain,
      accentClass: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      onLaunch: onOpenBebras,
    },
    {
      id: 'daily_micro',
      title: 'ภารกิจทบทวนประจำวัน (Daily Micro-Challenge)',
      meta: 'โจทย์สั้นวันละข้อ · รักษา Streak รายวัน',
      desc: 'ทบทวนความรู้โค้ดดิ้งและความปลอดภัยไซเบอร์วันละ 2 นาที เพื่อต่ออายุ Streak และรับแต้มโบนัส',
      cta: 'ทำภารกิจวันนี้',
      icon: Sparkles,
      accentClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      onLaunch: onOpenDailyMicroChallenge,
    },
  ];

  const battleItems: HubItem[] = [
    {
      id: 'onet_battle',
      title: 'Live Classroom O-NET Battle',
      meta: '60 วินาที/ข้อ · Game PIN · 230 ข้อ (รวมพลเมืองดิจิทัล 3 ชุด)',
      desc: 'แข่งขันตอบข้อสอบ O-NET ป.6 เชิงสถานการณ์แบบเรียลไทม์ทั้งห้องเรียน พร้อมจัดอันดับคะแนนสด (แต้มแยกอิสระ)',
      cta: 'เปิดสนาม O-NET Battle',
      battlePointsBadge: battlePoints
        ? `${battlePoints.onetBattlePoints.toLocaleString()} Battle XP (แยกอิสระ)`
        : undefined,
      icon: Trophy,
      accentClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      onLaunch: onOpenOnetBattle,
    },
    {
      id: 'coding_battle',
      title: 'Live Classroom Coding Battle',
      meta: '60 วินาที/ข้อ · Game PIN · 144 ข้อ',
      desc: 'ประลองไหวพริบด้านอัลกอริทึม Scratch, Micro:bit และความปลอดภัยดิจิทัลพร้อมกันทั้งชั้นเรียน (แต้มแยกอิสระ)',
      cta: 'เปิดสนาม Coding Battle',
      battlePointsBadge: battlePoints
        ? `${battlePoints.codingBattlePoints.toLocaleString()} Battle XP (แยกอิสระ)`
        : undefined,
      icon: Swords,
      accentClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      onLaunch: onOpenClassroomBattle,
    },
    {
      id: 'team_battle',
      title: 'สงครามสมอง 4 ทีมประลองสด (Team Battle)',
      meta: 'แบ่ง 4 สีในห้องเรียน · ผลัดกันตอบคำถาม',
      desc: 'แบ่งกลุ่มนักเรียนเป็น 4 ทีมร่วมมือกันคิดวิเคราะห์และสะสมแต้มทีมบนกระดานหน้าชั้นเรียน',
      cta: 'เข้าห้องประลอง 4 ทีม',
      icon: Users,
      accentClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      onLaunch: onOpenTeamBattle,
    },
    {
      id: 'live_quiz',
      title: 'Live Quiz Battle (ประลองควิซด่วน)',
      meta: 'ตอบไวได้คะแนนสูง · ฝึกความแม่นยำ',
      desc: 'ควิซแข่งขันรอบสั้นสำหรับวอร์มอัพต้นชั่วโมงหรือสรุปบทเรียนท้ายคาบ',
      cta: 'เริ่ม Live Quiz',
      icon: Zap,
      accentClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      onLaunch: onOpenLiveQuizBattle,
    },
  ];

  const visibleItems = (section === 'practice' ? practiceItems : battleItems).filter((item) =>
    Boolean(item.onLaunch)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/65 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-battle-hub-title"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Rocket className="w-4 h-4 shrink-0" />
              <span>ศูนย์รวมการสอบ &amp; สังเวียนประลองสด</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                โหมดห้องเรียน 60 วินาที/ข้อ
              </span>
            </div>

            <h2
              id="exam-battle-hub-title"
              className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight"
            >
              เลือกโหมดฝึกสอบ O-NET หรือประลองสดในห้องเรียน
            </h2>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              รวมระบบทดสอบและเกมแข่งขันทั้งหมดไว้ในหน้าต่างเดียว แยกชัดเจนระหว่างฝึกสอบรายบุคคลกับแข่งสดทั้งห้อง
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างศูนย์สอบและสังเวียน"
            className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Category Switch */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setSection('practice');
            }}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'practice'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>ก. ฝึกสอบเดี่ยว &amp; พัฒนาทักษะ ({practiceItems.filter((i) => i.onLaunch).length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setSection('battle');
            }}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'battle'
                ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>ข. สังเวียนประลองสด 60 วิ ({battleItems.filter((i) => i.onLaunch).length})</span>
          </button>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleItems.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => launchAndClose(item.onLaunch)}
                className="group text-left p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-xs flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.accentClass}`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.meta}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                  {item.battlePointsBadge && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                      <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>{item.battlePointsBadge}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <span>{item.cta}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
