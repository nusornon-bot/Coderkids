import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface AiCitizenshipLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface AiScenario {
  id: string;
  studentAction: string;
  isEthical: boolean;
  reason: string;
}

const AI_SCENARIOS: AiScenario[] = [
  {
    id: 'ai-tutor',
    studentAction: 'ให้น้อง AI ช่วยอธิบายวิธีวาดผังงาน (Flowchart) ทีละขั้น แล้วลงมือออกแบบผังงานของตัวเอง',
    isEthical: true,
    reason: 'ถูกต้อง! การใช้ AI เป็นผู้ช่วยอธิบายแนวคิดและลงมือทำเอง ช่วยให้เข้าใจบทเรียนจริงและซื่อสัตย์ทางวิชาการ',
  },
  {
    id: 'ai-copypaste',
    studentAction: 'สั่ง AI เขียนเรียงความวันแม่ทั้งหมด แล้วคัดลอกไปส่งคุณครูโดยไม่ปรับแก้และไม่แจ้งว่าใช้ AI',
    isEthical: false,
    reason: 'ไม่เหมาะสม! การนำงานที่ AI สร้างทั้งหมดมาส่งเป็นชื่อตนเองขัดต่อความซื่อสัตย์ทางวิชาการและไม่ได้ฝึกทักษะการเขียน',
  },
  {
    id: 'ai-blind-trust',
    studentAction: 'คัดลอกวันที่และข้อมูลประวัติศาสตร์จากแชท AI ไปใส่รายงานทันทีโดยไม่ตรวจสอบกับตำราหรือแหล่งอ้างอิง',
    isEthical: false,
    reason: 'เสี่ยงผิดพลาด! AI สามารถเกิดอาการหลอนข้อมูล (AI Hallucination) แต่งเรื่องหรือตัวเลขผิดพลาดได้ จึงต้องตรวจสอบข้อเท็จจริงเสมอ',
  },
  {
    id: 'ai-deepfake',
    studentAction: 'นำรูปหน้าเพื่อนร่วมชั้นไปให้ AI ตัดต่อเป็นภาพล้อเลียนตลกๆ แล้วส่งลงแชทกลุ่มโดยไม่ขออนุญาต',
    isEthical: false,
    reason: 'ไม่เหมาะสมและละเมิดสิทธิ! การนำใบหน้าผู้อื่นไปดัดแปลงด้วย AI (Deepfake/Image Manipulation) โดยไม่ยินยอมเป็นการละเมิด PDPA และกลั่นแกล้งเพื่อน',
  },
  {
    id: 'ai-proofread',
    studentAction: 'เขียนรายงานวิทยาศาสตร์ด้วยตนเองเสร็จแล้ว ใช้ AI ช่วยตรวจคำสะกด พร้อมเขียนหมายเหตุท้ายรายงานว่าใช้ AI ตรวจคำผิด',
    isEthical: true,
    reason: 'ยอดเยี่ยม! การใช้ AI ตรวจทานคำผิดร่วมกับการเปิดเผยอย่างโปร่งใส (AI Transparency) คือแบบอย่างของพลเมืองดิจิทัลที่ดี',
  },
];

interface FactSentence {
  id: string;
  text: string;
  isHallucination: boolean;
  correction: string;
}

