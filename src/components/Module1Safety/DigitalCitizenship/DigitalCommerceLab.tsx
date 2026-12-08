import React, { useState } from 'react';
import {
  ShoppingBag,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import {
  LOOT_BOX_COST_BAHT,
  simulateLootBoxPull,
  type LootBoxPullResult,
} from '../../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface DigitalCommerceLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface DarkPatternCase {
  id: string;
  title: string;
  mockHeader: string;
  mockBody: string;
  mockFinePrint: string;
  question: string;
  options: Array<{
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;
  }>;
}

const DARK_PATTERN_CASES: DarkPatternCase[] = [
  {
    id: 'free-trial',
    title: 'คดีที่ 1: ทดลองใช้ฟรี...แต่แอบต่ออายุอัตโนมัติ',
    mockHeader: 'รับเพชร VIP ฟรี 7 วัน! กดเริ่มเลยตอนนี้',
    mockBody: 'ใส่เลขบัตรผู้ปกครองเพื่อยืนยันตัวตน (วันนี้ 0 บาท!)',
    mockFinePrint: '*หลังจากครบ 7 วัน ระบบจะหักเงินอัตโนมัติ 399 บาท/เดือน หากไม่ยกเลิกล่วงหน้า 24 ชม.',
    question: 'กลอุบายการตลาด (Dark Pattern) ในหน้าจอนี้คืออะไร และควรทำอย่างไร?',
    options: [
      {
        id: 'a',
        label: 'กดรับเลยเพราะวันนี้ 0 บาท ไม่เสียเงินแน่นอน',
        isCorrect: false,
        feedback: 'ระวัง! ตัวอักษรขนาดเล็กด้านล่างระบุว่าเมื่อครบ 7 วันระบบจะหักเงินอัตโนมัติเดือนละ 399 บาททันที',
      },
      {
        id: 'b',
        label: 'กับดักต่ออายุอัตโนมัติ (Subscription Trap) — ห้ามกรอกบัตรเอง ต้องปรึกษาผู้ปกครองก่อนเสมอ',
        isCorrect: true,
        feedback: 'ถูกต้อง! แอปหลายแห่งซ่อนเงื่อนไขการหักเงินไว้ในตัวอักษรขนาดเล็ก นักเรียนต้องอ่านให้ครบและขออนุญาตผู้ปกครองก่อนทำรายการทางการเงินทุกครั้ง',
      },
      {
        id: 'c',
        label: 'กรอกเลขบัตรผู้ปกครองไปก่อนแล้วค่อยลบแอปทิ้ง จะไม่ถูกหักเงิน',
        isCorrect: false,
        feedback: 'การลบแอปไม่ได้ยกเลิกการสมัครสมาชิก! ระบบยังคงหักเงินทุกเดือนจนกว่าจะกดยกเลิกในบัญชีสโตร์',
      },
    ],
  },
  {
    id: 'hidden-ad',
    title: 'คดีที่ 2: รีวิวจากคนดังหรือโฆษณาแฝง?',
    mockHeader: 'คลิปยูทูบเบอร์คนโปรด: "ขนมเยลลี่สายรุ้ง อร่อยที่สุดในโลก!"',
    mockBody: 'น้องๆ ต้องซื้อตามนะ พี่กินทุกวันเลย ลิงก์สั่งซื้ออยู่ใต้คลิป (ใช้โค้ด RAINBOW ลด 5%)',
    mockFinePrint: 'หมายเหตุเล็กมุมล่าง: #Sponsored · ได้รับการสนับสนุนสินค้าและค่าตอบแทนจากแบรนด์',
    question: 'นักเรียนควรวิเคราะห์คลิปนี้อย่างไรอย่างรู้เท่าทันสื่อโฆษณา?',
    options: [
      {
        id: 'a',
        label: 'เชื่อทันที 100% เพราะยูทูบเบอร์คนโปรดไม่มีทางโกหกแน่นอน',
        isCorrect: false,
        feedback: 'แม้จะเป็นคนดังที่เราชอบ แต่คลิปที่มี #Sponsored คือโฆษณาที่ได้รับค่าจ้าง จึงมักนำเสนอเฉพาะด้านดีของสินค้า',
      },
      {
        id: 'b',
        label: 'รู้เท่าทันว่าเป็นโฆษณาแฝง (Sponsored Content) — ควรตรวจสอบข้อมูล อย./ส่วนผสม และความจำเป็นก่อนซื้อ',
        isCorrect: true,
        feedback: 'ยอดเยี่ยม! การสังเกตป้าย #Ad หรือ #Sponsored ช่วยให้เราแยกแยะระหว่างรีวิวทั่วไปกับโฆษณา และตัดสินใจซื้ออย่างมีเหตุผล',
      },
      {
        id: 'c',
        label: 'รีบกดสั่งซื้อตามลิงก์ทันทีเพราะได้ส่วนลด 5%',
        isCorrect: false,
        feedback: 'โค้ดส่วนลดมักใช้กระตุ้นให้เรารีบซื้อโดยไม่ทันคิด ควรเช็กก่อนว่าจำเป็นและปลอดภัยหรือไม่',
      },
    ],
  },
  {
    id: 'fake-timer',
    title: 'คดีที่ 3: นาฬิกานับถอยหลังเร่งให้รีบซื้อ',
    mockHeader: 'สกินมังกรทอง ลดพิเศษ 80%! เหลือเวลาอีก 00:02:14',
    mockBody: 'เหลือชิ้นสุดท้ายแล้ว! คนกำลังดูหน้านี้ 98 คน รีบเติมเงินก่อนหมดเขต!',
    mockFinePrint: 'เมื่อรีเฟรชหน้าเว็บในวันถัดไป นาฬิกาก็ยังนับถอยหลัง 00:05:00 ใหม่อีกครั้ง',
    question: 'เทคนิคนี้ใช้จิตวิทยาแบบใด และนักเรียนควรรับมืออย่างไร?',
    options: [
      {
        id: 'a',
        label: 'รีบโอนเงินเดี๋ยวนี้เลย เดี๋ยวคนอื่นแย่งซื้อหมด',
        isCorrect: false,
        feedback: 'ไอเทมดิจิทัลสามารถผลิตซ้ำได้ไม่จำกัด การขึ้นว่า "เหลือชิ้นสุดท้าย" มักเป็นเทคนิคเร่งให้เราตัดสินใจเร็วเกินไป',
      },
      {
        id: 'b',
        label: 'กลยุทธ์สร้างความเร่งด่วนเทียม (Fake Urgency) — หยุดพักคิด 24 ชม. และตั้งงบประมาณก่อนเสมอ',
        isCorrect: true,
        feedback: 'แม่นยำมาก! เทคนิค Fake Urgency และ FOMO (กลัวตกกระแส) ทำให้เราซื้อของที่ไม่จำเป็น การรอคิดทบทวน 24 ชม. ช่วยประหยัดเงินได้มาก',
      },
      {
        id: 'c',
        label: 'ชวนเพื่อนมาช่วยกันเติมเงินซื้อหลายคนจะได้ทันเวลา',
        isCorrect: false,
        feedback: 'ไม่ควรชวนเพื่อนเสียเงินกับกลยุทธ์กดดันให้รีบซื้อ ควรเตือนเพื่อนให้สังเกตเทคนิคการตลาดนี้แทน',
      },
    ],
  },
];

