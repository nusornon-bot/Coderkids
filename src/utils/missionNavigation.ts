import { parseThaiGradeAndRoom } from './studentSearchUtils.ts';

export type CoreModuleKey = 'safety' | 'thinking' | 'codingLab' | 'showcase';
export type CurriculumGradeLevel = 'ป.4' | 'ป.5' | 'ป.6';

export const CURRICULUM_GRADE_ORDER: Record<CurriculumGradeLevel, number> = {
  'ป.4': 4,
  'ป.5': 5,
  'ป.6': 6,
};

export const ALL_CURRICULUM_GRADES: readonly CurriculumGradeLevel[] = ['ป.4', 'ป.5', 'ป.6'];

export interface SubMissionMeta {
  moduleKey: CoreModuleKey;
  subTab: string;
  order: number;
  gradeLevel: CurriculumGradeLevel;
  indicatorCode: string;
  label: string;
  badgeText?: string;
  badgeTone?: 'emerald' | 'indigo' | 'pink';
  activityKey: string;
  matchPrefix?: boolean;
  /**
   * Optional list of individual sub-activity IDs that must ALL be completed
   * before this sub-mission is considered finished.
   */
  requiredActivityIds?: string[];
  /** Human-readable Thai labels for each required sub-activity ID. */
  partLabels?: Record<string, string>;
  doneKey: string;
}

export interface SubMissionProgress {
  completed: number;
  total: number;
  isDone: boolean;
  completedIds: string[];
  missingIds: string[];
  missingLabels: string[];
}

export interface NextMissionStep {
  type: 'subTab' | 'module';
  moduleKey: CoreModuleKey | 'learningMap';
  subTab?: string;
  label: string;
  fullLabel: string;
}

export const SUB_PART_DONE_PREFIX = 'sub_done_';

export function normalizeActivityId(activityId: string): string {
  return String(activityId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90);
}

/**
 * Lifetime (non-expiring) completion marker for an individual sub-part inside a mission.
 */
export function makeSubPartDoneKey(activityId: string): string {
  return `${SUB_PART_DONE_PREFIX}${normalizeActivityId(activityId)}`;
}

