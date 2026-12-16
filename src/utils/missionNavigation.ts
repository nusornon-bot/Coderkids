export type CoreModuleKey = 'safety' | 'thinking' | 'codingLab' | 'showcase';

export interface SubMissionMeta {
  moduleKey: CoreModuleKey;
  subTab: string;
  order: number;
  label: string;
  badgeText?: string;
  badgeTone?: 'emerald' | 'indigo' | 'pink';
  activityKey: string;
  matchPrefix?: boolean;
  doneKey: string;
}

export interface NextMissionStep {
  type: 'subTab' | 'module';
  moduleKey: CoreModuleKey | 'learningMap';
  subTab?: string;
  label: string;
  fullLabel: string;
}

export const MODULE_SUBMISSIONS: Record<CoreModuleKey, SubMissionMeta[]> = {
  safety: [
    {
      moduleKey: 'safety',
      subTab: 'pdpaLab',
      order: 1,
      label: '🛡️ 1. จำลองสถานการณ์ PDPA Lab',
      activityKey: 'mod1_pdpa_lab',
      doneKey: 'mission_done_safety_pdpaLab',
    },
    {
      moduleKey: 'safety',
      subTab: 'pdpa',
      order: 2,
      label: '2. เกมจำแนกข้อมูล',
      activityKey: 'mod1_safe_sharing',
      doneKey: 'mission_done_safety_pdpa',
    },
    {
      moduleKey: 'safety',
      subTab: 'password',
      order: 3,
      label: '3. แล็บรหัสผ่าน',
      activityKey: 'mod1_password_lab',
      doneKey: 'mission_done_safety_password',
    },
    {
      moduleKey: 'safety',
      subTab: 'netiquette',
      order: 4,
      label: '4. มารยาทดิจิทัล',
      activityKey: 'mod1_netiquette_',
      matchPrefix: true,
      doneKey: 'mission_done_safety_netiquette',
    },
    {
      moduleKey: 'safety',
      subTab: 'searchLab',
      order: 5,
      label: '🔍 5. ค้นหาข้อมูลขั้นสูง (ป.6/3)',
      activityKey: 'mod1_search_',
      matchPrefix: true,
      doneKey: 'mission_done_safety_searchLab',
    },
    {
      moduleKey: 'safety',
      subTab: 'quiz',
      order: 6,
      label: '6. แบบทดสอบ',
      activityKey: 'mod1_safety_quiz',
      matchPrefix: true,
      doneKey: 'mission_done_safety_quiz',
    },
    {
      moduleKey: 'safety',
      subTab: 'pdpaGenerator',
      order: 7,
      label: '📜 7. สร้างหนังสือยินยอม PDPA',
      badgeText: 'PDF',
      badgeTone: 'emerald',
      activityKey: 'mod1_pdpa_generator',
      doneKey: 'mission_done_safety_pdpaGenerator',
    },
    {
      moduleKey: 'safety',
      subTab: 'digitalCitizenship',
      order: 8,
      label: '🌐 8. พลเมืองดิจิทัล (8 ภารกิจ)',
      activityKey: 'mod1_dc_mission_',
      matchPrefix: true,
      doneKey: 'mission_done_safety_digitalCitizenship',
    },
  ],
  thinking: [
    {
      moduleKey: 'thinking',
      subTab: 'pillars',
      order: 1,
      label: '1. 4 เสาหลักการคิด',
      activityKey: 'mod2_pillars',
      doneKey: 'mission_done_thinking_pillars',
    },
    {
      moduleKey: 'thinking',
      subTab: 'flowchart',
      order: 2,
      label: '2. ผังงาน Flowchart',
      badgeText: 'ป.4–ป.6',
      badgeTone: 'indigo',
      activityKey: 'mod2_flowchart_',
      matchPrefix: true,
      doneKey: 'mission_done_thinking_flowchart',
    },
    {
      moduleKey: 'thinking',
      subTab: 'controls',
      order: 3,
      label: '3. โครงสร้างควบคุม 3 แบบ',
      activityKey: 'mod2_controls',
      doneKey: 'mission_done_thinking_controls',
    },
    {
      moduleKey: 'thinking',
      subTab: 'puzzle',
      order: 4,
      label: '4. เกมเขาวงกต (5 ด่าน)',
      activityKey: 'mod2_algo_maze_',
      matchPrefix: true,
      doneKey: 'mission_done_thinking_puzzle',
    },
    {
      moduleKey: 'thinking',
      subTab: 'logicLab',
      order: 5,
      label: '🧠 5. ตรรกะ · OX/Sudoku · สตอรีบอร์ด',
      activityKey: 'mod2_logic_',
      matchPrefix: true,
      doneKey: 'mission_done_thinking_logicLab',
    },
  ],
  codingLab: [
    {
      moduleKey: 'codingLab',
      subTab: 'scratch',
      order: 1,
      label: '🐱 1. Scratch Visual Studio',
      activityKey: 'mod3_scratch_studio',
      doneKey: 'mission_done_codingLab_scratch',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'microbit',
      order: 2,
      label: '📟 2. Micro:bit V2 Simulator',
      activityKey: 'mod3_microbit_sim',
      doneKey: 'mission_done_codingLab_microbit',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'musicLab',
      order: 3,
      label: '🎵 3. Micro:bit Music Lab',
      badgeText: 'Synth',
      badgeTone: 'pink',
      activityKey: 'mod3_music_lab',
      matchPrefix: true,
      doneKey: 'mission_done_codingLab_musicLab',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'examplesGallery',
      order: 4,
      label: '📚 4. คลังโจทย์ตัวอย่างโค้ด',
      activityKey: 'mod3_code_example',
      matchPrefix: true,
      doneKey: 'mission_done_codingLab_examplesGallery',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'debugLab',
      order: 5,
      label: '🐞 5. ห้องจับผิด & แก้บั๊กโค้ด',
      activityKey: 'mod3_debug_lab',
      matchPrefix: true,
      doneKey: 'mission_done_codingLab_debugLab',
    },
  ],
  showcase: [
    {
      moduleKey: 'showcase',
      subTab: 'gallery',
      order: 1,
      label: '1. คลังแสดงผลงาน',
      activityKey: 'mod4_showcase_submit',
      doneKey: 'mission_done_showcase_gallery',
    },
    {
      moduleKey: 'showcase',
      subTab: 'reviews',
      order: 2,
      label: '2. กำแพง 2 Stars & Wish',
      activityKey: 'mod4_peer_review',
      doneKey: 'mission_done_showcase_reviews',
    },
    {
      moduleKey: 'showcase',
      subTab: 'reflection',
      order: 3,
      label: '3. สมุดสะท้อนคิด 3-2-1',
      activityKey: 'mod4_reflection_journal',
      doneKey: 'mission_done_showcase_reflection',
    },
    {
      moduleKey: 'showcase',
      subTab: 'dailyJournal',
      order: 4,
      label: '🔥 4. บันทึกประจำวัน',
      activityKey: 'mod4_daily_journal',
      doneKey: 'mission_done_showcase_dailyJournal',
    },
    {
      moduleKey: 'showcase',
      subTab: 'dataLab',
      order: 5,
      label: '📊 5. จัดการข้อมูล & Blog (ป.4/4, ป.5/4)',
      activityKey: 'mod4_data_lab_',
      matchPrefix: true,
      doneKey: 'mission_done_showcase_dataLab',
    },
  ],
};

