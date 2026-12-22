import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldCheck,
  Cpu,
  ArrowRight,
  Sparkles,
  BookOpen,
  Award,
  TrendingUp,
  Target,
  Bot,
  FileText,
  GraduationCap,
  Brain,
  Swords,
  Trophy,
  Printer,
  Rocket,
  Binary,
  Zap,
  Keyboard,
  Compass,
  Music,
  CheckCircle2,
  Flame,
  LayoutGrid,
  FileSpreadsheet,
  Bug,
  Play,
  Layers,
  Users,
  Coins,
  Lightbulb,
  QrCode,
  User,
  FolderGit2,
  FileCheck,
  FileCode,
  BookMarked,
  Code2,
  Microscope,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Clock,
  HeartHandshake,
  School,
  RotateCcw,
  Lock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEffects } from '../utils/soundEffects.ts';
import { Leaderboard } from './Leaderboard.tsx';
import { SkillsRadarChart } from './SkillsRadarChart.tsx';
import { AudioNarratorButton } from './AudioNarratorButton.tsx';
import { DailyLearningActivityStreakChart } from './DailyLearningActivityStreakChart.tsx';
import { VisualSyllabusOverview } from './VisualSyllabusOverview.tsx';
import { PointsSummaryCard } from './PointsSummaryCard.tsx';
import { PendingMissionsReport } from './PendingMissionsReport.tsx';
import { TeacherRealtimeNotificationPanel } from './TeacherRealtimeNotificationPanel.tsx';
import { STEM_PROJECTS } from './StemProjectHub.tsx';
import { STEM_PACKS } from './StemPacksModal.tsx';
import { QUICK_GOAL_SUGGESTIONS } from '../data/learningData.ts';
import {
  UserProfile,
  TodayLearningGoal,
  PointTransaction,
  ClassroomAssignment,
  ShowcaseProject,
} from '../types/index.ts';
import {
  ALL_CURRICULUM_GRADES,
  type CurriculumGradeLevel,
  computeGradeCurriculumProgress,
  normalizeCurriculumGrade,
} from '../utils/missionNavigation.ts';
import { computeModuleCardStats } from '../utils/moduleProgressSummary.ts';
import { TARGET_SPREADSHEET_ID, syncAllToGoogleSheet } from '../services/googleSheetsService.ts';
import { subscribeVirtualClassroomAssignmentsInFirestore } from '../services/firestoreService.ts';
import {
  loadLocalClassroomAssignments,
  mergeClassroomAssignmentsForDashboard,
  resolveAssignmentLaunchAction,
} from '../utils/classroomMissionBridge.ts';
import { getMistakeBankSummary } from '../utils/onetMistakeBank.ts';
import { getImmediatePorPor5Roster, PORPOR5_SYNC_EVENT } from '../utils/porPor5SyncStore.ts';
import { loadExamHistory } from '../utils/examHistoryStore.ts';
import type { LiveBattlePointsState } from '../utils/battlePointsStore.ts';
import {
  ClassroomPolicyConfig,
  getRecommendedNextMission,
  isAreaLockedForLearner,
  isLabVisibleForLearner,
  loadClassroomPolicy,
  loadStudentGuidedPreference,
  saveStudentGuidedPreference,
} from '../utils/classroomPolicyStore.ts';

interface DashboardProps {
  onNavigate: (moduleKey: string, subSection?: string) => void;
  onOpenCertificate: () => void;
  onOpenProfile: () => void;
  profile: UserProfile;
  profiles?: UserProfile[];
  moduleProgress: {
    safety: boolean;
    thinking: boolean;
    codingLab: boolean;
    showcase: boolean;
  };
  points: number;
  transactions?: PointTransaction[];
  isLoggedIn?: boolean;
  onOpenLogin?: () => void;
  todayGoal?: TodayLearningGoal | null;
  onToggleTodayGoal?: () => void;
  onSetTodayGoal?: (goal: string, category: 'coding' | 'hardware' | 'thinking' | 'safety' | 'reflection') => void;
  isAdmin?: boolean;
  onCelebrate?: () => void;
  onOpenAITutor?: () => void;
  onOpenGasExport?: () => void;
  onOpenBugHunter?: () => void;
  onOpenUnpluggedWorksheets?: () => void;
  onOpenAssessmentReport?: () => void;
  onOpenProject2570?: (tab?: 'schedule' | 'resources' | 'behavior' | 'satisfaction' | 'contest' | 'reports') => void;
  onOpenExamArena?: () => void;
  onOpenDigitalPassport?: () => void;
  onOpenTeacherPlans?: () => void;
  onOpenRubricModal?: () => void;
  onOpenParentTeacherKit?: () => void;
  onOpenClassroomBattle?: () => void;
  onOpenOnetBattle?: () => void;
  onOpenCodeTyper?: () => void;
  onOpenPairArena?: () => void;
  onOpenStemPacks?: () => void;
  onOpenTeacherMastery?: () => void;
  onOpenClassroomStats?: () => void;
  onOpenHeroCards?: () => void;
  onOpenSmartExam?: () => void;
  onOpenExamBattleHub?: (section?: 'practice' | 'battle') => void;
  onOpenCodeTracer?: () => void;
  onOpenStudentQRPass?: () => void;
  addPoints?: (amount: number, reason: string, category?: any, options?: any) => void;
  isTeacherAuthorized?: boolean;
  viewRoleMode?: 'student' | 'teacher';
  onChangeViewRoleMode?: (mode: 'student' | 'teacher') => void;
  onEnrollClassroom?: (code: string) => void;
  onOpenOnboarding?: () => void;
  onOpenParentSummary?: () => void;
  onOpenFullMockOnet?: () => void;
  battlePoints?: LiveBattlePointsState;
  showcaseProjects?: readonly ShowcaseProject[];
  claimedActivities?: readonly string[];
  curriculumGrade?: CurriculumGradeLevel;
  onChangeTeacherPreviewGrade?: (grade: CurriculumGradeLevel) => void;
  classroomPolicy?: ClassroomPolicyConfig;
}

export const getGoalDestination = (goalText: string, category?: string) => {
  const text = (goalText || '').toLowerCase();
  if (text.includes('scratch')) {
    return {
      moduleKey: 'codingLab',
      subSection: 'scratch',
      label: 'เข้าเรียน Scratch Studio',
      badge: 'Scratch Studio',
    };
  }
  if (text.includes('micro:bit') || text.includes('microbit')) {
    return {
      moduleKey: 'codingLab',
      subSection: 'microbit',
      label: 'เข้าเรียน Micro:bit V2',
      badge: 'Micro:bit Simulator',
    };
  }
  if (text.includes('ฮาร์ดแวร์') || text.includes('อุปกรณ์คอมพิวเตอร์')) {
    return {
      moduleKey: 'digitalLibrary',
      label: 'เข้าคลัง e-Book & อุปกรณ์ฮาร์ดแวร์',
      badge: 'Hardware Guide',
    };
  }
  if (text.includes('pdpa') || text.includes('ความปลอดภัย') || text.includes('สิทธิ')) {
    return {
      moduleKey: 'safety',
      subSection: 'pdpaLab',
      label: 'เข้าเรียน PDPA & ความปลอดภัย',
      badge: 'PDPA Lab',
    };
  }
  if (text.includes('รหัสผ่าน') || text.includes('password')) {
    return {
      moduleKey: 'safety',
      subSection: 'password',
      label: 'เข้าเรียน แล็บรหัสผ่าน',
      badge: 'Password Lab',
    };
  }
  if (text.includes('อัลกอริทึม') || text.includes('เขาวงกต') || text.includes('puzzle')) {
    return {
      moduleKey: 'thinking',
      subSection: 'puzzle',
      label: 'เข้าเรียน อัลกอริทึม & เขาวงกต',
      badge: 'Algorithm Puzzle',
    };
  }
  if (text.includes('flowchart') || text.includes('ลำดับ') || text.includes('เสาหลัก') || text.includes('decomposition')) {
    return {
      moduleKey: 'thinking',
      subSection: 'pillars',
      label: 'เข้าเรียน 4 เสาหลักการคิด',
      badge: 'Computational Thinking',
    };
  }
  if (text.includes('สะท้อนคิด') || text.includes('journal') || text.includes('บันทึก')) {
    return {
      moduleKey: 'showcase',
      subSection: 'dailyJournal',
      label: 'เข้าสู่สมุดบันทึกสะท้อนคิด',
      badge: 'Daily Journal',
    };
  }
  if (text.includes('stem') || text.includes('โครงงาน')) {
    return {
      moduleKey: 'stemProjects',
      label: 'เข้าสู่คลังโครงงาน STEM Hub',
      badge: 'STEM Projects',
    };
  }

  switch (category) {
    case 'coding':
      return { moduleKey: 'codingLab', subSection: 'scratch', label: 'เข้าสู่ห้องเรียน Scratch', badge: 'Coding' };
    case 'hardware':
      return { moduleKey: 'codingLab', subSection: 'microbit', label: 'เข้าสู่ห้องเรียน Micro:bit', badge: 'Hardware' };
    case 'safety':
      return { moduleKey: 'safety', subSection: 'pdpaLab', label: 'เข้าสู่ห้องเรียน ความปลอดภัย & PDPA', badge: 'Safety' };
    case 'thinking':
      return { moduleKey: 'thinking', subSection: 'pillars', label: 'เข้าสู่ห้องเรียน การคิดเชิงคำนวณ', badge: 'Thinking' };
    case 'reflection':
      return { moduleKey: 'showcase', subSection: 'dailyJournal', label: 'เข้าสู่สมุดสะท้อนคิด', badge: 'Reflection' };
    default:
      return { moduleKey: 'codingLab', subSection: 'scratch', label: 'คลิกเข้าสู่บทเรียน', badge: 'บทเรียน' };
  }
};

const ONET_SETS_SUMMARY = [
  { setNo: 1, title: 'ชุดที่ 1: อัลกอริทึม & ผังงาน', focus: 'เหตุผลเชิงตรรกะ & Flowchart', badge: 'ว 4.2 ป.6/1' },
  { setNo: 2, title: 'ชุดที่ 2: โค้ดดิ้ง & แก้บั๊ก', focus: 'Scratch & การตรวจหาข้อผิดพลาด', badge: 'ว 4.2 ป.6/2' },
  { setNo: 3, title: 'ชุดที่ 3: พลเมืองดิจิทัล & ค้นหา', focus: 'การค้นหาข้อมูลขั้นสูง & PDPA', badge: 'ว 4.2 ป.6/3-4' },
  { setNo: 4, title: 'ชุดที่ 4: ตรรกะในชีวิตจริง & ไซเบอร์', focus: 'แก้ปัญหาชีวิตประจำวัน & Cyber Safety', badge: 'ว 4.2 ป.6/1,4' },
  { setNo: 5, title: 'ชุดที่ 5: ออกแบบวิธีแก้ปัญหา & ภัยไซเบอร์', focus: 'วางแผนแก้ปัญหา & รู้ทัน Phishing', badge: 'ว 4.2 ป.6/1,4' },
  { setNo: 6, title: 'ชุดที่ 6: ประเมินข้อมูล & Fake News', focus: 'ตรวจสอบข่าวปลอม & จริยธรรมดิจิทัล', badge: 'ว 4.2 ป.6/3,4' },
  { setNo: 7, title: 'ชุดที่ 7: Scratch เชิงตรรกะ & สถานการณ์จำลอง', focus: 'ตัวแปร เงื่อนไข ลูป & แก้โจทย์จำลอง', badge: 'ว 4.2 ป.6/1,2' },
  { setNo: 8, title: 'ชุดที่ 8: ประยุกต์ใช้ Micro:bit & เซนเซอร์', focus: 'อ่านค่าเซนเซอร์ & ระบบอัตโนมัติ', badge: 'ว 4.2 ป.6/1,2' },
  { setNo: 9, title: 'ชุดที่ 9: Scratch ขั้นสูง (Broadcast & Nested If)', focus: 'ส่งสารตัวละคร จัด Layer & เงื่อนไขซ้อน', badge: 'ว 4.2 ป.6/1,2' },
  { setNo: 10, title: 'ชุดที่ 10: ผลกระทบเทคโนโลยีต่อสุขภาพ & การเรียน', focus: 'Ergonomics, สุขภาวะดิจิทัล & การเรียน', badge: 'ว 4.2 ป.6/4' },
  { setNo: 11, title: 'ชุดที่ 11: สถานะเริ่มต้น & สิทธิพื้นฐานดิจิทัล', focus: 'ระบบล็อกเกอร์ การเดินทาง & PDPA', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 12, title: 'ชุดที่ 12: อัลกอริทึมจัดตาราง & ความปลอดภัยบัญชี', focus: 'ลำดับคิว เส้นทางรถ & Phishing/OTP', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 13, title: 'ชุดที่ 13: เงื่อนไขซ้อน & จริยธรรมงานกลุ่มออนไลน์', focus: 'Broadcast, Nested If & สิทธิ์คลาวด์', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 14, title: 'ชุดที่ 14: ระบบอัตโนมัติ & รอยเท้าดิจิทัล', focus: 'เครื่องตากผ้าอัตโนมัติ คิว & PDPA', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 15, title: 'ชุดที่ 15: การค้นหาแบบแบ่งครึ่ง & ภัยไซเบอร์', focus: 'Binary Search ลูปสะสม & Wi-Fi สาธารณะ', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 16, title: 'ชุดที่ 16: ตารางตรรกะ & การรู้เท่าทัน Deepfake', focus: 'จัดสรรทรัพยากร & เสียง AI ปลอม', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 17, title: 'ชุดที่ 17: Scratch/Flowchart เชิงตรรกะ & ลิขสิทธิ์', focus: 'พิกัด เขาวงกต & รอยเท้าดิจิทัล', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 18, title: 'ชุดที่ 18: นวัตกรรมสมองกล & สุขภาวะดิจิทัล', focus: 'โดรน ระบบดับไฟ & กฎ 20-20-20', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 19, title: 'ชุดที่ 19: สังเคราะห์ตรรกะ-เวลา & กฎหมายดิจิทัล', focus: 'ค.ร.น. สลับค่าตัวแปร & PDPA อ่อนไหว', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 20, title: 'ชุดที่ 20: โค้งสุดท้าย O-NET เชิงวิเคราะห์-สังเคราะห์', focus: 'ตารางซัก-อบผ้า 2FA & พลเมืองดิจิทัล', badge: 'ว 4.2 ป.4/1,6/1,6/4' },
  { setNo: 21, title: 'ชุดที่ 21: พลเมืองดิจิทัล 1 (สุขภาวะ & รู้ทันคนแปลกหน้า)', focus: '20-20-20, 60/60, Grooming & Upstander', badge: 'ว 4.2 ป.6/4 (DQ 1–3)' },
  { setNo: 22, title: 'ชุดที่ 22: พลเมืองดิจิทัล 2 (ลิขสิทธิ์ การค้า & รอยเท้า)', focus: 'Creative Commons, กาชา, Dark Pattern & THINK', badge: 'ว 4.2 ป.6/4 (DQ 4–6)' },
  { setNo: 23, title: 'ชุดที่ 23: พลเมืองดิจิทัล 3 (จริยธรรม AI & พ.ร.บ. คอมฯ)', focus: 'AI Hallucination, Deepfake & สายด่วน 1441', badge: 'ว 4.2 ป.6/4 (DQ 7–8)' },
  { setNo: 24, title: 'ชุดที่ 24: พลเมืองดิจิทัล 4 (ข่าวปลอม & ความปลอดภัยอุปกรณ์)', focus: 'Lateral Reading, Digital Consent, 2FA & สิทธิ์แอป', badge: 'ว 4.2 ป.6/4 (DQ 9–10)' },
  { setNo: 25, title: 'ชุดที่ 25: พลเมืองดิจิทัล 5 (PDPA, AI Bias & E-Waste)', focus: 'Sensitive Data, Fair Use, Accessibility & รับมือถูกแฮ็ก', badge: 'ว 4.2 ป.6/4 (DQ 11–12)' },
];