export const MODULE_SUBMISSIONS: Record<CoreModuleKey, SubMissionMeta[]> = {
  safety: [
    {
      moduleKey: 'safety',
      subTab: 'pdpaLab',
      order: 1,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/5',
      label: '🛡️ 1. จำลองสถานการณ์ PDPA Lab',
      activityKey: 'mod1_pdpa_lab',
      doneKey: 'mission_done_safety_pdpaLab',
    },
    {
      moduleKey: 'safety',
      subTab: 'pdpa',
      order: 2,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/5',
      label: '2. เกมจำแนกข้อมูล',
      activityKey: 'mod1_safe_sharing',
      doneKey: 'mission_done_safety_pdpa',
    },
    {
      moduleKey: 'safety',
      subTab: 'password',
      order: 3,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/5',
      label: '3. แล็บรหัสผ่าน',
      activityKey: 'mod1_password_lab',
      doneKey: 'mission_done_safety_password',
    },
    {
      moduleKey: 'safety',
      subTab: 'netiquette',
      order: 4,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/5',
      label: '4. มารยาทดิจิทัล',
      activityKey: 'mod1_netiquette_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod1_netiquette_sc1',
        'mod1_netiquette_sc2',
        'mod1_netiquette_sc3',
        'mod1_netiquette_sc4',
      ],
      partLabels: {
        mod1_netiquette_sc1: 'สถานการณ์ที่ 1: การแชร์ภาพเพื่อน',
        mod1_netiquette_sc2: 'สถานการณ์ที่ 2: ข้อความลือ/ลิงก์หลอก',
        mod1_netiquette_sc3: 'สถานการณ์ที่ 3: การให้เครดิตผลงาน',
        mod1_netiquette_sc4: 'สถานการณ์ที่ 4: การแสดงความคิดเห็น',
      },
      doneKey: 'mission_done_safety_netiquette',
    },
    {
      moduleKey: 'safety',
      subTab: 'searchLab',
      order: 5,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/3',
      label: '🔍 5. ค้นหาข้อมูลขั้นสูง (ป.6/3)',
      activityKey: 'mod1_search_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod1_search_summary_case_energy',
        'mod1_search_summary_case_health',
        'mod1_search_complex_quiz',
      ],
      partLabels: {
        mod1_search_summary_case_energy: 'ส่วนที่ 2: สรุปความเคสพลังงานแสงอาทิตย์',
        mod1_search_summary_case_health: 'ส่วนที่ 2: สรุปความเคสข่าวสุขภาพ',
        mod1_search_complex_quiz: 'ส่วนที่ 3: โจทย์เลือกตอบเชิงซ้อน O-NET',
      },
      doneKey: 'mission_done_safety_searchLab',
    },
    {
      moduleKey: 'safety',
      subTab: 'pdpaGenerator',
      order: 6,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/4',
      label: '📜 6. สร้างหนังสือยินยอม PDPA',
      badgeText: 'PDF',
      badgeTone: 'emerald',
      activityKey: 'mod1_pdpa_generator',
      doneKey: 'mission_done_safety_pdpaGenerator',
    },
    {
      moduleKey: 'safety',
      subTab: 'digitalCitizenship',
      order: 7,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/4',
      label: '🌐 7. พลเมืองดิจิทัล (8 ภารกิจ)',
      activityKey: 'mod1_dc_mission_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod1_dc_mission_wellness',
        'mod1_dc_mission_grooming',
        'mod1_dc_mission_upstander',
        'mod1_dc_mission_copyright',
        'mod1_dc_mission_commerce',
        'mod1_dc_mission_footprint',
        'mod1_dc_mission_aiCitizenship',
        'mod1_dc_mission_rightsHelp',
      ],
      partLabels: {
        mod1_dc_mission_wellness: 'ภารกิจ 1: สุขภาวะดิจิทัล',
        mod1_dc_mission_grooming: 'ภารกิจ 2: รู้ทันคนแปลกหน้า',
        mod1_dc_mission_upstander: 'ภารกิจ 3: ผู้ยืนหยัดปกป้องเพื่อน',
        mod1_dc_mission_copyright: 'ภารกิจ 4: ลิขสิทธิ์ & อ้างอิง',
        mod1_dc_mission_commerce: 'ภารกิจ 5: รู้ทันกล่องสุ่ม & โฆษณา',
        mod1_dc_mission_footprint: 'ภารกิจ 6: รอยเท้าดิจิทัล & THINK',
        mod1_dc_mission_aiCitizenship: 'ภารกิจ 7: จริยธรรมการใช้ AI',
        mod1_dc_mission_rightsHelp: 'ภารกิจ 8: พ.ร.บ. คอมฯ & การ์ดฉุกเฉิน',
      },
      doneKey: 'mission_done_safety_digitalCitizenship',
    },
    {
      moduleKey: 'safety',
      subTab: 'quiz',
      order: 8,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.4–ป.5/5',
      label: '8. แบบทดสอบ',
      activityKey: 'mod1_safety_quiz',
      matchPrefix: true,
      requiredActivityIds: [
        'mod1_safety_quiz',
        'mod1_safety_quiz_pdpa-safety',
        'mod1_safety_quiz_digital-citizenship',
      ],
      partLabels: {
        mod1_safety_quiz: 'แบบทดสอบปรนัย 13 ข้อ',
        'mod1_safety_quiz_pdpa-safety': 'เลือกตอบเชิงซ้อน ชุดที่ 1 (PDPA)',
        'mod1_safety_quiz_digital-citizenship': 'เลือกตอบเชิงซ้อน ชุดที่ 2 (พลเมืองดิจิทัล & AI)',
      },
      doneKey: 'mission_done_safety_quiz',
    },
  ],
  thinking: [
    {
      moduleKey: 'thinking',
      subTab: 'pillars',
      order: 1,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/1',
      label: '1. 4 เสาหลักการคิด',
      activityKey: 'mod2_pillars',
      doneKey: 'mission_done_thinking_pillars',
    },
    {
      moduleKey: 'thinking',
      subTab: 'flowchart',
      order: 2,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/1',
      label: '2. ผังงาน Flowchart',
      badgeText: 'ป.4–ป.6',
      badgeTone: 'indigo',
      activityKey: 'mod2_flowchart_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod2_flowchart_quiz',
        'mod2_flowchart_editor',
        'mod2_flowchart_complex_quiz',
      ],
      partLabels: {
        mod2_flowchart_quiz: 'แบบทดสอบผังงาน 4 ข้อ',
        mod2_flowchart_editor: 'ออกแบบและตรวจผังงาน Flowchart Editor',
        mod2_flowchart_complex_quiz: 'โจทย์เลือกตอบเชิงซ้อน O-NET',
      },
      doneKey: 'mission_done_thinking_flowchart',
    },
    {
      moduleKey: 'thinking',
      subTab: 'controls',
      order: 3,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/1',
      label: '3. โครงสร้างควบคุม 3 แบบ',
      activityKey: 'mod2_controls',
      doneKey: 'mission_done_thinking_controls',
    },
    {
      moduleKey: 'thinking',
      subTab: 'puzzle',
      order: 4,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/1',
      label: '4. เกมเขาวงกต (5 ด่าน)',
      activityKey: 'mod2_algo_maze_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod2_algo_maze_lv1',
        'mod2_algo_maze_lv2',
        'mod2_algo_maze_lv3',
        'mod2_algo_maze_lv4',
        'mod2_algo_maze_lv5',
      ],
      partLabels: {
        mod2_algo_maze_lv1: 'ด่าน 1',
        mod2_algo_maze_lv2: 'ด่าน 2',
        mod2_algo_maze_lv3: 'ด่าน 3',
        mod2_algo_maze_lv4: 'ด่าน 4',
        mod2_algo_maze_lv5: 'ด่าน 5',
      },
      doneKey: 'mission_done_thinking_puzzle',
    },
    {
      moduleKey: 'thinking',
      subTab: 'logicLab',
      order: 5,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/1',
      label: '🧠 5. ตรรกะ · OX/Sudoku · สตอรีบอร์ด',
      activityKey: 'mod2_logic_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod2_logic_binary',
        'mod2_logic_ox',
        'mod2_logic_sudoku',
        'mod2_logic_storyboard',
        'mod2_logic_checkpoint',
      ],
      partLabels: {
        mod2_logic_binary: '1. เกมทายเลข Binary Search',
        mod2_logic_ox: '2. เกม OX เชิงตรรกะ',
        mod2_logic_sudoku: '2. ปริศนา Mini Sudoku',
        mod2_logic_storyboard: '3. สตอรีบอร์ดนิทานโต้ตอบ',
        mod2_logic_checkpoint: '4. โจทย์เลือกตอบเชิงซ้อน O-NET',
      },
      doneKey: 'mission_done_thinking_logicLab',
    },
  ],
  codingLab: [
    {
      moduleKey: 'codingLab',
      subTab: 'scratch',
      order: 1,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/2',
      label: '🐱 1. Scratch Visual Studio',
      activityKey: 'mod3_scratch_studio',
      doneKey: 'mission_done_codingLab_scratch',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'microbit',
      order: 2,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/2',
      label: '📟 2. Micro:bit V2 Simulator',
      activityKey: 'mod3_microbit_sim',
      doneKey: 'mission_done_codingLab_microbit',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'musicLab',
      order: 3,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/2',
      label: '🎵 3. Micro:bit Music Lab',
      badgeText: 'Synth',
      badgeTone: 'pink',
      activityKey: 'mod3_music_lab',
      matchPrefix: true,
      requiredActivityIds: [
        'mod3_music_lab_quest_quest_bell',
        'mod3_music_lab_quest_quest_jump',
        'mod3_music_lab_quest_quest_birthday',
        'mod3_music_lab_save',
      ],
      partLabels: {
        mod3_music_lab_quest_quest_bell: 'ภารกิจ 1: นับถอยหลังปล่อยจรวด',
        mod3_music_lab_quest_quest_jump: 'ภารกิจ 2: ซาวด์กระโดดเกมเรโทร',
        mod3_music_lab_quest_quest_birthday: 'ภารกิจ 3: ทำนองวันเกิดสุขสันต์',
        mod3_music_lab_save: 'ภารกิจ 4: บันทึกเพลงลงคลัง',
      },
      doneKey: 'mission_done_codingLab_musicLab',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'examplesGallery',
      order: 4,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.4–ป.5/2',
      label: '📚 4. คลังโจทย์ตัวอย่างโค้ด',
      activityKey: 'mod3_code_example',
      matchPrefix: true,
      requiredActivityIds: [
        'mod3_code_example_ex_scratch_star',
        'mod3_code_example_ex_scratch_square',
        'mod3_code_example_ex_scratch_circle',
        'mod3_code_example_ex_scratch_pinwheel',
        'mod3_code_example_ex_microbit_tally',
        'mod3_code_example_ex_microbit_dice',
        'mod3_code_example_ex_microbit_temp',
        'mod3_code_example_ex_microbit_rps',
        'mod3_code_example_ex_microbit_nightlight',
      ],
      partLabels: {
        mod3_code_example_ex_scratch_star: 'โจทย์ 1: วาดดาว Scratch',
        mod3_code_example_ex_scratch_square: 'โจทย์ 2: สี่เหลี่ยม Scratch',
        mod3_code_example_ex_scratch_circle: 'โจทย์ 3: วงกลม Scratch',
        mod3_code_example_ex_scratch_pinwheel: 'โจทย์ 4: กังหัน Scratch',
        mod3_code_example_ex_microbit_tally: 'โจทย์ 5: เครื่องนับคน Micro:bit',
        mod3_code_example_ex_microbit_dice: 'โจทย์ 6: ลูกเต๋า Micro:bit',
        mod3_code_example_ex_microbit_temp: 'โจทย์ 7: เซ็นเซอร์อุณหภูมิ',
        mod3_code_example_ex_microbit_rps: 'โจทย์ 8: เป่ายิ้งฉุบ Micro:bit',
        mod3_code_example_ex_microbit_nightlight: 'โจทย์ 9: ไฟอัตโนมัติ',
      },
      doneKey: 'mission_done_codingLab_examplesGallery',
    },
    {
      moduleKey: 'codingLab',
      subTab: 'debugLab',
      order: 5,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/2',
      label: '🐞 5. ห้องจับผิด & แก้บั๊กโค้ด',
      activityKey: 'mod3_debug_lab',
      matchPrefix: true,
      requiredActivityIds: [
        'mod3_debug_lab_dbg_p4_square',
        'mod3_debug_lab_dbg_p5_evenodd',
        'mod3_debug_lab_dbg_p5_body',
        'mod3_debug_lab_dbg_p6_lcm',
        'mod3_debug_lab_dbg_p6_typing',
      ],
      partLabels: {
        mod3_debug_lab_dbg_p4_square: 'โจทย์ 1: สี่เหลี่ยม ป.4',
        mod3_debug_lab_dbg_p5_evenodd: 'โจทย์ 2: เลขคู่/คี่ ป.5',
        mod3_debug_lab_dbg_p5_body: 'โจทย์ 3: เกณฑ์ BMI ป.5',
        mod3_debug_lab_dbg_p6_lcm: 'โจทย์ 4: ค.ร.น. ป.6',
        mod3_debug_lab_dbg_p6_typing: 'โจทย์ 5: เกมฝึกพิมพ์ ป.6',
      },
      doneKey: 'mission_done_codingLab_debugLab',
    },
  ],
  showcase: [
    {
      moduleKey: 'showcase',
      subTab: 'gallery',
      order: 1,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/4',
      label: '🎨 1. คลังแสดงผลงาน',
      activityKey: 'mod4_showcase_submit',
      doneKey: 'mission_done_showcase_gallery',
    },
    {
      moduleKey: 'showcase',
      subTab: 'reviews',
      order: 2,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.5/5',
      label: '⭐ 2. กำแพง 2 Stars & Wish',
      activityKey: 'mod4_peer_review',
      doneKey: 'mission_done_showcase_reviews',
    },
    {
      moduleKey: 'showcase',
      subTab: 'dataLab',
      order: 3,
      gradeLevel: 'ป.5',
      indicatorCode: 'ว 4.2 ป.4/4–ป.5/4',
      label: '📊 3. จัดการข้อมูล & Blog (ป.4/4, ป.5/4)',
      activityKey: 'mod4_data_lab_',
      matchPrefix: true,
      requiredActivityIds: [
        'mod4_data_lab_menu',
        'mod4_data_lab_software',
        'mod4_data_lab_quiz',
      ],
      partLabels: {
        mod4_data_lab_menu: '1. เลือกทางเลือกเมนูสุขภาพ (ป.4/4)',
        mod4_data_lab_software: '3. จับคู่ซอฟต์แวร์ให้เหมาะกับงาน (ครบ 3 ข้อ)',
        mod4_data_lab_quiz: '4. โจทย์เลือกตอบเชิงซ้อน O-NET',
      },
      doneKey: 'mission_done_showcase_dataLab',
    },
    {
      moduleKey: 'showcase',
      subTab: 'dailyJournal',
      order: 4,
      gradeLevel: 'ป.4',
      indicatorCode: 'ว 4.2 ป.4/4',
      label: '🔥 4. บันทึกประจำวัน',
      activityKey: 'mod4_daily_journal',
      doneKey: 'mission_done_showcase_dailyJournal',
    },
    {
      moduleKey: 'showcase',
      subTab: 'reflection',
      order: 5,
      gradeLevel: 'ป.6',
      indicatorCode: 'ว 4.2 ป.6/3–4',
      label: '📝 5. สมุดสะท้อนคิด 3-2-1',
      activityKey: 'mod4_reflection_journal',
      doneKey: 'mission_done_showcase_reflection',
    },
  ],
};

