import type { ShowcaseProject } from '../types/index.ts';
import type { PorPor5StudentRecord } from './porPor5SyncStore.ts';
import type { LocalExamAttemptRecord } from './examHistoryStore.ts';

export type ProjectActivityNo = 1 | 2 | 3 | 4;

export interface ProjectActivityMeta {
  activityNo: ProjectActivityNo;
  code: string;
  title: string;
  shortTitle: string;
  period: string;
  budgetBaht: number;
  targetHours: number;
  deliverableNumbers: string;
  deliverablesText: string[];
  objectiveSummary: string;
  linkedAppModules: string[];
}

export interface ProjectSignatory {
  roleLabel: string;
  name: string;
  position: string;
  group: 'proposer' | 'reviewer' | 'approver';
}

export const CODER_KIDS_PROJECT_2570_META = {
  title: 'โครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
  fiscalYear: '2570',
  duration: '1 ตุลาคม 2569 – 30 กันยายน 2570',
  school: 'โรงเรียนอนุบาลนราธิวาส',
  division: 'ฝ่ายบริหารงานวิชาการ',
  projectType: 'ต่อเนื่อง',
  targetGroup: 'นักเรียนชั้นประถมศึกษาปีที่ 4 – 6',
  totalBudgetBaht: 10000,
  targetPassPercent: 85,
  targetHours: 40,
  policies: [
    'มาตรฐานที่ 1 ตัวชี้วัดที่ 1.1 (4) มีความสามารถในการใช้เทคโนโลยีสารสนเทศและการสื่อสาร',
    'กลยุทธ์ สพป. ข้อที่ 2 ข้อ 2.3 (4) ร้อยละของผู้เรียนได้รับการพัฒนาให้มีสมรรถนะและทักษะที่จำเป็นแห่งอนาคต',
    'กลยุทธ์สถานศึกษา ข้อที่ 1 ตัวชี้วัด 1.11 – 1.14',
  ],
  objectives: [
    '2.1 เพื่อพัฒนานักเรียนให้มีความสามารถในการคิดเชิงคำนวณและใช้โปรแกรมคอมพิวเตอร์อย่างง่ายเพื่อแก้ปัญหาในชีวิตประจำวันและในการเรียนรู้',
    '2.2 เพื่อส่งเสริมให้นักเรียนใช้เทคโนโลยีสารสนเทศในการสืบค้น รวบรวม และนำเสนอข้อมูลได้อย่างมีประสิทธิภาพและสร้างสรรค์',
    '2.3 เพื่อปลูกฝังการใช้งานเทคโนโลยีอย่างมีจริยธรรม ปลอดภัย และรู้เท่าทันสื่อ รวมถึงการเคารพสิทธิในทรัพย์สินทางปัญญา',
  ],
  activities: [
    {
      activityNo: 1,
      code: 'ACT-1',
      title: 'กิจกรรมที่ 1 กิจกรรม "ห้องเรียน ICT ปลอดภัย"',
      shortTitle: 'ห้องเรียน ICT ปลอดภัย',
      period: 'พ.ย. – ธ.ค. 2569',
      budgetBaht: 3000,
      targetHours: 8,
      deliverableNumbers: 'ผลผลิตข้อ 4 – 5',
      deliverablesText: [
        '4. สื่อการเรียนรู้และใบกิจกรรมเรื่องความปลอดภัยทางไซเบอร์',
        '5. รายงานผลกิจกรรมที่ 1 กิจกรรม "ห้องเรียน ICT ปลอดภัย"',
      ],
      objectiveSummary: 'ปลูกฝังจริยธรรมดิจิทัล ความปลอดภัยทางไซเบอร์ PDPA และทักษะพลเมืองดิจิทัล ป.4–ป.6',
      linkedAppModules: ['โมดูล 1 ความปลอดภัยดิจิทัล & PDPA', 'ศูนย์ทักษะพลเมืองดิจิทัล 8 ภารกิจ', 'ข้อสอบ O-NET ชุด 21–25'],
    },
    {
      activityNo: 2,
      code: 'ACT-2',
      title: 'กิจกรรมที่ 2 เวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
      shortTitle: 'คิดอย่างนักโค้ดดิ้ง',
      period: 'ม.ค. – ก.พ. 2570',
      budgetBaht: 3000,
      targetHours: 10,
      deliverableNumbers: 'ผลผลิตข้อ 6 – 7',
      deliverablesText: [
        '6. ชุดฝึกทักษะการคิดเชิงคำนวณและใบงาน',
        '7. รายงานผลกิจกรรมที่ 2 กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
      ],
      objectiveSummary: 'ฝึก 4 เสาหลักการคิดเชิงคำนวณ การแก้ปัญหาอย่างเป็นระบบ และการเขียนผังงานเบื้องต้น',
      linkedAppModules: ['โมดูล 2 การคิดเชิงคำนวณ 4 เสาหลัก', 'ห้องปฏิบัติการผังงาน Flowchart', 'ใบงาน Unplugged & Bebras'],
    },
    {
      activityNo: 3,
      code: 'ACT-3',
      title: 'กิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
      shortTitle: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว',
      period: 'พ.ค. – ก.ค. 2570',
      budgetBaht: 2000,
      targetHours: 16,
      deliverableNumbers: 'ผลผลิตข้อ 8 – 10',
      deliverablesText: [
        '8. ตารางฝึกปฏิบัติการเขียนโปรแกรม',
        '9. ผลงานการเขียนโปรแกรมเบื้องต้นของนักเรียน',
        '10. รายงานผลกิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
      ],
      objectiveSummary: 'จัดตารางฝึกปฏิบัติ Block-based Coding (Scratch / Micro:bit) และสร้างชิ้นงานแก้ปัญหาในชีวิตประจำวัน',
      linkedAppModules: ['โมดูล 3 Scratch Studio & Micro:bit Simulator', 'Debug Lab & Visual Code Tracer', 'ตารางฝึกปฏิบัติ 40 ชม.'],
    },
    {
      activityNo: 4,
      code: 'ACT-4',
      title: 'กิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
      shortTitle: 'สุดยอดนักสร้างสรรค์ดิจิทัล',
      period: 'ส.ค. 2570',
      budgetBaht: 2000,
      targetHours: 8,
      deliverableNumbers: 'ผลผลิตข้อ 11 – 12',
      deliverablesText: [
        '11. ผลงานสร้างสรรค์ดิจิทัลของนักเรียน ป.4 – ป.6',
        '12. รายงานผลกิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
      ],
      objectiveSummary: 'ประกวดและนำเสนอโครงงานดิจิทัล ประเมินผลตามเกณฑ์ Rubric และมอบเกียรติบัตรยกย่องเชิดชูเกียรติ',
      linkedAppModules: ['โมดูล 4 Showcase & 2 Stars 1 Wish', 'เวทีประกวดสุดยอดนักสร้างสรรค์ดิจิทัล', 'เกียรติบัตรโครงการ 2570'],
    },
  ] as ProjectActivityMeta[],
  signatories: [
    {
      roleLabel: 'ผู้เสนอโครงการ',
      name: 'นายนุสรณ์ อ่อนทอง',
      position: 'ตำแหน่ง ครูโรงเรียนอนุบาลนราธิวาส',
      group: 'proposer',
    },
    {
      roleLabel: 'ผู้เสนอโครงการ',
      name: 'นางสาวอานาตี ซีเซ็ง',
      position: 'ตำแหน่ง ครูโรงเรียนอนุบาลนราธิวาส',
      group: 'proposer',
    },
    {
      roleLabel: 'ผู้เสนอโครงการ',
      name: 'นายฟูอารดี ดอเลาะ',
      position: 'ตำแหน่ง ครูโรงเรียนอนุบาลนราธิวาส',
      group: 'proposer',
    },
    {
      roleLabel: 'ผู้เห็นชอบโครงการ',
      name: 'นางสาวผกามาส ขวัญนาคม',
      position: 'หัวหน้าฝ่ายบริหารวิชาการ',
      group: 'reviewer',
    },
    {
      roleLabel: 'ผู้เห็นชอบโครงการ',
      name: 'นางเพชรไพลิน ศรียา',
      position: 'รองผู้อำนวยการโรงเรียนอนุบาลนราธิวาส',
      group: 'reviewer',
    },
    {
      roleLabel: 'ผู้อนุมัติโครงการ',
      name: 'นางสาววันเพ็ญ นุ้ยสกุล',
      position: 'ผู้อำนวยการโรงเรียนอนุบาลนราธิวาส',
      group: 'approver',
    },
  ] as ProjectSignatory[],
  allDeliverables: [
    '1. โครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
    '2. คำสั่งแต่งตั้งคณะกรรมการดำเนินงาน',
    '3. สื่อการเรียนรู้และอุปกรณ์ฝึกปฏิบัติ',
    '4. สื่อการเรียนรู้และใบกิจกรรมเรื่องความปลอดภัยทางไซเบอร์',
    '5. รายงานผลกิจกรรมที่ 1 กิจกรรม "ห้องเรียน ICT ปลอดภัย"',
    '6. ชุดฝึกทักษะการคิดเชิงคำนวณและใบงาน',
    '7. รายงานผลกิจกรรมที่ 2 กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
    '8. ตารางฝึกปฏิบัติการเขียนโปรแกรม',
    '9. ผลงานการเขียนโปรแกรมเบื้องต้นของนักเรียน',
    '10. รายงานผลกิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
    '11. ผลงานสร้างสรรค์ดิจิทัลของนักเรียน ป.4 – ป.6',
    '12. รายงานผลกิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
    '13. รายงานผลการดำเนินงานโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
  ],
};