export function makeSubMissionDoneKey(moduleKey: CoreModuleKey, subTab: string): string {
  return `mission_done_${moduleKey}_${subTab}`;
}

export function findSubMissionMeta(
  moduleKey: CoreModuleKey,
  subTab: string
): SubMissionMeta | undefined {
  return MODULE_SUBMISSIONS[moduleKey].find((m) => m.subTab === subTab);
}

export function findSubMissionByActivityId(
  moduleKey: CoreModuleKey,
  activityId?: string
): SubMissionMeta | undefined {
  if (!activityId) return undefined;
  const clean = activityId.trim().toLowerCase();
  return MODULE_SUBMISSIONS[moduleKey].find((meta) => {
    const target = meta.activityKey.toLowerCase();
    return meta.matchPrefix ? clean.startsWith(target) : clean === target;
  });
}

export function hasCompletedSubMission(
  claimedActivities: readonly string[],
  meta: SubMissionMeta
): boolean {
  if (!Array.isArray(claimedActivities) || claimedActivities.length === 0) {
    return false;
  }

  if (claimedActivities.includes(meta.doneKey)) {
    return true;
  }

  const target = meta.activityKey.toLowerCase();
  for (const rawKey of claimedActivities) {
    if (typeof rawKey !== 'string') continue;
    const sepIndex = rawKey.indexOf('__');
    if (sepIndex !== -1 && rawKey.startsWith('daily_mod_')) {
      const activityPart = rawKey.slice(sepIndex + 2).toLowerCase();
      if (meta.matchPrefix ? activityPart.startsWith(target) : activityPart === target) {
        return true;
      }
    }
  }

  return false;
}

export function getModuleMissionStats(
  claimedActivities: readonly string[],
  moduleKey: CoreModuleKey
): {
  completedCount: number;
  totalCount: number;
  percent: number;
  completedMap: Record<string, boolean>;
} {
  const list = MODULE_SUBMISSIONS[moduleKey];
  const completedMap: Record<string, boolean> = {};
  let completedCount = 0;
  for (const item of list) {
    const done = hasCompletedSubMission(claimedActivities, item);
    completedMap[item.subTab] = done;
    if (done) completedCount += 1;
  }
  const totalCount = list.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent, completedMap };
}

export function getNextMissionStep(
  moduleKey: CoreModuleKey,
  currentSubTab: string
): NextMissionStep {
  const list = MODULE_SUBMISSIONS[moduleKey];
  const idx = list.findIndex((m) => m.subTab === currentSubTab);
  if (idx !== -1 && idx + 1 < list.length) {
    const next = list[idx + 1];
    return {
      type: 'subTab',
      moduleKey,
      subTab: next.subTab,
      label: next.label,
      fullLabel: `ไปยังภารกิจถัดไป: ${next.label}`,
    };
  }

  if (moduleKey === 'safety') {
    return {
      type: 'module',
      moduleKey: 'thinking',
      subTab: 'pillars',
      label: 'โมดูล 2: 4 เสาหลักการคิด',
      fullLabel: 'ไปต่อโมดูล 2: คิดเป็นลำดับขั้น',
    };
  }
  if (moduleKey === 'thinking') {
    return {
      type: 'module',
      moduleKey: 'codingLab',
      subTab: 'scratch',
      label: 'โมดูล 3: Scratch Visual Studio',
      fullLabel: 'ไปต่อโมดูล 3: ปฏิบัติการ Scratch & Micro:bit',
    };
  }
  if (moduleKey === 'codingLab') {
    return {
      type: 'module',
      moduleKey: 'showcase',
      subTab: 'gallery',
      label: 'โมดูล 4: คลังแสดงผลงาน',
      fullLabel: 'ไปต่อโมดูล 4: แสดงผลงานและสะท้อนคิด',
    };
  }

  return {
    type: 'module',
    moduleKey: 'learningMap',
    label: 'แผนที่ความก้าวหน้า & เกียรติบัตร',
    fullLabel: 'ดูสรุปความสำเร็จ & แผนที่การเรียนรู้',
  };
}