export function makeSubMissionDoneKey(moduleKey: CoreModuleKey, subTab: string): string {
  return `mission_done_${moduleKey}_${subTab}`;
}

export function normalizeCurriculumGrade(
  rawGrade?: string | null,
  fallback: CurriculumGradeLevel = 'ป.4'
): CurriculumGradeLevel {
  const parsed = parseThaiGradeAndRoom(rawGrade);
  if (parsed.gradeBucket === 'p4') return 'ป.4';
  if (parsed.gradeBucket === 'p5') return 'ป.5';
  if (parsed.gradeBucket === 'p6') return 'ป.6';
  return fallback;
}

export function getAllowedGradesForStudentGrade(
  gradeLevel: CurriculumGradeLevel
): CurriculumGradeLevel[] {
  const targetOrder = CURRICULUM_GRADE_ORDER[gradeLevel];
  return ALL_CURRICULUM_GRADES.filter((g) => CURRICULUM_GRADE_ORDER[g] <= targetOrder);
}

export function getGradeRequirementLabel(gradeLevel: CurriculumGradeLevel): string {
  if (gradeLevel === 'ป.4') return 'เฉพาะภารกิจระดับ ป.4';
  if (gradeLevel === 'ป.5') return 'รวมภารกิจ ป.4 + ป.5 (ต่อยอดพื้นฐาน ป.4)';
  return 'รวมภารกิจ ป.4 + ป.5 + ป.6 (ครบทุกช่วงชั้น)';
}

