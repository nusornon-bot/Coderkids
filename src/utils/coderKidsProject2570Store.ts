import type { ShowcaseProject } from '../types/index.ts';
import type { PorPor5StudentRecord } from './porPor5SyncStore.ts';
import type { LocalExamAttemptRecord } from './examHistoryStore.ts';
import type { CloudProject2570ResourceLog } from '../services/firestoreService.ts';
import { getDigitalResourceTitle } from './digitalResourceTracker.ts';
import {
  CURRICULUM_GRADE_ORDER,
  getGradeRequirementLabel,
  getModuleMissionStats,
  normalizeCurriculumGrade,
  type CurriculumGradeLevel,
} from './missionNavigation.ts';

const SAMPLE_SHOWCASE_PROJECT_IDS = new Set([
  'proj_1',
  'proj_2',
  'proj_3',
  'proj_4',
  'proj_5',
  'proj_6',
]);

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
  quickLaunchTabs: Array<{
    label: string;
    labelByGrade?: Partial<Record<CurriculumGradeLevel, string>>;
    tab: string;
    subSection?: string;
    subSectionByGrade?: Partial<Record<CurriculumGradeLevel, string>>;
    resourceId: string;
    minGrade?: CurriculumGradeLevel;
  }>;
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
  duration: 'ตุลาคม 2569 – กันยายน 2570',
  school: 'โรงเรียนอนุบาลนราธิวาส',
  division: 'ฝ่ายบริหารงานวิชาการ',
  projectType: 'ต่อเนื่อง',
  responsiblePerson: 'นายนุสรณ์ อ่อนทอง และคณะ',
  targetGroup: 'ผู้เรียนระดับประถมศึกษา (ป.4 – ป.6)',
  totalBudgetBaht: 10000,
  targetPassPercent: 85,
  targetHours: 40,
  policies: [
    'มาตรฐานที่ 1 ตัวชี้วัดที่ 1.1 (4) มีความสามารถในการใช้เทคโนโลยีสารสนเทศและการสื่อสาร',
    'กลยุทธ์ สพป. ข้อที่ 2 ข้อ 2.3 (4) ร้อยละของผู้เรียนได้รับการพัฒนาให้มีสมรรถนะและทักษะที่จำเป็นแห่งอนาคต',
    'กลยุทธ์สถานศึกษา ข้อที่ 1 ตัวชี้วัด 1.11 – 1.14',
  ],
  objectives: [
    '2.1 เพื่อพัฒนาผู้เรียนให้มีความสามารถในการคิดเชิงคำนวณและใช้โปรแกรมคอมพิวเตอร์อย่างง่ายเพื่อแก้ปัญหาในชีวิตประจำวันและในการเรียนรู้อย่างเป็นระบบ',
    '2.2 เพื่อส่งเสริมให้ผู้เรียนใช้เทคโนโลยีสารสนเทศในการสืบค้น รวบรวม และนำเสนอข้อมูลได้อย่างมีประสิทธิภาพและสร้างสรรค์',
    '2.3 เพื่อปลูกฝังการใช้งานเทคโนโลยีอย่างมีจริยธรรม ปลอดภัย และรู้เท่าทันสื่อ รวมถึงการเคารพสิทธิในทรัพย์สินทางปัญญา',
    '2.4 เพื่อส่งเสริมให้ผู้เรียนสามารถเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียนได้อย่างทั่วถึงและเกิดประโยชน์สูงสุดในการเรียนรู้',
  ],
  quantitativeTargets: [
    '3.1 ผู้เรียนร้อยละ 85 ได้รับการพัฒนาทักษะการเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหาในชีวิตประจำวันและในการเรียนรู้ได้อย่างเป็นระบบ',
    '3.2 ผู้เรียนร้อยละ 85 ได้รับส่งเสริมการใช้เทคโนโลยีเพื่อการสืบค้นและนำเสนอข้อมูล',
    '3.3 ผู้เรียนร้อยละ 85 ได้รับการปลูกฝังการใช้งานเทคโนโลยีอย่างมีจริยธรรมและปลอดภัย',
    '3.4 ผู้เรียนร้อยละ 85 สามารถเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน',
  ],
  qualitativeTargets: [
    '3.5 ผู้เรียนมีความสามารถในการคิดเชิงคำนวณและเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหาในชีวิตประจำวันและในการเรียนรู้ได้อย่างเป็นระบบ',
    '3.6 ผู้เรียนสามารถใช้เทคโนโลยีสารสนเทศในการสืบค้น รวบรวม และนำเสนอข้อมูลได้อย่างมีประสิทธิภาพและสร้างสรรค์',
    '3.7 ผู้เรียนมีความตระหนักรู้และปฏิบัติตนในการใช้งานเทคโนโลยีดิจิทัลอย่างมีจริยธรรม ปลอดภัย และเคารพสิทธิในทรัพย์สินทางปัญญา',
    '3.8 ผู้เรียนสามารถเข้าถึงและใช้ประโยชน์จากแหล่งเรียนรู้ดิจิทัลของโรงเรียนในการพัฒนาตนเองและต่อยอดการเรียนรู้ได้อย่างเต็มศักยภาพ',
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
      objectiveSummary:
        'ปลูกฝังจริยธรรมดิจิทัล ความปลอดภัยทางไซเบอร์ PDPA สิทธิในทรัพย์สินทางปัญญา และแนะนำการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียนอย่างปลอดภัย',
      linkedAppModules: [
        'โมดูล 1 ความปลอดภัยดิจิทัล & PDPA',
        'คลังแหล่งเรียนรู้ดิจิทัล & แล็บสืบค้นข้อมูล',
        'ศูนย์ทักษะพลเมืองดิจิทัล 8 ภารกิจ',
      ],
      quickLaunchTabs: [
        {
          label: 'เข้าห้องเรียน ICT ปลอดภัย',
          tab: 'safety',
          subSectionByGrade: { 'ป.4': 'pdpaLab' },
          resourceId: 'module_1_safety',
        },
        { label: 'คลังสื่อ e-Book ดิจิทัล', tab: 'digitalLibrary', resourceId: 'digital_library_ebook' },
        {
          label: 'แล็บสืบค้นข้อมูลปลอดภัย',
          tab: 'safety',
          subSection: 'searchLab',
          resourceId: 'internet_search_lab',
          minGrade: 'ป.6',
        },
      ],
    },
    {
      activityNo: 2,
      code: 'ACT-2',
      title: 'กิจกรรมที่ 2 กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
      shortTitle: 'คิดอย่างนักโค้ดดิ้ง',
      period: 'ม.ค. – ก.พ. 2570',
      budgetBaht: 3000,
      targetHours: 10,
      deliverableNumbers: 'ผลผลิตข้อ 6 – 7',
      deliverablesText: [
        '6. ชุดฝึกทักษะการคิดเชิงคำนวณและใบงาน',
        '7. รายงานผลกิจกรรมที่ 2 กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
      ],
      objectiveSummary:
        'จัดเวิร์กช็อปฝึกการแก้ปัญหาอย่างเป็นระบบตามหลักการคิดเชิงคำนวณ (Computational Thinking) และการเขียนผังงานเบื้องต้นผ่านแหล่งเรียนรู้ดิจิทัลของโรงเรียน',
      linkedAppModules: [
        'โมดูล 2 การคิดเชิงคำนวณ 4 เสาหลัก',
        'ห้องปฏิบัติการผังงาน Flowchart (ป.5+)',
        'ใบงาน Unplugged & แนวข้อสอบ Bebras',
      ],
      quickLaunchTabs: [
        {
          label: 'ฝึกการคิดเชิงคำนวณ & ผังงาน',
          labelByGrade: { 'ป.4': 'ฝึก 4 เสาหลัก & เขาวงกต (ป.4)' },
          tab: 'thinking',
          subSectionByGrade: { 'ป.4': 'pillars', 'ป.5': 'flowchart', 'ป.6': 'flowchart' },
          resourceId: 'module_2_thinking',
        },
        { label: 'คลังสื่อ e-Book ดิจิทัล', tab: 'digitalLibrary', resourceId: 'digital_library_ebook' },
      ],
    },
    {
      activityNo: 3,
      code: 'ACT-3',
      title: 'กิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
      shortTitle: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว',
      period: 'พ.ค. – ก.ค. 2570',
      budgetBaht: 2000,
      targetHours: 16,
      deliverableNumbers: 'ผลผลิตข้อ 8 – 11',
      deliverablesText: [
        '8. ตารางฝึกปฏิบัติการเขียนโปรแกรม',
        '9. สถิติ/ทะเบียนบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน',
        '10. ผลงานการเขียนโปรแกรมเบื้องต้นของผู้เรียน',
        '11. รายงานผลกิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
      ],
      objectiveSummary:
        'จัดตารางฝึกปฏิบัติ Block-based Coding ให้ผู้เรียนเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียนและลงมือสร้างชิ้นงานโปรแกรมแก้ปัญหาในชีวิตประจำวัน',
      linkedAppModules: [
        'โมดูล 3 Scratch Studio (ป.4+) & Micro:bit (ป.5+) & Debug Lab (ป.6)',
        'ทะเบียนบันทึกการใช้แหล่งเรียนรู้ดิจิทัล',
        'แบบประเมินชิ้นงานเขียนโปรแกรมเบื้องต้น',
      ],
      quickLaunchTabs: [
        {
          label: 'เข้า Scratch & Micro:bit Lab',
          labelByGrade: { 'ป.4': 'เข้า Scratch Studio (ป.4)' },
          tab: 'codingLab',
          subSectionByGrade: { 'ป.4': 'scratch', 'ป.5': 'microbit' },
          resourceId: 'module_3_coding',
        },
        { label: 'ห้องแล็บฮาร์ดแวร์ 3 มิติ', tab: 'digitalLibrary', subSection: '3d', resourceId: 'digital_library_3d' },
      ],
    },
    {
      activityNo: 4,
      code: 'ACT-4',
      title: 'กิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
      shortTitle: 'สุดยอดนักสร้างสรรค์ดิจิทัล',
      period: 'ส.ค. 2570',
      budgetBaht: 2000,
      targetHours: 8,
      deliverableNumbers: 'ผลผลิตข้อ 12 – 13',
      deliverablesText: [
        '12. ผลงานสร้างสรรค์ดิจิทัลของผู้เรียน',
        '13. รายงานผลกิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
      ],
      objectiveSummary:
        'จัดประกวดและนำเสนอโครงงานดิจิทัลโดยใช้เทคโนโลยีสืบค้นและนำเสนอข้อมูล ประเมินผลงานตามเกณฑ์ Rubric และมอบเกียรติบัตรยกย่องเชิดชูเกียรติ',
      linkedAppModules: [
        'โมดูล 4 Showcase Gallery & บันทึกประจำวัน (ป.4+) / วิเคราะห์ข้อมูล (ป.5+)',
        'เวทีประกวดสุดยอดนักสร้างสรรค์ดิจิทัล',
        'ระบบออกเกียรติบัตรยกย่องเชิดชูเกียรติ',
      ],
      quickLaunchTabs: [
        { label: 'เปิด Showcase Gallery', tab: 'showcase', subSection: 'gallery', resourceId: 'module_4_showcase' },
        {
          label: 'แล็บวิเคราะห์และนำเสนอข้อมูล',
          tab: 'showcase',
          subSection: 'dataLab',
          resourceId: 'data_processing_lab',
          minGrade: 'ป.5',
        },
      ],
    },
  ] as ProjectActivityMeta[],
  signatories: [
    {
      roleLabel: 'ผู้เสนอโครงการ',
      name: 'นายนุสรณ์ อ่อนทอง',
      position: 'ครูโรงเรียนอนุบาลนราธิวาส',
      group: 'proposer',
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
    '3. สื่อการเรียนรู้ อุปกรณ์ และแหล่งเรียนรู้ดิจิทัลที่พร้อมใช้งาน',
    '4. สื่อการเรียนรู้และใบกิจกรรมเรื่องความปลอดภัยทางไซเบอร์',
    '5. รายงานผลกิจกรรมที่ 1 กิจกรรม "ห้องเรียน ICT ปลอดภัย"',
    '6. ชุดฝึกทักษะการคิดเชิงคำนวณและใบงาน',
    '7. รายงานผลกิจกรรมที่ 2 กิจกรรมเวิร์กช็อป "คิดอย่างนักโค้ดดิ้ง"',
    '8. ตารางฝึกปฏิบัติการเขียนโปรแกรม',
    '9. สถิติ/ทะเบียนบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน',
    '10. ผลงานการเขียนโปรแกรมเบื้องต้นของผู้เรียน',
    '11. รายงานผลกิจกรรมที่ 3 กิจกรรม "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว"',
    '12. ผลงานสร้างสรรค์ดิจิทัลของผู้เรียน',
    '13. รายงานผลกิจกรรมที่ 4 กิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
    '14. รายงานผลการดำเนินงานโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
  ],
};

// ---------------------------------------------------------------------------
// 1. Practice Schedule & 40-Hour Attendance Tracker
// ---------------------------------------------------------------------------
export function getActivityQuickLaunchTabsForGrade(
  activity: ProjectActivityMeta,
  gradeLevel?: CurriculumGradeLevel,
  includeAllForTeacher = false
): Array<{
  label: string;
  tab: string;
  subSection?: string;
  resourceId: string;
  minGrade?: CurriculumGradeLevel;
}> {
  const effectiveGrade = gradeLevel;
  const filtered =
    !effectiveGrade || includeAllForTeacher
      ? activity.quickLaunchTabs
      : activity.quickLaunchTabs.filter(
          (ql) =>
            !ql.minGrade ||
            CURRICULUM_GRADE_ORDER[ql.minGrade] <= CURRICULUM_GRADE_ORDER[effectiveGrade]
        );

  const mapped = filtered.map((ql) => ({
    label: (effectiveGrade && ql.labelByGrade?.[effectiveGrade]) || ql.label,
    tab: ql.tab,
    subSection:
      (effectiveGrade && ql.subSectionByGrade?.[effectiveGrade]) || ql.subSection,
    resourceId: ql.resourceId,
    minGrade: ql.minGrade,
  }));

  if (
    activity.activityNo === 4 &&
    effectiveGrade === 'ป.4' &&
    !includeAllForTeacher &&
    !mapped.some((m) => m.subSection === 'dailyJournal')
  ) {
    mapped.push({
      label: 'บันทึกประจำวัน (ป.4)',
      tab: 'showcase',
      subSection: 'dailyJournal',
      resourceId: 'module_4_showcase',
      minGrade: 'ป.4',
    });
  }

  return mapped;
}

export interface PracticeSessionRecord {
  id: string;
  activityNo: ProjectActivityNo;
  weekLabel: string;
  dateText: string;
  title: string;
  gradeTarget: 'ป.4' | 'ป.5' | 'ป.6' | 'ป.5–ป.6' | 'ป.4–ป.6';
  hours: number;
  participantCount: number;
  targetParticipants: number;
  status: 'completed' | 'in_progress' | 'planned';
  instructor: string;
  deliverableRef: string;
  notes: string;
  isAutoGenerated?: boolean;
}

