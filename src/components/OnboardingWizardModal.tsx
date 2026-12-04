import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Code2,
  Compass,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { soundEffects } from '../utils/soundEffects.ts';

export type OnboardingGrade = 'ป.4' | 'ป.5' | 'ป.6';
export type OnboardingFocus = 'foundation' | 'onet' | 'creative';

export interface OnboardingWizardResult {
  grade: OnboardingGrade;
  focus: OnboardingFocus;
  goalText: string;
  goalCategory: 'coding' | 'hardware' | 'thinking' | 'safety' | 'reflection';
  targetModuleKey: string;
  targetSubSection?: string;
}

interface OnboardingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  initialGrade?: string;
  onCompleteOnboarding: (result: OnboardingWizardResult) => void;
}

const GRADE_OPTIONS: Array<{ grade: OnboardingGrade; subtitle: string; standard: string }> = [
  { grade: 'ป.4', subtitle: 'เริ่มต้นตรรกะ Scratch & ความปลอดภัยข้อมูล', standard: 'ว 4.2 ป.4/1–ป.4/5' },
  { grade: 'ป.5', subtitle: 'ผังงาน Flowchart แก้บั๊กโค้ด & ข้อมูล', standard: 'ว 4.2 ป.5/1–ป.5/5' },
  { grade: 'ป.6', subtitle: 'เตรียมสอบ O-NET ป.6, AI Lab & PDPA', standard: 'ว 4.2 ป.6/1–ป.6/4' },
];

const FOCUS_OPTIONS: Array<{
  id: OnboardingFocus;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  {
    id: 'foundation',
    title: 'เรียนตามลำดับทีละก้าว (01 ถึง 04)',
    desc: 'เหมาะสำหรับผู้เริ่มต้น เก็บพื้นฐานความปลอดภัย คิดเป็นระบบ และเขียนโค้ดครบทุกบท',
    icon: ShieldCheck,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
  },
  {
    id: 'onet',
    title: 'ติวเข้มสอบ O-NET & ฝึกตรรกะ',
    desc: 'เน้นวิเคราะห์สถานการณ์จริง ผังงาน Flowchart และตะลุยข้อสอบมาตรฐาน สทศ.',
    icon: GraduationCap,
    accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60',
  },
  {
    id: 'creative',
    title: 'ลงมือสร้างโค้ด, Micro:bit & ฝึกสอน AI',
    desc: 'เข้าสู่ห้องปฏิบัติการ Scratch, Python, Micro:bit และ Kids AI Studio Hub ทันที',
    icon: Code2,
    accent: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60',
  },
];