export function isSubMissionAllowedForGrade(
  meta: SubMissionMeta,
  gradeLevel?: CurriculumGradeLevel
): boolean {
  if (!gradeLevel) return true;
  return CURRICULUM_GRADE_ORDER[meta.gradeLevel] <= CURRICULUM_GRADE_ORDER[gradeLevel];
}

export function getModuleSubMissionsForGrade(
  moduleKey: CoreModuleKey,
  gradeLevel?: CurriculumGradeLevel
): SubMissionMeta[] {
  const base = MODULE_SUBMISSIONS[moduleKey];
  if (!gradeLevel) return base;
  return base
    .filter((m) => isSubMissionAllowedForGrade(m, gradeLevel))
    .sort(
      (a, b) =>
        CURRICULUM_GRADE_ORDER[a.gradeLevel] - CURRICULUM_GRADE_ORDER[b.gradeLevel] ||
        a.order - b.order
    );
}

export function findSubMissionMeta(
  moduleKey: CoreModuleKey,
  subTab: string,
  gradeLevel?: CurriculumGradeLevel
): SubMissionMeta | undefined {
  return getModuleSubMissionsForGrade(moduleKey, gradeLevel).find((m) => m.subTab === subTab);
}

export function findSubMissionByActivityId(
  moduleKey: CoreModuleKey,
  activityId?: string
): SubMissionMeta | undefined {
  if (!activityId) return undefined;
  const clean = normalizeActivityId(activityId);
  return MODULE_SUBMISSIONS[moduleKey].find((meta) => {
    if (meta.requiredActivityIds?.some((req) => normalizeActivityId(req) === clean)) {
      return true;
    }
    const target = normalizeActivityId(meta.activityKey);
    if (meta.matchPrefix) {
      return clean.startsWith(target);
    }
    return clean === target;
  });
}