export const Dashboard: React.FC<DashboardProps> = ({
  onNavigate,
  onOpenCertificate,
  onOpenProfile,
  profile,
  profiles = [],
  moduleProgress,
  points,
  transactions = [],
  todayGoal,
  onToggleTodayGoal,
  onSetTodayGoal,
  isAdmin = false,
  onOpenAITutor,
  onOpenGasExport,
  onOpenBugHunter,
  onOpenUnpluggedWorksheets,
  onOpenAssessmentReport,
  onOpenProject2570,
  onOpenExamArena,
  onOpenDigitalPassport,
  onOpenTeacherPlans,
  onOpenRubricModal,
  onOpenParentTeacherKit,
  onOpenClassroomBattle,
  onOpenOnetBattle,
  onOpenCodeTyper,
  onOpenPairArena,
  onOpenStemPacks,
  onOpenTeacherMastery,
  onOpenClassroomStats,
  onOpenHeroCards,
  onOpenSmartExam,
  onOpenExamBattleHub,
  onOpenCodeTracer,
  onOpenStudentQRPass,
  addPoints,
  isTeacherAuthorized = false,
  viewRoleMode = 'student',
  onChangeViewRoleMode,
  onEnrollClassroom,
  onOpenOnboarding,
  onOpenParentSummary,
  onOpenFullMockOnet,
  battlePoints,
  showcaseProjects = [],
  claimedActivities,
  curriculumGrade,
  onChangeTeacherPreviewGrade,
  classroomPolicy,
}) => {
  const effectiveCurriculumGrade = curriculumGrade || normalizeCurriculumGrade(profile.grade, 'ป.4');
  const isTeacherModeActive = Boolean(isAdmin && viewRoleMode === 'teacher');
  const activePolicy = classroomPolicy || loadClassroomPolicy();

  const [activeCategory, setActiveCategory] = useState<
    'all' | 'curriculum' | 'progress' | 'project2570' | 'labs' | 'onet' | 'stem' | 'teacher'
  >('all');
  const [showFullCatalogInAll, setShowFullCatalogInAll] = useState(false);
  const [isGuidedMode, setIsGuidedMode] = useState<boolean>(() =>
    loadStudentGuidedPreference(activePolicy.guidedStudentModeDefault)
  );
  const handleToggleGuidedMode = () => {
    soundEffects.play('click');
    setIsGuidedMode((prev) => {
      const next = !prev;
      saveStudentGuidedPreference(next);
      if (next) {
        setShowFullCatalogInAll(false);
      }
      return next;
    });
  };
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [gradeFocusFilter, setGradeFocusFilter] = useState<'All' | 'ป.4' | 'ป.5' | 'ป.6'>(effectiveCurriculumGrade);
  const [stemGradeFilter, setStemGradeFilter] = useState<'All' | 'ป.4' | 'ป.5' | 'ป.6'>(effectiveCurriculumGrade);
  const [stemViewMode, setStemViewMode] = useState<'all' | 'hub' | 'stem5e'>('all');
  const [expandedStemProjectId, setExpandedStemProjectId] = useState<string | null>(null);
  const [expandedStemPackId, setExpandedStemPackId] = useState<string | null>(null);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const activeRoomCode = profile.enrolledClassroomCode || 'COD-2026';
  const [onboardingDone, setOnboardingDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem('coderkids_onboarding_done_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [localRoomAssignments, setLocalRoomAssignments] = useState<ClassroomAssignment[]>(() =>
    loadLocalClassroomAssignments(activeRoomCode)
  );
  const [cloudRoomAssignments, setCloudRoomAssignments] = useState<ClassroomAssignment[]>([]);
  const [mistakeRefreshTick, setMistakeRefreshTick] = useState(0);

  useEffect(() => {
    setLocalRoomAssignments(loadLocalClassroomAssignments(activeRoomCode));
    const unsubscribe = subscribeVirtualClassroomAssignmentsInFirestore(
      activeRoomCode,
      (cloudList) => {
        setCloudRoomAssignments(cloudList);
      },
      () => {}
    );

    const refreshLocal = () => {
      setLocalRoomAssignments(loadLocalClassroomAssignments(activeRoomCode));
      setMistakeRefreshTick((prev) => prev + 1);
      try {
        setOnboardingDone(localStorage.getItem('coderkids_onboarding_done_v1') === 'true');
      } catch {}
    };

    window.addEventListener('coderkids:classroom-assignments-updated', refreshLocal);
    window.addEventListener('coderkids:onet-mistake-bank-updated', refreshLocal);
    window.addEventListener(PORPOR5_SYNC_EVENT, refreshLocal);
    window.addEventListener('storage', refreshLocal);
    return () => {
      unsubscribe();
      window.removeEventListener('coderkids:classroom-assignments-updated', refreshLocal);
      window.removeEventListener('coderkids:onet-mistake-bank-updated', refreshLocal);
      window.removeEventListener(PORPOR5_SYNC_EVENT, refreshLocal);
      window.removeEventListener('storage', refreshLocal);
    };
  }, [activeRoomCode]);

  const syncedClassroomAssignments = useMemo(
    () => mergeClassroomAssignmentsForDashboard(cloudRoomAssignments, localRoomAssignments, activeRoomCode),
    [cloudRoomAssignments, localRoomAssignments, activeRoomCode]
  );

  const pendingClassroomAssignments = useMemo(
    () => syncedClassroomAssignments.filter((item) => item.status === 'pending'),
    [syncedClassroomAssignments]
  );

  const mistakeSummary = useMemo(
    () => getMistakeBankSummary(profile.name),
    [profile.name, mistakeRefreshTick]
  );

  const handleDismissOnboardingStrip = () => {
    soundEffects.play('click');
    try {
      localStorage.setItem('coderkids_onboarding_done_v1', 'true');
    } catch {}
    setOnboardingDone(true);
  };

  const handleLaunchAssignmentMission = (assignment: ClassroomAssignment) => {
    soundEffects.play('click');
    const action = resolveAssignmentLaunchAction(assignment);
    if (action.kind === 'examArena') {
      if (onOpenExamArena) {
        onOpenExamArena();
      } else {
        onNavigate('thinking');
      }
      return;
    }
    if (action.kind === 'kidsAILab') {
      onNavigate('kidsAILab');
      return;
    }
    if (action.kind === 'virtualClassroom') {
      onNavigate('classroom');
      return;
    }
    onNavigate(action.moduleKey, action.subSection);
  };

  useEffect(() => {
    setGradeFocusFilter(effectiveCurriculumGrade);
    if (!isTeacherModeActive) {
      setStemGradeFilter(effectiveCurriculumGrade);
    }
  }, [effectiveCurriculumGrade, isTeacherModeActive]);

  const handleSelectGradeFocus = (grade: 'All' | 'ป.4' | 'ป.5' | 'ป.6') => {
    soundEffects.play('click');
    if (!isTeacherModeActive) {
      setGradeFocusFilter(effectiveCurriculumGrade);
      setStemGradeFilter(effectiveCurriculumGrade);
      return;
    }
    setGradeFocusFilter(grade);
    setStemGradeFilter(grade);
    if (grade !== 'All') {
      onChangeTeacherPreviewGrade?.(grade);
    }
  };

  const handleSyncGoogleSheet = async () => {
    setIsSyncingSheet(true);
    setSyncStatusMsg({ text: 'กำลังเชื่อมต่อและบันทึกข้อมูลลง Google Sheet...', type: 'info' });
    try {
      const enrichedProfile: UserProfile = {
        ...profile,
        points,
        completedModulesCount: completedCount,
      };
      const profilesToSync = [
        enrichedProfile,
        ...(profiles || []).filter((p) => p.id !== profile.id),
      ];
      const res = await syncAllToGoogleSheet(TARGET_SPREADSHEET_ID, profilesToSync);
      setSyncStatusMsg({
        text: res.message,
        type: res.directSheetWrite ? 'success' : res.success ? 'info' : 'error',
      });
      if (res.directSheetWrite) {
        confetti({ particleCount: 65, spread: 75, origin: { y: 0.6 } });
        soundEffects.play('badge');
      }
    } catch (err: any) {
      console.warn('Dashboard sync warning:', err);
      setSyncStatusMsg({
        text: err?.message || 'บันทึกข้อมูลลง Google Sheet ไม่สำเร็จ กรุณาตรวจสอบการลงชื่อเข้าใช้ด้วย Google และสิทธิ์แก้ไข (Editor) ของไฟล์ชีต',
        type: 'error',
      });
    } finally {
      setIsSyncingSheet(false);
    }
  };

  const activeClaimedList = claimedActivities || [];
  const gradeCurriculumSummary = useMemo(
    () => computeGradeCurriculumProgress(activeClaimedList, effectiveCurriculumGrade),
    [activeClaimedList, effectiveCurriculumGrade]
  );
  const guidedNextMission = useMemo(
    () => getRecommendedNextMission(activeClaimedList, effectiveCurriculumGrade, activePolicy, isTeacherModeActive),
    [activeClaimedList, effectiveCurriculumGrade, activePolicy, isTeacherModeActive]
  );
  const showCompactGuidedView = !isTeacherModeActive && isGuidedMode;
  const effectiveModuleProgress = gradeCurriculumSummary.moduleProgressFlags;
  const completedCount = gradeCurriculumSummary.completedModulesCount;
  const progressPercent = gradeCurriculumSummary.overallPercent;
  const remainingMissionsCount = Math.max(
    0,
    gradeCurriculumSummary.totalRequiredMissions - gradeCurriculumSummary.totalCompletedMissions
  );

  const moduleCardStats = useMemo(
    () =>
      computeModuleCardStats(effectiveModuleProgress, transactions, {
        claimedActivities: activeClaimedList,
        gradeLevel: effectiveCurriculumGrade,
      }),
    [effectiveModuleProgress, transactions, activeClaimedList, effectiveCurriculumGrade]
  );

  // Next Recommended Mission based on student's grade-locked cumulative progress
  const nextRecommended = useMemo(() => {
    if (!effectiveModuleProgress.safety) {
      return {
        key: 'safety',
        stepNum: `ก้าวที่ 1 จาก 4 · ชั้น ${effectiveCurriculumGrade}`,
        title: '01. ความปลอดภัยดิจิทัล & กฎหมาย PDPA',
        desc:
          effectiveCurriculumGrade === 'ป.4'
            ? 'เรียนรู้สิทธิ PDPA เบื้องต้น จำแนกข้อมูลส่วนบุคคล และตั้งรหัสผ่านปลอดภัยสำหรับชั้น ป.4'
            : effectiveCurriculumGrade === 'ป.5'
            ? 'ทบทวน PDPA/รหัสผ่าน ป.4 ต่อยอดมารยาทดิจิทัล 4 สถานการณ์ และแบบทดสอบเลือกตอบเชิงซ้อน ป.5'
            : 'ครบทุกช่วงชั้น ป.4–ป.6: PDPA, มารยาทดิจิทัล, สืบค้นข้อมูล ป.6/3, ใบยินยอม PDPA และพลเมืองดิจิทัล 8 ภารกิจ',
        badge: `หลักสูตร ${effectiveCurriculumGrade}`,
        btnText: 'เริ่มเรียนก้าวที่ 1 (ความปลอดภัยดิจิทัล)',
        gradient: 'from-emerald-600 to-teal-700',
        activeStepIndex: 1,
      };
    }
    if (!effectiveModuleProgress.thinking) {
      return {
        key: 'thinking',
        stepNum: `ก้าวที่ 2 จาก 4 · ชั้น ${effectiveCurriculumGrade}`,
        title: '02. การคิดเชิงคำนวณ & อัลกอริทึม',
        desc:
          effectiveCurriculumGrade === 'ป.4'
            ? 'ฝึก 4 เสาหลักการคิดเชิงคำนวณ และแก้ปัญหาเกมเขาวงกตอัลกอริทึม 5 ด่านสำหรับชั้น ป.4'
            : effectiveCurriculumGrade === 'ป.5'
            ? 'ต่อยอดจาก ป.4 สู่การเขียนผังงาน Flowchart และโครงสร้างควบคุม 3 แบบ (เรียงลำดับ-เงื่อนไข-วนซ้ำ)'
            : 'ครบทุกช่วงชั้น ป.4–ป.6: ผังงาน Flowchart และห้องแล็บตรรกะ Binary Search · OX/Sudoku · สตอรีบอร์ด',
        badge: `ก้าวต่อไป · ${effectiveCurriculumGrade}`,
        btnText: 'เรียนต่อก้าวที่ 2 (การคิดเชิงคำนวณ)',
        gradient: 'from-sky-600 to-indigo-700',
        activeStepIndex: 2,
      };
    }
    if (!effectiveModuleProgress.codingLab) {
      return {
        key: 'codingLab',
        stepNum: `ก้าวที่ 3 จาก 4 · ชั้น ${effectiveCurriculumGrade}`,
        title: '03. ปฏิบัติการโค้ดดิ้ง Scratch & Micro:bit V2',
        desc:
          effectiveCurriculumGrade === 'ป.4'
            ? 'ลงมือต่อบล็อกคำสั่ง Scratch Visual Studio สร้างแอนิเมชันและเหตุการณ์พื้นฐาน ป.4/2'
            : effectiveCurriculumGrade === 'ป.5'
            ? 'ต่อยอดจาก Scratch ป.4 สู่บอร์ด Micro:bit V2, Music Synth และคลังโจทย์ตัวอย่างโค้ด 9 ภารกิจ'
            : 'ครบทุกช่วงชั้น ป.4–ป.6: Scratch, Micro:bit V2, Music Lab, คลังตัวอย่างโค้ด และห้องจับผิด & แก้บั๊กโค้ด ป.6/2',
        badge: `ลงมือเขียนโค้ด · ${effectiveCurriculumGrade}`,
        btnText: 'เข้าห้องแล็บก้าวที่ 3 (Coding Lab)',
        gradient: 'from-indigo-600 to-blue-700',
        activeStepIndex: 3,
      };
    }
    if (!effectiveModuleProgress.showcase) {
      return {
        key: 'showcase',
        stepNum: `ก้าวที่ 4 จาก 4 · ชั้น ${effectiveCurriculumGrade}`,
        title: '04. สร้างสรรค์โครงงาน & ขอรับเกียรติบัตร',
        desc:
          effectiveCurriculumGrade === 'ป.4'
            ? 'ส่งผลงานเข้าคลังและบันทึกประจำวัน Daily Journal ให้ครบเพื่อปลดล็อกเกียรติบัตร ป.4'
            : effectiveCurriculumGrade === 'ป.5'
            ? 'ส่งผลงาน & Daily Journal (ป.4) พร้อมรีวิวเพื่อน 2 Stars & Wish และประมวลผลข้อมูล ป.5/4 เพื่อปลดล็อกเกียรติบัตร ป.5'
            : 'ครบภารกิจ ป.4–ป.5 พร้อมสมุดสะท้อนคิด 3-2-1 ระดับ ป.6 เพื่อปลดล็อกเกียรติบัตรขั้นสูง ป.6',
        badge: `ก้าวสุดท้ายสู่เกียรติบัตร ${effectiveCurriculumGrade}`,
        btnText: 'ไปที่ก้าวที่ 4 (ส่งผลงาน & รับเกียรติบัตร)',
        gradient: 'from-purple-600 to-pink-700',
        activeStepIndex: 4,
      };
    }
    return {
      key: 'certificate',
      stepNum: `สำเร็จครบหลักสูตร ${effectiveCurriculumGrade}`,
      title: `เรียนจบครบภารกิจชั้น ${effectiveCurriculumGrade} (${gradeCurriculumSummary.totalCompletedMissions}/${gradeCurriculumSummary.totalRequiredMissions}) แล้ว!`,
      desc: `ยอดเยี่ยมมาก! คุณผ่านครบทุกภารกิจตามเกณฑ์${gradeCurriculumSummary.requirementLabel} พร้อมเปิดรับเกียรติบัตรชั้น ${effectiveCurriculumGrade} ได้เลย`,
      badge: 'สำเร็จสมบูรณ์ 100%',
      btnText: `เปิดดูเกียรติบัตร ${effectiveCurriculumGrade}`,
      gradient: 'from-amber-600 to-orange-700',
      activeStepIndex: 5,
    };
  }, [effectiveModuleProgress, effectiveCurriculumGrade, gradeCurriculumSummary]);

  const moduleStepMeta: Record<
    'safety' | 'thinking' | 'codingLab' | 'showcase',
    {
      stepNum: string;
      stepIndex: number;
      topics: string[];
      primaryDoneLabel: string;
      primaryStartLabel: string;
      secondaryLabel: string;
      onSecondaryClick: () => void;
    }
  > =
    effectiveCurriculumGrade === 'ป.4'
      ? {
          safety: {
            stepNum: 'ก้าวที่ 01 · ป.4',
            stepIndex: 1,
            topics: [
              '1. จำลองสถานการณ์ PDPA Lab (ป.4/5)',
              '2. เกมจำแนกข้อมูลส่วนบุคคล (ป.4/5)',
              '3. แล็บสร้างรหัสผ่านปลอดภัย (Passphrase)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 1',
            primaryStartLabel: 'เริ่มเรียนก้าวที่ 1',
            secondaryLabel: 'เข้าแล็บรหัสผ่านปลอดภัย',
            onSecondaryClick: () => onNavigate('safety', 'password'),
          },
          thinking: {
            stepNum: 'ก้าวที่ 02 · ป.4',
            stepIndex: 2,
            topics: [
              '1. 4 เสาหลักการคิดเชิงคำนวณ (ป.4/1)',
              '2. เกมเขาวงกตอัลกอริทึม 5 ด่าน (ป.4/1)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 2',
            primaryStartLabel: 'เข้าเรียนก้าวที่ 2',
            secondaryLabel: 'ลุยเขาวงกตอัลกอริทึม 5 ด่าน',
            onSecondaryClick: () => onNavigate('thinking', 'puzzle'),
          },
          codingLab: {
            stepNum: 'ก้าวที่ 03 · ป.4',
            stepIndex: 3,
            topics: [
              '1. Scratch Visual Studio บล็อกพื้นฐาน & ลูป (ป.4/2)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 3',
            primaryStartLabel: 'เข้าห้องแล็บก้าวที่ 3',
            secondaryLabel: 'เปิดห้องเรียน Scratch Studio',
            onSecondaryClick: () => onNavigate('codingLab', 'scratch'),
          },
          showcase: {
            stepNum: 'ก้าวที่ 04 · ป.4',
            stepIndex: 4,
            topics: [
              '1. คลังแสดงผลงานสร้างสรรค์ (ป.4/4)',
              '2. บันทึกประจำวัน Daily Journal (ป.4/4)',
            ],
            primaryDoneLabel: 'ดูผลงานและเกียรติบัตร ป.4',
            primaryStartLabel: 'เข้าสู่ก้าวที่ 4',
            secondaryLabel: 'ตรวจสอบสิทธิ์รับเกียรติบัตร ป.4',
            onSecondaryClick: onOpenCertificate,
          },
        }
      : effectiveCurriculumGrade === 'ป.5'
      ? {
          safety: {
            stepNum: 'ก้าวที่ 01 · ป.4–ป.5',
            stepIndex: 1,
            topics: [
              '1. พื้นฐาน ป.4: PDPA Lab · จำแนกข้อมูล · รหัสผ่าน',
              '2. มารยาทดิจิทัล 4 สถานการณ์ (ป.5/5)',
              '3. แบบทดสอบความปลอดภัย & เลือกตอบเชิงซ้อน',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 1',
            primaryStartLabel: 'เริ่มเรียนก้าวที่ 1',
            secondaryLabel: 'ฝึกสถานการณ์มารยาทดิจิทัล',
            onSecondaryClick: () => onNavigate('safety', 'netiquette'),
          },
          thinking: {
            stepNum: 'ก้าวที่ 02 · ป.4–ป.5',
            stepIndex: 2,
            topics: [
              '1. พื้นฐาน ป.4: 4 เสาหลัก & เขาวงกต 5 ด่าน',
              '2. ผังงาน Flowchart 3 ส่วนครบ (ป.5/1)',
              '3. โครงสร้างควบคุม 3 แบบ (เรียง-เงื่อนไข-วนซ้ำ)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 2',
            primaryStartLabel: 'เข้าเรียนก้าวที่ 2',
            secondaryLabel: 'ออกแบบผังงาน Flowchart',
            onSecondaryClick: () => onNavigate('thinking', 'flowchart'),
          },
          codingLab: {
            stepNum: 'ก้าวที่ 03 · ป.4–ป.5',
            stepIndex: 3,
            topics: [
              '1. พื้นฐาน ป.4: Scratch Visual Studio',
              '2. บอร์ดจำลอง Micro:bit V2 & Music Lab (ป.5/2)',
              '3. คลังตัวอย่างโจทย์โค้ด 9 ภารกิจ',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 3',
            primaryStartLabel: 'เข้าห้องแล็บก้าวที่ 3',
            secondaryLabel: 'ดูคลังตัวอย่างโจทย์โค้ด',
            onSecondaryClick: () => onNavigate('codingLab', 'examplesGallery'),
          },
          showcase: {
            stepNum: 'ก้าวที่ 04 · ป.4–ป.5',
            stepIndex: 4,
            topics: [
              '1. พื้นฐาน ป.4: คลังผลงาน & บันทึกประจำวัน',
              '2. กำแพงรีวิวเพื่อน 2 Stars & Wish (ป.5/5)',
              '3. จัดการข้อมูล & นำเสนอสารสนเทศ (ป.5/4)',
            ],
            primaryDoneLabel: 'ดูผลงานและเกียรติบัตร ป.5',
            primaryStartLabel: 'เข้าสู่ก้าวที่ 4',
            secondaryLabel: 'ตรวจสอบสิทธิ์รับเกียรติบัตร ป.5',
            onSecondaryClick: onOpenCertificate,
          },
        }
      : {
          safety: {
            stepNum: 'ก้าวที่ 01 · ป.4–ป.6',
            stepIndex: 1,
            topics: [
              '1. พื้นฐาน ป.4–ป.5: PDPA, รหัสผ่าน & มารยาทดิจิทัล',
              '2. สืบค้นข้อมูล Operators & กรองข่าวจริง (ป.6/3)',
              '3. หนังสือยินยอม PDPA & พลเมืองดิจิทัล 8 ภารกิจ (ป.6/4)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 1',
            primaryStartLabel: 'เริ่มเรียนก้าวที่ 1',
            secondaryLabel: 'ฝึกสร้างใบยินยอม PDPA',
            onSecondaryClick: () => onNavigate('safety', 'pdpaGenerator'),
          },
          thinking: {
            stepNum: 'ก้าวที่ 02 · ป.4–ป.6',
            stepIndex: 2,
            topics: [
              '1. พื้นฐาน ป.4–ป.5: เสาหลัก, เขาวงกต & Flowchart',
              '2. Binary Search · เกม OX & Mini Sudoku (ป.6/1)',
              '3. สตอรีบอร์ดนิทานโต้ตอบ & โจทย์ O-NET',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 2',
            primaryStartLabel: 'เข้าเรียนก้าวที่ 2',
            secondaryLabel: 'เข้าแล็บตรรกะ & สตอรีบอร์ด ป.6',
            onSecondaryClick: () => onNavigate('thinking', 'logicLab'),
          },
          codingLab: {
            stepNum: 'ก้าวที่ 03 · ป.4–ป.6',
            stepIndex: 3,
            topics: [
              '1. พื้นฐาน ป.4–ป.5: Scratch, Micro:bit & Music Lab',
              '2. คลังตัวอย่างโจทย์โค้ด 9 ภารกิจ',
              '3. ห้องจับผิด & แก้บั๊กโค้ด 5 โจทย์ (ป.6/2)',
            ],
            primaryDoneLabel: 'ทบทวนก้าวที่ 3',
            primaryStartLabel: 'เข้าห้องแล็บก้าวที่ 3',
            secondaryLabel: 'เข้าห้องจับผิด & แก้บั๊กโค้ด',
            onSecondaryClick: () => onNavigate('codingLab', 'debugLab'),
          },
          showcase: {
            stepNum: 'ก้าวที่ 04 · ป.4–ป.6',
            stepIndex: 4,
            topics: [
              '1. พื้นฐาน ป.4–ป.5: คลังผลงาน, รีวิว & Data Lab',
              '2. สมุดสะท้อนคิด 3-2-1 ระดับ ป.6 (ว 4.2 ป.6/3–4)',
              '3. พิมพ์เกียรติบัตรหลักสูตร ป.6 ครบทุกช่วงชั้น',
            ],
            primaryDoneLabel: 'ดูผลงานและเกียรติบัตร ป.6',
            primaryStartLabel: 'เข้าสู่ก้าวที่ 4',
            secondaryLabel: 'ตรวจสอบสิทธิ์รับเกียรติบัตร ป.6',
            onSecondaryClick: onOpenCertificate,
          },
        };

  return (
    <div className="space-y-8 pb-20">
      {/* ----------------- แถบนำทางตามลำดับขั้นตอนการเรียนรู้ของนักเรียน ----------------- */}
      <div className="sticky top-16 z-20 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md py-2">
        <div className="p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>ทั้งหมด</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('curriculum');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'curriculum'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>1. บทเรียนหลัก (4 ก้าว)</span>
            <span className="font-mono text-[11px] tabular-nums opacity-85">{progressPercent}%</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('progress');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'progress'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>2. ผลการเรียน &amp; อันดับ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('project2570');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'project2570'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Award className={`w-3.5 h-3.5 shrink-0 ${activeCategory === 'project2570' ? 'text-amber-200' : 'text-violet-500 dark:text-violet-400'}`} />
            <span>3. กิจกรรมโครงการ &amp; ประเมินผล</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('labs');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'labs'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>4. ฝึกแล็บ &amp; มินิเกม (20)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('onet');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'onet'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/70 dark:border-rose-800/60'
            }`}
          >
            <Trophy className={`w-3.5 h-3.5 shrink-0 ${activeCategory === 'onet' ? 'text-amber-200' : 'text-rose-500 dark:text-rose-400'}`} />
            <span>5. คลังข้อสอบ O-NET (25 ชุด)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              setActiveCategory('stem');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
              activeCategory === 'stem'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Rocket className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>6. โครงงาน STEM &amp; สะเต็มศึกษา</span>
          </button>

          {(viewRoleMode === 'teacher' || isAdmin) && (
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setActiveCategory('teacher');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                activeCategory === 'teacher'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>7. ห้องเรียน &amp; วัดผล · ศูนย์ครู</span>
            </button>
          )}

          {/* แถบระดับชั้นหลักสูตร (ล็อกตามระดับชั้นของนักเรียน หรือเลือกจำลองดูในโหมดคุณครู) */}
          <div className="ml-auto flex flex-wrap items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-800">
            {isTeacherModeActive ? (
              <>
                <span className="text-[11px] font-bold text-slate-400 hidden xl:inline whitespace-nowrap">
                  ดูหลักสูตร:
                </span>
                {ALL_CURRICULUM_GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleSelectGradeFocus(g)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      effectiveCurriculumGrade === g
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </>
            ) : (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold whitespace-nowrap shrink-0"
                title={gradeCurriculumSummary.requirementLabel}
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span>หลักสูตร {effectiveCurriculumGrade}</span>
              </span>
            )}

            {!isTeacherModeActive && (
              <button
                type="button"
                onClick={handleToggleGuidedMode}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  isGuidedMode
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
                title="โหมดโฟกัสจะซ่อนเมนูเสริมชั่วคราวเพื่อให้ทำภารกิจหลักทีละก้าวได้ง่ายขึ้น"
              >
                <Target className="w-3 h-3 shrink-0" />
                <span>{isGuidedMode ? 'โหมดโฟกัส: เปิด' : 'โหมดโฟกัส: ปิด'}</span>
              </button>
            )}

            {isTeacherAuthorized && onChangeViewRoleMode && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  const next = viewRoleMode === 'teacher' ? 'student' : 'teacher';
                  onChangeViewRoleMode(next);
                  if (next === 'student' && activeCategory === 'teacher') {
                    setActiveCategory('all');
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  viewRoleMode === 'teacher'
                    ? 'bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-200 border border-purple-300 dark:border-purple-700'
                    : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                }`}
                title="สลับมุมมองระหว่างผู้เรียน (ลดเมนูรบกวน) และคุณครู (แสดงศูนย์ครูและ ปพ.5)"
              >
                <span>{viewRoleMode === 'teacher' ? '👩‍🏫 โหมดคุณครู' : '🎒 โหมดผู้เรียน'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ----------------- ประกาศจังหวะการเรียนจากคุณครู (Teacher Pacing Notice) ----------------- */}
      {(activePolicy.pacingLabel || activePolicy.teacherNotice || (activePolicy.lockedModules.length > 0 && !isTeacherModeActive)) && (
        <section
          aria-label="ประกาศจังหวะการเรียนจากคุณครู"
          className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex flex-wrap items-center gap-2">
              <span>ประกาศห้องเรียน · ปีการศึกษา {activePolicy.academicYear}</span>
              {activePolicy.pacingLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-900 dark:text-amber-100">{activePolicy.pacingLabel}</span>
                </>
              )}
            </div>
            {activePolicy.teacherNotice ? (
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                {activePolicy.teacherNotice}
              </p>
            ) : (
              <p className="text-xs text-amber-900/90 dark:text-amber-200">
                คุณครูเปิดให้โฟกัสบางบทเรียนในคาบนี้ ({activePolicy.lockedModules.length} ส่วนถูกล็อกชั่วคราว)
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <AudioNarratorButton
              textToRead={`${activePolicy.pacingLabel ? `หัวข้อคาบนี้ ${activePolicy.pacingLabel}. ` : ''}${activePolicy.teacherNotice || 'คุณครูจัดลำดับบทเรียนสำหรับคาบนี้ไว้แล้ว กรุณาทำภารกิจที่เปิดอยู่ตามลำดับครับ'}`}
              label="ฟังประกาศครู"
            />
            {isTeacherModeActive && onOpenTeacherMastery && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onOpenTeacherMastery();
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                ปรับการล็อกคาบเรียน
              </button>
            )}
          </div>
        </section>
      )}

      {/* ----------------- แถบตั้งค่าเส้นทางเรียนสำหรับผู้เริ่มต้น (Non-Blocking Onboarding Strip) ----------------- */}
      {!onboardingDone && onOpenOnboarding && (
        <section className="rounded-3xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-indigo-950/50 dark:via-slate-900 dark:to-emerald-950/40 border border-indigo-200 dark:border-indigo-900/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                แนะนำสำหรับผู้เริ่มใช้งาน · ปรับเส้นทางตามระดับชั้น
              </div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                ตั้งค่าระดับชั้น เป้าหมายการเรียน และห้องแล็บเริ่มต้นของคุณใน 3 ขั้นตอน
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                เลือก ป.4–ป.6 พร้อมเป้าหมายรายวันเพื่อจัดแผนเรียนและคลังข้อสอบ O-NET ที่ตรงตัวชี้วัดที่สุด
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenOnboarding();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <span>เริ่มตั้งค่าเส้นทางเรียน 3 ขั้น</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleDismissOnboardingStrip}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              ซ่อนคำแนะนำ
            </button>
          </div>
        </section>
      )}

      {/* ----------------- ส่วนที่ 1: ภาพรวมการเรียนรู้ปัจจุบัน & ภารกิจแนะนำวันนี้ ----------------- */}
      {(activeCategory === 'all' || activeCategory === 'curriculum') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* กล่องซ้าย (Col 7): ต้อนรับ + ความก้าวหน้ารวมหนึ่งเดียว + ขั้นตอนที่ควรเรียนต่อ */}
          <div className="lg:col-span-7 rounded-3xl bg-slate-900 text-white border border-slate-800 p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden shadow-sm">
            <div className="space-y-5 relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-indigo-400">หลักสูตรวิทยาการคำนวณ สพฐ. / สสวท. ว 4.2</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                    {!isTeacherModeActive && <Lock className="w-3 h-3 text-indigo-400 shrink-0" />}
                    <span>ระดับชั้น {effectiveCurriculumGrade} ({gradeCurriculumSummary.requirementLabel})</span>
                  </span>
                </div>
                <AudioNarratorButton
                  textToRead="ยินดีต้อนรับสู่ห้องเรียนวิทยาการคำนวณ เริ่มต้นเรียนรู้ตามลำดับ 4 ก้าวหลัก ตั้งแต่วิธีดูแลความปลอดภัยดิจิทัล การคิดเชิงคำนวณ การเขียนโค้ด ไปจนถึงการสร้างโครงงานและสอบวัดผล O-NET"
                  label="ฟังคำแนะนำการเรียน"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
                    สวัสดี, {profile.name || 'โปรแกรมเมอร์รุ่นเยาว์'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                    เรียนตามลำดับ: <span className="text-white font-semibold">1. เนื้อหา 4 ก้าว ({effectiveCurriculumGrade})</span> ➔{' '}
                    <span className="text-white font-semibold">2. ฝึกแล็บ</span> ➔{' '}
                    <span className="text-white font-semibold">3. สอบ O-NET</span>
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-0.5 shrink-0">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl sm:text-4xl font-black text-white font-mono tabular-nums leading-none">
                      {progressPercent}%
                    </span>
                    <span className="text-xs text-slate-300 font-mono tabular-nums">
                      {gradeCurriculumSummary.totalCompletedMissions}/{gradeCurriculumSummary.totalRequiredMissions} ภารกิจ
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    ผ่านแล้ว {completedCount}/4 โมดูล · หลักสูตร {effectiveCurriculumGrade}
                  </span>
                </div>
              </div>

              {/* แถบความก้าวหน้ารวมทั้ง 4 โมดูล + ค่าสถิติสำคัญแบบกระชับ */}
              <div className="space-y-2">
                <div
                  className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`ความคืบหน้ารวมหลักสูตรชั้น ${effectiveCurriculumGrade}`}
                >
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 via-indigo-400 to-purple-400 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono tabular-nums">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-amber-300 font-bold">{points.toLocaleString()} XP</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>Streak {profile.streakDays || 1} วัน</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>{profile.unlockedRewardIds?.length || 0} รางวัล</span>
                  </div>
                  <span className="text-slate-400 font-sans">
                    {gradeCurriculumSummary.isAllCompleted
                      ? `ปลดล็อกเกียรติบัตร ${effectiveCurriculumGrade} แล้ว`
                      : `เหลืออีก ${remainingMissionsCount} ภารกิจเพื่อรับเกียรติบัตร ${effectiveCurriculumGrade}`}
                  </span>
                </div>
              </div>

              {/* กล่องภารกิจแนะนำในขั้นตอนปัจจุบัน (เจาะจงภารกิจย่อยถัดไปที่ยังไม่ผ่านและไม่ถูกล็อก) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/90 border border-slate-700/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-400 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {guidedNextMission.isAllComplete
                        ? `ภารกิจหลักสูตร ${effectiveCurriculumGrade} ครบทุกข้อแล้ว`
                        : `ภารกิจถัดไปของหนูวันนี้ · ${guidedNextMission.indicatorCode} (${guidedNextMission.gradeLevel})`}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400 tabular-nums">
                      {guidedNextMission.completedInGrade}/{guidedNextMission.totalInGrade} ภารกิจ
                    </span>
                    <AudioNarratorButton
                      textToRead={
                        guidedNextMission.isAllComplete
                          ? `ยินดีด้วยครับ คุณทำภารกิจครบทุกข้อในระดับชั้น ${effectiveCurriculumGrade} แล้ว สามารถกดรับเกียรติบัตรทางการได้เลย`
                          : `ภารกิจถัดไปของคุณวันนี้คือ ${guidedNextMission.missionLabel} ใน${guidedNextMission.moduleTitle}`
                      }
                      label="ฟังภารกิจ"
                    />
                  </div>
                </div>
                <div className="text-base sm:text-lg font-bold text-white leading-snug">
                  {guidedNextMission.isAllComplete ? nextRecommended.title : guidedNextMission.missionLabel}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {guidedNextMission.isLockedByTeacher
                    ? `ครูล็อก ${guidedNextMission.moduleTitle} ชั่วคราวสำหรับคาบนี้ กรุณารอครูปลดล็อกหรือทบทวนบทเรียนที่เปิดอยู่`
                    : `${guidedNextMission.moduleTitle} · ${nextRecommended.desc}`}
                </p>
              </div>
            </div>

            {/* ปุ่มดำเนินการหลัก (กระชับ ไม่ซ้ำซ้อน) */}
            <div className="pt-5 mt-5 border-t border-slate-800 flex flex-wrap items-center gap-2.5 relative z-10">
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  if (guidedNextMission.isAllComplete) {
                    onOpenCertificate();
                  } else {
                    onNavigate(guidedNextMission.moduleKey, guidedNextMission.subTab);
                  }
                }}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r ${nextRecommended.gradient} hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap`}
              >
                {guidedNextMission.isLockedByTeacher && <Lock className="w-4 h-4 shrink-0" />}
                <span>
                  {guidedNextMission.isAllComplete
                    ? `รับเกียรติบัตร ${effectiveCurriculumGrade}`
                    : guidedNextMission.isLockedByTeacher
                    ? 'รอครูปลดล็อกบทเรียนนี้'
                    : 'เริ่มทำภารกิจถัดไปทันที'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              {(onOpenExamBattleHub || onOpenExamArena) && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    if (onOpenExamBattleHub) {
                      onOpenExamBattleHub('practice');
                    } else {
                      onOpenExamArena?.();
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs sm:text-sm font-bold border border-slate-700 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>ศูนย์สอบ O-NET &amp; ประลองสด</span>
                </button>
              )}

              {onOpenAITutor && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onOpenAITutor();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold border border-slate-700 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <Bot className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>ถามครูพี่โค้ด AI</span>
                </button>
              )}
            </div>
          </div>

          {/* กล่องขวา (Col 5): เป้าหมายการเรียนรู้วันนี้ & ลิงก์ด่วนผู้เรียน */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 flex flex-col justify-between shadow-sm">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>ภารกิจแนะนำวันนี้</span>
                </h2>
                {onSetTodayGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      setShowGoalPicker((prev) => !prev);
                    }}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {showGoalPicker ? 'ปิดตัวเลือก' : 'เปลี่ยนเป้าหมาย'}
                  </button>
                )}
              </div>

              {todayGoal ? (() => {
                const destination = getGoalDestination(todayGoal.goal, todayGoal.category);
                const isDone = Boolean(todayGoal.completed);
                return (
                  <div
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      isDone
                        ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          isDone ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {isDone ? <CheckCircle2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="text-xs font-semibold">
                          <span className={isDone ? 'text-emerald-700 dark:text-emerald-300' : 'text-indigo-700 dark:text-indigo-300'}>
                            {destination.badge} · {isDone ? 'ทำสำเร็จแล้ววันนี้' : 'รับโบนัส +20 XP'}
                          </span>
                        </div>
                        <div className={`text-xs sm:text-sm font-bold leading-snug ${isDone ? 'text-emerald-950 dark:text-emerald-100' : 'text-slate-900 dark:text-white'}`}>
                          {todayGoal.goal}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {onToggleTodayGoal && (
                        <button
                          type="button"
                          onClick={() => onToggleTodayGoal()}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            isDone
                              ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-200 dark:hover:bg-emerald-900'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isDone ? 'ทำภารกิจเสร็จแล้ว (+20 XP)' : 'ทำเสร็จแล้ว · รับ +20 XP'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.play('click');
                          onNavigate(destination.moduleKey, destination.subSection);
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>เข้าเรียน</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })() : null}

              {(!todayGoal || showGoalPicker) && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    เลือกเป้าหมายด่วนประจำวัน:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {QUICK_GOAL_SUGGESTIONS.slice(0, 3).map((item, idx) => {
                      const dest = getGoalDestination(item.goal, item.category);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            soundEffects.play('click');
                            if (onSetTodayGoal) onSetTodayGoal(item.goal, item.category);
                            setShowGoalPicker(false);
                            if (!todayGoal) {
                              onNavigate(dest.moduleKey, dest.subSection);
                            }
                          }}
                          className="p-3 rounded-xl text-left text-xs bg-slate-50 dark:bg-slate-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 transition-all cursor-pointer flex items-center justify-between group"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-slate-900 dark:text-white font-semibold truncate group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                              {item.goal}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {dest.label}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 whitespace-nowrap">
                            <span>เลือก</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* ลิงก์ด่วนสำหรับผู้เรียน (รวมไว้จุดเดียว ไม่ซ้ำกับการ์ดอื่น) */}
            <div className="pt-4 mt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="font-bold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer whitespace-nowrap"
                >
                  โปรไฟล์ของฉัน
                </button>
                {onOpenParentSummary && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        onOpenParentSummary();
                      }}
                      className="inline-flex items-center gap-1 font-bold text-teal-700 dark:text-teal-300 hover:text-teal-600 dark:hover:text-teal-200 cursor-pointer whitespace-nowrap"
                    >
                      <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
                      <span>สรุปผู้ปกครอง</span>
                    </button>
                  </>
                )}
                {onOpenDigitalPassport && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <button
                      type="button"
                      onClick={onOpenDigitalPassport}
                      className="font-bold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer whitespace-nowrap"
                    >
                      พาสปอร์ตดิจิทัล
                    </button>
                  </>
                )}
                {onOpenOnboarding && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        onOpenOnboarding();
                      }}
                      className="font-bold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer whitespace-nowrap"
                    >
                      ตั้งค่าเส้นทาง
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenCertificate}
                className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                เกียรติบัตรทางการ ➔
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ----------------- ส่วนที่ 2: 4 ก้าวหลักการเรียนรู้วิทยาการคำนวณ (รวมสถิติ + เนื้อหาไว้ในชุดเดียว) ----------------- */}
      {(activeCategory === 'all' || activeCategory === 'curriculum') && (
        <section aria-label="4 ก้าวหลักการเรียนรู้วิทยาการคำนวณและสถิติรายโมดูล" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                ขั้นตอนที่ 1 ของการเรียนรู้ · หลักสูตรชั้น {effectiveCurriculumGrade} ({gradeCurriculumSummary.requirementLabel})
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                4 ก้าวหลักการเรียนรู้วิทยาการคำนวณ (01 ➔ 04)
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              ชั้น {effectiveCurriculumGrade} · ผ่านแล้ว {gradeCurriculumSummary.totalCompletedMissions}/{gradeCurriculumSummary.totalRequiredMissions} ภารกิจ ({progressPercent}%)
            </div>
          </div>

          {/* แถบเส้นทางเรียนเฉพาะระดับชั้น */}
          {gradeFocusFilter !== 'All' && (
            <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-indigo-950 dark:text-indigo-100">
                  <span className="font-extrabold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                    {!isTeacherModeActive && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>เส้นทางเรียนหลักสูตรชั้น {gradeFocusFilter}</span>
                  </span>
                  <span aria-hidden="true" className="text-indigo-300 dark:text-indigo-700">·</span>
                  <span className="text-indigo-800 dark:text-indigo-200">
                    {gradeFocusFilter === 'ป.4' &&
                      'เน้น ว 4.2 ป.4/1–ป.4/5: ความปลอดภัย PDPA/รหัสผ่าน, 4 เสาหลัก & เขาวงกต, Scratch พื้นฐาน และส่งผลงาน/Daily Journal (8 ภารกิจ)'}
                    {gradeFocusFilter === 'ป.5' &&
                      'รวมภารกิจ ป.4 + ป.5 (17 ภารกิจ): ต่อยอดมารยาทดิจิทัล, ผังงาน Flowchart, Micro:bit V2 & Music Lab, รีวิวเพื่อน และจัดการข้อมูล ป.5/4'}
                    {gradeFocusFilter === 'ป.6' &&
                      'รวมภารกิจ ป.4 + ป.5 + ป.6 ครบทุกช่วงชั้น (23 ภารกิจ): สืบค้นขั้นสูง ป.6/3, ใบยินยอม PDPA, พลเมืองดิจิทัล 8 ภารกิจ, Debug Lab และสะท้อนคิด 3-2-1'}
                  </span>
                </div>
                {isTeacherModeActive && (
                  <button
                    type="button"
                    onClick={() => handleSelectGradeFocus('All')}
                    className="text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    ซ่อนแถบสรุประดับชั้น
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(gradeFocusFilter === 'ป.4'
                  ? [
                      { step: '1', label: 'ความปลอดภัย PDPA & รหัสผ่าน', badge: 'ว 4.2 ป.4/5', tab: 'safety', sub: 'pdpaLab' },
                      { step: '2', label: '4 เสาหลัก CT & เขาวงกต 5 ด่าน', badge: 'ว 4.2 ป.4/1', tab: 'thinking', sub: 'pillars' },
                      { step: '3', label: 'เขียนโค้ด Scratch พื้นฐาน', badge: 'ว 4.2 ป.4/2', tab: 'codingLab', sub: 'scratch' },
                      { step: '4', label: 'คลังแสดงผลงาน & Daily Journal', badge: 'ว 4.2 ป.4/4', tab: 'showcase', sub: 'gallery' },
                    ]
                  : gradeFocusFilter === 'ป.5'
                  ? [
                      { step: '1', label: 'มารยาทดิจิทัล & แบบทดสอบ ป.5', badge: 'ว 4.2 ป.5/5', tab: 'safety', sub: 'netiquette' },
                      { step: '2', label: 'ผังงาน Flowchart & โครงสร้าง 3 แบบ', badge: 'ว 4.2 ป.5/1', tab: 'thinking', sub: 'flowchart' },
                      { step: '3', label: 'Micro:bit V2 & คลังตัวอย่างโค้ด', badge: 'ว 4.2 ป.5/2', tab: 'codingLab', sub: 'microbit' },
                      { step: '4', label: 'กำแพง 2 Stars & Data Lab ป.5/4', badge: 'ว 4.2 ป.5/4–5', tab: 'showcase', sub: 'dataLab' },
                    ]
                  : [
                      { step: '1', label: 'สืบค้นขั้นสูง & พลเมืองดิจิทัล ป.6', badge: 'ว 4.2 ป.6/3–4', tab: 'safety', sub: 'searchLab' },
                      { step: '2', label: 'Binary Search · OX/Sudoku · สตอรีบอร์ด', badge: 'ว 4.2 ป.6/1', tab: 'thinking', sub: 'logicLab' },
                      { step: '3', label: 'ห้องจับผิด & แก้บั๊กโค้ด 5 โจทย์', badge: 'ว 4.2 ป.6/2', tab: 'codingLab', sub: 'debugLab' },
                      { step: '4', label: 'สมุดสะท้อนคิด 3-2-1 ป.6', badge: 'ว 4.2 ป.6/3–4', tab: 'showcase', sub: 'reflection' },
                    ]
                ).map((item) => (
                  <button
                    key={`${gradeFocusFilter}-${item.step}`}
                    type="button"
                    onClick={() => onNavigate(item.tab, item.sub)}
                    className="group text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-800/80 hover:border-indigo-500 hover:shadow-sm transition-all cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        <span className="font-mono">{item.step}.</span>
                        <span>{item.badge}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                        {item.label}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* การ์ด 4 โมดูลหลักแบบรวมศูนย์ (ความก้าวหน้า + XP + กิจกรรม + หัวข้อเรียน + ปุ่มเข้าเรียน/ฝึกแล็บ) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {moduleCardStats.map((stat) => {
              const meta = moduleStepMeta[stat.key];
              const isCurrent = nextRecommended.activeStepIndex === meta.stepIndex;
              const theme =
                stat.key === 'safety'
                  ? {
                      iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
                      accentText: 'text-emerald-700 dark:text-emerald-400',
                      barFill: 'bg-emerald-500',
                      primaryBtn: 'bg-emerald-600 hover:bg-emerald-700',
                      secondaryHover: 'hover:bg-emerald-50 dark:hover:bg-emerald-950/40',
                      cardStyle: stat.done
                        ? 'bg-emerald-50/35 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                        : isCurrent
                        ? 'bg-white dark:bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/15'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700',
                      Icon: ShieldCheck,
                    }
                  : stat.key === 'thinking'
                  ? {
                      iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
                      accentText: 'text-sky-700 dark:text-sky-400',
                      barFill: 'bg-sky-500',
                      primaryBtn: 'bg-sky-600 hover:bg-sky-700',
                      secondaryHover: 'hover:bg-sky-50 dark:hover:bg-sky-950/40',
                      cardStyle: stat.done
                        ? 'bg-sky-50/35 dark:bg-sky-950/20 border-sky-300 dark:border-sky-800'
                        : isCurrent
                        ? 'bg-white dark:bg-slate-900 border-sky-500 ring-2 ring-sky-500/15'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700',
                      Icon: Brain,
                    }
                  : stat.key === 'codingLab'
                  ? {
                      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
                      accentText: 'text-indigo-700 dark:text-indigo-400',
                      barFill: 'bg-indigo-500',
                      primaryBtn: 'bg-indigo-600 hover:bg-indigo-700',
                      secondaryHover: 'hover:bg-indigo-50 dark:hover:bg-indigo-950/40',
                      cardStyle: stat.done
                        ? 'bg-indigo-50/35 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-800'
                        : isCurrent
                        ? 'bg-white dark:bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/15'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700',
                      Icon: Code2,
                    }
                  : {
                      iconBg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400',
                      accentText: 'text-purple-700 dark:text-purple-400',
                      barFill: 'bg-purple-500',
                      primaryBtn: 'bg-purple-600 hover:bg-purple-700',
                      secondaryHover: 'hover:bg-purple-50 dark:hover:bg-purple-950/40',
                      cardStyle: stat.done
                        ? 'bg-purple-50/35 dark:bg-purple-950/20 border-purple-300 dark:border-purple-800'
                        : isCurrent
                        ? 'bg-white dark:bg-slate-900 border-purple-500 ring-2 ring-purple-500/15'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700',
                      Icon: Award,
                    };

              const IconComp = theme.Icon;
              const isModuleLockedByTeacher = isAreaLockedForLearner(
                activePolicy,
                stat.key,
                isTeacherModeActive
              );
              const StatusIcon = isModuleLockedByTeacher
                ? Lock
                : stat.done
                ? CheckCircle2
                : stat.activityCount > 0
                ? TrendingUp
                : stat.isNextUp
                ? Compass
                : Clock;

              return (
                <div
                  key={stat.key}
                  className={`p-5 rounded-3xl border shadow-sm flex flex-col justify-between transition-all duration-200 ${
                    isModuleLockedByTeacher
                      ? 'bg-slate-50/90 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-85'
                      : theme.cardStyle
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          isModuleLockedByTeacher
                            ? 'text-amber-700 dark:text-amber-400'
                            : stat.done
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : stat.activityCount > 0 || stat.isNextUp
                            ? theme.accentText
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isModuleLockedByTeacher ? 'ครูล็อกไว้ชั่วคราว' : stat.statusText}</span>
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 font-mono">
                        {meta.stepNum} · {stat.standardCode}
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                        {stat.title}
                      </h3>
                    </div>

                    {/* ความก้าวหน้ารายโมดูล + ภารกิจตามชั้น + XP */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className={`font-black ${theme.accentText}`}>{stat.completionPercent}%</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {typeof stat.completedMissions === 'number' && typeof stat.requiredMissions === 'number'
                            ? `${stat.completedMissions}/${stat.requiredMissions} ภารกิจ · ${stat.xpEarned.toLocaleString()} XP`
                            : `${stat.xpEarned.toLocaleString()} XP · ${stat.activityCount} กิจกรรม`}
                        </span>
                      </div>
                      <div
                        className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                        role="progressbar"
                        aria-valuenow={stat.completionPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`ความก้าวหน้า ${stat.title}`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${theme.barFill}`}
                          style={{ width: `${stat.completionPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                      {meta.topics.map((topic) => (
                        <div key={topic}>{topic}</div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        onNavigate(stat.key);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl ${
                        isModuleLockedByTeacher
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                          : `${theme.primaryBtn} text-white`
                      } font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 shadow-xs whitespace-nowrap`}
                    >
                      {isModuleLockedByTeacher && <Lock className="w-3.5 h-3.5 shrink-0" />}
                      <span>
                        {isModuleLockedByTeacher
                          ? 'ครูล็อกไว้สำหรับคาบนี้'
                          : stat.done
                          ? meta.primaryDoneLabel
                          : meta.primaryStartLabel}
                      </span>
                      {!isModuleLockedByTeacher && <ArrowRight className="w-4 h-4 shrink-0" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        meta.onSecondaryClick();
                      }}
                      className={`w-full py-1.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 ${theme.secondaryHover} text-slate-700 dark:text-slate-300 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-slate-200 dark:border-slate-700 whitespace-nowrap`}
                    >
                      <span>{meta.secondaryLabel}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ----------------- ส่วนที่ 3: งานจากห้องเรียน & คลังข้อผิด O-NET / สอบจำลอง ----------------- */}
      {(activeCategory === 'all' || activeCategory === 'curriculum' || activeCategory === 'onet') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* การ์ดซ้าย: ภารกิจห้องเรียนที่ครูมอบหมาย */}
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                  <School className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 font-mono">
                    ห้องเรียน {activeRoomCode} · ภารกิจจากคุณครู
                  </div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    งานที่รอส่งจากห้องเรียน ({pendingClassroomAssignments.length})
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onNavigate('classroom');
                }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                เข้าห้องเรียนเสมือน ➔
              </button>
            </div>

            {pendingClassroomAssignments.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {pendingClassroomAssignments.slice(0, 4).map((assignment) => {
                  const action = resolveAssignmentLaunchAction(assignment);
                  return (
                    <div
                      key={assignment.id}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          <span>กำหนดส่ง {assignment.dueDate}</span>
                          <span className="text-amber-600 dark:text-amber-400 font-bold">
                            +{assignment.rewardPoints} XP
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {assignment.title}
                        </div>
                        {assignment.teacherNote && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                            {assignment.teacherNote}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchAssignmentMission(assignment)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 shrink-0" />
                        <span>{action.actionLabel}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-100">
                    ส่งภารกิจในห้องเรียน {activeRoomCode} ครบแล้ว
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    สามารถสร้างผลงานใหม่ในคลัง Showcase หรือทำข้อสอบ O-NET เพิ่มเติมได้
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* การ์ดขวา: คลังข้อผิด O-NET & สอบจำลอง 30 ข้อ */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between shadow-sm space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Target className="w-4 h-4 shrink-0" />
                  <span>O-NET Mistake Bank &amp; ห้องสอบจำลอง</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {mistakeSummary.totalTracked > 0 ? `${mistakeSummary.pendingCount} ข้อรอทบทวน` : '250 ข้อ · 25 ชุด'}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                {mistakeSummary.totalTracked > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      <span>รอทบทวนซ้ำ {mistakeSummary.pendingCount} ข้อ</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        แก้ตัวผ่านแล้ว {mistakeSummary.masteredCount} ข้อ
                      </span>
                    </div>
                    {mistakeSummary.topWeakIndicator && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span>
                          ตัวชี้วัดที่ควรเน้น:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {mistakeSummary.topWeakIndicator.indicator}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEffects.play('click');
                            const lab = mistakeSummary.topWeakIndicator!.remedialLab;
                            onNavigate(lab.moduleKey, lab.subSection);
                          }}
                          className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          ไปฝึก{mistakeSummary.topWeakIndicator.remedialLab.labLabel} ➔
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    เมื่อฝึกทำข้อสอบ O-NET หรือ Full Mock Exam ระบบจะเก็บข้อที่ตอบผิดไว้ใน{' '}
                    <strong className="text-slate-900 dark:text-white">คลังข้อผิด (Mistake Bank)</strong>{' '}
                    เพื่อกลับมาทบทวนและปลดล็อกจุดอ่อนรายตัวชี้วัดอัตโนมัติ
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenFullMockOnet && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onOpenFullMockOnet();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>สอบจำลอง 30 ข้อ (45 นาที)</span>
                </button>
              )}
              {onOpenExamArena && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onOpenExamArena();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>คลังข้อสอบ O-NET</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ----------------- แถบขยายโหมดโฟกัสสำหรับนักเรียน ----------------- */}
      {activeCategory === 'all' && showCompactGuidedView && !showFullCatalogInAll && (
        <section className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-900 dark:text-white">โหมดโฟกัสเรียนกำลังเปิดอยู่</span>
            {' · '}ซ่อนคลังแล็บและเมนูเสริมชั่วคราวเพื่อช่วยให้เรียนทีละก้าวได้ง่ายขึ้น
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleGuidedMode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ChevronDown className="w-4 h-4 shrink-0" />
              <span>แสดงห้องแล็บและกิจกรรมทั้งหมด</span>
            </button>
          </div>
        </section>
      )}

      {/* ----------------- ส่วนที่ 4: 3 ศูนย์ปฏิบัติการหลัก + ปุ่มกางคลังทั้งหมด ----------------- */}
      {activeCategory === 'all' && (!showCompactGuidedView || showFullCatalogInAll) && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                ศูนย์ปฏิบัติการเสริมทักษะ · เข้าถึงได้ในคลิกเดียว
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                3 ศูนย์ปฏิบัติการหลัก (AI Studio · สอบ &amp; ประลองสด · STEM 3D)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setShowFullCatalogInAll((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              {showFullCatalogInAll ? (
                <>
                  <ChevronUp className="w-4 h-4 shrink-0" />
                  <span>ย่อคลังแล็บและข้อสอบ</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 shrink-0" />
                  <span>กางดูคลังแล็บ 19 ระบบ · O-NET 25 ชุดในหน้านี้</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Hub 1: Kids AI Studio Hub */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-purple-700 dark:text-purple-300">Kids AI Studio Hub</span>
                  <span>ML Vision · Prompt · Tutor</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Brain className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    ฝึกสอนโมเดล AI จำแนกภาพ &amp; Safe Prompting
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  เทรนโครงข่าย TensorFlow.js แยกขยะรีไซเคิล ผักผลไม้ หรือวาดภาพด้วยตนเอง พร้อมฝึก Prompt ปลอดภัย
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onNavigate('kidsAIStudio');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>เปิด Kids AI Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onNavigate('aiPromptLab');
                  }}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Safe Prompting
                </button>
              </div>
            </div>

            {/* Hub 2: Exam & Live Battle Hub */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-rose-600 dark:text-rose-400">Exam &amp; Battle Hub</span>
                  <span>250 ข้อ O-NET · 60 วิ/ข้อ</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Swords className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    ศูนย์สอบ O-NET &amp; สังเวียนประลองสดในห้อง
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  เลือกฝึกสอบเดี่ยว O-NET 25 ชุด, Smart Exam, Bebras หรือเปิดศึกประลองสด Game PIN 60 วินาที
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    if (onOpenExamBattleHub) {
                      onOpenExamBattleHub('practice');
                    } else {
                      onOpenExamArena?.();
                    }
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>เปิดศูนย์สอบ &amp; แข่งสด</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    if (onOpenExamBattleHub) {
                      onOpenExamBattleHub('battle');
                    } else {
                      onOpenOnetBattle?.();
                    }
                  }}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  แข่งสด 60 วิ
                </button>
              </div>
            </div>

            {/* Hub 3: STEM & 3D Hardware Hub */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-teal-700 dark:text-teal-300">STEM &amp; 3D Hub</span>
                  <span>{STEM_PROJECTS.length + STEM_PACKS.length} โครงงาน · 3D Lab</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    คลังโครงงาน STEM Hub &amp; โมเดล 3 มิติ
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  สำรวจโครงงาน Micro:bit IoT 5E ครบทุกชั้น ป.4–ป.6 พร้อมใบงาน Canvas A4 และหนังสือฮาร์ดแวร์ 3 มิติ
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    setActiveCategory('stem');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>สำรวจโครงงาน STEM</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onNavigate('digitalLibrary');
                  }}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  e-Book 3D
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ----------------- ขั้นที่ 3: กิจกรรมโครงการ & ประเมินผล (Coder Kids 2570) ----------------- */}
      {onOpenProject2570 && activeCategory === 'project2570' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-violet-600 dark:text-violet-400">
                ขั้นตอนที่ 3 ของการเรียนรู้ · โครงการประจำปีงบประมาณ 2570 (4 กิจกรรมหลัก · 4 ตัวชี้วัด)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                กิจกรรมโครงการ &amp; ประเมินผล (Coder Kids 2570)
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              เลือกกิจกรรมหรือแบบประเมินที่ต้องการทำได้ทันที
            </div>
          </div>

          {/* แถบปุ่มลัด 4 แท็บย่อยกิจกรรมโครงการ & ประเมินผล */}
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap">
              กิจกรรมโครงการ &amp; ประเมินผล:
            </span>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('behavior');
              }}
              className="py-2 px-3.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
            >
              🛡️ ประเมินพฤติกรรมตนเอง
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('satisfaction');
              }}
              className="py-2 px-3.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 bg-rose-600 hover:bg-rose-700 text-white shadow-sm cursor-pointer"
            >
              ⭐ ประเมินความพึงพอใจ
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('contest');
              }}
              className="py-2 px-3.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 bg-amber-500 hover:bg-amber-600 text-white shadow-sm cursor-pointer"
            >
              🏆 ประกวดโครงงาน 2570
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('schedule');
              }}
              className="py-2 px-3.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white shadow-sm cursor-pointer"
            >
              📋 ศูนย์โครงการ Coder Kids 2570
            </button>
          </div>

          {/* การ์ดรายละเอียดทั้ง 4 กิจกรรมย่อย */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('behavior');
              }}
              className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 hover:border-emerald-400 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-lg shadow-xs">
                  🛡️
                </div>
                <div>
                  <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    แบบประเมิน ICT &amp; พลเมืองดิจิทัล
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    ประเมินพฤติกรรมตนเอง
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    ประเมินพฤติกรรมการใช้เทคโนโลยีอย่างปลอดภัย มีความรับผิดชอบ และสร้างสรรค์
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                <span>เริ่มประเมินพฤติกรรม</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('satisfaction');
              }}
              className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60 hover:border-rose-400 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center text-lg shadow-xs">
                  ⭐
                </div>
                <div>
                  <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    แบบสอบถามหลังจบกิจกรรม
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    ประเมินความพึงพอใจ
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    ร่วมให้คะแนนความพึงพอใจและข้อเสนอแนะต่อกิจกรรมการเรียนรู้โครงการ Coder Kids
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 group-hover:translate-x-0.5 transition-transform">
                <span>ทำแบบประเมินความพึงพอใจ</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('contest');
              }}
              className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/60 hover:border-amber-400 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-lg shadow-xs">
                  🏆
                </div>
                <div>
                  <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    เวทีแข่งขัน &amp; ประกาศรางวัล
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    ประกวดโครงงาน 2570
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    ส่งผลงานโครงงาน Scratch / Micro:bit เข้าประกวด ตรวจสอบเกณฑ์ และติดตามผลรางวัล
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 group-hover:translate-x-0.5 transition-transform">
                <span>ไปหน้าประกวดโครงงาน</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                onOpenProject2570('schedule');
              }}
              className="text-left p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center text-lg shadow-xs">
                  📋
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    ตารางกิจกรรม &amp; แหล่งเรียนรู้
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    ศูนย์โครงการ Coder Kids 2570
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    เช็กชั่วโมงฝึกปฏิบัติของฉัน กำหนดการ 4 ขั้นตอน และทะเบียนแหล่งเรียนรู้ดิจิทัล
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:translate-x-0.5 transition-transform">
                <span>เปิดศูนย์โครงการ</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </div>

          {/* ลิงก์เพิ่มเติมของโครงการ */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              เครื่องมือเพิ่มเติมในศูนย์บริหารโครงการ Coder Kids 2570:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onOpenProject2570('resources');
                }}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
              >
                📚 ทะเบียนแหล่งเรียนรู้ดิจิทัล
              </button>
              {(viewRoleMode === 'teacher' || isAdmin) && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    onOpenProject2570('reports');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 font-bold transition-colors cursor-pointer"
                >
                  📊 รายงานสรุปตัวชี้วัดโครงการ (ครู)
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ----------------- ขั้นที่ 4: ฝึกทักษะปฏิบัติการ & สังเวียนประลองโค้ด (ครบ 19 ระบบ) ----------------- */}
      {(activeCategory === 'labs' || (activeCategory === 'all' && showFullCatalogInAll)) && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                ขั้นตอนที่ 4 ของการเรียนรู้ · ฝึกแก้โจทย์และลงมือปฏิบัติให้คล่องแคล่ว (ครบทั้ง 19 ระบบแล็บ &amp; มินิเกม)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                มินิแล็บฝึกทักษะ &amp; สังเวียนประลองการคิดเชิงคำนวณ
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {!isTeacherModeActive && activePolicy.hiddenLabs.length > 0
                ? `คุณครูซ่อนแล็บเสริมไว้ชั่วคราว ${activePolicy.hiddenLabs.length} รายการสำหรับคาบนี้`
                : 'จัดลำดับจากง่ายไปยาก 5 ขั้นตอน: คิดเชิงคำนวณ → เขียนโค้ด → ฮาร์ดแวร์ 3D/STEM → AI → สังเวียนประลอง'}
            </div>
          </div>

          {/* 3 สังเวียนหลักยอดนิยม */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div
              onClick={() => (onOpenClassroomBattle ? onOpenClassroomBattle() : onNavigate('classroomBattle'))}
              className={`p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                isAreaLockedForLearner(activePolicy, 'classroomBattle', isTeacherModeActive) ? 'opacity-65' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center justify-center text-xl">
                    <Zap className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAreaLockedForLearner(activePolicy, 'classroomBattle', isTeacherModeActive)
                      ? '🔒 ครูล็อกชั่วคราว'
                      : 'แข่งขันในชั้นเรียน'}
                  </span>
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Live Classroom Coding Battle
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  ประลองความเร็วแก้โจทย์โค้ดสดในห้องเรียน สุ่มจากคลัง Scratch &amp; Micro:bit 144 ข้อแบบเรียลไทม์ (แต้มแยกอิสระ)
                </p>
                {battlePoints && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                    <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{battlePoints.codingBattlePoints.toLocaleString()} Battle XP (แยกอิสระ)</span>
                  </div>
                )}
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
                <span>เปิดห้องประลองโค้ดสด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            <div
              onClick={() => (onOpenOnetBattle ? onOpenOnetBattle() : onNavigate('onetBattle'))}
              className={`p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between ${
                isAreaLockedForLearner(activePolicy, 'onetBattle', isTeacherModeActive) ? 'opacity-65' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center text-xl">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    {isAreaLockedForLearner(activePolicy, 'onetBattle', isTeacherModeActive)
                      ? '🔒 ครูล็อกชั่วคราว'
                      : 'คลัง O-NET 250 ข้อ'}
                  </span>
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Live Classroom O-NET Battle
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  ประลองข้อสอบ O-NET ป.6 สดในห้องเรียนด้วย Game PIN สุ่มจากคลัง 25 ชุด (250 ข้อ · รวมพลเมืองดิจิทัล 5 ชุด) เลือกหมวดและระดับความยากได้ (แต้มแยกอิสระ)
                </p>
                {battlePoints && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                    <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{battlePoints.onetBattlePoints.toLocaleString()} Battle XP (แยกอิสระ)</span>
                  </div>
                )}
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
                <span>เปิดห้องประลอง O-NET สด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {onOpenPairArena && isLabVisibleForLearner(activePolicy, 'pairArena', isTeacherModeActive) && (
              <div
                onClick={onOpenPairArena}
                className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-pink-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-pink-100 dark:bg-pink-900/60 text-pink-700 dark:text-pink-300 flex items-center justify-center text-xl">
                      <Swords className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      เรียนรู้ร่วมกับเพื่อน (2 คน)
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Pair Programming Arena
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    ฝึกเขียนโค้ดแบบคู่หู คนขับ-ผู้นำทาง (Driver &amp; Navigator) บนหน้าจอเดียวกันและสลับบทบาทตามเวลา
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-pink-600 dark:text-pink-400">
                  <span>เปิดสังเวียนคู่หูเขียนโค้ด</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            )}
          </div>

          {/* ครบทั้ง 19 ระบบในเมนู "แล็บ & มินิเกม" แบ่งตาม 5 ขั้นตอนการเรียนรู้ */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" />
                  <span>รวมทุกระบบในเมนู &ldquo;แล็บ &amp; มินิเกม&rdquo; (ครบทั้ง 19 ระบบ)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  คลิกเลือกระบบแล็บปฏิบัติการหรือมินิเกมที่ต้องการฝึกฝนได้ทันทีตามขั้นตอนการเรียนรู้
                </p>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold shrink-0">
                19 ระบบปฏิบัติการ &amp; มินิเกม
              </span>
            </div>

            {/* หมวดย่อยที่ 1: ฝึกคิดเชิงคำนวณ & อัลกอริทึม (1–3) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                  ขั้นที่ 1 · ฝึกคิดเชิงคำนวณ &amp; อัลกอริทึม (ระบบที่ 1–3)
                </div>
                <span className="text-[11px] text-slate-400">ปูพื้นฐานตรรกะก่อนลงมือเขียนโค้ด</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {isLabVisibleForLearner(activePolicy, 'mazeRunner', isTeacherModeActive) && (
                <button
                  type="button"
                  onClick={() => onNavigate('mazeRunner')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-base">
                        🧭
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        20 ด่าน
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      1. มินิเกมเขาวงกต (Maze Runner)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ต่อบล็อกคำสั่งเดินหน้า เลี้ยวซ้าย-ขวา และวนลูปพาหุ่นยนต์เก็บดาวเข้าเส้นชัย
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เล่นเกมเขาวงกต</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('binaryLab')}
                  className={`p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer ${
                    !isLabVisibleForLearner(activePolicy, 'binaryLab', isTeacherModeActive) ? 'hidden' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <Binary className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        10 ภาพ
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      2. Binary Pixel Art &amp; รหัสลับ ASCII
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ระบายภาพพิกเซล 8×8 ด้วยรหัสเลขฐานสอง (0 และ 1) และถอดรหัสข้อความลับสายลับ
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดแล็บเลขฐานสอง</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenUnpluggedWorksheets ? onOpenUnpluggedWorksheets() : onNavigate('worksheets'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <Printer className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        8 ใบงาน A4
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      3. คลังใบงาน Unplugged Coding
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ทำแบบฝึกหัดผังงานและอัลกอริทึมแบบไม่ใช้คอมพิวเตอร์ หรือสั่งพิมพ์ใบงาน A4 พร้อมเฉลย
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดคลังใบงาน Unplugged</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* หมวดย่อยที่ 2: ฝึกเขียนโค้ด & แก้บั๊กโปรแกรม (4–7) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                  ขั้นที่ 2 · ฝึกเขียนโค้ด &amp; แก้บั๊กโปรแกรม (ระบบที่ 4–7)
                </div>
                <span className="text-[11px] text-slate-400">ฝึกเขียนโค้ดจริง ไล่การทำงานทีละบรรทัด และล่าบั๊ก</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('juniorPlayground')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-base">
                        💻
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        8 โจทย์
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      4. Junior Code Playground
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ห้องทดลองรันโค้ด Python &amp; JavaScript สำหรับผู้เริ่มต้น พร้อมโจทย์ฝึกหัดตรวจคำตอบอัตโนมัติ
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>เปิดสนามรันโค้ด</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCodeTracer?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-violet-50 dark:hover:bg-violet-950/40 border border-slate-200 dark:border-slate-700 hover:border-violet-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/60 flex items-center justify-center text-violet-700 dark:text-violet-300">
                        <Play className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-violet-100 dark:bg-violet-900/50 text-violet-700 dark:text-violet-300">
                        6 โจทย์
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      5. จำลองโค้ดทีละขั้น (Code Tracer)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ดูการเปลี่ยนค่าตัวแปร เงื่อนไข If-Else และรอบการทำงานของ Loop แบบ Step-by-Step
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-violet-600 dark:text-violet-400">
                    <span>เปิด Code Tracer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenBugHunter ? onOpenBugHunter() : onNavigate('bugHunter'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 hover:border-rose-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-rose-700 dark:text-rose-300">
                        <Bug className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300">
                        6 ด่าน
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400">
                      6. ภารกิจล่าบั๊กประจำวัน (Bug Hunter)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ค้นหาจุดผิดพลาดในบล็อกคำสั่ง Scratch และโค้ด Python แล้วแก้ไขให้ทำงานถูกต้อง
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    <span>เริ่มภารกิจล่าบั๊ก</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenCodeTyper ? onOpenCodeTyper() : onNavigate('codeTyper'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-700 hover:border-cyan-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-cyan-100 dark:bg-cyan-900/60 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                        <Keyboard className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300">
                        40 ชุดคำสั่ง
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400">
                      7. Kids Code Typer (ฝึกพิมพ์โค้ด)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ฝึกพิมพ์คำศัพท์โค้ดดิ้ง Python, Scratch, Micro:bit และคำศัพท์ดิจิทัลวัดความเร็ว WPM
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                    <span>ฝึกพิมพ์คำสั่งโค้ด</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* หมวดย่อยที่ 3: ฮาร์ดแวร์ 3D, IoT & โครงงาน STEM (8–12) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-teal-600 dark:text-teal-400">
                  ขั้นที่ 3 · ฮาร์ดแวร์ 3D, IoT &amp; โครงงาน STEM (ระบบที่ 8–12)
                </div>
                <span className="text-[11px] text-slate-400">สำรวจบอร์ดสมองกล 3 มิติ บันทึกค่าเซนเซอร์ และสร้างโครงงาน</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('digitalLibrary')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-900/60 flex items-center justify-center text-teal-700 dark:text-teal-300">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                        12 เล่ม + 3D
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
                      8. คลัง e-Book &amp; ฮาร์ดแวร์ 3D
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      อ่านหนังสืออิเล็กทรอนิกส์ 12 เล่มพร้อมแบบทดสอบท้ายเล่ม &amp; สำรวจบอร์ด 3D 360°
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-teal-600 dark:text-teal-400">
                    <span>เปิดคลัง e-Book &amp; 3D</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('musicLab')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-700 hover:border-purple-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/60 flex items-center justify-center text-purple-700 dark:text-purple-300">
                        <Music className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                        20 เพลง
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400">
                      9. Micro:bit Music Lab
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      แต่งทำนองดนตรี 16 จังหวะ ดูคลื่นความถี่เสียง และแปลงเป็นโค้ด MakeCode/Python
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-purple-600 dark:text-purple-400">
                    <span>เปิดแล็บดนตรี</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('microbitDataLogger')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-700 hover:border-cyan-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-cyan-100 dark:bg-cyan-900/60 flex items-center justify-center text-base">
                        📈
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300">
                        8 เซนเซอร์
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400">
                      10. IoT Data Logger &amp; Science
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      บันทึกข้อมูลเซนเซอร์อุณหภูมิ แสง เสียง ความเร่ง และพล็อตกราฟวิทยาศาสตร์
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                    <span>เปิด Data Logger</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('stemProjects')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
                        <Rocket className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        {STEM_PROJECTS.length} โครงงาน
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      11. คลังโครงงาน STEM Project Hub
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      คลังโครงงานต้นแบบ {STEM_PROJECTS.length} โครงงาน พร้อมวงจร โค้ดตัวอย่าง และใบงาน Canvas A4
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>เปิด STEM Project Hub</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStemPacks?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <Layers className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        {STEM_PACKS.length} ชุด S·T·E·M
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      12. โครงงานสะเต็มศึกษา (STEM 5E)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      บูรณาการ 4 ศาสตร์ S-T-E-M พร้อมจำลองการทำงานของเซนเซอร์และพิมพ์ใบงาน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดชุดสะเต็มศึกษา 5E</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* หมวดย่อยที่ 4: ปัญญาประดิษฐ์ & รู้เท่าทัน AI (13) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-purple-600 dark:text-purple-400">
                  ขั้นที่ 4 · ปัญญาประดิษฐ์ &amp; รู้เท่าทัน AI (ระบบที่ 13)
                </div>
                <span className="text-[11px] text-slate-400">ฝึกเทรนโมเดล TensorFlow.js และเรียนรู้การเขียน Prompt + รู้ทัน Deepfake ในฮับเดียว</span>
              </div>
              <div className="grid grid-cols-1 gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('kidsAIStudio')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-700 hover:border-purple-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/60 flex items-center justify-center text-base">
                        🤖
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                        TensorFlow.js · 2 โหมด
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400">
                      13. Kids AI Studio (ฝึกสอนโมเดล TensorFlow.js + Safe Prompting &amp; Deepfake)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ฝึกสอนโครงข่ายจำแนกภาพด้วย TensorFlow.js ควบคู่ฝึกตั้งคำสั่ง AI อย่างปลอดภัยและจับผิดภาพ/เสียงสังเคราะห์ Deepfake
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-purple-600 dark:text-purple-400">
                    <span>เปิด Kids AI Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* หมวดย่อยที่ 5: ประลองความเร็ว & สะสมรางวัล (14–19) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  ขั้นที่ 5 · ประลองความเร็ว &amp; สะสมรางวัล (ระบบที่ 14–19)
                </div>
                <span className="text-[11px] text-slate-400">ร่วมทีมแข่งขันในชั้นเรียนและสะสมการ์ด/อวตาร</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenPairArena?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-slate-200 dark:border-slate-700 hover:border-pink-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-pink-100 dark:bg-pink-900/60 flex items-center justify-center text-pink-700 dark:text-pink-300">
                        <Swords className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-pink-100 dark:bg-pink-900/50 text-pink-700 dark:text-pink-300">
                        8 ด่านคู่หู
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400">
                      14. Pair Programming Arena
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      คู่หูเขียนโค้ด (Driver &amp; Navigator) 2 ผู้เล่นบนหน้าจอเดียวกัน สลับบทบาทแก้โจทย์อัลกอริทึม
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-pink-600 dark:text-pink-400">
                    <span>เปิดสังเวียนคู่หู</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('teamBattle')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 hover:border-rose-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-base">
                        ⚔️
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300">
                        4 ทีม
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400">
                      15. สนามประลองทีม (Team Battle Arena)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      แบ่งกลุ่ม 4 ทีมแข่งขันตอบคำถามวิทยาการคำนวณสดหน้าชั้นเรียนสำหรับขึ้นจอโปรเจกเตอร์
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    <span>เข้าสนามประลอง 4 ทีม</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenClassroomBattle ? onOpenClassroomBattle() : onNavigate('classroomBattle'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-orange-50 dark:hover:bg-orange-950/40 border border-slate-200 dark:border-slate-700 hover:border-orange-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-900/60 flex items-center justify-center text-orange-700 dark:text-orange-300">
                        <Zap className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300">
                        แข่งสด
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400">
                      16. Live Classroom Battle
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      แข่งขันแก้บั๊กและตอบโจทย์โค้ดดิ้งแบบจับเวลาในชั้นเรียน (แต้ม Battle แยกอิสระ)
                    </p>
                    {battlePoints && (
                      <div className="mt-1.5 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        🏆 {battlePoints.codingBattlePoints.toLocaleString()} Battle XP
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-orange-600 dark:text-orange-400">
                    <span>เปิด Live Battle</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenOnetBattle ? onOpenOnetBattle() : onNavigate('onetBattle'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        O-NET 250 ข้อ
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      17. Live Classroom O-NET Battle
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ประลองคลังข้อสอบ O-NET ป.6 สดในชั้นเรียนด้วย Game PIN (แต้ม Battle แยกอิสระ)
                    </p>
                    {battlePoints && (
                      <div className="mt-1.5 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        🏆 {battlePoints.onetBattlePoints.toLocaleString()} Battle XP
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิด O-NET Battle</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenHeroCards ? onOpenHeroCards() : onNavigate('heroCards'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        12 ใบ
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      18. การ์ดพลังฮีโร่โค้ดดิ้ง (Hero Cards)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      สะสมการ์ดนักบุกเบิกคอมพิวเตอร์ระดับโลกและฮีโร่โค้ดดิ้ง 12 ใบตามระดับ XP ของผู้เรียน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิดสมุดการ์ดฮีโร่</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('avatarShop')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-slate-200 dark:border-slate-700 hover:border-pink-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-pink-100 dark:bg-pink-900/60 flex items-center justify-center text-pink-700 dark:text-pink-300">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-pink-100 dark:bg-pink-900/50 text-pink-700 dark:text-pink-300">
                        22 ไอเทม
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400">
                      19. ร้านค้าอวตาร (Avatar Shop)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      นำแต้มจากการเรียนและทำภารกิจมาแลกกรอบโปรไฟล์ ฉายา และอวตารสุดเท่ประจำตัว
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-pink-600 dark:text-pink-400">
                    <span>เข้าร้านค้าอวตาร</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* เครื่องมือฝึกฝนเสริมเพิ่มเติม */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  ห้องฝึกทักษะเฉพาะด้าน &amp; เครื่องมือเสริมการเรียนรู้
                </h4>
                <span className="text-[11px] text-slate-400">
                  ฝึกฝนเพิ่มเติมได้ไม่จำกัดจำนวนครั้ง
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('codingLab', 'examplesGallery')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/30 border border-slate-200 dark:border-slate-700 hover:border-amber-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mb-2">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">คลังโจทย์โค้ด</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">ถอดรหัสบล็อกคำสั่ง</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('socraticDebugger')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-purple-50 dark:hover:bg-purple-950/30 border border-slate-200 dark:border-slate-700 hover:border-purple-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 flex items-center justify-center mb-2">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Socratic Debugger</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">ฝึกวิเคราะห์หาบั๊ก</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('bebrasSimulator')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-2">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Bebras Simulator</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">จำลองสถานการณ์ตรรกะ</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('communityRemix')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center mb-2">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">คลังผลงาน Remix</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">ต่อยอดโปรเจกต์เพื่อน</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('dailyChallenge')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-orange-50 dark:hover:bg-orange-950/30 border border-slate-200 dark:border-slate-700 hover:border-orange-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-orange-100 dark:bg-orange-900/60 text-orange-700 dark:text-orange-300 flex items-center justify-center mb-2">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">โจทย์ประจำวัน</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">ภารกิจฝึกสมอง 3 นาที</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('glossary')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/30 border border-slate-200 dark:border-slate-700 hover:border-teal-300 transition-all text-left group cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 flex items-center justify-center mb-2">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">คำศัพท์ CS</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">พจนานุกรม 2 ภาษา</div>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ----------------- ขั้นที่ 3: ทดสอบวัดผล คลังข้อสอบ O-NET & วิเคราะห์จุดแข็งรายบุคคล ----------------- */}
      {(activeCategory === 'onet' || (activeCategory === 'all' && showFullCatalogInAll)) && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                ขั้นตอนที่ 5 ของการเรียนรู้ · ทดสอบความรู้และวิเคราะห์จุดที่ควรทบทวน
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                คลังข้อสอบ O-NET &amp; สสวท. ป.6 (ครบ 25 ชุด · 250 ข้อ) &amp; รายงานวิเคราะห์รายบุคคล
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ตรวจคำตอบพร้อมเฉลยละเอียด กราฟเปรียบเทียบจุดแข็งรายวิชา และสรุปเนื้อหาทบทวนอัตโนมัติ
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900 text-white border border-slate-800 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                  <Trophy className="w-4 h-4" />
                  <span>มาตรฐานการทดสอบ ว 4.2 ป.6 · ครบ 25 ชุด รวม 250 ข้อ (1,250 คะแนนเต็ม)</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  ฝึกทำข้อสอบชุดที่ 1–25 และดูกราฟวิเคราะห์จุดแข็งรายวิชาของฉัน
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  ระบบจะบันทึกคะแนนย้อนหลังทั้ง 25 ชุดเพื่อสร้างกราฟเปรียบเทียบสมรรถนะระหว่าง <span className="text-white font-semibold">การคิดเชิงคำนวณ &amp; โค้ดดิ้ง</span> กับ <span className="text-white font-semibold">ความปลอดภัยดิจิทัล &amp; พลเมืองดิจิทัล</span> พร้อมสร้างการ์ดบทเรียนทบทวนเฉพาะเรื่องที่ยังทำผิดให้ทันที
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {onOpenExamArena && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        onOpenExamArena();
                      }}
                      className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-sm flex items-center gap-2 cursor-pointer transition-all"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>เปิดคลังข้อสอบ O-NET &amp; ดูรายงานวิเคราะห์</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  {onOpenSmartExam && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        onOpenSmartExam();
                      }}
                      className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition-all"
                    >
                      <FileText className="w-4 h-4 text-indigo-400" />
                      <span>สอบปลายภาค Smart Exam</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-80">
                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">คลังข้อสอบมาตรฐาน</div>
                  <div className="text-2xl font-black text-amber-400 mt-1 font-mono tabular-nums">25 ชุด</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">ชุดละ 10 ข้อ (50 คะแนน)</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">กราฟวิเคราะห์จุดแข็ง</div>
                  <div className="text-2xl font-black text-emerald-400 mt-1 font-mono tabular-nums">6 ด้าน</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">พร้อมบทเรียนทบทวน</div>
                </div>
              </div>
            </div>
          </div>

          {/* รายการชุดข้อสอบทั้ง 25 ชุด */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ONET_SETS_SUMMARY.map((item) => (
              <button
                key={item.setNo}
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  onOpenExamArena?.();
                }}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-500/60 shadow-sm hover:shadow-md transition-all text-left flex flex-col justify-between group cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                      ชุดที่ {item.setNo}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{item.badge}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {item.focus}
                  </p>
                </div>
                <div className="mt-4 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400">
                  <span>เริ่มทำข้อสอบ (10 ข้อ)</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ----------------- ขั้นที่ 4: ประยุกต์สร้างสรรค์โครงงาน STEM Project Hub, สะเต็มศึกษา 5E & ฮาร์ดแวร์ 3 มิติ ----------------- */}
      {(activeCategory === 'stem' || (activeCategory === 'all' && showFullCatalogInAll)) && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                ขั้นตอนที่ 6 ของการเรียนรู้ · บูรณาการความรู้สร้างนวัตกรรมแก้ปัญหาจริง (STEM Project Hub &amp; สะเต็มศึกษา 5E)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                คลังโครงงาน STEM Project Hub ({STEM_PROJECTS.length} โครงงาน) &amp; ชุดกิจกรรมสะเต็มศึกษา 5E (S·T·E·M {STEM_PACKS.length} ชุด)
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ต่อยอดความรู้โค้ดดิ้งสู่การออกแบบสิ่งประดิษฐ์ บูรณาการ 4 ศาสตร์ (วิทย์-เทค-วิศวกรรม-คณิต) และฮาร์ดแวร์ 3 มิติ
            </div>
          </div>

          {/* 4 การ์ดทางลัดห้องแล็บฮาร์ดแวร์ & โครงงานหลัก */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div
              onClick={() => onNavigate('stemProjects')}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xl">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-lg">
                    {STEM_PROJECTS.length} โครงงาน + Canvas A4
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  คลังโครงงาน STEM Project Hub
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  เรียนรู้โครงงานต้นแบบ {STEM_PROJECTS.length} โครงงาน พร้อมผังการต่อวงจร โค้ดตัวอย่าง และเครื่องมือร่างใบงานโครงงาน A4
                </p>
              </div>
              <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <span>เปิดคลัง STEM Project Hub</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            <div
              onClick={() => onOpenStemPacks?.()}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xl">
                    <Microscope className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-lg">
                    {STEM_PACKS.length} ชุดจำลอง S·T·E·M
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  ชุดกิจกรรมสะเต็มศึกษา (STEM 5E)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  บูรณาการ 4 ศาสตร์ (Science, Technology, Engineering, Math) พร้อมจำลองเซนเซอร์โต้ตอบและใบงาน 5E
                </p>
              </div>
              <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <span>เปิดห้องจำลองสะเต็มศึกษา</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            <div
              onClick={() => onNavigate('digitalLibrary')}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xl">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-lg">
                    โมเดล 3D + 12 e-Book
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  โมเดล 3D Micro:bit V2 &amp; คลัง e-Book
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  สำรวจส่วนประกอบและเซนเซอร์บนบอร์ด Micro:bit V2 แบบ 3 มิติ 360° พร้อมหนังสือ 12 เล่มและแบบทดสอบท้ายเล่ม
                </p>
              </div>
              <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-teal-600 dark:text-teal-400">
                <span>เปิดคลัง 3D &amp; e-Book</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            <div
              onClick={() => onNavigate('musicLab')}
              className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-xl">
                    <Music className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-2.5 py-0.5 rounded-lg">
                    20 เพลง &amp; คลื่นเสียง
                  </span>
                </div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  Micro:bit Music Lab &amp; Data Logger
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  แต่งทำนองเพลง 16 จังหวะ ดูกราฟคลื่นเสียง และแปลงโน้ตเพลงเป็นโค้ดคำสั่ง MakeCode และ Python
                </p>
              </div>
              <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400">
                <span>เปิดห้องแล็บดนตรี</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {/* แถบกรองระดับชั้น & หมวดหมู่โครงงาน STEM Project Hub / สะเต็มศึกษา */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                เลือกแสดงข้อมูล:
              </span>
              <button
                type="button"
                onClick={() => setStemViewMode('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  stemViewMode === 'all'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                ทั้งหมด ({STEM_PROJECTS.length + STEM_PACKS.length} โครงงาน)
              </button>
              <button
                type="button"
                onClick={() => setStemViewMode('hub')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  stemViewMode === 'hub'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                🚀 STEM Project Hub ({STEM_PROJECTS.length} โครงงาน)
              </button>
              <button
                type="button"
                onClick={() => setStemViewMode('stem5e')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  stemViewMode === 'stem5e'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                🔬 สะเต็มศึกษา 5E · S-T-E-M ({STEM_PACKS.length} ชุดกิจกรรม)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                กรองระดับชั้น:
              </span>
              {(['All', 'ป.4', 'ป.5', 'ป.6'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setStemGradeFilter(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    stemGradeFilter === g
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {g === 'All' ? 'ทุกระดับชั้น (ป.4–ป.6)' : `ชั้น ${g}`}
                </button>
              ))}
            </div>
          </div>

          {/* ส่วนที่ 4.1: ข้อมูลโครงงานจากคลัง STEM Project Hub (ครบทั้ง 12 โครงงาน) */}
          {(stemViewMode === 'all' || stemViewMode === 'hub') && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                    ส่วนที่ 4.1 · ข้อมูลโครงงานต้นแบบจากคลัง STEM Project Hub
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    รายละเอียดโครงงานสิ่งประดิษฐ์และนวัตกรรมโค้ดดิ้ง (ครบทั้ง {STEM_PROJECTS.length} โครงงาน)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('stemProjects')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>เปิดหน้า STEM Project Hub &amp; ร่างใบงาน A4</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {STEM_PROJECTS.filter(
                  (proj) => stemGradeFilter === 'All' || proj.grade === stemGradeFilter
                ).map((proj, idx) => {
                  const isExpanded = expandedStemProjectId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-2xl shadow-2xs shrink-0">
                              {proj.icon}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold">
                                  โครงงานที่ {idx + 1} · {proj.grade}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-medium">
                                  {proj.category}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                ความยาก: <span className="font-semibold text-slate-700 dark:text-slate-200">{proj.difficulty}</span> · เวลา {proj.duration}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                            {proj.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {proj.subtitle}
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5 text-[11px]">
                          <div>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">🎯 วัตถุประสงค์: </span>
                            <span className="text-slate-600 dark:text-slate-300">{proj.objective}</span>
                          </div>
                          <div>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">🌍 ประโยชน์จริง: </span>
                            <span className="text-slate-600 dark:text-slate-300">{proj.realWorldImpact}</span>
                          </div>
                          <div>
                            <span className="font-bold text-amber-600 dark:text-amber-400">📌 ตัวชี้วัด: </span>
                            <span className="text-slate-500 dark:text-slate-400">{proj.curriculumStandard}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {proj.hardware.map((hw) => (
                            <span
                              key={hw}
                              className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/60 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold"
                            >
                              🔧 {hw}
                            </span>
                          ))}
                        </div>

                        {isExpanded && (
                          <div className="pt-2 space-y-2.5 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-amber-900 dark:text-amber-200">
                              <span className="font-bold">🔌 การเชื่อมต่อวงจร: </span>
                              {proj.circuitDescription}
                            </div>
                            <div className="space-y-1.5">
                              <div className="font-bold text-slate-800 dark:text-slate-200">
                                ขั้นตอนการสร้างโครงงาน ({proj.steps.length} ขั้นตอน):
                              </div>
                              {proj.steps.map((st, sIdx) => (
                                <div
                                  key={sIdx}
                                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1"
                                >
                                  <div className="font-bold text-indigo-700 dark:text-indigo-300">
                                    {st.title}
                                  </div>
                                  <div className="text-slate-600 dark:text-slate-400">{st.description}</div>
                                  {st.codeSnippet && (
                                    <pre className="mt-1.5 p-2 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[10px] overflow-x-auto">
                                      {st.codeSnippet}
                                    </pre>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStemProjectId(isExpanded ? null : proj.id)
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>ซ่อนขั้นตอน</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>ดูขั้นตอน &amp; โค้ด ({proj.steps.length})</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              localStorage.setItem('coderkids_selected_stem_project', proj.id);
                            } catch {}
                            onNavigate('stemProjects');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                        >
                          <span>เปิดโครงงานนี้</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ส่วนที่ 4.2: ข้อมูลชุดกิจกรรมสะเต็มศึกษา 5E (STEM Education Packs · S-T-E-M ครบ 9 ชุด) */}
          {(stemViewMode === 'all' || stemViewMode === 'stem5e') && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                    ส่วนที่ 4.2 · ข้อมูลชุดกิจกรรมสะเต็มศึกษา 5E (STEM Education Packs · บูรณาการ 4 ศาสตร์ S·T·E·M)
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    วิเคราะห์องค์ความรู้ วิทยาศาสตร์ (S) · เทคโนโลยี (T) · วิศวกรรมศาสตร์ (E) · คณิตศาสตร์ (M) ครบทั้ง {STEM_PACKS.length} ชุด
                  </h3>
                </div>
                {onOpenStemPacks && (
                  <button
                    type="button"
                    onClick={onOpenStemPacks}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0"
                  >
                    <Microscope className="w-3.5 h-3.5" />
                    <span>เปิดห้องจำลองสะเต็มศึกษา 5E</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {STEM_PACKS.filter(
                  (pack) => stemGradeFilter === 'All' || pack.grade.includes(stemGradeFilter)
                ).map((pack, idx) => {
                  const isExpanded = expandedStemPackId === pack.id;
                  return (
                    <div
                      key={pack.id}
                      className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 hover:border-emerald-400 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-2xl shadow-2xs shrink-0">
                              {pack.icon}
                            </div>
                            <div>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                                ชุดสะเต็มที่ {idx + 1} · {pack.grade}
                              </span>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                จำลองเซนเซอร์: <span className="font-semibold text-slate-700 dark:text-slate-200">{pack.simulationState.label}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                            {pack.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {pack.subtitle}
                          </p>
                        </div>

                        {/* ตารางบูรณาการ 4 ศาสตร์ S - T - E - M */}
                        <div className="grid grid-cols-1 gap-2 text-[11px]">
                          <div className="p-2.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60">
                            <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                              🔬 S — Science (วิทยาศาสตร์):{' '}
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">{pack.science}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/60">
                            <span className="font-extrabold text-sky-700 dark:text-sky-300">
                              💻 T — Technology (เทคโนโลยี):{' '}
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">{pack.technology}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60">
                            <span className="font-extrabold text-amber-700 dark:text-amber-300">
                              ⚙️ E — Engineering (วิศวกรรมศาสตร์):{' '}
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">{pack.engineering}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-purple-50/90 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/60">
                            <span className="font-extrabold text-purple-700 dark:text-purple-300">
                              📐 M — Mathematics (คณิตศาสตร์):{' '}
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">{pack.math}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {pack.hardware.map((hw) => (
                            <span
                              key={hw}
                              className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-semibold"
                            >
                              🔌 {hw}
                            </span>
                          ))}
                        </div>

                        {isExpanded && (
                          <div className="pt-2 space-y-2.5 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                              <div className="font-bold text-emerald-700 dark:text-emerald-300">
                                ลำดับผังงานอัลกอริทึม (Flowchart Steps):
                              </div>
                              <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                                {pack.flowchartSteps.map((stepStr, idxStep) => (
                                  <li key={idxStep}>{stepStr}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="space-y-1">
                              <div className="font-bold text-slate-700 dark:text-slate-300">
                                โค้ดควบคุม MicroPython:
                              </div>
                              <pre className="p-2.5 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[10px] overflow-x-auto">
                                {pack.pythonCode}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStemPackId(isExpanded ? null : pack.id)
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>ซ่อนผังงาน</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>ดูผังงาน &amp; Python</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            try {
                              localStorage.setItem('coderkids_selected_stem_pack', pack.id);
                            } catch {}
                            onOpenStemPacks?.();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                        >
                          <span>จำลองการทดลอง 5E</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ----------------- ขั้นที่ 5: สรุปผลการเรียนรู้ สมรรถนะ & ตารางอันดับ ----------------- */}
      {(activeCategory === 'all' || activeCategory === 'progress') && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                ขั้นตอนที่ 2 ของการเรียนรู้ · ติดตามพัฒนาการ ผลการเรียน และสะสมผลงานสู่เกียรติบัตร
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                {activeCategory === 'all' && !showFullCatalogInAll
                  ? 'โครงการ Coder Kids 2570 & ทำเนียบจัดอันดับผู้เรียน (Leaderboard)'
                  : 'แผนผังความก้าวหน้า สมรรถนะรายบุคคล & ตารางอันดับผู้เรียน'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {activeCategory === 'all' && !showFullCatalogInAll
                  ? 'ดูอันดับคะแนนและติดตามกิจกรรมโครงการ 2570'
                  : 'ตรวจสอบคะแนนสะสม กราฟเรดาร์ทักษะ และความสม่ำเสมอในการเรียน'}
              </span>
              {activeCategory === 'all' && !showFullCatalogInAll && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    setActiveCategory('progress');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  ดูกราฟแต้มสะสม &amp; สมรรถนะทั้งหมด ➔
                </button>
              )}
            </div>
          </div>

          {(activeCategory === 'progress' || showFullCatalogInAll) && (
            <>
              <VisualSyllabusOverview
                moduleProgress={effectiveModuleProgress}
                points={points}
                profile={profile}
                onNavigate={onNavigate}
                onOpenCertificate={onOpenCertificate}
              />

              <PendingMissionsReport
                claimedActivities={claimedActivities}
                onNavigate={onNavigate}
                gradeLevel={effectiveCurriculumGrade}
              />

              <PointsSummaryCard
                points={points}
                transactions={transactions}
                moduleProgress={effectiveModuleProgress}
                profile={profile}
                onNavigate={onNavigate}
              />
            </>
          )}

          {onOpenProject2570 && activeCategory === 'all' && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/60 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    โครงการประจำปีงบประมาณ 2570 · 4 กิจกรรม · 4 ตัวชี้วัด
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    ศูนย์บริหารโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    เช็กชั่วโมงฝึกปฏิบัติของฉัน ทะเบียนแหล่งเรียนรู้ดิจิทัล ประเมินพฤติกรรม ICT ตอบแบบสอบถาม และส่งโครงงานประกวด
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenProject2570('behavior')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  🛡️ ประเมินพฤติกรรมตนเอง
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProject2570('satisfaction')}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  ⭐ ประเมินความพึงพอใจ
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProject2570('contest')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  🏆 ประกวดโครงงาน 2570
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProject2570('schedule')}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  📋 ศูนย์โครงการ Coder Kids 2570
                </button>
              </div>
            </div>
          )}

          {(activeCategory === 'progress' || showFullCatalogInAll) && (
            <>
              <DailyLearningActivityStreakChart
                profile={profile}
                points={points}
                onNavigate={onNavigate}
                onAwardBonusPoints={(pts, reason, options) => {
                  if (addPoints) addPoints(pts, reason, 'classroom', options);
                }}
              />

              <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm">
                <SkillsRadarChart
                  moduleProgress={effectiveModuleProgress}
                  points={points}
                  profile={profile}
                  showcaseProjects={showcaseProjects}
                  classAverageScores={(() => {
                    const roster = getImmediatePorPor5Roster({
                      currentProfile: profile,
                      profiles,
                      currentPoints: points,
                      moduleProgress: effectiveModuleProgress,
                      claimedActivities: activeClaimedList,
                      examHistory: loadExamHistory(),
                    });
                    const evaluated = roster.filter((r) => r.totalScore > 0);
                    if (evaluated.length === 0) {
                      return { safety: 0, thinking: 0, codingLab: 0, showcase: 0 };
                    }
                    const n = evaluated.length;
                    return {
                      safety: Math.round(evaluated.reduce((sum, r) => sum + (r.pdpaScore / 25) * 100, 0) / n),
                      thinking: Math.round(evaluated.reduce((sum, r) => sum + (r.logicScore / 25) * 100, 0) / n),
                      codingLab: Math.round(evaluated.reduce((sum, r) => sum + (r.codingScore / 30) * 100, 0) / n),
                      showcase: Math.round(evaluated.reduce((sum, r) => sum + (r.showcaseScore / 20) * 100, 0) / n),
                    };
                  })()}
                  onNavigate={onNavigate}
                />
              </div>
            </>
          )}

          <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm">
            <Leaderboard
              initialEntries={[]}
              currentUserPoints={points}
              completedModulesCount={completedCount}
              moduleProgress={effectiveModuleProgress}
              showcaseProjects={showcaseProjects}
              onOpenCertificate={onOpenCertificate}
              isAdmin={isAdmin}
              isTeacherAuthorized={isTeacherAuthorized}
              profile={profile}
              profiles={profiles}
              onNavigate={onNavigate}
              onEnrollClassroom={onEnrollClassroom}
            />
          </div>
        </section>
      )}

      {/* ----------------- ส่วนที่ 6: ห้องเรียน & วัดผล · ศูนย์เครื่องมือคุณครู & ผู้ปกครอง (Progressive Disclosure) ----------------- */}
      {isTeacherAuthorized && !(viewRoleMode === 'teacher' || isAdmin || activeCategory === 'teacher') && activeCategory === 'all' && onChangeViewRoleMode && (
        <section className="rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-purple-900 dark:text-purple-200">
            <GraduationCap className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <span>
              <strong className="font-bold">โหมดผู้เรียน:</strong> ซ่อนเครื่องมือคุณครู (ปพ.5, แผนการสอน, ซิงค์ Google Sheet) เพื่อความสะอาดตา
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEffects.play('click');
              onChangeViewRoleMode('teacher');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            👩‍🏫 เปิดมุมมองคุณครู &amp; ศูนย์ ปพ.5
          </button>
        </section>
      )}

      {(viewRoleMode === 'teacher' || isAdmin || activeCategory === 'teacher') && (activeCategory === 'all' || activeCategory === 'teacher') && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-purple-600 dark:text-purple-400">
                ระบบห้องเรียน &amp; วัดผล · สำหรับนักเรียน คุณครู และผู้ปกครอง (สพฐ. ว 4.2)
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                รวมระบบ &ldquo;ห้องเรียน &amp; วัดผล&rdquo; และศูนย์เครื่องมือคุณครู ว 4.2
              </h2>
            </div>

            <button
              type="button"
              onClick={handleSyncGoogleSheet}
              disabled={isSyncingSheet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
              <span>{isSyncingSheet ? 'กำลังซิงค์ลง Google Sheet...' : 'ซิงค์คะแนนนักเรียนลง Google Sheet'}</span>
            </button>
          </div>

          {syncStatusMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center justify-between gap-2 ${
                syncStatusMsg.type === 'success'
                  ? 'bg-emerald-950/80 border border-emerald-700 text-emerald-200'
                  : syncStatusMsg.type === 'error'
                  ? 'bg-rose-950/80 border border-rose-700 text-rose-200'
                  : 'bg-indigo-950/80 border border-indigo-700 text-indigo-200'
              }`}
            >
              <span>{syncStatusMsg.text}</span>
              <button
                type="button"
                onClick={() => setSyncStatusMsg(null)}
                className="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          <TeacherRealtimeNotificationPanel
            profile={profile}
            profiles={profiles}
            isAdmin={isAdmin}
            onNavigate={onNavigate}
          />

          {onOpenClassroomStats && (
            <button
              type="button"
              onClick={onOpenClassroomStats}
              className="w-full text-left p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 hover:from-indigo-500 hover:via-blue-500 hover:to-cyan-500 text-white shadow-lg shadow-indigo-500/20 transition-all cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                      Classroom Overview
                    </span>
                    <span className="text-[11px] font-semibold text-cyan-100">
                      อัปเดตอัตโนมัติจากข้อมูล ปพ.5 &amp; คลาวด์
                    </span>
                  </div>
                  <h3 className="font-black text-base sm:text-lg mt-1">
                    สรุปภาพรวมนักเรียนทั้งห้องเรียน (คะแนนเฉลี่ย · โมดูลรวม · นักเรียนที่ต้องดูแลพิเศษ)
                  </h3>
                  <p className="text-xs sm:text-sm text-indigo-100 mt-0.5">
                    ติดตามคะแนนเฉลี่ยทั้งห้อง ความคืบหน้า 4 โมดูลหลัก ว 4.2 และรายชื่อนักเรียนกลุ่มเฝ้าระวังพร้อมคำแนะนำเสริมทักษะ
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white text-indigo-700 font-extrabold text-xs sm:text-sm shrink-0 self-start sm:self-center group-hover:translate-x-0.5 transition-transform shadow-sm">
                <span>เปิดสรุปภาพรวมห้องเรียน</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          )}

          {/* โหมดภาพรวม ('all'): แสดงเฉพาะ 4 การ์ดไฮไลท์ครู + ปุ่มเปิดศูนย์เครื่องมือครูครบทั้ง 21 ระบบ เพื่อไม่ให้หน้าหลักยาวและซ้ำซ้อน */}
          {activeCategory === 'all' && !showFullCatalogInAll && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {onOpenTeacherMastery && (
                  <div
                    onClick={onOpenTeacherMastery}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-lg">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        บันทึกคะแนน ปพ.5 (ว 4.2)
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        บันทึกคะแนนตัวชี้วัด ป.4–6, รูบริกประเมินสมรรถนะ และส่งออกไฟล์ CSV
                      </p>
                    </div>
                    <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400">
                      <span>เปิดศูนย์ ปพ.5</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                )}

                {onOpenSmartExam && (
                  <div
                    onClick={onOpenSmartExam}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-violet-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 flex items-center justify-center text-lg">
                        <FileText className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        ข้อสอบปลายภาค Smart Exam
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        สุ่มข้อสอบจับเวลาตรวจผลอัตโนมัติ หรือพิมพ์ข้อสอบพร้อมกระดาษคำตอบ A4
                      </p>
                    </div>
                    <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-violet-600 dark:text-violet-400">
                      <span>สร้างชุดข้อสอบ</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                )}

                {onOpenUnpluggedWorksheets && (
                  <div
                    onClick={onOpenUnpluggedWorksheets}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-lg">
                        <Printer className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        ใบงาน Unplugged (พิมพ์ A4)
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        ผังงาน Flowchart, ถอดรหัส Binary และเขาวงกตคำสั่ง สำหรับจัดการเรียนรู้แบบไม่ใช้คอมพิวเตอร์
                      </p>
                    </div>
                    <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <span>เปิดคลังใบงาน A4</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                )}

                {onOpenTeacherPlans && (
                  <div
                    onClick={onOpenTeacherPlans}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-lg">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        แผนการจัดการเรียนรู้ 8 แผน
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        แผนการสอน K-P-A บันทึกหลังสอน เกณฑ์รูบริก และโหมดเปิดสไลด์สอนสดหน้าชั้นเรียน
                      </p>
                    </div>
                    <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      <span>เปิดดูแผนการสอน</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.play('click');
                    setActiveCategory('teacher');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>เปิดศูนย์เครื่องมือห้องเรียน &amp; วัดผลครบทั้ง 21 ระบบ</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {/* แท็บ 'teacher' (หรือเมื่อกางคลังทั้งหมด): แสดงคลัง 21 ระบบครบถ้วนโดยไม่ซ้ำกับการ์ดไฮไลท์ด้านบน */}
          {(activeCategory === 'teacher' || showFullCatalogInAll) && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-rose-500" />
                  <span>รวมทุกระบบในเมนู &ldquo;ห้องเรียน &amp; วัดผล&rdquo; (ครบทั้ง 21 ระบบ)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  เข้าถึงระบบสอบวัดผล ประเมินรูบริกส์ ห้องเรียนเสมือน และเครื่องมือจัดการชั้นเรียนครบทุกฟีเจอร์
                </p>
              </div>
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300 shrink-0">
                ครบ 21 ระบบวัดผล &amp; ห้องเรียน
              </span>
            </div>

            {/* ส่วนที่ 1 · สอบวัดผล & เกียรติบัตรนักเรียน (1–6) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  ส่วนที่ 1 · สอบวัดผล, ประเมินสมรรถนะ &amp; เกียรติบัตรนักเรียน (ระบบที่ 1–6)
                </div>
                <span className="text-[11px] text-slate-400">ประเมินผลการเรียนรู้และออกเอกสารรับรอง</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => (onOpenExamArena ? onOpenExamArena() : onNavigate('examArena'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        25 ชุด (250 ข้อ)
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      1. คลังข้อสอบ O-NET &amp; สสวท. ป.6
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ฝึกทำข้อสอบ 25 ชุด (ชุดละ 10 ข้อ · รวมพลเมืองดิจิทัล 5 ชุด) พร้อมกราฟวิเคราะห์จุดแข็งรายบุคคล
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิดคลังข้อสอบ O-NET</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenSmartExam ? onOpenSmartExam() : onNavigate('smartExam'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-violet-50 dark:hover:bg-violet-950/40 border border-slate-200 dark:border-slate-700 hover:border-violet-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/60 flex items-center justify-center text-violet-700 dark:text-violet-300">
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-violet-100 dark:bg-violet-900/50 text-violet-700 dark:text-violet-300">
                        สอบสด &amp; A4
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      2. ระบบสุ่มข้อสอบปลายภาค (Smart Exam)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      สุ่มข้อสอบ ป.4–ป.6 จับเวลาตรวจผลอัตโนมัติ หรือพิมพ์ชุดข้อสอบพร้อมกระดาษคำตอบ A4
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-violet-600 dark:text-violet-400">
                    <span>เปิดระบบ Smart Exam</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenRubricModal ? onOpenRubricModal() : onNavigate('rubricModal'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
                        <Award className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        รูบริก 4 มิติ
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      3. แบบประเมินรูบริกส์ตนเอง (Rubric ว 4.2)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ประเมินสมรรถนะการเรียนรู้ตนเอง 4 มิติ พร้อมบันทึกหลักฐานเข้าแฟ้มสะสมงานดิจิทัล
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>เปิดแบบประเมินรูบริกส์</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenDigitalPassport ? onOpenDigitalPassport() : onNavigate('digitalPassport'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
                        <BookMarked className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        ตราประทับ 4 ก้าว
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      4. พาสปอร์ตการเรียนรู้ (Digital Passport)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      สมุดตรวจลงตราผ่านด่านการเรียนรู้ทั้ง 4 ก้าวหลัก พร้อมสั่งพิมพ์ขนาด A4
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>เปิดพาสปอร์ตการเรียนรู้</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('reportCard')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <FileCheck className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        Report Card A4
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      5. ใบรายงานผลรายบุคคล (Student Report Card)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      สรุปผลการเรียนรู้รายบุคคล เกรดเฉลี่ย กราฟสมรรถนะ และความเห็นครูประจำวิชา
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>ดูใบรายงานผลรายบุคคล</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Award className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        พิมพ์ PDF
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      6. เกียรติบัตรผ่านหลักสูตร (Certificate)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ออกเกียรติบัตรทางการเมื่อผู้เรียนผ่านครบทั้ง 4 บทเรียนหลัก พร้อมพิมพ์แนวนอน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิดดูเกียรติบัตร</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* ส่วนที่ 2 · กิจกรรมห้องเรียน & พัฒนาการผู้เรียน (7–14) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                  ส่วนที่ 2 · กิจกรรมห้องเรียนเสมือน &amp; พัฒนาการผู้เรียน (ระบบที่ 7–14)
                </div>
                <span className="text-[11px] text-slate-400">ระบบส่งเสริมการเรียนรู้ร่วมกัน ส่งงาน และสะสมรางวัล</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('classroom')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-base">
                        🏫
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        ห้องเรียน
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      7. ห้องเรียนเสมือน (Virtual Classroom)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      กระดานภารกิจประจำวัน ประกาศจากคุณครู และกิจกรรมโต้ตอบในชั้นเรียน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>เข้าห้องเรียนเสมือน</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('buddySystem')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-slate-200 dark:border-slate-700 hover:border-pink-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-pink-100 dark:bg-pink-900/60 flex items-center justify-center text-pink-700 dark:text-pink-300">
                        <Users className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-pink-100 dark:bg-pink-900/50 text-pink-700 dark:text-pink-300">
                        Peer Buddy
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400">
                      8. คู่หูเรียนรู้ &amp; ส่งกำลังใจ (Buddy)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      จับคู่เพื่อนช่วยเรียน ส่งสติกเกอร์ให้กำลังใจ และสะสมแต้มมิตรภาพร่วมกัน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-pink-600 dark:text-pink-400">
                    <span>เปิดระบบคู่หูเรียนรู้</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('leaderboard')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        จัดอันดับ
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      9. ทำเนียบผู้นำ (Leaderboard)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ตารางจัดอันดับคะแนนสะสมผู้เรียนรายห้องเรียนและรายระดับชั้น
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>ดูตารางจัดอันดับ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('rewards')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Coins className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        XP &amp; Badges
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      10. ศูนย์สะสมแต้ม &amp; แลกรางวัล
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ดูประวัติการได้รับคะแนน XP และปลดล็อกเหรียญรางวัลความสำเร็จ
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิดศูนย์สะสมแต้ม</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('didYouKnow')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
                        <Lightbulb className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                        Tech Bites
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      11. เรื่องน่ารู้ชวนคิด (Did You Know?)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      เกร็ดความรู้โลกดิจิทัล ประวัติศาสตร์คอมพิวเตอร์ และเทคโนโลยีรอบตัว
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>อ่านเรื่องน่ารู้</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStudentQRPass?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <QrCode className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        QR Code
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      12. บัตรนักเรียน QR Pass &amp; เช็คชื่อ
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      พิมพ์บัตรประจำตัวนักเรียน A4 พร้อมระบบสแกน QR เพื่อเช็คชื่อและแจกแต้มในห้องเรียน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดระบบ QR Pass</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('homeworkDropzone')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-900/60 flex items-center justify-center text-teal-700 dark:text-teal-300">
                        <FolderGit2 className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                        ส่งงาน &amp; ตรวจงาน
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
                      13. กล่องส่งการบ้าน &amp; ตรวจผลงาน
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ส่งภาพใบงาน ลิงก์ผลงาน Scratch / Micro:bit และตรวจให้คะแนนแบบ 2 Stars &amp; 1 Wish
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-teal-600 dark:text-teal-400">
                    <span>เปิดกล่องส่งการบ้าน</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('profileManage')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200">
                        <User className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        Google Sheets Sync
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      14. จัดการโปรไฟล์ผู้เรียน &amp; ซิงค์ข้อมูล
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      แก้ไขชื่อ-นามสกุล ชั้นเรียน เลขที่ อวตารประจำตัว และตรวจสอบสถานะการซิงค์ข้อมูลกับ Google Sheets
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    <span>จัดการโปรไฟล์ &amp; ซิงค์ข้อมูล</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* ส่วนที่ 3 · เครื่องมือคุณครู & จัดการชั้นเรียน (15–21) */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-purple-600 dark:text-purple-400">
                  ส่วนที่ 3 · เครื่องมือคุณครู &amp; บริหารจัดการชั้นเรียน ว 4.2 (ระบบที่ 15–21)
                </div>
                <span className="text-[11px] text-slate-400">สุ่มชื่อ บริหารโครงการ รายงาน ปพ.5 และส่งออกฐานข้อมูล</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('luckyWheel')}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                        โปรเจกเตอร์
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                      15. วงล้อสุ่มชื่อ &amp; จัดกลุ่ม (Lucky Wheel)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      สุ่มชื่อนักเรียนตอบคำถามและจัดแบ่งกลุ่มอัตโนมัติสำหรับขึ้นจอหน้าชั้นเรียน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <span>เปิดวงล้อสุ่มชื่อ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (onOpenTeacherMastery ? onOpenTeacherMastery() : onNavigate('teacherMastery'))}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        สพฐ. ว 4.2
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      16. ศูนย์คุณครู ว 4.2 &amp; บันทึก ปพ.5
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      บันทึกคะแนนตัวชี้วัด ป.4–ป.6 รูบริก ปพ.5 และส่งออกตารางคะแนนมาตรฐาน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดศูนย์คุณครู ว 4.2</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAssessmentReport?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-slate-700 hover:border-purple-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/60 flex items-center justify-center text-purple-700 dark:text-purple-300">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                        กราฟ &amp; CSV
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400">
                      17. รายงานวิเคราะห์ผลสัมฤทธิ์ ปพ.5
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      วิเคราะห์คะแนนย้อนหลังข้อสอบชุดที่ 1–25 เปรียบเทียบจุดแข็งรายวิชาและส่งออก CSV
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-purple-600 dark:text-purple-400">
                    <span>เปิดรายงานวิเคราะห์</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                {onOpenProject2570 && (
                  <button
                    type="button"
                    onClick={() => onOpenProject2570('schedule')}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 hover:border-amber-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                          <Trophy className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
                          ปี 2570 · A4
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-300">
                        18. ศูนย์โครงการ Coder Kids 2570 (4 ตัวชี้วัด · แหล่งเรียนรู้ · A4)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        ตารางปฏิบัติ &amp; ชิ้นงานโค้ด · ทะเบียนแหล่งเรียนรู้ดิจิทัล · พฤติกรรม &amp; อภิปราย · แบบสอบถาม · ประกวด &amp; พิมพ์รายงาน A4
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-amber-700 dark:text-amber-400">
                      <span>เปิดศูนย์บริหารโครงการ</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenTeacherPlans?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <FileCheck className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        8 แผน + สไลด์
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      19. แผนการจัดการเรียนรู้ (8 แผน ว 4.2)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      แผนการสอนมาตรฐาน K-P-A พร้อมเกณฑ์รูบริกและโหมดเปิดสไลด์สอนสดหน้าชั้นเรียน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดแผนการสอน</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenParentTeacherKit?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-900/60 flex items-center justify-center text-teal-700 dark:text-teal-300">
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                        พิมพ์ A4
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
                      20. ชุดพิมพ์ใบงาน QR &amp; คู่มือผู้ปกครอง
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      ใบงาน Unplugged พร้อม QR สแกนดูเฉลยและคู่มือแนะนำผู้ปกครองดูแลบุตรหลาน
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-teal-600 dark:text-teal-400">
                    <span>เปิดชุดใบงาน &amp; คู่มือ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenGasExport?.()}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                        <FileCode className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        Apps Script Webhook
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      21. ส่งออกโค้ดสำหรับ Google Apps Script (เชื่อมต่อ Google Sheets)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      คัดลอกโค้ด Apps Script สำเร็จรูปเพื่อสร้างตารางและซิงค์ข้อมูลนักเรียนเข้ากับ Google Sheets อัตโนมัติ
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <span>เปิดดูโค้ด Google Apps Script</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>
          </div>
          )}
        </section>
      )}
    </div>
  );
};