// ---------------------------------------------------------------------------
// 1. Practice Schedule & 40-Hour Attendance Tracker
// ---------------------------------------------------------------------------
export interface PracticeSessionRecord {
  id: string;
  activityNo: ProjectActivityNo;
  weekLabel: string;
  dateText: string;
  title: string;
  gradeTarget: 'ป.4' | 'ป.5' | 'ป.6' | 'ป.4–ป.6';
  hours: number;
  participantCount: number;
  targetParticipants: number;
  status: 'completed' | 'in_progress' | 'planned';
  instructor: string;
  deliverableRef: string;
  notes: string;
}

export const INITIAL_PRACTICE_SESSIONS_2570: PracticeSessionRecord[] = [
  {
    id: 'ps_01',
    activityNo: 1,
    weekLabel: 'ครั้งที่ 1',
    dateText: 'พ.ย. 2569',
    title: 'ปฐมนิเทศห้องเรียน ICT ปลอดภัย, รหัสผ่านแข็งแกร่ง และข้อมูลส่วนบุคคล PDPA',
    gradeTarget: 'ป.4–ป.6',
    hours: 4,
    participantCount: 118,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง',
    deliverableRef: 'ผลผลิตข้อ 4',
    notes: 'ปฏิบัติการผ่าน Password Lab และจำลองสถานการณ์ PDPA Lab ครบทุกห้องเรียน',
  },
  {
    id: 'ps_02',
    activityNo: 1,
    weekLabel: 'ครั้งที่ 2',
    dateText: 'ธ.ค. 2569',
    title: 'เวิร์กช็อปพลเมืองดิจิทัล 8 ภารกิจ, รู้เท่าทันข่าวปลอม, ลิขสิทธิ์ และอภิปรายกลุ่ม',
    gradeTarget: 'ป.4–ป.6',
    hours: 4,
    participantCount: 116,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นางสาวอานาตี ซีเซ็ง',
    deliverableRef: 'ผลผลิตข้อ 4–5',
    notes: 'ประเมินพฤติกรรมการใช้งานเทคโนโลยีและการอภิปรายในชั้นเรียน พร้อมทดสอบ O-NET ชุด 21–25',
  },
  {
    id: 'ps_03',
    activityNo: 2,
    weekLabel: 'ครั้งที่ 3',
    dateText: 'ม.ค. 2570',
    title: 'เวิร์กช็อปคิดอย่างนักโค้ดดิ้ง: 4 เสาหลัก CT และกิจกรรม Unplugged Coding',
    gradeTarget: 'ป.4–ป.6',
    hours: 5,
    participantCount: 115,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายฟูอารดี ดอเลาะ',
    deliverableRef: 'ผลผลิตข้อ 6',
    notes: 'ฝึกแยกย่อยปัญหา หารูปแบบ คิดเชิงนามธรรม และแก้โจทย์ Bebras Simulator',
  },
  {
    id: 'ps_04',
    activityNo: 2,
    weekLabel: 'ครั้งที่ 4',
    dateText: 'ก.พ. 2570',
    title: 'ปฏิบัติการออกแบบอัลกอริทึม โครงสร้างควบคุม และเขียนผังงาน Flowchart เบื้องต้น',
    gradeTarget: 'ป.4–ป.6',
    hours: 5,
    participantCount: 117,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง',
    deliverableRef: 'ผลผลิตข้อ 6–7',
    notes: 'นักเรียนสร้างผังงานแบบลำดับ ทางเลือก และทำซ้ำ ผ่าน Flowchart Studio',
  },
  {
    id: 'ps_05',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 5',
    dateText: 'พ.ค. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (1): Block-based Coding ด้วย Scratch Studio (ลำดับ & ลูป)',
    gradeTarget: 'ป.4–ป.6',
    hours: 4,
    participantCount: 116,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง',
    deliverableRef: 'ผลผลิตข้อ 8–9',
    notes: 'ฝึกสร้างตัวละคร เคลื่อนไหว และใช้บล็อก Repeat / Forever',
  },
  {
    id: 'ps_06',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 6',
    dateText: 'มิ.ย. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (2): ตัวแปร เงื่อนไข If-Else และ Debug Lab หาจุดผิดพลาด',
    gradeTarget: 'ป.4–ป.6',
    hours: 6,
    participantCount: 119,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นางสาวอานาตี ซีเซ็ง',
    deliverableRef: 'ผลผลิตข้อ 8–9',
    notes: 'นักเรียนแก้บั๊กโปรแกรมและเขียนเกมเก็บคะแนนเบื้องต้นสำเร็จ',
  },
  {
    id: 'ps_07',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 7',
    dateText: 'ก.ค. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (3): บอร์ดสมองกล Micro:bit เซ็นเซอร์ และชิ้นงานแก้ปัญหาชีวิตจริง',
    gradeTarget: 'ป.4–ป.6',
    hours: 6,
    participantCount: 114,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายฟูอารดี ดอเลาะ',
    deliverableRef: 'ผลผลิตข้อ 9–10',
    notes: 'สร้างต้นแบบเครื่องวัดอุณหภูมิ/เสียงดนตรี Micro:bit และพัฒนาชิ้นงานส่งประกวด',
  },
  {
    id: 'ps_08',
    activityNo: 4,
    weekLabel: 'ครั้งที่ 8',
    dateText: 'ส.ค. 2570',
    title: 'สุดยอดนักสร้างสรรค์ดิจิทัล: จัดนิทรรศการ นำเสนอโครงงาน ประกวดผลงาน และมอบเกียรติบัตร',
    gradeTarget: 'ป.4–ป.6',
    hours: 8,
    participantCount: 118,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 11–12',
    notes: 'ตัดสินคะแนนตามเกณฑ์ Rubric + Popular Vote พร้อมมอบเกียรติบัตรยกย่องเชิดชูเกียรติ',
  },
];

export interface PracticeHoursSummary {
  totalPlannedHours: number;
  totalCompletedHours: number;
  inProgressHours: number;
  targetHours: number;
  meets40HourPlanned: boolean;
  meets40HourCompleted: boolean;
  progressPercent: number;
  avgAttendancePercent: number;
  totalSessions: number;
  completedSessions: number;
  byActivity: Record<
    ProjectActivityNo,
    {
      plannedHours: number;
      completedHours: number;
      sessionsCount: number;
      avgAttendancePercent: number;
    }
  >;
}

export function computePracticeHoursSummary(
  sessions: PracticeSessionRecord[]
): PracticeHoursSummary {
  const byActivity: PracticeHoursSummary['byActivity'] = {
    1: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0 },
    2: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0 },
    3: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0 },
    4: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0 },
  };

  let totalPlannedHours = 0;
  let totalCompletedHours = 0;
  let inProgressHours = 0;
  let completedSessions = 0;
  let attendanceRatioSum = 0;
  let attendanceCount = 0;

  const actAttSum: Record<ProjectActivityNo, { sum: number; count: number }> = {
    1: { sum: 0, count: 0 },
    2: { sum: 0, count: 0 },
    3: { sum: 0, count: 0 },
    4: { sum: 0, count: 0 },
  };

  for (const s of sessions) {
    const hrs = Math.max(0, Number(s.hours) || 0);
    totalPlannedHours += hrs;
    const act = byActivity[s.activityNo];
    if (act) {
      act.plannedHours += hrs;
      act.sessionsCount += 1;
    }
    if (s.status === 'completed') {
      totalCompletedHours += hrs;
      completedSessions += 1;
      if (act) act.completedHours += hrs;
    } else if (s.status === 'in_progress') {
      inProgressHours += hrs;
    }
    if (s.targetParticipants > 0) {
      const ratio = Math.min(100, Math.round((Math.max(0, s.participantCount) / s.targetParticipants) * 100));
      attendanceRatioSum += ratio;
      attendanceCount += 1;
      actAttSum[s.activityNo].sum += ratio;
      actAttSum[s.activityNo].count += 1;
    }
  }

  ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((k) => {
    const a = actAttSum[k];
    byActivity[k].avgAttendancePercent = a.count > 0 ? Math.round(a.sum / a.count) : 0;
  });

  const targetHours = CODER_KIDS_PROJECT_2570_META.targetHours;
  const progressPercent = Math.min(100, Math.round((totalCompletedHours / targetHours) * 100));

  return {
    totalPlannedHours,
    totalCompletedHours,
    inProgressHours,
    targetHours,
    meets40HourPlanned: totalPlannedHours >= targetHours,
    meets40HourCompleted: totalCompletedHours >= targetHours,
    progressPercent,
    avgAttendancePercent: attendanceCount > 0 ? Math.round(attendanceRatioSum / attendanceCount) : 0,
    totalSessions: sessions.length,
    completedSessions,
    byActivity,
  };
}