export function hasCompletedSubPart(
  claimedActivities: readonly string[],
  activityId: string
): boolean {
  if (!Array.isArray(claimedActivities) || claimedActivities.length === 0) {
    return false;
  }
  const cleanTarget = normalizeActivityId(activityId);
  const subKey = makeSubPartDoneKey(cleanTarget);

  for (const rawKey of claimedActivities) {
    if (typeof rawKey !== 'string') continue;
    if (rawKey.toLowerCase() === subKey) {
      return true;
    }
    const sepIndex = rawKey.indexOf('__');
    if (sepIndex !== -1 && rawKey.startsWith('daily_mod_')) {
      const activityPart = normalizeActivityId(rawKey.slice(sepIndex + 2));
      if (activityPart === cleanTarget) {
        return true;
      }
    }
  }
  return false;
}

export function getSubMissionProgress(
  claimedActivities: readonly string[],
  meta: SubMissionMeta
): SubMissionProgress {
  const reqs = meta.requiredActivityIds;
  if (reqs && reqs.length > 0) {
    const completedIds: string[] = [];
    const missingIds: string[] = [];
    const missingLabels: string[] = [];

    for (const reqId of reqs) {
      if (hasCompletedSubPart(claimedActivities, reqId)) {
        completedIds.push(reqId);
      } else {
        missingIds.push(reqId);
        missingLabels.push(meta.partLabels?.[reqId] || reqId);
      }
    }

    return {
      completed: completedIds.length,
      total: reqs.length,
      isDone: missingIds.length === 0,
      completedIds,
      missingIds,
      missingLabels,
    };
  }

  const singleDone =
    (Array.isArray(claimedActivities) && claimedActivities.includes(meta.doneKey)) ||
    hasCompletedSubPart(claimedActivities, meta.activityKey);

  return {
    completed: singleDone ? 1 : 0,
    total: 1,
    isDone: singleDone,
    completedIds: singleDone ? [meta.activityKey] : [],
    missingIds: singleDone ? [] : [meta.activityKey],
    missingLabels: singleDone ? [] : [meta.label],
  };
}