function getRecommendedGoals(grade: OnboardingGrade, focus: OnboardingFocus): Array<{
  goalText: string;
  goalCategory: OnboardingWizardResult['goalCategory'];
  targetModuleKey: string;
  targetSubSection?: string;
  missionLabel: string;
}> {
  if (focus === 'onet') {
    return [
      {
        goalText: `ฝึกทำข้อสอบ O-NET ตัวชี้วัด ว 4.2 ${grade}/1 อย่างน้อย 1 ชุด`,
        goalCategory: 'thinking',
        targetModuleKey: 'examArena',
        missionLabel: 'คลังข้อสอบ O-NET 20 ชุด',
      },
      {
        goalText: 'ฝึกออกแบบผังงาน Flowchart และคาดการณ์ผลลัพธ์',
        goalCategory: 'thinking',
        targetModuleKey: 'thinking',
        targetSubSection: 'flowchart',
        missionLabel: 'ห้องแล็บผังงาน Flowchart',
      },
    ];
  }
  if (focus === 'creative') {
    return [
      {
        goalText: 'ฝึกสอนโมเดล AI จำแนกภาพด้วยตนเองใน Kids AI Lab',
        goalCategory: 'thinking',
        targetModuleKey: 'kidsAILab',
        missionLabel: 'Kids AI Studio Hub',
      },
      {
        goalText: 'เขียนโค้ดบล็อก Scratch หรือจำลองบอร์ด Micro:bit 1 ชิ้นงาน',
        goalCategory: 'coding',
        targetModuleKey: 'codingLab',
        targetSubSection: grade === 'ป.4' ? 'scratch' : 'microbit',
        missionLabel: grade === 'ป.4' ? 'Scratch Studio' : 'Micro:bit V2 Simulator',
      },
    ];
  }
  if (grade === 'ป.4') {
    return [
      {
        goalText: 'เรียนรู้วิธีตั้งรหัสผ่านปลอดภัยและข้อมูลส่วนบุคคล (PDPA)',
        goalCategory: 'safety',
        targetModuleKey: 'safety',
        targetSubSection: 'pdpaLab',
        missionLabel: 'โมดูล 1: ความปลอดภัย & PDPA',
      },
      {
        goalText: 'ฝึกเล่นเกมเหตุผลเชิงตรรกะและอัลกอริทึมเบื้องต้น',
        goalCategory: 'thinking',
        targetModuleKey: 'thinking',
        targetSubSection: 'logicLab',
        missionLabel: 'โมดูล 2: การคิดเชิงคำนวณ',
      },
    ];
  }
  if (grade === 'ป.5') {
    return [
      {
        goalText: 'ฝึกออกแบบผังงาน Flowchart และตรวจสอบเงื่อนไข',
        goalCategory: 'thinking',
        targetModuleKey: 'thinking',
        targetSubSection: 'flowchart',
        missionLabel: 'โมดูล 2: Flowchart Lab',
      },
      {
        goalText: 'ฝึกหาและแก้ไขข้อผิดพลาดของโค้ดใน Debug Lab',
        goalCategory: 'coding',
        targetModuleKey: 'codingLab',
        targetSubSection: 'debugLab',
        missionLabel: 'โมดูล 3: Debug Lab',
      },
    ];
  }
  return [
    {
      goalText: 'ฝึกสืบค้นข้อมูลขั้นสูงและรู้เท่าทันกฎหมาย PDPA ป.6',
      goalCategory: 'safety',
      targetModuleKey: 'safety',
      targetSubSection: 'searchLab',
      missionLabel: 'โมดูล 1: สืบค้นข้อมูล & PDPA',
    },
    {
      goalText: 'ทำข้อสอบ O-NET ป.6 เชิงวิเคราะห์ชุดแรกให้สำเร็จ',
      goalCategory: 'thinking',
      targetModuleKey: 'examArena',
      missionLabel: 'คลังข้อสอบ O-NET ป.6',
    },
  ];
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  onClose,
  studentName,
  initialGrade,
  onCompleteOnboarding,
}) => {
  const defaultGrade: OnboardingGrade = initialGrade?.includes('6')
    ? 'ป.6'
    : initialGrade?.includes('5')
    ? 'ป.5'
    : 'ป.4';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [grade, setGrade] = useState<OnboardingGrade>(defaultGrade);
  const [focus, setFocus] = useState<OnboardingFocus>('foundation');
  const [selectedGoalIndex, setSelectedGoalIndex] = useState<number>(0);

  if (!isOpen) return null;

  const goals = getRecommendedGoals(grade, focus);
  const activeGoal = goals[selectedGoalIndex] || goals[0];

  const handleFinish = () => {
    soundEffects.playSuccess();
    onCompleteOnboarding({
      grade,
      focus,
      goalText: activeGoal.goalText,
      goalCategory: activeGoal.goalCategory,
      targetModuleKey: activeGoal.targetModuleKey,
      targetSubSection: activeGoal.targetSubSection,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-wizard-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              คู่มือเริ่มต้นอัจฉริยะ · ขั้นตอนที่ {step} จาก 3
            </div>
            <h2 id="onboarding-wizard-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              ตั้งค่าเส้นทางการเรียนรู้สำหรับ {studentName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              เลือกชั้นเรียนและเป้าหมายที่สนใจ เพื่อให้ระบบจัดภารกิจแรกที่เหมาะสมที่สุดให้ทันที
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคู่มือเริ่มต้น"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, label: '1. ชั้นเรียน & แนวทาง' },
            { num: 2, label: '2. เป้าหมายวันนี้' },
            { num: 3, label: '3. พร้อมเริ่มภารกิจ' },
          ].map((s) => (
            <div
              key={s.num}
              className={`px-3 py-2 rounded-xl text-xs font-bold text-center border transition-colors ${
                step === s.num
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : step > s.num
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {/* Step 1: Grade & Focus */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                1.1 ตอนนี้คุณเรียนอยู่ระดับชั้นใด?
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {GRADE_OPTIONS.map((item) => {
                  const active = grade === item.grade;
                  return (
                    <button
                      key={item.grade}
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        setGrade(item.grade);
                        setSelectedGoalIndex(0);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/20'
                          : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base font-black text-slate-900 dark:text-white">{item.grade}</span>
                        {active && <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                      </div>
                      <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                        {item.standard}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                        {item.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                1.2 วันนี้อยากเน้นเรียนรู้ด้านไหนเป็นพิเศษ?
              </div>
              <div className="space-y-2.5">
                {FOCUS_OPTIONS.map((opt) => {
                  const IconComp = opt.icon;
                  const active = focus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        setFocus(opt.id);
                        setSelectedGoalIndex(0);
                      }}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/20'
                          : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${opt.accent}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">{opt.title}</span>
                          {active && <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Daily Goal Selection */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>เลือกเป้าหมายการเรียนรู้วันนี้สำหรับชั้น {grade} (รับโบนัส +20 XP เมื่อทำสำเร็จ):</span>
            </div>

            <div className="space-y-3">
              {goals.map((g, idx) => {
                const active = selectedGoalIndex === idx;
                return (
                  <button
                    key={g.goalText}
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      setSelectedGoalIndex(idx);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/20'
                        : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        ห้องเรียนปลายทาง: {g.missionLabel}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        {g.goalText}
                      </div>
                    </div>
                    {active && <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Ready Summary */}
        {step === 3 && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  เส้นทางที่แนะนำสำหรับคุณ · ชั้น {grade}
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  ภารกิจแรก: {activeGoal.missionLabel}
                </h3>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">ระดับชั้นที่เลือก:</span>
                <span className="font-bold text-slate-900 dark:text-white">{grade}</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">เป้าหมายวันนี้:</span>
                <span className="font-bold text-right text-slate-900 dark:text-white">{activeGoal.goalText}</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setStep((s) => (s === 3 ? 2 : 1));
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>ย้อนกลับ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              ข้ามไปก่อน
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span>ถัดไป</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>บันทึกและเข้าภารกิจแรกทันที</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