export interface AutoPracticeActivityBreakdown {
  activeStudents: number;
  completedStudents: number;
  targetStudents: number;
  attendancePercent: number;
  completedSessionsCount: number;
  totalSessionsCount: number;
  sourceSummary: string;
}

export interface AutoPracticeCalcResult {
  sessions: PracticeSessionRecord[];
  totalRealStudents: number;
  byActivity: Record<ProjectActivityNo, AutoPracticeActivityBreakdown>;
}

/**
 * Automatically computes real participant counts, target participants (from real PorPor5 roster),
 * and completion statuses for all 40-hour practice sessions based on real synced student data:
 * - Activity 1 (ICT ปลอดภัย): Module 1 / PDPA scores (pdpaScore, indicator4) & Activity 1 behavior evals
 * - Activity 2 (คิดอย่างนักโค้ดดิ้ง): Module 2 / CT Logic scores (logicScore, indicator1) & exams/evals
 * - Activity 3 (ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว): Module 3 / Coding Lab scores (codingScore, indicator2) & evals
 * - Activity 4 (สุดยอดนักสร้างสรรค์ดิจิทัล): Module 4 / Showcase scores (showcaseScore, indicator3), submitted projects & satisfaction surveys
 */
export function autoComputePracticeSessionsFromData(params: {
  sessions: PracticeSessionRecord[];
  roster: PorPor5StudentRecord[];
  projects: ShowcaseProject[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  examHistory: LocalExamAttemptRecord[];
}): AutoPracticeCalcResult {
  const { sessions, roster, projects, behaviorRecords, surveys, examHistory } = params;
  const totalRealStudents = roster.length;
  const targetStudents = totalRealStudents > 0 ? totalRealStudents : 0;

  const uniqueNameCount = (names: string[]) => {
    const set = new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean));
    return set.size;
  };

  const countBehaviorByAct = (actNo: ProjectActivityNo) =>
    uniqueNameCount(behaviorRecords.filter((b) => b.activityNo === actNo).map((b) => b.studentName));

  // Activity 1: PDPA / Digital Citizenship (Module 1 & Indicator 4)
  const act1ActiveRoster = roster.filter(
    (s) => (Number(s.pdpaScore) || 0) > 0 || (Number(s.indicator4) || 0) >= 2
  ).length;
  const act1CompletedRoster = roster.filter(
    (s) => (Number(s.pdpaScore) || 0) >= 12 || (Number(s.indicator4) || 0) >= 3
  ).length;
  const act1BehaviorCount = countBehaviorByAct(1);
  const act1Active = Math.max(act1ActiveRoster, act1BehaviorCount);
  const act1Completed = Math.max(act1CompletedRoster, act1BehaviorCount);

  // Activity 2: Computational Thinking & Flowchart (Module 2 & Indicator 1)
  const act2ActiveRoster = roster.filter(
    (s) => (Number(s.logicScore) || 0) > 0 || (Number(s.indicator1) || 0) >= 2
  ).length;
  const act2CompletedRoster = roster.filter(
    (s) => (Number(s.logicScore) || 0) >= 12 || (Number(s.indicator1) || 0) >= 3
  ).length;
  const act2BehaviorCount = countBehaviorByAct(2);
  const act2ExamBoost = examHistory.length > 0 ? 1 : 0;
  const act2Active = Math.max(act2ActiveRoster, act2BehaviorCount, act2ExamBoost);
  const act2Completed = Math.max(act2CompletedRoster, act2BehaviorCount);

  // Activity 3: Coding Lab Scratch / Micro:bit (Module 3 & Indicator 2)
  const act3ActiveRoster = roster.filter(
    (s) => (Number(s.codingScore) || 0) > 0 || (Number(s.indicator2) || 0) >= 2
  ).length;
  const act3CompletedRoster = roster.filter(
    (s) => (Number(s.codingScore) || 0) >= 15 || (Number(s.indicator2) || 0) >= 3
  ).length;
  const act3BehaviorCount = countBehaviorByAct(3);
  const act3Active = Math.max(act3ActiveRoster, act3BehaviorCount);
  const act3Completed = Math.max(act3CompletedRoster, act3BehaviorCount);

  // Activity 4: Digital Creator Showcase / Contest / Satisfaction Survey (Module 4 & Indicator 3)
  const act4ActiveRoster = roster.filter(
    (s) => (Number(s.showcaseScore) || 0) > 0 || (Number(s.indicator3) || 0) >= 2
  ).length;
  const act4CompletedRoster = roster.filter(
    (s) => (Number(s.showcaseScore) || 0) >= 10 || (Number(s.indicator3) || 0) >= 3
  ).length;
  const uniqueProjectAuthors = uniqueNameCount(projects.map((p) => p.studentName));
  const uniqueSurveyRespondents = uniqueNameCount(surveys.map((s) => s.respondentName));
  const act4BehaviorCount = countBehaviorByAct(4);
  const act4Active = Math.max(
    act4ActiveRoster,
    uniqueProjectAuthors,
    uniqueSurveyRespondents,
    act4BehaviorCount
  );
  const act4Completed = Math.max(
    act4CompletedRoster,
    uniqueProjectAuthors,
    act4BehaviorCount
  );

  const rawByAct: Record<
    ProjectActivityNo,
    { active: number; completed: number; sourceSummary: string }
  > = {
    1: {
      active: act1Active,
      completed: act1Completed,
      sourceSummary: `โมดูล 1 PDPA/ตัวชี้วัด 4 (${act1ActiveRoster} คน) · ประเมินพฤติกรรม (${act1BehaviorCount} คน)`,
    },
    2: {
      active: act2Active,
      completed: act2Completed,
      sourceSummary: `โมดูล 2 การคิดเชิงคำนวณ/ตัวชี้วัด 1 (${act2ActiveRoster} คน) · ประวัติสอบ (${examHistory.length} ครั้ง)`,
    },
    3: {
      active: act3Active,
      completed: act3Completed,
      sourceSummary: `โมดูล 3 Coding Lab/ตัวชี้วัด 2 (${act3ActiveRoster} คน) · ประเมินพฤติกรรม (${act3BehaviorCount} คน)`,
    },
    4: {
      active: act4Active,
      completed: act4Completed,
      sourceSummary: `โมดูล 4 Showcase (${act4ActiveRoster} คน) · โครงงาน (${uniqueProjectAuthors} คน) · พึงพอใจ (${uniqueSurveyRespondents} คน)`,
    },
  };

  // Group session indices per activity to assign proportional completed/in_progress states
  const indicesByAct: Record<ProjectActivityNo, number[]> = { 1: [], 2: [], 3: [], 4: [] };
  sessions.forEach((s, idx) => {
    if (indicesByAct[s.activityNo]) {
      indicesByAct[s.activityNo].push(idx);
    }
  });

  const nextSessions = sessions.map((s) => ({ ...s }));
  const byActivity = {} as Record<ProjectActivityNo, AutoPracticeActivityBreakdown>;

  ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((actNo) => {
    const idxs = indicesByAct[actNo];
    const info = rawByAct[actNo];
    const effectiveTarget =
      targetStudents > 0
        ? Math.max(targetStudents, info.active)
        : Math.max(info.active, idxs.length > 0 ? nextSessions[idxs[0]].targetParticipants : 120);
    const activeClamped = Math.min(effectiveTarget, Math.max(0, info.active));
    const completedClamped = Math.min(effectiveTarget, Math.max(0, info.completed));

    let completedSessionsTarget = 0;
    let hasInProgressTail = false;

    if (idxs.length > 0 && activeClamped > 0) {
      const completedRatio = effectiveTarget > 0 ? completedClamped / effectiveTarget : 0;
      const activeRatio = effectiveTarget > 0 ? activeClamped / effectiveTarget : 0;

      if (completedRatio >= 0.5 || activeRatio >= 0.85) {
        completedSessionsTarget = idxs.length;
      } else if (completedClamped > 0) {
        completedSessionsTarget = Math.max(
          1,
          Math.min(idxs.length, Math.round(idxs.length * Math.max(completedRatio, activeRatio)))
        );
        hasInProgressTail = completedSessionsTarget < idxs.length;
      } else {
        completedSessionsTarget = 0;
        hasInProgressTail = true;
      }
    }

    idxs.forEach((sessionIdx, pos) => {
      const targetForRow = targetStudents > 0 ? effectiveTarget : nextSessions[sessionIdx].targetParticipants;
      let status: PracticeSessionRecord['status'] = 'planned';
      let participantCount = 0;

      if (pos < completedSessionsTarget) {
        status = 'completed';
        participantCount = activeClamped;
      } else if (hasInProgressTail && pos === completedSessionsTarget) {
        status = 'in_progress';
        participantCount = activeClamped;
      } else {
        status = 'planned';
        participantCount = 0;
      }

      nextSessions[sessionIdx] = {
        ...nextSessions[sessionIdx],
        targetParticipants: Math.max(1, targetForRow),
        participantCount,
        status,
      };
    });

    const attendancePercent =
      effectiveTarget > 0 ? Math.min(100, Math.round((activeClamped / effectiveTarget) * 100)) : 0;

    byActivity[actNo] = {
      activeStudents: activeClamped,
      completedStudents: completedClamped,
      targetStudents: effectiveTarget,
      attendancePercent,
      completedSessionsCount: completedSessionsTarget,
      totalSessionsCount: idxs.length,
      sourceSummary: info.sourceSummary,
    };
  });

  return {
    sessions: nextSessions,
    totalRealStudents,
    byActivity,
  };
}

