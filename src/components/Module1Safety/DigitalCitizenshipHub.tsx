import React, { useState } from 'react';
import {
  HeartPulse,
  ShieldAlert,
  Users,
  Copyright,
  ShoppingBag,
  Footprints,
  Bot,
  Scale,
  CheckCircle2,
  Award,
  ChevronLeft,
  ChevronRight,
  Globe,
  ArrowRight,
} from 'lucide-react';
import {
  loadCompletedCitizenshipMissions,
  saveCompletedCitizenshipMissions,
  type DigitalCitizenshipMissionId,
} from '../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../utils/soundEffects.ts';
import { DigitalWellnessLab } from './DigitalCitizenship/DigitalWellnessLab.tsx';
import { OnlineGroomingLab } from './DigitalCitizenship/OnlineGroomingLab.tsx';
import { UpstanderEmpathyLab } from './DigitalCitizenship/UpstanderEmpathyLab.tsx';
import { CopyrightCitationLab } from './DigitalCitizenship/CopyrightCitationLab.tsx';
import { DigitalCommerceLab } from './DigitalCitizenship/DigitalCommerceLab.tsx';
import { DigitalFootprintLab } from './DigitalCitizenship/DigitalFootprintLab.tsx';
import { AiCitizenshipLab } from './DigitalCitizenship/AiCitizenshipLab.tsx';
import { DigitalRightsHelpLab } from './DigitalCitizenship/DigitalRightsHelpLab.tsx';

interface DigitalCitizenshipHubProps {
  addPoints: (
    pts: number,
    reason?: string,
    opts?: { uniqueKey?: string; dailyActivityId?: string }
  ) => void;
  onComplete: () => void;
  onNextMission?: () => void;
  nextMissionLabel?: string;
}

interface MissionMeta {
  id: DigitalCitizenshipMissionId;
  number: number;
  shortTitle: string;
  subtitle: string;
  xp: number;
  icon: React.FC<{ className?: string }>;
}

const MISSIONS: MissionMeta[] = [
  {
    id: 'wellness',
    number: 1,
    shortTitle: 'สุขภาวะดิจิทัล 24 ชม.',
    subtitle: 'สมดุลหน้าจอ & กฎ 20-20-20',
    xp: 20,
    icon: HeartPulse,
  },
  {
    id: 'grooming',
    number: 2,
    shortTitle: 'รู้ทันคนแปลกหน้า',
    subtitle: 'สัญญาณเตือนการล่อลวง',
    xp: 25,
    icon: ShieldAlert,
  },
  {
    id: 'upstander',
    number: 3,
    shortTitle: 'ผู้ยืนหยัดปกป้องเพื่อน',
    subtitle: 'ความเห็นอกเห็นใจในแชท',
    xp: 25,
    icon: Users,
  },
  {
    id: 'copyright',
    number: 4,
    shortTitle: 'ลิขสิทธิ์ & การอ้างอิง',
    subtitle: 'Creative Commons & เครดิต',
    xp: 20,
    icon: Copyright,
  },
  {
    id: 'commerce',
    number: 5,
    shortTitle: 'รู้ทันกล่องสุ่ม & โฆษณา',
    subtitle: 'กาชา & Dark Patterns',
    xp: 25,
    icon: ShoppingBag,
  },
  {
    id: 'footprint',
    number: 6,
    shortTitle: 'รอยเท้าดิจิทัล & THINK',
    subtitle: 'ตั้งค่าความเป็นส่วนตัว',
    xp: 20,
    icon: Footprints,
  },
  {
    id: 'aiCitizenship',
    number: 7,
    shortTitle: 'จริยธรรมการใช้ AI',
    subtitle: 'ความซื่อสัตย์ & จับโป๊ะ AI',
    xp: 25,
    icon: Bot,
  },
  {
    id: 'rightsHelp',
    number: 8,
    shortTitle: 'พ.ร.บ. คอมฯ & การ์ดฉุกเฉิน',
    subtitle: 'สิทธิ สายด่วน & เก็บหลักฐาน',
    xp: 25,
    icon: Scale,
  },
];

