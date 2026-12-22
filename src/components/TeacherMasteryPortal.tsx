import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  GraduationCap,
  FileSpreadsheet,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Search,
  Plus,
  X,
  ClipboardCheck,
  Save,
  RefreshCw,
  Users,
  ExternalLink,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';
import { UserProfile } from '../types/index.ts';
import type { ClassroomPolicyConfig } from '../utils/classroomPolicyStore.ts';
import { TeacherOperationsPanel } from './TeacherOperationsPanel.tsx';
import { soundEffects } from '../utils/soundEffects.ts';
import {
  PorPor5StudentRecord,
  PORPOR5_SYNC_EVENT,
  computeAutoScoresFromTelemetry,
  getImmediatePorPor5Roster,
  syncPorPor5RosterWithCloud,
  recalculateFromIndicators,
  savePorPor5Records,
  parseGradeAndRoom,
} from '../utils/porPor5SyncStore.ts';
import { loadExamHistory } from '../utils/examHistoryStore.ts';
import { TARGET_SPREADSHEET_ID } from '../services/googleSheetsService.ts';
import {
  buildOfficialSignatureHtml,
  escapePrintHtml,
  formatThaiPrintDate,
  formatThaiPrintDateTime,
  printHtmlDocument,
} from '../utils/printDocument.ts';
import {
  computePorPor5AggregateStats,
  matchesFlexibleSearch,
  sortThaiRoomLabels,
} from '../utils/studentSearchUtils.ts';

interface TeacherMasteryPortalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProfile?: UserProfile;
  profiles?: UserProfile[];
  currentPoints?: number;
  moduleProgress?: {
    safety?: boolean;
    thinking?: boolean;
    codingLab?: boolean;
    showcase?: boolean;
  };
  claimedActivities?: readonly string[];
  onOpenAssessmentReport?: () => void;
  classroomPolicy?: ClassroomPolicyConfig;
  onPolicyChange?: (next: ClassroomPolicyConfig) => void;
}

const CURRICULUM_INDICATORS = {
  'ป.4': [
    { code: 'ว 4.2 ป.4/1', name: 'ใช้เหตุผลเชิงตรรกะในการแก้ปัญหาและอธิบายการทำงาน' },
    { code: 'ว 4.2 ป.4/2', name: 'ออกแบบและเขียนโปรแกรมอย่างง่าย ตรวจหาข้อผิดพลาด' },
    { code: 'ว 4.2 ป.4/3', name: 'ใช้อินเทอร์เน็ตค้นหาความรู้และประเมินความน่าเชื่อถือ' },
    { code: 'ว 4.2 ป.4/4', name: 'รวบรวม ประมวลผล นำเสนอข้อมูลสารสนเทศตามวัตถุประสงค์' },
  ],
  'ป.5': [
    { code: 'ว 4.2 ป.5/1', name: 'ใช้เหตุผลเชิงตรรกะในการคาดการณ์ผลลัพธ์จากปัญหาอย่างง่าย' },
    { code: 'ว 4.2 ป.5/2', name: 'ออกแบบและเขียนโปรแกรม ตรวจหาและแก้ไขข้อผิดพลาด (Debug)' },
    { code: 'ว 4.2 ป.5/3', name: 'ใช้อินเทอร์เน็ตค้นหาข้อมูลอย่างมีประสิทธิภาพ ประเมินความน่าเชื่อถือ' },
    { code: 'ว 4.2 ป.5/4', name: 'ใช้เทคโนโลยีสารสนเทศอย่างปลอดภัย มีมารยาท เข้าใจสิทธิและหน้าที่' },
  ],
  'ป.6': [
    { code: 'ว 4.2 ป.6/1', name: 'ใช้เหตุผลเชิงตรรกะในการอธิบายและออกแบบวิธีการแก้ปัญหาที่ซับซ้อน' },
    { code: 'ว 4.2 ป.6/2', name: 'ออกแบบและเขียนโปรแกรมเพื่อแก้ปัญหา ตรวจหาข้อผิดพลาดของโปรแกรม' },
    { code: 'ว 4.2 ป.6/3', name: 'ใช้อินเทอร์เน็ตสืบค้นข้อมูลอย่างมีประสิทธิภาพ ประเมินความน่าเชื่อถือของข้อมูล' },
    { code: 'ว 4.2 ป.6/4', name: 'ใช้เทคโนโลยีสารสนเทศทำงานร่วมกันอย่างปลอดภัย เข้าใจสิทธิและหน้าที่ตนเอง' },
  ],
};