export function hasCompletedSubMission(
  claimedActivities: readonly string[],
  meta: SubMissionMeta
): boolean {
  return getSubMissionProgress(claimedActivities, meta).isDone;
}

export function getModuleMissionStats(
  claimedActivities: readonly string[],
  moduleKey: CoreModuleKey,
  gradeLevel?: CurriculumGradeLevel
): {
  completedCount: number;
  totalCount: number;
  percent: number;
  completedMap: Record<string, boolean>;
  tierBreakdown: Record<CurriculumGradeLevel, { completed: number; total: number }>;
} {
  const list = getModuleSubMissionsForGrade(moduleKey, gradeLevel);
  const completedMap: Record<string, boolean> = {};
  const tierBreakdown: Record<CurriculumGradeLevel, { completed: number; total: number }> = {
    'ป.4': { completed: 0, total: 0 },
    'ป.5': { completed: 0, total: 0 },
    'ป.6': { completed: 0, total: 0 },
  };
  let completedCount = 0;
  for (const item of list) {
    const done = hasCompletedSubMission(claimedActivities, item);
    completedMap[item.subTab] = done;
    tierBreakdown[item.gradeLevel].total += 1;
    if (done) {
      completedCount += 1;
      tierBreakdown[item.gradeLevel].completed += 1;
    }
  }
  const totalCount = list.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent, completedMap, tierBreakdown };
}

export function isModuleCompletedForGrade(
  claimedActivities: readonly string[],
  moduleKey: CoreModuleKey,
  gradeLevel: CurriculumGradeLevel
): boolean {
  const stats = getModuleMissionStats(claimedActivities, moduleKey, gradeLevel);
  return stats.totalCount > 0 && stats.completedCount >= stats.totalCount;
}

