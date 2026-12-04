import type { ClassroomAssignment } from '../types/index.ts';
import { CLASSROOM_ASSIGNMENTS } from '../data/learningData.ts';
import { normalizeVirtualRoomCode } from './virtualClassroomSync.ts';

export interface TeacherQuickAssignPreset {
  id: string;
  label: string;
  title: string;
  moduleKey: ClassroomAssignment['moduleKey'];
  rewardPoints: number;
  teacherNote: string;
}

export const TEACHER_QUICK_ASSIGN_PRESETS: TeacherQuickAssignPreset[] = [
  {
    id: 'preset_onet_set11',
    label: 'O-NET ชุดที่ 11 (ป.4/1, ป.6/1, ป.6/4)',
    title: '[O-NET ชุดที่ 11] ทำแบบฝึกหัดเชิงสถานการณ์ ว 4.2 ป.4/1, ป.6/1, ป.6/4',
    moduleKey: 'thinking',
    rewardPoints: 35,
    teacherNote: 'เข้าสู่คลังข้อสอบ O-NET ชุดที่ 11 ทำครบ 10 ข้อ แล้วกดส่งรายงานผลในห้องเรียนเสมือน',
  },
  {
    id: 'preset_kids_ai',
    label: 'Kids AI Lab (ฝึกสอนโมเดลแยกขยะ)',
    title: '[Kids AI Lab] ฝึกสอนโมเดล Machine Learning จำแนกขยะรีไซเคิล',
    moduleKey: 'thinking',
    rewardPoints: 30,
    teacherNote: 'เพิ่มภาพตัวอย่างให้ครบทุกหมวด กดฝึกสอนโมเดลจนแม่นยำ แล้วกดส่งผลงานเข้า Showcase หรือแนบส่งงานนี้',
  },
  {
    id: 'preset_scratch_loop',
    label: 'Scratch Studio (วาดรูปเรขาคณิต)',
    title: '[Scratch Studio] เขียนโค้ดใช้ลูป Repeat วาดรูปหลายเหลี่ยม',
    moduleKey: 'codingLab',
    rewardPoints: 30,
    teacherNote: 'ออกแบบสคริปต์ใน Scratch Studio ด้วยบล็อก Repeat แล้วกดส่งเข้าคลังผลงานหรือแนบลิงก์ส่งครู',
  },
  {
    id: 'preset_pdpa_lab',
    label: 'PDPA Lab (ความปลอดภัยข้อมูล)',
    title: '[PDPA Lab] ภารกิจแยกแยะข้อมูลส่วนบุคคล & รหัสผ่านปลอดภัย',
    moduleKey: 'safety',
    rewardPoints: 25,
    teacherNote: 'เข้าเรียนโมดูล 1 ความปลอดภัยดิจิทัล & PDPA และทดสอบสร้างรหัสผ่านที่แข็งแกร่ง',
  },
];

export interface AssignmentLaunchAction {
  kind: 'navigate' | 'examArena' | 'kidsAILab' | 'virtualClassroom';
  moduleKey: string;
  subSection?: string;
  actionLabel: string;
}

export function resolveAssignmentLaunchAction(assignment: ClassroomAssignment): AssignmentLaunchAction {
  const title = (assignment.title || '').toLowerCase();
  const note = (assignment.teacherNote || '').toLowerCase();
  const combined = `${title} ${note}`;

  if (combined.includes('o-net') || combined.includes('onet') || combined.includes('ข้อสอบ')) {
    return {
      kind: 'examArena',
      moduleKey: 'examArena',
      actionLabel: 'เปิดคลังข้อสอบ O-NET',
    };
  }
  if (combined.includes('kids ai') || combined.includes('machine learning') || combined.includes('โมเดล ai')) {
    return {
      kind: 'kidsAILab',
      moduleKey: 'kidsAILab',
      actionLabel: 'เปิด Kids AI Lab',
    };
  }
  if (combined.includes('micro:bit') || combined.includes('microbit')) {
    return {
      kind: 'navigate',
      moduleKey: 'codingLab',
      subSection: 'microbit',
      actionLabel: 'เปิด Micro:bit Lab',
    };
  }
  if (combined.includes('scratch')) {
    return {
      kind: 'navigate',
      moduleKey: 'codingLab',
      subSection: 'scratch',
      actionLabel: 'เปิด Scratch Studio',
    };
  }
  if (combined.includes('flowchart') || combined.includes('ผังงาน')) {
    return {
      kind: 'navigate',
      moduleKey: 'thinking',
      subSection: 'flowchart',
      actionLabel: 'เปิด Flowchart Lab',
    };
  }
  if (combined.includes('pdpa') || assignment.moduleKey === 'safety') {
    return {
      kind: 'navigate',
      moduleKey: 'safety',
      subSection: 'pdpaLab',
      actionLabel: 'เข้าเรียนความปลอดภัย & PDPA',
    };
  }
  if (assignment.moduleKey === 'thinking') {
    return {
      kind: 'navigate',
      moduleKey: 'thinking',
      subSection: 'pillars',
      actionLabel: 'เข้าเรียนการคิดเชิงคำนวณ',
    };
  }
  if (assignment.moduleKey === 'codingLab') {
    return {
      kind: 'navigate',
      moduleKey: 'codingLab',
      subSection: 'scratch',
      actionLabel: 'เข้าห้องแล็บโค้ดดิ้ง',
    };
  }
  if (assignment.moduleKey === 'showcase') {
    return {
      kind: 'navigate',
      moduleKey: 'showcase',
      subSection: 'gallery',
      actionLabel: 'เปิดคลังผลงาน Showcase',
    };
  }
  return {
    kind: 'virtualClassroom',
    moduleKey: 'classroom',
    actionLabel: 'เปิดห้องเรียนเสมือน',
  };
}

export function loadLocalClassroomAssignments(roomCode?: string): ClassroomAssignment[] {
  const cleanRoom = normalizeVirtualRoomCode(roomCode || 'COD-2026') || 'COD-2026';
  let list: ClassroomAssignment[] = CLASSROOM_ASSIGNMENTS;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('coderkids_classroom_assignments');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = parsed;
        }
      }
    }
  } catch {}

  return list.filter((item) => {
    const target = normalizeVirtualRoomCode(item.targetRoomCode || '');
    return !target || target === 'ALL' || target === cleanRoom;
  });
}

export function mergeClassroomAssignmentsForDashboard(
  cloudAssignments: ClassroomAssignment[],
  localAssignments: ClassroomAssignment[],
  roomCode?: string
): ClassroomAssignment[] {
  const cleanRoom = normalizeVirtualRoomCode(roomCode || 'COD-2026') || 'COD-2026';
  const byId = new Map<string, ClassroomAssignment>();

  for (const item of localAssignments) {
    const target = normalizeVirtualRoomCode(item.targetRoomCode || '');
    if (!target || target === 'ALL' || target === cleanRoom) {
      byId.set(item.id, item);
    }
  }

  // Cloud items override local metadata, while preserving student's local submitted/graded status if cloud item is pending
  for (const cloudItem of cloudAssignments) {
    const existing = byId.get(cloudItem.id);
    if (existing && existing.status !== 'pending' && cloudItem.status === 'pending') {
      byId.set(cloudItem.id, {
        ...cloudItem,
        status: existing.status,
        score: existing.score,
        teacherFeedback: existing.teacherFeedback,
      });
    } else {
      byId.set(cloudItem.id, cloudItem);
    }
  }

  return Array.from(byId.values());
}
