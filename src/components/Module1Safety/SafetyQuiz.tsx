import React, { useState } from 'react';
import { SAFETY_QUIZ } from '../../data/learningData.ts';
import { CheckCircle2, XCircle, RotateCcw, Award, ArrowRight } from 'lucide-react';
import { AudioReaderButton } from '../AudioReaderButton.tsx';

interface SafetyQuizProps {
  onComplete: () => void;
  addPoints: (points: number, subKey?: string) => void;
  onNextMission?: () => void;
  nextMissionLabel?: string;
}

interface ComplexChoiceSet {
  id: string;
  questionNumber: number;
  title: string;
  subtitle: string;
  failHint: string;
  statements: Array<{
    text: string;
    isTrue: boolean;
  }>;
}

const COMPLEX_CHOICE_SETS: ComplexChoiceSet[] = [
  {
    id: 'pdpa-safety',
    questionNumber: SAFETY_QUIZ.length + 1,
    title: 'ความปลอดภัยดิจิทัล & PDPA',
    subtitle: 'พิจารณาข้อความเกี่ยวกับความปลอดภัยดิจิทัลและ PDPA ต่อไปนี้ว่า "ถูกต้อง" หรือ "ไม่ถูกต้อง"',
    failHint:
      'มีบางข้อย่อยที่คลาดเคลื่อน: ห้ามใช้รหัสผ่านเดียวกันทุกเว็บ (ข้อ 1 ผิด) และต้องขอความยินยอม + ตรวจหลายแหล่ง (ข้อ 2–3 ถูก)',
    statements: [
      {
        text: 'การใช้รหัสผ่านเดียวกันทุกเว็บไซต์ช่วยจำง่าย และไม่เพิ่มความเสี่ยงหากเว็บใดเว็บหนึ่งข้อมูลรั่วไหล',
        isTrue: false,
      },
      {
        text: 'ก่อนนำภาพถ่ายหรือคลิปเพื่อนไปโพสต์สาธารณะ ควรขอความยินยอมจากเจ้าตัวก่อนตามหลัก PDPA และมารยาทดิจิทัล',
        isTrue: true,
      },
      {
        text: 'หากพบข่าวที่แชร์ต่อกันแต่ไม่มีแหล่งอ้างอิง ควรตรวจสอบกับเว็บไซต์ทางการหรือหลายแหล่งก่อนเชื่อและแชร์ต่อ',
        isTrue: true,
      },
    ],
  },
  {
    id: 'digital-citizenship',
    questionNumber: SAFETY_QUIZ.length + 2,
    title: 'ความเป็นพลเมืองดิจิทัล & จริยธรรม AI',
    subtitle: 'พิจารณาข้อความเกี่ยวกับความเป็นพลเมืองดิจิทัล ลิขสิทธิ์ และการใช้ AI ต่อไปนี้ว่า "ถูกต้อง" หรือ "ไม่ถูกต้อง"',
    failHint:
      'มีบางข้อย่อยที่คลาดเคลื่อน: AI อาจหลอนข้อมูลจึงต้องตรวจซ้ำ (ข้อ 1 ถูก), สัญญาอนุญาต CC BY ต้องระบุชื่อผู้สร้างเสมอ (ข้อ 2 ผิด), และเมื่อเจอภัยออนไลน์ต้องเก็บหลักฐาน บล็อก และแจ้งผู้ใหญ่ (ข้อ 3 ถูก)',
    statements: [
      {
        text: 'คำตอบจากแชท AI อาจเกิดอาการหลอนข้อมูล (AI Hallucination) ได้ นักเรียนจึงต้องตรวจสอบข้อเท็จจริงกับตำราหรือแหล่งที่เชื่อถือได้เสมอ',
        isTrue: true,
      },
      {
        text: 'ภาพที่มีสัญญาอนุญาตแบบ Creative Commons (CC BY) สามารถนำไปใช้ในรายงานได้โดยไม่จำเป็นต้องระบุชื่อผู้สร้างผลงาน',
        isTrue: false,
      },
      {
        text: 'เมื่อถูกข่มขู่หรือคุกคามทางออนไลน์ ควรแคปหน้าจอเก็บหลักฐาน บล็อกบัญชีผู้ก่อเหตุ และแจ้งผู้ปกครองหรือคุณครูทันที',
        isTrue: true,
      },
    ],
  },
];