export interface GradeModuleProgressDetail {
  moduleKey: CoreModuleKey;
  completedCount: number;
  totalCount: number;
  percent: number;
  isDone: boolean;
  completedMap: Record<string, boolean>;
  tierBreakdown: Record<CurriculumGradeLevel, { completed: number; total: number }>;
}

export interface GradeCurriculumProgressSummary {
  gradeLevel: CurriculumGradeLevel;
  allowedGrades: CurriculumGradeLevel[];
  requirementLabel: string;
  modules: Record<CoreModuleKey, GradeModuleProgressDetail>;
  moduleProgressFlags: Record<CoreModuleKey, boolean>;
  completedModulesCount: number;
  totalCompletedMissions: number;
  totalRequiredMissions: number;
  overallPercent: number;
  isAllCompleted: boolean;
  tierTotals: Record<CurriculumGradeLevel, { completed: number; total: number; percent: number }>;
}

export function computeGradeCurriculumProgress(
  claimedActivities: readonly string[],
  gradeLevel: CurriculumGradeLevel
): GradeCurriculumProgressSummary {
  const keys: CoreModuleKey[] = ['safety', 'thinking', 'codingLab', 'showcase'];
  const modules = {} as Record<CoreModuleKey, GradeModuleProgressDetail>;
  const moduleProgressFlags = {} as Record<CoreModuleKey, boolean>;
  const tierTotals: Record<CurriculumGradeLevel, { completed: number; total: number; percent: number }> = {
    'ป.4': { completed: 0, total: 0, percent: 0 },
    'ป.5': { completed: 0, total: 0, percent: 0 },
    'ป.6': { completed: 0, total: 0, percent: 0 },
  };

  let totalCompletedMissions = 0;
  let totalRequiredMissions = 0;
  let completedModulesCount = 0;

  for (const mk of keys) {
    const stats = getModuleMissionStats(claimedActivities, mk, gradeLevel);
    const isDone = stats.totalCount > 0 && stats.completedCount >= stats.totalCount;
    modules[mk] = {
      moduleKey: mk,
      completedCount: stats.completedCount,
      totalCount: stats.totalCount,
      percent: stats.percent,
      isDone,
      completedMap: stats.completedMap,
      tierBreakdown: stats.tierBreakdown,
    };
    moduleProgressFlags[mk] = isDone;
    if (isDone) completedModulesCount += 1;
    totalCompletedMissions += stats.completedCount;
    totalRequiredMissions += stats.totalCount;

    for (const g of ALL_CURRICULUM_GRADES) {
      tierTotals[g].completed += stats.tierBreakdown[g].completed;
      tierTotals[g].total += stats.tierBreakdown[g].total;
    }
  }

  for (const g of ALL_CURRICULUM_GRADES) {
    tierTotals[g].percent =
      tierTotals[g].total > 0 ? Math.round((tierTotals[g].completed / tierTotals[g].total) * 100) : 0;
  }

  const overallPercent =
    totalRequiredMissions > 0
      ? Math.round((totalCompletedMissions / totalRequiredMissions) * 100)
      : 0;

  return {
    gradeLevel,
    allowedGrades: getAllowedGradesForStudentGrade(gradeLevel),
    requirementLabel: getGradeRequirementLabel(gradeLevel),
    modules,
    moduleProgressFlags,
    completedModulesCount,
    totalCompletedMissions,
    totalRequiredMissions,
    overallPercent,
    isAllCompleted: totalRequiredMissions > 0 && totalCompletedMissions >= totalRequiredMissions,
    tierTotals,
  };
}

export interface GradeCertificateEligibility {
  gradeLevel: CurriculumGradeLevel;
  trackId: 'core' | 'microbit' | 'master';
  unlocked: boolean;
  isGradeLockedOut: boolean;
  completedMissions: number;
  requiredMissions: number;
  percent: number;
  missingSummaryText: string;
  tierBreakdownText: string;
}

