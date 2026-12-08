import React, { useState, useMemo } from 'react';
import {
  Footprints,
  Lock,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  evaluatePrivacySandbox,
  type PrivacySandboxSettings,
} from '../../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface DigitalFootprintLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

const INITIAL_SETTINGS: PrivacySandboxSettings = {
  privateAccount: false,
  hideLocationTag: false,
  approvePhotoTags: false,
  hideSchoolUniformAndClass: false,
  useCartoonAvatar: false,
  blockStrangerDm: false,
};

const PRIVACY_TOGGLES: Array<{
  key: keyof PrivacySandboxSettings;
  title: string;
  desc: string;
}> = [
  {
    key: 'privateAccount',
    title: 'ตั้งค่าบัญชีเป็น "ส่วนตัว" (Private Account)',
    desc: 'อนุมัติเฉพาะเพื่อนและครอบครัวที่รู้จักจริงให้เห็นโพสต์',
  },
  {
    key: 'hideLocationTag',
    title: 'ปิดการเช็กอินพิกัด GPS ในภาพถ่ายและโพสต์',
    desc: 'ไม่เปิดเผยที่อยู่บ้าน ร้านประจำ หรือเวลาที่ไม่อยู่บ้านแบบเรียลไทม์',
  },
  {
    key: 'approvePhotoTags',
    title: 'เปิดระบบตรวจสอบก่อนให้ผู้อื่นแท็กรูปภาพ',
    desc: 'ป้องกันไม่ให้ภาพหลุดหรือภาพที่เราไม่ยินยอมปรากฏบนโปรไฟล์',
  },
  {
    key: 'hideSchoolUniformAndClass',
    title: 'ไม่โพสต์รูปป้ายชื่อโรงเรียน เลขห้อง และชุดนักเรียน',
    desc: 'ลดความเสี่ยงที่ผู้ไม่หวังดีจะสะกดรอยหรือแอบอ้างมารับที่โรงเรียน',
  },
  {
    key: 'useCartoonAvatar',
    title: 'ใช้อวตารการ์ตูนในบัญชีสาธารณะหรือเกมออนไลน์',
    desc: 'ปกป้องใบหน้าจริงจากการถูกนำไปแอบอ้างหรือตัดต่อด้วย AI',
  },
  {
    key: 'blockStrangerDm',
    title: 'จำกัดข้อความส่วนตัว (DM) เฉพาะเพื่อนที่รู้จัก',
    desc: 'สกัดกั้นมิจฉาชีพและคนแปลกหน้าไม่ให้ทักแชทส่งลิงก์อันตราย',
  },
];

interface DraftPostCase {
  id: string;
  draftText: string;
  shouldPost: boolean;
  thinkNotes: string[];
  explanation: string;
}

const THINK_CASES: DraftPostCase[] = [
  {
    id: 'post-angry',
    draftText: '"วันนี้เพื่อนห้อง ป.6/2 ชื่อบีม ทำโครงงานพังหมดเลย นิสัยแย่มาก อย่าไปคบนะทุกคน!"',
    shouldPost: false,
    thinkNotes: ['ไม่ Kind (ทำร้ายจิตใจ)', 'ไม่ Helpful (ไม่ได้ช่วยแก้ปัญหา)', 'ไม่ Necessary (สร้างรอยเท้าดิจิทัลด้านลบ)'],
    explanation:
      'โพสต์ประจานเพื่อนสร้างรอยเท้าดิจิทัลที่ทำลายความสัมพันธ์และอาจผิดกฎหมายหมิ่นประมาท แม้ลบทีหลังก็อาจมีคนแคปหน้าจอเก็บไว้แล้ว ควรพูดคุยแก้ปัญหากันตรงๆ หรือปรึกษาครู',
  },
  {
    id: 'post-project',
    draftText: '"ภูมิใจจัง! วันนี้ทดลองเขียนโค้ด Micro:bit วัดอุณหภูมิห้องเรียนสำเร็จแล้ว ขอบคุณเพื่อนในกลุ่มที่ช่วยกันดีบั๊กนะ"',
    shouldPost: true,
    thinkNotes: ['True (เป็นความจริง)', 'Inspiring (สร้างแรงบันดาลใจ)', 'Kind (ขอบคุณเพื่อนอย่างสุภาพ)'],
    explanation:
      'โพสต์นี้ผ่านเกณฑ์ T-H-I-N-K ครบถ้วน ไม่มีข้อมูลส่วนตัวรั่วไหล และสร้างรอยเท้าดิจิทัลเชิงบวกที่น่าภูมิใจเมื่อย้อนกลับมาดูในอีก 5 ปีข้างหน้า!',
  },
];

