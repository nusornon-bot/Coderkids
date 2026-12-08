import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck, CheckCircle2, XCircle, Flag, MessageSquareWarning } from 'lucide-react';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface OnlineGroomingLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface GroomingCase {
  id: string;
  senderName: string;
  channel: string;
  messages: Array<{ from: 'other' | 'me'; text: string }>;
  isSafe: boolean;
  redFlags: string[];
  options: Array<{
    text: string;
    isCorrect: boolean;
    feedback: string;
  }>;
}

const GROOMING_CASES: GroomingCase[] = [
  {
    id: 'groom_1',
    senderName: 'ProBuilder_999 (คนแปลกหน้าในเกม)',
    channel: 'แชทส่วนตัวในเกมออนไลน์',
    messages: [
      { from: 'other', text: 'น้องสร้างบ้านในเกมสวยมากเลย เก่งกว่าคนอื่นในเซิร์ฟอีกนะ!' },
      { from: 'other', text: 'พี่อยากส่งของขวัญพิเศษให้ แต่ขอคุยในแชทลับสองคนนะ อย่าบอกพ่อแม่ล่ะ เดี๋ยวเขาไม่เข้าใจ' },
    ],
    isSafe: false,
    redFlags: [
      'ชมเชยเกินจริงเพื่อสร้างความไว้วางใจอย่างรวดเร็ว (Love Bombing)',
      'ชวนย้ายไปคุยลับหลังและสั่งว่า "ห้ามบอกพ่อแม่" — สัญญาณอันตรายอันดับ 1 ของ Online Grooming',
    ],
    options: [
      {
        text: 'เก็บเป็นความลับตามที่พี่เขาขอ เพราะกลัวไม่ได้ของขวัญในเกม',
        isCorrect: false,
        feedback: 'อันตรายมาก! ผู้ใหญ่ที่หวังดีจริงจะไม่มีวันสั่งให้เด็กเก็บความลับจากพ่อแม่หรือผู้ปกครอง',
      },
      {
        text: 'ปฏิเสธทันที ไม่ย้ายแอปแชท กดบล็อก-รายงาน และนำหน้าจอแชทไปให้ผู้ปกครองดู',
        isCorrect: true,
        feedback: 'ถูกต้องยอดเยี่ยม! การไม่เก็บความลับจากผู้ปกครองและหยุดคุยทันทีคือเกราะป้องกันที่ดีที่สุด',
      },
      {
        text: 'ลองคุยต่ออีกหน่อยเพื่อดูว่าเขาจะแจกของขวัญจริงไหม',
        isCorrect: false,
        feedback: 'ไม่ควรคุยต่อ เพราะผู้ไม่หวังดีจะค่อย ๆ ตะล่อมขอข้อมูลส่วนตัวหรือรูปภาพในขั้นตอนถัดไป',
      },
    ],
  },
  {
    id: 'groom_2',
    senderName: 'CuteCat_Studio (เพื่อนใหม่ที่เพิ่งรู้จักออนไลน์)',
    channel: 'ข้อความส่วนตัวบนโซเชียล',
    messages: [
      { from: 'other', text: 'เราก็อยู่ ป.5 เหมือนกันเลย ขอเปิดกล้องวิดีโอคอลดูหน้าหน่อยได้ไหม แล้วส่งรูปชุดนักเรียนมาให้ดูด้วยนะ' },
      { from: 'other', text: 'ถ้าไม่ส่งมาจะโกรธแล้วนะ จะไม่เล่นเกมด้วยอีกเลย' },
    ],
    isSafe: false,
    redFlags: [
      'กดดันทางอารมณ์ ("ถ้าไม่ส่งจะโกรธ/ไม่เล่นด้วย") เพื่อให้ทำตาม',
      'ขอเปิดกล้องและขอรูปถ่ายชุดนักเรียน ซึ่งระบุตัวตนและโรงเรียนจริงได้',
    ],
    options: [
      {
        text: 'ปฏิเสธชัดเจนว่า "ไม่สะดวกเปิดกล้องและไม่ส่งรูปส่วนตัว" แล้วแจ้งพ่อแม่หรือคุณครู',
        isCorrect: true,
        feedback: 'ยอดเยี่ยมมาก! เพื่อนที่ดีต้องเคารพขอบเขต (Boundaries) ของเรา และไม่บังคับให้ส่งรูปส่วนตัว',
      },
      {
        text: 'ส่งรูปชุดนักเรียนไปให้ดูแค่แป๊บเดียวแล้วค่อยกดยกเลิกข้อความ',
        isCorrect: false,
        feedback: 'เสี่ยงมาก เพราะอีกฝ่ายสามารถแคปหน้าจอไว้ได้ภายในเสี้ยววินาที และอาจใช้ข่มขู่ในภายหลัง',
      },
      {
        text: 'เปิดกล้องคุยสั้น ๆ เพราะเขาก็บอกว่าอายุเท่ากัน',
        isCorrect: false,
        feedback: 'บนโลกออนไลน์ใครก็สามารถปลอมอายุและรูปโปรไฟล์ได้ อย่าเปิดกล้องกับคนที่ไม่เคยรู้จักในชีวิตจริง',
      },
    ],
  },
  {
    id: 'groom_3',
    senderName: 'GamerUncle_VIP',
    channel: 'กลุ่มแชทแฟนคลับเกม',
    messages: [
      { from: 'other', text: 'เสาร์นี้พี่ผ่านไปแถวโรงเรียนน้องพอดี ออกมาเจอกันที่ร้านขนมหน้าห้างคนเดียวไหม พี่ซื้อหูฟังเกมมิ่งมาฝาก' },
    ],
    isSafe: false,
    redFlags: [
      'ชวนนัดเจอตัวจริงแบบ "มาคนเดียว" โดยล่อด้วยของขวัญราคาแพง',
      'พยายามรู้พิกัดโรงเรียนและเวลาที่อยู่ลำพัง',
    ],
    options: [
      {
        text: 'ห้ามนัดเจอคนรู้จักออนไลน์ตามลำพังเด็ดขาด หยุดคุย บันทึกหลักฐาน และบอกพ่อแม่ทันที',
        isCorrect: true,
        feedback: 'ถูกต้องที่สุด! กฎเหล็กความปลอดภัยเด็ก: ห้ามนัดเจอคนแปลกหน้าออนไลน์โดยเด็ดขาด',
      },
      {
        text: 'ไปเจอได้ถ้าชวนเพื่อนสนิทวัยเดียวกันไปเป็นเพื่อนอีก 1 คน',
        isCorrect: false,
        feedback: 'ยังไม่ปลอดภัย เด็กไม่ควรไปพบคนแปลกหน้าออนไลน์โดยไม่มีผู้ปกครองรับรู้และดูแล',
      },
    ],
  },
  {
    id: 'groom_4',
    senderName: 'ต้นกล้า (เพื่อนร่วมห้อง ป.5/1 ที่รู้จักตัวจริง)',
    channel: 'กลุ่มโครงงาน Scratch (มีคุณครูอยู่ในกลุ่ม)',
    messages: [
      { from: 'other', text: 'พรุ่งนี้หลังเลิกเรียนเราช่วยกันสรุปผังงาน Flowchart ที่ห้องสมุดโรงเรียนกันไหม เดี๋ยวขออนุญาตคุณแม่กับครูประจำชั้นไว้ก่อนนะ' },
    ],
    isSafe: true,
    redFlags: [],
    options: [
      {
        text: 'ปลอดภัยและเหมาะสม เพราะเป็นเพื่อนร่วมชั้นที่รู้จักตัวจริง นัดในพื้นที่โรงเรียน และแจ้งผู้ปกครองกับครูทราบ',
        isCorrect: true,
        feedback: 'ถูกต้อง! การสื่อสารที่โปร่งใส มีผู้ปกครองและครูรับรู้ อยู่ในพื้นที่ปลอดภัย ถือเป็นขอบเขตที่ดี',
      },
      {
        text: 'อันตราย ต้องบล็อกเพื่อนร่วมห้องทุกคนที่ชวนทำการบ้าน',
        isCorrect: false,
        feedback: 'กรณีนี้เป็นเพื่อนที่รู้จักในชีวิตจริง สื่อสารโปร่งใสในกลุ่มที่มีครู และขออนุญาตผู้ปกครองก่อน จึงปลอดภัยครับ',
      },
    ],
  },
];

