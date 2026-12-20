import {
  firebaseAuth,
  isCloudFirestoreReadyForUser,
  saveProject2570ResourceLogToFirestore,
  type CloudProject2570ResourceLog,
} from '../services/firestoreService.ts';

import type { CurriculumGradeLevel } from './missionNavigation.ts';

export interface DigitalResourceCatalogItem {
  id: string;
  title: string;
  category: 'library' | 'safety' | 'thinking' | 'coding' | 'showcase' | 'assessment' | 'classroom';
  activityNo: 1 | 2 | 3 | 4;
  targetTab: string;
  targetSubSection?: string;
  minGrade?: CurriculumGradeLevel;
  gradeBadge?: string;
  description: string;
}

export const DIGITAL_LEARNING_RESOURCES_CATALOG: DigitalResourceCatalogItem[] = [
  {
    id: 'digital_library_ebook',
    title: 'คลังสื่อ e-Book วิทยาการคำนวณ ป.4–ป.6',
    category: 'library',
    activityNo: 1,
    targetTab: 'digitalLibrary',
    description: 'หนังสือเรียนดิจิทัลและสื่อสรุปความรู้ตามหลักสูตรแกนกลาง ว 4.2',
  },
  {
    id: 'digital_library_3d',
    title: 'ห้องแล็บฮาร์ดแวร์ 3 มิติ (3D Hardware Lab)',
    category: 'library',
    activityNo: 3,
    targetTab: 'digitalLibrary',
    targetSubSection: '3d',
    description: 'สำรวจโครงสร้างบอร์ด Micro:bit และอุปกรณ์คอมพิวเตอร์แบบโต้ตอบ 3 มิติ',
  },
  {
    id: 'module_1_safety',
    title: 'แหล่งเรียนรู้ห้องเรียน ICT ปลอดภัย & PDPA',
    category: 'safety',
    activityNo: 1,
    targetTab: 'safety',
    description: 'PDPA Lab, Password Lab, มารยาทดิจิทัล และศูนย์ทักษะพลเมืองดิจิทัล',
  },
  {
    id: 'internet_search_lab',
    title: 'ห้องปฏิบัติการสืบค้นและประเมินความน่าเชื่อถือข้อมูล',
    category: 'safety',
    activityNo: 1,
    targetTab: 'safety',
    targetSubSection: 'searchLab',
    minGrade: 'ป.6',
    gradeBadge: 'ป.6',
    description: 'ฝึกคำค้นอัจฉริยะ ตรวจสอบข่าวปลอม และการอ้างอิงแหล่งที่มาอย่างมีจริยธรรม',
  },
  {
    id: 'module_2_thinking',
    title: 'ชุดฝึกการคิดเชิงคำนวณ & ผังงาน (Flowchart Studio)',
    category: 'thinking',
    activityNo: 2,
    targetTab: 'thinking',
    description: '4 เสาหลัก CT, โครงสร้างควบคุม, เกมอัลกอริทึม และห้องเขียนผังงาน',
  },
  {
    id: 'unplugged_worksheets',
    title: 'คลังใบงาน Unplugged & ชุดฝึกแนวคิดเชิงคำนวณ',
    category: 'thinking',
    activityNo: 2,
    targetTab: 'worksheets',
    description: 'ใบกิจกรรมและชุดฝึกแก้ปัญหาอย่างเป็นระบบสำหรับกิจกรรมเวิร์กช็อป',
  },
  {
    id: 'module_3_coding',
    title: 'ห้องแล็บโค้ดดิ้ง Scratch Studio & Micro:bit Simulator',
    category: 'coding',
    activityNo: 3,
    targetTab: 'codingLab',
    description: 'ฝึกเขียนโปรแกรมแบบบล็อก (Block-based Coding) และแก้บั๊กโปรแกรม',
  },
  {
    id: 'junior_playground',
    title: 'สนามฝึกโค้ด Python & JavaScript เบื้องต้น',
    category: 'coding',
    activityNo: 3,
    targetTab: 'juniorPlayground',
    description: 'ต่อยอดการเขียนโปรแกรมจากบล็อกสู่ข้อความสำหรับนักโค้ดรุ่นจิ๋ว',
  },
  {
    id: 'module_4_showcase',
    title: 'ลานแสดงผลงาน Showcase Gallery & สะท้อนคิด',
    category: 'showcase',
    activityNo: 4,
    targetTab: 'showcase',
    description: 'นำเสนอโครงงานดิจิทัล แลกเปลี่ยนคำแนะนำ 2 Stars 1 Wish และบันทึก 3-2-1',
  },
  {
    id: 'data_processing_lab',
    title: 'ห้องแล็บวิเคราะห์ รวบรวม และนำเสนอข้อมูลดิจิทัล',
    category: 'showcase',
    activityNo: 4,
    targetTab: 'showcase',
    targetSubSection: 'dataLab',
    minGrade: 'ป.5',
    gradeBadge: 'ป.5+',
    description: 'ฝึกวิเคราะห์ข้อมูลตาราง สร้างแผนภูมิ และสรุปผลเพื่อการนำเสนอ',
  },
  {
    id: 'stem_projects',
    title: 'คลังโครงงาน STEM / STEAM & แผ่นงาน Canvas',
    category: 'showcase',
    activityNo: 4,
    targetTab: 'stemProjects',
    description: 'แนวคิดโครงงานบูรณาการและแบบวางแผนสร้างสรรค์นวัตกรรมดิจิทัล',
  },
  {
    id: 'virtual_classroom',
    title: 'ห้องเรียนเสมือนจริงออนไลน์ (Virtual Classroom)',
    category: 'classroom',
    activityNo: 1,
    targetTab: 'classroom',
    description: 'คลังสื่อบทเรียนประจำห้องเรียน การส่งงาน และกระดานแลกเปลี่ยนเรียนรู้',
  },
  {
    id: 'exam_arena',
    title: 'คลังข้อสอบ O-NET ว 4.2 & แนวข้อสอบ Bebras',
    category: 'assessment',
    activityNo: 2,
    targetTab: 'examArena',
    description: 'ฝึกทดสอบวัดผลสัมฤทธิ์และทักษะการคิดเชิงคำนวณด้วยตนเอง',
  },
];