export const DigitalCommerceLab: React.FC<DigitalCommerceLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [pullHistory, setPullHistory] = useState<LootBoxPullResult[]>([]);
  const [lastPullSummary, setLastPullSummary] = useState<string>('');
  const [caseAnswers, setCaseAnswers] = useState<Record<string, string>>({});

  const totalPulls = pullHistory.length;
  const totalSpent = totalPulls * LOOT_BOX_COST_BAHT;
  const legendaryCount = pullHistory.filter((p) => p.rarity === 'legendary').length;
  const rareCount = pullHistory.filter((p) => p.rarity === 'rare').length;
  const commonCount = pullHistory.filter((p) => p.rarity === 'common').length;

  const handlePull = (times: number) => {
    soundEffects.play('click');
    const batch: LootBoxPullResult[] = [];
    for (let i = 0; i < times; i++) {
      batch.push(simulateLootBoxPull());
    }
    setPullHistory((prev) => [...prev, ...batch]);
    const gotLegendary = batch.filter((b) => b.rarity === 'legendary').length;
    const gotRare = batch.filter((b) => b.rarity === 'rare').length;
    if (gotLegendary > 0) {
      soundEffects.play('correct');
      setLastPullSummary(
        `สุ่ม ${times} ครั้ง (ใช้เงินจำลอง ${(times * LOOT_BOX_COST_BAHT).toLocaleString()} บาท) — ได้การ์ดตำนาน ${gotLegendary} ใบ!`
      );
    } else if (gotRare > 0) {
      setLastPullSummary(
        `สุ่ม ${times} ครั้ง (ใช้เงินจำลอง ${(times * LOOT_BOX_COST_BAHT).toLocaleString()} บาท) — ได้การ์ดหายาก ${gotRare} ใบ, ยังไม่ได้ตำนาน`
      );
    } else {
      setLastPullSummary(
        `สุ่ม ${times} ครั้ง (ใช้เงินจำลอง ${(times * LOOT_BOX_COST_BAHT).toLocaleString()} บาท) — ได้การ์ดธรรมดาทั้งหมด`
      );
    }
  };

  const handleResetSimulator = () => {
    setPullHistory([]);
    setLastPullSummary('');
  };

  const correctCasesCount = DARK_PATTERN_CASES.filter((c) => {
    const selectedId = caseAnswers[c.id];
    return c.options.some((o) => o.id === selectedId && o.isCorrect);
  }).length;

  const canComplete = totalPulls >= 1 && correctCasesCount === DARK_PATTERN_CASES.length;

  const handleClaimCompletion = () => {
    if (!canComplete) return;
    soundEffects.play('victory');
    onComplete(25, 'รู้เท่าทันกล่องสุ่ม กาชา โฆษณาแฝง และกลอุบายการตลาดดิจิทัล');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          ภารกิจที่ 5 · การรู้เท่าทันการค้าดิจิทัล (Digital Commerce) · ทักษะการเงินและสื่อโฆษณา
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
          ห้องทดลองความน่าจะเป็นกล่องสุ่ม (กาชา) &amp; จับโป๊ะกลอุบายการตลาด
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          ทดลองสุ่มกล่องกาชาด้วยเงินจำลองเพื่อเห็นโอกาสที่แท้จริง จากนั้นวิเคราะห์กลอุบาย Dark Pattern และโฆษณาแฝงทั้ง 3 คดี
        </p>
      </div>

      {/* Two-zone interactive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Loot Box / Gacha Probability Simulator */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                เครื่องจำลองกล่องสุ่ม (กาชา)
              </h4>
            </div>
            <button
              type="button"
              onClick={handleResetSimulator}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="รีเซ็ตสถิติการสุ่ม"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            กล่องละ <span className="font-bold tabular-nums">{LOOT_BOX_COST_BAHT} บาท</span> (เงินจำลอง ไม่เสียเงินจริง) · โอกาสออก: การ์ดตำนาน <span className="font-bold">2%</span> · หายาก <span className="font-bold">18%</span> · ธรรมดา <span className="font-bold">80%</span>
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handlePull(1)}
              className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              สุ่มจำลอง 1 ครั้ง ({LOOT_BOX_COST_BAHT} ฿)
            </button>
            <button
              type="button"
              onClick={() => handlePull(10)}
              className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              สุ่มจำลอง 10 ครั้ง ({LOOT_BOX_COST_BAHT * 10} ฿)
            </button>
          </div>

          {lastPullSummary && (
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200">
              {lastPullSummary}
            </div>
          )}

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-rose-500" />
                <span>เงินจำลองที่จ่ายไป</span>
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
                {totalSpent.toLocaleString()} ฿
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                สุ่มไปแล้ว {totalPulls} ครั้ง
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">ผลลัพธ์ที่ได้จริง</div>
              <div className="text-xs font-mono tabular-nums space-y-0.5 mt-1 text-slate-700 dark:text-slate-200">
                <div className="flex justify-between">
                  <span>ตำนาน (2%)</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{legendaryCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>หายาก (18%)</span>
                  <span className="font-bold text-sky-600 dark:text-sky-400">{rareCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>ธรรมดา (80%)</span>
                  <span className="font-bold text-slate-600 dark:text-slate-400">{commonCount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Real-world comparison insight */}
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Eye className="w-4 h-4 shrink-0" />
              <span>บทเรียนจากคณิตศาสตร์ความน่าจะเป็น</span>
            </div>
            <p className="leading-relaxed">
              {totalSpent > 0
                ? `เงินจำลอง ${totalSpent.toLocaleString()} บาท เทียบเท่ากับซื้อหนังสือการ์ตูนความรู้ได้ประมาณ ${Math.max(
                    1,
                    Math.floor(totalSpent / 150)
                  )} เล่ม หรือค่าอาหารกลางวันหลายมื้อ! กล่องสุ่มออกแบบให้เราอยากกดต่อเรื่อยๆ โดยไม่การันตีรางวัลใหญ่`
                : 'ลองกดสุ่มจำลอง 10 ครั้งดูสิ! คุณจะเห็นว่าต้องใช้เงินจำลองมากแค่ไหนกว่าจะได้การ์ดตำนานที่มีโอกาสเพียง 2%'}
            </p>
          </div>
        </div>

        {/* Right Zone: Dark Patterns & Hidden Ad Spotter */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              แบบฝึกหัดจับโป๊ะกลอุบายการตลาด &amp; โฆษณาแฝง
            </span>
            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
              ตอบถูก {correctCasesCount} / {DARK_PATTERN_CASES.length} คดี
            </span>
          </div>

          {DARK_PATTERN_CASES.map((item) => {
            const chosenId = caseAnswers[item.id];
            const chosenOption = item.options.find((o) => o.id === chosenId);
            return (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>

                {/* Mock Advertisement / Screen Preview */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.mockHeader}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300">{item.mockBody}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                    {item.mockFinePrint}
                  </div>
                </div>

                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {item.question}
                </div>

                <div className="space-y-2">
                  {item.options.map((opt) => {
                    const isSelected = chosenId === opt.id;
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200';
                    if (isSelected && opt.isCorrect) {
                      cls =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                    } else if (isSelected && !opt.isCorrect) {
                      cls =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                    }
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundEffects.play(opt.isCorrect ? 'correct' : 'error');
                          setCaseAnswers((prev) => ({ ...prev, [item.id]: opt.id }));
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${cls}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {chosenOption && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      chosenOption.isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {chosenOption.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{chosenOption.feedback}</span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                เงื่อนไขผ่าน: ทดลองสุ่มจำลองอย่างน้อย 1 ครั้ง ({totalPulls > 0 ? 'สำเร็จ' : 'ยังไม่ทำ'}) และตอบถูกครบ 3 คดี ({correctCasesCount}/3)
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
              <span>
                {isCompleted ? 'ผ่านภารกิจที่ 5 แล้ว' : 'ยืนยันผ่านภารกิจ (+25 XP)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