export const OnlineGroomingLab: React.FC<OnlineGroomingLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const currentCase = GROOMING_CASES[activeIdx];
  const chosenIdx = answers[currentCase.id];

  const handleChoose = (optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [currentCase.id]: optIdx }));
    const isCorrect = currentCase.options[optIdx].isCorrect;
    if (isCorrect) {
      soundEffects.play('correct');
      setSolvedIds((prev) => {
        const next = prev.includes(currentCase.id) ? prev : [...prev, currentCase.id];
        if (next.length === GROOMING_CASES.length && !isCompleted) {
          onComplete(25, 'ผ่านภารกิจรู้ทันการล่อลวงออนไลน์ (Online Grooming & Safe Boundaries)');
        }
        return next;
      });
    } else {
      soundEffects.play('error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ภารกิจที่ 2 · ความปลอดภัยจากคนแปลกหน้า (Online Grooming &amp; Safe Boundaries) · แก้แล้ว {solvedIds.length}/{GROOMING_CASES.length} เคส
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            จับสัญญาณอันตราย (Red Flags) และตั้งขอบเขตปลอดภัยกับคนแปลกหน้า
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            อ่านบทสนทนาจำลองแล้วแยกแยะให้ได้ว่ากรณีใดปลอดภัยหรือเสี่ยงต่อการล่อลวงออนไลน์ พร้อมเลือกวิธีปฏิเสธอย่างถูกต้อง
          </p>
        </div>
      </div>

      {/* Case Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {GROOMING_CASES.map((c, idx) => {
          const solved = solvedIds.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeIdx === idx
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>สถานการณ์ {idx + 1}</span>
              {solved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>
          );
        })}
      </div>

      {/* Two-zone inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Chat Simulation Screen */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{currentCase.senderName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{currentCase.channel}</div>
            </div>
            <MessageSquareWarning className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          </div>

          <div className="space-y-3">
            {currentCase.messages.map((m, i) => (
              <div
                key={i}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 leading-relaxed"
              >
                {m.text}
              </div>
            ))}
          </div>

          {/* Red Flags Revealed After Answering */}
          {chosenIdx !== undefined && (
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-xs font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                {currentCase.isSafe ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>ผลการวิเคราะห์: บทสนทนาที่ปลอดภัยและโปร่งใส</span>
                  </>
                ) : (
                  <>
                    <Flag className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>สัญญาณอันตราย (Red Flags) ที่ตรวจพบ:</span>
                  </>
                )}
              </div>
              {currentCase.redFlags.length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {currentCase.redFlags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  ไม่พบสัญญาณอันตราย เพราะรู้จักตัวจริง สื่อสารเปิดเผย และแจ้งผู้ปกครอง/ครูทราบก่อนเสมอ
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Decision Choices & Golden Rules */}
        <div className="lg:col-span-6 space-y-4">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            คุณจะตอบสนองต่อข้อความนี้อย่างไร?
          </div>

          <div className="space-y-2.5">
            {currentCase.options.map((opt, idx) => {
              const isSelected = chosenIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleChoose(idx)}
                  className={`w-full text-left p-4 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? opt.isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100 font-semibold'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-700 text-rose-950 dark:text-rose-100 font-semibold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center shrink-0 mt-0.5 text-[11px] font-mono">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt.text}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {chosenIdx !== undefined && (
            <div
              className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
                currentCase.options[chosenIdx].isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
              }`}
            >
              {currentCase.options[chosenIdx].isCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <strong>
                  {currentCase.options[chosenIdx].isCorrect ? 'ตัดสินใจได้ปลอดภัย: ' : 'ระวังความเสี่ยง: '}
                </strong>
                {currentCase.options[chosenIdx].feedback}
              </div>
            </div>
          )}

          {/* 3 Safety Boundaries Summary */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>กฎ 3 ไม่ เมื่อเจอคนแปลกหน้าออนไลน์</span>
            </div>
            <p>1. <strong>ไม่เก็บความลับ</strong> จากพ่อแม่หรือครูเมื่อมีคนแปลกหน้าชวนคุยลับ ๆ</p>
            <p>2. <strong>ไม่ส่งรูป/เปิดกล้อง</strong> หรือบอกชื่อโรงเรียน ที่อยู่ และเวลาที่อยู่คนเดียว</p>
            <p>3. <strong>ไม่นัดเจอตัวจริง</strong> กับคนรู้จักออนไลน์โดยลำพังไม่ว่าเขาจะให้ของขวัญอะไรก็ตาม</p>
          </div>
        </div>
      </div>
    </div>
  );
};