export const DIGITAL_RESOURCE_LOG_EVENT = 'coderkids-digital-resource-log-updated';
const LOCAL_LOG_STORAGE_KEY = 'coderkids_project_2570_resource_logs_v1';
const CLOUD_SYNC_THROTTLE_MS = 15000;

let lastCloudSyncAtMs = 0;

export function getDigitalResourcesForGrade(
  gradeLevel?: CurriculumGradeLevel,
  includeHigherGrades = false
): DigitalResourceCatalogItem[] {
  if (!gradeLevel || includeHigherGrades) {
    return DIGITAL_LEARNING_RESOURCES_CATALOG;
  }
  const order: Record<CurriculumGradeLevel, number> = { 'ป.4': 4, 'ป.5': 5, 'ป.6': 6 };
  return DIGITAL_LEARNING_RESOURCES_CATALOG.filter(
    (item) => !item.minGrade || order[item.minGrade] <= order[gradeLevel]
  );
}

export function getDigitalResourceTitle(resourceId: string): string {
  const found = DIGITAL_LEARNING_RESOURCES_CATALOG.find((item) => item.id === resourceId);
  return found ? found.title : resourceId;
}

export function formatThaiShortDate(date: Date = new Date()): string {
  try {
    return date.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  } catch {
    return '2570';
  }
}

export function loadLocalDigitalResourceLogs(): CloudProject2570ResourceLog[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalDigitalResourceLogs(logs: CloudProject2570ResourceLog[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_LOG_STORAGE_KEY, JSON.stringify(logs));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DIGITAL_RESOURCE_LOG_EVENT, { detail: logs }));
    }
  } catch {
    // Ignore storage errors
  }
}