export const DigitalCitizenshipHub: React.FC<DigitalCitizenshipHubProps> = ({
  addPoints,
  onComplete,
  onNextMission,
  nextMissionLabel,
}) => {
  const [activeMission, setActiveMission] = useState<DigitalCitizenshipMissionId>('wellness');
  const [completedMissions, setCompletedMissions] = useState<DigitalCitizenshipMissionId[]>(() =>
    loadCompletedCitizenshipMissions()
  );

  const completedCount = completedMissions.length;
  const totalMissions = MISSIONS.length;
  const progressPct = Math.round((completedCount / totalMissions) * 100);
  const activeIndex = MISSIONS.findIndex((m) => m.id === activeMission);

  const handleMissionComplete = (
    missionId: DigitalCitizenshipMissionId,
    xp: number,
    reason: string
  ) => {
    addPoints(xp, reason, { dailyActivityId: `mod1_dc_mission_${missionId}` });

    setCompletedMissions((prev) => {
      const next = prev.includes(missionId) ? prev : [...prev, missionId];
      if (!prev.includes(missionId)) {
        saveCompletedCitizenshipMissions(next);
      }
      if (next.length >= 4) {
        onComplete();
      }
      if (next.length === totalMissions) {
        addPoints(50, 'โบนัสสำเร็จครบทั้ง 8 ภารกิจพลเมืองดิจิทัล (DQ Master)', {
          dailyActivityId: 'mod1_dc_all8_bonus',
        });
      }
      return next;
    });
  };

  const goToMission = (id: DigitalCitizenshipMissionId) => {
    soundEffects.play('click');
    setActiveMission(id);
  };

  return (
    <div className="space-y-6">
      {/* Header & Progress Bar */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Globe className="w-4 h-4" />
              <span>ศูนย์ฝึกทักษะความเป็นพลเมืองดิจิทัล (Digital Citizenship · DQ 8 ด้าน)</span>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              8 ภารกิจสร้างพลเมืองดิจิทัลยุคใหม่ ปลอดภัย ฉลาดคิด และรับผิดชอบ
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              ฝึกปฏิบัติจริงครบทุกมิติของพลเมืองดิจิทัล ตั้งแต่สุขภาวะหน้าจอ การป้องกันการล่อลวงออนไลน์ ลิขสิทธิ์ กล่องสุ่ม รอยเท้าดิจิทัล จริยธรรม AI ไปจนถึง พ.ร.บ. คอมพิวเตอร์ฯ
            </p>
          </div>

          <div className="min-w-[200px] p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                ความก้าวหน้า
              </span>
              <span className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {completedCount} / {totalMissions} ภารกิจ
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
              />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {completedCount === totalMissions
                ? 'ครบทั้ง 8 ภารกิจแล้ว! (+50 XP โบนัส DQ Master)'
                : `ผ่านครบ 4 ภารกิจนับผ่านโมดูล 1 · ครบ 8 ภารกิจรับโบนัส +50 XP`}
            </div>
          </div>
        </div>

        {completedCount === totalMissions && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3 text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-3 min-w-0">
              <Award className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="text-xs sm:text-sm font-semibold">
                ยอดเยี่ยมมาก! คุณผ่านการฝึกฝนทักษะความเป็นพลเมืองดิจิทัลครบทั้ง 8 ภารกิจ พร้อมรับมือโลกออนไลน์อย่างรู้เท่าทันและสร้างสรรค์
              </div>
            </div>
            {onNextMission && (
              <button
                type="button"
                onClick={onNextMission}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                <span>{nextMissionLabel || 'ไปต่อโมดูล 2'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* 8-Mission Selector Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MISSIONS.map((m) => {
            const Icon = m.icon;
            const isActive = activeMission === m.id;
            const isDone = completedMissions.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => goToMission(m.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                  isActive
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : isDone
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/80 text-slate-900 dark:text-white hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : isDone
                      ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold ${
                        isActive
                          ? 'text-emerald-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      ภารกิจ {m.number} · +{m.xp} XP
                    </span>
                    {isDone && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      />
                    )}
                  </div>
                  <div className="text-xs font-bold truncate">{m.shortTitle}</div>
                  <div
                    className={`text-[11px] truncate ${
                      isActive ? 'text-emerald-50' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {m.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Interactive Mission Stage */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {activeMission === 'wellness' && (
          <DigitalWellnessLab
            isCompleted={completedMissions.includes('wellness')}
            onComplete={(xp, reason) => handleMissionComplete('wellness', xp, reason)}
          />
        )}
        {activeMission === 'grooming' && (
          <OnlineGroomingLab
            isCompleted={completedMissions.includes('grooming')}
            onComplete={(xp, reason) => handleMissionComplete('grooming', xp, reason)}
          />
        )}
        {activeMission === 'upstander' && (
          <UpstanderEmpathyLab
            isCompleted={completedMissions.includes('upstander')}
            onComplete={(xp, reason) => handleMissionComplete('upstander', xp, reason)}
          />
        )}
        {activeMission === 'copyright' && (
          <CopyrightCitationLab
            isCompleted={completedMissions.includes('copyright')}
            onComplete={(xp, reason) => handleMissionComplete('copyright', xp, reason)}
          />
        )}
        {activeMission === 'commerce' && (
          <DigitalCommerceLab
            isCompleted={completedMissions.includes('commerce')}
            onComplete={(xp, reason) => handleMissionComplete('commerce', xp, reason)}
          />
        )}
        {activeMission === 'footprint' && (
          <DigitalFootprintLab
            isCompleted={completedMissions.includes('footprint')}
            onComplete={(xp, reason) => handleMissionComplete('footprint', xp, reason)}
          />
        )}
        {activeMission === 'aiCitizenship' && (
          <AiCitizenshipLab
            isCompleted={completedMissions.includes('aiCitizenship')}
            onComplete={(xp, reason) => handleMissionComplete('aiCitizenship', xp, reason)}
          />
        )}
        {activeMission === 'rightsHelp' && (
          <DigitalRightsHelpLab
            isCompleted={completedMissions.includes('rightsHelp')}
            onComplete={(xp, reason) => handleMissionComplete('rightsHelp', xp, reason)}
          />
        )}

        {/* Seamless Prev / Next Mission Footer */}
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => {
              if (activeIndex > 0) goToMission(MISSIONS[activeIndex - 1].id);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeIndex > 0
                ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
                : 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>
              {activeIndex > 0 ? `ก่อนหน้า: ${MISSIONS[activeIndex - 1].shortTitle}` : 'ภารกิจแรก'}
            </span>
          </button>

          {activeIndex < MISSIONS.length - 1 ? (
            <button
              type="button"
              onClick={() => goToMission(MISSIONS[activeIndex + 1].id)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white cursor-pointer"
            >
              <span>ถัดไป: {MISSIONS[activeIndex + 1].shortTitle}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : onNextMission ? (
            <button
              type="button"
              onClick={onNextMission}
              className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
            >
              <span>{nextMissionLabel || 'ไปยังภารกิจถัดไป'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
            >
              <span>ภารกิจสุดท้าย</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