export const INITIAL_PRACTICE_SESSIONS_2570: PracticeSessionRecord[] = [
  {
    id: 'ps_01',
    activityNo: 1,
    weekLabel: 'ครั้งที่ 1',
    dateText: 'พ.ย. 2569',
    title: 'ปฐมนิเทศห้องเรียน ICT ปลอดภัย, แนะนำการใช้แหล่งเรียนรู้ดิจิทัล, PDPA Lab และรหัสผ่าน',
    gradeTarget: 'ป.4–ป.6',
    hours: 4,
    participantCount: 118,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง',
    deliverableRef: 'ผลผลิตข้อ 4',
    notes: 'แนะนำการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลอย่างปลอดภัย ผ่าน PDPA Lab, เกมจำแนกข้อมูล และ Password Lab (พื้นฐาน ป.4+)',
  },
  {
    id: 'ps_02',
    activityNo: 1,
    weekLabel: 'ครั้งที่ 2',
    dateText: 'ธ.ค. 2569',
    title: 'มารยาทดิจิทัล (ป.5+), สืบค้นข้อมูลขั้นสูง, PDPA Consent และพลเมืองดิจิทัล 8 ภารกิจ (ป.6)',
    gradeTarget: 'ป.5–ป.6',
    hours: 4,
    participantCount: 116,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 4–5',
    notes: 'ต่อยอดมารยาทไซเบอร์สำหรับ ป.5+ และพลเมืองดิจิทัล/รู้เท่าทันสื่อสำหรับ ป.6 พร้อมประเมินพฤติกรรม',
  },
  {
    id: 'ps_03',
    activityNo: 2,
    weekLabel: 'ครั้งที่ 3',
    dateText: 'ม.ค. 2570',
    title: 'เวิร์กช็อปคิดอย่างนักโค้ดดิ้ง: 4 เสาหลัก CT และเกมอัลกอริทึมเขาวงกต 5 ด่าน',
    gradeTarget: 'ป.4–ป.6',
    hours: 5,
    participantCount: 115,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 6',
    notes: 'ฝึกแยกย่อยปัญหา หารูปแบบ คิดเชิงนามธรรม และแก้โจทย์ Unplugged / Bebras (พื้นฐาน ป.4+)',
  },
  {
    id: 'ps_04',
    activityNo: 2,
    weekLabel: 'ครั้งที่ 4',
    dateText: 'ก.พ. 2570',
    title: 'ออกแบบอัลกอริทึม โครงสร้างควบคุม, Flowchart (ป.5+) และตรรกะ OX/Sudoku/สตอรีบอร์ด (ป.6)',
    gradeTarget: 'ป.5–ป.6',
    hours: 5,
    participantCount: 117,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 6–7',
    notes: 'นักเรียนสร้างผังงานแบบลำดับ ทางเลือก ทำซ้ำ (ป.5+) และฝึกตรรกะเชิงลึก/สตอรีบอร์ดโต้ตอบ (ป.6)',
  },
  {
    id: 'ps_05',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 5',
    dateText: 'พ.ค. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (1): Block-based Coding ด้วย Scratch Visual Studio',
    gradeTarget: 'ป.4–ป.6',
    hours: 4,
    participantCount: 116,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 8–9',
    notes: 'บันทึกการเข้าใช้แหล่งเรียนรู้ดิจิทัลและฝึกเขียนบล็อกคำสั่งควบคุมการเคลื่อนไหวใน Scratch (พื้นฐาน ป.4+)',
  },
  {
    id: 'ps_06',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 6',
    dateText: 'มิ.ย. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (2): คลังโจทย์ตัวอย่างโค้ด (ป.5+) และ Debug Lab แก้บั๊กโค้ด (ป.6)',
    gradeTarget: 'ป.5–ป.6',
    hours: 6,
    participantCount: 119,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 8–10',
    notes: 'ต่อยอดโจทย์ตัวแปร/เงื่อนไข (ป.5+) และการตรวจสอบแก้จุดผิดพลาด Debug Lab (ป.6) เพื่อสร้างชิ้นงานแก้ปัญหา',
  },
  {
    id: 'ps_07',
    activityNo: 3,
    weekLabel: 'ครั้งที่ 7',
    dateText: 'ก.ค. 2570',
    title: 'ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว (3): บอร์ดสมองกล Micro:bit V2 และ Music Lab (ป.5+)',
    gradeTarget: 'ป.5–ป.6',
    hours: 6,
    participantCount: 114,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 9–11',
    notes: 'สร้างต้นแบบเครื่องวัดอุณหภูมิ/เสียงดนตรี Micro:bit และประเมินชิ้นงานเขียนโปรแกรมเบื้องต้น',
  },
  {
    id: 'ps_08',
    activityNo: 4,
    weekLabel: 'ครั้งที่ 8',
    dateText: 'ส.ค. 2570',
    title: 'สุดยอดนักสร้างสรรค์ดิจิทัล: Showcase & บันทึกประจำวัน (ป.4+), แล็บข้อมูล (ป.5+) และสะท้อนคิด 3-2-1 (ป.6)',
    gradeTarget: 'ป.4–ป.6',
    hours: 8,
    participantCount: 118,
    targetParticipants: 120,
    status: 'completed',
    instructor: 'นายนุสรณ์ อ่อนทอง และคณะ',
    deliverableRef: 'ผลผลิตข้อ 12–13',
    notes: 'ตัดสินคะแนนโครงงานตามเกณฑ์ Rubric + Popular Vote พร้อมมอบเกียรติบัตรแยกตามระดับชั้น ป.4 / ป.5 / ป.6 และรางวัลโครงการ 2570',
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
  plannedCompletionPercent: number;
  avgAttendancePercent: number;
  conductedAvgAttendancePercent: number;
  totalSessions: number;
  completedSessions: number;
  inProgressSessions: number;
  byActivity: Record<
    ProjectActivityNo,
    {
      plannedHours: number;
      completedHours: number;
      sessionsCount: number;
      avgAttendancePercent: number;
      conductedAvgAttendancePercent: number;
    }
  >;
}

export function computePracticeHoursSummary(
  sessions: PracticeSessionRecord[]
): PracticeHoursSummary {
  const byActivity: PracticeHoursSummary['byActivity'] = {
    1: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0, conductedAvgAttendancePercent: 0 },
    2: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0, conductedAvgAttendancePercent: 0 },
    3: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0, conductedAvgAttendancePercent: 0 },
    4: { plannedHours: 0, completedHours: 0, sessionsCount: 0, avgAttendancePercent: 0, conductedAvgAttendancePercent: 0 },
  };

  let totalPlannedHours = 0;
  let totalCompletedHours = 0;
  let inProgressHours = 0;
  let completedSessions = 0;
  let inProgressSessions = 0;
  let attendanceRatioSum = 0;
  let attendanceCount = 0;
  let conductedRatioSum = 0;
  let conductedCount = 0;

  const actAttSum: Record<ProjectActivityNo, { sum: number; count: number; condSum: number; condCount: number }> = {
    1: { sum: 0, count: 0, condSum: 0, condCount: 0 },
    2: { sum: 0, count: 0, condSum: 0, condCount: 0 },
    3: { sum: 0, count: 0, condSum: 0, condCount: 0 },
    4: { sum: 0, count: 0, condSum: 0, condCount: 0 },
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
      inProgressSessions += 1;
    }
    if (s.targetParticipants > 0) {
      const ratio = Math.min(100, Math.round((Math.max(0, s.participantCount) / s.targetParticipants) * 100));
      attendanceRatioSum += ratio;
      attendanceCount += 1;
      actAttSum[s.activityNo].sum += ratio;
      actAttSum[s.activityNo].count += 1;
      if (s.status !== 'planned' || s.participantCount > 0) {
        conductedRatioSum += ratio;
        conductedCount += 1;
        actAttSum[s.activityNo].condSum += ratio;
        actAttSum[s.activityNo].condCount += 1;
      }
    }
  }

  ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((k) => {
    const a = actAttSum[k];
    byActivity[k].avgAttendancePercent = a.count > 0 ? Math.round(a.sum / a.count) : 0;
    byActivity[k].conductedAvgAttendancePercent = a.condCount > 0 ? Math.round(a.condSum / a.condCount) : 0;
  });

  const targetHours = CODER_KIDS_PROJECT_2570_META.targetHours;
  const progressPercent = Math.min(100, Math.round((totalCompletedHours / targetHours) * 100));
  const plannedCompletionPercent =
    totalPlannedHours > 0 ? Math.min(100, Math.round((totalCompletedHours / totalPlannedHours) * 100)) : 0;

  return {
    totalPlannedHours,
    totalCompletedHours,
    inProgressHours,
    targetHours,
    meets40HourPlanned: totalPlannedHours >= targetHours,
    meets40HourCompleted: totalCompletedHours >= targetHours,
    progressPercent,
    plannedCompletionPercent,
    avgAttendancePercent: attendanceCount > 0 ? Math.round(attendanceRatioSum / attendanceCount) : 0,
    conductedAvgAttendancePercent: conductedCount > 0 ? Math.round(conductedRatioSum / conductedCount) : 0,
    totalSessions: sessions.length,
    completedSessions,
    inProgressSessions,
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
  subMissionCompleted?: number;
  subMissionTotal?: number;
  subMissionPercent?: number;
}

export interface AutoPracticeCalcResult {
  sessions: PracticeSessionRecord[];
  totalRealStudents: number;
  byActivity: Record<ProjectActivityNo, AutoPracticeActivityBreakdown>;
}

/**
 * Automatically computes real participant counts, target participants (from real PorPor5 roster),
 * and completion statuses for all practice sessions based on real synced student data:
 * - Activity 1 (ICT ปลอดภัย): Module 1 / PDPA scores (pdpaScore, indicator4) & Activity 1 behavior evals
 * - Activity 2 (คิดอย่างนักโค้ดดิ้ง): Module 2 / CT Logic scores (logicScore, indicator1), exams & evals
 * - Activity 3 (ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว): Module 3 / Coding Lab scores (codingScore, indicator2), coding artifacts & evals
 * - Activity 4 (สุดยอดนักสร้างสรรค์ดิจิทัล): Module 4 / Showcase scores (showcaseScore, indicator3), submitted projects & surveys
 */