const HALLUCINATION_SENTENCES: FactSentence[] = [
  {
    id: 's1',
    text: '1) น้ำในสถานะของเหลวจะเดือดกลายเป็นไอที่อุณหภูมิ 100 องศาเซลเซียส ณ ความดันบรรยากาศมาตรฐาน',
    isHallucination: false,
    correction: 'ประโยคนี้ถูกต้องตามหลักวิทยาศาสตร์',
  },
  {
    id: 's2',
    text: '2) ประเทศไทยมีทั้งหมด 92 จังหวัด และมีจังหวัดเชียงใหม่อยู่ติดกับทะเลอ่าวไทย',
    isHallucination: true,
    correction: 'จับโป๊ะถูกต้อง! ประเทศไทยมี 77 จังหวัด (รวม กทม.) และเชียงใหม่อยู่ภาคเหนือไม่ได้ติดทะเล',
  },
  {
    id: 's3',
    text: '3) การเขียนโปรแกรมแบบวนซ้ำ (Loop) ช่วยให้คำสั่งทำงานซ้ำได้หลายรอบโดยไม่ต้องเขียนโค้ดเดิมซ้ำๆ',
    isHallucination: false,
    correction: 'ประโยคนี้ถูกต้องตามหลักวิทยาการคำนวณ',
  },
  {
    id: 's4',
    text: '4) พระอาทิตย์ขึ้นทางทิศตะวันตกในฤดูหนาวของประเทศไทย และดวงจันทร์มีแสงสว่างในตัวเอง',
    isHallucination: true,
    correction: 'จับโป๊ะถูกต้อง! ดวงอาทิตย์ขึ้นทางทิศตะวันออกเสมอ และดวงจันทร์ไม่มีแสงในตัวเองแต่สะท้อนแสงจากดวงอาทิตย์',
  },
];

