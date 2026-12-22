import {
  CoreModuleKey,
  CurriculumGradeLevel,
  SubMissionMeta,
  getModuleSubMissionsForGrade,
  hasCompletedSubMission,
  normalizeCurriculumGrade,
} from './missionNavigation.ts';

export type LockableAreaKey =
  | 'safety'
  | 'thinking'
  | 'codingLab'
  | 'showcase'
  | 'examArena'
  | 'onetBattle'
  | 'classroomBattle'
  | 'teamBattle'
  | 'fullMockOnet';

export interface LockableAreaMeta {
  key: LockableAreaKey;
  label: string;
  category: 'core' | 'assessment';
  description: string;
}

export const LOCKABLE_CLASSROOM_AREAS: readonly LockableAreaMeta[] = [
  {
    key: 'safety',
    label: 'โมดูล 1: ความปลอดภัย & มารยาทดิจิทัล',
    category: 'core',
    description: 'PDPA, รหัสผ่าน, มารยาทดิจิทัล, สืบค้นข้อมูล และพลเมืองดิจิทัล',
  },
  {
    key: 'thinking',
    label: 'โมดูล 2: การคิดเชิงคำนวณ & อัลกอริทึม',
    category: 'core',
    description: '4 เสาหลัก, ผังงาน Flowchart, โครงสร้างควบคุม และเกมปริศนา',
  },
  {
    key: 'codingLab',
    label: 'โมดูล 3: ปฏิบัติการ Scratch & Micro:bit',
    category: 'core',
    description: 'Scratch Studio, Micro:bit V2, แก้บั๊ก และคลังตัวอย่างโค้ด',
  },
  {
    key: 'showcase',
    label: 'โมดูล 4: นำเสนอผลงาน & สะท้อนคิด',
    category: 'core',
    description: 'คลังผลงานสร้างสรรค์, บันทึกประจำวัน, 2 Stars & Wish และสะท้อนคิด 3-2-1',
  },
  {
    key: 'examArena',
    label: 'สนามสอบ O-NET & แนวข้อสอบ ป.4–ป.6',
    category: 'assessment',
    description: 'คลังข้อสอบ ว 4.2 และแบบทดสอบแยกตัวชี้วัด',
  },
  {
    key: 'fullMockOnet',
    label: 'จำลองสอบ O-NET เสมือนจริง (จับเวลา)',
    category: 'assessment',
    description: 'ข้อสอบจับเวลาแบบเต็มชุดพร้อมรายงานวิเคราะห์จุดอ่อน',
  },
  {
    key: 'onetBattle',
    label: 'ศึกประลอง O-NET Battle',
    category: 'assessment',
    description: 'แข่งตอบคำถาม O-NET สดพร้อมกระดานคะแนน',
  },
  {
    key: 'classroomBattle',
    label: 'Classroom Coding Battle',
    category: 'assessment',
    description: 'ห้องประลองโค้ดดิ้ง Scratch / Micro:bit แบบสด',
  },
  {
    key: 'teamBattle',
    label: 'Team Battle Arena (4 ทีม)',
    category: 'assessment',
    description: 'แข่งกดปุ่ม Buzzer 4 ทีมในห้องเรียน',
  },
] as const;

export interface ToggleableLabMeta {
  key: string;
  label: string;
  group: 'coding' | 'games' | 'ai_stem' | 'tools';
}

export const TOGGLEABLE_CLASSROOM_LABS: readonly ToggleableLabMeta[] = [
  { key: 'juniorPlayground', label: 'Junior Code Playground (Python & JS)', group: 'coding' },
  { key: 'codeTracer', label: 'Visual Code Tracer (แกะรอยโค้ด)', group: 'coding' },
  { key: 'codeTyper', label: 'Code Typer (ฝึกพิมพ์คำสั่งโค้ด)', group: 'coding' },
  { key: 'pairArena', label: 'Pair Programming Arena', group: 'coding' },
  { key: 'bugHunter', label: 'Daily Bug Hunter (ล่าบั๊กประจำวัน)', group: 'games' },
  { key: 'mazeRunner', label: 'Block Maze Runner (เขาวงกตบล็อก)', group: 'games' },
  { key: 'binaryLab', label: 'Binary Pixel Art & รหัส ASCII', group: 'games' },
  { key: 'microbitMusic', label: 'Micro:bit Music Lab', group: 'games' },
  { key: 'luckyWheel', label: 'วงล้อสุ่มคำถามห้องเรียน', group: 'games' },
  { key: 'heroCards', label: 'สะสมการ์ดฮีโร่นักโค้ด', group: 'games' },
  { key: 'kidsAIStudio', label: 'Kids AI Studio & Safe Prompting', group: 'ai_stem' },
  { key: 'stemProjects', label: 'STEM Project Hub & แพ็กโครงงาน', group: 'ai_stem' },
  { key: 'microbitDataLogger', label: 'Micro:bit IoT Data Logger', group: 'ai_stem' },
  { key: 'digitalLibrary', label: 'คลัง e-Book & ฮาร์ดแวร์ 3 มิติ', group: 'tools' },
  { key: 'unpluggedWorksheets', label: 'ใบงาน Unplugged พิมพ์ A4', group: 'tools' },
  { key: 'buddySystem', label: 'ระบบคู่หูเรียนรู้ (Buddy System)', group: 'tools' },
  { key: 'avatarShop', label: 'ร้านค้าอวาตาร์ & แลกรางวัล', group: 'tools' },
] as const;