/**
 * Normalizes Thai student names for strict identity matching between
 * teacher-entered evaluations and student profiles (strips optional prefix ด.ช./ด.ญ.).
 */
export function normalizeStudentNameForMatch(name: string): string {
  return (name || '')
    .trim()
    .toLowerCase()
    .replace(/^(ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesStudentIdentity(
  record: { studentName?: string; respondentName?: string; ownerId?: string },
  student: { uid?: string; name?: string }
): boolean {
  if (student.uid && record.ownerId && record.ownerId === student.uid) {
    return true;
  }
  const targetNorm = normalizeStudentNameForMatch(student.name || '');
  if (!targetNorm) return false;
  const recNameNorm = normalizeStudentNameForMatch(
    record.studentName || record.respondentName || ''
  );
  return Boolean(recNameNorm && recNameNorm === targetNorm);
}

/**
 * Automatically computes personal 40-hour practice progress strictly for a single student
 * based on their own module progress, PorPor5 record, projects, behavior evaluations,
 * satisfaction survey, and exam history.
 */
export function autoComputeStudentPracticeSessions(params: {
  sessions: PracticeSessionRecord[];
  studentUid?: string;
  studentName: string;
  roster: PorPor5StudentRecord[];
  moduleProgress?: {
    safety?: boolean;
    thinking?: boolean;
    codingLab?: boolean;
    showcase?: boolean;
  };
  projects: ShowcaseProject[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  examHistory: LocalExamAttemptRecord[];
}): AutoPracticeCalcResult {
  const {
    sessions,
    studentUid,
    studentName,
    roster,
    moduleProgress,
    projects,
    behaviorRecords,
    surveys,
    examHistory,
  } = params;

  const targetIdentity = { uid: studentUid, name: studentName };
  const myRosterRecord =
    roster.find(
      (r) =>
        r.isCurrentActiveUser ||
        matchesStudentIdentity({ studentName: r.name, ownerId: r.id }, targetIdentity)
    ) || null;

  const myProjects = projects.filter((p) =>
    matchesStudentIdentity({ studentName: p.studentName }, targetIdentity)
  );
  const myBehaviors = behaviorRecords.filter((b) =>
    matchesStudentIdentity(b, targetIdentity)
  );
  const mySurveys = surveys.filter((s) =>
    matchesStudentIdentity(s, targetIdentity)
  );

  const hasBehaviorAct = (actNo: ProjectActivityNo) =>
    myBehaviors.some((b) => b.activityNo === actNo);

  const pdpaScore = Number(myRosterRecord?.pdpaScore) || 0;
  const logicScore = Number(myRosterRecord?.logicScore) || 0;
  const codingScore = Number(myRosterRecord?.codingScore) || 0;
  const showcaseScore = Number(myRosterRecord?.showcaseScore) || 0;
  const ind1 = Number(myRosterRecord?.indicator1) || 0;
  const ind2 = Number(myRosterRecord?.indicator2) || 0;
  const ind3 = Number(myRosterRecord?.indicator3) || 0;
  const ind4 = Number(myRosterRecord?.indicator4) || 0;

  // Determine personal completion & participation per Activity (1..4)
  const act1Completed = Boolean(moduleProgress?.safety) || pdpaScore >= 12 || ind4 >= 3;
  const act1Started = act1Completed || pdpaScore > 0 || ind4 >= 2 || hasBehaviorAct(1);

  const act2Completed = Boolean(moduleProgress?.thinking) || logicScore >= 12 || ind1 >= 3;
  const act2Started =
    act2Completed || logicScore > 0 || ind1 >= 2 || hasBehaviorAct(2) || examHistory.length > 0;

  const act3Completed = Boolean(moduleProgress?.codingLab) || codingScore >= 15 || ind2 >= 3;
  const act3Started = act3Completed || codingScore > 0 || ind2 >= 2 || hasBehaviorAct(3);

  const act4Completed =
    Boolean(moduleProgress?.showcase) ||
    showcaseScore >= 10 ||
    ind3 >= 3 ||
    myProjects.length > 0;
  const act4Started =
    act4Completed ||
    showcaseScore > 0 ||
    ind3 >= 2 ||
    mySurveys.length > 0 ||
    hasBehaviorAct(4);

  const personalActState: Record<
    ProjectActivityNo,
    { started: boolean; completed: boolean; sourceSummary: string }
  > = {
    1: {
      started: act1Started,
      completed: act1Completed,
      sourceSummary: act1Completed
        ? 'ผ่านโมดูล 1 ความปลอดภัยดิจิทัล & PDPA แล้ว'
        : act1Started
        ? 'กำลังเรียนโมดูล 1 / ประเมินพฤติกรรมกิจกรรมที่ 1'
        : 'ยังไม่เริ่มเรียนโมดูล 1',
    },
    2: {
      started: act2Started,
      completed: act2Completed,
      sourceSummary: act2Completed
        ? 'ผ่านโมดูล 2 การคิดเชิงคำนวณ & ผังงานแล้ว'
        : act2Started
        ? `กำลังเรียนโมดูล 2 / ทำข้อสอบแล้ว ${examHistory.length} ครั้ง`
        : 'ยังไม่เริ่มเรียนโมดูล 2',
    },
    3: {
      started: act3Started,
      completed: act3Completed,
      sourceSummary: act3Completed
        ? 'ผ่านโมดูล 3 ห้องปฏิบัติการโค้ดดิ้งแล้ว'
        : act3Started
        ? 'กำลังฝึกปฏิบัติ Scratch / Micro:bit / Debug Lab'
        : 'ยังไม่เริ่มเรียนโมดูล 3',
    },
    4: {
      started: act4Started,
      completed: act4Completed,
      sourceSummary: act4Completed
        ? `ผ่านโมดูล 4 Showcase แล้ว (ผลงาน ${myProjects.length} ชิ้น)`
        : act4Started
        ? `กำลังดำเนินการกิจกรรมที่ 4 (ประเมินความพึงพอใจ ${mySurveys.length > 0 ? 'แล้ว' : 'ยังไม่ส่ง'})`
        : 'ยังไม่เริ่มส่งโครงงานในโมดูล 4',
    },
  };

  const indicesByAct: Record<ProjectActivityNo, number[]> = { 1: [], 2: [], 3: [], 4: [] };
  sessions.forEach((s, idx) => {
    if (indicesByAct[s.activityNo]) {
      indicesByAct[s.activityNo].push(idx);
    }
  });

  const nextSessions = sessions.map((s) => ({ ...s }));
  const byActivity = {} as Record<ProjectActivityNo, AutoPracticeActivityBreakdown>;

  ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((actNo) => {
    const idxs = indicesByAct[actNo];
    const info = personalActState[actNo];
    const completedSessionsCount = info.completed ? idxs.length : 0;

    idxs.forEach((sessionIdx, pos) => {
      let status: PracticeSessionRecord['status'] = 'planned';
      let participantCount = 0;

      if (info.completed) {
        status = 'completed';
        participantCount = 1;
      } else if (info.started && pos === 0) {
        status = 'in_progress';
        participantCount = 1;
      }

      nextSessions[sessionIdx] = {
        ...nextSessions[sessionIdx],
        targetParticipants: 1,
        participantCount,
        status,
      };
    });

    byActivity[actNo] = {
      activeStudents: info.started ? 1 : 0,
      completedStudents: info.completed ? 1 : 0,
      targetStudents: 1,
      attendancePercent: info.completed ? 100 : info.started ? 50 : 0,
      completedSessionsCount,
      totalSessionsCount: idxs.length,
      sourceSummary: info.sourceSummary,
    };
  });

  return {
    sessions: nextSessions,
    totalRealStudents: 1,
    byActivity,
  };
}

// ---------------------------------------------------------------------------
// 2. Technology Usage Behavior & Classroom Discussion Evaluation (KPI #3)
// ---------------------------------------------------------------------------
export type BehaviorEvaluatorRole = 'teacher' | 'student';

export type BehaviorCriterionKey =
  | 'safeUsage'
  | 'ethicsCopyright'
  | 'mediaLiteracy'
  | 'digitalEmpathy'
  | 'discussionParticipation'
  | 'discussionReasoning';

export interface BehaviorCriterionItem {
  key: BehaviorCriterionKey;
  category: 'behavior' | 'discussion';
  teacherLabel: string;
  studentLabel: string;
}

export const BEHAVIOR_CRITERIA_BY_ACTIVITY: Record<ProjectActivityNo, BehaviorCriterionItem[]> = {
  1: [
    {
      key: 'safeUsage',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 1: ตั้งรหัสผ่านแข็งแกร่งและปกป้องข้อมูลส่วนบุคคล (PDPA)',
      studentLabel: 'พฤติกรรม 1: ฉันตั้งรหัสผ่านปลอดภัยและไม่เปิดเผยข้อมูลส่วนตัว (PDPA)',
    },
    {
      key: 'ethicsCopyright',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 2: เคารพลิขสิทธิ์และอ้างอิงแหล่งที่มาของสื่อดิจิทัล',
      studentLabel: 'พฤติกรรม 2: ฉันเคารพลิขสิทธิ์และระบุแหล่งที่มาของรูปภาพ/ข้อมูลที่ใช้',
    },
    {
      key: 'mediaLiteracy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 3: รู้เท่าทันสื่อ ตรวจสอบข่าวปลอมและลิงก์ฟิชชิ่ง',
      studentLabel: 'พฤติกรรม 3: ฉันตรวจสอบข่าวปลอมและลิงก์ต้องสงสัยก่อนเชื่อหรือแชร์',
    },
    {
      key: 'digitalEmpathy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 4: มีมารยาทดิจิทัลและไม่กลั่นแกล้งผู้อื่นทางออนไลน์',
      studentLabel: 'พฤติกรรม 4: ฉันสื่อสารอย่างสุภาพ มีมารยาทดิจิทัล ไม่กลั่นแกล้งเพื่อนออนไลน์',
    },
    {
      key: 'discussionParticipation',
      category: 'discussion',
      teacherLabel: 'อภิปราย 1: มีส่วนร่วมและรับฟังความคิดเห็นในกรณีศึกษาภัยไซเบอร์',
      studentLabel: 'อภิปราย 1: ฉันร่วมแสดงความคิดเห็นและรับฟังเพื่อนเรื่องความปลอดภัยไซเบอร์',
    },
    {
      key: 'discussionReasoning',
      category: 'discussion',
      teacherLabel: 'อภิปราย 2: ให้เหตุผลและเสนอแนวทางป้องกันภัยไซเบอร์ได้ชัดเจน',
      studentLabel: 'อภิปราย 2: ฉันอธิบายเหตุผลและยกตัวอย่างวิธีป้องกันภัยไซเบอร์ได้ชัดเจน',
    },
  ],
  2: [
    {
      key: 'safeUsage',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 1: แยกย่อยปัญหาใหญ่เป็นขั้นตอนย่อยอย่างเป็นระบบ (Decomposition)',
      studentLabel: 'พฤติกรรม 1: ฉันแยกย่อยโจทย์ปัญหาออกเป็นขั้นตอนย่อยได้เป็นระบบ',
    },
    {
      key: 'ethicsCopyright',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 2: สังเกตรูปแบบและคัดกรองสาระสำคัญ (Pattern & Abstraction)',
      studentLabel: 'พฤติกรรม 2: ฉันหารูปแบบที่ซ้ำกันและสรุปเฉพาะข้อมูลสำคัญของโจทย์ได้',
    },
    {
      key: 'mediaLiteracy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 3: ออกแบบอัลกอริทึมและเขียนผังงาน Flowchart ได้ถูกต้อง',
      studentLabel: 'พฤติกรรม 3: ฉันเขียนขั้นตอนและสัญลักษณ์ผังงาน (ลำดับ/ทางเลือก/ทำซ้ำ) ได้ถูกต้อง',
    },
    {
      key: 'digitalEmpathy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 4: ใช้สื่อ Unplugged / Flowchart Studio อย่างรับผิดชอบและแบ่งปันเพื่อน',
      studentLabel: 'พฤติกรรม 4: ฉันใช้อุปกรณ์และสื่อ Unplugged/Flowchart อย่างตั้งใจและช่วยเหลือเพื่อน',
    },
    {
      key: 'discussionParticipation',
      category: 'discussion',
      teacherLabel: 'อภิปราย 1: ร่วมแลกเปลี่ยนแนวคิดการแก้โจทย์ Unplugged / Bebras กับกลุ่ม',
      studentLabel: 'อภิปราย 1: ฉันร่วมคิดและรับฟังวิธีแก้โจทย์ Unplugged/Bebras จากเพื่อนในกลุ่ม',
    },
    {
      key: 'discussionReasoning',
      category: 'discussion',
      teacherLabel: 'อภิปราย 2: อธิบายเหตุผลเชิงตรรกะและลำดับขั้นตอนของผังงานได้ชัดเจน',
      studentLabel: 'อภิปราย 2: ฉันอธิบายเหตุผลเชิงตรรกะของผังงานและขั้นตอนแก้ปัญหาได้ชัดเจน',
    },
  ],
  3: [
    {
      key: 'safeUsage',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 1: เขียนบล็อกคำสั่งลำดับ ลูป (Loop) และเงื่อนไข (If-Else) ถูกต้อง',
      studentLabel: 'พฤติกรรม 1: ฉันต่อบล็อกคำสั่ง ลูป และเงื่อนไข If-Else ใน Scratch/Micro:bit ได้ถูกต้อง',
    },
    {
      key: 'ethicsCopyright',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 2: ตรวจสอบและแก้ไขข้อผิดพลาดของโปรแกรม (Debug) อย่างเป็นระบบ',
      studentLabel: 'พฤติกรรม 2: ฉันค้นหาจุดผิดพลาดของโค้ด (Debug) และทดลองแก้ไขด้วยตนเองได้',
    },
    {
      key: 'mediaLiteracy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 3: ประยุกต์ใช้ตัวแปรหรือเซ็นเซอร์ Micro:bit สร้างชิ้นงานแก้ปัญหา',
      studentLabel: 'พฤติกรรม 3: ฉันใช้ตัวแปรหรือเซ็นเซอร์ Micro:bit สร้างชิ้นงานให้ทำงานได้จริง',
    },
    {
      key: 'digitalEmpathy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 4: ดูแลอุปกรณ์คอมพิวเตอร์/บอร์ด Micro:bit และเคารพผลงานโค้ดเพื่อน',
      studentLabel: 'พฤติกรรม 4: ฉันใช้อุปกรณ์คอมพิวเตอร์/Micro:bit อย่างระมัดระวังและไม่คัดลอกโค้ดเพื่อน',
    },
    {
      key: 'discussionParticipation',
      category: 'discussion',
      teacherLabel: 'อภิปราย 1: แลกเปลี่ยนวิธีเขียนโค้ดและร่วมกันหาจุดผิดพลาดในชั้นเรียน',
      studentLabel: 'อภิปราย 1: ฉันร่วมแลกเปลี่ยนเทคนิคการเขียนโค้ดและช่วยเพื่อนหาบั๊กในห้องเรียน',
    },
    {
      key: 'discussionReasoning',
      category: 'discussion',
      teacherLabel: 'อภิปราย 2: อธิบายการทำงานของโค้ด สาเหตุของบั๊ก และวิธีแก้ไขได้ชัดเจน',
      studentLabel: 'อภิปราย 2: ฉันอธิบายการทำงานของโค้ดและสาเหตุที่แก้บั๊กสำเร็จได้อย่างชัดเจน',
    },
  ],
  4: [
    {
      key: 'safeUsage',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 1: พัฒนาโครงงานดิจิทัลที่ใช้งานได้จริง ปลอดภัย และไม่เปิดเผยข้อมูลส่วนตัว',
      studentLabel: 'พฤติกรรม 1: ฉันสร้างโครงงานที่ใช้งานได้จริง ปลอดภัย และไม่ใส่ข้อมูลส่วนตัว (PDPA)',
    },
    {
      key: 'ethicsCopyright',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 2: อ้างอิงแหล่งที่มาของสื่อ ภาพ เสียง หรือโค้ดต้นแบบอย่างถูกต้อง',
      studentLabel: 'พฤติกรรม 2: ฉันให้เครดิตและอ้างอิงแหล่งที่มาของภาพ เสียง หรือโค้ดในโครงงานครบถ้วน',
    },
    {
      key: 'mediaLiteracy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 3: นำเสนอแนวคิด ขั้นตอนการสร้าง และประโยชน์ของโครงงานอย่างสร้างสรรค์',
      studentLabel: 'พฤติกรรม 3: ฉันนำเสนอโครงงานและอธิบายประโยชน์ของชิ้นงานได้อย่างสร้างสรรค์',
    },
    {
      key: 'digitalEmpathy',
      category: 'behavior',
      teacherLabel: 'พฤติกรรม 4: ให้ข้อเสนอแนะเพื่อนตามหลัก 2 Stars 1 Wish อย่างสุภาพและสร้างสรรค์',
      studentLabel: 'พฤติกรรม 4: ฉันชื่นชมและแนะนำผลงานเพื่อน (2 Stars 1 Wish) อย่างสุภาพและจริงใจ',
    },
    {
      key: 'discussionParticipation',
      category: 'discussion',
      teacherLabel: 'อภิปราย 1: มีส่วนร่วมชมผลงาน ซักถาม และเปิดใจรับฟังคำแนะนำเพื่อพัฒนาชิ้นงาน',
      studentLabel: 'อภิปราย 1: ฉันตั้งใจชมผลงานเพื่อน ซักถาม และรับฟังคำแนะนำมาปรับปรุงโครงงาน',
    },
    {
      key: 'discussionReasoning',
      category: 'discussion',
      teacherLabel: 'อภิปราย 2: ตอบคำถามคณะกรรมการ/เพื่อน และสะท้อนสิ่งที่ได้เรียนรู้ได้ชัดเจน',
      studentLabel: 'อภิปราย 2: ฉันตอบคำถามเกี่ยวกับโครงงานและเล่าสิ่งที่ได้เรียนรู้ได้อย่างชัดเจน',
    },
  ],
};

export function getBehaviorCriteriaForActivity(
  activityNo: ProjectActivityNo
): BehaviorCriterionItem[] {
  return BEHAVIOR_CRITERIA_BY_ACTIVITY[activityNo] || BEHAVIOR_CRITERIA_BY_ACTIVITY[1];
}

export interface BehaviorDiscussionRecord {
  id: string;
  studentName: string;
  gradeRoom: string;
  activityNo: ProjectActivityNo;
  dateText: string;
  evaluatorRole?: BehaviorEvaluatorRole; // 'teacher' = ครูประเมินนักเรียน, 'student' = นักเรียนประเมินตนเอง
  evaluatorName?: string;
  ownerId?: string;
  // แบบบันทึกพฤติกรรมการใช้งานเทคโนโลยี (1–4)
  safeUsage: number; // ปกป้องรหัสผ่าน/PDPA/อุปกรณ์
  ethicsCopyright: number; // เคารพสิทธิทรัพย์สินทางปัญญา อ้างอิงแหล่งที่มา
  mediaLiteracy: number; // รู้เท่าทันสื่อ ตรวจสอบข่าวปลอม/ฟิชชิ่ง
  digitalEmpathy: number; // มารยาทดิจิทัล ไม่กลั่นแกล้งออนไลน์
  // แบบประเมินการอภิปรายในชั้นเรียน (1–4)
  discussionParticipation: number; // การมีส่วนร่วมและรับฟังความคิดเห็น
  discussionReasoning: number; // การให้เหตุผลและยกตัวอย่างกรณีศึกษา
  notes: string;
}

export const INITIAL_BEHAVIOR_RECORDS_2570: BehaviorDiscussionRecord[] = [
  {
    id: 'beh_01',
    studentName: 'ด.ช. ธนกฤต วุฒิชัย',
    gradeRoom: 'ป.6/1',
    activityNo: 1,
    dateText: '12 ธ.ค. 2569',
    safeUsage: 4,
    ethicsCopyright: 4,
    mediaLiteracy: 4,
    digitalEmpathy: 4,
    discussionParticipation: 4,
    discussionReasoning: 3,
    notes: 'สามารถอธิบายความแตกต่างระหว่างลิงก์จริงกับฟิชชิ่ง และแนะนำเพื่อนตั้งรหัสผ่านได้',
  },
  {
    id: 'beh_02',
    studentName: 'ด.ญ. ชนัญชิดา สุขสันต์',
    gradeRoom: 'ป.5/1',
    activityNo: 1,
    dateText: '12 ธ.ค. 2569',
    safeUsage: 4,
    ethicsCopyright: 3,
    mediaLiteracy: 4,
    digitalEmpathy: 4,
    discussionParticipation: 4,
    discussionReasoning: 4,
    notes: 'มีบทบาทนำในการอภิปรายกรณีศึกษาการกลั่นแกล้งทางไซเบอร์ (Cyberbullying)',
  },
  {
    id: 'beh_03',
    studentName: 'ด.ช. อาดัม มะแซ',
    gradeRoom: 'ป.4/2',
    activityNo: 1,
    dateText: '15 ธ.ค. 2569',
    safeUsage: 3,
    ethicsCopyright: 3,
    mediaLiteracy: 3,
    digitalEmpathy: 4,
    discussionParticipation: 3,
    discussionReasoning: 3,
    notes: 'ปฏิบัติตามกฎห้องเรียน ICT ปลอดภัยได้ดี และระบุแหล่งที่มาของรูปภาพในชิ้นงาน',
  },
  {
    id: 'beh_04',
    studentName: 'ด.ญ. นูรฟาตีฮะห์ ดอเลาะ',
    gradeRoom: 'ป.6/2',
    activityNo: 4,
    dateText: '18 ส.ค. 2570',
    safeUsage: 4,
    ethicsCopyright: 4,
    mediaLiteracy: 4,
    digitalEmpathy: 4,
    discussionParticipation: 4,
    discussionReasoning: 4,
    notes: 'นำเสนอโครงงานพร้อมให้เครดิตสื่อ Creative Commons ครบถ้วนและตอบคำถามชัดเจน',
  },
];

export interface BehaviorScoreComputed {
  behaviorSum16: number;
  discussionSum8: number;
  totalScore24: number;
  percent: number;
  qualityLevel: 'ดีเยี่ยม' | 'ดี' | 'พอใช้' | 'ควรปรับปรุง';
  passedGoodOrAbove: boolean;
}

export function evaluateBehaviorRecord(rec: BehaviorDiscussionRecord): BehaviorScoreComputed {
  const clamp = (v: number) => Math.max(1, Math.min(4, Math.round(Number(v) || 1)));
  const behaviorSum16 =
    clamp(rec.safeUsage) +
    clamp(rec.ethicsCopyright) +
    clamp(rec.mediaLiteracy) +
    clamp(rec.digitalEmpathy);
  const discussionSum8 = clamp(rec.discussionParticipation) + clamp(rec.discussionReasoning);
  const totalScore24 = behaviorSum16 + discussionSum8;
  const percent = Math.round((totalScore24 / 24) * 100);
  const qualityLevel: BehaviorScoreComputed['qualityLevel'] =
    percent >= 85 ? 'ดีเยี่ยม' : percent >= 70 ? 'ดี' : percent >= 55 ? 'พอใช้' : 'ควรปรับปรุง';
  return {
    behaviorSum16,
    discussionSum8,
    totalScore24,
    percent,
    qualityLevel,
    passedGoodOrAbove: percent >= 70,
  };
}

export interface BehaviorSummary {
  count: number;
  avgScore24: number;
  avgPercent: number;
  behaviorAvg4: number;
  discussionAvg4: number;
  passGoodCount: number;
  passGoodPercent: number;
  teacherCount: number;
  studentSelfCount: number;
  teacherAvgPercent: number;
  studentSelfAvgPercent: number;
}

export function computeBehaviorSummary(records: BehaviorDiscussionRecord[]): BehaviorSummary {
  if (records.length === 0) {
    return {
      count: 0,
      avgScore24: 0,
      avgPercent: 0,
      behaviorAvg4: 0,
      discussionAvg4: 0,
      passGoodCount: 0,
      passGoodPercent: 0,
      teacherCount: 0,
      studentSelfCount: 0,
      teacherAvgPercent: 0,
      studentSelfAvgPercent: 0,
    };
  }
  let sum24 = 0;
  let sumBeh = 0;
  let sumDisc = 0;
  let passGoodCount = 0;
  let teacherCount = 0;
  let teacherPctSum = 0;
  let studentSelfCount = 0;
  let studentSelfPctSum = 0;

  for (const r of records) {
    const c = evaluateBehaviorRecord(r);
    sum24 += c.totalScore24;
    sumBeh += c.behaviorSum16 / 4;
    sumDisc += c.discussionSum8 / 2;
    if (c.passedGoodOrAbove) passGoodCount += 1;
    if (r.evaluatorRole === 'student') {
      studentSelfCount += 1;
      studentSelfPctSum += c.percent;
    } else {
      teacherCount += 1;
      teacherPctSum += c.percent;
    }
  }

  const n = records.length;
  return {
    count: n,
    avgScore24: Number((sum24 / n).toFixed(2)),
    avgPercent: Math.round(((sum24 / n) / 24) * 100),
    behaviorAvg4: Number((sumBeh / n).toFixed(2)),
    discussionAvg4: Number((sumDisc / n).toFixed(2)),
    passGoodCount,
    passGoodPercent: Math.round((passGoodCount / n) * 100),
    teacherCount,
    studentSelfCount,
    teacherAvgPercent: teacherCount > 0 ? Math.round(teacherPctSum / teacherCount) : 0,
    studentSelfAvgPercent: studentSelfCount > 0 ? Math.round(studentSelfPctSum / studentSelfCount) : 0,
  };
}

// ---------------------------------------------------------------------------
// 3. Student Satisfaction Survey (5-Level Likert Scale — KPI #4)
// ---------------------------------------------------------------------------
export const SATISFACTION_ITEMS = [
  {
    key: 'q1Content' as const,
    label: '1. เนื้อหาและกิจกรรมการเรียนรู้เข้าใจง่าย สามารถนำไปประยุกต์ใช้ในชีวิตประจำวันได้',
  },
  {
    key: 'q2CodingFun' as const,
    label: '2. กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง" และ "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว" สนุกและน่าสนใจ',
  },
  {
    key: 'q3SafetyAware' as const,
    label: '3. กิจกรรม "ห้องเรียน ICT ปลอดภัย" ช่วยให้รู้จักป้องกันภัยไซเบอร์และใช้สื่ออย่างมีจริยธรรม',
  },
  {
    key: 'q4ToolsMedia' as const,
    label: '4. สื่อการเรียนรู้ดิจิทัล แอปพลิเคชัน และอุปกรณ์ฝึกปฏิบัติมีความเหมาะสมและใช้งานสะดวก',
  },
  {
    key: 'q5Overall' as const,
    label: '5. ความพึงพอใจโดยรวมต่อการจัดโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
  },
];

export interface SatisfactionSurveyRecord {
  id: string;
  ownerId: string;
  respondentName: string;
  gradeRoom: string;
  q1Content: number; // 1..5
  q2CodingFun: number; // 1..5
  q3SafetyAware: number; // 1..5
  q4ToolsMedia: number; // 1..5
  q5Overall: number; // 1..5
  favoriteActivity: ProjectActivityNo;
  suggestion: string;
  createdAtIso: string;
}

export const INITIAL_SATISFACTION_SURVEYS_2570: SatisfactionSurveyRecord[] = [
  {
    id: 'sat_01',
    ownerId: 'seed_stu_1',
    respondentName: 'ด.ช. ธนกฤต วุฒิชัย',
    gradeRoom: 'ป.6/1',
    q1Content: 5,
    q2CodingFun: 5,
    q3SafetyAware: 5,
    q4ToolsMedia: 4,
    q5Overall: 5,
    favoriteActivity: 3,
    suggestion: 'ชอบเขียนเกมใน Scratch Studio และทดลอง Micro:bit มากครับ อยากให้มีเวลาฝึกเพิ่มอีก',
    createdAtIso: '2027-08-20T09:30:00.000Z',
  },
  {
    id: 'sat_02',
    ownerId: 'seed_stu_2',
    respondentName: 'ด.ญ. ชนัญชิดา สุขสันต์',
    gradeRoom: 'ป.5/1',
    q1Content: 5,
    q2CodingFun: 5,
    q3SafetyAware: 5,
    q4ToolsMedia: 5,
    q5Overall: 5,
    favoriteActivity: 4,
    suggestion: 'สนุกตอนได้นำเสนอโครงงานและอ่านคำชม 2 Stars 1 Wish จากเพื่อนๆ ค่ะ',
    createdAtIso: '2027-08-20T10:15:00.000Z',
  },
  {
    id: 'sat_03',
    ownerId: 'seed_stu_3',
    respondentName: 'ด.ช. อาดัม มะแซ',
    gradeRoom: 'ป.4/2',
    q1Content: 4,
    q2CodingFun: 5,
    q3SafetyAware: 4,
    q4ToolsMedia: 4,
    q5Overall: 4,
    favoriteActivity: 1,
    suggestion: 'เกมจำแนกข้อมูล PDPA และด่านพลเมืองดิจิทัลเข้าใจง่ายมากครับ',
    createdAtIso: '2027-08-21T08:50:00.000Z',
  },
  {
    id: 'sat_04',
    ownerId: 'seed_stu_4',
    respondentName: 'ด.ญ. นูรฟาตีฮะห์ ดอเลาะ',
    gradeRoom: 'ป.6/2',
    q1Content: 5,
    q2CodingFun: 4,
    q3SafetyAware: 5,
    q4ToolsMedia: 5,
    q5Overall: 5,
    favoriteActivity: 2,
    suggestion: 'เวิร์กช็อปเขียนผังงานและทำข้อสอบ O-NET ช่วยให้เข้าใจวิทยาการคำนวณมากขึ้นค่ะ',
    createdAtIso: '2027-08-21T11:10:00.000Z',
  },
];

export interface SatisfactionSummary {
  count: number;
  overallAvg5: number;
  goodOrHigherCount: number;
  goodOrHigherPercent: number;
  meetsGoodTarget: boolean;
  qualityLabel: 'มากที่สุด' | 'มาก (ดีเยี่ยม)' | 'ปานกลาง (ดี)' | 'น้อย' | 'ควรปรับปรุง';
  itemAverages: Record<'q1Content' | 'q2CodingFun' | 'q3SafetyAware' | 'q4ToolsMedia' | 'q5Overall', number>;
}

export function computeSatisfactionSummary(
  surveys: SatisfactionSurveyRecord[]
): SatisfactionSummary {
  if (surveys.length === 0) {
    return {
      count: 0,
      overallAvg5: 0,
      goodOrHigherCount: 0,
      goodOrHigherPercent: 0,
      meetsGoodTarget: false,
      qualityLabel: 'ควรปรับปรุง',
      itemAverages: {
        q1Content: 0,
        q2CodingFun: 0,
        q3SafetyAware: 0,
        q4ToolsMedia: 0,
        q5Overall: 0,
      },
    };
  }

  const clamp5 = (v: number) => Math.max(1, Math.min(5, Number(v) || 1));
  const sums = { q1Content: 0, q2CodingFun: 0, q3SafetyAware: 0, q4ToolsMedia: 0, q5Overall: 0 };
  let totalAvgSum = 0;
  let goodOrHigherCount = 0;

  for (const s of surveys) {
    const q1 = clamp5(s.q1Content);
    const q2 = clamp5(s.q2CodingFun);
    const q3 = clamp5(s.q3SafetyAware);
    const q4 = clamp5(s.q4ToolsMedia);
    const q5 = clamp5(s.q5Overall);
    sums.q1Content += q1;
    sums.q2CodingFun += q2;
    sums.q3SafetyAware += q3;
    sums.q4ToolsMedia += q4;
    sums.q5Overall += q5;
    const rowAvg = (q1 + q2 + q3 + q4 + q5) / 5;
    totalAvgSum += rowAvg;
    if (rowAvg >= 3.5) {
      goodOrHigherCount += 1;
    }
  }

  const n = surveys.length;
  const overallAvg5 = Number((totalAvgSum / n).toFixed(2));
  const goodOrHigherPercent = Math.round((goodOrHigherCount / n) * 100);
  const qualityLabel: SatisfactionSummary['qualityLabel'] =
    overallAvg5 >= 4.5
      ? 'มากที่สุด'
      : overallAvg5 >= 3.5
      ? 'มาก (ดีเยี่ยม)'
      : overallAvg5 >= 2.5
      ? 'ปานกลาง (ดี)'
      : overallAvg5 >= 1.5
      ? 'น้อย'
      : 'ควรปรับปรุง';

  return {
    count: n,
    overallAvg5,
    goodOrHigherCount,
    goodOrHigherPercent,
    meetsGoodTarget: overallAvg5 >= 3.5 && goodOrHigherPercent >= 85,
    qualityLabel,
    itemAverages: {
      q1Content: Number((sums.q1Content / n).toFixed(2)),
      q2CodingFun: Number((sums.q2CodingFun / n).toFixed(2)),
      q3SafetyAware: Number((sums.q3SafetyAware / n).toFixed(2)),
      q4ToolsMedia: Number((sums.q4ToolsMedia / n).toFixed(2)),
      q5Overall: Number((sums.q5Overall / n).toFixed(2)),
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Digital Creator Contest ("สุดยอดนักสร้างสรรค์ดิจิทัล" — Activity 4)
// ---------------------------------------------------------------------------
export interface ContestJudgeRubric {
  projectId: string;
  computationalThinking: number; // 1..4
  codingQuality: number; // 1..4
  creativityImpact: number; // 1..4
  presentationEthics: number; // 1..4
  judgeName: string;
  judgeComment: string;
  updatedAtIso: string;
}

export type ContestAwardTier =
  | 'รางวัลชนะเลิศ'
  | 'รางวัลรองชนะเลิศอันดับ 1'
  | 'รางวัลรองชนะเลิศอันดับ 2'
  | 'รางวัลชมเชย'
  | 'ผู้เข้าร่วมประกวด';

export interface RankedContestEntry {
  project: ShowcaseProject;
  rubric: ContestJudgeRubric;
  rubricTotal16: number;
  rubricWeighted70: number;
  popularVotes: number;
  popularWeighted30: number;
  finalScore100: number;
  rank: number;
  awardTier: ContestAwardTier;
}

export const INITIAL_CONTEST_RUBRICS_2570: Record<string, ContestJudgeRubric> = {
  proj_1: {
    projectId: 'proj_1',
    computationalThinking: 4,
    codingQuality: 4,
    creativityImpact: 4,
    presentationEthics: 4,
    judgeName: 'นายนุสรณ์ อ่อนทอง',
    judgeComment: 'ออกแบบอัลกอริทึมเกมชัดเจน ใช้ตัวแปรและเงื่อนไขได้อย่างสร้างสรรค์',
    updatedAtIso: '2027-08-22T10:00:00.000Z',
  },
  proj_2: {
    projectId: 'proj_2',
    computationalThinking: 4,
    codingQuality: 4,
    creativityImpact: 4,
    presentationEthics: 3,
    judgeName: 'นางสาวอานาตี ซีเซ็ง',
    judgeComment: 'นำเซ็นเซอร์ Micro:bit มาแก้ปัญหาในชีวิตประจำวันได้อย่างเป็นรูปธรรม',
    updatedAtIso: '2027-08-22T10:15:00.000Z',
  },
  proj_3: {
    projectId: 'proj_3',
    computationalThinking: 3,
    codingQuality: 4,
    creativityImpact: 4,
    presentationEthics: 3,
    judgeName: 'นายฟูอารดี ดอเลาะ',
    judgeComment: 'โครงงานสื่อสารเรื่องความปลอดภัยดิจิทัลได้น่าสนใจและใช้งานง่าย',
    updatedAtIso: '2027-08-22T10:30:00.000Z',
  },
};

export function rankContestProjects(
  projects: ShowcaseProject[],
  rubrics: Record<string, ContestJudgeRubric>,
  extraVotes: Record<string, number>
): RankedContestEntry[] {
  if (projects.length === 0) return [];

  const voteCounts = projects.map((p) => Math.max(0, (p.likes || 0) + (extraVotes[p.id] || 0)));
  const maxVotes = Math.max(1, ...voteCounts);
  const clamp4 = (v: number) => Math.max(1, Math.min(4, Math.round(Number(v) || 3)));

  const scored = projects.map((project, idx) => {
    const existing = rubrics[project.id];
    const rubric: ContestJudgeRubric = existing
      ? {
          ...existing,
          computationalThinking: clamp4(existing.computationalThinking),
          codingQuality: clamp4(existing.codingQuality),
          creativityImpact: clamp4(existing.creativityImpact),
          presentationEthics: clamp4(existing.presentationEthics),
        }
      : {
          projectId: project.id,
          computationalThinking: 3,
          codingQuality: 3,
          creativityImpact: 3,
          presentationEthics: 3,
          judgeName: 'คณะกรรมการโครงการ',
          judgeComment: 'รอการประเมินเพิ่มเติมจากคณะกรรมการ',
          updatedAtIso: new Date().toISOString(),
        };

    const rubricTotal16 =
      rubric.computationalThinking +
      rubric.codingQuality +
      rubric.creativityImpact +
      rubric.presentationEthics;
    const rubricWeighted70 = Number(((rubricTotal16 / 16) * 70).toFixed(1));
    const popularVotes = voteCounts[idx];
    const popularWeighted30 = Number(((popularVotes / maxVotes) * 30).toFixed(1));
    const finalScore100 = Number((rubricWeighted70 + popularWeighted30).toFixed(1));

    return {
      project,
      rubric,
      rubricTotal16,
      rubricWeighted70,
      popularVotes,
      popularWeighted30,
      finalScore100,
    };
  });

  scored.sort((a, b) => {
    if (b.finalScore100 !== a.finalScore100) return b.finalScore100 - a.finalScore100;
    if (b.rubricTotal16 !== a.rubricTotal16) return b.rubricTotal16 - a.rubricTotal16;
    return b.popularVotes - a.popularVotes;
  });

  return scored.map((item, idx) => {
    const rank = idx + 1;
    let awardTier: ContestAwardTier = 'ผู้เข้าร่วมประกวด';
    if (rank === 1) awardTier = 'รางวัลชนะเลิศ';
    else if (rank === 2) awardTier = 'รางวัลรองชนะเลิศอันดับ 1';
    else if (rank === 3) awardTier = 'รางวัลรองชนะเลิศอันดับ 2';
    else if (rank <= 6) awardTier = 'รางวัลชมเชย';

    return {
      ...item,
      rank,
      awardTier,
    };
  });
}

// ---------------------------------------------------------------------------
// 5. Overall Project 2570 Report Synthesizer (Activities 1–4 + Final Report)
// ---------------------------------------------------------------------------
export interface Project2570KpiSummary {
  totalStudentsAssessed: number;
  passedStudentsCount: number;
  passedStudentsPercent: number;
  meets85PassTarget: boolean;
  computationalThinkingAvg4: number;
  computationalThinkingGoodPercent: number;
  meetsCtGoodTarget: boolean;
  hoursSummary: PracticeHoursSummary;
  behaviorSummary: BehaviorSummary;
  satisfactionSummary: SatisfactionSummary;
  contestEntriesCount: number;
  examAttemptsCount: number;
  avgExamPercent: number;
  overallPassedKpiCount: number;
  totalKpiCount: number;
}

export function computeProject2570Summary(params: {
  roster: PorPor5StudentRecord[];
  examHistory: LocalExamAttemptRecord[];
  sessions: PracticeSessionRecord[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  contestEntries: RankedContestEntry[];
}): Project2570KpiSummary {
  const { roster, examHistory, sessions, behaviorRecords, surveys, contestEntries } = params;

  const totalStudentsAssessed = roster.length;
  const passedStudentsCount = roster.filter((r) =>
    r.status ? r.status === 'ผ่านเกณฑ์' : r.totalScore >= 50
  ).length;
  const passedStudentsPercent =
    totalStudentsAssessed > 0 ? Math.round((passedStudentsCount / totalStudentsAssessed) * 100) : 0;

  const ctAvg4 =
    totalStudentsAssessed > 0
      ? Number(
          (
            roster.reduce((acc, r) => acc + (Number(r.indicator1) || 0), 0) /
            totalStudentsAssessed
          ).toFixed(2)
        )
      : 0;
  const ctGoodCount = roster.filter((r) => (Number(r.indicator1) || 0) >= 3).length;
  const ctGoodPercent =
    totalStudentsAssessed > 0 ? Math.round((ctGoodCount / totalStudentsAssessed) * 100) : 0;

  const hoursSummary = computePracticeHoursSummary(sessions);
  const behaviorSummary = computeBehaviorSummary(behaviorRecords);
  const satisfactionSummary = computeSatisfactionSummary(surveys);

  const avgExamPercent =
    examHistory.length > 0
      ? Math.round(examHistory.reduce((acc, e) => acc + (Number(e.percent) || 0), 0) / examHistory.length)
      : 0;

  const meets85PassTarget =
    totalStudentsAssessed > 0
      ? passedStudentsPercent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent
      : false;
  const meetsCtGoodTarget = totalStudentsAssessed > 0 && ctAvg4 >= 3.0;

  const kpiChecks = [
    meets85PassTarget,
    hoursSummary.meets40HourCompleted,
    meetsCtGoodTarget,
    behaviorSummary.count > 0 && behaviorSummary.passGoodPercent >= 85,
    satisfactionSummary.meetsGoodTarget,
  ];

  return {
    totalStudentsAssessed,
    passedStudentsCount,
    passedStudentsPercent,
    meets85PassTarget,
    computationalThinkingAvg4: ctAvg4,
    computationalThinkingGoodPercent: ctGoodPercent,
    meetsCtGoodTarget,
    hoursSummary,
    behaviorSummary,
    satisfactionSummary,
    contestEntriesCount: contestEntries.length,
    examAttemptsCount: examHistory.length,
    avgExamPercent,
    overallPassedKpiCount: kpiChecks.filter(Boolean).length,
    totalKpiCount: kpiChecks.length,
  };
}

// ---------------------------------------------------------------------------
// LocalStorage Persistence Helpers (Instant Offline-First State)
// ---------------------------------------------------------------------------
export interface Project2570LocalState {
  sessions: PracticeSessionRecord[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  contestRubrics: Record<string, ContestJudgeRubric>;
  contestExtraVotes: Record<string, number>;
  votedProjectIds: string[];
  budgetSpentByActivity: Record<ProjectActivityNo, number>;
  autoSyncHours?: boolean;
}

const STORAGE_KEY = 'coderkids_project_2570_hub_v2';

export function getDefaultProject2570State(): Project2570LocalState {
  return {
    sessions: INITIAL_PRACTICE_SESSIONS_2570.map((s) => ({
      ...s,
      status: 'planned' as const,
      participantCount: 0,
      notes: '',
    })),
    behaviorRecords: [],
    surveys: [],
    contestRubrics: {},
    contestExtraVotes: {},
    votedProjectIds: [],
    budgetSpentByActivity: { 1: 0, 2: 0, 3: 0, 4: 0 },
    autoSyncHours: true,
  };
}

export function loadProject2570LocalState(): Project2570LocalState {
  const fallback = getDefaultProject2570State();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const loadedSessions: PracticeSessionRecord[] =
      Array.isArray(parsed.sessions) && parsed.sessions.length > 0 ? parsed.sessions : fallback.sessions;
    const allUntouched = loadedSessions.every(
      (s) => s.status === 'planned' && (Number(s.participantCount) || 0) === 0
    );
    return {
      sessions: loadedSessions,
      behaviorRecords: Array.isArray(parsed.behaviorRecords) ? parsed.behaviorRecords : fallback.behaviorRecords,
      surveys: Array.isArray(parsed.surveys) ? parsed.surveys : fallback.surveys,
      contestRubrics:
        parsed.contestRubrics && typeof parsed.contestRubrics === 'object'
          ? parsed.contestRubrics
          : fallback.contestRubrics,
      contestExtraVotes:
        parsed.contestExtraVotes && typeof parsed.contestExtraVotes === 'object'
          ? parsed.contestExtraVotes
          : fallback.contestExtraVotes,
      votedProjectIds: Array.isArray(parsed.votedProjectIds) ? parsed.votedProjectIds : [],
      budgetSpentByActivity:
        parsed.budgetSpentByActivity && typeof parsed.budgetSpentByActivity === 'object'
          ? {
              1: Number(parsed.budgetSpentByActivity[1] ?? 0),
              2: Number(parsed.budgetSpentByActivity[2] ?? 0),
              3: Number(parsed.budgetSpentByActivity[3] ?? 0),
              4: Number(parsed.budgetSpentByActivity[4] ?? 0),
            }
          : fallback.budgetSpentByActivity,
      autoSyncHours: typeof parsed.autoSyncHours === 'boolean' ? parsed.autoSyncHours : allUntouched,
    };
  } catch {
    return fallback;
  }
}

export function saveProject2570LocalState(state: Project2570LocalState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota errors
  }
}