export function computeAllGradesCertificateStatus(
  claimedActivities: readonly string[],
  studentGrade: CurriculumGradeLevel,
  isTeacherAdmin = false
): Record<CurriculumGradeLevel, GradeCertificateEligibility> {
  const trackByGrade: Record<CurriculumGradeLevel, 'core' | 'microbit' | 'master'> = {
    'ป.4': 'core',
    'ป.5': 'microbit',
    'ป.6': 'master',
  };

  const result = {} as Record<CurriculumGradeLevel, GradeCertificateEligibility>;

  for (const targetGrade of ALL_CURRICULUM_GRADES) {
    const summary = computeGradeCurriculumProgress(claimedActivities, targetGrade);
    const isGradeLockedOut =
      !isTeacherAdmin && CURRICULUM_GRADE_ORDER[targetGrade] > CURRICULUM_GRADE_ORDER[studentGrade];
    const unlocked = isTeacherAdmin || (!isGradeLockedOut && summary.isAllCompleted);

    const missingParts: string[] = [];
    for (const reqGrade of summary.allowedGrades) {
      const tier = summary.tierTotals[reqGrade];
      const remaining = Math.max(0, tier.total - tier.completed);
      if (remaining > 0) {
        missingParts.push(`${reqGrade} เหลือ ${remaining} ภารกิจ`);
      }
    }

    const tierBreakdownText = summary.allowedGrades
      .map((g) => `${g}: ${summary.tierTotals[g].completed}/${summary.tierTotals[g].total}`)
      .join(' · ');

    const missingSummaryText = isGradeLockedOut
      ? `สงวนสิทธิ์สำหรับนักเรียนชั้น ${targetGrade} ขึ้นไป (คุณอยู่ชั้น ${studentGrade})`
      : summary.isAllCompleted
      ? `ผ่านภารกิจครบ ${summary.totalCompletedMissions}/${summary.totalRequiredMissions} รายการแล้ว`
      : `ต้องทำภารกิจให้ครบ ${summary.requirementLabel} (${missingParts.join(', ')})`;

    result[targetGrade] = {
      gradeLevel: targetGrade,
      trackId: trackByGrade[targetGrade],
      unlocked,
      isGradeLockedOut,
      completedMissions: summary.totalCompletedMissions,
      requiredMissions: summary.totalRequiredMissions,
      percent: summary.overallPercent,
      missingSummaryText,
      tierBreakdownText,
    };
  }

  return result;
}

export function getNextMissionStep(
  moduleKey: CoreModuleKey,
  currentSubTab: string,
  gradeLevel?: CurriculumGradeLevel
): NextMissionStep {
  const list = getModuleSubMissionsForGrade(moduleKey, gradeLevel);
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
    const firstThinking = getModuleSubMissionsForGrade('thinking', gradeLevel)[0];
    return {
      type: 'module',
      moduleKey: 'thinking',
      subTab: firstThinking?.subTab || 'pillars',
      label: `โมดูล 2: ${firstThinking?.label || '4 เสาหลักการคิด'}`,
      fullLabel: 'ไปต่อโมดูล 2: คิดเป็นลำดับขั้น',
    };
  }
  if (moduleKey === 'thinking') {
    const firstCoding = getModuleSubMissionsForGrade('codingLab', gradeLevel)[0];
    return {
      type: 'module',
      moduleKey: 'codingLab',
      subTab: firstCoding?.subTab || 'scratch',
      label: `โมดูล 3: ${firstCoding?.label || 'Scratch Visual Studio'}`,
      fullLabel: 'ไปต่อโมดูล 3: ปฏิบัติการ Scratch & Micro:bit',
    };
  }
  if (moduleKey === 'codingLab') {
    const firstShowcase = getModuleSubMissionsForGrade('showcase', gradeLevel)[0];
    return {
      type: 'module',
      moduleKey: 'showcase',
      subTab: firstShowcase?.subTab || 'gallery',
      label: `โมดูล 4: ${firstShowcase?.label || 'คลังแสดงผลงาน'}`,
      fullLabel: 'ไปต่อโมดูล 4: แสดงผลงานและสะท้อนคิด',
    };
  }

  return {
    type: 'module',
    moduleKey: 'learningMap',
    label: 'แผนที่ความก้าวหน้า & เกียรติบัตร',
    fullLabel: 'ดูสรุปความสำเร็จ & เกียรติบัตร',
  };
}