export interface ClassroomPolicyConfig {
  academicYear: string;
  guidedStudentModeDefault: boolean;
  lockedModules: LockableAreaKey[];
  hiddenLabs: string[];
  teacherNotice: string;
  pacingLabel: string;
  updatedAtIso?: string;
}

export const DEFAULT_CLASSROOM_POLICY: ClassroomPolicyConfig = {
  academicYear: '2569',
  guidedStudentModeDefault: true,
  lockedModules: [],
  hiddenLabs: [],
  teacherNotice: '',
  pacingLabel: '',
};

const POLICY_STORAGE_KEY = 'coderkids_classroom_policy_v1';
const STUDENT_GUIDED_PREF_KEY = 'coderkids_student_guided_pref_v1';
export const CLASSROOM_POLICY_EVENT = 'coderkids-classroom-policy-updated';

const VALID_LOCK_KEYS = new Set<string>(LOCKABLE_CLASSROOM_AREAS.map((a) => a.key));
const VALID_LAB_KEYS = new Set<string>(TOGGLEABLE_CLASSROOM_LABS.map((l) => l.key));

export function normalizeClassroomPolicy(
  raw?: Partial<ClassroomPolicyConfig> | null
): ClassroomPolicyConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CLASSROOM_POLICY };
  }
  const academicYear = String(raw.academicYear || DEFAULT_CLASSROOM_POLICY.academicYear)
    .trim()
    .slice(0, 10) || DEFAULT_CLASSROOM_POLICY.academicYear;

  const lockedModules = Array.from(
    new Set(
      (Array.isArray(raw.lockedModules) ? raw.lockedModules : [])
        .map((k) => String(k || '').trim())
        .filter((k): k is LockableAreaKey => VALID_LOCK_KEYS.has(k))
    )
  );

  const hiddenLabs = Array.from(
    new Set(
      (Array.isArray(raw.hiddenLabs) ? raw.hiddenLabs : [])
        .map((k) => String(k || '').trim())
        .filter((k) => VALID_LAB_KEYS.has(k))
    )
  );

  return {
    academicYear,
    guidedStudentModeDefault:
      typeof raw.guidedStudentModeDefault === 'boolean'
        ? raw.guidedStudentModeDefault
        : DEFAULT_CLASSROOM_POLICY.guidedStudentModeDefault,
    lockedModules,
    hiddenLabs,
    teacherNotice: String(raw.teacherNotice || '').trim().slice(0, 300),
    pacingLabel: String(raw.pacingLabel || '').trim().slice(0, 120),
    updatedAtIso: raw.updatedAtIso ? String(raw.updatedAtIso) : undefined,
  };
}

export function loadClassroomPolicy(): ClassroomPolicyConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_CLASSROOM_POLICY };
    const raw = localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CLASSROOM_POLICY };
    return normalizeClassroomPolicy(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CLASSROOM_POLICY };
  }
}

export function saveClassroomPolicyLocal(policy: ClassroomPolicyConfig): ClassroomPolicyConfig {
  const normalized = normalizeClassroomPolicy({
    ...policy,
    updatedAtIso: policy.updatedAtIso || new Date().toISOString(),
  });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(normalized));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CLASSROOM_POLICY_EVENT, { detail: normalized }));
    }
  } catch {
    // Ignore storage quota issues
  }
  return normalized;
}

