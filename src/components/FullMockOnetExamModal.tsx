import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Target,
  Volume2,
  X,
  XCircle,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ONET_EXAM_SETS } from './ExamArenaModal.tsx';
import type { ExamQuestion } from '../data/onetTypes.ts';
import {
  buildMockOnetExamQuestions,
  getIndicatorRemedialLab,
  recordExamOutcomeInMistakeBank,
} from '../utils/onetMistakeBank.ts';
import {
  EXAM_HISTORY_UPDATED_EVENT,
  hydrateExamHistoryFromCloud,
  loadExamHistory,
  recordExamAttempt,
  type LocalExamAttemptRecord,
} from '../utils/examHistoryStore.ts';
import { soundEffects } from '../utils/soundEffects.ts';
import { printElementInIframe } from '../utils/printDocument.ts';

interface FullMockOnetExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  onAwardPoints?: (
    amount: number,
    reason: string,
    options?: { uniqueKey?: string; maxPerDay?: number }
  ) => void;
  onNavigateToLab?: (moduleKey: string, subSection?: string) => void;
}

const TOTAL_QUESTIONS = 30;
const MOCK_DURATION_SECONDS = 45 * 60; // 45 นาทีตามรูปแบบห้องสอบจริง

export const FullMockOnetExamModal: React.FC<FullMockOnetExamModalProps> = ({
  isOpen,
  onClose,
  studentName,
  onAwardPoints,
  onNavigateToLab,
}) => {
  const allBankQuestions = useMemo<ExamQuestion[]>(
    () => ONET_EXAM_SETS.flatMap((s) => s.questions),
    []
  );

  const [mockQuestions, setMockQuestions] = useState<ExamQuestion[]>(() =>
    buildMockOnetExamQuestions(allBankQuestions, TOTAL_QUESTIONS)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<number, boolean>>({});
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(MOCK_DURATION_SECONDS);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [showTabWarning, setShowTabWarning] = useState<boolean>(false);
  const [examHistory, setExamHistory] = useState<LocalExamAttemptRecord[]>(() => loadExamHistory());

  useEffect(() => {
    if (!isOpen) return;
    setExamHistory(loadExamHistory());
    void hydrateExamHistoryFromCloud().then((list) => setExamHistory(list));
    const onHistoryUpdate = () => setExamHistory(loadExamHistory());
    window.addEventListener(EXAM_HISTORY_UPDATED_EVENT, onHistoryUpdate);
    return () => window.removeEventListener(EXAM_HISTORY_UPDATED_EVENT, onHistoryUpdate);
  }, [isOpen]);

  // Tab-Switch Focus Guard during active exam
  useEffect(() => {
    if (!isOpen || !hasStarted || isPaused || isSubmitted) return;
    const handleFocusLeave = () => {
      if (document.hidden || !document.hasFocus()) {
        setTabSwitchCount((c) => c + 1);
        setShowTabWarning(true);
      }
    };
    document.addEventListener('visibilitychange', handleFocusLeave);
    window.addEventListener('blur', handleFocusLeave);
    return () => {
      document.removeEventListener('visibilitychange', handleFocusLeave);
      window.removeEventListener('blur', handleFocusLeave);
    };
  }, [isOpen, hasStarted, isPaused, isSubmitted]);

  useEffect(() => {
    if (!isOpen || !hasStarted || isPaused || isSubmitted) return;
    const timer = window.setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, hasStarted, isPaused, isSubmitted]);

  useEffect(() => {
    if (isOpen && hasStarted && !isSubmitted && timeLeftSeconds === 0) {
      handleSubmitMockExam();
    }
  }, [timeLeftSeconds, isOpen, hasStarted, isSubmitted]);

  if (!isOpen) return null;

  const currentQ = mockQuestions[currentIndex] || mockQuestions[0];
  const answeredCount = mockQuestions.filter((q) => answers[q.id] !== undefined).length;
  const flaggedCount = mockQuestions.filter((q) => flaggedIds[q.id]).length;

  const minutes = Math.floor(timeLeftSeconds / 60);
  const seconds = timeLeftSeconds % 60;
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;

  const handleStartNewSimulation = () => {
    soundEffects.play('click');
    setMockQuestions(buildMockOnetExamQuestions(allBankQuestions, TOTAL_QUESTIONS));
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds({});
    setTimeLeftSeconds(MOCK_DURATION_SECONDS);
    setIsPaused(false);
    setIsSubmitted(false);
    setTabSwitchCount(0);
    setShowTabWarning(false);
    setHasStarted(true);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (isSubmitted || !currentQ) return;
    soundEffects.play('click');
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optionIndex }));
  };

  const handleToggleFlag = () => {
    if (!currentQ || isSubmitted) return;
    soundEffects.play('click');
    setFlaggedIds((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }));
  };

  function handleSubmitMockExam() {
    if (isSubmitted) return;
    setIsSubmitted(true);
    setIsPaused(true);

    const outcomes = mockQuestions.map((q) => ({
      questionId: q.id,
      indicator: q.indicator,
      category: q.category,
      isCorrect: answers[q.id] === q.correctIndex,
      setId: 'full_mock_30',
    }));

    recordExamOutcomeInMistakeBank({
      studentKey: studentName,
      answers: outcomes,
      source: 'mockExam',
    });

    const correctCount = outcomes.filter((o) => o.isCorrect).length;
    const percent = Math.round((correctCount / mockQuestions.length) * 100);
    const byInd = new Map<string, { total: number; correct: number }>();
    for (const o of outcomes) {
      const prev = byInd.get(o.indicator) || { total: 0, correct: 0 };
      prev.total += 1;
      if (o.isCorrect) prev.correct += 1;
      byInd.set(o.indicator, prev);
    }
    const indSummaryList = Array.from(byInd.entries())
      .map(([ind, st]) => ({
        ind,
        pct: Math.round((st.correct / st.total) * 100),
      }))
      .sort((a, b) => a.pct - b.pct);

    void recordExamAttempt({
      examMode: 'mock_onet',
      title: 'จำลองสอบ O-NET 30 ข้อ',
      score: correctCount * 5,
      maxScore: mockQuestions.length * 5,
      percent,
      correctCount,
      totalQuestions: mockQuestions.length,
      durationSeconds: Math.max(0, MOCK_DURATION_SECONDS - timeLeftSeconds),
      tabSwitchCount,
      weakestIndicator: indSummaryList[0] ? `${indSummaryList[0].ind} (${indSummaryList[0].pct}%)` : 'ผ่านเกณฑ์',
      indicatorSummary: indSummaryList.map((i) => `${i.ind}:${i.pct}%`),
    }).then(() => setExamHistory(loadExamHistory()));

    if (percent >= 70) {
      soundEffects.playSuccess();
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.5 } });
    } else {
      soundEffects.playFanfare();
    }

    if (onAwardPoints && correctCount > 0) {
      const todayKey = new Date().toISOString().slice(0, 10);
      const rewardXp = Math.max(15, Math.min(50, Math.round(correctCount * 1.5)));
      onAwardPoints(
        rewardXp,
        `สอบจำลอง O-NET เสมือนจริง 30 ข้อ ได้ ${correctCount}/${mockQuestions.length} ข้อ (${percent}%)`,
        { uniqueKey: `full_mock_onet_${todayKey}` }
      );
    }
  }

  const resultsBreakdown = useMemo(() => {
    if (!isSubmitted) return null;
    const totalCorrect = mockQuestions.filter((q) => answers[q.id] === q.correctIndex).length;
    const totalScore150 = totalCorrect * 5;
    const maxScore150 = mockQuestions.length * 5;
    const percent = Math.round((totalCorrect / mockQuestions.length) * 100);

    const byIndicatorMap = new Map<
      string,
      { indicator: string; total: number; correct: number }
    >();
    for (const q of mockQuestions) {
      const prev = byIndicatorMap.get(q.indicator) || {
        indicator: q.indicator,
        total: 0,
        correct: 0,
      };
      prev.total += 1;
      if (answers[q.id] === q.correctIndex) prev.correct += 1;
      byIndicatorMap.set(q.indicator, prev);
    }

    const indicators = Array.from(byIndicatorMap.values())
      .map((item) => ({
        ...item,
        accuracy: Math.round((item.correct / item.total) * 100),
        remedialLab: getIndicatorRemedialLab(item.indicator),
      }))
      .sort((a, b) => a.accuracy - b.accuracy);

    const weakest = indicators.find((i) => i.accuracy < 80) || indicators[0] || null;
    const wrongQuestions = mockQuestions.filter((q) => answers[q.id] !== q.correctIndex);

    return {
      totalCorrect,
      totalScore150,
      maxScore150,
      percent,
      indicators,
      weakest,
      wrongQuestions,
    };
  }, [isSubmitted, mockQuestions, answers]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="full-mock-onet-title"
    >
      <div className="w-full max-w-6xl max-h-[94vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 space-y-5">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                สนามสอบจำลองเต็มรูปแบบ · สทศ. ว 4.2 ป.4–ป.6
              </div>
              <h2 id="full-mock-onet-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                สอบจำลอง O-NET เสมือนจริง 30 ข้อ (จับเวลา 45 นาที)
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasStarted && !isSubmitted && (
              <>
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono tabular-nums font-bold ${
                    timeLeftSeconds < 300
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{timeFormatted}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    setIsPaused((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{isPaused ? 'ทำต่อ' : 'พักเวลา'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างสอบจำลอง"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Intro Screen */}
        {!hasStarted && (
          <div className="py-6 px-4 sm:px-8 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-5">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                กติกาห้องสอบจำลอง · ผู้เข้าสอบ: {studentName}
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                พร้อมทดสอบความพร้อมโค้งสุดท้าย 30 ข้อ ในเวลา 45 นาทีหรือยัง?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                ระบบจะสุ่มข้อสอบคุณภาพจากคลัง 250 ข้อให้ครอบคลุมตัวชี้วัดสำคัญ (ว 4.2 ป.4/1, ป.6/1, ป.6/4, พลเมืองดิจิทัล, โค้ดดิ้ง และสืบค้นข้อมูล) พร้อมกระดาษคำตอบ 1–30 ที่สามารถปักธงข้ามข้อกลับมาตรวจทวนได้
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">จำนวนข้อสอบ</div>
                <div className="text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
                  30 ข้อ (150 คะแนน)
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">เวลาทำข้อสอบ</div>
                <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums mt-0.5">
                  45 นาที (พักได้)
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">การบันทึกจุดอ่อน</div>
                <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                  เข้าคลังข้อผิดอัตโนมัติ
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartNewSimulation}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>เริ่มจับเวลาและเปิดกระดาษคำตอบ</span>
              </button>
            </div>

            {(() => {
              const mockAttempts = examHistory.filter((h) => h.examMode === 'mock_onet');
              if (mockAttempts.length === 0) return null;
              const chartData = mockAttempts.slice(-10).map((item, idx) => ({
                name: `ครั้งที่ ${idx + 1}`,
                percent: item.percent,
                date: item.dateLabel,
              }));
              return (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-600" />
                      <span>สถิติคะแนนสอบจำลองย้อนหลัง ({mockAttempts.length} ครั้ง)</span>
                    </span>
                    <span className="font-mono text-emerald-600">
                      สูงสุด {Math.max(...mockAttempts.map((a) => a.percent))}%
                    </span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <Tooltip />
                        <Line type="monotone" dataKey="percent" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Tab-Switch Focus Guard Banner */}
        {hasStarted && !isSubmitted && showTabWarning && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                ตรวจพบการสลับหน้าต่างระหว่างทำข้อสอบจำลอง กรุณาตั้งสมาธิทำข้อสอบจนจบชุดนะครับ (สลับแล้ว {tabSwitchCount} ครั้ง)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTabWarning(false)}
              className="px-2.5 py-1 rounded-lg bg-amber-200/70 text-amber-950 font-bold cursor-pointer shrink-0"
            >
              รับทราบ
            </button>
          </div>
        )}

        {/* Active Exam + Bubble Sheet */}
        {hasStarted && !isSubmitted && currentQ && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Zone: Question Workspace */}
            <div className="lg:col-span-8 space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums font-black text-indigo-600 dark:text-indigo-400">
                      ข้อที่ {currentIndex + 1} / {mockQuestions.length}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {currentQ.indicator}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{currentQ.categoryLabel}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        soundEffects.speakThai(
                          `${currentQ.question} ตัวเลือกที่ 1 ${currentQ.options[0]} ตัวเลือกที่ 2 ${currentQ.options[1]} ตัวเลือกที่ 3 ${currentQ.options[2]} ตัวเลือกที่ 4 ${currentQ.options[3]}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                      <span>ฟังโจทย์</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleFlag}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        flaggedIds[currentQ.id]
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{flaggedIds[currentQ.id] ? 'ปักธงไว้ทวน' : 'ปักธงข้อนี้'}</span>
                    </button>
                  </div>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed whitespace-pre-line">
                  {currentQ.question}
                </h3>

                {currentQ.codeSnippet && (
                  <pre className="p-3.5 rounded-xl bg-slate-900 text-amber-300 font-mono text-xs overflow-x-auto border border-slate-800 leading-relaxed">
                    {currentQ.codeSnippet}
                  </pre>
                )}

                <div className="space-y-2.5 pt-1">
                  {currentQ.options.map((opt, idx) => {
                    const selected = answers[currentQ.id] === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectOption(idx)}
                        className={`w-full text-left p-3.5 rounded-2xl border flex items-center gap-3 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950 dark:text-indigo-100'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                            selected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-xs sm:text-sm font-medium leading-relaxed">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    soundEffects.play('click');
                    setCurrentIndex((i) => Math.max(0, i - 1));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>ข้อก่อนหน้า</span>
                </button>

                {currentIndex < mockQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      setCurrentIndex((i) => Math.min(mockQuestions.length - 1, i + 1));
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <span>ข้อถัดไป</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitMockExam}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ส่งกระดาษคำตอบ ({answeredCount}/{mockQuestions.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Zone: Interactive Bubble Answer Sheet */}
            <aside className="lg:col-span-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  กระดาษคำตอบ (1–{mockQuestions.length})
                </h4>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  <span>ตอบแล้ว {answeredCount} ข้อ</span>
                  <span aria-hidden="true">·</span>
                  <span>ปักธง {flaggedCount} ข้อ</span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {mockQuestions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = answers[q.id] !== undefined;
                  const isFlagged = Boolean(flaggedIds[q.id]);

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        setCurrentIndex(idx);
                      }}
                      className={`h-9 rounded-xl font-mono tabular-nums text-xs font-bold border transition-all cursor-pointer relative ${
                        isCurrent
                          ? 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-300'
                          : isFlagged
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                          : isAnswered
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
                          : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span>เขียว = ตอบแล้ว</span>
                  <span>ส้ม = ปักธงไว้ทวน</span>
                </div>
                <button
                  type="button"
                  onClick={handleSubmitMockExam}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  ส่งกระดาษคำตอบและตรวจคะแนน
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Submitted Report View */}
        {isSubmitted && resultsBreakdown && (
          <div id="mock-onet-result-report-sheet" data-print-container="true" className="space-y-5">
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  บันทึกข้อที่ผิดเข้าคลังทบทวนซ้ำเรียบร้อยแล้ว
                </div>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                  {resultsBreakdown.totalScore150} / {resultsBreakdown.maxScore150} คะแนน ({resultsBreakdown.percent}%)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  ทำถูก {resultsBreakdown.totalCorrect} จาก {mockQuestions.length} ข้อ ·{' '}
                  {resultsBreakdown.percent >= 80
                    ? 'พร้อมเต็มที่สำหรับสนามสอบจริง O-NET ป.6'
                    : resultsBreakdown.percent >= 60
                    ? 'พื้นฐานดี แนะนำทบทวนตัวชี้วัดที่ได้ต่ำกว่า 80% ด้านล่าง'
                    : 'แนะนำให้เข้าฝึกห้องแล็บซ่อมเสริมตามตัวชี้วัดที่แนะนำด้านล่าง'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                <button
                  type="button"
                  onClick={handleStartNewSimulation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>สอบจำลองชุดใหม่อีกครั้ง</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    const reportEl = document.getElementById('mock-onet-result-report-sheet');
                    printElementInIframe(reportEl, {
                      title: `รายงานผลสอบจำลอง O-NET 30 ข้อ (${resultsBreakdown.percent}%)`,
                      orientation: 'portrait',
                      marginMm: 10,
                      preserveColors: true,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์ผลสอบ</span>
                </button>
              </div>
            </div>

            {(() => {
              const mockAttempts = examHistory.filter((h) => h.examMode === 'mock_onet');
              if (mockAttempts.length === 0) return null;
              const chartData = mockAttempts.slice(-10).map((item, idx) => ({
                name: `ครั้งที่ ${idx + 1}`,
                percent: item.percent,
              }));
              return (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-600" />
                      <span>กราฟพัฒนาการคะแนนสอบจำลอง ({mockAttempts.length} ครั้ง)</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      บันทึกสลับแท็บ: {tabSwitchCount} ครั้ง
                    </span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <Tooltip />
                        <Line type="monotone" dataKey="percent" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })()}

            {/* Indicator Breakdown */}
            <div className="space-y-2.5">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                ผลวิเคราะห์รายตัวชี้วัด &amp; แนะนำห้องแล็บซ่อมเสริม
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {resultsBreakdown.indicators.map((item) => (
                  <div
                    key={item.indicator}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className="text-slate-900 dark:text-white">{item.indicator}</span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            item.accuracy >= 80
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {item.correct}/{item.total} ข้อ ({item.accuracy}%)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        ซ่อมเสริมที่: {item.remedialLab.labLabel}
                      </div>
                    </div>

                    {onNavigateToLab && item.accuracy < 80 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.play('click');
                          onClose();
                          onNavigateToLab(item.remedialLab.moduleKey, item.remedialLab.subSection);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        ฝึกแก้จุดอ่อน ➔
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Wrong Answers Review */}
            {resultsBreakdown.wrongQuestions.length > 0 && (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-rose-500" />
                  <span>เฉลยเฉพาะข้อที่ตอบผิด ({resultsBreakdown.wrongQuestions.length} ข้อ)</span>
                </h4>
                {resultsBreakdown.wrongQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="text-rose-700 dark:text-rose-300">
                        ข้อผิด #{idx + 1} · {q.indicator}
                      </span>
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>
                          {answers[q.id] !== undefined
                            ? `ตอบข้อ ${answers[q.id] + 1}`
                            : 'ไม่ได้ตอบ'}
                        </span>
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white">{q.question.split('\n')[0]}</div>
                    <div className="text-emerald-700 dark:text-emerald-300 font-bold">
                      เฉลย: ตัวเลือกที่ {q.correctIndex + 1} — {q.options[q.correctIndex]}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">{q.explanation}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
