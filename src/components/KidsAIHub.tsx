import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Brain, ShieldCheck, Sparkles } from 'lucide-react';
import { KidsAIStudio } from './KidsAIStudio.tsx';
import { AiPromptLab } from './AiPromptLab.tsx';
import { soundEffects } from '../utils/soundEffects.ts';
import type { PointAwardOptions } from '../utils/antiCheatGuard.ts';
import type { LabShowcaseDraft } from '../utils/labExportBridge.ts';

export type KidsAIMode = 'ml' | 'prompt';

export interface KidsAIHubProps {
  initialMode?: KidsAIMode;
  onChangeMode?: (mode: KidsAIMode) => void;
  onBack: () => void;
  onOpenAITutor?: () => void;
  claimedActivities?: string[];
  onAwardMLPoints?: (
    pts: number,
    options?: { uniqueKey?: string; reason?: string }
  ) => boolean | void;
  addPoints: (
    amount: number,
    reason: string,
    category: 'thinking',
    options?: PointAwardOptions
  ) => void;
  onCelebrate: (
    type: 'badge' | 'module_completed' | 'points_milestone' | 'quiz_perfect',
    title: string,
    desc: string,
    icon: string
  ) => void;
  onExportToShowcase?: (draft: LabShowcaseDraft) => void;
}

export const KidsAIHub: React.FC<KidsAIHubProps> = ({
  initialMode = 'ml',
  onChangeMode,
  onBack,
  onOpenAITutor,
  claimedActivities,
  onAwardMLPoints,
  addPoints,
  onCelebrate,
  onExportToShowcase,
}) => {
  const [mode, setMode] = useState<KidsAIMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const handleSelectMode = (nextMode: KidsAIMode) => {
    soundEffects.play('click');
    setMode(nextMode);
    onChangeMode?.(nextMode);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Unified AI Studio Hub Header */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span>Kids AI Studio</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-500 dark:text-slate-400">มาตรฐาน ว 4.2 ป.4–ป.6</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-500 dark:text-slate-400">TensorFlow.js Image Classifier &amp; Safe Prompting</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Kids AI Studio · ฝึกสอนโมเดล AI บนเบราว์เซอร์ด้วย TensorFlow.js
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              ทดลองเก็บข้อมูล ฝึกสอนโครงข่ายประสาทเทียม (CNN / Neural Net) ด้วย TensorFlow.js ในบราวเซอร์
              ควบคู่กับการเขียน Prompt อย่างสร้างสรรค์และรู้ทันสื่อ Deepfake
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenAITutor && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onOpenAITutor();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bot className="w-4 h-4" />
                <span>ถามครูพี่โค้ด AI Tutor</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าหลัก</span>
            </button>
          </div>
        </div>

        {/* Segmented Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => handleSelectMode('ml')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'ml'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>1. Kids AI Studio (TensorFlow.js)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('prompt')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'prompt'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>2. Safe Prompting &amp; รู้ทัน Deepfake</span>
            <Sparkles className="w-3.5 h-3.5 opacity-75" />
          </button>
        </div>
      </div>

      {/* Active AI Lab Workspace */}
      {mode === 'ml' ? (
        <KidsAIStudio
          claimedActivities={claimedActivities}
          onAwardPoints={onAwardMLPoints}
          onExportToShowcase={onExportToShowcase}
        />
      ) : (
        <AiPromptLab
          onBack={() => handleSelectMode('ml')}
          addPoints={addPoints}
          onCelebrate={onCelebrate}
        />
      )}
    </div>
  );
};
