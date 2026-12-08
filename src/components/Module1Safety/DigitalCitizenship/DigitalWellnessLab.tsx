import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Eye,
  Volume2,
  Moon,
  Sparkles,
} from 'lucide-react';
import {
  evaluateWellnessPlan,
  type WellnessPlanInput,
} from '../../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface DigitalWellnessLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

const DEFAULT_PLAN: WellnessPlanInput = {
  sleepHours: 7,
  studyHours: 7,
  offlinePlayHours: 1,
  eduScreenHours: 2,
  funScreenHours: 4,
  noScreenBeforeBed: false,
  headphoneVolumePercent: 80,
};

export const DigitalWellnessLab: React.FC<DigitalWellnessLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [plan, setPlan] = useState<WellnessPlanInput>(DEFAULT_PLAN);
  const [ergoChecked, setErgoChecked] = useState<Record<string, boolean>>({
    posture: false,
    distance: false,
    lighting: false,
  });

  // Live 20-20-20 Eye Break Timer
  const [timerMode, setTimerMode] = useState<'study20m' | 'rest20s'>('rest20s');
  const [secondsLeft, setSecondsLeft] = useState<number>(20);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [timerFinishedNotice, setTimerFinishedNotice] = useState<string>('');

  const evalResult = useMemo(() => evaluateWellnessPlan(plan), [plan]);

  useEffect(() => {
    if (!isTimerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          soundEffects.play('correct');
          setTimerFinishedNotice(
            timerMode === 'rest20s'
              ? 'ครบ 20 วินาทีแล้ว! ดวงตาได้ผ่อนคลาย พร้อมกลับไปเรียนรู้ต่อได้อย่างสดชื่น'
              : 'ครบ 20 นาทีแล้ว! กดสลับไปโหมดพักสายตา 20 วินาที แล้วมองออกไปไกล 20 ฟุต (6 เมตร)'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, timerMode]);

  const switchTimerMode = (mode: 'study20m' | 'rest20s') => {
    setIsTimerRunning(false);
    setTimerMode(mode);
    setSecondsLeft(mode === 'rest20s' ? 20 : 20 * 60);
    setTimerFinishedNotice('');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleApplyBalancedPreset = () => {
    soundEffects.play('click');
    setPlan({
      sleepHours: 9.5,
      studyHours: 8,
      offlinePlayHours: 3,
      eduScreenHours: 2,
      funScreenHours: 1.5,
      noScreenBeforeBed: true,
      headphoneVolumePercent: 55,
    });
  };

  const handleClaimCompletion = () => {
    if (!evalResult.passed) return;
    soundEffects.play('victory');
    onComplete(20, 'ออกแบบตารางสมดุลเวลาหน้าจอ 24 ชม. และสุขภาวะดิจิทัลผ่านเกณฑ์');
  };

  const segments = [
    { label: 'นอนหลับ', hours: plan.sleepHours, color: 'bg-indigo-600' },
    { label: 'เรียน/การบ้าน', hours: plan.studyHours, color: 'bg-sky-500' },
    { label: 'กิจกรรมไม่ใช้จอ', hours: plan.offlinePlayHours, color: 'bg-emerald-500' },
    { label: 'จอเพื่อการเรียน', hours: plan.eduScreenHours, color: 'bg-teal-500' },
    { label: 'จอความบันเทิง', hours: plan.funScreenHours, color: 'bg-amber-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ภารกิจที่ 1 · สุขภาวะดิจิทัล (Digital Health &amp; Wellness) · ว 4.2 ป.4–6
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            วางแผนตารางสมดุล 24 ชั่วโมง &amp; นาฬิกาพักสายตา 20-20-20
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            ปรับสไลเดอร์เพื่อออกแบบตารางชีวิตประจำวันครบ 24 ชั่วโมง โดยให้การนอนหลับ กิจกรรมกลางแจ้ง เวลาหน้าจอ และระดับเสียงหูฟังสมดุลปลอดภัย
          </p>
        </div>
        <button
          type="button"
          onClick={handleApplyBalancedPreset}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          โหลดตัวอย่างตารางสมดุล
        </button>
      </div>

      {/* Two-zone interactive sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Sliders & 24-Hour Visualizer */}
        <div className="lg:col-span-7 space-y-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
          {/* Live 24-hour Stacked Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                สัดส่วนเวลาใน 1 วัน (เป้าหมาย 24.0 ชั่วโมง)
              </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  evalResult.isValid24Hours
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                รวม {evalResult.totalHours.toFixed(1)} / 24.0 ชม.
              </span>
            </div>
            <div className="w-full h-5 rounded-lg bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
              {segments.map((seg) => {
                const widthPct = Math.min(100, (seg.hours / Math.max(24, evalResult.totalHours)) * 100);
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={seg.label}
                    style={{ width: `${widthPct}%` }}
                    title={`${seg.label}: ${seg.hours} ชม.`}
                    className={`${seg.color} h-full transition-all duration-150`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {segments.map((seg) => (
                <span key={seg.label} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className={`w-2.5 h-2.5 rounded-xs ${seg.color}`} />
                  <span>{seg.label} {seg.hours} ชม.</span>
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Labeled Sliders */}
          <div className="space-y-4 pt-2">
            {(
              [
                { key: 'sleepHours', label: 'การนอนหลับพักผ่อน (แนะนำ 8–10 ชม.)', min: 4, max: 12, step: 0.5 },
                { key: 'studyHours', label: 'เรียนที่โรงเรียนและทำการบ้าน', min: 3, max: 11, step: 0.5 },
                { key: 'offlinePlayHours', label: 'กิจกรรมกลางแจ้ง / กีฬา / ไม่ใช้จอ', min: 0, max: 6, step: 0.5 },
                { key: 'eduScreenHours', label: 'หน้าจอเพื่อการเรียนรู้ (โค้ดดิ้ง/ค้นคว้า)', min: 0, max: 5, step: 0.5 },
                { key: 'funScreenHours', label: 'หน้าจอเพื่อความบันเทิง (เกม/คลิป)', min: 0, max: 8, step: 0.5 },
              ] as const
            ).map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor={`slider-${item.key}`} className="font-medium text-slate-800 dark:text-slate-200">
                    {item.label}
                  </label>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                    {plan[item.key]} ชม.
                  </span>
                </div>
                <input
                  id={`slider-${item.key}`}
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={plan[item.key]}
                  onChange={(e) =>
                    setPlan((prev) => ({ ...prev, [item.key]: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
            ))}

            {/* Headphone 60/60 Rule Slider */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-volume" className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>ระดับความดังหูฟัง (กฎ 60/60: ไม่เกิน 60%)</span>
                </label>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    plan.headphoneVolumePercent <= 60
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {plan.headphoneVolumePercent}%
                </span>
              </div>
              <input
                id="slider-volume"
                type="range"
                min={20}
                max={100}
                step={5}
                value={plan.headphoneVolumePercent}
                onChange={(e) =>
                  setPlan((prev) => ({
                    ...prev,
                    headphoneVolumePercent: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>

            {/* Blue Light Before Bed Toggle */}
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-700 cursor-pointer">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>งดหน้าจอแสงสีฟ้าก่อนเข้านอนอย่างน้อย 1 ชั่วโมง</span>
              </span>
              <input
                type="checkbox"
                checked={plan.noScreenBeforeBed}
                onChange={(e) =>
                  setPlan((prev) => ({ ...prev, noScreenBeforeBed: e.target.checked }))
                }
                className="w-5 h-5 rounded accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Right Zone: Real-time Health Evaluation + 20-20-20 Live Timer */}
        <div className="lg:col-span-5 space-y-5">
          {/* Wellness Evaluation Deck */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">ผลการวิเคราะห์สมดุล</div>
                <div
                  className={`text-base font-bold ${
                    evalResult.passed
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {evalResult.statusLabel}
                </div>
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {evalResult.score}%
              </div>
            </div>

            <div className="space-y-2">
              {evalResult.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start gap-2.5 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                >
                  {chk.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{chk.label}</div>
                    <div className="text-slate-500 dark:text-slate-400">{chk.tip}</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={!evalResult.passed}
              onClick={handleClaimCompletion}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                evalResult.passed
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isCompleted
                  ? 'บันทึกตารางสมดุลแล้ว (ผ่านภารกิจที่ 1)'
                  : evalResult.passed
                  ? 'ยืนยันตารางสมดุลและรับ +20 XP'
                  : 'ปรับเวลาให้ครบ 24 ชม. และผ่านอย่างน้อย 5 ข้อ'}
              </span>
            </button>
          </div>

          {/* Live 20-20-20 Eye Break Timer */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  นาฬิกาพักสายตา กฎ 20-20-20
                </h4>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => switchTimerMode('rest20s')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    timerMode === 'rest20s'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  พัก 20 วิ
                </button>
                <button
                  type="button"
                  onClick={() => switchTimerMode('study20m')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    timerMode === 'study20m'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  เรียน 20 นาที
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              ทุก 20 นาทีที่จ้องหน้าจอ ให้พักมองวัตถุไกลออกไป 20 ฟุต (ประมาณ 6 เมตร) เป็นเวลา 20 วินาที
            </p>

            <div className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-2 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
                <Clock className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTimerFinishedNotice('');
                    if (secondsLeft === 0) {
                      setSecondsLeft(timerMode === 'rest20s' ? 20 : 20 * 60);
                    }
                    setIsTimerRunning((v) => !v);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isTimerRunning ? 'หยุดชั่วคราว' : 'เริ่มจับเวลา'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTimerMode(timerMode)}
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="รีเซ็ตเวลา"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {timerFinishedNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {timerFinishedNotice}
              </div>
            )}

            {/* Quick Ergonomics Checklist */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                เช็กท่านั่งปลอดภัยขณะเรียน (Ergonomics)
              </div>
              {[
                { id: 'posture', label: 'นั่งหลังตรง เท้าวางราบกับพื้น ไม่ก้มคอจ้องจอ' },
                { id: 'distance', label: 'เว้นระยะห่างหน้าจอประมาณ 1 ช่วงแขน (50–70 ซม.)' },
                { id: 'lighting', label: 'เปิดไฟห้องให้สว่างเพียงพอ ไม่จ้องจอในที่มืดสนิท' },
              ].map((item) => (
                <label key={item.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(ergoChecked[item.id])}
                    onChange={(e) =>
                      setErgoChecked((prev) => ({ ...prev, [item.id]: e.target.checked }))
                    }
                    className="rounded accent-teal-600"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