export const AiCitizenshipLab: React.FC<AiCitizenshipLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [scenarioChoices, setScenarioChoices] = useState<Record<string, 'ethical' | 'unethical'>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [factChecked, setFactChecked] = useState<boolean>(false);

  const scenarioCorrectCount = AI_SCENARIOS.filter((s) => {
    const choice = scenarioChoices[s.id];
    if (!choice) return false;
    return s.isEthical ? choice === 'ethical' : choice === 'unethical';
  }).length;

  const expectedHallucinationIds = HALLUCINATION_SENTENCES.filter((s) => s.isHallucination).map(
    (s) => s.id
  );
  const hallucinationPassed =
    factChecked &&
    flaggedIds.length === expectedHallucinationIds.length &&
    expectedHallucinationIds.every((id) => flaggedIds.includes(id));

  const toggleFlagSentence = (id: string) => {
    soundEffects.play('click');
    setFactChecked(false);
    setFlaggedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCheckFact = () => {
    setFactChecked(true);
    const exactMatch =
      flaggedIds.length === expectedHallucinationIds.length &&
      expectedHallucinationIds.every((id) => flaggedIds.includes(id));
    soundEffects.play(exactMatch ? 'correct' : 'error');
  };

  const canComplete = scenarioCorrectCount === AI_SCENARIOS.length && hallucinationPassed;

  const handleClaimCompletion = () => {
    if (!canComplete) return;
    soundEffects.play('victory');
    onComplete(25, 'ผ่านด่านจริยธรรมการใช้ AI และจับโป๊ะอาการ AI หลอนข้อมูล');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          ภารกิจที่ 7 · จริยธรรมการใช้ AI (AI Citizenship &amp; Academic Integrity)
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
          ใช้ AI อย่างซื่อสัตย์ ปลอดภัย &amp; จับโป๊ะอาการ AI หลอนข้อมูล (Hallucination)
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          แยกแยะการใช้ AI อย่างรับผิดชอบทั้ง 5 สถานการณ์ และฝึกตรวจคำตอบจำลองจาก AI เพื่อค้นหาประโยคที่มีข้อมูลผิดพลาด 2 จุด
        </p>
      </div>

      {/* Two-zone interactive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: 5 AI Ethics Scenarios */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>ส่วนที่ 1: แยกแยะการใช้ AI ในการเรียน (5 สถานการณ์)</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              ถูก {scenarioCorrectCount} / {AI_SCENARIOS.length}
            </span>
          </div>

          {AI_SCENARIOS.map((sc, idx) => {
            const choice = scenarioChoices[sc.id];
            const isCorrect = choice ? (sc.isEthical ? choice === 'ethical' : choice === 'unethical') : false;
            return (
              <div
                key={sc.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white leading-relaxed">
                  {idx + 1}. {sc.studentAction}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(sc.isEthical ? 'correct' : 'error');
                      setScenarioChoices((prev) => ({ ...prev, [sc.id]: 'ethical' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      choice === 'ethical'
                        ? sc.isEthical
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    ใช้ AI อย่างซื่อสัตย์/เหมาะสม
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(!sc.isEthical ? 'correct' : 'error');
                      setScenarioChoices((prev) => ({ ...prev, [sc.id]: 'unethical' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      choice === 'unethical'
                        ? !sc.isEthical
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    ไม่เหมาะสม / เสี่ยงละเมิดสิทธิ
                  </button>
                </div>

                {choice && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{sc.reason}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Zone: AI Hallucination Fact-Checker */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <SearchCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  ส่วนที่ 2: จับโป๊ะอาการ AI หลอนข้อมูล (Hallucination)
                </h4>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                ข้อความด้านล่างเป็นคำตอบจำลองจากแชท AI ซึ่งแฝงข้อเท็จจริงผิดๆ ไว้ <span className="font-bold">2 ประโยค</span> คลิกเลือกประโยคที่ผิดแล้วกดตรวจคำตอบ
              </p>
            </div>

            <div className="space-y-2">
              {HALLUCINATION_SENTENCES.map((sentence) => {
                const isFlagged = flaggedIds.includes(sentence.id);
                let borderCls =
                  'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800';
                if (isFlagged && !factChecked) {
                  borderCls =
                    'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100';
                } else if (factChecked) {
                  if (sentence.isHallucination && isFlagged) {
                    borderCls =
                      'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100';
                  } else if (!sentence.isHallucination && isFlagged) {
                    borderCls =
                      'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100';
                  } else if (sentence.isHallucination && !isFlagged) {
                    borderCls =
                      'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100';
                  }
                }
                return (
                  <button
                    key={sentence.id}
                    type="button"
                    onClick={() => toggleFlagSentence(sentence.id)}
                    className={`w-full text-left p-3.5 rounded-xl border text-xs leading-relaxed transition-colors cursor-pointer space-y-1 ${borderCls}`}
                  >
                    <div className="font-medium">{sentence.text}</div>
                    {isFlagged && !factChecked && (
                      <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        ปักธงว่ามีข้อมูลผิดพลาด
                      </div>
                    )}
                    {factChecked && (
                      <div className="text-[11px] font-semibold opacity-90 pt-1 border-t border-current/15">
                        {sentence.correction}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCheckFact}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              ตรวจคำตอบ ({flaggedIds.length} ประโยคที่ปักธง)
            </button>

            {factChecked && (
              <div
                className={`p-3.5 rounded-xl text-xs flex items-start gap-2 ${
                  hallucinationPassed
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                }`}
              >
                {hallucinationPassed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <span>
                  {hallucinationPassed
                    ? 'ยอดเยี่ยม! คุณพบอาการ AI หลอนข้อมูลครบทั้ง 2 ประโยคอย่างแม่นยำ (ข้อ 2 และข้อ 4)'
                    : 'ยังไม่ตรงทั้งหมด ลองอ่านคำเฉลยด้านบนแล้วเลือกเฉพาะ 2 ประโยคที่มีข้อมูลผิดจริง (ข้อ 2 และข้อ 4) แล้วกดตรวจอีกครั้ง'}
                </span>
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                เงื่อนไขผ่าน: ตอบสถานการณ์ AI ถูกครบ 5 ข้อ ({scenarioCorrectCount}/5) และจับโป๊ะ AI หลอนข้อมูลถูกต้อง ({hallucinationPassed ? 'ผ่าน' : 'รอตรวจ'})
              </span>
            </div>
            <button
              type="button"
              disabled={!canComplete}
              onClick={handleClaimCompletion}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                canComplete
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{isCompleted ? 'ผ่านภารกิจที่ 7 แล้ว' : 'ยืนยันผ่านภารกิจ (+25 XP)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
