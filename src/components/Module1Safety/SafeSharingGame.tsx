import React, { useState } from 'react';
import { PRIVACY_CARDS } from '../../data/learningData.ts';
import { ShieldCheck, ShieldAlert, CheckCircle, HelpCircle, RotateCcw, ArrowRight } from 'lucide-react';

interface SafeSharingGameProps {
  onComplete: () => void;
  addPoints: (points: number) => void;
  onNextMission?: () => void;
  nextMissionLabel?: string;
}

export const SafeSharingGame: React.FC<SafeSharingGameProps> = ({
  onComplete,
  addPoints,
  onNextMission,
  nextMissionLabel,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answeredCards, setAnsweredCards] = useState<{ [id: string]: { userChoice: 'private' | 'public'; isCorrect: boolean } }>({});
  const [gameFinished, setGameFinished] = useState(false);

  const currentCard = PRIVACY_CARDS[currentIndex];

  const handleClassify = (choice: 'private' | 'public') => {
    if (!currentCard || answeredCards[currentCard.id]) return;

    const isCorrect = choice === currentCard.category;
    const nextScore = isCorrect ? score + 1 : score;
    if (isCorrect) {
      setScore(nextScore);
    }

    setAnsweredCards((prev) => ({
      ...prev,
      [currentCard.id]: { userChoice: choice, isCorrect },
    }));

    if (currentIndex + 1 >= PRIVACY_CARDS.length) {
      setGameFinished(true);
      if (nextScore > 0) {
        addPoints(nextScore * 10);
      }
      onComplete();
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const resetGame = () => {
    setCurrentIndex(0);
    setScore(0);
    setAnsweredCards({});
    setGameFinished(false);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800 gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">มินิเกมฝึกคิด</span>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            เกมจำแนก: ข้อมูลส่วนบุคคล (PDPA) vs ข้อมูลที่เปิดเผยได้
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            พิจารณาการ์ดแต่ละใบ แล้วตัดสินใจว่าควรเก็บเป็นความลับ หรือสามารถแชร์สู่สาธารณะได้
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200">
            คะแนน: <span className="text-emerald-600 dark:text-emerald-400 text-sm tabular-nums font-bold">{score}</span> / {PRIVACY_CARDS.length}
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="เริ่มเกมใหม่"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!gameFinished ? (
        <div className="mt-8 max-w-xl mx-auto">
          {/* Card to Classify */}
          <div className="p-6 md:p-8 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-center shadow-sm relative">
            <div className="text-xs text-slate-400 mb-2 font-mono tabular-nums">
              การ์ดที่ {currentIndex + 1} จาก {PRIVACY_CARDS.length}
            </div>

            <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
              <HelpCircle className="w-7 h-7" />
            </div>

            <h4 className="text-lg font-bold text-slate-900 dark:text-white mb-2">{currentCard.title}</h4>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{currentCard.description}</p>

            {/* Action buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleClassify('private')}
                className="flex items-center justify-center gap-2 px-5 py-3.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950/80 active:bg-rose-200 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold text-sm rounded-xl transition-all cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>ข้อมูลส่วนบุคคล (ห้ามเปิดเผย)</span>
              </button>

              <button
                type="button"
                onClick={() => handleClassify('public')}
                className="flex items-center justify-center gap-2 px-5 py-3.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 active:bg-emerald-200 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold text-sm rounded-xl transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>ข้อมูลทั่วไป (แชร์ได้อย่างปลอดภัย)</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 text-center p-8 bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 rounded-2xl max-w-lg mx-auto">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h4 className="text-xl font-bold text-slate-900 dark:text-white mb-2">ทำภารกิจสำเร็จแล้ว!</h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
            คุณตอบถูก {score} จากทั้งหมด {PRIVACY_CARDS.length} ข้อ ได้รับคะแนนสะสม {score * 10} แต้ม
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetGame}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold text-sm rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>เล่นซ้ำอีกรอบ</span>
            </button>
            {onNextMission && (
              <button
                type="button"
                onClick={onNextMission}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                <span>{nextMissionLabel || 'ไปยังภารกิจถัดไป'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Review list */}
      <div className="mt-10">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">สรุปและคำอธิบายตามหลัก PDPA</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRIVACY_CARDS.map((card) => {
            const answer = answeredCards[card.id];
            return (
              <div
                key={card.id}
                className={`p-4 rounded-xl border transition-all text-xs ${
                  answer
                    ? answer.isCorrect
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50/40 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="font-semibold text-slate-900 dark:text-white">{card.title}</div>
                  <span
                    className={`font-semibold shrink-0 ${
                      card.category === 'private' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {card.category === 'private' ? '● ข้อมูลส่วนบุคคล' : '● แชร์ได้ปลอดภัย'}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{card.explanation}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