export const DigitalFootprintLab: React.FC<DigitalFootprintLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [settings, setSettings] = useState<PrivacySandboxSettings>(INITIAL_SETTINGS);
  const [thinkAnswers, setThinkAnswers] = useState<Record<string, 'post' | 'hold'>>({});

  const result = useMemo(() => evaluatePrivacySandbox(settings), [settings]);

  const thinkCorrectCount = THINK_CASES.filter((c) => {
    const ans = thinkAnswers[c.id];
    if (!ans) return false;
    return c.shouldPost ? ans === 'post' : ans === 'hold';
  }).length;

  const canComplete = result.protectionScore >= 80 && thinkCorrectCount === THINK_CASES.length;

  const handleToggle = (key: keyof PrivacySandboxSettings) => {
    soundEffects.play('click');
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleClaimCompletion = () => {
    if (!canComplete) return;
    soundEffects.play('victory');
    onComplete(20, 'ตั้งค่าความเป็นส่วนตัวและประเมินรอยเท้าดิจิทัลผ่านเกณฑ์ปลอดภัยสูง');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          ภารกิจที่ 6 · รอยเท้าดิจิทัลและความเป็นส่วนตัว (Digital Footprint &amp; Privacy)
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
          จำลองตั้งค่าความเป็นส่วนตัว &amp; กลั่นกรองก่อนโพสต์ด้วยกฎ T-H-I-N-K
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          ลองเปิด-ปิดการตั้งค่าความเป็นส่วนตัวทางซ้าย แล้วสังเกตว่า "คนแปลกหน้าและภาพลักษณ์ในอีก 5 ปีข้างหน้า" มองเห็นข้อมูลอะไรของคุณบ้าง
        </p>
      </div>

      {/* Two-zone Privacy Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 6 Privacy Toggles */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                แผงตั้งค่าความเป็นส่วนตัวโปรไฟล์จำลอง
              </h4>
            </div>
            <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              {result.protectedItems.length}/6 เปิดใช้งาน
            </span>
          </div>

          <div className="space-y-2.5">
            {PRIVACY_TOGGLES.map((item) => {
              const checked = settings[item.key];
              return (
                <label
                  key={item.key}
                  className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    checked
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggle(item.key)}
                    className="w-5 h-5 mt-0.5 rounded accent-emerald-600 cursor-pointer shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {/* Right: Stranger & 5-Year Future Preview */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-0.5">
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>มุมมองของคนแปลกหน้า &amp; ผลลัพธ์ในอีก 5 ปีข้างหน้า</span>
              </div>
              <div
                className={`text-base font-bold ${
                  result.exposureLevel === 'safe'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : result.exposureLevel === 'moderate'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {result.exposureLabel}
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {result.protectionScore}%
            </div>
          </div>

          {/* Exposed items */}
          {result.exposedItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>ข้อมูลที่ยังรั่วไหลสู่สาธารณะ ({result.exposedItems.length} จุด)</span>
              </div>
              <ul className="space-y-1.5">
                {result.exposedItems.map((txt) => (
                  <li
                    key={txt}
                    className="text-xs text-rose-900 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl px-3 py-2"
                  >
                    {txt}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Protected items */}
          {result.protectedItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>เกราะป้องกันที่เปิดใช้งานแล้ว ({result.protectedItems.length} จุด)</span>
              </div>
              <ul className="space-y-1.5">
                {result.protectedItems.map((txt) => (
                  <li
                    key={txt}
                    className="text-xs text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-xl px-3 py-2"
                  >
                    {txt}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* THINK Pre-Post Filter Exercise */}
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                ด่านคัดกรองก่อนโพสต์ด้วยกฎ T-H-I-N-K
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <span className="font-bold">T</span>rue (จริงไหม) · <span className="font-bold">H</span>elpful (มีประโยชน์ไหม) · <span className="font-bold">I</span>nspiring (สร้างสรรค์ไหม) · <span className="font-bold">N</span>ecessary (จำเป็นไหม) · <span className="font-bold">K</span>ind (อ่อนโยนสุภาพไหม)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-indigo-700 dark:text-indigo-400">
            คัดกรองถูก {thinkCorrectCount} / {THINK_CASES.length} โพสต์
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {THINK_CASES.map((item) => {
            const ans = thinkAnswers[item.id];
            const isCorrect = ans ? (item.shouldPost ? ans === 'post' : ans === 'hold') : false;
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <div className="text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed bg-slate-50 dark:bg-slate-800/70 p-3 rounded-lg">
                  {item.draftText}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(item.shouldPost ? 'correct' : 'error');
                      setThinkAnswers((prev) => ({ ...prev, [item.id]: 'post' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      ans === 'post'
                        ? item.shouldPost
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    เหมาะสม — โพสต์ได้
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(!item.shouldPost ? 'correct' : 'error');
                      setThinkAnswers((prev) => ({ ...prev, [item.id]: 'hold' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      ans === 'hold'
                        ? !item.shouldPost
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    ไม่ผ่าน THINK — ยกเลิกโพสต์
                  </button>
                </div>

                {ans && (
                  <div
                    className={`p-3 rounded-xl text-xs space-y-1 ${
                      isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                      <span>{isCorrect ? 'ตัดสินใจถูกต้อง!' : 'ลองพิจารณากฎ T-H-I-N-K อีกครั้ง'}</span>
                    </div>
                    <p>{item.explanation}</p>
                    <div className="text-[11px] opacity-85 pt-0.5">
                      เกณฑ์วิเคราะห์: {item.thinkNotes.join(' · ')}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
          <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              เงื่อนไขผ่าน: คะแนนความปลอดภัยตั้งแต่ 80% ขึ้นไป ({result.protectionScore}%) และคัดกรองโพสต์ถูกครบ {THINK_CASES.length} ข้อ
            </span>
          </div>
          <button
            type="button"
            disabled={!canComplete}
            onClick={handleClaimCompletion}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              canComplete
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{isCompleted ? 'ผ่านภารกิจที่ 6 แล้ว' : 'ยืนยันผ่านภารกิจ (+20 XP)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