export function autoComputePracticeSessionsFromData(params: {
  sessions: PracticeSessionRecord[];
  roster: PorPor5StudentRecord[];
  projects: ShowcaseProject[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  examHistory: LocalExamAttemptRecord[];
  codingArtifactEvals?: CodingArtifactEvalRecord[];
}): AutoPracticeCalcResult {
  const {
    sessions,
    roster,
    projects,
    behaviorRecords,
    surveys,
    examHistory,
    codingArtifactEvals = [],
  } = params;

  const studentKey = (name?: string, fallbackId?: string) =>
    normalizeStudentNameForMatch(name || '') || (fallbackId || '').trim().toLowerCase();

  const rosterKeys = new Set<string>();
  for (const r of roster) {
    const k = studentKey(r.name, r.id);
    if (k) rosterKeys.add(k);
  }
  const totalRealStudents = rosterKeys.size;

  const behaviorKeysByAct = (actNo: ProjectActivityNo, passedOnly = false) => {
    const set = new Set<string>();
    for (const b of behaviorRecords) {
      if (b.activityNo !== actNo) continue;
      if (passedOnly && !evaluateBehaviorRecord(b).passedGoodOrAbove) continue;
      const k = studentKey(b.studentName, b.ownerId || b.id);
      if (k) set.add(k);
    }
    return set;
  };

  // Activity 1: PDPA / Digital Citizenship (Module 1 & Indicator 4)
  const act1ActiveSet = new Set<string>();
  const act1CompletedSet = new Set<string>();
  let act1ActiveRosterCount = 0;
  for (const s of roster) {
    const k = studentKey(s.name, s.id);
    if (!k) continue;
    const isCompleted = Boolean(s.completedModules?.safety) || (Number(s.pdpaScore) || 0) >= 12 || (Number(s.indicator4) || 0) >= 3;
    const isActive = isCompleted || (Number(s.pdpaScore) || 0) > 0 || (Number(s.indicator4) || 0) >= 2;
    if (isActive) {
      act1ActiveSet.add(k);
      act1ActiveRosterCount += 1;
    }
    if (isCompleted) act1CompletedSet.add(k);
  }
  const act1BehaviorSet = behaviorKeysByAct(1);
  act1BehaviorSet.forEach((k) => act1ActiveSet.add(k));
  behaviorKeysByAct(1, true).forEach((k) => act1CompletedSet.add(k));

  // Activity 2: Computational Thinking & Flowchart (Module 2 & Indicator 1)
  const act2ActiveSet = new Set<string>();
  const act2CompletedSet = new Set<string>();
  let act2ActiveRosterCount = 0;
  let rosterExamCount = 0;
  for (const s of roster) {
    const k = studentKey(s.name, s.id);
    if (!k) continue;
    const hasRosterExam = Boolean(s.examAttempts && s.examAttempts.length > 0);
    if (hasRosterExam) rosterExamCount += s.examAttempts!.length;
    const isCompleted = Boolean(s.completedModules?.thinking) || (Number(s.logicScore) || 0) >= 12 || (Number(s.indicator1) || 0) >= 3;
    const isActive = isCompleted || (Number(s.logicScore) || 0) > 0 || (Number(s.indicator1) || 0) >= 2 || hasRosterExam;
    if (isActive) {
      act2ActiveSet.add(k);
      act2ActiveRosterCount += 1;
    }
    if (isCompleted) act2CompletedSet.add(k);
  }
  const act2BehaviorSet = behaviorKeysByAct(2);
  act2BehaviorSet.forEach((k) => act2ActiveSet.add(k));
  behaviorKeysByAct(2, true).forEach((k) => act2CompletedSet.add(k));
  if (roster.length === 0 && examHistory.length > 0 && act2ActiveSet.size === 0) {
    act2ActiveSet.add('local_exam_learner');
  }

  // Activity 3: Coding Lab Scratch / Micro:bit (Module 3 & Indicator 2 & Deliverable #10 Coding Artifacts)
  const act3ActiveSet = new Set<string>();
  const act3CompletedSet = new Set<string>();
  let act3ActiveRosterCount = 0;
  for (const s of roster) {
    const k = studentKey(s.name, s.id);
    if (!k) continue;
    const isCompleted = Boolean(s.completedModules?.codingLab) || (Number(s.codingScore) || 0) >= 15 || (Number(s.indicator2) || 0) >= 3;
    const isActive = isCompleted || (Number(s.codingScore) || 0) > 0 || (Number(s.indicator2) || 0) >= 2;
    if (isActive) {
      act3ActiveSet.add(k);
      act3ActiveRosterCount += 1;
    }
    if (isCompleted) act3CompletedSet.add(k);
  }
  const act3BehaviorSet = behaviorKeysByAct(3);
  act3BehaviorSet.forEach((k) => act3ActiveSet.add(k));
  behaviorKeysByAct(3, true).forEach((k) => act3CompletedSet.add(k));
  const act3ArtifactSet = new Set<string>();
  for (const art of codingArtifactEvals) {
    const k = studentKey(art.studentName, art.id);
    if (!k) continue;
    act3ArtifactSet.add(k);
    act3ActiveSet.add(k);
    if (evaluateCodingArtifact(art).passed) {
      act3CompletedSet.add(k);
    }
  }

  // Activity 4: Digital Creator Showcase / Contest / Survey (Module 4 & Indicator 3)
  const act4ActiveSet = new Set<string>();
  const act4CompletedSet = new Set<string>();
  let act4ActiveRosterCount = 0;
  for (const s of roster) {
    const k = studentKey(s.name, s.id);
    if (!k) continue;
    const isCompleted = Boolean(s.completedModules?.showcase) || (Number(s.showcaseScore) || 0) >= 10 || (Number(s.indicator3) || 0) >= 3;
    const isActive = isCompleted || (Number(s.showcaseScore) || 0) > 0 || (Number(s.indicator3) || 0) >= 2;
    if (isActive) {
      act4ActiveSet.add(k);
      act4ActiveRosterCount += 1;
    }
    if (isCompleted) act4CompletedSet.add(k);
  }
  const projectAuthorsSet = new Set<string>();
  for (const p of projects) {
    const k = studentKey(p.studentName, p.id);
    if (!k) continue;
    // Do not let built-in demo sample showcase projects (proj_1..proj_6) inflate real student counts
    if (SAMPLE_SHOWCASE_PROJECT_IDS.has(p.id) && !rosterKeys.has(k)) continue;
    projectAuthorsSet.add(k);
    act4ActiveSet.add(k);
    act4CompletedSet.add(k);
  }
  const surveyRespondentsSet = new Set<string>();
  for (const sv of surveys) {
    const k = studentKey(sv.respondentName, sv.ownerId || sv.id);
    if (!k) continue;
    surveyRespondentsSet.add(k);
    act4ActiveSet.add(k);
  }
  const act4BehaviorSet = behaviorKeysByAct(4);
  act4BehaviorSet.forEach((k) => act4ActiveSet.add(k));
  behaviorKeysByAct(4, true).forEach((k) => act4CompletedSet.add(k));

  const rawByAct: Record<
    ProjectActivityNo,
    { activeSet: Set<string>; completedSet: Set<string>; sourceSummary: string }
  > = {
    1: {
      activeSet: act1ActiveSet,
      completedSet: act1CompletedSet,
      sourceSummary: `โมดูล 1 PDPA/ตัวชี้วัด 4 (${act1ActiveRosterCount} คน) · ประเมินพฤติกรรม (${act1BehaviorSet.size} คน)`,
    },
    2: {
      activeSet: act2ActiveSet,
      completedSet: act2CompletedSet,
      sourceSummary: `โมดูล 2 การคิดเชิงคำนวณ/ตัวชี้วัด 1 (${act2ActiveRosterCount} คน) · ผลสอบผู้เรียน (${rosterExamCount || examHistory.length} ครั้ง)`,
    },
    3: {
      activeSet: act3ActiveSet,
      completedSet: act3CompletedSet,
      sourceSummary: `โมดูล 3 Coding Lab/ตัวชี้วัด 2 (${act3ActiveRosterCount} คน) · ชิ้นงานโค้ด (${act3ArtifactSet.size} คน) · พฤติกรรม (${act3BehaviorSet.size} คน)`,
    },
    4: {
      activeSet: act4ActiveSet,
      completedSet: act4CompletedSet,
      sourceSummary: `โมดูล 4 Showcase (${act4ActiveRosterCount} คน) · โครงงาน (${projectAuthorsSet.size} คน) · แบบสอบถาม (${surveyRespondentsSet.size} คน)`,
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

  const unifiedProjectKeys = new Set<string>([
    ...rosterKeys,
    ...act1ActiveSet,
    ...act2ActiveSet,
    ...act3ActiveSet,
    ...act4ActiveSet,
  ]);
  const unifiedTargetFromReal = unifiedProjectKeys.size;

  ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((actNo) => {
    const idxs = indicesByAct[actNo];
    const info = rawByAct[actNo];
    const effectiveTarget =
      totalRealStudents > 0
        ? unifiedTargetFromReal
        : Math.max(
            unifiedProjectKeys.size,
            info.activeSet.size,
            idxs.length > 0 ? nextSessions[idxs[0]].targetParticipants : 120
          );
    const activeClamped = Math.min(effectiveTarget, info.activeSet.size);
    const completedClamped = Math.min(activeClamped, info.completedSet.size);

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
      const targetForRow = totalRealStudents > 0 ? effectiveTarget : nextSessions[sessionIdx].targetParticipants;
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
  gradeLevel?: CurriculumGradeLevel;
  roster: PorPor5StudentRecord[];
  moduleProgress?: {
    safety?: boolean;
    thinking?: boolean;
    codingLab?: boolean;
    showcase?: boolean;
  };
  claimedActivities?: readonly string[];
  projects: ShowcaseProject[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  examHistory: LocalExamAttemptRecord[];
  codingArtifactEvals?: CodingArtifactEvalRecord[];
}): AutoPracticeCalcResult {
  const {
    sessions,
    studentUid,
    studentName,
    gradeLevel,
    roster,
    moduleProgress,
    claimedActivities,
    projects,
    behaviorRecords,
    surveys,
    examHistory,
    codingArtifactEvals = [],
  } = params;

  const targetIdentity = { uid: studentUid, name: studentName };
  const myRosterRecord =
    roster.find((r) =>
      matchesStudentIdentity({ studentName: r.name, ownerId: r.id }, targetIdentity)
    ) ||
    (!studentUid && !studentName.trim() ? roster.find((r) => r.isCurrentActiveUser) : undefined) ||
    null;

  const resolvedGradeLevel: CurriculumGradeLevel | undefined =
    gradeLevel ??
    (myRosterRecord
      ? normalizeCurriculumGrade(myRosterRecord.gradeLevelTag || myRosterRecord.fullGradeText, 'ป.4')
      : undefined);

  const myProjects = projects.filter((p) =>
    matchesStudentIdentity({ studentName: p.studentName }, targetIdentity)
  );
  const myBehaviors = behaviorRecords.filter((b) =>
    matchesStudentIdentity(b, targetIdentity)
  );
  const mySurveys = surveys.filter((s) =>
    matchesStudentIdentity(s, targetIdentity)
  );
  const myCodingArtifacts = codingArtifactEvals.filter((a) =>
    matchesStudentIdentity({ studentName: a.studentName }, targetIdentity)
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
  const isManualOverride = Boolean(myRosterRecord?.isManualOverride);

  const hasSubMissionTracking = Array.isArray(claimedActivities);
  const modStatsByAct = hasSubMissionTracking
    ? {
        1: getModuleMissionStats(claimedActivities, 'safety', resolvedGradeLevel),
        2: getModuleMissionStats(claimedActivities, 'thinking', resolvedGradeLevel),
        3: getModuleMissionStats(claimedActivities, 'codingLab', resolvedGradeLevel),
        4: getModuleMissionStats(claimedActivities, 'showcase', resolvedGradeLevel),
      }
    : null;

  const resolveActivityCompletion = (
    actNo: ProjectActivityNo,
    legacyCompleted: boolean,
    manualTeacherCompleted: boolean,
    directWorkCompleted = false
  ): { completed: boolean; partialRatio: number; stats: ReturnType<typeof getModuleMissionStats> | null } => {
    const stats = modStatsByAct ? modStatsByAct[actNo] : null;
    if (stats && stats.totalCount > 0) {
      if (stats.completedCount >= stats.totalCount) {
        return { completed: true, partialRatio: 1, stats };
      }
      if (stats.completedCount > 0) {
        // Student has partial sub-mission progress in this core module:
        // do not jump to 100% completed just from the legacy single-activity moduleProgress boolean.
        const completed = (isManualOverride && manualTeacherCompleted) || directWorkCompleted;
        return {
          completed,
          partialRatio: completed ? 1 : stats.completedCount / stats.totalCount,
          stats,
        };
      }
    }
    return {
      completed: legacyCompleted,
      partialRatio: legacyCompleted ? 1 : 0,
      stats,
    };
  };

  // Determine personal completion & participation per Activity (1..4)
  const act1Res = resolveActivityCompletion(
    1,
    Boolean(moduleProgress?.safety) || pdpaScore >= 12 || ind4 >= 3,
    pdpaScore >= 12 || ind4 >= 3
  );
  const act1Completed = act1Res.completed;
  const act1Started =
    act1Completed ||
    act1Res.partialRatio > 0 ||
    pdpaScore > 0 ||
    ind4 >= 2 ||
    hasBehaviorAct(1);

  const act2Res = resolveActivityCompletion(
    2,
    Boolean(moduleProgress?.thinking) || logicScore >= 12 || ind1 >= 3,
    logicScore >= 12 || ind1 >= 3
  );
  const act2Completed = act2Res.completed;
  const act2Started =
    act2Completed ||
    act2Res.partialRatio > 0 ||
    logicScore > 0 ||
    ind1 >= 2 ||
    hasBehaviorAct(2) ||
    examHistory.length > 0;

  const hasPassingCodingArtifact = myCodingArtifacts.some((a) => evaluateCodingArtifact(a).passed);
  const act3Res = resolveActivityCompletion(
    3,
    Boolean(moduleProgress?.codingLab) || codingScore >= 15 || ind2 >= 3 || hasPassingCodingArtifact,
    codingScore >= 15 || ind2 >= 3,
    hasPassingCodingArtifact
  );
  const act3Completed = act3Res.completed;
  const act3Started =
    act3Completed ||
    act3Res.partialRatio > 0 ||
    codingScore > 0 ||
    ind2 >= 2 ||
    hasBehaviorAct(3) ||
    myCodingArtifacts.length > 0;

  const act4Res = resolveActivityCompletion(
    4,
    Boolean(moduleProgress?.showcase) || showcaseScore >= 10 || ind3 >= 3 || myProjects.length > 0,
    showcaseScore >= 10 || ind3 >= 3,
    myProjects.length > 0
  );
  const act4Completed = act4Res.completed;
  const act4Started =
    act4Completed ||
    act4Res.partialRatio > 0 ||
    showcaseScore > 0 ||
    ind3 >= 2 ||
    mySurveys.length > 0 ||
    hasBehaviorAct(4);

  const gradeTagSuffix = resolvedGradeLevel ? ` [${resolvedGradeLevel}: ${getGradeRequirementLabel(resolvedGradeLevel)}]` : '';
  const formatSubProgressNote = (
    moduleLabel: string,
    stats: ReturnType<typeof getModuleMissionStats> | null
  ) => {
    if (!stats || stats.totalCount <= 0) return '';
    const remaining = Math.max(0, stats.totalCount - stats.completedCount);
    const gradePrefix = resolvedGradeLevel ? `หลักสูตร${resolvedGradeLevel} ` : '';
    if (remaining === 0) {
      return ` (${gradePrefix}${stats.completedCount}/${stats.totalCount} ภารกิจ · 100%)`;
    }
    return `ทำภารกิจ${moduleLabel} (${gradePrefix}) แล้ว ${stats.completedCount}/${stats.totalCount} ภารกิจ (${stats.percent}%) — เหลืออีก ${remaining} ภารกิจ`;
  };
  void gradeTagSuffix;

  const personalActState: Record<
    ProjectActivityNo,
    {
      started: boolean;
      completed: boolean;
      partialRatio: number;
      stats: ReturnType<typeof getModuleMissionStats> | null;
      sourceSummary: string;
    }
  > = {
    1: {
      started: act1Started,
      completed: act1Completed,
      partialRatio: act1Res.partialRatio,
      stats: act1Res.stats,
      sourceSummary: act1Completed
        ? `ผ่านโมดูล 1 ความปลอดภัยดิจิทัล & PDPA แล้ว${
            act1Res.stats && act1Res.stats.completedCount >= act1Res.stats.totalCount
              ? formatSubProgressNote('โมดูล 1', act1Res.stats)
              : ''
          }`
        : act1Res.stats && act1Res.stats.completedCount > 0
        ? formatSubProgressNote('โมดูล 1', act1Res.stats)
        : act1Started
        ? 'กำลังเรียนโมดูล 1 / ประเมินพฤติกรรมกิจกรรมที่ 1'
        : 'ยังไม่เริ่มเรียนโมดูล 1',
    },
    2: {
      started: act2Started,
      completed: act2Completed,
      partialRatio: act2Res.partialRatio,
      stats: act2Res.stats,
      sourceSummary: act2Completed
        ? `ผ่านโมดูล 2 การคิดเชิงคำนวณ & ผังงานแล้ว${
            act2Res.stats && act2Res.stats.completedCount >= act2Res.stats.totalCount
              ? formatSubProgressNote('โมดูล 2', act2Res.stats)
              : ''
          }`
        : act2Res.stats && act2Res.stats.completedCount > 0
        ? formatSubProgressNote('โมดูล 2', act2Res.stats)
        : act2Started
        ? `กำลังเรียนโมดูล 2 / ทำข้อสอบแล้ว ${examHistory.length} ครั้ง`
        : 'ยังไม่เริ่มเรียนโมดูล 2',
    },
    3: {
      started: act3Started,
      completed: act3Completed,
      partialRatio: act3Res.partialRatio,
      stats: act3Res.stats,
      sourceSummary: act3Completed
        ? `ผ่านโมดูล 3 ห้องปฏิบัติการโค้ดดิ้งแล้ว${
            act3Res.stats && act3Res.stats.completedCount >= act3Res.stats.totalCount
              ? formatSubProgressNote('โมดูล 3', act3Res.stats)
              : ''
          }${myCodingArtifacts.length > 0 ? ` (ชิ้นงาน ${myCodingArtifacts.length} ชิ้น)` : ''}`
        : act3Res.stats && act3Res.stats.completedCount > 0
        ? formatSubProgressNote('โมดูล 3', act3Res.stats)
        : act3Started
        ? 'กำลังฝึกปฏิบัติ Scratch / Micro:bit / Debug Lab'
        : 'ยังไม่เริ่มเรียนโมดูล 3',
    },
    4: {
      started: act4Started,
      completed: act4Completed,
      partialRatio: act4Res.partialRatio,
      stats: act4Res.stats,
      sourceSummary: act4Completed
        ? `ผ่านโมดูล 4 Showcase แล้ว${
            act4Res.stats && act4Res.stats.completedCount >= act4Res.stats.totalCount
              ? formatSubProgressNote('โมดูล 4', act4Res.stats)
              : ''
          } (ผลงาน ${myProjects.length} ชิ้น)`
        : act4Res.stats && act4Res.stats.completedCount > 0
        ? formatSubProgressNote('โมดูล 4', act4Res.stats)
        : act4Started
        ? `กำลังดำเนินการกิจกรรมที่ 4 (แบบสอบถาม ${mySurveys.length > 0 ? 'ส่งแล้ว' : 'ยังไม่ส่ง'})`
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
    const completedSessionsCount = info.completed
      ? idxs.length
      : info.partialRatio > 0 && idxs.length > 1
      ? Math.min(idxs.length - 1, Math.floor(info.partialRatio * idxs.length))
      : 0;
    let participatedSessions = 0;

    idxs.forEach((sessionIdx, pos) => {
      let status: PracticeSessionRecord['status'] = 'planned';
      let participantCount = 0;

      if (info.completed || pos < completedSessionsCount) {
        status = 'completed';
        participantCount = 1;
        participatedSessions += 1;
      } else if (info.started && pos === completedSessionsCount) {
        status = 'in_progress';
        participantCount = 1;
        participatedSessions += 1;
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
      attendancePercent: idxs.length > 0 ? Math.round((participatedSessions / idxs.length) * 100) : 0,
      completedSessionsCount,
      totalSessionsCount: idxs.length,
      sourceSummary: info.sourceSummary,
      ...(info.stats
        ? {
            subMissionCompleted: info.stats.completedCount,
            subMissionTotal: info.stats.totalCount,
            subMissionPercent: info.stats.percent,
          }
        : {}),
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
export type BehaviorEvaluatorRole = 'teacher' | 'student' | 'system';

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
  evaluatorRole?: BehaviorEvaluatorRole; // 'teacher' = ครูประเมินนักเรียน, 'student' = นักเรียนประเมินตนเอง, 'system' = ระบบประเมินอัตโนมัติ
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
  uniqueStudentsCount: number;
  uniqueStudentsPassedCount: number;
  uniqueStudentsPassedPercent: number;
  teacherCount: number;
  studentSelfCount: number;
  systemCount: number;
  teacherAvgPercent: number;
  studentSelfAvgPercent: number;
  systemAvgPercent: number;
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
      uniqueStudentsCount: 0,
      uniqueStudentsPassedCount: 0,
      uniqueStudentsPassedPercent: 0,
      teacherCount: 0,
      studentSelfCount: 0,
      systemCount: 0,
      teacherAvgPercent: 0,
      studentSelfAvgPercent: 0,
      systemAvgPercent: 0,
    };
  }
  let sum24 = 0;
  let sumBeh = 0;
  let sumDisc = 0;
  let passGoodCount = 0;
  let teacherCount = 0;
  let teacherSum24 = 0;
  let studentSelfCount = 0;
  let studentSelfSum24 = 0;
  let systemCount = 0;
  let systemSum24 = 0;

  // Per-student authoritative resolution for KPI #3 (priority: teacher > system > student per activity)
  const rolePriority = (role?: BehaviorEvaluatorRole) =>
    role === 'student' ? 1 : role === 'system' ? 2 : 3;
  const studentActivityBest = new Map<
    string,
    Map<ProjectActivityNo, { priority: number; totalSum: number; count: number }>
  >();

  for (const r of records) {
    const c = evaluateBehaviorRecord(r);
    sum24 += c.totalScore24;
    sumBeh += c.behaviorSum16 / 4;
    sumDisc += c.discussionSum8 / 2;
    if (c.passedGoodOrAbove) passGoodCount += 1;
    if (r.evaluatorRole === 'student') {
      studentSelfCount += 1;
      studentSelfSum24 += c.totalScore24;
    } else if (r.evaluatorRole === 'system') {
      systemCount += 1;
      systemSum24 += c.totalScore24;
    } else {
      teacherCount += 1;
      teacherSum24 += c.totalScore24;
    }

    const stuKey =
      normalizeStudentNameForMatch(r.studentName || '') ||
      (r.ownerId || r.id || '').trim().toLowerCase();
    if (stuKey) {
      let actMap = studentActivityBest.get(stuKey);
      if (!actMap) {
        actMap = new Map();
        studentActivityBest.set(stuKey, actMap);
      }
      const prio = rolePriority(r.evaluatorRole);
      const existing = actMap.get(r.activityNo);
      if (!existing || prio > existing.priority) {
        actMap.set(r.activityNo, { priority: prio, totalSum: c.totalScore24, count: 1 });
      } else if (prio === existing.priority) {
        existing.totalSum += c.totalScore24;
        existing.count += 1;
      }
    }
  }

  let uniqueStudentsPassedCount = 0;
  studentActivityBest.forEach((actMap) => {
    let stuActScoreSum = 0;
    let actCount = 0;
    actMap.forEach((entry) => {
      stuActScoreSum += entry.totalSum / Math.max(1, entry.count);
      actCount += 1;
    });
    const avg24 = actCount > 0 ? stuActScoreSum / actCount : 0;
    if (Math.round((avg24 / 24) * 100) >= 70) {
      uniqueStudentsPassedCount += 1;
    }
  });
  const uniqueStudentsCount = studentActivityBest.size;
  const uniqueStudentsPassedPercent =
    uniqueStudentsCount > 0
      ? Math.round((uniqueStudentsPassedCount / uniqueStudentsCount) * 100)
      : 0;

  const n = records.length;
  return {
    count: n,
    avgScore24: Number((sum24 / n).toFixed(2)),
    avgPercent: Math.round(((sum24 / n) / 24) * 100),
    behaviorAvg4: Number((sumBeh / n).toFixed(2)),
    discussionAvg4: Number((sumDisc / n).toFixed(2)),
    passGoodCount,
    passGoodPercent: Math.round((passGoodCount / n) * 100),
    uniqueStudentsCount,
    uniqueStudentsPassedCount,
    uniqueStudentsPassedPercent,
    teacherCount,
    studentSelfCount,
    systemCount,
    teacherAvgPercent:
      teacherCount > 0 ? Math.round(((teacherSum24 / teacherCount) / 24) * 100) : 0,
    studentSelfAvgPercent:
      studentSelfCount > 0 ? Math.round(((studentSelfSum24 / studentSelfCount) / 24) * 100) : 0,
    systemAvgPercent:
      systemCount > 0 ? Math.round(((systemSum24 / systemCount) / 24) * 100) : 0,
  };
}

/**
 * Automatically evaluates a student's ICT behavior (4 items, 16 pts) and
 * classroom discussion baseline (2 items, 8 pts) for a given activity (1–4)
 * from real learning signals in PorPor5 roster, Digital Resource Registry,
 * Coding Artifacts, Showcase Projects (including reflection notes), exams, and surveys.
 * Returns null if the student has not yet shown learning evidence for that activity.
 */
export function autoComputeBehaviorRecordForStudent(params: {
  student: PorPor5StudentRecord;
  activityNo: ProjectActivityNo;
  resourceLog?: CloudProject2570ResourceLog;
  studentProjects?: ShowcaseProject[];
  studentCodingArtifacts?: CodingArtifactEvalRecord[];
  studentSelfEval?: BehaviorDiscussionRecord;
  studentSurveys?: SatisfactionSurveyRecord[];
}): BehaviorDiscussionRecord | null {
  const {
    student,
    activityNo,
    resourceLog,
    studentProjects = [],
    studentCodingArtifacts = [],
    studentSelfEval,
    studentSurveys = [],
  } = params;

  const visited = new Set(resourceLog?.visitedResources || []);
  const totalVisits = Number(resourceLog?.totalVisits || 0);
  const uniqueRes = Number(resourceLog?.uniqueResourcesCount || visited.size);
  const attendance = Number(student.attendancePercent || 0);
  const pdpaScore = Number(student.pdpaScore || 0);
  const logicScore = Number(student.logicScore || 0);
  const codingScore = Number(student.codingScore || 0);
  const showcaseScore = Number(student.showcaseScore || 0);
  const ind1 = Number(student.indicator1 || 0);
  const ind2 = Number(student.indicator2 || 0);
  const ind3 = Number(student.indicator3 || 0);
  const ind4 = Number(student.indicator4 || 0);
  const exams = student.examAttempts || [];
  const avgExamPercent =
    exams.length > 0
      ? Math.round(exams.reduce((sum, e) => sum + (Number(e.percent) || 0), 0) / exams.length)
      : 0;
  const gradedHwCount = student.gradedHomework?.length || 0;
  const reflectionLengths = studentProjects.map((p) => (p.reflectionNote || '').trim().length);
  const maxReflectionLen = reflectionLengths.length > 0 ? Math.max(...reflectionLengths) : 0;
  const hasReflection = maxReflectionLen >= 12;
  const hasDeepReflection = maxReflectionLen >= 25;
  const hasSelfEval = Boolean(studentSelfEval);
  const hasSurvey = studentSurveys.length > 0;

  const clamp4 = (v: number) => Math.max(1, Math.min(4, Math.round(v)));
  const scoreTo4 = (score: number, maxScore: number, indicatorFallback: number) => {
    if (score > 0 && maxScore > 0) {
      const ratio = score / maxScore;
      if (ratio >= 0.8) return 4;
      if (ratio >= 0.6) return 3;
      if (ratio >= 0.35) return 2;
      return 1;
    }
    return clamp4(indicatorFallback || 1);
  };

  let safeUsage = 2;
  let ethicsCopyright = 2;
  let mediaLiteracy = 2;
  let digitalEmpathy = 2;
  let moduleCompleted = false;
  let primaryIndicator = 1;
  const evidenceParts: string[] = [];

  if (activityNo === 1) {
    const hasSafetyRes =
      visited.has('module_1_safety') ||
      visited.has('internet_search_lab') ||
      visited.has('virtual_classroom');
    const hasEvidence =
      Boolean(student.completedModules?.safety) ||
      pdpaScore > 0 ||
      ind4 >= 2 ||
      hasSafetyRes ||
      hasSelfEval;
    if (!hasEvidence) return null;

    moduleCompleted = Boolean(student.completedModules?.safety) || pdpaScore >= 15 || ind4 >= 3;
    primaryIndicator = ind4;
    const baseLevel = Math.max(scoreTo4(pdpaScore, 25, ind4), ind4 >= 3 ? ind4 : 1);

    safeUsage = clamp4(baseLevel);
    ethicsCopyright = clamp4(
      pdpaScore >= 20 || (ind4 >= 4 && (visited.has('digital_library_ebook') || visited.has('module_1_safety')))
        ? 4
        : pdpaScore >= 14 || ind4 >= 3 || visited.has('module_1_safety')
        ? 3
        : 2
    );
    mediaLiteracy = clamp4(
      (visited.has('internet_search_lab') && baseLevel >= 3) || pdpaScore >= 21 || ind4 >= 4
        ? 4
        : visited.has('internet_search_lab') || visited.has('module_1_safety') || baseLevel >= 3
        ? 3
        : 2
    );
    digitalEmpathy = clamp4(
      moduleCompleted && (attendance >= 85 || visited.has('virtual_classroom') || (student.streakDays || 0) >= 3 || ind4 >= 4)
        ? 4
        : moduleCompleted || attendance >= 70 || ind4 >= 3
        ? 3
        : 2
    );
    if (pdpaScore > 0) evidenceParts.push(`PDPA ${pdpaScore}/25`);
    if (ind4 > 0) evidenceParts.push(`ว 4.2 ข้อ 4 ระดับ ${ind4}`);
    if (hasSafetyRes) evidenceParts.push(`เข้าใช้แหล่งเรียนรู้ปลอดภัย`);
  } else if (activityNo === 2) {
    const hasCtRes =
      visited.has('module_2_thinking') ||
      visited.has('unplugged_worksheets') ||
      visited.has('exam_arena');
    const hasEvidence =
      Boolean(student.completedModules?.thinking) ||
      logicScore > 0 ||
      ind1 >= 2 ||
      exams.length > 0 ||
      hasCtRes ||
      hasSelfEval;
    if (!hasEvidence) return null;

    moduleCompleted = Boolean(student.completedModules?.thinking) || logicScore >= 15 || ind1 >= 3;
    primaryIndicator = ind1;
    const baseLevel = Math.max(scoreTo4(logicScore, 25, ind1), ind1 >= 3 ? ind1 : 1);

    safeUsage = clamp4(baseLevel);
    ethicsCopyright = clamp4(
      avgExamPercent >= 80 || logicScore >= 20 || ind1 >= 4
        ? 4
        : avgExamPercent >= 60 || logicScore >= 14 || ind1 >= 3
        ? 3
        : 2
    );
    mediaLiteracy = clamp4(
      (visited.has('module_2_thinking') || visited.has('unplugged_worksheets')) && baseLevel >= 3
        ? Math.min(4, baseLevel + (visited.has('unplugged_worksheets') ? 1 : 0))
        : baseLevel
    );
    digitalEmpathy = clamp4(
      moduleCompleted && (attendance >= 85 || uniqueRes >= 2 || exams.length > 0)
        ? 4
        : moduleCompleted || attendance >= 70 || hasCtRes
        ? 3
        : 2
    );
    if (logicScore > 0) evidenceParts.push(`ตรรกะ ${logicScore}/25`);
    if (ind1 > 0) evidenceParts.push(`ว 4.2 ข้อ 1 ระดับ ${ind1}`);
    if (exams.length > 0) evidenceParts.push(`ทำข้อสอบ ${exams.length} ครั้ง (${avgExamPercent}%)`);
  } else if (activityNo === 3) {
    const hasCodeRes =
      visited.has('module_3_coding') ||
      visited.has('junior_playground') ||
      visited.has('digital_library_3d') ||
      visited.has('stem_projects');
    const hasArtifacts = studentCodingArtifacts.length > 0;
    const hasEvidence =
      Boolean(student.completedModules?.codingLab) ||
      codingScore > 0 ||
      ind2 >= 2 ||
      hasArtifacts ||
      hasCodeRes ||
      hasSelfEval;
    if (!hasEvidence) return null;

    moduleCompleted =
      Boolean(student.completedModules?.codingLab) || codingScore >= 18 || ind2 >= 3 || hasArtifacts;
    primaryIndicator = ind2;
    const baseLevel = Math.max(scoreTo4(codingScore, 30, ind2), ind2 >= 3 ? ind2 : 1);

    const avgArtBlock = hasArtifacts
      ? studentCodingArtifacts.reduce((s, a) => s + a.blockLogic, 0) / studentCodingArtifacts.length
      : 0;
    const avgArtDebug = hasArtifacts
      ? studentCodingArtifacts.reduce((s, a) => s + a.debugging, 0) / studentCodingArtifacts.length
      : 0;
    const avgArtReal = hasArtifacts
      ? studentCodingArtifacts.reduce((s, a) => s + a.realLifeUse, 0) / studentCodingArtifacts.length
      : 0;

    safeUsage = clamp4(hasArtifacts ? Math.max(baseLevel, Math.round(avgArtBlock)) : baseLevel);
    ethicsCopyright = clamp4(
      hasArtifacts
        ? Math.round(avgArtDebug)
        : codingScore >= 24 || ind2 >= 4
        ? 4
        : codingScore >= 16 || ind2 >= 3 || moduleCompleted
        ? 3
        : 2
    );
    mediaLiteracy = clamp4(
      hasArtifacts
        ? Math.round(avgArtReal)
        : (visited.has('module_3_coding') || visited.has('digital_library_3d')) && baseLevel >= 3
        ? Math.min(4, baseLevel)
        : Math.max(2, baseLevel - (hasCodeRes ? 0 : 1))
    );
    digitalEmpathy = clamp4(
      moduleCompleted && (attendance >= 85 || hasArtifacts || uniqueRes >= 2)
        ? 4
        : moduleCompleted || attendance >= 70 || hasCodeRes
        ? 3
        : 2
    );
    if (codingScore > 0) evidenceParts.push(`โค้ดดิ้ง ${codingScore}/30`);
    if (ind2 > 0) evidenceParts.push(`ว 4.2 ข้อ 2 ระดับ ${ind2}`);
    if (hasArtifacts) evidenceParts.push(`ชิ้นงานโค้ด ${studentCodingArtifacts.length} ชิ้น`);
  } else {
    const hasShowRes = visited.has('module_4_showcase') || visited.has('data_processing_lab');
    const hasProjects = studentProjects.length > 0;
    const hasEvidence =
      Boolean(student.completedModules?.showcase) ||
      showcaseScore > 0 ||
      ind3 >= 2 ||
      hasProjects ||
      hasShowRes ||
      hasSelfEval;
    if (!hasEvidence) return null;

    moduleCompleted =
      Boolean(student.completedModules?.showcase) || showcaseScore >= 12 || ind3 >= 3 || hasProjects;
    primaryIndicator = ind3;
    const baseLevel = Math.max(scoreTo4(showcaseScore, 20, ind3), ind3 >= 3 ? ind3 : 1);
    const hasCreditOrDesc = studentProjects.some(
      (p) => (p.description || '').trim().length >= 15 || (p.codeHighlights || '').trim().length >= 6
    );

    safeUsage = clamp4(hasProjects ? Math.max(3, baseLevel) : baseLevel);
    ethicsCopyright = clamp4(
      (hasCreditOrDesc && ind4 >= 3) || (showcaseScore >= 16 && ind4 >= 4)
        ? 4
        : hasProjects || showcaseScore >= 12 || ind3 >= 3
        ? 3
        : 2
    );
    mediaLiteracy = clamp4(
      (hasProjects && (visited.has('data_processing_lab') || showcaseScore >= 16 || ind3 >= 4))
        ? 4
        : hasProjects || visited.has('data_processing_lab') || baseLevel >= 3
        ? 3
        : 2
    );
    digitalEmpathy = clamp4(
      moduleCompleted && (hasReflection || hasSurvey || attendance >= 85)
        ? 4
        : moduleCompleted || hasProjects || attendance >= 70
        ? 3
        : 2
    );
    if (showcaseScore > 0) evidenceParts.push(`โครงงาน ${showcaseScore}/20`);
    if (ind3 > 0) evidenceParts.push(`ว 4.2 ข้อ 3 ระดับ ${ind3}`);
    if (hasProjects) evidenceParts.push(`ส่งผลงาน Showcase ${studentProjects.length} ชิ้น`);
  }

  // Classroom Discussion (2 items) — Honest evidence-based baseline; teacher can verify/adjust
  const participationSignals =
    (hasReflection ? 1 : 0) +
    (hasSelfEval ? 1 : 0) +
    (hasSurvey ? 1 : 0) +
    (attendance >= 85 ? 1 : 0) +
    (totalVisits >= 3 ? 1 : 0) +
    (gradedHwCount > 0 ? 1 : 0);

  let discussionParticipation = 2;
  if (moduleCompleted && participationSignals >= 2) {
    discussionParticipation = 4;
  } else if (moduleCompleted || participationSignals >= 1 || attendance >= 70 || totalVisits >= 2) {
    discussionParticipation = 3;
  }

  // Reasoning is conservatively capped at 3 unless concrete written/analytical reasoning evidence exists
  const hasReasoningArtifact = studentCodingArtifacts.some((a) => a.problemSolving >= 4);
  let discussionReasoning = 2;
  if (
    moduleCompleted &&
    (hasDeepReflection ||
      hasReasoningArtifact ||
      (avgExamPercent >= 80 && primaryIndicator >= 4))
  ) {
    discussionReasoning = 4;
  } else if (moduleCompleted || hasReflection || hasSelfEval || primaryIndicator >= 3 || avgExamPercent >= 60) {
    discussionReasoning = 3;
  }

  if (hasReflection) evidenceParts.push('มีบันทึกสะท้อนคิด');
  if (totalVisits > 0) evidenceParts.push(`เข้าใช้แหล่งเรียนรู้ ${totalVisits} ครั้ง`);
  if (hasSelfEval) evidenceParts.push('ส่งประเมินตนเองแล้ว');

  const safeKey =
    normalizeStudentNameForMatch(student.name || '') || (student.id || 'student').trim().toLowerCase();

  return {
    id: `auto_beh_${activityNo}_${safeKey}`,
    ownerId: student.id,
    studentName: student.name,
    gradeRoom: student.fullGradeText || `${student.gradeLevelTag}/${student.room || '1'}`,
    activityNo,
    dateText: student.lastUpdated || resourceLog?.lastAccessDateText || 'อัตโนมัติ',
    evaluatorRole: 'system',
    evaluatorName: 'ระบบประเมินอัตโนมัติ (จากข้อมูลการเรียนรู้จริง)',
    safeUsage,
    ethicsCopyright,
    mediaLiteracy,
    digitalEmpathy,
    discussionParticipation,
    discussionReasoning,
    notes: `ประเมินเบื้องต้นอัตโนมัติจาก ${evidenceParts.join(' · ') || 'ข้อมูลความคืบหน้าในระบบ'} (ครูสามารถปรับคะแนนหลังสังเกตการอภิปรายหน้าชั้นเรียนได้)`,
  };
}

/**
 * Resolves effective Behavior & Discussion evaluations for Tab 3, KPI #3, and A4 Reports.
 * - Always keeps manual teacher & student self-evaluations.
 * - When autoEvaluateBehavior === true, synthesizes 'system' records for students with real
 *   learning evidence in each activity who do not yet have a manual 'teacher' evaluation
 *   for that same (student, activityNo) pair, ensuring teacher evaluations always override
 *   system records without duplication.
 */
export function resolveEffectiveBehaviorRecords(params: {
  roster: PorPor5StudentRecord[];
  manualBehaviorRecords: BehaviorDiscussionRecord[];
  autoEvaluateBehavior: boolean;
  effectiveResourceLogs?: CloudProject2570ResourceLog[];
  projects?: ShowcaseProject[];
  codingArtifactEvals?: CodingArtifactEvalRecord[];
  surveys?: SatisfactionSurveyRecord[];
}): BehaviorDiscussionRecord[] {
  const {
    roster,
    manualBehaviorRecords,
    autoEvaluateBehavior,
    effectiveResourceLogs = [],
    projects = [],
    codingArtifactEvals = [],
    surveys = [],
  } = params;

  const baseRecords = [...manualBehaviorRecords];
  if (!autoEvaluateBehavior || roster.length === 0) {
    return baseRecords;
  }

  const pairKey = (studentName: string | undefined, ownerId: string | undefined, activityNo: ProjectActivityNo) => {
    const norm = normalizeStudentNameForMatch(studentName || '');
    const idPart = (ownerId || '').trim().toLowerCase();
    return `${norm || idPart}::${activityNo}`;
  };

  const teacherEvaluatedKeys = new Set<string>();
  const studentSelfByKey = new Map<string, BehaviorDiscussionRecord>();

  for (const r of manualBehaviorRecords) {
    const norm = normalizeStudentNameForMatch(r.studentName || '');
    const idKey = (r.ownerId || '').trim().toLowerCase();
    if (r.evaluatorRole === 'student') {
      if (norm) studentSelfByKey.set(`${norm}::${r.activityNo}`, r);
      if (idKey) studentSelfByKey.set(`${idKey}::${r.activityNo}`, r);
    } else if (r.evaluatorRole !== 'system') {
      if (norm) teacherEvaluatedKeys.add(`${norm}::${r.activityNo}`);
      if (idKey) teacherEvaluatedKeys.add(`${idKey}::${r.activityNo}`);
    }
  }

  const autoRecords: BehaviorDiscussionRecord[] = [];
  const seenAutoKeys = new Set<string>();

  for (const student of roster) {
    const stuNorm = normalizeStudentNameForMatch(student.name || '');
    const stuId = (student.id || '').trim().toLowerCase();
    if (!stuNorm && !stuId) continue;

    const identity = { uid: student.id, name: student.name };
    const matchedLog = effectiveResourceLogs.find((l) =>
      matchesStudentIdentity({ ownerId: l.ownerId, studentName: l.studentName }, identity)
    );
    const matchedProjects = projects.filter((p) =>
      matchesStudentIdentity({ studentName: p.studentName }, identity)
    );
    const matchedArtifacts = codingArtifactEvals.filter((a) =>
      matchesStudentIdentity({ studentName: a.studentName }, identity)
    );
    const matchedSurveys = surveys.filter((s) =>
      matchesStudentIdentity({ ownerId: s.ownerId, respondentName: s.respondentName }, identity)
    );

    ([1, 2, 3, 4] as ProjectActivityNo[]).forEach((activityNo) => {
      const kName = stuNorm ? `${stuNorm}::${activityNo}` : '';
      const kId = stuId ? `${stuId}::${activityNo}` : '';
      if ((kName && teacherEvaluatedKeys.has(kName)) || (kId && teacherEvaluatedKeys.has(kId))) {
        return;
      }
      const dedupKey = pairKey(student.name, student.id, activityNo);
      if (seenAutoKeys.has(dedupKey)) return;

      const selfEval =
        (kName ? studentSelfByKey.get(kName) : undefined) ||
        (kId ? studentSelfByKey.get(kId) : undefined);

      const autoRec = autoComputeBehaviorRecordForStudent({
        student,
        activityNo,
        resourceLog: matchedLog,
        studentProjects: matchedProjects,
        studentCodingArtifacts: matchedArtifacts,
        studentSelfEval: selfEval,
        studentSurveys: matchedSurveys,
      });
      if (autoRec) {
        seenAutoKeys.add(dedupKey);
        autoRecords.push(autoRec);
      }
    });
  }

  return [...baseRecords, ...autoRecords];
}

// ---------------------------------------------------------------------------
// 3. Student Questionnaire: Information Search/Presentation, Digital Resources & Satisfaction
//    (Aligned with Revised PDF KPI #2 & KPI #4)
// ---------------------------------------------------------------------------
export type SatisfactionQuestionKey =
  | 'q1Content'
  | 'q2CodingFun'
  | 'q3SafetyAware'
  | 'q4ToolsMedia'
  | 'q5Overall'
  | 'q6SearchPresent'
  | 'q7DigitalResources'
  | 'q8SelfLearning';

export const SATISFACTION_ITEMS: Array<{
  key: SatisfactionQuestionKey;
  kpiTag: string;
  label: string;
}> = [
  {
    key: 'q1Content',
    kpiTag: 'KPI 1 · คิดเชิงคำนวณ',
    label: '1. เนื้อหาและกิจกรรมการเรียนรู้เข้าใจง่าย สามารถนำไปแก้ปัญหาในชีวิตประจำวันได้เป็นระบบ',
  },
  {
    key: 'q2CodingFun',
    kpiTag: 'KPI 1 · เขียนโปรแกรม',
    label: '2. กิจกรรม "คิดอย่างนักโค้ดดิ้ง" และ "ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว" สนุกและพัฒนาทักษะโค้ดดิ้งได้จริง',
  },
  {
    key: 'q3SafetyAware',
    kpiTag: 'KPI 3 · จริยธรรม ICT',
    label: '3. กิจกรรม "ห้องเรียน ICT ปลอดภัย" ช่วยให้รู้จักป้องกันภัยไซเบอร์และเคารพลิขสิทธิ์ได้จริง',
  },
  {
    key: 'q4ToolsMedia',
    kpiTag: 'KPI 4 · สื่อดิจิทัล',
    label: '4. สื่อการเรียนรู้ แอปพลิเคชัน และอุปกรณ์ฝึกปฏิบัติมีความเหมาะสมและใช้งานสะดวก',
  },
  {
    key: 'q5Overall',
    kpiTag: 'ภาพรวมโครงการ',
    label: '5. ความพึงพอใจโดยรวมต่อการจัดโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว',
  },
  {
    key: 'q6SearchPresent',
    kpiTag: 'KPI 2 · สืบค้น & นำเสนอ',
    label: '6. กิจกรรมส่งเสริมให้ฉันใช้เทคโนโลยีในการสืบค้น รวบรวม และนำเสนอข้อมูลได้อย่างสร้างสรรค์',
  },
  {
    key: 'q7DigitalResources',
    kpiTag: 'KPI 4 · แหล่งเรียนรู้โรงเรียน',
    label: '7. ฉันสามารถเข้าถึงและใช้ประโยชน์จากแหล่งเรียนรู้ดิจิทัลของโรงเรียนได้อย่างทั่วถึงและปลอดภัย',
  },
  {
    key: 'q8SelfLearning',
    kpiTag: 'ข้อ 7.4 · Lifelong Learning',
    label: '8. แหล่งเรียนรู้ดิจิทัลของโรงเรียนช่วยให้ฉันฝึกฝนและต่อยอดการเรียนรู้ด้วยตนเองได้อย่างต่อเนื่อง',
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
  q6SearchPresent?: number; // 1..5 (KPI #2)
  q7DigitalResources?: number; // 1..5 (KPI #4)
  q8SelfLearning?: number; // 1..5 (Lifelong Learning)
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
    q6SearchPresent: 5,
    q7DigitalResources: 5,
    q8SelfLearning: 5,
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
    q6SearchPresent: 5,
    q7DigitalResources: 5,
    q8SelfLearning: 5,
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
    q6SearchPresent: 4,
    q7DigitalResources: 4,
    q8SelfLearning: 4,
    favoriteActivity: 1,
    suggestion: 'เกมจำแนกข้อมูล PDPA และคลัง e-Book ดิจิทัลเข้าใจง่ายมากครับ',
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
    q6SearchPresent: 5,
    q7DigitalResources: 5,
    q8SelfLearning: 5,
    favoriteActivity: 2,
    suggestion: 'เวิร์กช็อปเขียนผังงานและแหล่งเรียนรู้ดิจิทัลช่วยให้เข้าใจวิทยาการคำนวณมากขึ้นค่ะ',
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
  searchPresentAvg5: number;
  searchPresentGoodPercent: number;
  digitalResourceAvg5: number;
  digitalResourceGoodPercent: number;
  itemAverages: Record<SatisfactionQuestionKey, number>;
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
      searchPresentAvg5: 0,
      searchPresentGoodPercent: 0,
      digitalResourceAvg5: 0,
      digitalResourceGoodPercent: 0,
      itemAverages: {
        q1Content: 0,
        q2CodingFun: 0,
        q3SafetyAware: 0,
        q4ToolsMedia: 0,
        q5Overall: 0,
        q6SearchPresent: 0,
        q7DigitalResources: 0,
        q8SelfLearning: 0,
      },
    };
  }

  const clamp5 = (v: number) => Math.max(1, Math.min(5, Number(v) || 1));
  const sums: Record<SatisfactionQuestionKey, number> = {
    q1Content: 0,
    q2CodingFun: 0,
    q3SafetyAware: 0,
    q4ToolsMedia: 0,
    q5Overall: 0,
    q6SearchPresent: 0,
    q7DigitalResources: 0,
    q8SelfLearning: 0,
  };
  let totalAvgSum = 0;
  let goodOrHigherCount = 0;
  let searchGoodCount = 0;
  let resourceGoodCount = 0;

  for (const s of surveys) {
    const q1 = clamp5(s.q1Content);
    const q2 = clamp5(s.q2CodingFun);
    const q3 = clamp5(s.q3SafetyAware);
    const q4 = clamp5(s.q4ToolsMedia);
    const q5 = clamp5(s.q5Overall);
    const q6 = typeof s.q6SearchPresent === 'number' ? clamp5(s.q6SearchPresent) : q4;
    const q7 = typeof s.q7DigitalResources === 'number' ? clamp5(s.q7DigitalResources) : q4;
    const q8 = typeof s.q8SelfLearning === 'number' ? clamp5(s.q8SelfLearning) : q5;

    sums.q1Content += q1;
    sums.q2CodingFun += q2;
    sums.q3SafetyAware += q3;
    sums.q4ToolsMedia += q4;
    sums.q5Overall += q5;
    sums.q6SearchPresent += q6;
    sums.q7DigitalResources += q7;
    sums.q8SelfLearning += q8;

    const rowAvg = (q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8) / 8;
    totalAvgSum += rowAvg;
    if (rowAvg >= 3.5) goodOrHigherCount += 1;
    if (q6 >= 4) searchGoodCount += 1;
    if ((q7 + q8) / 2 >= 3.5) resourceGoodCount += 1;
  }

  const n = surveys.length;
  const overallAvg5 = Number((totalAvgSum / n).toFixed(2));
  const goodOrHigherPercent = Math.round((goodOrHigherCount / n) * 100);
  const searchPresentAvg5 = Number((sums.q6SearchPresent / n).toFixed(2));
  const searchPresentGoodPercent = Math.round((searchGoodCount / n) * 100);
  const digitalResourceAvg5 = Number((((sums.q7DigitalResources + sums.q8SelfLearning) / 2) / n).toFixed(2));
  const digitalResourceGoodPercent = Math.round((resourceGoodCount / n) * 100);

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
    searchPresentAvg5,
    searchPresentGoodPercent,
    digitalResourceAvg5,
    digitalResourceGoodPercent,
    itemAverages: {
      q1Content: Number((sums.q1Content / n).toFixed(2)),
      q2CodingFun: Number((sums.q2CodingFun / n).toFixed(2)),
      q3SafetyAware: Number((sums.q3SafetyAware / n).toFixed(2)),
      q4ToolsMedia: Number((sums.q4ToolsMedia / n).toFixed(2)),
      q5Overall: Number((sums.q5Overall / n).toFixed(2)),
      q6SearchPresent: Number((sums.q6SearchPresent / n).toFixed(2)),
      q7DigitalResources: Number((sums.q7DigitalResources / n).toFixed(2)),
      q8SelfLearning: Number((sums.q8SelfLearning / n).toFixed(2)),
    },
  };
}

// ---------------------------------------------------------------------------
// 3B. Activity 3 Basic Coding Artifact Evaluation (Deliverable #10 & KPI #1)
// ---------------------------------------------------------------------------
export interface CodingArtifactEvalRecord {
  id: string;
  studentName: string;
  gradeRoom: string;
  tool: 'Scratch' | 'Micro:bit' | 'Flowchart / Unplugged' | 'Python / Block Coding';
  artifactTitle: string;
  dateText: string;
  evaluatorName: string;
  problemSolving: number; // 1..4 การออกแบบขั้นตอนแก้ปัญหาอย่างเป็นระบบ
  blockLogic: number; // 1..4 ความถูกต้องของบล็อกคำสั่ง ลูป เงื่อนไข
  debugging: number; // 1..4 การตรวจสอบและแก้ไขข้อผิดพลาด
  realLifeUse: number; // 1..4 การประยุกต์ใช้แก้ปัญหาในชีวิตประจำวัน/การเรียน
  notes: string;
}

export interface CodingArtifactScoreComputed {
  total16: number;
  percent: number;
  qualityLevel: 'ดีเยี่ยม' | 'ดี' | 'พอใช้' | 'ควรปรับปรุง';
  passed: boolean;
}

export function evaluateCodingArtifact(rec: CodingArtifactEvalRecord): CodingArtifactScoreComputed {
  const clamp = (v: number) => Math.max(1, Math.min(4, Math.round(Number(v) || 1)));
  const total16 =
    clamp(rec.problemSolving) +
    clamp(rec.blockLogic) +
    clamp(rec.debugging) +
    clamp(rec.realLifeUse);
  const percent = Math.round((total16 / 16) * 100);
  const qualityLevel: CodingArtifactScoreComputed['qualityLevel'] =
    percent >= 85 ? 'ดีเยี่ยม' : percent >= 70 ? 'ดี' : percent >= 55 ? 'พอใช้' : 'ควรปรับปรุง';
  return {
    total16,
    percent,
    qualityLevel,
    passed: percent >= 70,
  };
}

export interface CodingArtifactSummary {
  count: number;
  passedCount: number;
  passedPercent: number;
  avgPercent: number;
  avgScore16: number;
}

export function computeCodingArtifactSummary(
  records: CodingArtifactEvalRecord[]
): CodingArtifactSummary {
  if (records.length === 0) {
    return { count: 0, passedCount: 0, passedPercent: 0, avgPercent: 0, avgScore16: 0 };
  }
  let sum16 = 0;
  let passedCount = 0;
  for (const rec of records) {
    const c = evaluateCodingArtifact(rec);
    sum16 += c.total16;
    if (c.passed) passedCount += 1;
  }
  const n = records.length;
  return {
    count: n,
    passedCount,
    passedPercent: Math.round((passedCount / n) * 100),
    avgPercent: Math.round(((sum16 / n) / 16) * 100),
    avgScore16: Number((sum16 / n).toFixed(2)),
  };
}

// ---------------------------------------------------------------------------
// 3C. Digital Learning Resource Access Registry & Skill Assessment (Deliverable #9 & KPI #4)
// ---------------------------------------------------------------------------
export type ResourceSkillEvaluatorRole = 'teacher' | 'student' | 'system';

export interface ResourceSkillEvalRecord {
  id: string;
  studentName: string;
  gradeRoom: string;
  evaluatorRole: ResourceSkillEvaluatorRole;
  evaluatorName?: string;
  ownerId?: string;
  dateText: string;
  accessSafe: number; // 1..4 เข้าถึงและล็อกอินใช้งานแหล่งเรียนรู้ดิจิทัลอย่างปลอดภัย
  searchInfo: number; // 1..4 สืบค้นและเลือกใช้สื่อดิจิทัลได้ตรงตามหัวข้อเรียนรู้
  applyLearning: number; // 1..4 นำความรู้จากแหล่งเรียนรู้ดิจิทัลไปแก้ปัญหา/สร้างผลงาน
  selfDirected: number; // 1..4 ใช้งานแหล่งเรียนรู้ดิจิทัลเพื่อพัฒนาตนเองอย่างต่อเนื่อง (Lifelong Learning)
  notes: string;
}

export const RESOURCE_SKILL_CRITERIA = [
  {
    key: 'accessSafe' as const,
    teacherLabel: '1. เข้าถึงและใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียนได้อย่างถูกต้องและปลอดภัย',
    studentLabel: '1. ฉันเข้าใช้งานคลังสื่อและแหล่งเรียนรู้ดิจิทัลของโรงเรียนได้ด้วยตนเองอย่างปลอดภัย',
  },
  {
    key: 'searchInfo' as const,
    teacherLabel: '2. สืบค้น คัดกรอง และเลือกใช้สื่อดิจิทัลตรงตามเรื่องที่เรียนรู้',
    studentLabel: '2. ฉันค้นหาและเลือกใช้หนังสือดิจิทัล ใบงาน หรือห้องแล็บได้ตรงเรื่องที่ต้องการเรียน',
  },
  {
    key: 'applyLearning' as const,
    teacherLabel: '3. นำความรู้จากแหล่งเรียนรู้ดิจิทัลไปประยุกต์แก้ปัญหาและสร้างชิ้นงานได้จริง',
    studentLabel: '3. ฉันนำความรู้จากแหล่งเรียนรู้ดิจิทัลมาช่วยแก้โจทย์และสร้างชิ้นงานได้จริง',
  },
  {
    key: 'selfDirected' as const,
    teacherLabel: '4. ใช้แหล่งเรียนรู้ดิจิทัลต่อยอดการเรียนรู้ด้วยตนเองอย่างต่อเนื่อง (Lifelong Learning)',
    studentLabel: '4. ฉันกลับมาทบทวนและฝึกฝนเพิ่มเติมจากแหล่งเรียนรู้ดิจิทัลด้วยตนเองอย่างต่อเนื่อง',
  },
];

export function evaluateResourceSkillRecord(rec: ResourceSkillEvalRecord): CodingArtifactScoreComputed {
  const clamp = (v: number) => Math.max(1, Math.min(4, Math.round(Number(v) || 1)));
  const total16 =
    clamp(rec.accessSafe) +
    clamp(rec.searchInfo) +
    clamp(rec.applyLearning) +
    clamp(rec.selfDirected);
  const percent = Math.round((total16 / 16) * 100);
  const qualityLevel: CodingArtifactScoreComputed['qualityLevel'] =
    percent >= 85 ? 'ดีเยี่ยม' : percent >= 70 ? 'ดี' : percent >= 55 ? 'พอใช้' : 'ควรปรับปรุง';
  return {
    total16,
    percent,
    qualityLevel,
    passed: percent >= 70,
  };
}

export interface DigitalResourceRegistrySummary {
  totalLogsStudents: number;
  targetStudents: number;
  accessedStudentsCount: number;
  accessPercent: number;
  totalVisits: number;
  avgUniqueResources: number;
  skillEvalCount: number;
  uniqueSkillStudentsCount: number;
  skillPassedCount: number;
  skillPassedPercent: number;
  avgSkillPercent: number;
  avgSkillScore16: number;
  meetsAccess85: boolean;
  topResources: Array<{ resourceId: string; count: number }>;
}

/**
 * Combines explicit digital resource access logs with real PorPor5 platform-activity records
 * so that KPI #4 stats, total visits, unique resource averages, and the Deliverable #9 Registry Table
 * are always 100% mathematically synchronized without double-counting or contradicting each other.
 */
export function buildEffectiveDigitalResourceLogs(
  logs: CloudProject2570ResourceLog[],
  roster: PorPor5StudentRecord[]
): CloudProject2570ResourceLog[] {
  const byKey = new Map<string, CloudProject2570ResourceLog>();
  const keyOf = (name?: string, id?: string) =>
    normalizeStudentNameForMatch(name || '') || (id || '').trim().toLowerCase();

  for (const log of logs) {
    const k = keyOf(log.studentName, log.ownerId);
    if (!k) continue;
    const uniq = Array.from(new Set(log.visitedResources || [])).slice(0, 20);
    const visits = Math.max(1, Number(log.totalVisits) || 1, uniq.length);
    const prev = byKey.get(k);
    if (!prev) {
      byKey.set(k, {
        ...log,
        visitedResources: uniq,
        uniqueResourcesCount: uniq.length,
        totalVisits: visits,
      });
    } else {
      const mergedRes = Array.from(new Set([...(prev.visitedResources || []), ...uniq])).slice(0, 20);
      const preferredOwner =
        log.ownerId && !log.ownerId.startsWith('local_')
          ? log.ownerId
          : prev.ownerId || log.ownerId;
      byKey.set(k, {
        ...prev,
        ...log,
        ownerId: preferredOwner,
        studentName: log.studentName?.trim() || prev.studentName,
        gradeRoom: log.gradeRoom?.trim() || prev.gradeRoom,
        visitedResources: mergedRes,
        uniqueResourcesCount: mergedRes.length,
        totalVisits: Math.max(prev.totalVisits || 1, visits, mergedRes.length),
        selfSkillAccess: log.selfSkillAccess ?? prev.selfSkillAccess,
        selfSkillSearch: log.selfSkillSearch ?? prev.selfSkillSearch,
        selfSkillApply: log.selfSkillApply ?? prev.selfSkillApply,
        selfSkillSelfLearn: log.selfSkillSelfLearn ?? prev.selfSkillSelfLearn,
      });
    }
  }

  for (const r of roster) {
    const derivedResources: string[] = [];
    if ((Number(r.pdpaScore) || 0) > 0 || r.completedModules?.safety) {
      derivedResources.push('module_1_safety');
    }
    if ((Number(r.logicScore) || 0) > 0 || r.completedModules?.thinking) {
      derivedResources.push('module_2_thinking');
    }
    if ((Number(r.codingScore) || 0) > 0 || r.completedModules?.codingLab) {
      derivedResources.push('module_3_coding');
    }
    if ((Number(r.showcaseScore) || 0) > 0 || r.completedModules?.showcase) {
      derivedResources.push('module_4_showcase');
    }
    if (r.examAttempts && r.examAttempts.length > 0) {
      derivedResources.push('exam_arena');
    }

    const hasPlatformActivity =
      derivedResources.length > 0 ||
      (Number(r.totalScore) || 0) > 0 ||
      (Number(r.points) || 0) > 0;
    if (!hasPlatformActivity) continue;

    if (derivedResources.length === 0) {
      derivedResources.push('digital_library_ebook');
    }

    const k = keyOf(r.name, r.id);
    if (!k) continue;
    const prev = byKey.get(k);
    if (prev) {
      const mergedRes = Array.from(new Set([...(prev.visitedResources || []), ...derivedResources])).slice(0, 20);
      byKey.set(k, {
        ...prev,
        visitedResources: mergedRes,
        uniqueResourcesCount: mergedRes.length,
        totalVisits: Math.max(prev.totalVisits || 1, mergedRes.length),
      });
    } else {
      const lastResId = derivedResources[derivedResources.length - 1];
      byKey.set(k, {
        ownerId: r.id || `roster_${k}`,
        studentName: r.name,
        gradeRoom: r.fullGradeText || r.gradeLevelTag || 'ป.4/1',
        totalVisits: Math.max(derivedResources.length, (r.examAttempts?.length || 0) + derivedResources.length),
        uniqueResourcesCount: derivedResources.length,
        visitedResources: derivedResources,
        lastResourceTitle: getDigitalResourceTitle(lastResId),
        lastAccessDateText: r.lastUpdated || 'ซิงก์จากระบบ',
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => (b.totalVisits || 0) - (a.totalVisits || 0));
}

const SAFETY_CORE_RESOURCE_IDS = new Set([
  'module_1_safety',
  'virtual_classroom',
  'digital_library_ebook',
]);

const SEARCH_LIBRARY_RESOURCE_IDS = new Set([
  'internet_search_lab',
  'digital_library_ebook',
  'digital_library_3d',
  'module_2_thinking',
  'unplugged_worksheets',
  'data_processing_lab',
]);

const APPLIED_LAB_RESOURCE_IDS = new Set([
  'module_3_coding',
  'junior_playground',
  'module_4_showcase',
  'stem_projects',
  'data_processing_lab',
  'digital_library_3d',
  'module_2_thinking',
  'exam_arena',
]);

const SELF_DIRECTED_BONUS_IDS = new Set([
  'exam_arena',
  'junior_playground',
  'digital_library_ebook',
  'stem_projects',
]);

/**
 * Automatically evaluates a student's 4 Digital Resource Skill criteria (1–4 each)
 * strictly from their record in the School Digital Learning Resource Access Registry.
 */
export function autoComputeResourceSkillFromLog(
  log: CloudProject2570ResourceLog
): ResourceSkillEvalRecord {
  const uniqueIds = Array.from(new Set(log.visitedResources || []));
  const uniqueCount = Math.max(uniqueIds.length, Number(log.uniqueResourcesCount) || 0);
  const totalVisits = Math.max(
    uniqueCount > 0 ? 1 : 0,
    Number(log.totalVisits) || 0,
    uniqueCount
  );

  const hasSafetyOrCore = uniqueIds.some((id) => SAFETY_CORE_RESOURCE_IDS.has(id));
  const hasSearchOrLibrary = uniqueIds.some((id) => SEARCH_LIBRARY_RESOURCE_IDS.has(id));
  const appliedCount = uniqueIds.filter((id) => APPLIED_LAB_RESOURCE_IDS.has(id)).length;
  const hasSelfBonus = uniqueIds.some((id) => SELF_DIRECTED_BONUS_IDS.has(id));

  // 1. เข้าถึงและใช้งานแหล่งเรียนรู้ดิจิทัลอย่างถูกต้องและปลอดภัย (1–4)
  const accessSafe =
    totalVisits === 0
      ? 1
      : (hasSafetyOrCore && (totalVisits >= 3 || uniqueCount >= 3)) || (uniqueCount >= 4 && totalVisits >= 4)
      ? 4
      : hasSafetyOrCore || totalVisits >= 2 || uniqueCount >= 2
      ? 3
      : 2;

  // 2. สืบค้น คัดกรอง และเลือกใช้สื่อดิจิทัลตรงตามเรื่องที่เรียนรู้ (1–4)
  const searchInfo =
    uniqueCount === 0
      ? 1
      : uniqueCount >= 4 || (uniqueCount >= 3 && hasSearchOrLibrary)
      ? 4
      : uniqueCount >= 2 || (hasSearchOrLibrary && totalVisits >= 2)
      ? 3
      : 2;

  // 3. นำความรู้จากแหล่งเรียนรู้ดิจิทัลไปประยุกต์แก้ปัญหาและสร้างชิ้นงานได้จริง (1–4)
  const applyLearning =
    uniqueCount === 0
      ? 1
      : appliedCount >= 2 || (appliedCount >= 1 && totalVisits >= 4)
      ? 4
      : appliedCount >= 1 || uniqueCount >= 3
      ? 3
      : 2;

  // 4. ใช้แหล่งเรียนรู้ดิจิทัลต่อยอดการเรียนรู้ด้วยตนเองอย่างต่อเนื่อง (Lifelong Learning) (1–4)
  const selfDirected =
    totalVisits === 0
      ? 1
      : totalVisits >= 5 || uniqueCount >= 4 || (uniqueCount >= 3 && hasSelfBonus)
      ? 4
      : totalVisits >= 3 || uniqueCount >= 2
      ? 3
      : 2;

  const stableKey = (
    normalizeStudentNameForMatch(log.studentName) ||
    log.ownerId ||
    'student'
  ).replace(/[^a-zA-Z0-9ก-๙_-]/g, '_');

  return {
    id: `auto_res_skill_${stableKey}`,
    ownerId: log.ownerId,
    studentName: log.studentName,
    gradeRoom: log.gradeRoom || 'ป.4/1',
    evaluatorRole: 'system',
    evaluatorName: 'ระบบประเมินอัตโนมัติ (จากทะเบียนข้อ 9)',
    dateText: log.lastAccessDateText || 'ซิงก์อัตโนมัติ',
    accessSafe,
    searchInfo,
    applyLearning,
    selfDirected,
    notes: `ประเมินอัตโนมัติจากทะเบียน: เข้าใช้ ${totalVisits} ครั้ง · ${uniqueCount} แหล่งเรียนรู้`,
  };
}

/**
 * Resolves the effective list of Digital Resource Skill Evaluations by combining:
 * 1) Explicit teacher & student evaluations (`manualSkillEvals`)
 * 2) Inline student self-assessments embedded on `effectiveLogs`
 * 3) Optional automatic system evaluations derived from `effectiveLogs` (only for students
 *    who do not yet have an explicit teacher evaluation, so teacher overrides always take precedence).
 */
export function resolveEffectiveResourceSkillEvals(params: {
  effectiveLogs: CloudProject2570ResourceLog[];
  manualSkillEvals: ResourceSkillEvalRecord[];
  autoEvaluateFromRegistry: boolean;
}): ResourceSkillEvalRecord[] {
  const { effectiveLogs, manualSkillEvals, autoEvaluateFromRegistry } = params;
  const combined: ResourceSkillEvalRecord[] = [...manualSkillEvals];

  // Include inline student self-evaluations embedded on logs if not already present
  for (const log of effectiveLogs) {
    if (
      typeof log.selfSkillAccess === 'number' &&
      typeof log.selfSkillSearch === 'number' &&
      typeof log.selfSkillApply === 'number' &&
      typeof log.selfSkillSelfLearn === 'number'
    ) {
      const alreadyExists = combined.some(
        (e) =>
          e.evaluatorRole === 'student' &&
          matchesStudentIdentity(e, { uid: log.ownerId, name: log.studentName })
      );
      if (!alreadyExists) {
        combined.push({
          id: `log_self_${log.ownerId}`,
          ownerId: log.ownerId,
          studentName: log.studentName,
          gradeRoom: log.gradeRoom,
          evaluatorRole: 'student',
          evaluatorName: log.studentName,
          dateText: log.lastAccessDateText || '',
          accessSafe: log.selfSkillAccess,
          searchInfo: log.selfSkillSearch,
          applyLearning: log.selfSkillApply,
          selfDirected: log.selfSkillSelfLearn,
          notes: '',
        });
      }
    }
  }

  if (!autoEvaluateFromRegistry) {
    return combined;
  }

  // Add automatic system evaluations for every student in the Registry who does not yet
  // have a manual teacher evaluation (teacher evaluations always override system auto-evals).
  for (const log of effectiveLogs) {
    const hasTeacherEval = combined.some(
      (e) =>
        e.evaluatorRole === 'teacher' &&
        matchesStudentIdentity(e, { uid: log.ownerId, name: log.studentName })
    );
    if (!hasTeacherEval) {
      combined.push(autoComputeResourceSkillFromLog(log));
    }
  }

  return combined;
}

export function computeDigitalResourceRegistrySummary(params: {
  logs: CloudProject2570ResourceLog[];
  skillEvals: ResourceSkillEvalRecord[];
  roster: PorPor5StudentRecord[];
  autoEvaluateFromRegistry?: boolean;
}): DigitalResourceRegistrySummary {
  const { logs, skillEvals, roster, autoEvaluateFromRegistry = false } = params;
  const effectiveLogs = buildEffectiveDigitalResourceLogs(logs, roster);
  const accessedKeys = new Set<string>();
  const resourceFreq = new Map<string, number>();
  let totalVisits = 0;
  let uniqueSum = 0;

  for (const log of effectiveLogs) {
    const key = normalizeStudentNameForMatch(log.studentName) || (log.ownerId || '').trim().toLowerCase();
    if (key) accessedKeys.add(key);
    totalVisits += Math.max(1, Number(log.totalVisits) || 1);
    const uniq = Array.from(new Set(log.visitedResources || []));
    uniqueSum += Math.max(1, uniq.length);
    for (const rid of uniq) {
      resourceFreq.set(rid, (resourceFreq.get(rid) || 0) + 1);
    }
  }

  const rosterKeys = new Set<string>();
  for (const r of roster) {
    const key = normalizeStudentNameForMatch(r.name) || (r.id || '').trim().toLowerCase();
    if (key) rosterKeys.add(key);
  }

  const targetStudents = new Set<string>([...rosterKeys, ...accessedKeys]).size;
  const accessedStudentsCount = accessedKeys.size;
  const accessPercent =
    targetStudents > 0 ? Math.min(100, Math.round((accessedStudentsCount / targetStudents) * 100)) : 0;

  const combinedEvals = resolveEffectiveResourceSkillEvals({
    effectiveLogs,
    manualSkillEvals: skillEvals,
    autoEvaluateFromRegistry,
  });

  // Deduplicate skill evaluations to 1 authoritative evaluation per unique student
  // Priority: teacher (3) > system (2) > student self-eval (1)
  const skillRolePriority = (role: ResourceSkillEvaluatorRole) =>
    role === 'teacher' ? 3 : role === 'system' ? 2 : 1;
  const authoritativeByStudent = new Map<
    string,
    { priority: number; total16: number; passed: boolean }
  >();
  for (const ev of combinedEvals) {
    const c = evaluateResourceSkillRecord(ev);
    const stuKey =
      normalizeStudentNameForMatch(ev.studentName || '') ||
      (ev.ownerId || ev.id || '').trim().toLowerCase();
    if (!stuKey) continue;
    const prio = skillRolePriority(ev.evaluatorRole);
    const prev = authoritativeByStudent.get(stuKey);
    if (!prev || prio > prev.priority) {
      authoritativeByStudent.set(stuKey, {
        priority: prio,
        total16: c.total16,
        passed: c.passed,
      });
    }
  }

  let skillSum16 = 0;
  let skillPassedCount = 0;
  authoritativeByStudent.forEach((entry) => {
    skillSum16 += entry.total16;
    if (entry.passed) skillPassedCount += 1;
  });

  const skillEvalCount = combinedEvals.length;
  const uniqueSkillStudentsCount = authoritativeByStudent.size;
  const skillPassedPercent =
    uniqueSkillStudentsCount > 0
      ? Math.round((skillPassedCount / uniqueSkillStudentsCount) * 100)
      : 0;
  const avgSkillPercent =
    uniqueSkillStudentsCount > 0
      ? Math.round(((skillSum16 / uniqueSkillStudentsCount) / 16) * 100)
      : 0;
  const avgSkillScore16 =
    uniqueSkillStudentsCount > 0
      ? Number((skillSum16 / uniqueSkillStudentsCount).toFixed(2))
      : 0;

  const topResources = Array.from(resourceFreq.entries())
    .map(([resourceId, count]) => ({ resourceId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalLogsStudents: effectiveLogs.length,
    targetStudents,
    accessedStudentsCount,
    accessPercent,
    totalVisits,
    avgUniqueResources:
      effectiveLogs.length > 0 ? Number((uniqueSum / effectiveLogs.length).toFixed(1)) : 0,
    skillEvalCount,
    uniqueSkillStudentsCount,
    skillPassedCount,
    skillPassedPercent,
    avgSkillPercent,
    avgSkillScore16,
    meetsAccess85: targetStudents > 0 && accessPercent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent,
    topResources,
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
  isJudged: boolean;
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
    const isJudged = Boolean(existing);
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
      isJudged,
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
// 5. Overall Project 2570 Report Synthesizer (Revised 4 Official KPIs >= 85%)
// ---------------------------------------------------------------------------
export interface OfficialProjectKpiItem {
  kpiNo: 1 | 2 | 3 | 4;
  title: string;
  targetText: string;
  methods: string;
  tools: string;
  achievedPercent: number;
  detailText: string;
  passed: boolean;
}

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
  codingArtifactSummary: CodingArtifactSummary;
  digitalResourceSummary: DigitalResourceRegistrySummary;
  contestEntriesCount: number;
  examAttemptsCount: number;
  avgExamPercent: number;
  officialKpis: OfficialProjectKpiItem[];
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
  codingArtifactEvals?: CodingArtifactEvalRecord[];
  digitalResourceLogs?: CloudProject2570ResourceLog[];
  resourceSkillEvals?: ResourceSkillEvalRecord[];
  autoEvaluateResourceSkill?: boolean;
  autoEvaluateBehavior?: boolean;
  projects?: ShowcaseProject[];
}): Project2570KpiSummary {
  const {
    roster,
    examHistory,
    sessions,
    behaviorRecords,
    surveys,
    contestEntries,
    codingArtifactEvals = [],
    digitalResourceLogs = [],
    resourceSkillEvals = [],
    autoEvaluateResourceSkill = false,
    autoEvaluateBehavior = false,
    projects = [],
  } = params;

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
  const effectiveResourceLogs = buildEffectiveDigitalResourceLogs(digitalResourceLogs, roster);
  const effectiveBehaviorRecords = autoEvaluateBehavior
    ? resolveEffectiveBehaviorRecords({
        roster,
        manualBehaviorRecords: behaviorRecords,
        autoEvaluateBehavior: true,
        effectiveResourceLogs,
        projects,
        codingArtifactEvals,
        surveys,
      })
    : behaviorRecords;
  const behaviorSummary = computeBehaviorSummary(effectiveBehaviorRecords);
  const satisfactionSummary = computeSatisfactionSummary(surveys);
  const codingArtifactSummary = computeCodingArtifactSummary(codingArtifactEvals);
  const digitalResourceSummary = computeDigitalResourceRegistrySummary({
    logs: digitalResourceLogs,
    skillEvals: resourceSkillEvals,
    roster,
    autoEvaluateFromRegistry: autoEvaluateResourceSkill,
  });

  const avgExamPercent =
    examHistory.length > 0
      ? Math.round(examHistory.reduce((acc, e) => acc + (Number(e.percent) || 0), 0) / examHistory.length)
      : 0;

  const meets85PassTarget =
    totalStudentsAssessed > 0
      ? passedStudentsPercent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent
      : false;
  const meetsCtGoodTarget = totalStudentsAssessed > 0 && ctAvg4 >= 3.0;

  const keyOfStudent = (name?: string, fallbackId?: string) =>
    normalizeStudentNameForMatch(name || '') || (fallbackId || '').trim().toLowerCase();

  // --- Official KPI #1 (Page 5): ผู้เรียนร้อยละ 85 ได้รับการพัฒนาทักษะการเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหาฯ ---
  // Harmonized with Activity 3 pass criteria and evaluated per unique student (prevents small-sample artifact selection bias)
  const kpi1StudentStatus = new Map<string, boolean>();
  let rosterCodingPassedCount = 0;
  for (const r of roster) {
    const k = keyOfStudent(r.name, r.id);
    if (!k) continue;
    const passed =
      Boolean(r.completedModules?.codingLab) ||
      (Number(r.codingScore) || 0) >= 15 ||
      (Number(r.indicator2) || 0) >= 3;
    kpi1StudentStatus.set(k, passed);
    if (passed) rosterCodingPassedCount += 1;
  }
  // Aggregate coding artifacts per unique student (direct teacher artifact evaluation verifies/updates that student)
  const artifactByStudent = new Map<string, { sum16: number; count: number }>();
  for (const art of codingArtifactEvals) {
    const k = keyOfStudent(art.studentName, art.id);
    if (!k) continue;
    const sc = evaluateCodingArtifact(art);
    const prev = artifactByStudent.get(k);
    if (prev) {
      prev.sum16 += sc.total16;
      prev.count += 1;
    } else {
      artifactByStudent.set(k, { sum16: sc.total16, count: 1 });
    }
  }
  artifactByStudent.forEach((agg, k) => {
    const avg16 = agg.sum16 / Math.max(1, agg.count);
    const passedArt = Math.round((avg16 / 16) * 100) >= 70;
    kpi1StudentStatus.set(k, passedArt);
  });

  const kpi1Denominator = kpi1StudentStatus.size;
  let kpi1PassedStudents = 0;
  kpi1StudentStatus.forEach((passed) => {
    if (passed) kpi1PassedStudents += 1;
  });
  const kpi1Percent =
    kpi1Denominator > 0 ? Math.round((kpi1PassedStudents / kpi1Denominator) * 100) : 0;
  const kpi1ConductedAtt =
    hoursSummary.completedSessions + hoursSummary.inProgressSessions > 0
      ? hoursSummary.conductedAvgAttendancePercent
      : hoursSummary.avgAttendancePercent;
  const kpi1Detail =
    codingArtifactSummary.count > 0
      ? `ผู้เรียนผ่านเกณฑ์โค้ดดิ้ง ${kpi1PassedStudents}/${kpi1Denominator} คน (${kpi1Percent}%) · ตรวจชิ้นงานข้อ 10 แล้ว ${codingArtifactSummary.count} ชิ้น (ผ่าน ${codingArtifactSummary.passedCount} ชิ้น)`
      : `ผู้เรียนพัฒนาทักษะโค้ดดิ้ง ${rosterCodingPassedCount}/${totalStudentsAssessed} คน (${kpi1Percent}%) · เข้าร่วมปฏิบัติเฉลี่ย ${kpi1ConductedAtt}%`;

  // --- Official KPI #2 (Page 5): ผู้เรียนร้อยละ 85 ได้รับส่งเสริมการใช้เทคโนโลยีเพื่อการสืบค้นและนำเสนอข้อมูล ---
  // Strictly uses the 2 official tools on PDF Page 5: (1) Work Rubric (per-student merge of PorPor5 Indicator 3 + judged Contest Rubrics without small-sample selection bias) + (2) Questionnaire (q6)
  const kpi2WorkByStudent = new Map<string, boolean>();
  let rosterSearchPresentCount = 0;
  for (const r of roster) {
    const k = keyOfStudent(r.name, r.id);
    if (!k) continue;
    const passed =
      Boolean(r.completedModules?.showcase) ||
      (Number(r.showcaseScore) || 0) >= 10 ||
      (Number(r.indicator3) || 0) >= 3;
    kpi2WorkByStudent.set(k, passed);
    if (passed) rosterSearchPresentCount += 1;
  }
  const judgedContestEntries = contestEntries.filter((c) => c.isJudged !== false);
  const contestPassedCount = judgedContestEntries.filter((c) => c.rubricTotal16 >= 12).length;
  const contestPassedPercent =
    judgedContestEntries.length > 0
      ? Math.round((contestPassedCount / judgedContestEntries.length) * 100)
      : 0;

  const judgedByStudent = new Map<string, number>();
  for (const entry of judgedContestEntries) {
    const k = keyOfStudent(entry.project.studentName, entry.project.id);
    if (!k) continue;
    const prevBest = judgedByStudent.get(k) ?? -1;
    if (entry.rubricTotal16 > prevBest) {
      judgedByStudent.set(k, entry.rubricTotal16);
    }
  }
  judgedByStudent.forEach((bestRubric16, k) => {
    kpi2WorkByStudent.set(k, bestRubric16 >= 12);
  });

  const kpi2WorkDenominator = kpi2WorkByStudent.size;
  let kpi2WorkPassedStudents = 0;
  kpi2WorkByStudent.forEach((passed) => {
    if (passed) kpi2WorkPassedStudents += 1;
  });
  const kpi2WorkPercent =
    kpi2WorkDenominator > 0 ? Math.round((kpi2WorkPassedStudents / kpi2WorkDenominator) * 100) : 0;

  const kpi2Signals: number[] = [];
  if (kpi2WorkDenominator > 0) {
    kpi2Signals.push(kpi2WorkPercent);
  }
  if (surveys.length > 0) {
    kpi2Signals.push(satisfactionSummary.searchPresentGoodPercent);
  }
  const kpi2Percent =
    kpi2Signals.length > 0
      ? Math.round(kpi2Signals.reduce((a, b) => a + b, 0) / kpi2Signals.length)
      : 0;
  const rubricSummaryText =
    judgedContestEntries.length > 0 && totalStudentsAssessed > 0
      ? `ผลงานสืบค้น/นำเสนอผ่านเกณฑ์ ${kpi2WorkPassedStudents}/${kpi2WorkDenominator} คน (${kpi2WorkPercent}% · กรรมการตรวจ Rubric แล้ว ${judgedContestEntries.length} ชิ้น)`
      : judgedContestEntries.length > 0
      ? `Rubric ผลงานที่ประเมินแล้ว ${contestPassedCount}/${judgedContestEntries.length} ชิ้น (${contestPassedPercent}%)`
      : totalStudentsAssessed > 0
      ? `ผลงานสืบค้น/นำเสนอ ปพ.5 ผ่านเกณฑ์ ${rosterSearchPresentCount}/${totalStudentsAssessed} คน (${kpi2WorkPercent}%)`
      : `รอคณะกรรมการประเมิน Rubric (${contestEntries.length} โครงงาน)`;
  const kpi2Detail =
    surveys.length > 0
      ? `${rubricSummaryText} · แบบสอบถามสืบค้น/นำเสนอ ${satisfactionSummary.searchPresentGoodPercent}% (${satisfactionSummary.searchPresentAvg5.toFixed(2)}/5)`
      : `${rubricSummaryText} · ยังไม่มีผู้ตอบแบบสอบถาม`;

  // --- Official KPI #3 (Page 5): ผู้เรียนร้อยละ 85 ได้รับการปลูกฝังการใช้งานเทคโนโลยีอย่างมีจริยธรรมและปลอดภัย ---
  // Evaluated per unique student with priority: teacher > system > student self-eval
  const rosterSafetyCount = roster.filter(
    (r) =>
      Boolean(r.completedModules?.safety) ||
      (Number(r.pdpaScore) || 0) >= 12 ||
      (Number(r.indicator4) || 0) >= 3
  ).length;
  const rosterSafetyPercent =
    totalStudentsAssessed > 0 ? Math.round((rosterSafetyCount / totalStudentsAssessed) * 100) : 0;
  const kpi3Percent =
    behaviorSummary.uniqueStudentsCount > 0
      ? behaviorSummary.uniqueStudentsPassedPercent
      : rosterSafetyPercent;
  const kpi3Detail =
    behaviorSummary.uniqueStudentsCount > 0
      ? `ผู้เรียนผ่านระดับดีขึ้นไป ${behaviorSummary.uniqueStudentsPassedCount}/${behaviorSummary.uniqueStudentsCount} คน (${behaviorSummary.uniqueStudentsPassedPercent}% · จาก ${behaviorSummary.count} รายการ · พฤติกรรม ${behaviorSummary.behaviorAvg4.toFixed(2)}/4 · อภิปราย ${behaviorSummary.discussionAvg4.toFixed(2)}/4)`
      : `ผ่านเกณฑ์ PDPA & ICT ปลอดภัย ${rosterSafetyCount}/${totalStudentsAssessed} คน (${rosterSafetyPercent}%)`;

  // --- Official KPI #4 (Page 5): ผู้เรียนร้อยละ 85 สามารถเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน ---
  // Uses deduplicated 1-per-student authoritative resource skill evaluation (teacher > system > student)
  const kpi4Percent =
    digitalResourceSummary.uniqueSkillStudentsCount > 0 && digitalResourceSummary.targetStudents > 0
      ? Math.round((digitalResourceSummary.accessPercent + digitalResourceSummary.skillPassedPercent) / 2)
      : digitalResourceSummary.targetStudents > 0
      ? digitalResourceSummary.accessPercent
      : satisfactionSummary.count > 0
      ? satisfactionSummary.digitalResourceGoodPercent
      : 0;
  const kpi4Detail =
    `เข้าถึง ${digitalResourceSummary.accessedStudentsCount}/${digitalResourceSummary.targetStudents} คน (${digitalResourceSummary.accessPercent}% · ${digitalResourceSummary.totalVisits} ครั้ง)` +
    (digitalResourceSummary.uniqueSkillStudentsCount > 0
      ? ` · ประเมินทักษะผ่าน ${digitalResourceSummary.skillPassedCount}/${digitalResourceSummary.uniqueSkillStudentsCount} คน (${digitalResourceSummary.skillPassedPercent}%)`
      : '');

  const officialKpis: OfficialProjectKpiItem[] = [
    {
      kpiNo: 1,
      title: '1. ผู้เรียนร้อยละ 85 ได้รับการพัฒนาทักษะการเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหาในชีวิตประจำวันและในการเรียนรู้ได้อย่างเป็นระบบ',
      targetText: '≥ ร้อยละ 85',
      methods: 'สังเกตการเข้าร่วมกิจกรรม / ประเมินผลงานที่ผู้เรียนสร้างขึ้น',
      tools: 'แบบบันทึกการเข้าร่วมกิจกรรม · แบบประเมินชิ้นงาน',
      achievedPercent: kpi1Percent,
      detailText: kpi1Detail,
      passed: kpi1Percent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent,
    },
    {
      kpiNo: 2,
      title: '2. ผู้เรียนร้อยละ 85 ได้รับส่งเสริมการใช้เทคโนโลยีเพื่อการสืบค้นและนำเสนอข้อมูล',
      targetText: '≥ ร้อยละ 85',
      methods: 'ตรวจสอบความสมบูรณ์และคุณภาพของผลงาน / สอบถามและสังเกตการนำเสนอของผู้เรียน',
      tools: 'แบบประเมินผลงาน (Rubric) · แบบสอบถาม',
      achievedPercent: kpi2Percent,
      detailText: kpi2Detail,
      passed: kpi2Percent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent,
    },
    {
      kpiNo: 3,
      title: '3. ผู้เรียนร้อยละ 85 ได้รับการปลูกฝังการใช้งานเทคโนโลยีอย่างมีจริยธรรมและปลอดภัย',
      targetText: '≥ ร้อยละ 85',
      methods: 'สังเกตพฤติกรรมการใช้งานเทคโนโลยี / การอภิปรายแลกเปลี่ยนเรียนรู้',
      tools: 'แบบบันทึกพฤติกรรม · แบบประเมินการอภิปราย',
      achievedPercent: kpi3Percent,
      detailText: kpi3Detail,
      passed: kpi3Percent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent,
    },
    {
      kpiNo: 4,
      title: '4. ผู้เรียนร้อยละ 85 สามารถเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน',
      targetText: '≥ ร้อยละ 85',
      methods: 'ตรวจสอบสถิติ/บันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน / ประเมินทักษะการใช้งานแหล่งเรียนรู้ดิจิทัล',
      tools: 'ทะเบียนบันทึกการเข้าใช้แหล่งเรียนรู้ดิจิทัล · แบบประเมินการใช้แหล่งเรียนรู้ดิจิทัล',
      achievedPercent: kpi4Percent,
      detailText: kpi4Detail,
      passed: kpi4Percent >= CODER_KIDS_PROJECT_2570_META.targetPassPercent,
    },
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
    codingArtifactSummary,
    digitalResourceSummary,
    contestEntriesCount: contestEntries.length,
    examAttemptsCount: examHistory.length,
    avgExamPercent,
    officialKpis,
    overallPassedKpiCount: officialKpis.filter((k) => k.passed).length,
    totalKpiCount: officialKpis.length,
  };
}

// ---------------------------------------------------------------------------
// LocalStorage Persistence Helpers (Instant Offline-First State)
// ---------------------------------------------------------------------------
export interface Project2570LocalState {
  sessions: PracticeSessionRecord[];
  behaviorRecords: BehaviorDiscussionRecord[];
  surveys: SatisfactionSurveyRecord[];
  codingArtifactEvals: CodingArtifactEvalRecord[];
  resourceSkillEvals: ResourceSkillEvalRecord[];
  contestRubrics: Record<string, ContestJudgeRubric>;
  contestExtraVotes: Record<string, number>;
  votedProjectIds: string[];
  budgetSpentByActivity: Record<ProjectActivityNo, number>;
  autoSyncHours?: boolean;
  autoSyncResourceSkill?: boolean;
  autoSyncBehavior?: boolean;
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
    codingArtifactEvals: [],
    resourceSkillEvals: [],
    contestRubrics: {},
    contestExtraVotes: {},
    votedProjectIds: [],
    budgetSpentByActivity: { 1: 0, 2: 0, 3: 0, 4: 0 },
    autoSyncHours: true,
    autoSyncResourceSkill: true,
    autoSyncBehavior: true,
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
      codingArtifactEvals: Array.isArray(parsed.codingArtifactEvals) ? parsed.codingArtifactEvals : [],
      resourceSkillEvals: Array.isArray(parsed.resourceSkillEvals) ? parsed.resourceSkillEvals : [],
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
      autoSyncResourceSkill:
        typeof parsed.autoSyncResourceSkill === 'boolean' ? parsed.autoSyncResourceSkill : true,
      autoSyncBehavior:
        typeof parsed.autoSyncBehavior === 'boolean' ? parsed.autoSyncBehavior : true,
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