export const SafetyQuiz: React.FC<SafetyQuizProps> = ({
  onComplete,
  addPoints,
  onNextMission,
  nextMissionLabel,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<{ [qId: number]: number }>({});
  const [submitted, setSubmitted] = useState(false);
  const [hasAwardedPoints, setHasAwardedPoints] = useState(false);

  const [complexAns, setComplexAns] = useState<Record<string, Record<number, boolean>>>({});
  const [complexSubmitted, setComplexSubmitted] = useState<Record<string, boolean>>({});
  const [passedComplexIds, setPassedComplexIds] = useState<Record<string, boolean>>({});

  const checkAllQuizCompleted = (
    isMainDone: boolean,
    mainScore: number,
    nextPassedComplex: Record<string, boolean>
  ) => {
    const allComplexPassed = COMPLEX_CHOICE_SETS.every((s) => Boolean(nextPassedComplex[s.id]));
    if (isMainDone && mainScore > 0 && allComplexPassed) {
      onComplete();
    }
  };

  const handleSelect = (qId: number, optIdx: number) => {
    if (submitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [qId]: optIdx,
    }));
  };

  const calculateScore = () => {
    let score = 0;
    SAFETY_QUIZ.forEach((q) => {
      if (selectedAnswers[q.id] === q.correctAnswer) {
        score += 1;
      }
    });
    return score;
  };

  const handleSubmit = () => {
    setSubmitted(true);
    const currentScore = calculateScore();
    if (currentScore > 0) {
      addPoints(currentScore * 10);
      setHasAwardedPoints(true);
    }
    checkAllQuizCompleted(true, currentScore, passedComplexIds);
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setSubmitted(false);
    setComplexAns({});
    setComplexSubmitted({});
  };

  const score = calculateScore();
  const answeredCount = SAFETY_QUIZ.filter((q) => selectedAnswers[q.id] !== undefined).length;
  const allAnswered = answeredCount === SAFETY_QUIZ.length;
  const allComplexPassed = COMPLEX_CHOICE_SETS.every((s) => Boolean(passedComplexIds[s.id]));
  const isAllQuizCompleted = submitted && score > 0 && allComplexPassed;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800 gap-4">
        <div>
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
            แบบทดสอบท้ายบทเรียน
          </span>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            แบบประเมินความรู้: ความปลอดภัยดิจิทัล PDPA &amp; ความเป็นพลเมืองดิจิทัล (ครบ 2 รูปแบบ O-NET)
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ทดสอบความรู้ความเข้าใจทั้งแบบปรนัย {SAFETY_QUIZ.length} ข้อ (PDPA + พลเมืองดิจิทัลครบ 8 ด้าน) และแบบเลือกตอบเชิงซ้อน 2 ชุด (ประเมินข้อความถูก/ผิด)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!submitted ? (
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              ตอบแล้ว <span className="text-indigo-600 dark:text-indigo-400 font-bold">{answeredCount}</span> / {SAFETY_QUIZ.length} ข้อ
            </div>
          ) : (
            <>
              <div className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                ได้คะแนน: <span className="text-base font-bold tabular-nums">{score}</span> / {SAFETY_QUIZ.length}
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="ทำแบบทดสอบใหม่"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 space-y-6">
        {SAFETY_QUIZ.map((q, index) => {
          const userAns = selectedAnswers[q.id];
          const isCorrect = userAns === q.correctAnswer;

          return (
            <div
              key={q.id}
              className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  {q.topic ? (
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {q.topic}
                    </div>
                  ) : (
                    <span />
                  )}
                  <AudioReaderButton
                    size="sm"
                    label="ฟังโจทย์"
                    textToRead={`ข้อที่ ${index + 1}. ${q.question}. ตัวเลือกคือ ${q.options.map((o, i) => `ข้อ ${i + 1} ${o}`).join('. ')}`}
                  />
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-start gap-2">
                  <span className="text-indigo-600 dark:text-indigo-400 font-bold tabular-nums">
                    {index + 1}.
                  </span>
                  <span>{q.question}</span>
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {q.options.map((opt, optIdx) => {
                  const isOptionSelected = userAns === optIdx;
                  let optStyle =
                    'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800';

                  if (submitted) {
                    if (optIdx === q.correctAnswer) {
                      optStyle =
                        'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-medium';
                    } else if (isOptionSelected && !isCorrect) {
                      optStyle =
                        'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200';
                    } else {
                      optStyle =
                        'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-70';
                    }
                  } else if (isOptionSelected) {
                    optStyle =
                      'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-500 text-indigo-900 dark:text-indigo-200 font-medium ring-1 ring-indigo-400';
                  }

                  return (
                    <button
                      type="button"
                      key={optIdx}
                      disabled={submitted}
                      onClick={() => handleSelect(q.id, optIdx)}
                      className={`text-left p-3 rounded-lg border text-xs transition-all flex items-start gap-2 cursor-pointer disabled:cursor-default ${optStyle}`}
                    >
                      <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center shrink-0 mt-0.5 text-[10px]">
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <div
                  className={`p-3 rounded-lg text-xs border ${
                    isCorrect
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold">
                        {isCorrect ? 'ตอบถูกต้อง! ' : 'ยังไม่ถูกต้อง '}
                      </span>
                      <span>{q.explanation}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* O-NET Complex Choice Questions (2 Sets: PDPA/Safety + Digital Citizenship/AI) */}
        {COMPLEX_CHOICE_SETS.map((set) => {
          const setAnswers = complexAns[set.id] || {};
          const isSetSubmitted = Boolean(complexSubmitted[set.id]);
          const allSetAnswered = set.statements.every((_, idx) => setAnswers[idx] !== undefined);
          const allSetRight = set.statements.every((st, idx) => setAnswers[idx] === st.isTrue);

          return (
            <div
              key={set.id}
              className="p-5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
                    ข้อ {set.questionNumber} (รูปแบบ O-NET เลือกตอบเชิงซ้อน · {set.title})
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {set.subtitle}
                  </h4>
                </div>
                <AudioReaderButton
                  size="sm"
                  label="ฟังโจทย์"
                  textToRead={`${set.title}. ${set.subtitle}. ${set.statements.map((st, idx) => `ข้อความที่ ${idx + 1} ${st.text}`).join('. ')}`}
                />
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200">
                      <th className="py-2.5 px-3">ข้อความย่อย</th>
                      <th className="py-2.5 px-3 text-center w-24">ถูกต้อง</th>
                      <th className="py-2.5 px-3 text-center w-24">ไม่ถูกต้อง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {set.statements.map((st, idx) => {
                      const chosen = setAnswers[idx];
                      const ok = isSetSubmitted && chosen === st.isTrue;
                      const bad = isSetSubmitted && chosen !== st.isTrue;
                      return (
                        <tr
                          key={idx}
                          className={
                            ok
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                              : bad
                              ? 'bg-rose-50/70 dark:bg-rose-950/30'
                              : ''
                          }
                        >
                          <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">
                            {idx + 1}. {st.text}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              disabled={isSetSubmitted}
                              onClick={() =>
                                setComplexAns((prev) => ({
                                  ...prev,
                                  [set.id]: { ...(prev[set.id] || {}), [idx]: true },
                                }))
                              }
                              className={`px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer disabled:cursor-default ${
                                chosen === true
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              ถูกต้อง
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              disabled={isSetSubmitted}
                              onClick={() =>
                                setComplexAns((prev) => ({
                                  ...prev,
                                  [set.id]: { ...(prev[set.id] || {}), [idx]: false },
                                }))
                              }
                              className={`px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer disabled:cursor-default ${
                                chosen === false
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              ไม่ถูกต้อง
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {isSetSubmitted ? (
                  <div
                    className={`text-xs font-semibold ${
                      allSetRight
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {allSetRight ? '✓ ตอบถูกครบทุกข้อย่อย! (+15 XP)' : set.failHint}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    เลือกคำตอบครบ {set.statements.length} ข้อย่อยแล้วกดตรวจ
                  </span>
                )}
                {!isSetSubmitted ? (
                  <button
                    type="button"
                    disabled={!allSetAnswered}
                    onClick={() => {
                      setComplexSubmitted((prev) => ({ ...prev, [set.id]: true }));
                      if (allSetRight) {
                        addPoints(15, set.id);
                        const nextPassed = { ...passedComplexIds, [set.id]: true };
                        setPassedComplexIds(nextPassed);
                        checkAllQuizCompleted(submitted, score, nextPassed);
                      }
                    }}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                  >
                    ตรวจข้อเลือกตอบเชิงซ้อน
                  </button>
                ) : !allSetRight ? (
                  <button
                    type="button"
                    onClick={() => {
                      setComplexAns((prev) => ({ ...prev, [set.id]: {} }));
                      setComplexSubmitted((prev) => ({ ...prev, [set.id]: false }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ลองทำชุดนี้ใหม่</span>
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {!submitted ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!allAnswered}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm ${
                allAnswered
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>
                {allAnswered
                  ? `ส่งคำตอบแบบปรนัยและตรวจคะแนน (${SAFETY_QUIZ.length} ข้อ)`
                  : `ตอบแบบปรนัยให้ครบอีก ${SAFETY_QUIZ.length - answeredCount} ข้อเพื่อส่งคำตอบ`}
              </span>
            </button>
          </div>
        ) : isAllQuizCompleted ? (
          <div className="w-full flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                ทำแบบทดสอบครบทั้ง 2 รูปแบบเรียบร้อย! ได้คะแนนปรนัย {score} / {SAFETY_QUIZ.length} ข้อ และผ่านเลือกตอบเชิงซ้อนครบ 2 ชุด
              </span>
            </div>
            {onNextMission && (
              <button
                type="button"
                onClick={onNextMission}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
              >
                <span>{nextMissionLabel || 'ไปยังภารกิจถัดไป'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800">
            <div className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
              {score === 0
                ? 'คะแนนแบบปรนัยได้ 0 ข้อ กดรีเซ็ตด้านบนเพื่อทำแบบทดสอบใหม่'
                : `ตรวจแบบปรนัยแล้ว (${score}/${SAFETY_QUIZ.length} ข้อ) · กรุณาตอบและกดตรวจข้อเลือกตอบเชิงซ้อน O-NET ด้านบนให้ถูกต้องครบทั้ง ${COMPLEX_CHOICE_SETS.length} ชุด (ผ่านแล้ว ${COMPLEX_CHOICE_SETS.filter((s) => passedComplexIds[s.id]).length}/${COMPLEX_CHOICE_SETS.length} ชุด)`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