const LESSON_PLANS_5E = [
  {
    grade: 'ป.4',
    title: 'แผนการจัดการเรียนรู้ที่ 1: ตะลุยเขาวงกตด้วยอัลกอริทึม (Decomposition & Pattern)',
    hours: '2 คาบ (100 นาที)',
    steps: {
      engagement: 'ขั้นสร้างความสนใจ (15 นาที): ครูเปิดคลิปสั้นหุ่นยนต์ส่งของหลงทางในโกดัง ให้นักเรียนช่วยกันคิดหาสาเหตุ',
      exploration: 'ขั้นสำรวจและค้นหา (30 นาที): นักเรียนแบ่งกลุ่ม 3-4 คน เล่นเกม Algorithm Puzzle บนแท็บเล็ต Coder Kids',
      explanation: 'ขั้นอธิบายและลงข้อสรุป (25 นาที): ตัวแทนกลุ่มนำเสนอขั้นตอนการเดินหน้า เลี้ยวซ้าย-ขวา และการตรวจจับสิ่งกีดขวาง',
      elaboration: 'ขั้นขยายความรู้ (20 นาที): ให้นักเรียนเขียนผังงาน Flowchart จำลองขั้นตอนการเดินออกจากบ้านมาโรงเรียน',
      evaluation: 'ขั้นประเมินผล (10 นาที): ทำแบบทดสอบสั้น 5 ข้อ และประเมินสมรรถนะตามเกณฑ์รูบริก ว 4.2 ป.4/1',
    },
  },
  {
    grade: 'ป.5',
    title: 'แผนการจัดการเรียนรู้ที่ 2: แปลงผักอัจฉริยะ IoT และการเขียนโปรแกรมเงื่อนไข If-Else',
    hours: '3 คาบ (150 นาที)',
    steps: {
      engagement: 'ขั้นสร้างความสนใจ (15 นาที): คุณครูนำต้นไม้ที่เหี่ยวเฉามาให้สังเกต พร้อมถามว่า "ถ้าเราไปเที่ยวเสาร์-อาทิตย์จะดูแลต้นไม้อย่างไร?"',
      exploration: 'ขั้นสำรวจและค้นหา (45 นาที): นักเรียนทดลองนำเซ็นเซอร์วัดความชื้นปักลงดินแห้งและดินเปียกเพื่อดูค่าตัวเลขบน Micro:bit',
      explanation: 'ขั้นอธิบายและลงข้อสรุป (30 นาที): อภิปรายคำสั่งเงื่อนไข If soilMoisture < 300 Then เปิดน้ำ Else ปิดน้ำ',
      elaboration: 'ขั้นขยายความรู้ (40 นาที): ต่อยอดระบบให้ส่งเสียงร้องเตือน Buzzer เมื่อน้ำในถังสำรองหมด',
      evaluation: 'ขั้นประเมินผล (20 นาที): ทดสอบโครงงานแปลงผักจริงและบันทึกผลการประเมินลง ปพ.5 ว 4.2 ป.5/2',
    },
  },
  {
    grade: 'ป.6',
    title: 'แผนการจัดการเรียนรู้ที่ 3: ป้องกันภัย Deepfake & ไซเบอร์ไฮยีน (PDPA & Netiquette)',
    hours: '2 คาบ (100 นาที)',
    steps: {
      engagement: 'ขั้นสร้างความสนใจ (15 นาที): ครูฉายภาพ AI Deepfake ดาราชื่อดังพูดขายของปลอม ให้นักเรียนทายว่าจริงหรือปลอม',
      exploration: 'ขั้นสำรวจและค้นหา (35 นาที): ใช้อุปกรณ์แว่นขยายใน AiPromptLab ส่องหารอยต่อ แสงสะท้อนในตา และการเคลื่อนไหวริมฝีปาก',
      explanation: 'ขั้นอธิบายและลงข้อสรุป (20 นาที): สรุป 5 วิธีสังเกตข่าวปลอม และกฎหมาย PDPA การนำรูปผู้อื่นไปโพสต์ประจาน',
      elaboration: 'ขั้นขยายความรู้ (20 นาที): นักเรียนสร้างโปสเตอร์ดิจิทัล "รู้ทันภัยไซเบอร์" เพื่อติดบอร์ดประชาสัมพันธ์หน้าห้อง',
      evaluation: 'ขั้นประเมินผล (10 นาที): ทำแบบทดสอบความตระหนักรู้ด้านความปลอดภัยดิจิทัล ว 4.2 ป.6/4',
    },
  },
];