export function loadStudentGuidedPreference(fallback: boolean): boolean {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(STUDENT_GUIDED_PREF_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveStudentGuidedPreference(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STUDENT_GUIDED_PREF_KEY, String(enabled));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function isAreaLockedForLearner(
  policy: ClassroomPolicyConfig,
  areaKey: string,
  isTeacherMode: boolean
): boolean {
  if (isTeacherMode) return false;
  return policy.lockedModules.includes(areaKey as LockableAreaKey);
}

export function isLabVisibleForLearner(
  policy: ClassroomPolicyConfig,
  labKey: string,
  isTeacherMode: boolean
): boolean {
  if (isTeacherMode) return true;
  return !policy.hiddenLabs.includes(labKey);
}

export function getAreaLabelThai(areaKey: string): string {
  const found = LOCKABLE_CLASSROOM_AREAS.find((a) => a.key === areaKey);
  return found ? found.label : areaKey;
}

export interface GuidedMissionRecommendation {
  moduleKey: CoreModuleKey;
  moduleTitle: string;
  subTab: string;
  missionLabel: string;
  indicatorCode: string;
  gradeLevel: CurriculumGradeLevel;
  completedInGrade: number;
  totalInGrade: number;
  isAllComplete: boolean;
  isLockedByTeacher: boolean;
}

const CORE_MODULE_ORDER: ReadonlyArray<{ key: CoreModuleKey; title: string }> = [
  { key: 'safety', title: 'โมดูล 1: ความปลอดภัย & มารยาทดิจิทัล' },
  { key: 'thinking', title: 'โมดูล 2: การคิดเชิงคำนวณ & อัลกอริทึม' },
  { key: 'codingLab', title: 'โมดูล 3: ปฏิบัติการ Scratch & Micro:bit' },
  { key: 'showcase', title: 'โมดูล 4: นำเสนอผลงาน & สะท้อนคิด' },
];

export function getRecommendedNextMission(
  claimedActivities: readonly string[],
  rawGrade: string | undefined,
  policy: ClassroomPolicyConfig,
  isTeacherMode: boolean = false
): GuidedMissionRecommendation {
  const grade = normalizeCurriculumGrade(rawGrade, 'ป.4');
  let totalInGrade = 0;
  let completedInGrade = 0;
  let firstUnlockedPending: { modTitle: string; mission: SubMissionMeta } | null = null;
  let firstAnyPending: { modTitle: string; mission: SubMissionMeta } | null = null;

  for (const mod of CORE_MODULE_ORDER) {
    const missions = getModuleSubMissionsForGrade(mod.key, grade);
    const modLocked = isAreaLockedForLearner(policy, mod.key, isTeacherMode);
    for (const mission of missions) {
      totalInGrade += 1;
      const done = hasCompletedSubMission(claimedActivities, mission);
      if (done) {
        completedInGrade += 1;
      } else {
        if (!firstAnyPending) {
          firstAnyPending = { modTitle: mod.title, mission };
        }
        if (!modLocked && !firstUnlockedPending) {
          firstUnlockedPending = { modTitle: mod.title, mission };
        }
      }
    }
  }

  const chosen = firstUnlockedPending || firstAnyPending;
  if (!chosen) {
    const fallbackMissions = getModuleSubMissionsForGrade('showcase', grade);
    const lastMission = fallbackMissions[fallbackMissions.length - 1];
    return {
      moduleKey: 'showcase',
      moduleTitle: 'โมดูล 4: นำเสนอผลงาน & สะท้อนคิด',
      subTab: lastMission?.subTab || 'gallery',
      missionLabel: 'ยินดีด้วย! ทำภารกิจครบทุกข้อในระดับชั้นนี้แล้ว — เข้าดูผลงานหรือรับเกียรติบัตรได้เลย',
      indicatorCode: lastMission?.indicatorCode || 'ว 4.2',
      gradeLevel: grade,
      completedInGrade,
      totalInGrade,
      isAllComplete: true,
      isLockedByTeacher: false,
    };
  }

  return {
    moduleKey: chosen.mission.moduleKey,
    moduleTitle: chosen.modTitle,
    subTab: chosen.mission.subTab,
    missionLabel: chosen.mission.label,
    indicatorCode: chosen.mission.indicatorCode,
    gradeLevel: chosen.mission.gradeLevel,
    completedInGrade,
    totalInGrade,
    isAllComplete: false,
    isLockedByTeacher: isAreaLockedForLearner(policy, chosen.mission.moduleKey, isTeacherMode),
  };
}