function normalizeTrackerStudentName(name?: string): string {
  return (name || '')
    .trim()
    .toLowerCase()
    .replace(/^(ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLocalSyntheticOwnerId(ownerId?: string): boolean {
  return !ownerId || ownerId.startsWith('local_');
}

export function mergeDigitalResourceLogs(
  localLogs: CloudProject2570ResourceLog[],
  cloudLogs: CloudProject2570ResourceLog[]
): CloudProject2570ResourceLog[] {
  const map = new Map<string, CloudProject2570ResourceLog>();
  const keyOf = (item: CloudProject2570ResourceLog) =>
    normalizeTrackerStudentName(item.studentName) || (item.ownerId || '').trim().toLowerCase();

  for (const item of [...localLogs, ...cloudLogs]) {
    if (!item || (!item.ownerId && !item.studentName)) continue;
    const key = keyOf(item);
    if (!key) continue;
    const prev = map.get(key);
    if (!prev) {
      const uniqueRes = Array.from(new Set(item.visitedResources || [])).slice(0, 20);
      map.set(key, {
        ...item,
        visitedResources: uniqueRes,
        uniqueResourcesCount: Math.max(uniqueRes.length, item.uniqueResourcesCount || 0),
        totalVisits: Math.max(1, item.totalVisits || 1, uniqueRes.length),
      });
    } else {
      const mergedResources = Array.from(
        new Set([...(prev.visitedResources || []), ...(item.visitedResources || [])])
      ).slice(0, 20);
      const preferredOwnerId = !isLocalSyntheticOwnerId(item.ownerId)
        ? item.ownerId
        : !isLocalSyntheticOwnerId(prev.ownerId)
        ? prev.ownerId
        : item.ownerId || prev.ownerId;
      map.set(key, {
        ...prev,
        ...item,
        ownerId: preferredOwnerId,
        studentName: item.studentName?.trim() || prev.studentName,
        gradeRoom: item.gradeRoom?.trim() || prev.gradeRoom,
        totalVisits: Math.max(prev.totalVisits || 1, item.totalVisits || 1, mergedResources.length),
        visitedResources: mergedResources,
        uniqueResourcesCount: mergedResources.length,
        selfSkillAccess: item.selfSkillAccess ?? prev.selfSkillAccess,
        selfSkillSearch: item.selfSkillSearch ?? prev.selfSkillSearch,
        selfSkillApply: item.selfSkillApply ?? prev.selfSkillApply,
        selfSkillSelfLearn: item.selfSkillSelfLearn ?? prev.selfSkillSelfLearn,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => (b.totalVisits || 0) - (a.totalVisits || 0));
}

/**
 * Records a learner's real visit to one of the school's digital learning resources
 * (Deliverable #9 & KPI #4 of Coder Kids Project 2570).
 * Persists immediately to localStorage and syncs to Firestore with a 15-second throttle
 * (or immediately when `forceCloudSync` is true).
 */
export function recordDigitalResourceAccess(params: {
  resourceId: string;
  resourceTitle?: string;
  studentName: string;
  gradeRoom?: string;
  ownerId?: string;
  forceCloudSync?: boolean;
}): CloudProject2570ResourceLog | null {
  const cleanName = (params.studentName || '').trim();
  if (!cleanName || cleanName === 'นักเรียนผู้มาเยือน (โหมดทดลองเรียน)') {
    return null;
  }

  const uid = firebaseAuth.currentUser?.uid || params.ownerId || `local_${cleanName}`;
  const cleanResourceId = (params.resourceId || 'digital_library_ebook').trim().slice(0, 60);
  const title = (params.resourceTitle || getDigitalResourceTitle(cleanResourceId)).trim().slice(0, 140);
  const gradeRoom = (params.gradeRoom || 'ป.4/1').trim().slice(0, 40);
  const dateText = formatThaiShortDate();

  const existingLogs = loadLocalDigitalResourceLogs();
  const cleanNorm = normalizeTrackerStudentName(cleanName);
  const idx = existingLogs.findIndex(
    (l) =>
      l.ownerId === uid ||
      (cleanNorm && normalizeTrackerStudentName(l.studentName) === cleanNorm)
  );

  let updatedEntry: CloudProject2570ResourceLog;
  if (idx >= 0) {
    const prev = existingLogs[idx];
    const visitedResources = Array.from(
      new Set([...(prev.visitedResources || []), cleanResourceId])
    ).slice(0, 20);
    updatedEntry = {
      ...prev,
      ownerId: !isLocalSyntheticOwnerId(uid) ? uid : prev.ownerId || uid,
      studentName: cleanName,
      gradeRoom,
      totalVisits: Math.min(100000, Math.max((prev.totalVisits || 0) + 1, visitedResources.length)),
      visitedResources,
      uniqueResourcesCount: visitedResources.length,
      lastResourceTitle: title,
      lastAccessDateText: dateText,
    };
    existingLogs[idx] = updatedEntry;
  } else {
    updatedEntry = {
      ownerId: uid,
      studentName: cleanName,
      gradeRoom,
      totalVisits: 1,
      uniqueResourcesCount: 1,
      visitedResources: [cleanResourceId],
      lastResourceTitle: title,
      lastAccessDateText: dateText,
    };
    existingLogs.unshift(updatedEntry);
  }

  saveLocalDigitalResourceLogs(existingLogs);

  const now = Date.now();
  if (
    isCloudFirestoreReadyForUser() &&
    (params.forceCloudSync || now - lastCloudSyncAtMs >= CLOUD_SYNC_THROTTLE_MS)
  ) {
    lastCloudSyncAtMs = now;
    void saveProject2570ResourceLogToFirestore({
      studentName: updatedEntry.studentName,
      gradeRoom: updatedEntry.gradeRoom,
      totalVisits: updatedEntry.totalVisits,
      uniqueResourcesCount: updatedEntry.uniqueResourcesCount,
      visitedResources: updatedEntry.visitedResources,
      lastResourceTitle: updatedEntry.lastResourceTitle,
      lastAccessDateText: updatedEntry.lastAccessDateText,
      selfSkillAccess: updatedEntry.selfSkillAccess,
      selfSkillSearch: updatedEntry.selfSkillSearch,
      selfSkillApply: updatedEntry.selfSkillApply,
      selfSkillSelfLearn: updatedEntry.selfSkillSelfLearn,
    });
  }

  return updatedEntry;
}

export function mapAppTabToDigitalResourceId(
  tab: string,
  subSection?: string
): { resourceId: string; resourceTitle: string } | null {
  if (tab === 'digitalLibrary') {
    if (subSection === '3d') {
      return {
        resourceId: 'digital_library_3d',
        resourceTitle: getDigitalResourceTitle('digital_library_3d'),
      };
    }
    return {
      resourceId: 'digital_library_ebook',
      resourceTitle: getDigitalResourceTitle('digital_library_ebook'),
    };
  }
  if (tab === 'safety') {
    if (subSection === 'searchLab') {
      return {
        resourceId: 'internet_search_lab',
        resourceTitle: getDigitalResourceTitle('internet_search_lab'),
      };
    }
    return {
      resourceId: 'module_1_safety',
      resourceTitle: getDigitalResourceTitle('module_1_safety'),
    };
  }
  if (tab === 'thinking') {
    return {
      resourceId: 'module_2_thinking',
      resourceTitle: getDigitalResourceTitle('module_2_thinking'),
    };
  }
  if (tab === 'codingLab') {
    return {
      resourceId: 'module_3_coding',
      resourceTitle: getDigitalResourceTitle('module_3_coding'),
    };
  }
  if (tab === 'juniorPlayground') {
    return {
      resourceId: 'junior_playground',
      resourceTitle: getDigitalResourceTitle('junior_playground'),
    };
  }
  if (tab === 'showcase') {
    if (subSection === 'dataLab') {
      return {
        resourceId: 'data_processing_lab',
        resourceTitle: getDigitalResourceTitle('data_processing_lab'),
      };
    }
    return {
      resourceId: 'module_4_showcase',
      resourceTitle: getDigitalResourceTitle('module_4_showcase'),
    };
  }
  if (tab === 'stemProjects') {
    return {
      resourceId: 'stem_projects',
      resourceTitle: getDigitalResourceTitle('stem_projects'),
    };
  }
  if (tab === 'classroom') {
    return {
      resourceId: 'virtual_classroom',
      resourceTitle: getDigitalResourceTitle('virtual_classroom'),
    };
  }
  if (tab === 'worksheets') {
    return {
      resourceId: 'unplugged_worksheets',
      resourceTitle: getDigitalResourceTitle('unplugged_worksheets'),
    };
  }
  if (tab === 'examArena') {
    return {
      resourceId: 'exam_arena',
      resourceTitle: getDigitalResourceTitle('exam_arena'),
    };
  }
  return null;
}