export const TeacherMasteryPortal: React.FC<TeacherMasteryPortalProps> = ({
  isOpen,
  onClose,
  currentProfile,
  profiles,
  currentPoints,
  moduleProgress,
  claimedActivities,
  onOpenAssessmentReport,
  classroomPolicy,
  onPolicyChange,
}) => {
  const [activeTab, setActiveTab] = useState<'porpor5' | 'lesson5e' | 'rubricGuide' | 'operations'>('porpor5');
  const [selectedGrade, setSelectedGrade] = useState<'all' | 'ป.4' | 'ป.5' | 'ป.6'>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<PorPor5StudentRecord[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string>('');
  const [showAddStudentForm, setShowAddStudentForm] = useState(false);
  const [newStudentCode, setNewStudentCode] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentNickname, setNewStudentNickname] = useState('');
  const [newStudentGrade, setNewStudentGrade] = useState<string>('ป.4/1');

  const handleCloudSync = useCallback(
    async (writeBackToGoogleSheets: boolean = false) => {
      setIsSyncing(true);
      const localExams = loadExamHistory();
      try {
        const res = await syncPorPor5RosterWithCloud({
          currentProfile,
          profiles,
          currentPoints,
          moduleProgress,
          claimedActivities,
          examHistory: localExams,
          writeBackToGoogleSheets,
        });
        setStudents(res.records);
        setSyncStatusMessage(res.message);
      } catch {
        // Fallback to immediate local roster
        const local = getImmediatePorPor5Roster({
          currentProfile,
          profiles,
          currentPoints,
          moduleProgress,
          claimedActivities,
          examHistory: localExams,
        });
        setStudents(local);
      } finally {
        setIsSyncing(false);
      }
    },
    [currentProfile, profiles, currentPoints, moduleProgress, claimedActivities]
  );

  // Load real students immediately when opened and sync with cloud
  useEffect(() => {
    if (!isOpen) return;
    const immediate = getImmediatePorPor5Roster({
      currentProfile,
      profiles,
      currentPoints,
      moduleProgress,
      claimedActivities,
      examHistory: loadExamHistory(),
    });
    setStudents(immediate);
    void handleCloudSync(false);
  }, [isOpen, currentProfile, profiles, currentPoints, moduleProgress, claimedActivities, handleCloudSync]);

  // Listen for real-time updates from TeacherAssessmentReportModal
  useEffect(() => {
    const onExternalSync = (e: Event) => {
      const custom = e as CustomEvent<PorPor5StudentRecord[]>;
      if (Array.isArray(custom.detail)) {
        setStudents(custom.detail);
      }
    };
    window.addEventListener(PORPOR5_SYNC_EVENT, onExternalSync);
    return () => window.removeEventListener(PORPOR5_SYNC_EVENT, onExternalSync);
  }, []);

  const availableRooms = useMemo(() => {
    const scoped =
      selectedGrade === 'all'
        ? students
        : students.filter((s) => s.gradeLevelTag === selectedGrade);
    return sortThaiRoomLabels(Array.from(new Set(scoped.map((s) => s.fullGradeText))));
  }, [students, selectedGrade]);

  useEffect(() => {
    if (selectedRoom !== 'all' && !availableRooms.includes(selectedRoom)) {
      setSelectedRoom('all');
    }
  }, [availableRooms, selectedRoom]);

  if (!isOpen) return null;

  const gradeCounts = {
    all: students.length,
    'ป.4': students.filter((s) => s.gradeLevelTag === 'ป.4').length,
    'ป.5': students.filter((s) => s.gradeLevelTag === 'ป.5').length,
    'ป.6': students.filter((s) => s.gradeLevelTag === 'ป.6').length,
  };

  const filteredStudents = students.filter((s) => {
    const matchGrade = selectedGrade === 'all' || s.gradeLevelTag === selectedGrade;
    const matchRoom = selectedRoom === 'all' || s.fullGradeText === selectedRoom;
    const matchQuery = matchesFlexibleSearch(
      searchQuery,
      [s.name, s.nickname, s.studentId, s.school, s.sourceLabel, s.notes],
      [s.fullGradeText, s.room]
    );
    return matchGrade && matchRoom && matchQuery;
  });

  const isFilterActive =
    selectedGrade !== 'all' || selectedRoom !== 'all' || searchQuery.trim().length > 0;
  const filteredStats = computePorPor5AggregateStats(filteredStudents);

  // Update a single student's indicator score & automatically sync 100-point score with TeacherAssessmentReportModal
  const updateIndicatorScore = (
    id: string,
    field: 'indicator1' | 'indicator2' | 'indicator3' | 'indicator4',
    val: number
  ) => {
    setStudents((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? recalculateFromIndicators(s, { [field]: val }) : s
      );
      savePorPor5Records(updated);
      return updated;
    });
  };

  const updateStudentNote = (id: string, notes: string) => {
    setStudents((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? recalculateFromIndicators(s, { notes }) : s
      );
      savePorPor5Records(updated);
      return updated;
    });
  };

  const handleAddRealStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim()) return;
    const { gradeLevelTag, room, fullGradeText } = parseGradeAndRoom(newStudentGrade);
    const code = newStudentCode.trim() || `CK-2569-${1000 + students.length + 1}`;
    const newRec: PorPor5StudentRecord = {
      id: `manual_${Date.now()}`,
      studentId: code,
      name: newStudentName.trim(),
      nickname: newStudentNickname.trim() || '',
      gradeLevelTag,
      room,
      fullGradeText,
      school: currentProfile?.school || 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🧑‍💻',
      email: `${code}@anubalnara.ac.th`,
      points: 0,
      indicator1: 1,
      indicator2: 1,
      indicator3: 1,
      indicator4: 1,
      pdpaScore: 0,
      logicScore: 0,
      codingScore: 0,
      showcaseScore: 0,
      totalScore: 0,
      rubricAvg: 1.0,
      gradeLevel: 'ควรปรับปรุง (1)',
      status: 'ปรับปรุง',
      attendancePercent: 0,
      notes: 'เพิ่มรายชื่อนักเรียนใหม่ในระบบ ปพ.5 (รอผลการเรียนจริง)',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'ครูเพิ่มในระบบ ปพ.5',
      lastUpdated: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
    };

    const updated = [newRec, ...students];
    setStudents(updated);
    savePorPor5Records(updated);

    // Also register with server API so it persists across sessions
    void (async () => {
      const { getFirebaseAuthHeaders } = await import('../services/googleSheetsService.ts');
      const authHeaders = await getFirebaseAuthHeaders();
      await fetch('/api/students/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          id: newRec.id,
          name: newRec.name,
          nickname: newRec.nickname,
          studentId: newRec.studentId,
          grade: newRec.fullGradeText,
          school: newRec.school,
          points: newRec.points,
        }),
      });
    })().catch(() => {});

    setNewStudentCode('');
    setNewStudentName('');
    setNewStudentNickname('');
    setShowAddStudentForm(false);
    soundEffects.play('correct');
  };

  const getRubricBadge = (avg: number) => {
    if (avg >= 3.5)
      return { label: 'ดีเยี่ยม (4)', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
    if (avg >= 2.5)
      return { label: 'ดี (3)', color: 'bg-blue-500/20 text-blue-300 border-blue-500/40' };
    if (avg >= 1.5)
      return { label: 'พอใช้ (2)', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
    return { label: 'ปรับปรุง (1)', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
  };

  const indicatorDisplayGrade: 'ป.4' | 'ป.5' | 'ป.6' =
    selectedGrade === 'all' ? 'ป.5' : selectedGrade;

  // CSV Export Function (Includes both 1-4 indicators and 100-point module breakdown!)
  const handleExportCSV = () => {
    const indicators = CURRICULUM_INDICATORS[indicatorDisplayGrade];
    const header = [
      'รหัสนักเรียน',
      'ชื่อ-สกุล',
      'ชื่อเล่น',
      'ชั้น/ห้อง',
      indicators[0].code,
      indicators[1].code,
      indicators[2].code,
      indicators[3].code,
      'เฉลี่ยตัวชี้วัด (4.00)',
      'PDPA (25)',
      'คิดคำนวณ (25)',
      'Coding Lab (30)',
      'Showcase (20)',
      'คะแนนรวม (100)',
      'ระดับผลการเรียน',
      'ร้อยละเวลาเรียน',
      'แหล่งข้อมูล',
      'บันทึกคุณครู',
    ];

    const rows = filteredStudents.map((s) => [
      `"${s.studentId}"`,
      `"${s.name}"`,
      `"${s.nickname}"`,
      `"${s.fullGradeText}"`,
      s.indicator1,
      s.indicator2,
      s.indicator3,
      s.indicator4,
      s.rubricAvg.toFixed(2),
      s.pdpaScore,
      s.logicScore,
      s.codingScore,
      s.showcaseScore,
      s.totalScore,
      `"${s.gradeLevel}"`,
      `${s.attendancePercent}%`,
      `"${s.sourceLabel}"`,
      `"${s.notes}"`,
    ]);

    const csvContent = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `PorPor5_${selectedGrade === 'all' ? 'AllGrades' : selectedGrade}_CoderKids.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    soundEffects.play('correct');
  };

  const handlePrint = () => {
    soundEffects.play('click');
    const schoolName = currentProfile?.school || 'โรงเรียนอนุบาลนราธิวาส';
    const teacherName = currentProfile?.name || '';
    const dateThai = formatThaiPrintDate();
    const dateTimeThai = formatThaiPrintDateTime();
    const indicators = CURRICULUM_INDICATORS[indicatorDisplayGrade];

    if (activeTab === 'lesson5e') {
      const plansHtml = LESSON_PLANS_5E.filter(
        (p) => selectedGrade === 'all' || p.grade === selectedGrade
      )
        .map(
          (p) => `
          <div style="border:1px solid #94a3b8;border-radius:6px;padding:10px 12px;margin-bottom:12px;break-inside:avoid;">
            <div style="font-weight:700;font-size:11.5pt;margin-bottom:4px;">${escapePrintHtml(p.title)}</div>
            <div class="muted" style="margin-bottom:6px;">ระดับชั้น ${escapePrintHtml(p.grade)} · เวลาเรียน ${escapePrintHtml(p.hours)}</div>
            <div style="font-size:9.5pt;line-height:1.55;">
              <div>• ${escapePrintHtml(p.steps.engagement)}</div>
              <div>• ${escapePrintHtml(p.steps.exploration)}</div>
              <div>• ${escapePrintHtml(p.steps.explanation)}</div>
              <div>• ${escapePrintHtml(p.steps.elaboration)}</div>
              <div>• ${escapePrintHtml(p.steps.evaluation)}</div>
            </div>
          </div>`
        )
        .join('');

      printHtmlDocument({
        title: `แผนการจัดการเรียนรู้ 5E วิทยาการคำนวณ (${selectedGrade === 'all' ? 'ป.4-ป.6' : selectedGrade})`,
        orientation: 'portrait',
        html: `
          <div class="doc-header">
            <div class="doc-school">กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี · ${escapePrintHtml(schoolName)}</div>
            <div class="doc-title">คลังแผนการจัดการเรียนรู้แบบสืบเสาะหาความรู้ 5E วิชาวิทยาการคำนวณ</div>
            <div class="doc-subtitle">มาตรฐาน ว 4.2 ตามหลักสูตรแกนกลาง สพฐ. &amp; สสวท. · วันที่พิมพ์ ${escapePrintHtml(dateThai)}</div>
          </div>
          ${plansHtml}
          ${buildOfficialSignatureHtml({ teacherName, schoolName })}
          <div class="doc-footer">
            <span>ระบบศูนย์รวมคุณครู ว 4.2 · Coder Kids</span>
            <span>พิมพ์เมื่อ ${escapePrintHtml(dateTimeThai)}</span>
          </div>
        `,
      });
      return;
    }

    if (activeTab === 'rubricGuide') {
      const indRows = (['ป.4', 'ป.5', 'ป.6'] as const)
        .filter((g) => selectedGrade === 'all' || g === selectedGrade)
        .map(
          (g) => `
          <h3 style="margin:10px 0 6px;font-size:11pt;">ตัวชี้วัดมาตรฐาน ว 4.2 ระดับชั้น ${g}</h3>
          <table class="report-table">
            <thead>
              <tr>
                <th style="width:18%;">รหัสตัวชี้วัด</th>
                <th class="text-left">สาระและคำอธิบายตัวชี้วัด</th>
              </tr>
            </thead>
            <tbody>
              ${CURRICULUM_INDICATORS[g]
                .map(
                  (ind) => `
                <tr>
                  <td class="text-center font-bold">${escapePrintHtml(ind.code)}</td>
                  <td class="text-left">${escapePrintHtml(ind.name)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>`
        )
        .join('');

      printHtmlDocument({
        title: 'เกณฑ์รูบริกประเมินผล 4 ระดับคุณภาพ (มาตรฐาน ว 4.2)',
        orientation: 'portrait',
        html: `
          <div class="doc-header">
            <div class="doc-school">กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี · ${escapePrintHtml(schoolName)}</div>
            <div class="doc-title">เกณฑ์การประเมินรูบริก 4 ระดับคุณภาพ (มาตรฐาน ว 4.2)</div>
            <div class="doc-subtitle">วิชาวิทยาการคำนวณ ป.4–ป.6 · วันที่พิมพ์ ${escapePrintHtml(dateThai)}</div>
          </div>
          <table class="report-table">
            <thead>
              <tr>
                <th style="width:14%;">ระดับคุณภาพ</th>
                <th style="width:20%;">เกณฑ์คะแนนเฉลี่ย</th>
                <th class="text-left">คำอธิบายพฤติกรรมและคุณภาพผลงานผู้เรียน</th>
              </tr>
            </thead>
            <tbody>
              <tr><td class="text-center font-bold">4 (ดีเยี่ยม)</td><td class="text-center">3.50 – 4.00 (80–100%)</td><td class="text-left">แก้ปัญหาเชิงตรรกะ เขียนโปรแกรม ตรวจสอบและแก้ไขข้อผิดพลาด (Debug) และใช้งานเทคโนโลยีอย่างปลอดภัยครบถ้วนด้วยตนเอง</td></tr>
              <tr><td class="text-center font-bold">3 (ดี)</td><td class="text-center">2.50 – 3.49 (65–79%)</td><td class="text-left">ออกแบบขั้นตอนวิธี เขียนโปรแกรมได้ตามเป้าหมาย และปฏิบัติตามมารยาทความปลอดภัยดิจิทัลได้ดี</td></tr>
              <tr><td class="text-center font-bold">2 (พอใช้)</td><td class="text-center">1.50 – 2.49 (50–64%)</td><td class="text-left">เข้าใจหลักการพื้นฐานและเขียนโปรแกรมตามแบบได้ โดยมีครูหรือเพื่อนช่วยแนะนำบางขั้นตอน</td></tr>
              <tr><td class="text-center font-bold">1 (ปรับปรุง)</td><td class="text-center">ต่ำกว่า 1.50 (&lt; 50%)</td><td class="text-left">ยังต้องได้รับการซ่อมเสริมและฝึกปฏิบัติการคิดเชิงคำนวณหรือการเขียนโปรแกรมเพิ่มเติม</td></tr>
            </tbody>
          </table>
          ${indRows}
          ${buildOfficialSignatureHtml({ teacherName, schoolName })}
          <div class="doc-footer">
            <span>ระบบศูนย์รวมคุณครู ว 4.2 · Coder Kids</span>
            <span>พิมพ์เมื่อ ${escapePrintHtml(dateTimeThai)}</span>
          </div>
        `,
      });
      return;
    }

    // Default tab: Official A4 Landscape ว 4.2 / ปพ.5 Assessment Register
    const list = filteredStudents;
    const totalCount = list.length;
    const passedCount = list.filter((s) => s.status === 'ผ่านเกณฑ์').length;
    const passPct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
    const avgScore =
      totalCount > 0
        ? Math.round(list.reduce((sum, s) => sum + s.totalScore, 0) / totalCount)
        : 0;
    const avgRubric =
      totalCount > 0
        ? (list.reduce((sum, s) => sum + s.rubricAvg, 0) / totalCount).toFixed(2)
        : '0.00';

    const gradeScopeLabel =
      selectedRoom !== 'all'
        ? `ห้อง ${selectedRoom}`
        : selectedGrade === 'all'
        ? 'ทุกระดับชั้น (ป.4–ป.6)'
        : `ระดับชั้น ${selectedGrade}`;
    const searchScopeLabel = searchQuery.trim() ? ` · ตัวกรอง "${searchQuery.trim()}"` : '';

    const rowsHtml =
      list.length === 0
        ? `<tr><td colspan="12" class="text-center muted" style="padding:18px;">ไม่พบรายชื่อนักเรียนตามเงื่อนไขที่กรอง</td></tr>`
        : list
            .map((s, idx) => {
              const badge = getRubricBadge(s.rubricAvg);
              const statusClass = s.status === 'ผ่านเกณฑ์' ? 'status-pass' : 'status-improve';
              const fullName = `${s.name}${s.nickname ? ` (${s.nickname})` : ''}`;
              return `
                <tr>
                  <td class="text-center">${idx + 1}</td>
                  <td class="text-center font-mono font-bold">${escapePrintHtml(s.studentId)}</td>
                  <td class="text-left">
                    <div class="font-bold">${escapePrintHtml(fullName)}</div>
                    <div class="muted">สะสม ${Number(s.points) || 0} XP · ${escapePrintHtml(s.sourceLabel)}</div>
                  </td>
                  <td class="text-center">${escapePrintHtml(s.fullGradeText)}</td>
                  <td class="text-center font-bold">${s.indicator1}</td>
                  <td class="text-center font-bold">${s.indicator2}</td>
                  <td class="text-center font-bold">${s.indicator3}</td>
                  <td class="text-center font-bold">${s.indicator4}</td>
                  <td class="text-center font-bold">${s.rubricAvg.toFixed(2)}</td>
                  <td class="text-center font-bold">${s.totalScore} / 100</td>
                  <td class="text-center ${statusClass}">${escapePrintHtml(badge.label)}</td>
                  <td class="text-left" style="font-size:8pt;">${escapePrintHtml(s.notes || '-')}</td>
                </tr>`;
            })
            .join('');

    printHtmlDocument({
      title: `แบบบันทึกคะแนนตัวชี้วัด ว 4.2 และ ปพ.5 (${gradeScopeLabel})`,
      orientation: 'landscape',
      marginMm: 10,
      html: `
        <div class="doc-header">
          <div class="doc-school">กลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี · ${escapePrintHtml(schoolName)}</div>
          <div class="doc-title">แบบบันทึกผลการประเมินตัวชี้วัดมาตรฐาน ว 4.2 และบันทึก ปพ.5 วิชาวิทยาการคำนวณ</div>
          <div class="doc-subtitle">ขอบเขตข้อมูล: ${escapePrintHtml(gradeScopeLabel)}${escapePrintHtml(searchScopeLabel)} · วันที่จัดพิมพ์ ${escapePrintHtml(dateThai)}</div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">จำนวนผู้เรียนที่ประเมิน</div>
            <div class="stat-value">${totalCount} คน</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">คะแนนรวมเฉลี่ย (เต็ม 100)</div>
            <div class="stat-value">${avgScore} / 100</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">อัตราการผ่านเกณฑ์</div>
            <div class="stat-value">${passPct}% (${passedCount}/${totalCount})</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">ค่าเฉลี่ยรูบริก ว 4.2 (เต็ม 4.00)</div>
            <div class="stat-value">${avgRubric} / 4.00</div>
          </div>
        </div>

        <div class="legend-box">
          <strong>คำอธิบายตัวชี้วัด (${escapePrintHtml(indicatorDisplayGrade)}):</strong>
          ${indicators
            .map(
              (ind, i) =>
                `<span style="margin-right:10px;"><strong>ตชว.${i + 1} (${escapePrintHtml(ind.code)}):</strong> ${escapePrintHtml(ind.name)}</span>`
            )
            .join(' ')}
        </div>

        <table class="report-table">
          <thead>
            <tr>
              <th style="width:4%;">ที่</th>
              <th style="width:8%;">รหัส</th>
              <th class="text-left" style="width:22%;">ชื่อ - นามสกุล (ผู้เรียนจริง)</th>
              <th style="width:7%;">ชั้น/ห้อง</th>
              <th style="width:6%;">ตชว.1<br/>(4)</th>
              <th style="width:6%;">ตชว.2<br/>(4)</th>
              <th style="width:6%;">ตชว.3<br/>(4)</th>
              <th style="width:6%;">ตชว.4<br/>(4)</th>
              <th style="width:7%;">เฉลี่ย<br/>รูบริก</th>
              <th style="width:8%;">คะแนนรวม<br/>(100)</th>
              <th style="width:9%;">ระดับคุณภาพ</th>
              <th class="text-left" style="width:11%;">หมายเหตุ / แหล่งข้อมูล</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        ${buildOfficialSignatureHtml({ teacherName, schoolName })}

        <div class="doc-footer">
          <span>ศูนย์รวมคุณครู ว 4.2 &amp; บันทึก ปพ.5 · แพลตฟอร์มการเรียนรู้ Coder Kids</span>
          <span>พิมพ์เมื่อ ${escapePrintHtml(dateTimeThai)}</span>
        </div>
      `,
    });
  };

  const handleSaveAndSync = async () => {
    soundEffects.play('badge');
    savePorPor5Records(students);
    await handleCloudSync(true);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAutoComputeFromTelemetry = () => {
    const examHistory = loadExamHistory();
    setStudents((prev) => {
      const updated = prev.map((s) =>
        computeAutoScoresFromTelemetry({
          baseRecord: s,
          points: s.isCurrentActiveUser ? (currentPoints ?? s.points) : s.points,
          moduleProgress: s.isCurrentActiveUser ? moduleProgress : s.completedModules,
          claimedActivities: s.isCurrentActiveUser ? claimedActivities : s.claimedActivities,
          examHistory: s.isCurrentActiveUser ? examHistory : s.examAttempts,
          attendanceCount: s.streakDays,
        })
      );
      savePorPor5Records(updated);
      return updated;
    });
    soundEffects.play('correct');
    setSyncStatusMessage(
      `คำนวณคะแนน ปพ.5 อัตโนมัติจากโมดูลที่ผ่านและผลสอบจริงของนักเรียนแต่ละคนเรียบร้อยแล้ว (โมดูลที่ยังไม่เรียนจะแสดง 0 คะแนน)`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-6xl rounded-3xl bg-slate-900 border border-indigo-500/30 text-white shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-950 via-indigo-950 to-purple-950 border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-600/30 border border-indigo-400/40 text-indigo-300">
              <GraduationCap className="w-7 h-7 text-cyan-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold bg-gradient-to-r from-cyan-300 via-indigo-200 to-pink-300 bg-clip-text text-transparent">
                  ศูนย์รวมคุณครู ว 4.2 &amp; บันทึก ปพ.5 📚
                </h2>
                <span className="px-2.5 py-0.5 text-[11px] rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                  ✓ ซิงก์ข้อมูลผู้เรียนจริง &amp; รายงานผลสัมฤทธิ์ ปพ.5 แบบเรียลไทม์
                </span>
              </div>
              <p className="text-xs text-slate-400">
                เชื่อมโยงข้อมูลผู้เรียนที่กำลังใช้งานจริง, แท็บ Students/Logs ใน Google Sheet ({TARGET_SPREADSHEET_ID.slice(0, 12)}...) และรายงานผลสัมฤทธิ์ ปพ.5 (100 คะแนน) ตรงกันทุกจุด
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenAssessmentReport && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onClose();
                  onOpenAssessmentReport();
                }}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>เปิดรายงานผลสัมฤทธิ์ ปพ.5 (100 คะแนน)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 py-3 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab('porpor5')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeTab === 'porpor5'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                แบบบันทึกคะแนน ปพ.5 (
                {isFilterActive ? `${filteredStudents.length}/${students.length}` : students.length} คน)
              </span>
            </button>
            <button
              onClick={() => setActiveTab('lesson5e')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                activeTab === 'lesson5e'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>คลังแผนการจัดการเรียนรู้ 5E</span>
            </button>
            <button
              onClick={() => setActiveTab('rubricGuide')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'rubricGuide'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>เกณฑ์รูบริก 4 ระดับคุณภาพ</span>
            </button>
            <button
              onClick={() => {
                soundEffects.play('click');
                setActiveTab('operations');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'operations'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'bg-slate-800 text-slate-300 hover:text-white border border-emerald-500/30'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>จัดการห้องเรียน · CSV · QR · เลื่อนชั้น</span>
            </button>
          </div>

          {activeTab === 'porpor5' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-slate-400 mr-1">กรองระดับชั้น:</span>
              {(['all', 'ป.4', 'ป.5', 'ป.6'] as const).map((gr) => (
                <button
                  key={gr}
                  onClick={() => setSelectedGrade(gr)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedGrade === gr
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {gr === 'all' ? `ทุกชั้น (${gradeCounts.all})` : `${gr} (${gradeCounts[gr]})`}
                </button>
              ))}
              {availableRooms.length > 0 && (
                <select
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                  aria-label="กรองตามห้องเรียน"
                  className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 focus:border-cyan-400 outline-none cursor-pointer"
                >
                  <option value="all">ทุกห้อง ({availableRooms.length})</option>
                  {availableRooms.map((room) => (
                    <option key={room} value={room}>
                      ห้อง {room}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Tab 1: Por-Por-5 Grading Sheet */}
        {activeTab === 'porpor5' && (
          <div className="p-6 space-y-5 overflow-y-auto max-h-[72vh]">
            {/* Active Student Sync Banner */}
            <div className="p-3.5 rounded-2xl bg-indigo-950/60 border border-indigo-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                <div>
                  <span className="font-bold text-emerald-300">
                    กำลังซิงก์ข้อมูลผู้เรียนจริงแบบเรียลไทม์:
                  </span>{' '}
                  <span className="text-slate-200">
                    ผู้ใช้งานปัจจุบัน{' '}
                    <strong className="text-cyan-300">
                      {currentProfile?.name || 'ผู้เรียน'} ({currentProfile?.grade || 'ป.5/1'})
                    </strong>{' '}
                    • เมื่อแก้ไขคะแนนตัวชี้วัด 1–4 ระบบจะคำนวณคะแนนรวม 100 คะแนนและอัปเดตใน &ldquo;รายงานผลสัมฤทธิ์ ปพ.5&rdquo; ทันที
                  </span>
                  {syncStatusMessage && (
                    <div className="text-[11px] text-cyan-300/90 mt-0.5">{syncStatusMessage}</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddStudentForm((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มรายชื่อนักเรียนจริง</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCloudSync(false)}
                  disabled={isSyncing}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลล่าสุดจาก Sheets'}</span>
                </button>
              </div>
            </div>

            {/* Quick Add Real Student Form */}
            {showAddStudentForm && (
              <form
                onSubmit={handleAddRealStudent}
                className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/40 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">รหัสนักเรียน</label>
                  <input
                    type="text"
                    value={newStudentCode}
                    onChange={(e) => setNewStudentCode(e.target.value)}
                    placeholder="เช่น 10895"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">ชื่อ - นามสกุล (จำเป็น)</label>
                  <input
                    type="text"
                    required
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="เช่น ด.ช. ธนภัทร รักเรียน"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">ชื่อเล่น &amp; ชั้น</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newStudentNickname}
                      onChange={(e) => setNewStudentNickname(e.target.value)}
                      placeholder="ชื่อเล่น"
                      className="w-1/2 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <input
                      type="text"
                      list="mastery-grade-room-options"
                      value={newStudentGrade}
                      onChange={(e) => setNewStudentGrade(e.target.value)}
                      placeholder="เช่น ป.4/2"
                      className="w-1/2 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <datalist id="mastery-grade-room-options">
                      {Array.from(
                        new Set([
                          'ป.4/1',
                          'ป.4/2',
                          'ป.5/1',
                          'ป.5/2',
                          'ป.5/5',
                          'ป.6/1',
                          'ป.6/2',
                          ...availableRooms,
                        ])
                      ).map((roomOpt) => (
                        <option key={roomOpt} value={roomOpt} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                  >
                    + บันทึกนักเรียน
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddStudentForm(false)}
                    className="py-1.5 px-2.5 rounded-xl bg-slate-800 text-slate-400 text-xs cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                </div>
              </form>
            )}

            {/* Live Filtered Statistics Strip (strictly synchronized with grade/room/search filters) */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">
                  {isFilterActive ? 'นักเรียนที่ตรงเงื่อนไข' : 'จำนวนนักเรียนทั้งหมด'}
                </div>
                <div className="text-lg font-black text-white tabular-nums mt-0.5">
                  {filteredStats.count} คน
                  {isFilterActive && (
                    <span className="text-xs font-medium text-slate-400 ml-1">
                      / {students.length}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">คะแนนรวมเฉลี่ย (เต็ม 100)</div>
                <div className="text-lg font-black text-cyan-300 tabular-nums mt-0.5">
                  {filteredStats.averageScore} / 100
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">อัตราการผ่านเกณฑ์</div>
                <div className="text-lg font-black text-emerald-300 tabular-nums mt-0.5">
                  {filteredStats.passRate}%{' '}
                  <span className="text-xs font-medium text-slate-400">
                    ({filteredStats.passedCount}/{filteredStats.count})
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">เฉลี่ยรูบริก ว 4.2 (เต็ม 4.00)</div>
                <div className="text-lg font-black text-amber-300 tabular-nums mt-0.5">
                  {filteredStats.avgRubricScore} / 4.00
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อ, รหัส หรือห้อง เช่น 4/2, ป.5/5..."
                    className="pl-9 pr-8 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 w-64 sm:w-72"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="ล้างคำค้นหา"
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {isFilterActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGrade('all');
                      setSelectedRoom('all');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300 font-semibold cursor-pointer"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-cyan-400" />
                  <span>
                    แสดงนักเรียนจริง:{' '}
                    <strong className="text-white">
                      {filteredStudents.length} คน
                      {isFilterActive ? ` (จาก ${students.length} คน)` : ''}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleAutoComputeFromTelemetry}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>คำนวณ ปพ.5 อัตโนมัติจากผลงานจริง</span>
                </button>
                <button
                  onClick={() => void handleSaveAndSync()}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savedSuccess
                      ? 'บันทึกและซิงก์ ปพ.5 สำเร็จ! ✓'
                      : 'บันทึก & ซิงก์รายงานผลสัมฤทธิ์ ปพ.5'}
                  </span>
                </button>
                <button
                  onClick={handleExportCSV}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>ดาวน์โหลด CSV (Excel)</span>
                </button>
                <button
                  onClick={handlePrint}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/30 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์แบบฟอร์ม ปพ.5</span>
                </button>
              </div>
            </div>

            {/* Indicator Legend Bar */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-slate-950 p-3 rounded-2xl border border-slate-800 text-[11px]">
              {CURRICULUM_INDICATORS[indicatorDisplayGrade].map((ind, i) => (
                <div key={i} className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-bold text-cyan-400 font-mono">
                    ตัวชี้วัดที่ {i + 1} ({ind.code})
                  </div>
                  <div className="text-slate-400 text-[10px] mt-0.5 line-clamp-2">{ind.name}</div>
                </div>
              ))}
            </div>

            {/* Roster Table */}
            <div className="rounded-2xl border border-slate-800 overflow-x-auto bg-slate-950">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-400 border-b border-slate-800 uppercase text-[10px] tracking-wider">
                    <th className="p-3">รหัส</th>
                    <th className="p-3">ชื่อ-นามสกุล (ผู้เรียนจริง)</th>
                    <th className="p-3 text-center">ชั้น/ห้อง</th>
                    <th className="p-3 text-center" title="เหตุผลเชิงตรรกะ & การคิดเชิงคำนวณ (1-4)">
                      ตัวชี้วัด 1
                    </th>
                    <th className="p-3 text-center" title="การเขียนโปรแกรม Scratch & Micro:bit (1-4)">
                      ตัวชี้วัด 2
                    </th>
                    <th className="p-3 text-center" title="การสืบค้น ประมวลผล & โครงงาน (1-4)">
                      ตัวชี้วัด 3
                    </th>
                    <th className="p-3 text-center" title="ความปลอดภัยดิจิทัล & PDPA (1-4)">
                      ตัวชี้วัด 4
                    </th>
                    <th className="p-3 text-center">เฉลี่ยรูบริก</th>
                    <th className="p-3 text-center text-cyan-300">คะแนนรวม (100)</th>
                    <th className="p-3 text-center">ระดับคุณภาพ</th>
                    <th className="p-3">แหล่งข้อมูล / หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center">
                        <div className="text-sm font-bold text-slate-200">
                          ไม่พบรายชื่อนักเรียนที่ตรงกับเงื่อนไขการค้นหา
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {searchQuery.trim()
                            ? `คำค้น "${searchQuery.trim()}" ไม่ตรงกับชื่อ รหัสนักเรียน หรือห้องเรียนที่มีในระบบ`
                            : 'ยังไม่มีข้อมูลนักเรียนในระดับชั้น/ห้องที่เลือก'}
                        </div>
                        {isFilterActive && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setSelectedGrade('all');
                              setSelectedRoom('all');
                            }}
                            className="mt-3 px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            แสดงนักเรียนทั้งหมด ({students.length} คน)
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                    const badge = getRubricBadge(s.rubricAvg);

                    return (
                      <tr
                        key={s.id}
                        className={`hover:bg-slate-900/50 transition ${
                          s.isCurrentActiveUser ? 'bg-indigo-950/35' : ''
                        }`}
                      >
                        <td className="p-3 font-mono text-cyan-300 font-medium">{s.studentId}</td>
                        <td className="p-3 font-semibold text-white whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span>{s.avatarEmoji || '🐱'}</span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span>
                                  {s.name}
                                  {s.nickname ? ` (${s.nickname})` : ''}
                                </span>
                                {s.isCurrentActiveUser && (
                                  <span className="px-2 py-0.2 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                                    🟢 กำลังใช้งานจริง
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                สะสม {s.points} XP • {s.sourceLabel}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="p-3 text-center font-bold text-slate-300">
                          {s.fullGradeText}
                        </td>

                        {/* Editable Indicator 1 */}
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={s.indicator1}
                            onChange={(e) =>
                              updateIndicatorScore(s.id, 'indicator1', parseInt(e.target.value) || 1)
                            }
                            className="w-11 text-center py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono font-bold focus:border-cyan-400 outline-none"
                          />
                        </td>
                        {/* Editable Indicator 2 */}
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={s.indicator2}
                            onChange={(e) =>
                              updateIndicatorScore(s.id, 'indicator2', parseInt(e.target.value) || 1)
                            }
                            className="w-11 text-center py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono font-bold focus:border-cyan-400 outline-none"
                          />
                        </td>
                        {/* Editable Indicator 3 */}
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={s.indicator3}
                            onChange={(e) =>
                              updateIndicatorScore(s.id, 'indicator3', parseInt(e.target.value) || 1)
                            }
                            className="w-11 text-center py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono font-bold focus:border-cyan-400 outline-none"
                          />
                        </td>
                        {/* Editable Indicator 4 */}
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={s.indicator4}
                            onChange={(e) =>
                              updateIndicatorScore(s.id, 'indicator4', parseInt(e.target.value) || 1)
                            }
                            className="w-11 text-center py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono font-bold focus:border-cyan-400 outline-none"
                          />
                        </td>

                        <td className="p-3 text-center font-mono font-bold text-white">
                          {s.rubricAvg.toFixed(2)}
                        </td>

                        <td className="p-3 text-center font-mono font-black text-cyan-300">
                          {s.totalScore} / 100
                        </td>

                        <td className="p-3 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td className="p-3">
                          <input
                            type="text"
                            value={s.notes}
                            onChange={(e) => updateStudentNote(s.id, e.target.value)}
                            className="w-full min-w-[180px] px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-xs focus:border-cyan-400 outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: 5E Lesson Plans */}
        {activeTab === 'lesson5e' && (
          <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
            <div className="space-y-4">
              {LESSON_PLANS_5E.map((plan, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold mr-2">
                        ระดับ {plan.grade}
                      </span>
                      <h3 className="font-bold text-white text-base inline">{plan.title}</h3>
                    </div>
                    <span className="text-xs text-slate-400">⏱️ เวลาสอน: {plan.hours}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-bold text-amber-400 flex items-center gap-1">
                        <span>1. Engagement</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{plan.steps.engagement}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-bold text-cyan-400 flex items-center gap-1">
                        <span>2. Exploration</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{plan.steps.exploration}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-bold text-blue-400 flex items-center gap-1">
                        <span>3. Explanation</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{plan.steps.explanation}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-bold text-purple-400 flex items-center gap-1">
                        <span>4. Elaboration</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{plan.steps.elaboration}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-bold text-emerald-400 flex items-center gap-1">
                        <span>5. Evaluation</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{plan.steps.evaluation}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Rubric Guide */}
        {activeTab === 'rubricGuide' && (
          <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 space-y-2">
                <div className="text-emerald-300 font-bold text-base flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>ระดับ 4: ดีเยี่ยม (3.5 - 4.0)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  สามารถออกแบบอัลกอริทึม ตรวจหาและแก้ไขข้อผิดพลาด (Debug) ได้อย่างแม่นยำด้วยตนเอง
                  ประยุกต์ใช้แนวคิดเชิงคำนวณแก้ปัญหาในสถานการณ์ใหม่ได้อย่างสร้างสรรค์
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-500/40 space-y-2">
                <div className="text-blue-300 font-bold text-base flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-blue-400" />
                  <span>ระดับ 3: ดี (2.5 - 3.4)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  เขียนโปรแกรมและแก้ปัญหาตามขั้นตอนที่กำหนดได้ถูกต้องครบถ้วน เข้าใจการทำงานของบล็อกคำสั่ง
                  และตระหนักถึงความปลอดภัยไซเบอร์
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 space-y-2">
                <div className="text-amber-300 font-bold text-base flex items-center gap-1.5">
                  <AlertCircle className="w-5 h-5 text-amber-400" />
                  <span>ระดับ 2: พอใช้ (1.5 - 2.4)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  สามารถแก้ปัญหาและเขียนโปรแกรมอย่างง่ายได้เมื่อได้รับคำแนะนำหรือมีตัวอย่างเปรียบเทียบ
                  เข้าใจข้อผิดพลาดเมื่อมีผู้ชี้แนะ
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/40 space-y-2">
                <div className="text-rose-300 font-bold text-base flex items-center gap-1.5">
                  <AlertCircle className="w-5 h-5 text-rose-400" />
                  <span>ระดับ 1: ปรับปรุง (1.0 - 1.4)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ยังไม่สามารถจัดลำดับขั้นตอนการแก้ปัญหาหรือเขียนโปรแกรมได้ ต้องการการดูแลและสอนเสริมอย่างใกล้ชิด
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CLASSROOM OPERATIONS, PACING LOCKS, CSV IMPORT, QR BATCH & ROLLOVER */}
        {activeTab === 'operations' && (
          <div className="flex-1 overflow-y-auto p-6 bg-slate-950/50">
            <TeacherOperationsPanel
              students={students}
              onStudentsChange={setStudents}
              classroomPolicy={classroomPolicy}
              onPolicyChange={onPolicyChange}
              defaultRoomCode={currentProfile?.enrolledClassroomCode || 'COD-2026'}
            />
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            🏫 อ้างอิง: หลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน พ.ศ. 2551 (ฉบับปรับปรุง พ.ศ. 2560) • ซิงก์ตรงกับรายงานผลสัมฤทธิ์ ปพ.5
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
