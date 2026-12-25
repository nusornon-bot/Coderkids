import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Header } from './components/Header.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { Footer } from './components/Footer.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { ConfettiCelebration, CelebrationEvent, fireConfetti } from './components/ConfettiCelebration.tsx';
import { soundEffects } from './utils/soundEffects.ts';
import { ThemeMode, getTargetThemeFromTime } from './utils/dayNightCycle.ts';
import { DayNightTransitionOverlay, TransitionPayload } from './components/DayNightTransitionOverlay.tsx';
import {
  testConnection,
  syncUserProfileToFirestore,
  publishShowcaseProjectToFirestore,
  subscribeShowcaseProjectsFromFirestore,
  updateShowcaseProjectInFirestore,
  deleteShowcaseProjectInFirestore,
  incrementShowcaseProjectLikeInFirestore,
  gradeShowcaseProjectRubricInFirestore,
  loadUserStateFromFirestore,
  saveUserProgressToFirestore,
  upsertPublicLeaderboardInFirestore,
  listVirtualClassroomAssignmentsFromFirestore,
  submitVirtualClassroomHomeworkInFirestore,
  subscribeClassroomPolicyFromFirestore,
  saveClassroomPolicyToFirestore,
  saveVirtualClassroomPollVoteToFirestore,
  recordClassroomAttendanceInFirestore,
  savePorPor5RecordsToFirestore,
} from './services/firestoreService.ts';
import {
  CLASSROOM_POLICY_EVENT,
  ClassroomPolicyConfig,
  getAreaLabelThai,
  isAreaLockedForLearner,
  isLabVisibleForLearner,
  loadClassroomPolicy,
  saveClassroomPolicyLocal,
} from './utils/classroomPolicyStore.ts';
import {
  enqueueOfflineSyncItem,
  flushOfflineSyncQueue,
  registerOfflineSyncExecutor,
} from './utils/offlineSyncQueue.ts';
import {
  getCurrentPhpUser,
  isPhpAuthenticated,
  isPhpBackendMode,
  isPhpTeacher,
} from './services/phpBackendClient.ts';
import {
  type MysqlLocalAutoSyncHandle,
  mirrorUserStateToExpressMysql,
  startMysqlLocalAutoSync,
} from './services/mysqlLocalAutoSync.ts';
import type { LabShowcaseDraft } from './utils/labExportBridge.ts';
import type { OnboardingWizardResult } from './components/OnboardingWizardModal.tsx';
import { normalizeVirtualRoomCode } from './utils/virtualClassroomSync.ts';
import {
  isBuiltInDemoShowcaseProject,
  mergeShowcaseProjectsWithCloud,
  pickMatchingClassroomAssignment,
} from './utils/showcaseProjectSync.ts';
import { resolveShowcaseThumbnail } from './utils/showcaseThumbnails.ts';
import {
  BURST_WINDOW_MS,
  DEFAULT_STARTING_POINTS,
  MAX_SYSTEM_BATTLE_AWARD,
  PointAwardOptions,
  computeLedgerPointsTotal,
  countClaimedDailyActivitiesByPrefix,
  evaluatePointAward,
  getThailandDateKey,
  hasClaimedDailyActivity,
  loadDailyEarnedTracker,
  loadVerifiedStoredPoints,
  mergeClaimedActivitiesFromStorage,
  normalizeReasonKey,
  persistClaimedActivitiesNow,
  persistPointsIntegrity,
  pruneExpiredDailyActivityKeys,
  saveDailyEarnedTracker,
  validatePointSpend,
} from './utils/antiCheatGuard.ts';
import {
  type LiveBattleMode,
  type LiveBattlePointsState,
  awardLiveBattlePoints,
  hydrateBattlePointsFromCloud,
  loadBattlePointsState,
} from './utils/battlePointsStore.ts';
import { hydrateExamHistoryFromCloud, loadExamHistory } from './utils/examHistoryStore.ts';
import { computeAuthenticCompetenciesFromTelemetry } from './utils/competencyAssessment.ts';
import {
  mapAppTabToDigitalResourceId,
  recordDigitalResourceAccess,
} from './utils/digitalResourceTracker.ts';
import { sanitizeStudentNickname } from './utils/studentSearchUtils.ts';
import { lazyNamedWithRetry } from './utils/lazyImportWithRetry.ts';

const lazyNamed = lazyNamedWithRetry;

const ModuleLoadingFallback: React.FC = () => (
  <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
    <div className="w-9 h-9 rounded-full border-4 border-indigo-200 dark:border-indigo-900 border-t-indigo-600 dark:border-t-indigo-400 animate-spin" />
    <span className="text-xs font-semibold">กำลังโหลดห้องเรียนและเครื่องมือ...</span>
  </div>
);

// 4 Main Modules (Code-Split Lazy Chunks)
const SafeSharingGame = lazyNamed(() => import('./components/Module1Safety/SafeSharingGame.tsx'), 'SafeSharingGame');
const PasswordLab = lazyNamed(() => import('./components/Module1Safety/PasswordLab.tsx'), 'PasswordLab');
const NetiquetteScenarios = lazyNamed(() => import('./components/Module1Safety/NetiquetteScenarios.tsx'), 'NetiquetteScenarios');
const SafetyQuiz = lazyNamed(() => import('./components/Module1Safety/SafetyQuiz.tsx'), 'SafetyQuiz');
const PDPALab = lazyNamed(() => import('./components/Module1Safety/PDPALab.tsx'), 'PDPALab');
const PDPAPrivacyGenerator = lazyNamed(() => import('./components/Module1Safety/PDPAPrivacyGenerator.tsx'), 'PDPAPrivacyGenerator');
const InternetSearchLab = lazyNamed(() => import('./components/Module1Safety/InternetSearchLab.tsx'), 'InternetSearchLab');
const DigitalCitizenshipHub = lazyNamed(() => import('./components/Module1Safety/DigitalCitizenshipHub.tsx'), 'DigitalCitizenshipHub');

const PillarsView = lazyNamed(() => import('./components/Module2Thinking/PillarsView.tsx'), 'PillarsView');
const FlowchartGuideView = lazyNamed(() => import('./components/Module2Thinking/FlowchartGuideView.tsx'), 'FlowchartGuideView');
const ControlStructuresView = lazyNamed(() => import('./components/Module2Thinking/ControlStructuresView.tsx'), 'ControlStructuresView');
const AlgorithmPuzzleGame = lazyNamed(() => import('./components/Module2Thinking/AlgorithmPuzzleGame.tsx'), 'AlgorithmPuzzleGame');
const LogicAndStoryboardLab = lazyNamed(() => import('./components/Module2Thinking/LogicAndStoryboardLab.tsx'), 'LogicAndStoryboardLab');

const ScratchStudio = lazyNamed(() => import('./components/Module3CodingLab/ScratchStudio.tsx'), 'ScratchStudio');
const MicrobitSimulator = lazyNamed(() => import('./components/Module3CodingLab/MicrobitSimulator.tsx'), 'MicrobitSimulator');
const CodeExamplesGallery = lazyNamed(() => import('./components/Module3CodingLab/CodeExamplesGallery.tsx'), 'CodeExamplesGallery');
const CodeDebuggingLab = lazyNamed(() => import('./components/Module3CodingLab/CodeDebuggingLab.tsx'), 'CodeDebuggingLab');

const ShowcaseGallery = lazyNamed(() => import('./components/Module4Showcase/ShowcaseGallery.tsx'), 'ShowcaseGallery');
const SubmitProjectModal = lazyNamed(() => import('./components/Module4Showcase/SubmitProjectModal.tsx'), 'SubmitProjectModal');
const PeerReviewWall = lazyNamed(() => import('./components/Module4Showcase/PeerReviewWall.tsx'), 'PeerReviewWall');
const ReflectionJournal = lazyNamed(() => import('./components/Module4Showcase/ReflectionJournal.tsx'), 'ReflectionJournal');
const DailyJournal = lazyNamed(() => import('./components/Module4Showcase/DailyJournal.tsx'), 'DailyJournal');
const CertificateModal = lazyNamed(() => import('./components/Module4Showcase/CertificateModal.tsx'), 'CertificateModal');
const DataProcessingLab = lazyNamed(() => import('./components/Module4Showcase/DataProcessingLab.tsx'), 'DataProcessingLab');

// Secondary Systems & Modals (Code-Split Lazy Chunks)
const ProfileModal = lazyNamed(() => import('./components/ProfileModal.tsx'), 'ProfileModal');
const ProfileManagementView = lazyNamed(() => import('./components/ProfileManagementView.tsx'), 'ProfileManagementView');
const PointsRewardCenter = lazyNamed(() => import('./components/PointsRewardCenter.tsx'), 'PointsRewardCenter');
const VirtualClassroom = lazyNamed(() => import('./components/VirtualClassroom.tsx'), 'VirtualClassroom');
const DidYouKnowSection = lazyNamed(() => import('./components/DidYouKnowSection.tsx'), 'DidYouKnowSection');
const LoginModal = lazyNamed(() => import('./components/LoginModal.tsx'), 'LoginModal');
const Leaderboard = lazyNamed(() => import('./components/Leaderboard.tsx'), 'Leaderboard');
const LearningPathMap = lazyNamed(() => import('./components/LearningPathMap.tsx'), 'LearningPathMap');
const AITutorChatbot = lazyNamed(() => import('./components/AITutorChatbot.tsx'), 'AITutorChatbot');
const GoogleAppsScriptExportModal = lazyNamed(() => import('./components/GoogleAppsScriptExportModal.tsx'), 'GoogleAppsScriptExportModal');
const TeacherAssessmentReportModal = lazyNamed(() => import('./components/TeacherAssessmentReportModal.tsx'), 'TeacherAssessmentReportModal');
const UnpluggedWorksheetsModal = lazyNamed(() => import('./components/UnpluggedWorksheetsModal.tsx'), 'UnpluggedWorksheetsModal');
const DailyBugHunterModal = lazyNamed(() => import('./components/DailyBugHunterModal.tsx'), 'DailyBugHunterModal');
const JuniorCodePlayground = lazyNamed(() => import('./components/JuniorCodePlayground.tsx'), 'JuniorCodePlayground');
const KidsAIHub = lazyNamed(() => import('./components/KidsAIHub.tsx'), 'KidsAIHub');
const ExamAndBattleHubModal = lazyNamed(() => import('./components/ExamAndBattleHubModal.tsx'), 'ExamAndBattleHubModal');
const BuddySystem = lazyNamed(() => import('./components/BuddySystem.tsx'), 'BuddySystem');
const ExamArenaModal = lazyNamed(() => import('./components/ExamArenaModal.tsx'), 'ExamArenaModal');
const TeamBattleArena = lazyNamed(() => import('./components/TeamBattleArena.tsx'), 'TeamBattleArena');
const DigitalPassportModal = lazyNamed(() => import('./components/DigitalPassportModal.tsx'), 'DigitalPassportModal');
const TeacherLessonPlansModal = lazyNamed(() => import('./components/TeacherLessonPlansModal.tsx'), 'TeacherLessonPlansModal');
const DigitalLibrary = lazyNamed(() => import('./components/DigitalLibrary.tsx'), 'DigitalLibrary');
const StemProjectHub = lazyNamed(() => import('./components/StemProjectHub.tsx'), 'StemProjectHub');
const BinaryPixelArtLab = lazyNamed(() => import('./components/BinaryPixelArtLab.tsx'), 'BinaryPixelArtLab');
const RubricAssessmentModal = lazyNamed(() => import('./components/RubricAssessmentModal.tsx'), 'RubricAssessmentModal');
const ParentTeacherKitModal = lazyNamed(() => import('./components/ParentTeacherKitModal.tsx'), 'ParentTeacherKitModal');
const MicrobitDataLogger = lazyNamed(() => import('./components/MicrobitDataLogger.tsx'), 'MicrobitDataLogger');
const ClassroomBattleModal = lazyNamed(() => import('./components/ClassroomBattleModal.tsx'), 'ClassroomBattleModal');
const OnetBattleModal = lazyNamed(() => import('./components/OnetBattleModal.tsx'), 'OnetBattleModal');
const CodeTyperModal = lazyNamed(() => import('./components/CodeTyperModal.tsx'), 'CodeTyperModal');
const PairProgrammingArena = lazyNamed(() => import('./components/PairProgrammingArena.tsx'), 'PairProgrammingArena');
const TeacherMasteryPortal = lazyNamed(() => import('./components/TeacherMasteryPortal.tsx'), 'TeacherMasteryPortal');
const TeacherClassroomStatsModal = lazyNamed(() => import('./components/TeacherClassroomStatsModal.tsx'), 'TeacherClassroomStatsModal');
const StemPacksModal = lazyNamed(() => import('./components/StemPacksModal.tsx'), 'StemPacksModal');
const CoderHeroCardsModal = lazyNamed(() => import('./components/CoderHeroCardsModal.tsx'), 'CoderHeroCardsModal');
const SmartExamGeneratorModal = lazyNamed(() => import('./components/SmartExamGeneratorModal.tsx'), 'SmartExamGeneratorModal');
const VisualCodeTracerModal = lazyNamed(() => import('./components/VisualCodeTracerModal.tsx'), 'VisualCodeTracerModal');
const StudentQRPassModal = lazyNamed(() => import('./components/StudentQRPassModal.tsx'), 'StudentQRPassModal');
const MicrobitMusicLab = lazyNamed(() => import('./components/MicrobitMusicLab.tsx'), 'MicrobitMusicLab');
const QuickSearchModal = lazyNamed(() => import('./components/QuickSearchModal.tsx'), 'QuickSearchModal');
const ClassroomLuckyWheel = lazyNamed(() => import('./components/ClassroomLuckyWheel.tsx'), 'ClassroomLuckyWheel');
const BlockMazeRunner = lazyNamed(() => import('./components/BlockMazeRunner.tsx'), 'BlockMazeRunner');
const HomeworkDropzone = lazyNamed(() => import('./components/HomeworkDropzone.tsx'), 'HomeworkDropzone');
const AvatarShopModal = lazyNamed(() => import('./components/AvatarShopModal.tsx'), 'AvatarShopModal');
const LiveQuizBattleModal = lazyNamed(() => import('./components/LiveQuizBattleModal.tsx'), 'LiveQuizBattleModal');
const CommunityRemixHubModal = lazyNamed(() => import('./components/CommunityRemixHubModal.tsx'), 'CommunityRemixHubModal');
const DailyMicroChallengeModal = lazyNamed(() => import('./components/DailyMicroChallengeModal.tsx'), 'DailyMicroChallengeModal');
const BebrasSimulatorModal = lazyNamed(() => import('./components/BebrasSimulatorModal.tsx'), 'BebrasSimulatorModal');
const SmartSocraticDebuggerModal = lazyNamed(() => import('./components/SmartSocraticDebuggerModal.tsx'), 'SmartSocraticDebuggerModal');
const StudentReportCardModal = lazyNamed(() => import('./components/StudentReportCardModal.tsx'), 'StudentReportCardModal');
const ComputingGlossaryModal = lazyNamed(() => import('./components/ComputingGlossaryModal.tsx'), 'ComputingGlossaryModal');
const OnboardingWizardModal = lazyNamed(() => import('./components/OnboardingWizardModal.tsx'), 'OnboardingWizardModal');
const FullMockOnetExamModal = lazyNamed(() => import('./components/FullMockOnetExamModal.tsx'), 'FullMockOnetExamModal');
const ParentSummaryModal = lazyNamed(() => import('./components/ParentSummaryModal.tsx'), 'ParentSummaryModal');
const CoderKidsProject2570Modal = lazyNamed(() => import('./components/CoderKidsProject2570Modal.tsx'), 'CoderKidsProject2570Modal');
import type { Project2570TabId } from './components/CoderKidsProject2570Modal.tsx';
import type { CertificateTrackId } from './components/Module4Showcase/CertificateModal.tsx';

import {
  INITIAL_SHOWCASE_PROJECTS,
  DEFAULT_PROFILE,
  DEFAULT_PROFILES_LIST,
  ACHIEVEMENT_BADGES,
  INITIAL_POINT_TRANSACTIONS,
  INITIAL_TODAY_GOAL,
  CLASSROOM_ASSIGNMENTS,
} from './data/learningData.ts';
import {
  ShowcaseProject,
  ProjectStage,
  PeerReview,
  UserProfile,
  AchievementBadge,
  PointTransaction,
  TodayLearningGoal,
  TeacherRecord,
  ColorTone,
  ClassroomAssignment,
} from './types/index.ts';
import {
  TARGET_SPREADSHEET_ID,
  fetchTeachersFromGoogleSheet,
  fetchStudentsFromGoogleSheet,
  checkIsTeacherAdmin,
  getAdminProfileData,
  recordStudentLoginToGoogleSheet,
  saveProfileToGoogleSheet,
  syncAllToGoogleSheet,
  auth,
  initAuth,
  googleLogout,
} from './services/googleSheetsService.ts';
import { ArrowLeft, Share2, Check, CheckCircle2, ArrowRight, Lock } from 'lucide-react';
import {
  parseRouteFromUrl,
  syncRouteToUrl,
  buildShareableLessonUrl,
  parseDeepLinkAction,
  clearDeepLinkParamsFromUrl,
} from './utils/urlRouter.ts';
import {
  ALL_CURRICULUM_GRADES,
  type CoreModuleKey,
  type CurriculumGradeLevel,
  MODULE_SUBMISSIONS,
  computeGradeCurriculumProgress,
  findSubMissionByActivityId,
  findSubMissionMeta,
  getGradeRequirementLabel,
  getModuleMissionStats,
  getModuleSubMissionsForGrade,
  getNextMissionStep,
  getSubMissionProgress,
  hasCompletedSubMission,
  isModuleCompletedForGrade,
  makeSubMissionDoneKey,
  makeSubPartDoneKey,
  normalizeCurriculumGrade,
} from './utils/missionNavigation.ts';
import confetti from 'canvas-confetti';

// Helper: Filter out legacy mock profiles (กวินท์, ณิชารีย์, CK-2569-4102, ฯลฯ)
const isLegacyMockProfile = (p?: any): boolean => {
  if (!p) return true;
  const name = String(p.name || '');
  const id = String(p.id || '');
  const studentId = String(p.studentId || '');
  return (
    id.startsWith('prof_1') ||
    id.startsWith('prof_2') ||
    id.startsWith('prof_3') ||
    id.startsWith('prof_4') ||
    id.startsWith('prof_5') ||
    id.startsWith('prof_6') ||
    studentId === 'CK-2569-4102' ||
    studentId === 'CK-2569-4103' ||
    studentId === 'CK-2569-4104' ||
    studentId === 'CK-2569-4105' ||
    studentId === 'CK-2569-4106' ||
    studentId === 'CK-2569-4107' ||
    name.includes('กวินท์') ||
    name.includes('ณิชารีย์') ||
    name.includes('ธีรภัทร') ||
    name.includes('พิมพิมาดา') ||
    name.includes('ชนัญชิดา')
  );
};

export default function App() {
  const initialRoute = typeof window !== 'undefined' ? parseRouteFromUrl(window.location.search) : null;
  const isApplyingPopStateRef = useRef(false);
  const [copiedLessonLink, setCopiedLessonLink] = useState(false);

  const [activeTab, setActiveTab] = useState<string>(initialRoute?.tab || 'dashboard');

  // Sub-tab selectors for each module
  const [safetySubTab, setSafetySubTab] = useState<
    'pdpaLab' | 'pdpa' | 'password' | 'netiquette' | 'quiz' | 'pdpaGenerator' | 'searchLab' | 'digitalCitizenship'
  >(
    initialRoute?.tab === 'safety' && initialRoute.sub
      ? (initialRoute.sub as any)
      : 'pdpaLab'
  );
  const [thinkingSubTab, setThinkingSubTab] = useState<
    'pillars' | 'flowchart' | 'controls' | 'puzzle' | 'logicLab'
  >(
    initialRoute?.tab === 'thinking' && initialRoute.sub
      ? (initialRoute.sub as any)
      : 'pillars'
  );
  const [codingSubTab, setCodingSubTab] = useState<
    'scratch' | 'microbit' | 'musicLab' | 'examplesGallery' | 'debugLab'
  >(
    initialRoute?.tab === 'codingLab' && initialRoute.sub
      ? (initialRoute.sub as any)
      : 'scratch'
  );
  const [showcaseSubTab, setShowcaseSubTab] = useState<
    'gallery' | 'reviews' | 'reflection' | 'dailyJournal' | 'dataLab'
  >(
    initialRoute?.tab === 'showcase' && initialRoute.sub
      ? (initialRoute.sub as any)
      : 'gallery'
  );

  const currentActiveSubTab =
    activeTab === 'safety'
      ? safetySubTab
      : activeTab === 'thinking'
      ? thinkingSubTab
      : activeTab === 'codingLab'
      ? codingSubTab
      : activeTab === 'showcase'
      ? showcaseSubTab
      : undefined;

  // Sync active tab & sub-tab to browser URL (?tab=...&sub=...) for shareable links & refresh persistence
  useEffect(() => {
    if (isApplyingPopStateRef.current) {
      isApplyingPopStateRef.current = false;
      return;
    }
    syncRouteToUrl({ tab: activeTab, sub: currentActiveSubTab }, false);
  }, [activeTab, currentActiveSubTab]);

  const [deepLinkLivePin, setDeepLinkLivePin] = useState<string | undefined>(undefined);
  const [deepLinkTeamCode, setDeepLinkTeamCode] = useState<string | undefined>(undefined);

  useEffect(() => {
    const action = parseDeepLinkAction(window.location.search);
    if (!action) return;
    if (action.joinLiveQuiz) {
      setDeepLinkLivePin(action.joinLiveQuiz);
      setIsLiveQuizBattleOpen(true);
    } else if (action.joinTeam) {
      setDeepLinkTeamCode(action.joinTeam);
      setActiveTab('teamBattle');
    } else if (action.qrCheckin) {
      setIsStudentQRPassOpen(true);
    }
    clearDeepLinkParamsFromUrl();
  }, []);

  // Listen to browser Back / Forward buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRouteFromUrl(window.location.search);
      isApplyingPopStateRef.current = true;
      if (!parsed) {
        setActiveTab('dashboard');
        return;
      }
      setActiveTab(parsed.tab);
      if (parsed.tab === 'safety' && parsed.sub) setSafetySubTab(parsed.sub as any);
      if (parsed.tab === 'thinking' && parsed.sub) setThinkingSubTab(parsed.sub as any);
      if (parsed.tab === 'codingLab' && parsed.sub) setCodingSubTab(parsed.sub as any);
      if (parsed.tab === 'showcase' && parsed.sub) setShowcaseSubTab(parsed.sub as any);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleCopyShareableLessonLink = async () => {
    const url = buildShareableLessonUrl(activeTab, currentActiveSubTab);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      soundEffects.play('correct');
      setCopiedLessonLink(true);
      setTimeout(() => setCopiedLessonLink(false), 2400);
    } catch {
      // Fallback copy via temporary input
      try {
        const input = document.createElement('input');
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        soundEffects.play('correct');
        setCopiedLessonLink(true);
        setTimeout(() => setCopiedLessonLink(false), 2400);
      } catch {
        // Ignore clipboard errors in restricted frames
      }
    }
  };

  // Student Profiles State for Multi-Profile Management (เพิ่ม, ลบ, แก้ไข, สลับ)
  // ลบโปรไฟล์เริ่มต้นของระบบออกทั้งหมด ข้อมูลจะถูกดึงอัตโนมัติจากแท็บ Students ใน Google Sheet
  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    const saved = localStorage.getItem('coderkids_profiles');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.filter((p) => !isLegacyMockProfile(p));
          if (cleaned.length > 0) return cleaned;
        }
      } catch (e) {
        console.error('Error loading profiles:', e);
      }
    }
    return DEFAULT_PROFILES_LIST;
  });

  // Current Active Student Profile: หากยังไม่เข้าสู่ระบบ จะเป็น guest_learner
  const [profile, setProfile] = useState<UserProfile>(() => {
    const isLogged = localStorage.getItem('coderkids_is_logged_in') === 'true';
    if (!isLogged) {
      return DEFAULT_PROFILE;
    }
    const saved = localStorage.getItem('coderkids_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.name && !isLegacyMockProfile(parsed)) return parsed;
      } catch (e) {
        console.error('Error loading active profile:', e);
      }
    }
    return DEFAULT_PROFILE;
  });

  // Anti-Cheat: บันทึกรายการกิจกรรม/ภารกิจที่รับแต้มไปแล้ว ป้องกันการฟาร์มแต้มซ้ำ (พร้อมตัดคีย์รายวันที่เก่าเกิน 30 วันออกอัตโนมัติ)
  const [claimedActivities, setClaimedActivities] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_claimed_activities');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? pruneExpiredDailyActivityKeys(parsed) : [];
    } catch {
      return [];
    }
  });

  // In-app toast for daily repeatable module activities (never uses window.alert)
  const [dailyRewardToast, setDailyRewardToast] = useState<{
    id: number;
    tone: 'info' | 'success';
    title: string;
    message: string;
  } | null>(null);
  const dailyRewardToastTimerRef = useRef<number | null>(null);

  const showDailyRewardToast = (tone: 'info' | 'success', title: string, message: string) => {
    if (dailyRewardToastTimerRef.current !== null) {
      window.clearTimeout(dailyRewardToastTimerRef.current);
    }
    setDailyRewardToast({ id: Date.now(), tone, title, message });
    dailyRewardToastTimerRef.current = window.setTimeout(() => {
      setDailyRewardToast(null);
      dailyRewardToastTimerRef.current = null;
    }, 4500);
  };

  const [transactions, setTransactions] = useState<PointTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_transactions');
      const parsed = saved ? JSON.parse(saved) : INITIAL_POINT_TRANSACTIONS;
      return Array.isArray(parsed) ? parsed : INITIAL_POINT_TRANSACTIONS;
    } catch {
      return INITIAL_POINT_TRANSACTIONS;
    }
  });

  // Points State (ตรวจลายเซ็น integrity + เพดาน ledger ป้องกันการแก้ localStorage ด้วย DevTools)
  const [points, setPoints] = useState<number>(() => {
    const verified = loadVerifiedStoredPoints(
      transactions,
      claimedActivities.length,
      DEFAULT_STARTING_POINTS
    );
    if (verified.tampered) {
      console.warn('[Anti-Cheat] ตรวจพบการแก้ไขคะแนนใน localStorage โดยไม่ได้รับอนุญาต ระบบกู้คืนคะแนนที่ถูกต้องแล้ว');
    }
    return verified.points;
  });

  // Live Classroom Battle Points (แยกออกจากแต้มของระบบอื่นๆ อย่างสมบูรณ์)
  const [battlePointsState, setBattlePointsState] = useState<LiveBattlePointsState>(() =>
    loadBattlePointsState()
  );

  // Module Progress State
  const [moduleProgress, setModuleProgress] = useState<{
    safety: boolean;
    thinking: boolean;
    codingLab: boolean;
    showcase: boolean;
  }>(() => {
    try {
      const saved = localStorage.getItem('coderkids_progress');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return { safety: false, thinking: false, codingLab: false, showcase: false };
  });

  // Achievement Badges
  const [badges, setBadges] = useState<AchievementBadge[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_badges');
      return saved ? JSON.parse(saved) : ACHIEVEMENT_BADGES;
    } catch {
      return ACHIEVEMENT_BADGES;
    }
  });

  // Projects and peer reviews
  const [projects, setProjects] = useState<ShowcaseProject[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_projects');
      const parsed: ShowcaseProject[] = saved ? JSON.parse(saved) : INITIAL_SHOWCASE_PROJECTS;
      return parsed.map((proj) => ({
        ...proj,
        thumbnailUrl: resolveShowcaseThumbnail(proj.thumbnailUrl, proj.tool),
      }));
    } catch {
      return INITIAL_SHOWCASE_PROJECTS;
    }
  });

  const [likedProjectIds, setLikedProjectIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_liked_projects');
      return saved ? JSON.parse(saved) : ['proj_1'];
    } catch {
      return ['proj_1'];
    }
  });

  const [reviews, setReviews] = useState<PeerReview[]>(() => {
    try {
      const saved = localStorage.getItem('coderkids_reviews');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'rev_1',
              projectId: 'proj_1',
              reviewerName: 'ด.ญ. ชนัญชิดา สุขสันต์',
              star1: 'เกมเล่นสนุก มีเสียงประกอบน่ารักมาก และเก็บเหรียญได้สมูท',
              star2: 'ชอบที่ใช้ตัวแปรนับคะแนนและแถบพลังชีวิตชัดเจน',
              wish: 'อยากให้เพิ่มศัตรูระดับบอสตอนท้ายเกมจะยิ่งท้าทายขึ้นค่ะ',
              createdAt: '1 วันที่แล้ว',
            },
            {
              id: 'rev_2',
              projectId: 'proj_2',
              reviewerName: 'ด.ช. ธนกฤต วุฒิชัย',
              star1: 'การประยุกต์ใช้เซ็นเซอร์อุณหภูมิกับสิ่งแวดล้อมมีประโยชน์มาก',
              star2: 'ไอคอนพระอาทิตย์บนหน้าจอ Micro:bit ดูเข้าใจง่ายดี',
              wish: 'ถ้าต่อ Relay สั่งเปิดปั๊มน้ำจริงได้จะยอดเยี่ยมมากเลยครับ',
              createdAt: '2 วันที่แล้ว',
            },
          ];
    } catch {
      return [
        {
          id: 'rev_1',
          projectId: 'proj_1',
          reviewerName: 'ด.ญ. ชนัญชิดา สุขสันต์',
          star1: 'เกมเล่นสนุก มีเสียงประกอบน่ารักมาก และเก็บเหรียญได้สมูท',
          star2: 'ชอบที่ใช้ตัวแปรนับคะแนนและแถบพลังชีวิตชัดเจน',
          wish: 'อยากให้เพิ่มศัตรูระดับบอสตอนท้ายเกมจะยิ่งท้าทายขึ้นค่ะ',
          createdAt: '1 วันที่แล้ว',
        },
      ];
    }
  });

  // Modals
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isCertificateModalOpen, setIsCertificateModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isAITutorOpen, setIsAITutorOpen] = useState(false);
  const [isGasExportModalOpen, setIsGasExportModalOpen] = useState(false);
  const [isAssessmentReportOpen, setIsAssessmentReportOpen] = useState(false);
  const [isUnpluggedWorksheetsOpen, setIsUnpluggedWorksheetsOpen] = useState(false);
  const [isBugHunterOpen, setIsBugHunterOpen] = useState(false);
  const [isExamArenaOpen, setIsExamArenaOpen] = useState(false);
  const [isDigitalPassportOpen, setIsDigitalPassportOpen] = useState(false);
  const [isTeacherPlansOpen, setIsTeacherPlansOpen] = useState(false);
  const [isRubricModalOpen, setIsRubricModalOpen] = useState(false);
  const [isParentTeacherKitOpen, setIsParentTeacherKitOpen] = useState(false);
  const [isClassroomBattleOpen, setIsClassroomBattleOpen] = useState(false);
  const [isOnetBattleOpen, setIsOnetBattleOpen] = useState(false);
  const [isCodeTyperOpen, setIsCodeTyperOpen] = useState(false);
  const [isPairArenaOpen, setIsPairArenaOpen] = useState(false);
  const [isStemPacksOpen, setIsStemPacksOpen] = useState(false);
  const [isTeacherMasteryOpen, setIsTeacherMasteryOpen] = useState(false);
  const [isClassroomStatsOpen, setIsClassroomStatsOpen] = useState(false);
  const [isHeroCardsOpen, setIsHeroCardsOpen] = useState(false);
  const [isSmartExamOpen, setIsSmartExamOpen] = useState(false);
  const [isCodeTracerOpen, setIsCodeTracerOpen] = useState(false);
  const [isStudentQRPassOpen, setIsStudentQRPassOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [isLuckyWheelOpen, setIsLuckyWheelOpen] = useState(false);
  const [isMazeRunnerOpen, setIsMazeRunnerOpen] = useState(false);
  const [isHomeworkDropzoneOpen, setIsHomeworkDropzoneOpen] = useState(false);
  const [isAvatarShopOpen, setIsAvatarShopOpen] = useState(false);
  const [isLiveQuizBattleOpen, setIsLiveQuizBattleOpen] = useState(false);
  const [isCommunityRemixOpen, setIsCommunityRemixOpen] = useState(false);
  const [isDailyChallengeOpen, setIsDailyChallengeOpen] = useState(false);
  const [isBebrasSimulatorOpen, setIsBebrasSimulatorOpen] = useState(false);
  const [isSocraticDebuggerOpen, setIsSocraticDebuggerOpen] = useState(false);
  const [isStudentReportCardOpen, setIsStudentReportCardOpen] = useState(false);
  const [isComputingGlossaryOpen, setIsComputingGlossaryOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isFullMockOnetOpen, setIsFullMockOnetOpen] = useState(false);
  const [isParentSummaryOpen, setIsParentSummaryOpen] = useState(false);
  const [digitalLibraryInitialMode, setDigitalLibraryInitialMode] = useState<'books' | '3d'>('books');
  const [project2570Hub, setProject2570Hub] = useState<{
    open: boolean;
    tab: Project2570TabId;
  }>({ open: false, tab: 'schedule' });
  const [certificatePrefill, setCertificatePrefill] = useState<{
    track: CertificateTrackId;
    studentName?: string;
    awardTitle?: string;
    projectTitle?: string;
  } | null>(null);
  const [showcaseDraft, setShowcaseDraft] = useState<LabShowcaseDraft | null>(null);
  const [editingShowcaseProject, setEditingShowcaseProject] = useState<ShowcaseProject | null>(null);
  const deletedShowcaseIdsRef = useRef<Set<string>>(new Set());
  const pendingPublishShowcaseIdsRef = useRef<Set<string>>(new Set());
  const [examBattleHub, setExamBattleHub] = useState<{
    open: boolean;
    section: 'practice' | 'battle';
  }>({ open: false, section: 'practice' });
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [selectedProjectForReview, setSelectedProjectForReview] = useState<ShowcaseProject | null>(null);
  const [pythonHandoff, setPythonHandoff] = useState<{
    code: string;
    title: string;
    key: number;
  } | null>(null);
  const [viewRoleMode, setViewRoleMode] = useState<'student' | 'teacher'>(() => {
    try {
      const saved = localStorage.getItem('coderkids_view_role_mode');
      if (saved === 'teacher' || saved === 'student') return saved;
    } catch {}
    return 'student';
  });
  const [classroomPolicy, setClassroomPolicy] = useState<ClassroomPolicyConfig>(() =>
    loadClassroomPolicy()
  );

  // Member Login Gate State ("สมาชิกลงชื่อเข้าใช้งาน ก่อนเข้าบทเรียน")
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    // ตรวจสอบความถูกต้อง หากเคยจำลองเป็นโปรไฟล์ระบบเดิม ให้เคลียร์เพื่อความปลอดภัย
    const savedProf = localStorage.getItem('coderkids_profile');
    if (savedProf) {
      try {
        const p = JSON.parse(savedProf);
        if (isLegacyMockProfile(p)) {
          localStorage.removeItem('coderkids_profile');
          localStorage.removeItem('coderkids_is_logged_in');
          return false;
        }
      } catch {
        return false;
      }
    }
    const saved = localStorage.getItem('coderkids_is_logged_in');
    return saved === 'true';
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingDestinationModule, setPendingDestinationModule] = useState<string | null>(null);

  const claimedActivitiesRef = useRef<string[]>(claimedActivities);
  const pointsRef = useRef<number>(points);

  useEffect(() => {
    claimedActivitiesRef.current = claimedActivities;
    localStorage.setItem('coderkids_claimed_activities', JSON.stringify(claimedActivities));
  }, [claimedActivities]);

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  // Anti-Cheat Rate Limiting, Rolling Burst & Daily XP Cap Trackers
  const lastActionTimestampsRef = useRef<Map<string, number>>(new Map());
  const recentAwardTimestampsRef = useRef<number[]>([]);
  const dailyEarnedRef = useRef(loadDailyEarnedTracker());

  // Today's Learning Goal State (เป้าหมายการเรียนรู้วันนี้ ที่ตั้งจาก DailyJournal)
  const [todayGoal, setTodayGoal] = useState<TodayLearningGoal | null>(() => {
    const saved = localStorage.getItem('coderkids_today_goal');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.goal) return parsed;
      } catch (e) {
        console.error('Error loading today goal:', e);
      }
    }
    return INITIAL_TODAY_GOAL;
  });

  useEffect(() => {
    if (todayGoal) {
      localStorage.setItem('coderkids_today_goal', JSON.stringify(todayGoal));
    } else {
      localStorage.removeItem('coderkids_today_goal');
    }
  }, [todayGoal]);

  // Theme & Day/Night Cycle State (สลับธีมอัตโนมัติตามเวลาจริง + โหมดสว่าง/มืดคงที่ พร้อมเอฟเฟกต์เปลี่ยนผ่าน)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const savedMode = localStorage.getItem('coderkids_theme_mode');
    if (savedMode === 'auto' || savedMode === 'light' || savedMode === 'dark') {
      return savedMode;
    }
    return 'auto';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedMode = localStorage.getItem('coderkids_theme_mode');
    if (savedMode === 'light' || savedMode === 'dark') return savedMode;
    if (savedMode === 'auto' || !savedMode) {
      return getTargetThemeFromTime();
    }
    const saved = localStorage.getItem('coderkids_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return getTargetThemeFromTime();
  });

  const [transitionEvent, setTransitionEvent] = useState<TransitionPayload | null>(null);

  const triggerThemeTransition = (targetTheme: 'light' | 'dark', reason: 'auto' | 'manual' = 'manual') => {
    setTransitionEvent({
      toTheme: targetTheme,
      reason,
      timestamp: Date.now(),
    });
    setTheme(targetTheme);
  };

  useEffect(() => {
    localStorage.setItem('coderkids_theme_mode', themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('coderkids_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [theme]);

  // ตรวจสอบเวลาจริงทุก 30 วินาที เมื่ออยู่ในโหมดสลับอัตโนมัติ (Day/Night Cycle Auto)
  useEffect(() => {
    if (themeMode !== 'auto') return;

    const syncThemeWithClock = () => {
      const target = getTargetThemeFromTime(new Date());
      setTheme((prev) => {
        if (prev !== target) {
          setTransitionEvent({
            toTheme: target,
            reason: 'auto',
            timestamp: Date.now(),
          });
          return target;
        }
        return prev;
      });
    };

    syncThemeWithClock();
    const interval = setInterval(syncThemeWithClock, 30000);
    return () => clearInterval(interval);
  }, [themeMode]);

  const handleToggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setThemeMode(nextTheme);
    triggerThemeTransition(nextTheme, 'manual');
    soundEffects.play('click');
  };

  const handleSelectThemeMode = (mode: ThemeMode) => {
    setThemeMode(mode);
    soundEffects.play('click');
    const target = mode === 'auto' ? getTargetThemeFromTime() : mode;
    if (target !== theme) {
      triggerThemeTransition(target, mode === 'auto' ? 'auto' : 'manual');
    }
  };

  const handlePreviewTransition = () => {
    soundEffects.play('click');
    const oppositeTheme: 'light' | 'dark' = theme === 'light' ? 'dark' : 'light';
    triggerThemeTransition(oppositeTheme, 'manual');
    if (themeMode === 'auto') {
      setTimeout(() => {
        const realTarget = getTargetThemeFromTime();
        if (realTarget !== oppositeTheme) {
          triggerThemeTransition(realTarget, 'auto');
        }
      }, 2200);
    } else {
      setThemeMode(oppositeTheme);
    }
  };

  // App Color Tone (ฟีเจอร์เปลี่ยนโทนสีของแอป: indigo, emerald, purple, amber, rose, teal)
  const [colorTone, setColorTone] = useState<ColorTone>(() => {
    const saved = localStorage.getItem('coderkids_color_tone') as ColorTone | null;
    if (saved && ['indigo', 'emerald', 'purple', 'amber', 'rose', 'teal'].includes(saved)) {
      return saved;
    }
    return 'indigo';
  });

  useEffect(() => {
    localStorage.setItem('coderkids_color_tone', colorTone);
    document.documentElement.setAttribute('data-color-tone', colorTone);
  }, [colorTone]);

  const handleSetColorTone = (newTone: ColorTone) => {
    setColorTone(newTone);
    soundEffects.play('click');
  };

  // Classroom Projector Mode (โหมดฉายจอห้องเรียนโปรเจกเตอร์: ขยายขนาดตัวอักษรและคอนทราสต์)
  const [isProjectorMode, setIsProjectorMode] = useState<boolean>(() => {
    return localStorage.getItem('coderkids_projector_mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('coderkids_projector_mode', String(isProjectorMode));
    document.documentElement.setAttribute('data-projector', isProjectorMode ? 'true' : 'false');
  }, [isProjectorMode]);

  // Google Sheets Live Sync State & Indicator
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('coderkids_last_sync_time') || 'เมื่อสักครู่';
  });

  // Global Quick Search Shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Google Sheets Universal Manual Sync Trigger
  const handleTriggerSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    soundEffects.play('tick');
    try {
      const syncModuleProgress = !isTeacherModeActive ? effectiveModuleProgress : moduleProgress;
      const activeCompletedModulesCount = [
        syncModuleProgress.safety,
        syncModuleProgress.thinking,
        syncModuleProgress.codingLab,
        syncModuleProgress.showcase,
      ].filter(Boolean).length;
      const enrichedActiveProfile: UserProfile = {
        ...profile,
        points,
        completedModulesCount: activeCompletedModulesCount,
      };
      const profilesToSync = [
        enrichedActiveProfile,
        ...profiles.filter((p) => p.id !== profile.id),
      ];
      const res = await syncAllToGoogleSheet(TARGET_SPREADSHEET_ID, profilesToSync);
      if (res.directSheetWrite) {
        const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
        setLastSyncTime(timeStr);
        localStorage.setItem('coderkids_last_sync_time', timeStr);
        soundEffects.play('victory');
        fireConfetti('fireworks');
        setCelebrationEvent({
          id: `sync_success_${Date.now()}`,
          type: 'custom',
          title: '📊 ซิงก์ข้อมูลลง Google Sheets จริงเรียบร้อย!',
          subtitle: res.message || `บันทึกนักเรียน ${res.studentsCount} คน และประวัติการเรียนรู้ ${res.logsCount} รายการลง Google Sheet สำเร็จ`,
          pointsAwarded: 5,
          badgeEmoji: '☁️',
        });
      } else {
        setCelebrationEvent({
          id: `sync_warning_${Date.now()}`,
          type: 'custom',
          title: '⚠️ ยังไม่ได้บันทึกลง Google Sheet',
          subtitle: res.message || 'กรุณาอนุญาตสิทธิ์ Google Sheets และตรวจสอบว่าบัญชีมีสิทธิ์แก้ไข (Editor) ในไฟล์ Google Sheet',
          pointsAwarded: 0,
          badgeEmoji: '⚠️',
        });
      }
    } catch (err: any) {
      console.warn('Google Sheets sync warning:', err);
      setCelebrationEvent({
        id: `sync_error_${Date.now()}`,
        type: 'custom',
        title: '⚠️ ซิงก์ข้อมูลลง Google Sheet ไม่สำเร็จ',
        subtitle: err?.message || 'กรุณาตรวจสอบการลงชื่อเข้าใช้ Google และสิทธิ์แก้ไข (Editor) ของไฟล์ชีตแล้วลองใหม่',
        pointsAwarded: 0,
        badgeEmoji: '⚠️',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Celebration event state for ConfettiCelebration component
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEvent | null>(null);

  const handleTriggerManualCelebration = () => {
    fireConfetti('fireworks');
    setCelebrationEvent({
      id: `celebrate_manual_${Date.now()}`,
      type: 'custom',
      title: '🌟 เก่งมาก! กำลังใจในการเรียนรู้วิทยาการคำนวณ',
      subtitle: 'คุณกำลังก้าวหน้าอย่างยอดเยี่ยมบนเส้นทางการเรียนรู้ ร่วมสะสมแต้มและฝึกทักษะให้ครบทุกโมดูลนะ!',
      pointsAwarded: 10,
      badgeEmoji: '✨',
      nextStepTitle: 'ไปที่แผนที่การเดินทาง (Learning Map) 🗺️',
      nextStepModule: 'learningMap',
    });
  };

  const handleAwardBattlePoints = (params: {
    mode: LiveBattleMode;
    amount: number;
    reason: string;
    roomCode?: string;
    uniqueKey?: string;
  }): boolean => {
    const res = awardLiveBattlePoints(params);
    setBattlePointsState(res.state);
    if (res.awarded) {
      soundEffects.play('badge');
    }
    return res.awarded;
  };

  const handleTriggerBattleCelebration = (
    _type: 'badge' | 'module_completed' | 'points_milestone' | 'quiz_perfect',
    title: string,
    desc: string,
    icon: string
  ) => {
    fireConfetti('fireworks');
    setCelebrationEvent({
      id: `celebrate_battle_${Date.now()}`,
      type: 'custom',
      title,
      subtitle: desc,
      badgeEmoji: icon || '🏆',
    });
  };

  // จัดการเป้าหมายการเรียนรู้วันนี้ พร้อมระบบ Anti-Cheat (รับแต้มเป้าหมายรายวันได้สูงสุดวันละ 1 ครั้ง)
  const handleToggleTodayGoal = () => {
    if (!todayGoal) return;
    const newCompleted = !todayGoal.completed;
    const nowTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const todayKey = getThailandDateKey();
    const legacyGoalKey = `daily_goal_${todayKey}`;
    const mergedClaimed = mergeClaimedActivitiesFromStorage(claimedActivitiesRef.current);
    const isAlreadyClaimed = Boolean(
      todayGoal.pointsClaimed ||
        mergedClaimed.includes(legacyGoalKey) ||
        hasClaimedDailyActivity(mergedClaimed, 'daily_goal', todayKey)
    );

    const updated: TodayLearningGoal = {
      ...todayGoal,
      completed: newCompleted,
      completedAt: newCompleted ? nowTime : undefined,
      pointsClaimed: isAlreadyClaimed || newCompleted,
    };
    setTodayGoal(updated);

    if (newCompleted) {
      if (!isAlreadyClaimed) {
        addPoints(
          20,
          `ทำเป้าหมายการเรียนรู้วันนี้สำเร็จ: "${todayGoal.goal.substring(0, 35)}..."`,
          'classroom',
          { dailyActivityId: 'daily_goal' }
        );
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
      } else {
        soundEffects.play('click');
      }
    }
  };

  const handleSetTodayGoal = (
    goalText: string,
    category: 'coding' | 'hardware' | 'thinking' | 'safety' | 'reflection' = 'coding'
  ) => {
    const now = new Date();
    const newGoal: TodayLearningGoal = {
      id: `goal_${Date.now()}`,
      goal: goalText.trim(),
      completed: false,
      pointsClaimed: false,
      category,
      createdAt: now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      date: now.toISOString().split('T')[0],
    };
    setTodayGoal(newGoal);
  };

  useEffect(() => {
    localStorage.setItem('coderkids_is_logged_in', isLoggedIn.toString());
  }, [isLoggedIn]);

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem('coderkids_profiles', JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    localStorage.setItem('coderkids_profile', JSON.stringify(profile));
  }, [profile]);

  // Profile Management Handlers (เพิ่ม, แก้ไข, ลบ, สลับ)
  // ใช้เฉพาะอีเมลที่ผ่านการยืนยันตัวตนจาก Firebase Auth จริงเท่านั้น (ห้ามเชื่อค่าจาก localStorage หรือ contactEmail)
  const getCurrentVerifiedEmail = () =>
    auth.currentUser?.emailVerified && auth.currentUser?.email
      ? auth.currentUser.email.trim().toLowerCase()
      : firebaseUserEmail;

  const handleUpdateProfile = (updated: UserProfile) => {
    // กฎความปลอดภัย: สมาชิกไม่สามารถแก้ไขข้อมูลสมาชิกคนอื่นได้ (ต้องยืนยันตัวตนผ่าน Google OAuth และมีอีเมลในแท็บ Teachers เท่านั้น)
    const isTeacher = checkIsTeacherAdmin(getCurrentVerifiedEmail(), teachersList).isAdmin;
    if (!isTeacher && updated.id !== profile.id && updated.studentId !== profile.studentId) {
      setCelebrationEvent({
        id: `perm_denied_${Date.now()}`,
        type: 'custom',
        title: '🔒 ปฏิเสธการดำเนินการ',
        subtitle: 'สมาชิกไม่สามารถแก้ไขข้อมูลของสมาชิกคนอื่นได้ (สิทธิ์เฉพาะครู/แอดมินที่ยืนยันตัวตนผ่าน Google)',
        badgeEmoji: '🔒',
      });
      return;
    }

    // If a teacher/admin updates a different student's record, update it in profiles without kicking the teacher out of Admin mode
    const isEditingOtherStudentAsAdmin =
      isTeacher && profile.role === 'admin' && updated.id !== profile.id && updated.role === 'student';
    if (!isEditingOtherStudentAsAdmin) {
      setProfile(updated);
    }
    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (exists) {
        return prev.map((p) => (p.id === updated.id ? updated : p));
      }
      return [...prev, updated];
    });
  };

  const handleAddProfile = (newProfile: UserProfile, makeActive: boolean = true) => {
    // กฎความปลอดภัย: สมาชิกไม่สามารถเพิ่มข้อมูลสมาชิกคนอื่นในระบบได้
    const isTeacher = checkIsTeacherAdmin(getCurrentVerifiedEmail(), teachersList).isAdmin;
    if (!isTeacher) {
      setCelebrationEvent({
        id: `perm_denied_${Date.now()}`,
        type: 'custom',
        title: '🔒 ปฏิเสธการดำเนินการ',
        subtitle: 'สมาชิกไม่สามารถเพิ่มข้อมูลผู้เรียนคนอื่นในระบบได้ (สิทธิ์เฉพาะครู/แอดมินที่ยืนยันตัวตนผ่าน Google)',
        badgeEmoji: '🔒',
      });
      return;
    }
    setProfiles((prev) => [newProfile, ...prev]);
    if (makeActive) {
      setProfile(newProfile);
    }
  };

  const handleDeleteProfile = (profileId: string) => {
    // กฎความปลอดภัย: สมาชิกไม่สามารถลบข้อมูลสมาชิกคนอื่นได้
    const isTeacher = checkIsTeacherAdmin(getCurrentVerifiedEmail(), teachersList).isAdmin;
    if (!isTeacher) {
      setCelebrationEvent({
        id: `perm_denied_${Date.now()}`,
        type: 'custom',
        title: '🔒 ปฏิเสธการดำเนินการ',
        subtitle: 'สมาชิกไม่สามารถลบข้อมูลสมาชิกคนอื่นได้ (สิทธิ์เฉพาะครู/แอดมิน)',
        badgeEmoji: '🔒',
      });
      return;
    }
    setProfiles((prev) => {
      if (prev.length <= 1) return prev;
      const remaining = prev.filter((p) => p.id !== profileId);
      if (profile.id === profileId && remaining.length > 0) {
        setProfile(remaining[0]);
      }
      return remaining;
    });
  };

  const handleSelectProfile = (profileId: string) => {
    const found = profiles.find((p) => p.id === profileId);
    if (found) {
      setProfile(found);
    }
  };

  const guardClassroomAccess = (areaOrLabKey: string, kind: 'area' | 'lab' = 'area'): boolean => {
    if (isTeacherModeActive) return true;
    const locked =
      kind === 'area'
        ? isAreaLockedForLearner(classroomPolicy, areaOrLabKey, false)
        : !isLabVisibleForLearner(classroomPolicy, areaOrLabKey, false);
    if (!locked) return true;
    soundEffects.play('error');
    const areaTitle = kind === 'area' ? getAreaLabelThai(areaOrLabKey) : 'ห้องแล็บเสริมนี้';
    setCelebrationEvent({
      id: `policy_lock_${areaOrLabKey}_${Date.now()}`,
      type: 'custom',
      title: '🔒 ครูล็อกไว้ชั่วคราวสำหรับคาบนี้',
      subtitle: `${areaTitle} ถูกปิดกั้นชั่วคราวตามจังหวะการสอนของคุณครู — กลับมาเรียนภารกิจที่เปิดอยู่ก่อนนะ!`,
      badgeEmoji: '🔒',
    });
    return false;
  };

  // Lesson Access Gatekeeper ("สมาชิกลงชื่อเข้าใช้งาน ก่อนเข้าบทเรียน & จัดการโปรไฟล์")
  const handleNavigate = (moduleKey: string, subSection?: string) => {
    const protectedModules = ['safety', 'thinking', 'codingLab', 'showcase', 'classroom', 'profileManage', 'pdpaConsent'];
    if (!isLoggedIn && protectedModules.includes(moduleKey)) {
      setPendingDestinationModule(moduleKey);
      setIsLoginModalOpen(true);
      return;
    }
    // Check Teacher Pacing Locks & Hidden Labs (bypassed in Teacher Mode)
    const lockableAreas = ['safety', 'thinking', 'codingLab', 'showcase', 'examArena', 'fullMockOnet', 'onetBattle', 'classroomBattle', 'teamBattle'];
    if (lockableAreas.includes(moduleKey) && !guardClassroomAccess(moduleKey, 'area')) {
      return;
    }
    const labKeyMap: Record<string, string> = {
      juniorPlayground: 'juniorPlayground',
      codeTracer: 'codeTracer',
      codeTyper: 'codeTyper',
      pairArena: 'pairArena',
      bugHunter: 'bugHunter',
      mazeRunner: 'mazeRunner',
      binaryLab: 'binaryLab',
      microbitMusic: 'microbitMusic',
      luckyWheel: 'luckyWheel',
      heroCards: 'heroCards',
      kidsAIStudio: 'kidsAIStudio',
      kidsAILab: 'kidsAIStudio',
      aiPromptLab: 'kidsAIStudio',
      stemProjects: 'stemProjects',
      microbitDataLogger: 'microbitDataLogger',
      digitalLibrary: 'digitalLibrary',
      worksheets: 'unpluggedWorksheets',
      buddySystem: 'buddySystem',
      avatarShop: 'avatarShop',
    };
    if (labKeyMap[moduleKey] && !guardClassroomAccess(labKeyMap[moduleKey], 'lab')) {
      return;
    }
    if (moduleKey === 'certificate') {
      setIsCertificateModalOpen(true);
      return;
    }
    if (moduleKey === 'luckyWheel') {
      setIsLuckyWheelOpen(true);
      return;
    }
    if (moduleKey === 'mazeRunner') {
      setIsMazeRunnerOpen(true);
      return;
    }
    if (moduleKey === 'homeworkDropzone') {
      setIsHomeworkDropzoneOpen(true);
      return;
    }
    if (moduleKey === 'avatarShop') {
      setIsAvatarShopOpen(true);
      return;
    }
    if (moduleKey === 'teacherMastery') {
      setIsTeacherMasteryOpen(true);
      return;
    }
    if (moduleKey === 'classroomStats') {
      setIsClassroomStatsOpen(true);
      return;
    }
    if (moduleKey === 'rubricModal') {
      setIsRubricModalOpen(true);
      return;
    }
    if (moduleKey === 'smartExam') {
      setIsSmartExamOpen(true);
      return;
    }
    if (moduleKey === 'examArena') {
      if (isLoggedIn && profile?.name && profile.id !== 'guest_learner') {
        recordDigitalResourceAccess({
          resourceId: 'exam_arena',
          studentName: profile.name,
          gradeRoom: profile.grade,
          ownerId: auth.currentUser?.uid || profile.id,
        });
      }
      setIsExamArenaOpen(true);
      return;
    }
    if (moduleKey === 'worksheets') {
      if (isLoggedIn && profile?.name && profile.id !== 'guest_learner') {
        recordDigitalResourceAccess({
          resourceId: 'unplugged_worksheets',
          studentName: profile.name,
          gradeRoom: profile.grade,
          ownerId: auth.currentUser?.uid || profile.id,
        });
      }
      setIsUnpluggedWorksheetsOpen(true);
      return;
    }
    if (moduleKey === 'bugHunter') {
      setIsBugHunterOpen(true);
      return;
    }
    if (moduleKey === 'digitalPassport') {
      setIsDigitalPassportOpen(true);
      return;
    }
    if (moduleKey === 'codeTyper') {
      setIsCodeTyperOpen(true);
      return;
    }
    if (moduleKey === 'heroCards') {
      setIsHeroCardsOpen(true);
      return;
    }
    if (moduleKey === 'classroomBattle') {
      setIsClassroomBattleOpen(true);
      return;
    }
    if (moduleKey === 'onetBattle') {
      setIsOnetBattleOpen(true);
      return;
    }
    if (moduleKey === 'quickSearch') {
      setIsQuickSearchOpen(true);
      return;
    }
    if (moduleKey === 'liveQuizBattle') {
      setIsLiveQuizBattleOpen(true);
      return;
    }
    if (moduleKey === 'communityRemix') {
      setIsCommunityRemixOpen(true);
      return;
    }
    if (moduleKey === 'dailyChallenge') {
      setIsDailyChallengeOpen(true);
      return;
    }
    if (moduleKey === 'bebrasSimulator') {
      setIsBebrasSimulatorOpen(true);
      return;
    }
    if (moduleKey === 'socraticDebugger') {
      setIsSocraticDebuggerOpen(true);
      return;
    }
    if (moduleKey === 'reportCard') {
      setIsStudentReportCardOpen(true);
      return;
    }
    if (moduleKey === 'glossary') {
      setIsComputingGlossaryOpen(true);
      return;
    }
    if (moduleKey === 'safety' && subSection) {
      const allowed = findSubMissionMeta('safety', subSection, activeCurriculumGrade);
      setSafetySubTab((allowed?.subTab || getModuleSubMissionsForGrade('safety', activeCurriculumGrade)[0]?.subTab || 'pdpaLab') as any);
    }
    if (moduleKey === 'thinking' && subSection) {
      const allowed = findSubMissionMeta('thinking', subSection, activeCurriculumGrade);
      setThinkingSubTab((allowed?.subTab || getModuleSubMissionsForGrade('thinking', activeCurriculumGrade)[0]?.subTab || 'pillars') as any);
    }
    if (moduleKey === 'codingLab' && subSection) {
      const allowed = findSubMissionMeta('codingLab', subSection, activeCurriculumGrade);
      setCodingSubTab((allowed?.subTab || getModuleSubMissionsForGrade('codingLab', activeCurriculumGrade)[0]?.subTab || 'scratch') as any);
    }
    if (moduleKey === 'showcase' && subSection) {
      const allowed = findSubMissionMeta('showcase', subSection, activeCurriculumGrade);
      setShowcaseSubTab((allowed?.subTab || getModuleSubMissionsForGrade('showcase', activeCurriculumGrade)[0]?.subTab || 'gallery') as any);
    }
    if (moduleKey === 'digitalLibrary') {
      setDigitalLibraryInitialMode(subSection === '3d' ? '3d' : 'books');
    }
    setActiveTab(moduleKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // บันทึกสถิติ/ทะเบียนการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียนอัตโนมัติ (ผลผลิตข้อ 9 / ตัวชี้วัดที่ 4)
    if (isLoggedIn && profile && profile.id !== 'guest_learner') {
      const mappedResource = mapAppTabToDigitalResourceId(moduleKey, subSection);
      if (mappedResource) {
        recordDigitalResourceAccess({
          resourceId: mappedResource.resourceId,
          resourceTitle: mappedResource.resourceTitle,
          studentName: profile.name,
          gradeRoom: profile.grade,
          ownerId: auth.currentUser?.uid || profile.id,
        });
      }

      // บันทึกประวัติการเข้าเรียนรู้ลงในชีตแท็บ Logs อัตโนมัติ (เฉพาะเมื่อผู้ใช้ไม่ได้เลือก nosync)
      const syncPref = localStorage.getItem('coderkids_sync_to_sheets');
      if (syncPref !== 'nosync') {
        recordStudentLoginToGoogleSheet(
          TARGET_SPREADSHEET_ID,
          profile,
          auth.currentUser?.email || profile.contactEmail || '',
          `เข้าเรียนรู้โมดูล: ${moduleKey}${subSection ? ` (${subSection})` : ''}`,
          moduleKey
        ).catch(() => {});
      }
    }
  };

  const handleLoginSuccess = (selectedProfile: UserProfile, googleUser?: any) => {
    const googleDisplayName = (
      googleUser?.displayName ||
      googleUser?.providerData?.find?.((p: any) => p?.displayName)?.displayName ||
      localStorage.getItem('coderkids_google_profile_name') ||
      ''
    ).trim();

    const userEmail = (
      googleUser?.email ||
      googleUser?.providerData?.find?.((p: any) => p?.email)?.email ||
      selectedProfile.contactEmail ||
      ''
    ).trim().toLowerCase();

    const isVerifiedFirebaseLogin = Boolean(
      (googleUser?.emailVerified || auth.currentUser?.emailVerified) && userEmail
    );
    if (isVerifiedFirebaseLogin) {
      setFirebaseUserEmail(userEmail);
      const nextUid = googleUser?.uid || auth.currentUser?.uid || '';
      if (nextUid) setFirebaseUserUid(nextUid);
    }

    const resolvedName =
      googleDisplayName && (!selectedProfile.name || selectedProfile.name.startsWith('นักเรียน ('))
        ? googleDisplayName
        : selectedProfile.name;
    const finalProfile: UserProfile = {
      ...selectedProfile,
      name: resolvedName,
      nickname: sanitizeStudentNickname(resolvedName, selectedProfile.nickname),
      contactEmail: userEmail || selectedProfile.contactEmail,
    };

    setIsLoggedIn(true);
    try {
      localStorage.setItem('coderkids_is_logged_in', 'true');
      localStorage.setItem('coderkids_profile', JSON.stringify(finalProfile));
    } catch {}
    setProfile(finalProfile);
    setProfiles((prev) => {
      const filtered = prev.filter(
        (p) =>
          p.id !== finalProfile.id &&
          !(finalProfile.studentId && p.studentId === finalProfile.studentId) &&
          !(finalProfile.contactEmail && p.contactEmail?.toLowerCase() === finalProfile.contactEmail.toLowerCase())
      );
      return [finalProfile, ...filtered];
    });

    if (pendingDestinationModule) {
      setActiveTab(pendingDestinationModule);
      setPendingDestinationModule(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mysqlLocalSyncRef = useRef<MysqlLocalAutoSyncHandle | null>(null);

  const handleLogout = () => {
    if (mysqlLocalSyncRef.current) {
      void mysqlLocalSyncRef.current.flushNow({ keepalive: true });
      mysqlLocalSyncRef.current.stop();
      mysqlLocalSyncRef.current = null;
    }
    googleLogout().catch(() => {});
    hydratingUidRef.current = null;
    hydratedUidRef.current = null;
    initialCloudSyncedUidRef.current = null;
    setCloudHydratedUid(null);
    try {
      localStorage.removeItem('coderkids_cloud_owner_uid');
      localStorage.removeItem('coderkids_is_logged_in');
      localStorage.removeItem('coderkids_verified_google_email');
    } catch {}
    setFirebaseUserEmail('');
    setFirebaseUserUid('');
    setIsLoggedIn(false);
    setProfile(DEFAULT_PROFILES_LIST[0] || DEFAULT_PROFILE);
    setActiveTab('dashboard');
  };

  useEffect(() => {
    localStorage.setItem('coderkids_points', points.toString());
    persistPointsIntegrity(points, transactions.length, claimedActivities.length);
  }, [points, transactions.length, claimedActivities.length]);

  useEffect(() => {
    localStorage.setItem('coderkids_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('coderkids_progress', JSON.stringify(moduleProgress));
  }, [moduleProgress]);

  useEffect(() => {
    localStorage.setItem('coderkids_badges', JSON.stringify(badges));
  }, [badges]);

  useEffect(() => {
    localStorage.setItem('coderkids_projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem('coderkids_liked_projects', JSON.stringify(likedProjectIds));
  }, [likedProjectIds]);

  useEffect(() => {
    localStorage.setItem('coderkids_reviews', JSON.stringify(reviews));
  }, [reviews]);

  // Points and Ledger Management (พร้อมระบบ Anti-Cheat ป้องกันการกดแต้มซ้ำ / ฟาร์มแต้ม / แก้ค่าคะแนน)
  const addPoints = (
    amount: number,
    reason: string = 'ผ่านภารกิจการเรียนรู้',
    category: 'safety' | 'thinking' | 'coding' | 'showcase' | 'classroom' = 'classroom',
    options?: PointAwardOptions,
    completedModulesCountOverride?: number
  ): boolean => {
    const now = Date.now();
    const todayKey = getThailandDateKey();
    // Synchronously merge cross-tab daily tracker & claimedActivities from localStorage
    const storedDaily = loadDailyEarnedTracker(todayKey);
    if (dailyEarnedRef.current.dateKey !== todayKey) {
      dailyEarnedRef.current = storedDaily;
    } else {
      const mergedReasonCounts: Record<string, number> = { ...storedDaily.reasonCounts };
      for (const [k, v] of Object.entries(dailyEarnedRef.current.reasonCounts)) {
        mergedReasonCounts[k] = Math.max(mergedReasonCounts[k] || 0, v);
      }
      dailyEarnedRef.current = {
        dateKey: todayKey,
        totalEarned: Math.max(dailyEarnedRef.current.totalEarned, storedDaily.totalEarned),
        reasonCounts: mergedReasonCounts,
      };
    }

    const liveClaimed = mergeClaimedActivitiesFromStorage(claimedActivitiesRef.current);
    claimedActivitiesRef.current = liveClaimed;

    const isVerifiedTeacherSession = Boolean(isAdmin && viewRoleMode === 'teacher');
    const evaluation = evaluatePointAward({
      amount,
      reason,
      category,
      claimedActivities: liveClaimed,
      recentAwardTimestamps: recentAwardTimestampsRef.current,
      lastActionTimestamps: lastActionTimestampsRef.current,
      dailyTracker: dailyEarnedRef.current,
      options: {
        ...options,
        isTeacher: options?.isTeacher ?? isVerifiedTeacherSession,
      },
      nowMs: now,
    });

    const collectDoneKeysForActivity = (activityId: string | undefined, baseList: string[]): string[] => {
      if (!activityId) return baseList;
      const coreKeys: CoreModuleKey[] = ['safety', 'thinking', 'codingLab', 'showcase'];
      let updated = baseList;
      const subPartKey = makeSubPartDoneKey(activityId);
      if (subPartKey && !updated.includes(subPartKey)) {
        updated = [...updated, subPartKey];
      }
      for (const mk of coreKeys) {
        const match = findSubMissionByActivityId(mk, activityId);
        if (match && !updated.includes(match.doneKey) && hasCompletedSubMission(updated, match)) {
          updated = [...updated, match.doneKey];
        }
      }
      return updated !== baseList ? pruneExpiredDailyActivityKeys(updated) : baseList;
    };

    if (!evaluation.allowed) {
      if (
        options?.dailyActivityId &&
        (evaluation.reasonCode === 'daily_activity_claimed' ||
          evaluation.reasonCode === 'daily_reason_limit' ||
          evaluation.reasonCode === 'daily_xp_cap' ||
          evaluation.reasonCode === 'rate_limited' ||
          evaluation.reasonCode === 'burst_limit')
      ) {
        const withDone = collectDoneKeysForActivity(options.dailyActivityId, liveClaimed);
        if (withDone !== liveClaimed) {
          claimedActivitiesRef.current = withDone;
          persistClaimedActivitiesNow(withDone);
          setClaimedActivities(withDone);
        }
      }
      console.warn(`[Anti-Cheat] ${evaluation.reasonCode}: ${evaluation.message || reason}`);
      if (
        evaluation.reasonCode === 'daily_activity_claimed' ||
        evaluation.reasonCode === 'daily_reason_limit' ||
        evaluation.reasonCode === 'daily_xp_cap' ||
        evaluation.reasonCode === 'duplicate_unique_key' ||
        evaluation.reasonCode === 'rate_limited' ||
        evaluation.reasonCode === 'burst_limit'
      ) {
        showDailyRewardToast(
          'info',
          evaluation.reasonCode === 'daily_xp_cap'
            ? 'สะสมแต้มวันนี้ครบโควตาสูงสุดแล้ว'
            : evaluation.reasonCode === 'duplicate_unique_key'
            ? 'ได้รับแต้มภารกิจนี้แล้ว'
            : evaluation.reasonCode === 'rate_limited' || evaluation.reasonCode === 'burst_limit'
            ? 'กรุณารอสักครู่ก่อนทำกิจกรรมถัดไป'
            : 'ทำกิจกรรมซ้ำได้ไม่จำกัด · รับแต้มครบแล้ววันนี้',
          evaluation.message ||
            'กิจกรรมนี้สะสมแต้มประจำวันนี้ครบ 1 ครั้งแล้ว สามารถทำซ้ำเพื่อทบทวนได้เต็มที่ และกลับมาสะสมแต้มใหม่พรุ่งนี้นะ'
        );
      }
      return false;
    }

    const awardedAmount = evaluation.sanitizedAmount;
    const normalizedReason = normalizeReasonKey(category, reason);
    const reasonKey = evaluation.claimKey || normalizedReason;
    lastActionTimestampsRef.current.set(reasonKey, now);
    lastActionTimestampsRef.current.set(normalizedReason, now);
    recentAwardTimestampsRef.current = [
      ...recentAwardTimestampsRef.current.filter((ts) => now - ts < BURST_WINDOW_MS),
      now,
    ];
    if (evaluation.nextDailyTracker) {
      dailyEarnedRef.current = evaluation.nextDailyTracker;
      saveDailyEarnedTracker(evaluation.nextDailyTracker);
    }

    let nextClaimed =
      evaluation.claimKey && !liveClaimed.includes(evaluation.claimKey)
        ? pruneExpiredDailyActivityKeys([...liveClaimed, evaluation.claimKey])
        : liveClaimed;
    if (options?.dailyActivityId) {
      nextClaimed = collectDoneKeysForActivity(options.dailyActivityId, nextClaimed);
    }
    if (nextClaimed !== liveClaimed) {
      claimedActivitiesRef.current = nextClaimed;
      persistClaimedActivitiesNow(nextClaimed);
      setClaimedActivities(nextClaimed);
    }

    if (options?.dailyActivityId) {
      showDailyRewardToast(
        'success',
        `+${awardedAmount} แต้มสะสมประจำวัน!`,
        `${reason} · ทำซ้ำเพื่อทบทวนได้ตลอด และสะสมแต้มใหม่ได้อีกครั้งพรุ่งนี้`
      );
    }

    const prevPoints = pointsRef.current;
    const newTotal = prevPoints + awardedAmount;
    pointsRef.current = newTotal;
    setPoints(newTotal);
    soundEffects.playSuccess();

    const newTx: PointTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      description: reason,
      amount: awardedAmount,
      type: 'earn',
      timestamp: 'เมื่อสักครู่',
      category,
    };
    setTransactions((prev) => [newTx, ...prev]);

    // Check Century Club Badge
    if (newTotal >= 100) {
      setBadges((prev) =>
        prev.map((b) => (b.id === 'badge_score_100' ? { ...b, unlocked: true } : b))
      );
    }

    // Check points milestone celebration: 100, 200, 300, 500
    const milestones = [100, 200, 300, 500];
    const reached = milestones.find((m) => points < m && newTotal >= m);
    if (reached) {
      setTimeout(() => {
        setCelebrationEvent({
          id: `celebrate_milestone_${reached}_${Date.now()}`,
          type: 'milestone_points',
          title: `⚡ ยอดเยี่ยมมาก! สะสมแต้มทะลุ ${reached} แต้มแล้ว!`,
          subtitle: `คุณทำกิจกรรมและพัฒนาทักษะวิทยาการคำนวณอย่างต่อเนื่อง สะสมแต้มไปแลกของรางวัลและฉายาพิเศษได้เลย`,
          pointsAwarded: 0,
          totalPoints: newTotal,
          badgeEmoji: '🪙',
          nextStepTitle: 'เปิดศูนย์แลกแต้มรางวัล 🎁',
          nextStepModule: 'rewards',
        });
      }, 500);
    }

    // 3. Real-time Notification Broadcast & Automatic Google Sheets Sync
    if (awardedAmount > 0) {
      const completedCountNow =
        typeof completedModulesCountOverride === 'number'
          ? completedModulesCountOverride
          : Object.values(moduleProgress).filter(Boolean).length;
      const isModuleCompletionReason = reason.includes('สำเร็จการเรียนรู้โมดูล:');
      const eventPayload = {
        id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentId: profile.studentId || '10241',
        studentName: profile.name,
        grade: profile.grade || 'ป.4/1',
        school: profile.school || 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: profile.avatarEmoji || '🐱',
        eventType: isModuleCompletionReason ? 'module_complete' : 'mission_complete',
        title: isModuleCompletionReason ? `🎉 ${reason}` : `⚡ สำเร็จภารกิจ: ${reason}`,
        detail: `${profile.name} (${profile.grade || 'ป.4/1'}) ได้รับ +${awardedAmount} XP (สะสมรวม ${newTotal} XP • ผ่านแล้ว ${completedCountNow}/4 โมดูล)`,
        moduleOrCategory: category,
        pointsEarned: awardedAmount,
        totalPoints: newTotal,
        completedModulesText: `${completedCountNow}/4`,
        timestampThai: new Date().toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        timestampMs: Date.now(),
        read: false,
        source: 'live_event',
      };

      try {
        window.dispatchEvent(new CustomEvent('coderkids:student-achievement', { detail: eventPayload }));
      } catch {}

      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('coderkids_realtime_sync');
          bc.postMessage({ type: 'STUDENT_ACHIEVEMENT', payload: eventPayload });
          bc.close();
        }
      } catch {}

      // Background sync to Google Sheet (Logs & Students tabs) so Teacher's Dashboard sheet monitor detects it immediately
      if (localStorage.getItem('coderkids_sync_to_sheets') !== 'nosync' && !isModuleCompletionReason) {
        const activeEmail = auth.currentUser?.email || profile.contactEmail || '';
        recordStudentLoginToGoogleSheet(
          TARGET_SPREADSHEET_ID,
          profile,
          activeEmail,
          `สำเร็จภารกิจ: ${reason} (+${awardedAmount} XP)`,
          category
        ).catch(() => {});
        saveProfileToGoogleSheet(
          TARGET_SPREADSHEET_ID,
          profile,
          newTotal,
          completedCountNow,
          badges,
          activeEmail
        ).catch(() => {});
      }
    }

    return true;
  };

  const spendPoints = (amount: number, description: string, rewardId: string): boolean => {
    const check = validatePointSpend({
      currentPoints: pointsRef.current,
      amount,
      rewardId,
      unlockedRewardIds: profile.unlockedRewardIds || [],
    });
    if (!check.valid) {
      console.warn('[Anti-Cheat] ปฏิเสธการแลกแต้มที่ไม่ถูกต้อง:', { amount, rewardId });
      return false;
    }

    const sanitizedAmount = check.sanitizedAmount;
    const nextBalance = Math.max(0, pointsRef.current - sanitizedAmount);
    pointsRef.current = nextBalance;
    setPoints(nextBalance);
    const newTx: PointTransaction = {
      id: `tx_${Date.now()}`,
      description,
      amount: sanitizedAmount,
      type: 'spend',
      timestamp: 'เมื่อสักครู่',
      category: 'classroom',
    };
    setTransactions((prev) => [newTx, ...prev]);

    setProfile((prev) => ({
      ...prev,
      unlockedRewardIds: prev.unlockedRewardIds.includes(rewardId)
        ? prev.unlockedRewardIds
        : [...prev.unlockedRewardIds, rewardId],
    }));

    return true;
  };

  const markModuleComplete = (moduleKey: 'safety' | 'thinking' | 'codingLab' | 'showcase') => {
    const liveClaimed = claimedActivitiesRef.current;
    if (!isModuleCompletedForGrade(liveClaimed, moduleKey, activeCurriculumGrade)) {
      return;
    }

    const gradeSummaryNow = computeGradeCurriculumProgress(liveClaimed, activeCurriculumGrade);
    const isAlreadyDone = Boolean(moduleProgress[moduleKey]);
    const updated = { ...gradeSummaryNow.moduleProgressFlags, [moduleKey]: true };
    const allDone = Object.values(updated).every(Boolean);
    const newCompletedCount = Object.values(updated).filter(Boolean).length;

    setModuleProgress(updated);

    // Unlock badges based on module completion (kept pure outside state updater)
    const nextBadges = badges.map((b) => {
      if (moduleKey === 'safety' && b.id === 'badge_pdpa') return { ...b, unlocked: true };
      if (moduleKey === 'thinking' && b.id === 'badge_logic') return { ...b, unlocked: true };
      if (moduleKey === 'codingLab' && (b.id === 'badge_scratch_star' || b.id === 'badge_microbit_hacker')) return { ...b, unlocked: true };
      if (moduleKey === 'showcase' && (b.id === 'badge_peer_champion' || b.id === 'badge_reflector')) return { ...b, unlocked: true };
      if (allDone && b.id === 'badge_all_rounder') return { ...b, unlocked: true };
      return b;
    });
    setBadges(nextBadges);

    // Trigger ConfettiCelebration particle animation whenever student completes a module or milestone
    if (!isAlreadyDone) {
      const awarded = addPoints(
        50,
        `สำเร็จการเรียนรู้โมดูล: ${moduleKey}`,
        moduleKey === 'codingLab' ? 'coding' : moduleKey,
        { uniqueKey: `module_complete_${moduleKey}` },
        newCompletedCount
      );
      const updatedPointsTotal = awarded ? points + 50 : points;

      const moduleMeta: Record<string, { title: string; subtitle: string; emoji: string; next?: string; nextTitle?: string }> = {
        safety: {
          title: '🎉 ผ่านโมดูล 1: ความปลอดภัยดิจิทัล & PDPA สำเร็จ!',
          subtitle: 'ยอดเยี่ยมมาก! คุณได้เรียนรู้การคุ้มครองข้อมูลส่วนบุคคล รหัสผ่าน และมารยาทไซเบอร์ พร้อมรับเกราะคุ้มกันดิจิทัล',
          emoji: '🛡️',
          next: 'thinking',
          nextTitle: 'ลุยโมดูล 2: การคิดเชิงคำนวณและอัลกอริทึม 🚀',
        },
        thinking: {
          title: '🎉 ผ่านโมดูล 2: การคิดเชิงคำนวณและอัลกอริทึม สำเร็จ!',
          subtitle: 'เก่งมาก! คุณเข้าใจ 4 เสาหลักการคิดเชิงคำนวณ ผังงาน และตรรกะแบบวนซ้ำ พร้อมนำไปเขียนโปรแกรมจริง',
          emoji: '🧩',
          next: 'codingLab',
          nextTitle: 'ลุยโมดูล 3: ปฏิบัติการ Scratch & Micro:bit 🚀',
        },
        codingLab: {
          title: '🎉 ผ่านโมดูล 3: ปฏิบัติการ Scratch & Micro:bit สำเร็จ!',
          subtitle: 'สุดยอดผลงาน! คุณสร้างโค้ดดิ้งบล็อกและจำลองการทำงานของฮาร์ดแวร์ Micro:bit ได้อย่างสมบูรณ์แบบ',
          emoji: '💻',
          next: 'showcase',
          nextTitle: 'ลุยโมดูล 4: แสดงผลงานและสะท้อนคิด 🚀',
        },
        showcase: {
          title: '🎉 ผ่านโมดูล 4: แสดงผลงานและสะท้อนคิด สำเร็จ!',
          subtitle: 'ยินดีด้วย! คุณได้แบ่งปันผลงาน ให้ข้อคิดเห็น 2 Stars & A Wish และบันทึกการเรียนรู้อย่างสร้างสรรค์',
          emoji: '🏆',
          next: 'dashboard',
          nextTitle: 'ดูแผนที่ความสำเร็จและเกียรติบัตร 🎓',
        },
      };

      const meta = moduleMeta[moduleKey];

      if (allDone) {
        setCelebrationEvent({
          id: `celebrate_all_${Date.now()}`,
          type: 'certificate_unlocked',
          title: '🎓 ยินดีด้วยอย่างยิ่ง! ผ่านครบทั้ง 4 โมดูลแล้ว!',
          subtitle: 'คุณสำเร็จหลักสูตรวิทยาการคำนวณและเทคโนโลยีครบทุกด่าน พร้อมขอรับเกียรติบัตรรับรองมาตรฐาน สพฐ. & สสวท.',
          pointsAwarded: awarded ? 50 : 0,
          totalPoints: updatedPointsTotal,
          badgeEmoji: '👑',
          nextStepTitle: 'เปิดดูเกียรติบัตรอย่างเป็นทางการ 🎓',
          nextStepModule: 'certificate',
        });
      } else if (meta) {
        setCelebrationEvent({
          id: `celebrate_${moduleKey}_${Date.now()}`,
          type: 'module_complete',
          title: meta.title,
          subtitle: meta.subtitle,
          pointsAwarded: awarded ? 50 : 0,
          totalPoints: updatedPointsTotal,
          badgeEmoji: meta.emoji,
          nextStepTitle: meta.nextTitle,
          nextStepModule: meta.next,
        });
      }

      // Sync completed module status immediately to Google Sheet (Students & Logs tabs)
      if (localStorage.getItem('coderkids_sync_to_sheets') !== 'nosync') {
        const activeEmail = auth.currentUser?.email || profile.contactEmail || '';
        const moduleTitleLabel = meta ? meta.title.replace('🎉 ', '') : `ผ่านโมดูล ${moduleKey} สำเร็จ`;
        recordStudentLoginToGoogleSheet(
          TARGET_SPREADSHEET_ID,
          profile,
          activeEmail,
          `${moduleTitleLabel} (+50 XP | สะสม ${newCompletedCount}/4 โมดูล)`,
          moduleKey
        ).catch(() => {});
        saveProfileToGoogleSheet(
          TARGET_SPREADSHEET_ID,
          profile,
          updatedPointsTotal,
          newCompletedCount,
          nextBadges,
          activeEmail
        ).catch(() => {});
      }
    }
  };

  const handleLikeProject = (projId: string) => {
    if (likedProjectIds.includes(projId)) {
      setLikedProjectIds((prev) => prev.filter((id) => id !== projId));
      setProjects((prev) =>
        prev.map((p) => (p.id === projId ? { ...p, likes: Math.max(0, p.likes - 1) } : p))
      );
    } else {
      setLikedProjectIds((prev) => [...prev, projId]);
      setProjects((prev) =>
        prev.map((p) => (p.id === projId ? { ...p, likes: p.likes + 1 } : p))
      );
      const target = projects.find((p) => p.id === projId);
      if (target && !isBuiltInDemoShowcaseProject(target.id)) {
        incrementShowcaseProjectLikeInFirestore(target.cloudId || target.id).catch(() => {});
      }
      addPoints(5, 'กดถูกใจและให้กำลังใจผลงานเพื่อน', 'showcase', {
        dailyActivityId: 'mod4_showcase_like',
      });
    }
  };

  const handleOpenLabShowcase = (draft: LabShowcaseDraft) => {
    setEditingShowcaseProject(null);
    setShowcaseDraft(draft);
    setIsSubmitModalOpen(true);
  };

  const handleStartEditProject = (project: ShowcaseProject) => {
    setShowcaseDraft(null);
    setEditingShowcaseProject(project);
    setIsSubmitModalOpen(true);
  };

  const handleDeleteProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    deletedShowcaseIdsRef.current.add(projectId);
    pendingPublishShowcaseIdsRef.current.delete(projectId);
    if (target?.cloudId) {
      deletedShowcaseIdsRef.current.add(target.cloudId);
      pendingPublishShowcaseIdsRef.current.delete(target.cloudId);
    }
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setSelectedProjectForReview((prev) => (prev?.id === projectId ? null : prev));
    if (target && !isBuiltInDemoShowcaseProject(target.id)) {
      deleteShowcaseProjectInFirestore(target.cloudId || target.id).catch((err) => {
        console.warn('Firestore showcase delete skipped:', err);
      });
    }
    setCelebrationEvent({
      id: `proj_deleted_${Date.now()}`,
      type: 'custom',
      title: '🗑️ ลบผลงานออกจากคลังเรียบร้อยแล้ว',
      subtitle: target ? `ลบโครงงาน "${target.title}" ออกจากคลังแสดงผลงานแล้ว` : 'ลบโครงงานเรียบร้อยแล้ว',
      badgeEmoji: '🗑️',
    });
  };

  const handleGradeProjectRubric = (
    projectId: string,
    evaluation: NonNullable<ShowcaseProject['rubricEvaluation']>
  ) => {
    const target = projects.find((p) => p.id === projectId);
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, rubricEvaluation: evaluation } : p))
    );
    if (target && !isBuiltInDemoShowcaseProject(target.id)) {
      gradeShowcaseProjectRubricInFirestore(target.cloudId || target.id, evaluation).catch((err) => {
        console.warn('Firestore showcase rubric grading skipped:', err);
      });
    }
    setCelebrationEvent({
      id: `proj_rubric_${Date.now()}`,
      type: 'custom',
      title: `📋 บันทึกคะแนน Rubric ${evaluation.totalScore}/16 (${evaluation.levelLabel})`,
      subtitle: target
        ? `ประเมินผลงาน "${target.title}" ของ ${target.studentName} เรียบร้อยแล้ว`
        : 'บันทึกผลการประเมิน Rubric เรียบร้อยแล้ว',
      badgeEmoji: '🏅',
    });
  };

  const handleCompleteOnboarding = (result: OnboardingWizardResult) => {
    try {
      localStorage.setItem('coderkids_onboarding_done_v1', 'true');
      window.dispatchEvent(new CustomEvent('coderkids:classroom-assignments-updated'));
    } catch {}
    handleUpdateProfile({ ...profile, grade: result.grade });
    handleSetTodayGoal(result.goalText, result.goalCategory);
    addPoints(15, 'ตั้งค่าเส้นทางเรียนและเป้าหมายประจำวันสำเร็จ', 'thinking', {
      uniqueKey: 'onboarding_wizard_complete_v1',
    });
    setIsOnboardingOpen(false);
    if (result.targetModuleKey) {
      handleNavigate(result.targetModuleKey, result.targetSubSection);
    }
  };

  const handleAddProject = (
    submittedProject: ShowcaseProject,
    options?: { alsoSubmitToClassroom?: boolean }
  ) => {
    const activeUid =
      auth.currentUser?.emailVerified && auth.currentUser?.uid
        ? auth.currentUser.uid
        : firebaseUserUid || undefined;

    // Edit existing project mode
    if (editingShowcaseProject) {
      const updatedProject: ShowcaseProject = {
        ...editingShowcaseProject,
        ...submittedProject,
        id: editingShowcaseProject.id,
        ownerId: editingShowcaseProject.ownerId || activeUid,
        cloudId: editingShowcaseProject.cloudId || editingShowcaseProject.id,
      };
      setProjects((prev) =>
        prev.map((p) => (p.id === updatedProject.id ? updatedProject : p))
      );
      setEditingShowcaseProject(null);
      if (!isBuiltInDemoShowcaseProject(updatedProject.id)) {
        updateShowcaseProjectInFirestore(updatedProject.cloudId || updatedProject.id, {
          authorName: updatedProject.studentName,
          grade: updatedProject.grade,
          tool: updatedProject.tool,
          title: updatedProject.title,
          description: updatedProject.description,
          codeHighlights: updatedProject.codeHighlights,
          reflectionNote: updatedProject.reflectionNote,
          tags: updatedProject.tags,
          stage: updatedProject.stage,
          projectUrl: updatedProject.projectUrl || '',
        }).catch((err) => {
          console.warn('Firestore showcase update skipped:', err);
        });
      }
      setCelebrationEvent({
        id: `proj_updated_${Date.now()}`,
        type: 'custom',
        title: '✏️ บันทึกการแก้ไขผลงานเรียบร้อย!',
        subtitle: `อัปเดตโครงงาน "${updatedProject.title}" ในคลังผลงานให้คุณครูและเพื่อนเห็นแล้ว`,
        badgeEmoji: '✨',
      });
      return;
    }

    // Create new project mode
    const newProject: ShowcaseProject = {
      ...submittedProject,
      thumbnailUrl: resolveShowcaseThumbnail(submittedProject.thumbnailUrl, submittedProject.tool),
      ownerId: activeUid,
      cloudId: submittedProject.id,
    };
    pendingPublishShowcaseIdsRef.current.add(newProject.id);
    setProjects((prev) => [newProject, ...prev]);
    addPoints(30, `ส่งและนำเสนอโครงงาน: ${newProject.title}`, 'showcase', {
      dailyActivityId: 'mod4_showcase_submit',
    });
    markSubMissionDone('showcase', 'gallery');
    markModuleComplete('showcase');
    confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
    publishShowcaseProjectToFirestore({
      projectId: newProject.id,
      authorName: newProject.studentName || profile.name,
      authorAvatar: profile.avatarEmoji,
      grade: newProject.grade || profile.grade,
      category:
        newProject.tool === 'Python'
          ? 'Python'
          : newProject.tool === 'Micro:bit' || newProject.tool === 'IoT'
          ? 'Micro:bit'
          : 'Scratch',
      tool: newProject.tool,
      title: newProject.title,
      description: newProject.description,
      codeHighlights: newProject.codeHighlights,
      reflectionNote: newProject.reflectionNote,
      tags: newProject.tags,
      stage: newProject.stage,
      projectUrl: newProject.projectUrl,
    })
      .catch((err) => {
        console.warn('Firestore showcase sync skipped:', err);
      })
      .finally(() => {
        setTimeout(() => {
          pendingPublishShowcaseIdsRef.current.delete(newProject.id);
        }, 4000);
      });

    if (options?.alsoSubmitToClassroom) {
      const roomCode = normalizeVirtualRoomCode(profile.enrolledClassroomCode || 'COD-2026') || 'COD-2026';
      const submissionSummaryText = `ส่งผลงานจากห้องแล็บ: ${newProject.title} — ${newProject.description || 'ส่งโครงงานเข้าคลังผลงาน'}`;
      const submissionFileName =
        newProject.tool === 'Python'
          ? `${newProject.title.slice(0, 40)}.py`
          : newProject.tool === 'Micro:bit' || newProject.tool === 'IoT'
          ? `${newProject.title.slice(0, 40)}.hex`
          : `${newProject.title.slice(0, 40)}.sb3`;

      void (async () => {
        let localList: ClassroomAssignment[] = [];
        try {
          const raw = localStorage.getItem('coderkids_classroom_assignments');
          const parsed = raw ? JSON.parse(raw) : CLASSROOM_ASSIGNMENTS;
          localList = Array.isArray(parsed) ? parsed : CLASSROOM_ASSIGNMENTS;
        } catch {
          localList = CLASSROOM_ASSIGNMENTS;
        }

        let cloudList: ClassroomAssignment[] = [];
        try {
          cloudList = await listVirtualClassroomAssignmentsFromFirestore(roomCode);
        } catch {
          cloudList = [];
        }

        const candidatePool = cloudList.length > 0 ? cloudList : localList;
        const matched = pickMatchingClassroomAssignment(candidatePool, newProject.tool);
        const matchedAssignmentId = matched?.id ? String(matched.id) : 'hw_1';

        try {
          const updatedList = localList.map((a) =>
            a?.id === matchedAssignmentId
              ? {
                  ...a,
                  status: 'submitted' as const,
                  submissionDate: 'ส่งจากห้องแล็บเมื่อสักครู่',
                  submissionText: submissionSummaryText,
                  ...(newProject.projectUrl ? { submissionUrl: newProject.projectUrl } : {}),
                  submissionFileName,
                }
              : a
          );
          localStorage.setItem('coderkids_classroom_assignments', JSON.stringify(updatedList));
          window.dispatchEvent(new CustomEvent('coderkids:classroom-assignments-updated'));
        } catch {}

        try {
          await submitVirtualClassroomHomeworkInFirestore(roomCode, {
            assignmentId: matchedAssignmentId,
            studentName: newProject.studentName || profile.name,
            submissionText: submissionSummaryText,
            submissionUrl: newProject.projectUrl,
            submissionFileName,
          });
        } catch (err) {
          console.warn('Firestore classroom submission skipped:', err);
        }
      })();

      addPoints(15, `แนบส่งการบ้านห้องเรียน ${roomCode}: ${newProject.title}`, 'classroom', {
        dailyActivityId: 'classroom_hw_export',
      });
    }

    setCelebrationEvent({
      id: `proj_published_${Date.now()}`,
      type: 'custom',
      title: '🚀 ส่งผลงานเข้าคลังเรียบร้อยแล้ว!',
      subtitle: options?.alsoSubmitToClassroom
        ? `เผยแพร่ "${newProject.title}" สู่คลังผลงาน (โมดูล 4) และส่งเป็นการบ้านในห้องเรียน ${normalizeVirtualRoomCode(profile.enrolledClassroomCode || 'COD-2026') || 'COD-2026'} ให้คุณครูตรวจแล้ว`
        : `เผยแพร่ "${newProject.title}" สู่คลังผลงาน (โมดูล 4) และศูนย์โครงการ 2570 ให้คุณครูตรวจแล้ว`,
      pointsAwarded: options?.alsoSubmitToClassroom ? 45 : 30,
      badgeEmoji: '🏆',
    });
    setShowcaseDraft(null);
  };

  const handleUpdateProjectStage = (projectId: string, newStage: ProjectStage) => {
    const target = projects.find((p) => p.id === projectId);
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id === projectId) {
          const nextHistory = { ...(p.stageHistory || {}) };
          if (!nextHistory[newStage]) {
            nextHistory[newStage] = {
              date: 'วันนี้',
              note: `ก้าวสู่ระยะ ${newStage === 'idea' ? 'ไอเดีย (Idea)' : newStage === 'draft' ? 'ร่างแบบ (Draft)' : newStage === 'review' ? 'รีวิว (Review)' : 'สมบูรณ์ (Final)'} สำเร็จ!`,
              milestonesDone: ['บรรลุเป้าหมายการพัฒนาระยะนี้'],
            };
          }
          return {
            ...p,
            stage: newStage,
            stageHistory: nextHistory,
          };
        }
        return p;
      })
    );
    if (target && !isBuiltInDemoShowcaseProject(target.id)) {
      updateShowcaseProjectInFirestore(target.cloudId || target.id, { stage: newStage }).catch(() => {});
    }
    if (newStage === 'final') {
      addPoints(25, 'พัฒนาโครงงานจนถึงขั้นสมบูรณ์ (Final Stage) 🏆', 'showcase', {
        dailyActivityId: 'mod4_showcase_final',
      });
    }
  };

  const handleAddReview = (newReview: PeerReview) => {
    setReviews((prev) => [newReview, ...prev]);
    addPoints(15, 'ให้คำชม 2 Stars and a Wish แก่เพื่อน', 'showcase', {
      dailyActivityId: 'mod4_peer_review',
    });
    markSubMissionDone('showcase', 'reviews');
    markModuleComplete('showcase');
  };

  const handleSelectProjectForReview = (project: ShowcaseProject) => {
    setSelectedProjectForReview(project);
    setShowcaseSubTab('reviews');
    setActiveTab('showcase');
  };

  const handleSelectTitle = (title: string) => {
    setProfile((prev) => ({ ...prev, selectedTitle: title }));
  };

  // Teachers list loaded from Google Sheet Tab "Teachers"
  const [teachersList, setTeachersList] = useState<TeacherRecord[]>([]);
  const teachersListRef = useRef<TeacherRecord[]>([]);
  // เก็บเฉพาะอีเมลที่ผ่านการยืนยันตัวตน Firebase Auth จริง (ป้องกันปลอมสิทธิ์แอดมินผ่าน localStorage)
  const [firebaseUserEmail, setFirebaseUserEmail] = useState<string>(() => {
    return auth.currentUser?.emailVerified && auth.currentUser?.email
      ? auth.currentUser.email.trim().toLowerCase()
      : '';
  });
  const [firebaseUserUid, setFirebaseUserUid] = useState<string>(() => {
    return auth.currentUser?.emailVerified && auth.currentUser?.uid
      ? auth.currentUser.uid
      : '';
  });

  // Refresh teachers list from Google Sheet Tab "Teachers"
  const refreshTeachersList = async () => {
    try {
      const list = await fetchTeachersFromGoogleSheet(TARGET_SPREADSHEET_ID);
      teachersListRef.current = list;
      setTeachersList(list);
      return list;
    } catch (e) {
      console.warn('Could not load teachers from Google Sheet:', e);
      return [];
    }
  };

  useEffect(() => {
    // 0. ทดสอบการเชื่อมต่อ Firestore Server ตั้งแต่เปิดแอป
    testConnection().catch(() => {});

    // 1. ดึงข้อมูลสมาชิกอัตโนมัติทุกครั้งที่โหลดแอป จาก Google Sheet (แท็บ Students ID: 1tWcZ4OaGZKOcX1PEvVNadyf9mM_igaKcF3ZV_b3L7Ng)
    fetchStudentsFromGoogleSheet(TARGET_SPREADSHEET_ID)
      .then(({ students }) => {
        if (students && students.length > 0) {
          console.log(`[Google Sheets] ดึงข้อมูลสมาชิกอัตโนมัติเรียบร้อย: ${students.length} รายการ`);
          setProfiles((prev) => {
            const adminProfiles = prev.filter((p) => p.role === 'admin' || p.id.startsWith('admin_'));
            return [...adminProfiles, ...students];
          });

          // อัปเดตโปรไฟล์ปัจจุบันถ้าเป็นผู้เรียน
          setProfile((curr) => {
            if (curr.role !== 'admin') {
              const matched = students.find(
                (s) => s.studentId === curr.studentId || s.name === curr.name || s.id === curr.id
              );
              return matched || curr;
            }
            return curr;
          });
        }
      })
      .catch((err) => {
        console.warn('Auto-fetch students on load error:', err);
      });

    // 2. ดึงข้อมูลครูและตรวจสอบสิทธิ์แอดมินจากแท็บ Teachers (ใช้เฉพาะบัญชี Firebase Auth ที่ยืนยันอีเมลแล้วเท่านั้น)
    refreshTeachersList().then((list) => {
      const currentEmail =
        auth.currentUser?.emailVerified && auth.currentUser?.email
          ? auth.currentUser.email.trim().toLowerCase()
          : '';
      if (currentEmail) {
        const check = checkIsTeacherAdmin(currentEmail, list);
        if (check.isAdmin) {
          const googleName = (
            auth.currentUser?.displayName ||
            check.matchedTeacher?.name ||
            ''
          ).trim();
          const adminProf = getAdminProfileData(currentEmail, googleName || undefined);
          setProfile(adminProf);
          setProfiles((prev) => {
            const exists = prev.some((p) => p.id === adminProf.id);
            return exists ? prev : [adminProf, ...prev];
          });
        } else {
          setProfile((prev) => (prev.role === 'admin' ? { ...prev, role: 'student' } : prev));
        }
      } else {
        // หากยังไม่ได้ยืนยันตัวตนผ่าน Firebase Auth ห้ามค้างสถานะ admin จาก localStorage
        setProfile((prev) => (prev.role === 'admin' ? { ...prev, role: 'student' } : prev));
      }
    });

    // 3. ติดตามสถานะ Firebase Auth และอัปเดตชื่อโปรไฟล์จาก Google Account จริง
    const unsub = initAuth(
      (user) => {
        const userEmail = (
          user?.email ||
          user?.providerData?.find((p) => p?.email)?.email ||
          ''
        ).trim().toLowerCase();

        if (userEmail && user?.emailVerified) {
          setFirebaseUserEmail(userEmail);
          setFirebaseUserUid(user.uid || '');
          setIsLoggedIn(true);
          try {
            localStorage.setItem('coderkids_is_logged_in', 'true');
          } catch {}

          const googleName = (
            user.displayName ||
            user.providerData?.find((p) => p?.displayName)?.displayName ||
            localStorage.getItem('coderkids_google_profile_name') ||
            ''
          ).trim();
          const emailPrefix = userEmail.split('@')[0];

          const check = checkIsTeacherAdmin(userEmail, teachersListRef.current);
          const isVerifiedTeacherOrAdmin = isPhpBackendMode() ? isPhpTeacher() : check.isAdmin;
          if (isVerifiedTeacherOrAdmin) {
            // แสดงโปรไฟล์ของแอดมินพร้อมชื่อจริงจาก Google / PHP หรือแท็บ Teachers
            const adminProf = getAdminProfileData(
              userEmail,
              googleName || check.matchedTeacher?.name || undefined
            );
            setProfile(adminProf);
            setProfiles((prev) => {
              const exists = prev.some((p) => p.id === adminProf.id);
              return exists ? prev.map((p) => (p.id === adminProf.id ? adminProf : p)) : [adminProf, ...prev];
            });
          } else {
            setProfile((prev) => {
              const shouldReplaceName =
                Boolean(googleName) &&
                (!prev.name ||
                  prev.name.startsWith('นักเรียน (') ||
                  prev.name === emailPrefix ||
                  prev.id === 'prof_1' ||
                  prev.id === 'guest_learner');
              const updatedName = shouldReplaceName ? googleName : prev.name || emailPrefix;
              const updatedNickname = sanitizeStudentNickname(updatedName, prev.nickname);
              return {
                ...prev,
                id: prev.id === 'prof_1' || prev.id === 'guest_learner' ? `student_${emailPrefix}` : prev.id,
                studentId:
                  prev.id === 'prof_1' || prev.id === 'guest_learner'
                    ? emailPrefix
                    : prev.studentId || emailPrefix,
                name: updatedName,
                nickname: updatedNickname,
                contactEmail: userEmail,
                role: 'student',
              };
            });
          }
        }
      },
      () => {
        // When Auth has no signed-in user, strictly clear verified email so no localStorage spoofing works
        setFirebaseUserEmail('');
        setFirebaseUserUid('');
      }
    );
    return () => unsub();
  }, []);

  // คืนค่าบัญชีผู้ใช้ที่ยืนยันตัวตนแล้ว (รองรับทั้งโหมด Firebase และโหมด PHP + MySQL)
  const getActiveCloudUser = () => {
    if (isPhpBackendMode()) {
      const phpUser = getCurrentPhpUser();
      if (isPhpAuthenticated() && phpUser?.uid) {
        return {
          uid: phpUser.uid,
          email: phpUser.email,
          displayName: phpUser.displayName,
          emailVerified: true,
        };
      }
      return null;
    }
    return auth.currentUser?.emailVerified && auth.currentUser?.uid ? auth.currentUser : null;
  };

  // ผู้ใช้ต้องยืนยันตัวตนผ่านระบบ Firebase Auth (หรือเซสชัน PHP+MySQL) และมีสิทธิ์ครู/แอดมินเท่านั้น
  const activeCloudUser = getActiveCloudUser();
  const verifiedUserEmail =
    isLoggedIn && (activeCloudUser?.email || firebaseUserEmail)
      ? (activeCloudUser?.email || firebaseUserEmail).trim().toLowerCase()
      : '';
  const teacherCheck = checkIsTeacherAdmin(verifiedUserEmail, teachersList);
  const isTeacherAuthorized = Boolean(
    isLoggedIn && verifiedUserEmail && (isPhpBackendMode() ? isPhpTeacher() : teacherCheck.isAdmin)
  );
  const isAdmin = Boolean(isLoggedIn && isTeacherAuthorized && profile.role !== 'student');

  useEffect(() => {
    try {
      localStorage.setItem('coderkids_view_role_mode', viewRoleMode);
    } catch {}
  }, [viewRoleMode]);

  useEffect(() => {
    if (isTeacherAuthorized) {
      setViewRoleMode('teacher');
    } else {
      setViewRoleMode('student');
    }
  }, [isTeacherAuthorized]);

  const handleChangeViewRoleMode = (mode: 'student' | 'teacher') => {
    if (!isTeacherAuthorized) {
      setViewRoleMode('student');
      return;
    }
    setViewRoleMode(mode);
  };

  // ระบบล็อกหลักสูตรและคำนวณความก้าวหน้าสะสมตามระดับชั้น (ป.4 -> ป.5 -> ป.6)
  const lockedStudentGrade = normalizeCurriculumGrade(profile.grade, 'ป.4');
  const [teacherPreviewGrade, setTeacherPreviewGrade] = useState<CurriculumGradeLevel>('ป.6');
  const isTeacherModeActive = Boolean(isAdmin && viewRoleMode === 'teacher');
  const activeCurriculumGrade: CurriculumGradeLevel = isTeacherModeActive
    ? teacherPreviewGrade
    : lockedStudentGrade;

  const gradeCurriculumSummary = computeGradeCurriculumProgress(claimedActivities, activeCurriculumGrade);
  const effectiveModuleProgress = gradeCurriculumSummary.moduleProgressFlags;
  const completedCount = gradeCurriculumSummary.completedModulesCount;

  // ล็อก sub-tab ให้อยู่ภายในภารกิจที่ระดับชั้นปัจจุบันเข้าถึงได้เสมอ
  useEffect(() => {
    const allowedSafety = getModuleSubMissionsForGrade('safety', activeCurriculumGrade);
    if (allowedSafety.length > 0 && !allowedSafety.some((m) => m.subTab === safetySubTab)) {
      setSafetySubTab(allowedSafety[0].subTab as any);
    }
    const allowedThinking = getModuleSubMissionsForGrade('thinking', activeCurriculumGrade);
    if (allowedThinking.length > 0 && !allowedThinking.some((m) => m.subTab === thinkingSubTab)) {
      setThinkingSubTab(allowedThinking[0].subTab as any);
    }
    const allowedCoding = getModuleSubMissionsForGrade('codingLab', activeCurriculumGrade);
    if (allowedCoding.length > 0 && !allowedCoding.some((m) => m.subTab === codingSubTab)) {
      setCodingSubTab(allowedCoding[0].subTab as any);
    }
    const allowedShowcase = getModuleSubMissionsForGrade('showcase', activeCurriculumGrade);
    if (allowedShowcase.length > 0 && !allowedShowcase.some((m) => m.subTab === showcaseSubTab)) {
      setShowcaseSubTab(allowedShowcase[0].subTab as any);
    }
  }, [activeCurriculumGrade, safetySubTab, thinkingSubTab, codingSubTab, showcaseSubTab]);

  const hydratingUidRef = useRef<string | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const initialCloudSyncedUidRef = useRef<string | null>(null);
  const [cloudHydratedUid, setCloudHydratedUid] = useState<string | null>(null);
  const latestLocalStateRef = useRef({
    points,
    moduleProgress,
    claimedActivities,
    transactions,
    badges,
    todayGoal,
    profile,
  });
  latestLocalStateRef.current = {
    points,
    moduleProgress,
    claimedActivities,
    transactions,
    badges,
    todayGoal,
    profile,
  };

  // Live Cloud Showcase Projects Sync (Firebase Firestore or PHP + MySQL polling)
  useEffect(() => {
    const user = getActiveCloudUser();
    if (!isLoggedIn || !user || !user.emailVerified || !user.uid) return;

    const unsubscribe = subscribeShowcaseProjectsFromFirestore(
      (cloudProjects) => {
        setProjects((prev) =>
          mergeShowcaseProjectsWithCloud(prev, cloudProjects, deletedShowcaseIdsRef.current, {
            authoritativeCloud: true,
            pendingPublishIds: pendingPublishShowcaseIdsRef.current,
          })
        );
      },
      (err) => {
        console.warn('Cloud showcase live subscription skipped:', err);
      }
    );
    return () => {
      unsubscribe();
    };
  }, [isLoggedIn, firebaseUserUid]);

  const sameOwnerOnDeviceRef = useRef<boolean>(true);

  // Cloud Cross-Device State Hydration (Firebase Firestore or PHP + MySQL, with Shared-Device Isolation)
  useEffect(() => {
    const user = getActiveCloudUser();
    if (!isLoggedIn || !user || !user.emailVerified || !user.uid) return;
    if (hydratedUidRef.current === user.uid || hydratingUidRef.current === user.uid) return;

    let cancelled = false;
    hydratingUidRef.current = user.uid;

    loadUserStateFromFirestore()
      .then((cloudState) => {
        if (cancelled || getActiveCloudUser()?.uid !== user.uid) return;

        let previousOwnerUid = '';
        try {
          previousOwnerUid = localStorage.getItem('coderkids_cloud_owner_uid') || '';
        } catch {}
        const isSwitchingAccount = Boolean(previousOwnerUid && previousOwnerUid !== user.uid);
        sameOwnerOnDeviceRef.current = !isSwitchingAccount;
        const snap = latestLocalStateRef.current;
        const cloudProg = cloudState?.progress ?? null;
        const cloudPatch = cloudState?.profilePatch ?? {};

        const fallbackPoints =
          cloudProg?.points ??
          (typeof cloudPatch.points === 'number' ? cloudPatch.points : DEFAULT_STARTING_POINTS);

        const nextPoints = isSwitchingAccount
          ? Math.max(0, Math.round(fallbackPoints))
          : Math.max(snap.points, cloudProg?.points ?? 0, typeof cloudPatch.points === 'number' ? cloudPatch.points : 0);

        const nextModuleProgress = isSwitchingAccount
          ? cloudProg?.moduleProgress ?? { safety: false, thinking: false, codingLab: false, showcase: false }
          : {
              safety: Boolean(snap.moduleProgress.safety || cloudProg?.moduleProgress?.safety),
              thinking: Boolean(snap.moduleProgress.thinking || cloudProg?.moduleProgress?.thinking),
              codingLab: Boolean(snap.moduleProgress.codingLab || cloudProg?.moduleProgress?.codingLab),
              showcase: Boolean(snap.moduleProgress.showcase || cloudProg?.moduleProgress?.showcase),
            };

        const nextClaimed = isSwitchingAccount
          ? [...(cloudProg?.claimedActivities ?? [])]
          : Array.from(new Set([...snap.claimedActivities, ...(cloudProg?.claimedActivities ?? [])]));

        const cloudBadgeSet = new Set(cloudProg?.unlockedBadgeIds ?? []);
        const nextBadges = isSwitchingAccount
          ? ACHIEVEMENT_BADGES.map((b) => ({ ...b, unlocked: cloudBadgeSet.has(b.id) }))
          : snap.badges.map((b) => ({ ...b, unlocked: Boolean(b.unlocked || cloudBadgeSet.has(b.id)) }));

        const nextRewards = isSwitchingAccount
          ? [...(cloudProg?.unlockedRewardIds ?? [])]
          : Array.from(new Set([...(snap.profile.unlockedRewardIds || []), ...(cloudProg?.unlockedRewardIds ?? [])]));

        let nextGoal: TodayLearningGoal | null = isSwitchingAccount ? INITIAL_TODAY_GOAL : snap.todayGoal;
        if (cloudProg?.todayGoal) {
          if (
            isSwitchingAccount ||
            !snap.todayGoal ||
            snap.todayGoal.date !== cloudProg.todayGoal.date ||
            (cloudProg.todayGoal.completed && !snap.todayGoal.completed)
          ) {
            nextGoal = cloudProg.todayGoal;
          }
        }

        // Align local transaction ledger so loadVerifiedStoredPoints on future reloads accepts cloud points
        let nextTransactions: PointTransaction[] = isSwitchingAccount ? [] : [...snap.transactions];
        const currentLedgerNet =
          nextTransactions.length === 0 ? 0 : computeLedgerPointsTotal(nextTransactions);
        const maxAllowedWithoutTx =
          nextTransactions.length === 0 ? DEFAULT_STARTING_POINTS : currentLedgerNet + DEFAULT_STARTING_POINTS;

        if (nextPoints > maxAllowedWithoutTx) {
          let remaining = nextPoints - currentLedgerNet;
          let chunkIdx = 0;
          const nowStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
          while (remaining > 0 && chunkIdx < 200) {
            const amt = Math.min(MAX_SYSTEM_BATTLE_AWARD, remaining);
            nextTransactions.push({
              id: `tx_cloud_sync_${user.uid.slice(0, 6)}_${chunkIdx}_${Date.now()}`,
              type: 'earn',
              amount: amt,
              description: 'ซิงค์คะแนนสะสมจาก Cloud Firestore',
              timestamp: nowStr,
              category: 'classroom',
            });
            remaining -= amt;
            chunkIdx += 1;
          }
        }

        setTransactions(nextTransactions);
        claimedActivitiesRef.current = nextClaimed;
        persistClaimedActivitiesNow(nextClaimed);
        setClaimedActivities(nextClaimed);
        pointsRef.current = nextPoints;
        setPoints(nextPoints);
        persistPointsIntegrity(nextPoints, nextTransactions.length, nextClaimed.length);
        setModuleProgress(nextModuleProgress);
        setBadges(nextBadges);
        if (nextGoal) setTodayGoal(nextGoal);

        setProfile((curr) => {
          const isCurrAdmin = curr.role === 'admin' || curr.id.startsWith('admin_');
          if (isCurrAdmin) {
            return {
              ...curr,
              unlockedRewardIds: nextRewards,
            };
          }
          const nextName = cloudPatch.name || curr.name;
          return {
            ...curr,
            ...(cloudPatch.name ? { name: cloudPatch.name } : {}),
            ...(cloudPatch.nickname !== undefined
              ? { nickname: sanitizeStudentNickname(nextName, cloudPatch.nickname) }
              : {}),
            ...(cloudPatch.avatarEmoji ? { avatarEmoji: cloudPatch.avatarEmoji } : {}),
            ...(cloudPatch.avatarId ? { avatarId: cloudPatch.avatarId } : {}),
            ...(cloudPatch.themeColor ? { themeColor: cloudPatch.themeColor } : {}),
            ...(cloudPatch.grade ? { grade: cloudPatch.grade } : {}),
            ...(cloudPatch.school ? { school: cloudPatch.school } : {}),
            ...(cloudPatch.selectedTitle ? { selectedTitle: cloudPatch.selectedTitle } : {}),
            ...(typeof cloudPatch.streakDays === 'number'
              ? { streakDays: Math.max(curr.streakDays || 1, cloudPatch.streakDays) }
              : {}),
            ...(cloudProg?.enrolledClassroomCode || cloudPatch.enrolledClassroomCode
              ? {
                  enrolledClassroomCode:
                    cloudProg?.enrolledClassroomCode || cloudPatch.enrolledClassroomCode,
                }
              : {}),
            ...(cloudPatch.studentId ? { studentId: cloudPatch.studentId } : {}),
            ...(cloudPatch.contactEmail ? { contactEmail: cloudPatch.contactEmail } : {}),
            ...(cloudPatch.bio !== undefined ? { bio: cloudPatch.bio } : {}),
            ...(cloudPatch.motto !== undefined ? { motto: cloudPatch.motto } : {}),
            unlockedRewardIds: nextRewards,
            points: nextPoints,
            completedModulesCount: Object.values(nextModuleProgress).filter(Boolean).length,
          };
        });

        try {
          localStorage.setItem('coderkids_cloud_owner_uid', user.uid);
        } catch {}
        hydratedUidRef.current = user.uid;
        setCloudHydratedUid(user.uid);

        void hydrateBattlePointsFromCloud().then((mergedBattle) => {
          if (!cancelled) setBattlePointsState(mergedBattle);
        });
        void hydrateExamHistoryFromCloud();
      })
      .catch((err) => {
        console.warn('Cloud state hydration skipped:', err);
        if (getActiveCloudUser()?.uid === user.uid) {
          hydratedUidRef.current = user.uid;
          setCloudHydratedUid(user.uid);
        }
      })
      .finally(() => {
        if (hydratingUidRef.current === user.uid) {
          hydratingUidRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, firebaseUserEmail, firebaseUserUid]);

  // Automatic Browser/Device localStorage -> MySQL Sync (Both PHP + MySQL Mode & Express MySQL Bridge)
  useEffect(() => {
    const user = getActiveCloudUser();
    if (!isLoggedIn || !user?.uid || cloudHydratedUid !== user.uid) {
      if (mysqlLocalSyncRef.current) {
        mysqlLocalSyncRef.current.stop();
        mysqlLocalSyncRef.current = null;
      }
      return;
    }

    const handle = startMysqlLocalAutoSync({
      uid: user.uid,
      isTeacher: isPhpBackendMode() ? isPhpTeacher() : isTeacherAuthorized,
      isSameOwnerOnDevice: sameOwnerOnDeviceRef.current,
      debounceMs: 1200,
    });
    mysqlLocalSyncRef.current = handle;

    return () => {
      handle.stop();
      if (mysqlLocalSyncRef.current === handle) {
        mysqlLocalSyncRef.current = null;
      }
    };
  }, [isLoggedIn, cloudHydratedUid, firebaseUserUid, isTeacherAuthorized]);

  useEffect(() => {
    const user = getActiveCloudUser();
    if (!isLoggedIn || !user?.emailVerified || hydratedUidRef.current !== user.uid) return;
    const isInitialSyncForUser = initialCloudSyncedUidRef.current !== user.uid;
    const syncDelayMs = isInitialSyncForUser ? 150 : 900;
    const timer = window.setTimeout(() => {
      initialCloudSyncedUidRef.current = user.uid;
      const unlockedBadgeIds = badges.filter((b) => b.unlocked).map((b) => b.id);
      syncUserProfileToFirestore(profile, points, completedCount).catch((err) => {
        console.warn('Cloud profile sync skipped:', err);
      });
      const syncModuleProgress = !isTeacherModeActive ? effectiveModuleProgress : moduleProgress;
      const progressPayload = {
        points,
        moduleProgress: syncModuleProgress,
        unlockedRewardIds: profile.unlockedRewardIds || [],
        claimedActivities,
        unlockedBadgeIds,
        enrolledClassroomCode: profile.enrolledClassroomCode,
        todayGoal,
      };
      if (!isPhpBackendMode()) {
        void mirrorUserStateToExpressMysql(
          profile as unknown as Record<string, unknown>,
          progressPayload as unknown as Record<string, unknown>
        );
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        enqueueOfflineSyncItem({
          type: 'user_progress',
          dedupeKey: `progress_${user.uid}`,
          label: 'ความก้าวหน้าและแต้มสะสมผู้เรียน',
          payload: progressPayload as unknown as Record<string, unknown>,
        });
      } else {
        saveUserProgressToFirestore(progressPayload)
          .then((ok) => {
            if (!ok) {
              enqueueOfflineSyncItem({
                type: 'user_progress',
                dedupeKey: `progress_${user.uid}`,
                label: 'ความก้าวหน้าและแต้มสะสมผู้เรียน',
                payload: progressPayload as unknown as Record<string, unknown>,
              });
            }
          })
          .catch((err) => {
            console.warn('Firestore progress sync queued offline:', err);
            enqueueOfflineSyncItem({
              type: 'user_progress',
              dedupeKey: `progress_${user.uid}`,
              label: 'ความก้าวหน้าและแต้มสะสมผู้เรียน',
              payload: progressPayload as unknown as Record<string, unknown>,
            });
          });
      }
      if (!isAdmin && profile.role !== 'admin') {
        const liveSkills = computeAuthenticCompetenciesFromTelemetry({
          moduleProgress: syncModuleProgress,
          points,
          examHistory: loadExamHistory(),
          showcaseProjects: projects,
          studentName: profile.name,
        });
        upsertPublicLeaderboardInFirestore(profile, points, completedCount, {
          safety: liveSkills.safety,
          thinking: liveSkills.thinking,
          codingLab: liveSkills.codingLab,
          showcase: liveSkills.showcase,
        }).catch((err) => {
          console.warn('Firestore publicLeaderboard sync skipped:', err);
        });
      }
    }, syncDelayMs);
    return () => window.clearTimeout(timer);
  }, [
    isLoggedIn,
    isAdmin,
    firebaseUserEmail,
    cloudHydratedUid,
    profile.id,
    profile.role,
    profile.name,
    profile.nickname,
    profile.avatarEmoji,
    profile.avatarId,
    profile.themeColor,
    profile.grade,
    profile.school,
    profile.selectedTitle,
    profile.streakDays,
    profile.enrolledClassroomCode,
    profile.unlockedRewardIds,
    points,
    completedCount,
    moduleProgress,
    claimedActivities,
    badges,
    todayGoal,
    projects,
  ]);

  // Live Classroom Pacing Policy Sync (Firestore + Local Event)
  useEffect(() => {
    const onLocalPolicy = (ev: Event) => {
      const detail = (ev as CustomEvent<ClassroomPolicyConfig>).detail;
      if (detail) setClassroomPolicy(detail);
      else setClassroomPolicy(loadClassroomPolicy());
    };
    window.addEventListener(CLASSROOM_POLICY_EVENT, onLocalPolicy);

    let unsubCloud = () => {};
    if (isLoggedIn && getActiveCloudUser()?.emailVerified) {
      unsubCloud = subscribeClassroomPolicyFromFirestore((cloudPolicy) => {
        if (cloudPolicy) {
          const saved = saveClassroomPolicyLocal({
            academicYear: cloudPolicy.academicYear,
            guidedStudentModeDefault: cloudPolicy.guidedStudentModeDefault,
            lockedModules: cloudPolicy.lockedModules as ClassroomPolicyConfig['lockedModules'],
            hiddenLabs: cloudPolicy.hiddenLabs,
            teacherNotice: cloudPolicy.teacherNotice,
            pacingLabel: cloudPolicy.pacingLabel,
          });
          setClassroomPolicy(saved);
        }
      });
    }

    return () => {
      window.removeEventListener(CLASSROOM_POLICY_EVENT, onLocalPolicy);
      unsubCloud();
    };
  }, [isLoggedIn, firebaseUserEmail, firebaseUserUid]);

  // Register Persistent Offline Sync Queue Executors & Auto-Flush on Reconnect (Firebase & PHP+MySQL)
  useEffect(() => {
    const unsubs = [
      registerOfflineSyncExecutor('user_progress', async (item) => {
        if (!getActiveCloudUser()?.emailVerified) return false;
        return saveUserProgressToFirestore(item.payload as any);
      }),
      registerOfflineSyncExecutor('classroom_policy', async (item) => {
        if (!getActiveCloudUser()?.emailVerified) return false;
        return saveClassroomPolicyToFirestore(item.payload as any);
      }),
      registerOfflineSyncExecutor('poll_vote', async (item) => {
        if (!getActiveCloudUser()?.emailVerified) return false;
        return saveVirtualClassroomPollVoteToFirestore(item.payload as any);
      }),
      registerOfflineSyncExecutor('classroom_attendance', async (item) => {
        if (!getActiveCloudUser()?.emailVerified) return false;
        return Boolean(await recordClassroomAttendanceInFirestore(item.payload as any));
      }),
      registerOfflineSyncExecutor('porpor5_records', async (item) => {
        if (!getActiveCloudUser()?.emailVerified) return false;
        const records = Array.isArray((item.payload as any).records) ? (item.payload as any).records : [];
        if (records.length === 0) return true;
        const saved = await savePorPor5RecordsToFirestore(records);
        return saved > 0;
      }),
    ];

    const triggerFlush = () => {
      if (getActiveCloudUser()?.emailVerified && navigator.onLine) {
        void flushOfflineSyncQueue();
      }
    };

    window.addEventListener('online', triggerFlush);
    triggerFlush();

    return () => {
      window.removeEventListener('online', triggerFlush);
      unsubs.forEach((fn) => fn());
    };
  }, [isLoggedIn, firebaseUserEmail, firebaseUserUid]);

  const handleToggleAdmin = (newAdminState: boolean) => {
    const currentEmail = verifiedUserEmail;
    const check = checkIsTeacherAdmin(currentEmail, teachersList);

    // Enforcement: ต้องยืนยันตัวตนผ่านระบบ Google และมีอีเมลในแท็บ Teachers เท่านั้น
    if (newAdminState && (!currentEmail || !check.isAdmin)) {
      setCelebrationEvent({
        id: `perm_admin_${Date.now()}`,
        type: 'custom',
        title: '🔒 ปฏิเสธการเปลี่ยนสถานะ',
        subtitle: 'ต้องยืนยันตัวตนผ่านระบบของ Google และมีรายชื่ออีเมลในแท็บ Teachers บน Google Sheet เท่านั้น',
        badgeEmoji: '🔒',
      });
      return;
    }

    if (newAdminState) {
      // สลับสู่โหมดแอดมิน -> แสดงโปรไฟล์แอดมิน
      const adminProf = getAdminProfileData(currentEmail, check.matchedTeacher?.name);
      setProfile(adminProf);
      setProfiles((prev) => {
        const exists = prev.some((p) => p.id === adminProf.id);
        return exists ? prev : [adminProf, ...prev];
      });
    } else {
      // สลับสู่มุมมองผู้เรียน -> สลับไปที่โปรไฟล์ผู้เรียน
      const studentProf = profiles.find((p) => p.role !== 'admin' && !p.id.startsWith('admin_')) || profiles[0];
      if (studentProf) {
        setProfile({ ...studentProf, role: 'student' });
      } else {
        setProfile((prev) => ({ ...prev, role: 'student' }));
      }
    }
  };

  const handleSyncStudentsFromSheet = (sheetStudents: UserProfile[]) => {
    if (sheetStudents && sheetStudents.length > 0) {
      setProfiles((prev) => {
        const existingIds = new Set(sheetStudents.map((s) => s.studentId || s.id));
        const kept = prev.filter((p) => !existingIds.has(p.studentId || p.id));
        const merged = [...sheetStudents, ...kept];
        try {
          localStorage.setItem('coderkids_profiles', JSON.stringify(merged));
        } catch (e) {
          console.warn('Save profiles error:', e);
        }
        return merged;
      });
    }
  };

  const markSubMissionDone = (
    moduleKey: CoreModuleKey,
    subTab: string,
    options?: { markAllRequiredSubParts?: boolean }
  ) => {
    const meta = findSubMissionMeta(moduleKey, subTab);
    const doneKey = makeSubMissionDoneKey(moduleKey, subTab);
    const liveClaimed = mergeClaimedActivitiesFromStorage(claimedActivitiesRef.current);

    let additions: string[] = [];
    if (options?.markAllRequiredSubParts && meta?.requiredActivityIds?.length) {
      for (const reqId of meta.requiredActivityIds) {
        const subKey = makeSubPartDoneKey(reqId);
        if (!liveClaimed.includes(subKey)) {
          additions.push(subKey);
        }
      }
    } else if (meta?.requiredActivityIds?.length && !hasCompletedSubMission(liveClaimed, meta)) {
      return;
    }

    if (!liveClaimed.includes(doneKey)) {
      additions.push(doneKey);
    }
    if (additions.length === 0) return;

    const nextClaimed = pruneExpiredDailyActivityKeys([...liveClaimed, ...additions]);
    claimedActivitiesRef.current = nextClaimed;
    persistClaimedActivitiesNow(nextClaimed);
    setClaimedActivities(nextClaimed);
  };

  const selectCoreModuleSubTab = (moduleKey: CoreModuleKey, subTab: string) => {
    const allowedMeta = findSubMissionMeta(moduleKey, subTab, activeCurriculumGrade);
    const safeSubTab =
      allowedMeta?.subTab || getModuleSubMissionsForGrade(moduleKey, activeCurriculumGrade)[0]?.subTab || subTab;

    if (moduleKey === 'safety') setSafetySubTab(safeSubTab as any);
    else if (moduleKey === 'thinking') setThinkingSubTab(safeSubTab as any);
    else if (moduleKey === 'codingLab') setCodingSubTab(safeSubTab as any);
    else if (moduleKey === 'showcase') setShowcaseSubTab(safeSubTab as any);

    if (isLoggedIn && profile && profile.id !== 'guest_learner') {
      const mappedResource = mapAppTabToDigitalResourceId(moduleKey, safeSubTab);
      if (mappedResource) {
        recordDigitalResourceAccess({
          resourceId: mappedResource.resourceId,
          resourceTitle: mappedResource.resourceTitle,
          studentName: profile.name,
          gradeRoom: profile.grade,
          ownerId: auth.currentUser?.uid || profile.id,
        });
      }
    }
  };

  const goToNextMission = (
    moduleKey: CoreModuleKey,
    currentSubTab: string,
    options?: { markCurrentDone?: boolean }
  ) => {
    if (options?.markCurrentDone) {
      markSubMissionDone(moduleKey, currentSubTab);
      markModuleComplete(moduleKey);
    }
    const nextStep = getNextMissionStep(moduleKey, currentSubTab, activeCurriculumGrade);
    soundEffects.play('click');
    if (nextStep.type === 'subTab' && nextStep.subTab) {
      selectCoreModuleSubTab(moduleKey, nextStep.subTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      handleNavigate(nextStep.moduleKey, nextStep.subTab);
    }
  };

  const renderModuleSubTabs = (
    moduleKey: CoreModuleKey,
    activeSubTab: string,
    onSelectSubTab: (subTab: string) => void
  ) => {
    const visibleSubMissions = getModuleSubMissionsForGrade(moduleKey, activeCurriculumGrade);
    const stats = getModuleMissionStats(claimedActivities, moduleKey, activeCurriculumGrade);
    const activeAccentByModule: Record<CoreModuleKey, string> = {
      safety: 'text-emerald-700 dark:text-emerald-400',
      thinking: 'text-sky-700 dark:text-sky-400',
      codingLab: 'text-indigo-700 dark:text-indigo-400',
      showcase: 'text-purple-700 dark:text-purple-400',
    };
    const totalAllMissionsInModule = MODULE_SUBMISSIONS[moduleKey].length;
    const lockedOutCount = Math.max(0, totalAllMissionsInModule - visibleSubMissions.length);

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-300">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>หลักสูตรชั้น {activeCurriculumGrade}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {getGradeRequirementLabel(activeCurriculumGrade)}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                สำเร็จแล้ว {stats.completedCount} / {stats.totalCount} ภารกิจ ({stats.percent}%)
              </span>
            </span>
            {lockedOutCount > 0 && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                · ซ่อนภารกิจระดับสูงกว่า ({lockedOutCount})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isTeacherModeActive && (
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1.5">
                  มุมมองครู:
                </span>
                {ALL_CURRICULUM_GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      setTeacherPreviewGrade(g);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      activeCurriculumGrade === g
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
            <div className="w-28 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${stats.percent}%` }}
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              />
            </div>
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
              ✓ สีเขียว = ทำสำเร็จแล้ว
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 dark:bg-slate-800 rounded-2xl">
          {visibleSubMissions.map((item) => {
            const isActive = activeSubTab === item.subTab;
            const isDone = Boolean(stats.completedMap[item.subTab]);
            const displayLabel =
              moduleKey === 'showcase' && item.subTab === 'gallery'
                ? `🎨 คลังแสดงผลงาน (${projects.length})`
                : moduleKey === 'showcase' && item.subTab === 'dailyJournal'
                ? `🔥 บันทึกประจำวัน (Streak ${profile.streakDays || 4} วัน)`
                : item.label;

            const badgeToneClass =
              item.badgeTone === 'indigo'
                ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300'
                : item.badgeTone === 'pink'
                ? 'bg-pink-100 dark:bg-pink-900/60 text-pink-700 dark:text-pink-300'
                : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300';

            let buttonStyle = '';
            if (isActive && isDone) {
              buttonStyle =
                'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/80 shadow-sm font-bold';
            } else if (isActive) {
              buttonStyle = `bg-white dark:bg-slate-900 ${activeAccentByModule[moduleKey]} shadow-sm font-bold`;
            } else if (isDone) {
              buttonStyle =
                'bg-emerald-100/95 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 hover:bg-emerald-200/80 dark:hover:bg-emerald-900/70 font-semibold';
            } else {
              buttonStyle =
                'border border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white';
            }

            return (
              <button
                key={item.subTab}
                type="button"
                onClick={() => onSelectSubTab(item.subTab)}
                className={`py-2 px-3.5 text-xs rounded-xl transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer ${buttonStyle}`}
              >
                {isDone && (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-label="ทำภารกิจนี้สำเร็จแล้ว"
                  />
                )}
                <span>{displayLabel}</span>
                {activeCurriculumGrade !== 'ป.4' && (
                  <span className="text-[10px] font-mono opacity-70">{item.gradeLevel}</span>
                )}
                {item.badgeText && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${badgeToneClass}`}>
                    {item.badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMissionIncompleteNotice = (moduleKey: CoreModuleKey, activeSubTab: string) => {
    const stats = getModuleMissionStats(claimedActivities, moduleKey, activeCurriculumGrade);
    const isDone = Boolean(stats.completedMap[activeSubTab]);
    const isSelfPacedStudy =
      moduleKey === 'thinking' && (activeSubTab === 'pillars' || activeSubTab === 'controls');

    if (isDone || isSelfPacedStudy) {
      return null;
    }

    const currentMeta = findSubMissionMeta(moduleKey, activeSubTab, activeCurriculumGrade);
    const progress = currentMeta ? getSubMissionProgress(claimedActivities, currentMeta) : null;

    return (
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
            ภารกิจนี้ยังไม่เสร็จสมบูรณ์ — ตอบคำถามและทำกิจกรรมด้านล่างให้ครบก่อน เพื่อปลดล็อกลิงก์ไปยังภารกิจถัดไป
          </div>
          {progress && progress.total > 1 && (
            <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
              ทำไปแล้ว {progress.completed} / {progress.total} ส่วน
            </span>
          )}
        </div>
        {progress && progress.missingLabels.length > 0 && progress.total > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
            <span className="font-semibold">ยังต้องทำเพิ่ม:</span>
            {progress.missingLabels.map((missing) => (
              <span
                key={missing}
                className="px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 font-medium"
              >
                ○ {missing}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderNextMissionFooter = (moduleKey: CoreModuleKey, activeSubTab: string) => {
    const stats = getModuleMissionStats(claimedActivities, moduleKey, activeCurriculumGrade);
    const isDone = Boolean(stats.completedMap[activeSubTab]);
    const isSelfPacedStudy =
      moduleKey === 'thinking' && (activeSubTab === 'pillars' || activeSubTab === 'controls');
    const nextStep = getNextMissionStep(moduleKey, activeSubTab, activeCurriculumGrade);

    if (isDone) {
      return (
        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                ทำภารกิจนี้สำเร็จแล้ว!
              </div>
              <div className="text-xs text-emerald-700 dark:text-emerald-300">
                แถบเมนูเปลี่ยนเป็นสีเขียวเรียบร้อย สามารถกดลิงก์เพื่อไปทำภารกิจถัดไปของชั้น {activeCurriculumGrade} ได้เลย
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {moduleKey === 'showcase' && nextStep.moduleKey === 'learningMap' && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  setIsCertificateModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
              >
                <span>เปิดดูเกียรติบัตร {activeCurriculumGrade}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => goToNextMission(moduleKey, activeSubTab)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer shrink-0"
            >
              <span>{nextStep.fullLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    if (isSelfPacedStudy) {
      return (
        <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-sky-900 dark:text-sky-200 font-medium">
            ศึกษาบทเรียนนี้เรียบร้อยแล้ว กดปุ่มเพื่อบันทึกว่าสำเร็จและไปยังภารกิจถัดไปได้เลย
          </div>
          <button
            type="button"
            onClick={() => goToNextMission(moduleKey, activeSubTab, { markCurrentDone: true })}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>บันทึกเสร็จสิ้น &amp; {nextStep.fullLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-800'} flex flex-col selection:bg-indigo-500 selection:text-white transition-colors duration-200`}>
      {/* 3-Zone Header Contract with Profile & Points */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        onOpenCertificate={() => setIsCertificateModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        completedPoints={points}
        profile={profile}
        isLoggedIn={isLoggedIn}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        isTeacherAuthorized={isTeacherAuthorized}
        isAdmin={isAdmin}
        onToggleAdmin={handleToggleAdmin}
        onOpenAITutor={() => setIsAITutorOpen(true)}
        theme={theme}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        onSelectThemeMode={handleSelectThemeMode}
        onPreviewTransition={handlePreviewTransition}
        colorTone={colorTone}
        onChangeColorTone={handleSetColorTone}
        onOpenGasExport={() => setIsGasExportModalOpen(true)}
        onOpenAssessmentReport={() => setIsAssessmentReportOpen(true)}
        onOpenProject2570={(tab: Project2570TabId = 'schedule') =>
          setProject2570Hub({ open: true, tab })
        }
        onOpenUnpluggedWorksheets={() => {
          if (guardClassroomAccess('unpluggedWorksheets', 'lab')) setIsUnpluggedWorksheetsOpen(true);
        }}
        onOpenBugHunter={() => {
          if (guardClassroomAccess('bugHunter', 'lab')) setIsBugHunterOpen(true);
        }}
        onOpenExamArena={() => {
          if (guardClassroomAccess('examArena', 'area')) setIsExamArenaOpen(true);
        }}
        onOpenDigitalPassport={() => setIsDigitalPassportOpen(true)}
        onOpenTeacherPlans={() => setIsTeacherPlansOpen(true)}
        onOpenRubricModal={() => setIsRubricModalOpen(true)}
        onOpenParentTeacherKit={() => setIsParentTeacherKitOpen(true)}
        onOpenClassroomBattle={() => {
          if (guardClassroomAccess('classroomBattle', 'area')) setIsClassroomBattleOpen(true);
        }}
        onOpenOnetBattle={() => {
          if (guardClassroomAccess('onetBattle', 'area')) setIsOnetBattleOpen(true);
        }}
        onOpenCodeTyper={() => {
          if (guardClassroomAccess('codeTyper', 'lab')) setIsCodeTyperOpen(true);
        }}
        onOpenPairArena={() => {
          if (guardClassroomAccess('pairArena', 'lab')) setIsPairArenaOpen(true);
        }}
        onOpenStemPacks={() => {
          if (guardClassroomAccess('stemProjects', 'lab')) setIsStemPacksOpen(true);
        }}
        onOpenTeacherMastery={() => setIsTeacherMasteryOpen(true)}
        onOpenClassroomStats={() => setIsClassroomStatsOpen(true)}
        onOpenHeroCards={() => {
          if (guardClassroomAccess('heroCards', 'lab')) setIsHeroCardsOpen(true);
        }}
        onOpenSmartExam={() => setIsSmartExamOpen(true)}
        onOpenExamBattleHub={(section = 'practice') => setExamBattleHub({ open: true, section })}
        onOpenCodeTracer={() => {
          if (guardClassroomAccess('codeTracer', 'lab')) setIsCodeTracerOpen(true);
        }}
        onOpenStudentQRPass={() => setIsStudentQRPassOpen(true)}
        isFocusMode={isFocusMode}
        onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
        onOpenQuickSearch={() => setIsQuickSearchOpen(true)}
        onOpenLuckyWheel={() => {
          if (guardClassroomAccess('luckyWheel', 'lab')) setIsLuckyWheelOpen(true);
        }}
        onOpenMazeRunner={() => {
          if (guardClassroomAccess('mazeRunner', 'lab')) setIsMazeRunnerOpen(true);
        }}
        onOpenHomeworkDropzone={() => setIsHomeworkDropzoneOpen(true)}
        onOpenAvatarShop={() => {
          if (guardClassroomAccess('avatarShop', 'lab')) setIsAvatarShopOpen(true);
        }}
        isProjectorMode={isProjectorMode}
        onToggleProjectorMode={() => setIsProjectorMode((prev) => !prev)}
        onTriggerSync={handleTriggerSync}
        isSyncing={isSyncing}
        lastSyncTime={lastSyncTime}
        viewRoleMode={viewRoleMode}
        onChangeViewRoleMode={handleChangeViewRoleMode}
      />

      {/* Main Container */}
      <main className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 ${isFocusMode ? 'pt-2 max-w-5xl' : 'pt-6 sm:pt-8'}`}>
        <Suspense fallback={<ModuleLoadingFallback />}>
        {/* Breadcrumb / Back button when navigating away from dashboard */}
        {activeTab !== 'dashboard' && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setActiveTab('dashboard')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับสู่หน้าหลัก Dashboard</span>
              </button>

              <button
                type="button"
                onClick={handleCopyShareableLessonLink}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border shadow-sm transition-colors cursor-pointer ${
                  copiedLessonLink
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 border-slate-200 dark:border-slate-700'
                }`}
                title="คัดลอกลิงก์ตรงไปยังบทเรียนหน้านี้เพื่อส่งให้เพื่อนหรือครู"
              >
                {copiedLessonLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>คัดลอกลิงก์บทเรียนแล้ว!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>แชร์ลิงก์บทเรียนนี้</span>
                  </>
                )}
              </button>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              {activeTab === 'learningMap' && 'แผนที่การผจญภัยการเรียนรู้ 4 ดินแดน (Learning Path Map)'}
              {activeTab === 'safety' && 'โมดูลที่ 1: ความปลอดภัย & มารยาทดิจิทัล'}
              {activeTab === 'thinking' && 'โมดูลที่ 2: การคิดเป็นลำดับขั้น & อัลกอริทึม'}
              {activeTab === 'codingLab' && 'โมดูลที่ 3: ปฏิบัติการ Scratch & Micro:bit'}
              {activeTab === 'showcase' && 'โมดูลที่ 4: นำเสนอผลงาน & สะท้อนคิด'}
              {activeTab === 'teamBattle' && '⚔️ สนามประลองสด 4 ทีมในห้องเรียน (Team Battle Arena)'}
              {activeTab === 'classroom' && 'ห้องเรียนเสมือนจริง (Virtual Classroom)'}
              {activeTab === 'rewards' && 'ศูนย์สะสมแต้ม & ร้านค้าแลกรางวัล'}
              {activeTab === 'didYouKnow' && 'เรื่องน่ารู้ชวนคิด 4 หัวข้อ (Did You Know?)'}
              {activeTab === 'profileManage' && 'ระบบจัดการโปรไฟล์ & บันทึกลง Google Sheets'}
              {activeTab === 'juniorPlayground' && 'ห้องทดลองเขียนโค้ด Junior Code Playground (Python & JS)'}
              {(activeTab === 'kidsAILab' || activeTab === 'kidsAIStudio') &&
                '🧠 Kids AI Studio · ฝึกสอนโมเดลจำแนกภาพด้วย TensorFlow.js ในบราวเซอร์'}
              {activeTab === 'buddySystem' && '👥 ระบบคู่หูเรียนรู้ & แผงควบคุมส่งอิโมจิให้กำลังใจ (Buddy System)'}
              {activeTab === 'stemProjects' && '🚀 คลังโครงงาน STEM / STEAM Project Hub & Project Canvas A4'}
              {activeTab === 'binaryLab' && '👾 ห้องแล็บเลขฐานสอง Binary Pixel Art 8×8 & รหัสลับสายลับ ASCII'}
              {activeTab === 'aiPromptLab' && '🤖 ห้องทดลองปัญญาประดิษฐ์ Kids AI & Safe Prompting Lab'}
              {activeTab === 'microbitDataLogger' && '📈 บันทึกข้อมูลและพล็อตกราฟวิทยาศาสตร์ Micro:bit IoT Data Logger'}
              {activeTab === 'pdpaConsent' && '📜 เครื่องมือสร้างหนังสือยินยอม PDPA & นโยบายความเป็นส่วนตัวสำหรับโครงงานดิจิทัล'}
            </div>
          </div>
        )}

        {/* ----------------- VIEW 0: MAIN DASHBOARD ----------------- */}
        {activeTab === 'dashboard' && (
          <Dashboard
            onNavigate={handleNavigate}
            onOpenCertificate={() => setIsCertificateModalOpen(true)}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            profile={profile}
            profiles={profiles}
            moduleProgress={effectiveModuleProgress}
            points={points}
            transactions={transactions}
            isLoggedIn={isLoggedIn}
            onOpenLogin={() => setIsLoginModalOpen(true)}
            todayGoal={todayGoal}
            onToggleTodayGoal={handleToggleTodayGoal}
            onSetTodayGoal={handleSetTodayGoal}
            isAdmin={isAdmin}
            onCelebrate={handleTriggerManualCelebration}
            onOpenAITutor={() => setIsAITutorOpen(true)}
            onOpenGasExport={() => setIsGasExportModalOpen(true)}
            onOpenAssessmentReport={() => setIsAssessmentReportOpen(true)}
            onOpenProject2570={(tab: Project2570TabId = 'schedule') =>
              setProject2570Hub({ open: true, tab })
            }
            onOpenUnpluggedWorksheets={() => {
              if (guardClassroomAccess('unpluggedWorksheets', 'lab')) setIsUnpluggedWorksheetsOpen(true);
            }}
            onOpenBugHunter={() => {
              if (guardClassroomAccess('bugHunter', 'lab')) setIsBugHunterOpen(true);
            }}
            onOpenExamArena={() => {
              if (guardClassroomAccess('examArena', 'area')) setIsExamArenaOpen(true);
            }}
            onOpenDigitalPassport={() => setIsDigitalPassportOpen(true)}
            onOpenTeacherPlans={() => setIsTeacherPlansOpen(true)}
            onOpenRubricModal={() => setIsRubricModalOpen(true)}
            onOpenParentTeacherKit={() => setIsParentTeacherKitOpen(true)}
            onOpenClassroomBattle={() => {
              if (guardClassroomAccess('classroomBattle', 'area')) setIsClassroomBattleOpen(true);
            }}
            onOpenOnetBattle={() => {
              if (guardClassroomAccess('onetBattle', 'area')) setIsOnetBattleOpen(true);
            }}
            battlePoints={battlePointsState}
            onOpenCodeTyper={() => {
              if (guardClassroomAccess('codeTyper', 'lab')) setIsCodeTyperOpen(true);
            }}
            onOpenPairArena={() => {
              if (guardClassroomAccess('pairArena', 'lab')) setIsPairArenaOpen(true);
            }}
            onOpenStemPacks={() => {
              if (guardClassroomAccess('stemProjects', 'lab')) setIsStemPacksOpen(true);
            }}
            onOpenTeacherMastery={() => setIsTeacherMasteryOpen(true)}
            onOpenClassroomStats={() => setIsClassroomStatsOpen(true)}
            onOpenHeroCards={() => {
              if (guardClassroomAccess('heroCards', 'lab')) setIsHeroCardsOpen(true);
            }}
            onOpenSmartExam={() => setIsSmartExamOpen(true)}
            onOpenExamBattleHub={(section = 'practice') => setExamBattleHub({ open: true, section })}
            onOpenCodeTracer={() => {
              if (guardClassroomAccess('codeTracer', 'lab')) setIsCodeTracerOpen(true);
            }}
            onOpenStudentQRPass={() => setIsStudentQRPassOpen(true)}
            addPoints={addPoints}
            isTeacherAuthorized={isTeacherAuthorized}
            viewRoleMode={viewRoleMode}
            onChangeViewRoleMode={handleChangeViewRoleMode}
            onEnrollClassroom={(code) => {
              const updated = { ...profile, enrolledClassroomCode: code };
              handleUpdateProfile(updated);
            }}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            onOpenParentSummary={() => setIsParentSummaryOpen(true)}
            onOpenFullMockOnet={() => {
              if (guardClassroomAccess('fullMockOnet', 'area')) setIsFullMockOnetOpen(true);
            }}
            showcaseProjects={projects}
            claimedActivities={claimedActivities}
            curriculumGrade={activeCurriculumGrade}
            onChangeTeacherPreviewGrade={setTeacherPreviewGrade}
            classroomPolicy={classroomPolicy}
          />
        )}

        {/* ----------------- VIEW: LEARNING PATH MAP (STEP-BY-STEP ROADMAP) ----------------- */}
        {activeTab === 'learningMap' && (
          <LearningPathMap
            moduleProgress={effectiveModuleProgress}
            points={points}
            profile={profile}
            onNavigate={handleNavigate}
            onOpenCertificate={() => setIsCertificateModalOpen(true)}
            onCelebrate={handleTriggerManualCelebration}
            claimedActivities={claimedActivities}
            gradeLevel={activeCurriculumGrade}
          />
        )}

        {/* ----------------- VIEW: PROFILE MANAGEMENT & GOOGLE SHEETS ----------------- */}
        {activeTab === 'profileManage' && (
          <ProfileManagementView
            profile={profile}
            profiles={profiles}
            isLoggedIn={isLoggedIn}
            onOpenLogin={() => setIsLoginModalOpen(true)}
            onUpdateProfile={handleUpdateProfile}
            onAddProfile={handleAddProfile}
            onDeleteProfile={handleDeleteProfile}
            onSelectProfile={handleSelectProfile}
            points={points}
            completedModulesCount={completedCount}
            badges={badges}
            isAdmin={isAdmin}
            onToggleAdmin={handleToggleAdmin}
            teachersList={teachersList}
            onRefreshTeachers={refreshTeachersList}
            onSyncStudentsFromSheet={handleSyncStudentsFromSheet}
            onOpenGasExport={() => setIsGasExportModalOpen(true)}
          />
        )}

        {/* ----------------- VIEW: VIRTUAL CLASSROOM ----------------- */}
        {activeTab === 'classroom' && (
          <VirtualClassroom
            onNavigateModule={(mod) => handleNavigate(mod)}
            addPoints={addPoints}
            studentName={profile.name}
            profile={profile}
            profiles={profiles}
            onUpdateProfile={handleUpdateProfile}
            isAdmin={isAdmin && viewRoleMode === 'teacher'}
          />
        )}

        {/* ----------------- VIEW: BUDDY SYSTEM (CO-LEARNING & CHEERING) ----------------- */}
        {activeTab === 'buddySystem' && (
          <BuddySystem
            profile={profile}
            addPoints={addPoints}
            onNavigateModule={handleNavigate}
          />
        )}

        {/* ----------------- VIEW: REWARDS & POINTS CENTER ----------------- */}
        {activeTab === 'rewards' && (
          <PointsRewardCenter
            points={points}
            transactions={transactions}
            profile={profile}
            onSpendPoints={spendPoints}
            onSelectTitle={handleSelectTitle}
          />
        )}

        {/* ----------------- VIEW: DID YOU KNOW BITE-SIZED FACTS ----------------- */}
        {activeTab === 'didYouKnow' && (
          <DidYouKnowSection addPoints={addPoints} />
        )}

        {/* ----------------- VIEW: LEADERBOARD (HALL OF FAME) ----------------- */}
        {activeTab === 'leaderboard' && (
          <Leaderboard
            currentUserPoints={points}
            completedModulesCount={completedCount}
            moduleProgress={effectiveModuleProgress}
            showcaseProjects={projects}
            onOpenCertificate={() => setIsCertificateModalOpen(true)}
            isAdmin={isAdmin}
            isTeacherAuthorized={isTeacherAuthorized}
            isVerifiedAuth={Boolean(verifiedUserEmail)}
            verifiedAuthUid={
              auth.currentUser?.emailVerified && auth.currentUser?.uid
                ? auth.currentUser.uid
                : firebaseUserUid || null
            }
            profile={profile}
            profiles={profiles}
            onNavigate={handleNavigate}
            onToggleAdmin={handleToggleAdmin}
            onOpenLogin={() => setIsLoginModalOpen(true)}
            onEnrollClassroom={(code) => {
              const updated = { ...profile, enrolledClassroomCode: code };
              handleUpdateProfile(updated);
            }}
          />
        )}

        {/* ----------------- VIEW 1: DIGITAL SAFETY, SEARCH & PDPA ----------------- */}
        {activeTab === 'safety' && (
          <div className="space-y-6">
            {renderModuleSubTabs('safety', safetySubTab, (sub) => selectCoreModuleSubTab('safety', sub))}

            {/* Daily repeatable activity policy & status bar (Module 1) */}
            {(() => {
              const todayKey = getThailandDateKey();
              const isClaimedToday =
                safetySubTab === 'pdpaLab'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod1_pdpa_lab', todayKey)
                  : safetySubTab === 'pdpa'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod1_safe_sharing', todayKey)
                  : safetySubTab === 'password'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod1_password_lab', todayKey)
                  : safetySubTab === 'netiquette'
                  ? countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod1_netiquette_', todayKey) >= 4
                  : safetySubTab === 'searchLab'
                  ? countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod1_search_', todayKey) >= 3
                  : safetySubTab === 'quiz'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod1_safety_quiz', todayKey)
                  : safetySubTab === 'pdpaGenerator'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod1_pdpa_generator', todayKey)
                  : countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod1_dc_mission_', todayKey) >= 8;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs">
                  <div className="text-emerald-900 dark:text-emerald-200 font-medium">
                    🔁 นักเรียนทำกิจกรรมซ้ำเพื่อทบทวนได้ไม่จำกัด · <strong className="font-bold">สะสมแต้มได้กิจกรรมละ 1 ครั้ง/วัน</strong> (รีเซ็ตทุกวันเวลา 00:00 น.)
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold shrink-0 ${
                      isClaimedToday
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700'
                    }`}
                  >
                    {isClaimedToday
                      ? '✓ รับแต้มกิจกรรมนี้ของวันนี้แล้ว (ทำซ้ำได้)'
                      : '✨ กิจกรรมนี้ยังสะสมแต้มวันนี้ได้'}
                  </span>
                </div>
              );
            })()}

            {renderMissionIncompleteNotice('safety', safetySubTab)}

            {safetySubTab === 'pdpaLab' && (
              <PDPALab
                addPoints={(pts, reason, _cat, opts) =>
                  addPoints(pts, reason || 'ทำกิจกรรมจำลองสถานการณ์ PDPA Lab สำเร็จ', 'safety', {
                    dailyActivityId: 'mod1_pdpa_lab',
                    ...opts,
                  })
                }
                onComplete={() => {
                  markSubMissionDone('safety', 'pdpaLab');
                  markModuleComplete('safety');
                }}
                onNextMission={() => goToNextMission('safety', 'pdpaLab')}
                nextMissionLabel={getNextMissionStep('safety', 'pdpaLab', activeCurriculumGrade).fullLabel}
              />
            )}
            {safetySubTab === 'pdpa' && (
              <SafeSharingGame
                onComplete={() => {
                  markSubMissionDone('safety', 'pdpa');
                  markModuleComplete('safety');
                }}
                addPoints={(pts) =>
                  addPoints(pts, 'จำแนกข้อมูล PDPA สำเร็จ', 'safety', {
                    dailyActivityId: 'mod1_safe_sharing',
                  })
                }
                onNextMission={() => goToNextMission('safety', 'pdpa')}
                nextMissionLabel={getNextMissionStep('safety', 'pdpa', activeCurriculumGrade).fullLabel}
              />
            )}
            {safetySubTab === 'password' && (
              <PasswordLab
                onComplete={() => {
                  markSubMissionDone('safety', 'password');
                  markModuleComplete('safety');
                }}
                addPoints={(pts) =>
                  addPoints(pts, 'ทดสอบสร้างรหัสผ่านปลอดภัย', 'safety', {
                    dailyActivityId: 'mod1_password_lab',
                  })
                }
                onNextMission={() => goToNextMission('safety', 'password')}
                nextMissionLabel={getNextMissionStep('safety', 'password', activeCurriculumGrade).fullLabel}
              />
            )}
            {safetySubTab === 'netiquette' && (
              <NetiquetteScenarios
                onComplete={() => {
                  markSubMissionDone('safety', 'netiquette', { markAllRequiredSubParts: true });
                  markModuleComplete('safety');
                }}
                addPoints={(pts, scenarioId) =>
                  addPoints(pts, 'ตอบสถานการณ์มารยาทดิจิทัลถูกต้อง', 'safety', {
                    dailyActivityId: scenarioId ? `mod1_netiquette_${scenarioId}` : 'mod1_netiquette',
                  })
                }
                onNextMission={() => goToNextMission('safety', 'netiquette')}
                nextMissionLabel={getNextMissionStep('safety', 'netiquette', activeCurriculumGrade).fullLabel}
              />
            )}
            {safetySubTab === 'searchLab' && (
              <InternetSearchLab
                onComplete={() => {
                  markSubMissionDone('safety', 'searchLab', { markAllRequiredSubParts: true });
                  markModuleComplete('safety');
                }}
                addPoints={(pts, reason, opts) =>
                  addPoints(pts, reason || 'ฝึกสืบค้นและประเมินข้อมูล ป.6/3 สำเร็จ', 'safety', {
                    dailyActivityId: 'mod1_search_lab',
                    ...opts,
                  })
                }
              />
            )}
            {safetySubTab === 'quiz' && (
              <SafetyQuiz
                onComplete={() => {
                  markSubMissionDone('safety', 'quiz', { markAllRequiredSubParts: true });
                  markModuleComplete('safety');
                }}
                addPoints={(pts, subKey) =>
                  addPoints(
                    pts,
                    subKey ? 'ผ่านแบบประเมินเลือกตอบเชิงซ้อน ความปลอดภัยดิจิทัล' : 'ทำแบบทดสอบความปลอดภัยดิจิทัลผ่าน',
                    'safety',
                    {
                      dailyActivityId: subKey ? `mod1_safety_quiz_${subKey}` : 'mod1_safety_quiz',
                    }
                  )
                }
                onNextMission={() => goToNextMission('safety', 'quiz')}
                nextMissionLabel={getNextMissionStep('safety', 'quiz', activeCurriculumGrade).fullLabel}
              />
            )}
            {safetySubTab === 'pdpaGenerator' && (
              <PDPAPrivacyGenerator
                currentProfile={profile}
                onComplete={() => {
                  markSubMissionDone('safety', 'pdpaGenerator');
                  markModuleComplete('safety');
                }}
                addPoints={(pts, reason, _cat, opts) =>
                  addPoints(pts, reason || 'สร้างหนังสือยินยอม PDPA สำเร็จ', 'safety', {
                    ...opts,
                    uniqueKey: undefined,
                    dailyActivityId: opts?.dailyActivityId || 'mod1_pdpa_generator',
                  })
                }
                onBackToLab={() => setSafetySubTab('pdpaLab')}
              />
            )}
            {safetySubTab === 'digitalCitizenship' && (
              <DigitalCitizenshipHub
                addPoints={(pts, reason, opts) =>
                  addPoints(pts, reason || 'ฝึกทักษะพลเมืองดิจิทัลสำเร็จ', 'safety', {
                    dailyActivityId: opts?.dailyActivityId || opts?.uniqueKey || 'mod1_dc_mission',
                  })
                }
                onComplete={() => {
                  markSubMissionDone('safety', 'digitalCitizenship', { markAllRequiredSubParts: true });
                  markModuleComplete('safety');
                }}
                onNextMission={() => goToNextMission('safety', 'digitalCitizenship')}
                nextMissionLabel={getNextMissionStep('safety', 'digitalCitizenship', activeCurriculumGrade).fullLabel}
              />
            )}

            {renderNextMissionFooter('safety', safetySubTab)}
          </div>
        )}

        {/* ----------------- VIEW 2: COMPUTATIONAL THINKING & FLOWCHART ----------------- */}
        {activeTab === 'thinking' && (
          <div className="space-y-6">
            {renderModuleSubTabs('thinking', thinkingSubTab, (sub) => selectCoreModuleSubTab('thinking', sub))}

            {/* Daily repeatable activity policy & status bar (Module 2) */}
            {thinkingSubTab !== 'pillars' && thinkingSubTab !== 'controls' && (() => {
              const todayKey = getThailandDateKey();
              const isClaimedToday =
                thinkingSubTab === 'flowchart'
                  ? countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod2_flowchart_', todayKey) >= 3
                  : thinkingSubTab === 'puzzle'
                  ? countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod2_algo_maze_', todayKey) >= 5
                  : countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod2_logic_', todayKey) >= 5;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 text-xs">
                  <div className="text-sky-900 dark:text-sky-200 font-medium">
                    🔁 นักเรียนทำกิจกรรมซ้ำเพื่อฝึกคิดได้ไม่จำกัด · <strong className="font-bold">สะสมแต้มได้กิจกรรมละ 1 ครั้ง/วัน</strong> (รีเซ็ตทุกวันเวลา 00:00 น.)
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold shrink-0 ${
                      isClaimedToday
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-700'
                    }`}
                  >
                    {isClaimedToday
                      ? '✓ รับแต้มกิจกรรมนี้ของวันนี้แล้ว (ทำซ้ำได้)'
                      : '✨ กิจกรรมนี้ยังสะสมแต้มวันนี้ได้'}
                  </span>
                </div>
              );
            })()}

            {renderMissionIncompleteNotice('thinking', thinkingSubTab)}

            {thinkingSubTab === 'pillars' && (
              <PillarsView
                onOpenFlowchart={() => {
                  markSubMissionDone('thinking', 'pillars');
                  setThinkingSubTab('flowchart');
                }}
                onOpenControlStructures={() => {
                  markSubMissionDone('thinking', 'pillars');
                  setThinkingSubTab('controls');
                }}
              />
            )}
            {thinkingSubTab === 'flowchart' && (
              <FlowchartGuideView
                onComplete={() => {
                  markSubMissionDone('thinking', 'flowchart', { markAllRequiredSubParts: true });
                  markModuleComplete('thinking');
                }}
                addPoints={(pts, subKey) =>
                  addPoints(pts, 'ทำแบบฝึกหัดผังงาน Flowchart ป.4-ป.6 ผ่าน', 'thinking', {
                    dailyActivityId: subKey ? `mod2_flowchart_${subKey}` : 'mod2_flowchart_general',
                  })
                }
                onOpenPythonLab={(code, title) => {
                  setPythonHandoff({ code, title, key: Date.now() });
                  setActiveTab('juniorPlayground');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onExportToShowcase={handleOpenLabShowcase}
              />
            )}
            {thinkingSubTab === 'controls' && <ControlStructuresView />}
            {thinkingSubTab === 'puzzle' && (
              <AlgorithmPuzzleGame
                onComplete={() => {
                  markSubMissionDone('thinking', 'puzzle', { markAllRequiredSubParts: true });
                  markModuleComplete('thinking');
                }}
                addPoints={(pts, levelId) =>
                  addPoints(pts, 'พิชิตด่านหุ่นยนต์แก้ปัญหาเขาวงกต', 'thinking', {
                    dailyActivityId: levelId ? `mod2_algo_maze_lv${levelId}` : 'mod2_algo_maze',
                  })
                }
                onNextMission={() => goToNextMission('thinking', 'puzzle')}
                nextMissionLabel={getNextMissionStep('thinking', 'puzzle', activeCurriculumGrade).fullLabel}
              />
            )}
            {thinkingSubTab === 'logicLab' && (
              <LogicAndStoryboardLab
                onComplete={() => {
                  markSubMissionDone('thinking', 'logicLab', { markAllRequiredSubParts: true });
                  markModuleComplete('thinking');
                }}
                addPoints={(pts, reason, opts) =>
                  addPoints(pts, reason || 'ฝึกตรรกะ Binary Search และ Storyboard สำเร็จ', 'thinking', {
                    dailyActivityId: opts?.dailyActivityId || 'mod2_logic_lab',
                    ...opts,
                  })
                }
              />
            )}

            {renderNextMissionFooter('thinking', thinkingSubTab)}
          </div>
        )}

        {/* ----------------- VIEW 3: HANDS-ON CODING LAB ----------------- */}
        {activeTab === 'codingLab' && (
          <div className="space-y-6">
            {renderModuleSubTabs('codingLab', codingSubTab, (sub) => selectCoreModuleSubTab('codingLab', sub))}

            {/* Daily repeatable activity policy & status bar (Module 3) */}
            {(() => {
              const todayKey = getThailandDateKey();
              const isClaimedToday =
                codingSubTab === 'scratch'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod3_scratch_studio', todayKey)
                  : codingSubTab === 'microbit'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod3_microbit_sim', todayKey)
                  : codingSubTab === 'musicLab'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod3_music_lab_save', todayKey) &&
                    countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod3_music_lab_quest_', todayKey) >= 3
                  : codingSubTab === 'examplesGallery'
                  ? countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod3_code_example_', todayKey) >= 9
                  : countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod3_debug_lab_', todayKey) >= 5;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 text-xs">
                  <div className="text-indigo-900 dark:text-indigo-200 font-medium">
                    🔁 นักเรียนทดลองเขียนโค้ดและทำกิจกรรมซ้ำได้ไม่จำกัด · <strong className="font-bold">สะสมแต้มได้กิจกรรมละ 1 ครั้ง/วัน</strong> (รีเซ็ตทุกวันเวลา 00:00 น.)
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold shrink-0 ${
                      isClaimedToday
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700'
                    }`}
                  >
                    {isClaimedToday
                      ? '✓ รับแต้มกิจกรรมนี้ของวันนี้แล้ว (ทำซ้ำได้)'
                      : '✨ กิจกรรมนี้ยังสะสมแต้มวันนี้ได้'}
                  </span>
                </div>
              );
            })()}

            {renderMissionIncompleteNotice('codingLab', codingSubTab)}

            {codingSubTab === 'scratch' && (
              <ScratchStudio
                onComplete={() => {
                  markSubMissionDone('codingLab', 'scratch');
                  markModuleComplete('codingLab');
                }}
                addPoints={(pts) =>
                  addPoints(pts, 'รันสคริปต์บล็อก Scratch สำเร็จ', 'coding', {
                    dailyActivityId: 'mod3_scratch_studio',
                  })
                }
                onOpenPythonLab={(code, title) => {
                  setPythonHandoff({ code, title, key: Date.now() });
                  setActiveTab('juniorPlayground');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onExportToShowcase={handleOpenLabShowcase}
              />
            )}
            {codingSubTab === 'microbit' && (
              <MicrobitSimulator
                onComplete={() => {
                  markSubMissionDone('codingLab', 'microbit');
                  markModuleComplete('codingLab');
                }}
                addPoints={(pts) =>
                  addPoints(pts, 'ทดลองเล่นบอร์ด Micro:bit V2 และเซ็นเซอร์', 'coding', {
                    dailyActivityId: 'mod3_microbit_sim',
                  })
                }
                onOpenMusicLab={() => setCodingSubTab('musicLab')}
                onOpenPythonLab={(code, title) => {
                  setPythonHandoff({ code, title, key: Date.now() });
                  setActiveTab('juniorPlayground');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onExportToShowcase={handleOpenLabShowcase}
              />
            )}
            {codingSubTab === 'musicLab' && (
              <MicrobitMusicLab
                onBack={() => setCodingSubTab('microbit')}
                onComplete={() => {
                  markSubMissionDone('codingLab', 'musicLab', { markAllRequiredSubParts: true });
                  markModuleComplete('codingLab');
                }}
                addPoints={(pts, reason, _cat, opts) =>
                  addPoints(pts, reason || 'สร้างทำนองเพลงใน Micro:bit Music Lab', 'coding', {
                    dailyActivityId: opts?.dailyActivityId || opts?.uniqueKey || 'mod3_music_lab',
                  })
                }
                onNavigateCodingLab={() => setCodingSubTab('microbit')}
              />
            )}
            {codingSubTab === 'examplesGallery' && (
              <CodeExamplesGallery
                onComplete={() => {
                  markSubMissionDone('codingLab', 'examplesGallery', { markAllRequiredSubParts: true });
                  markModuleComplete('codingLab');
                }}
                onNavigateToSimulator={(platform) => {
                  if (platform === 'scratch') {
                    setCodingSubTab('scratch');
                  } else {
                    setCodingSubTab('microbit');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                addPoints={(pts, reason, _category, opts) =>
                  addPoints(pts, reason, 'coding', {
                    dailyActivityId: opts?.dailyActivityId || opts?.uniqueKey || 'mod3_code_example',
                  })
                }
              />
            )}
            {codingSubTab === 'debugLab' && (
              <CodeDebuggingLab
                onComplete={() => {
                  markSubMissionDone('codingLab', 'debugLab', { markAllRequiredSubParts: true });
                  markModuleComplete('codingLab');
                }}
                addPoints={(pts, reason, opts) =>
                  addPoints(pts, reason || 'แก้บั๊กโค้ดของผู้อื่นสำเร็จ', 'coding', {
                    dailyActivityId: opts?.dailyActivityId || opts?.uniqueKey || 'mod3_debug_lab',
                  })
                }
              />
            )}

            {renderNextMissionFooter('codingLab', codingSubTab)}
          </div>
        )}

        {/* ----------------- VIEW 4: SHOWCASE, DATA PROCESSING & REFLECTION ----------------- */}
        {activeTab === 'showcase' && (
          <div className="space-y-6">
            {renderModuleSubTabs('showcase', showcaseSubTab, (sub) => selectCoreModuleSubTab('showcase', sub))}

            {/* Daily repeatable activity policy & status bar (Module 4) */}
            {(() => {
              const todayKey = getThailandDateKey();
              const isClaimedToday =
                showcaseSubTab === 'gallery'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod4_showcase_submit', todayKey)
                  : showcaseSubTab === 'reviews'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod4_peer_review', todayKey)
                  : showcaseSubTab === 'reflection'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod4_reflection_journal', todayKey)
                  : showcaseSubTab === 'dailyJournal'
                  ? hasClaimedDailyActivity(claimedActivities, 'mod4_daily_journal', todayKey)
                  : countClaimedDailyActivitiesByPrefix(claimedActivities, 'mod4_data_lab_', todayKey) >= 3;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/60 text-xs">
                  <div className="text-purple-900 dark:text-purple-200 font-medium">
                    🔁 นักเรียนทำกิจกรรมซ้ำและบันทึกเพิ่มเติมได้ไม่จำกัด · <strong className="font-bold">สะสมแต้มได้กิจกรรมละ 1 ครั้ง/วัน</strong> (รีเซ็ตทุกวันเวลา 00:00 น.)
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold shrink-0 ${
                      isClaimedToday
                        ? 'bg-purple-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700'
                    }`}
                  >
                    {isClaimedToday
                      ? '✓ รับแต้มกิจกรรมนี้ของวันนี้แล้ว (ทำซ้ำได้)'
                      : '✨ กิจกรรมนี้ยังสะสมแต้มวันนี้ได้'}
                  </span>
                </div>
              );
            })()}

            {renderMissionIncompleteNotice('showcase', showcaseSubTab)}

            {showcaseSubTab === 'gallery' && (
              <ShowcaseGallery
                projects={projects}
                onOpenSubmitModal={() => {
                  setEditingShowcaseProject(null);
                  setShowcaseDraft(null);
                  setIsSubmitModalOpen(true);
                }}
                onSelectProjectForReview={handleSelectProjectForReview}
                onLikeProject={handleLikeProject}
                likedProjectIds={likedProjectIds}
                onUpdateProjectStage={handleUpdateProjectStage}
                onEditProject={handleStartEditProject}
                onDeleteProject={handleDeleteProject}
                onGradeProjectRubric={handleGradeProjectRubric}
                teacherDisplayName={profile.name}
                currentUserId={
                  auth.currentUser?.emailVerified && auth.currentUser?.uid
                    ? auth.currentUser.uid
                    : firebaseUserUid || null
                }
                currentStudentName={profile.name}
                isTeacherAdmin={isAdmin && viewRoleMode === 'teacher'}
              />
            )}

            {showcaseSubTab === 'reviews' && (
              <PeerReviewWall
                projects={projects}
                selectedProject={selectedProjectForReview}
                onClearSelectedProject={() => setSelectedProjectForReview(null)}
                reviews={reviews}
                onAddReview={handleAddReview}
                addPoints={(pts) =>
                  addPoints(pts, 'ให้ข้อเสนอแนะเพื่อน (2 Stars & Wish)', 'showcase', {
                    dailyActivityId: 'mod4_peer_review',
                  })
                }
              />
            )}

            {showcaseSubTab === 'reflection' && (
              <ReflectionJournal
                defaultStudentName={profile.name}
                defaultGrade={profile.grade}
                onComplete={() => {
                  markSubMissionDone('showcase', 'reflection');
                  markModuleComplete('showcase');
                }}
                addPoints={(pts) =>
                  addPoints(pts, 'บันทึกสะท้อนคิด 3-2-1 และประเมินรูบริก', 'showcase', {
                    dailyActivityId: 'mod4_reflection_journal',
                  })
                }
                onOpenCertificate={() => setIsCertificateModalOpen(true)}
                onNextMission={() => goToNextMission('showcase', 'reflection')}
                nextMissionLabel={getNextMissionStep('showcase', 'reflection', activeCurriculumGrade).fullLabel}
              />
            )}

            {showcaseSubTab === 'dailyJournal' && (
              <DailyJournal
                profile={profile}
                onUpdateProfile={handleUpdateProfile}
                addPoints={(pts, reason, _cat, opts) => {
                  const res = addPoints(pts, reason || 'บันทึก Daily Journal ประจำวัน', 'showcase', {
                    dailyActivityId: 'mod4_daily_journal',
                    ...opts,
                  });
                  markSubMissionDone('showcase', 'dailyJournal');
                  markModuleComplete('showcase');
                  return res;
                }}
                onNavigateModule={handleNavigate}
                todayGoal={todayGoal}
                onSetTodayGoal={handleSetTodayGoal}
                onToggleTodayGoal={handleToggleTodayGoal}
              />
            )}

            {showcaseSubTab === 'dataLab' && (
              <DataProcessingLab
                onComplete={() => {
                  markSubMissionDone('showcase', 'dataLab', { markAllRequiredSubParts: true });
                  markModuleComplete('showcase');
                }}
                addPoints={(pts, reason, opts) =>
                  addPoints(pts, reason || 'ประมวลผลและนำเสนอข้อมูล ป.4/4–ป.5/4 สำเร็จ', 'showcase', {
                    dailyActivityId: opts?.dailyActivityId || 'mod4_data_lab',
                    ...opts,
                  })
                }
              />
            )}

            {renderNextMissionFooter('showcase', showcaseSubTab)}
          </div>
        )}

        {/* ----------------- VIEW: JUNIOR TEXT-BASED CODE PLAYGROUND ----------------- */}
        {activeTab === 'juniorPlayground' && (
          <JuniorCodePlayground
            initialCode={pythonHandoff?.code}
            initialTitle={pythonHandoff?.title}
            initialCodeKey={pythonHandoff?.key}
            onAwardPoints={(pts, opts) => {
              addPoints(pts, 'เขียนและรันโค้ด Python / JS ใน Junior Playground', 'coding', opts);
              setBadges((prev) =>
                prev.map((b) => (b.id === 'badge_junior_coder' ? { ...b, unlocked: true } : b))
              );
            }}
            onExportToShowcase={handleOpenLabShowcase}
          />
        )}

        {/* ----------------- VIEW: UNIFIED KIDS AI STUDIO HUB (TENSORFLOW.JS + SAFE PROMPTING) ----------------- */}
        {(activeTab === 'kidsAILab' || activeTab === 'kidsAIStudio' || activeTab === 'aiPromptLab') && (
          <KidsAIHub
            initialMode={activeTab === 'aiPromptLab' ? 'prompt' : 'ml'}
            onChangeMode={(mode) => setActiveTab(mode === 'prompt' ? 'aiPromptLab' : 'kidsAIStudio')}
            onBack={() => setActiveTab('dashboard')}
            onOpenAITutor={() => setIsAITutorOpen(true)}
            claimedActivities={claimedActivities}
            onExportToShowcase={handleOpenLabShowcase}
            onAwardMLPoints={(pts, opts) => {
              const awarded = addPoints(
                pts,
                opts?.reason || 'ฝึกสอนโมเดล TensorFlow.js จำแนกภาพสำเร็จใน Kids AI Studio',
                'thinking',
                opts
              );
              if (awarded) {
                setBadges((prev) =>
                  prev.map((b) => (b.id === 'badge_ai_trainer' ? { ...b, unlocked: true } : b))
                );
              }
              return awarded;
            }}
            addPoints={addPoints}
            onCelebrate={(_type, title, desc, icon) => {
              fireConfetti('fireworks');
              setCelebrationEvent({
                id: `ai_prompt_${Date.now()}`,
                type: 'custom',
                title,
                subtitle: desc,
                badgeEmoji: icon || '🤖',
              });
            }}
          />
        )}

        {/* ----------------- VIEW: LIVE 4-TEAM CLASSROOM BATTLE ARENA ----------------- */}
        {activeTab === 'teamBattle' && (
          <TeamBattleArena
            onBack={() => setActiveTab('dashboard')}
            initialRoomCode={deepLinkTeamCode}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            studentName={profile.name}
            onAwardPoints={(pts, reason, opts) => {
              handleAwardBattlePoints({
                mode: opts?.mode || 'team',
                amount: pts,
                reason,
                roomCode: opts?.roomCode,
                uniqueKey: opts?.uniqueKey,
              });
              soundEffects.playFanfare();
            }}
          />
        )}

        {/* ----------------- VIEW: DIGITAL LIBRARY (E-BOOKS & MICRO:BIT MANUALS) ----------------- */}
        {activeTab === 'digitalLibrary' && (
          <DigitalLibrary
            profile={profile}
            addPoints={addPoints}
            onNavigateModule={handleNavigate}
            initialMode={digitalLibraryInitialMode}
          />
        )}

        {/* ----------------- VIEW: STEM PROJECT HUB & PROJECT CANVAS ----------------- */}
        {activeTab === 'stemProjects' && (
          <StemProjectHub
            onBack={() => setActiveTab('dashboard')}
            onNavigate={handleNavigate}
            addPoints={addPoints}
            onCelebrate={handleTriggerManualCelebration}
          />
        )}

        {/* ----------------- VIEW: BINARY PIXEL ART & SECRET CIPHER LAB ----------------- */}
        {activeTab === 'binaryLab' && (
          <BinaryPixelArtLab
            onBack={() => setActiveTab('dashboard')}
            addPoints={addPoints}
            onCelebrate={handleTriggerManualCelebration}
          />
        )}

        {/* ----------------- VIEW: MICRO:BIT IOT DATA LOGGER & SCIENCE CHART ----------------- */}
        {activeTab === 'microbitDataLogger' && (
          <MicrobitDataLogger
            onBack={() => setActiveTab('dashboard')}
            addPoints={addPoints}
          />
        )}

        {/* ----------------- VIEW: MICRO:BIT MUSIC LAB (WEB AUDIO & SYNTHESIZER) ----------------- */}
        {activeTab === 'musicLab' && (
          <MicrobitMusicLab
            onBack={() => setActiveTab('dashboard')}
            addPoints={addPoints}
            onNavigateCodingLab={() => {
              setActiveTab('codingLab');
              setCodingSubTab('microbit');
            }}
          />
        )}


        {/* ----------------- VIEW: STANDALONE PDPA PRIVACY GENERATOR ----------------- */}
        {activeTab === 'pdpaConsent' && (
          <PDPAPrivacyGenerator
            currentProfile={profile}
            addPoints={(pts, reason, _cat, opts) =>
              addPoints(pts, reason || 'สร้างหนังสือยินยอม PDPA สำเร็จ', 'safety', opts)
            }
            onBackToLab={() => setActiveTab('safety')}
          />
        )}
        </Suspense>
      </main>

      {/* Global Modals (Code-Split Lazy Loading on Demand) */}
      <Suspense fallback={null}>
        {isProfileModalOpen && (
          <ProfileModal
            isOpen={isProfileModalOpen}
            onClose={() => setIsProfileModalOpen(false)}
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            badges={badges}
            points={points}
            completedModulesCount={completedCount}
            onOpenProfileManagement={() => {
              setIsProfileModalOpen(false);
              setActiveTab('profileManage');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {isSubmitModalOpen && (
          <SubmitProjectModal
            isOpen={isSubmitModalOpen}
            onClose={() => {
              setIsSubmitModalOpen(false);
              setShowcaseDraft(null);
              setEditingShowcaseProject(null);
            }}
            onSubmit={handleAddProject}
            defaultStudentName={profile.name}
            defaultGrade={profile.grade}
            initialDraft={showcaseDraft}
            editingProject={editingShowcaseProject}
            enrolledClassroomCode={profile.enrolledClassroomCode || 'COD-2026'}
          />
        )}

        {isCertificateModalOpen && (
          <CertificateModal
            isOpen={isCertificateModalOpen}
            onClose={() => {
              setIsCertificateModalOpen(false);
              setCertificatePrefill(null);
            }}
            studentName={certificatePrefill?.studentName || profile.name}
            schoolName={profile.school}
            points={points}
            completedCount={completedCount}
            initialTrack={
              certificatePrefill?.track ||
              (activeCurriculumGrade === 'ป.6'
                ? 'master'
                : activeCurriculumGrade === 'ป.5'
                ? 'microbit'
                : 'core')
            }
            initialAwardTitle={certificatePrefill?.awardTitle}
            initialProjectTitle={certificatePrefill?.projectTitle}
            studentGrade={activeCurriculumGrade}
            claimedActivities={claimedActivities}
            isTeacherAdmin={isTeacherModeActive}
          />
        )}

        {isAssessmentReportOpen && (
          <TeacherAssessmentReportModal
            isOpen={isAssessmentReportOpen}
            onClose={() => setIsAssessmentReportOpen(false)}
            currentProfile={profile}
            profiles={profiles}
            currentPoints={points}
            moduleProgress={effectiveModuleProgress}
            claimedActivities={claimedActivities}
            onOpenTeacherMastery={() => setIsTeacherMasteryOpen(true)}
          />
        )}

        {isUnpluggedWorksheetsOpen && (
          <UnpluggedWorksheetsModal
            isOpen={isUnpluggedWorksheetsOpen}
            onClose={() => setIsUnpluggedWorksheetsOpen(false)}
            onCompleteWorksheet={(sheetId) => {
              addPoints(15, `ทำกิจกรรมใบงาน Unplugged Coding (${sheetId}) ตามมาตรฐาน สพฐ.`, 'thinking', {
                uniqueKey: `unplugged_worksheet_${sheetId}`,
              });
              setBadges((prev) =>
                prev.map((b) => (b.id === 'badge_unplugged_champ' ? { ...b, unlocked: true } : b))
              );
            }}
          />
        )}

        {isBugHunterOpen && (
          <DailyBugHunterModal
            isOpen={isBugHunterOpen}
            onClose={() => setIsBugHunterOpen(false)}
            onSuccessBugHunter={(pts, opts) => {
              addPoints(pts, 'พิชิตภารกิจล่า Bug ประจำวัน (Daily Bug Hunter)', 'coding', opts);
              setBadges((prev) =>
                prev.map((b) => (b.id === 'badge_bug_hunter' ? { ...b, unlocked: true } : b))
              );
            }}
          />
        )}

        {isLoginModalOpen && (
          <LoginModal
            isOpen={isLoginModalOpen}
            onClose={() => setIsLoginModalOpen(false)}
            profiles={profiles}
            currentProfile={profile}
            onLoginSuccess={handleLoginSuccess}
            pendingDestinationModule={pendingDestinationModule}
            isAdmin={isAdmin}
          />
        )}

        {/* AI Tutor Chatbot Floating Assistant */}
        <AITutorChatbot
          profile={profile}
          points={points}
          activeModule={activeTab}
          onNavigate={handleNavigate}
          isOpenExternal={isAITutorOpen}
          onCloseExternal={() => setIsAITutorOpen(false)}
        />

        {isGasExportModalOpen && (
          <GoogleAppsScriptExportModal
            isOpen={isGasExportModalOpen}
            onClose={() => setIsGasExportModalOpen(false)}
          />
        )}

        {isExamArenaOpen && (
          <ExamArenaModal
            isOpen={isExamArenaOpen}
            onClose={() => setIsExamArenaOpen(false)}
            studentName={profile.name}
            onCompleteExam={(score, setId) => {
              const earned = score * 5;
              if (earned > 0) {
                addPoints(
                  earned,
                  `ทำข้อสอบวัดผลจำลอง O-NET / สสวท. ป.6 (${setId || 'set'}) ได้ ${score}/10 คะแนน`,
                  'thinking',
                  { uniqueKey: `onet_exam_arena_${setId || 'default'}` }
                );
              }
              soundEffects.playFanfare();
            }}
            onOpenFullMockOnet={() => {
              setIsExamArenaOpen(false);
              setIsFullMockOnetOpen(true);
            }}
            onNavigateToLab={(moduleKey, subSection) => {
              setIsExamArenaOpen(false);
              handleNavigate(moduleKey, subSection);
            }}
          />
        )}

        {isDigitalPassportOpen && (
          <DigitalPassportModal
            isOpen={isDigitalPassportOpen}
            onClose={() => setIsDigitalPassportOpen(false)}
            profile={profile}
            points={points}
            moduleProgress={effectiveModuleProgress}
          />
        )}

        {isTeacherPlansOpen && (
          <TeacherLessonPlansModal
            isOpen={isTeacherPlansOpen}
            onClose={() => setIsTeacherPlansOpen(false)}
          />
        )}

        {isRubricModalOpen && (
          <RubricAssessmentModal
            isOpen={isRubricModalOpen}
            onClose={() => setIsRubricModalOpen(false)}
            profile={profile}
            points={points}
            completedModulesCount={completedCount}
            addPoints={addPoints}
            onCelebrate={handleTriggerManualCelebration}
          />
        )}

        {isParentTeacherKitOpen && (
          <ParentTeacherKitModal
            isOpen={isParentTeacherKitOpen}
            onClose={() => setIsParentTeacherKitOpen(false)}
          />
        )}

        {isClassroomBattleOpen && (
          <ClassroomBattleModal
            isOpen={isClassroomBattleOpen}
            onClose={() => setIsClassroomBattleOpen(false)}
            studentName={profile.name}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            battlePoints={battlePointsState.codingBattlePoints}
            onAwardBattlePoints={handleAwardBattlePoints}
            onCelebrate={handleTriggerBattleCelebration}
          />
        )}

        {isOnetBattleOpen && (
          <OnetBattleModal
            isOpen={isOnetBattleOpen}
            onClose={() => setIsOnetBattleOpen(false)}
            studentName={profile.name}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            battlePoints={battlePointsState.onetBattlePoints}
            onAwardBattlePoints={handleAwardBattlePoints}
            onCelebrate={handleTriggerBattleCelebration}
          />
        )}

        {isCodeTyperOpen && (
          <CodeTyperModal
            isOpen={isCodeTyperOpen}
            onClose={() => setIsCodeTyperOpen(false)}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'coding', opts)}
          />
        )}

        {isPairArenaOpen && (
          <PairProgrammingArena
            isOpen={isPairArenaOpen}
            onClose={() => setIsPairArenaOpen(false)}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'coding', opts)}
          />
        )}

        {isStemPacksOpen && (
          <StemPacksModal
            isOpen={isStemPacksOpen}
            onClose={() => setIsStemPacksOpen(false)}
            onRewardPoints={(pts, reason) => addPoints(pts, reason, 'coding')}
          />
        )}

        {isTeacherMasteryOpen && (
          <TeacherMasteryPortal
            isOpen={isTeacherMasteryOpen}
            onClose={() => setIsTeacherMasteryOpen(false)}
            currentProfile={profile}
            profiles={profiles}
            currentPoints={points}
            moduleProgress={effectiveModuleProgress}
            claimedActivities={claimedActivities}
            onOpenAssessmentReport={() => setIsAssessmentReportOpen(true)}
            classroomPolicy={classroomPolicy}
            onPolicyChange={setClassroomPolicy}
          />
        )}

        {isClassroomStatsOpen && (
          <TeacherClassroomStatsModal
            isOpen={isClassroomStatsOpen}
            onClose={() => setIsClassroomStatsOpen(false)}
            currentProfile={profile}
            profiles={profiles}
            currentPoints={points}
            moduleProgress={effectiveModuleProgress}
            claimedActivities={claimedActivities}
            onOpenTeacherMastery={() => {
              setIsClassroomStatsOpen(false);
              setIsTeacherMasteryOpen(true);
            }}
            onOpenAssessmentReport={() => {
              setIsClassroomStatsOpen(false);
              setIsAssessmentReportOpen(true);
            }}
            onOpenHomeworkDropzone={() => {
              setIsClassroomStatsOpen(false);
              setIsHomeworkDropzoneOpen(true);
            }}
          />
        )}

        {isHeroCardsOpen && (
          <CoderHeroCardsModal
            isOpen={isHeroCardsOpen}
            onClose={() => setIsHeroCardsOpen(false)}
            studentName={profile.name}
          />
        )}

        {isSmartExamOpen && (
          <SmartExamGeneratorModal
            isOpen={isSmartExamOpen}
            onClose={() => setIsSmartExamOpen(false)}
            studentName={profile.name}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'thinking', opts)}
          />
        )}

        {isCodeTracerOpen && (
          <VisualCodeTracerModal
            isOpen={isCodeTracerOpen}
            onClose={() => setIsCodeTracerOpen(false)}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'coding', opts)}
          />
        )}

        {isStudentQRPassOpen && (
          <StudentQRPassModal
            isOpen={isStudentQRPassOpen}
            onClose={() => setIsStudentQRPassOpen(false)}
            currentStudentName={profile.name}
            currentStudentId={profile.studentId}
            currentGrade={profile.grade}
            currentAvatar={profile.avatarEmoji}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'classroom', opts)}
          />
        )}

        {isQuickSearchOpen && (
          <QuickSearchModal
            isOpen={isQuickSearchOpen}
            onClose={() => setIsQuickSearchOpen(false)}
            onNavigate={handleNavigate}
            onOpenLuckyWheel={() => setIsLuckyWheelOpen(true)}
            onOpenMazeRunner={() => setIsMazeRunnerOpen(true)}
            onOpenHomeworkDropzone={() => setIsHomeworkDropzoneOpen(true)}
            onOpenAvatarShop={() => setIsAvatarShopOpen(true)}
            onOpenTeacherMastery={() => setIsTeacherMasteryOpen(true)}
            onOpenClassroomStats={() => setIsClassroomStatsOpen(true)}
            onOpenRubricModal={() => setIsRubricModalOpen(true)}
            onOpenSmartExam={() => setIsSmartExamOpen(true)}
            onOpenClassroomBattle={() => setIsClassroomBattleOpen(true)}
            onOpenOnetBattle={() => setIsOnetBattleOpen(true)}
            onOpenExamBattleHub={(section = 'practice') => setExamBattleHub({ open: true, section })}
            onOpenProject2570={(tab = 'schedule') => setProject2570Hub({ open: true, tab })}
          />
        )}

        {examBattleHub.open && (
          <ExamAndBattleHubModal
            isOpen={examBattleHub.open}
            onClose={() => setExamBattleHub((prev) => ({ ...prev, open: false }))}
            initialSection={examBattleHub.section}
            battlePoints={battlePointsState}
            onOpenExamArena={() => {
              if (guardClassroomAccess('examArena', 'area')) setIsExamArenaOpen(true);
            }}
            onOpenFullMockOnet={() => {
              if (guardClassroomAccess('fullMockOnet', 'area')) setIsFullMockOnetOpen(true);
            }}
            onOpenSmartExam={() => setIsSmartExamOpen(true)}
            onOpenBebras={() => setIsBebrasSimulatorOpen(true)}
            onOpenDailyMicroChallenge={() => setIsDailyChallengeOpen(true)}
            onOpenOnetBattle={() => {
              if (guardClassroomAccess('onetBattle', 'area')) setIsOnetBattleOpen(true);
            }}
            onOpenClassroomBattle={() => {
              if (guardClassroomAccess('classroomBattle', 'area')) setIsClassroomBattleOpen(true);
            }}
            onOpenLiveQuizBattle={() => setIsLiveQuizBattleOpen(true)}
            onOpenTeamBattle={() => handleNavigate('teamBattle')}
          />
        )}

        {isLuckyWheelOpen && (
          <ClassroomLuckyWheel
            isOpen={isLuckyWheelOpen}
            onClose={() => setIsLuckyWheelOpen(false)}
            profiles={profiles}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            onAwardBonusPoints={(pts, reason, opts) => addPoints(pts, reason, 'classroom', opts)}
          />
        )}

        {isMazeRunnerOpen && (
          <BlockMazeRunner
            isOpen={isMazeRunnerOpen}
            onClose={() => setIsMazeRunnerOpen(false)}
            onAwardPoints={(pts, reason, opts) => addPoints(pts, reason, 'coding', opts)}
          />
        )}

        {isHomeworkDropzoneOpen && (
          <HomeworkDropzone
            isOpen={isHomeworkDropzoneOpen}
            onClose={() => setIsHomeworkDropzoneOpen(false)}
            profile={profile}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            onAwardPoints={(pts, reason, opts) => addPoints(pts, reason, 'showcase', opts)}
          />
        )}

        {isAvatarShopOpen && (
          <AvatarShopModal
            isOpen={isAvatarShopOpen}
            onClose={() => setIsAvatarShopOpen(false)}
            points={points}
            profile={profile}
            onDeductPoints={(pts, reason) => spendPoints(pts, reason, 'avatar_shop')}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {isLiveQuizBattleOpen && (
          <LiveQuizBattleModal
            isOpen={isLiveQuizBattleOpen}
            onClose={() => {
              setIsLiveQuizBattleOpen(false);
              setDeepLinkLivePin(undefined);
            }}
            currentStudentName={profile.name}
            isTeacher={isAdmin && viewRoleMode === 'teacher'}
            initialRoomPin={deepLinkLivePin}
            onRewardPoints={(pts, reason, opts) => {
              handleAwardBattlePoints({
                mode: opts?.mode || 'quick',
                amount: pts,
                reason,
                roomCode: opts?.roomCode,
                uniqueKey: opts?.uniqueKey,
              });
            }}
          />
        )}

        {isCommunityRemixOpen && (
          <CommunityRemixHubModal
            isOpen={isCommunityRemixOpen}
            onClose={() => setIsCommunityRemixOpen(false)}
            currentStudentName={profile.name}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'showcase', opts)}
          />
        )}

        {isDailyChallengeOpen && (
          <DailyMicroChallengeModal
            isOpen={isDailyChallengeOpen}
            onClose={() => setIsDailyChallengeOpen(false)}
            currentStudentName={profile.name}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'thinking', opts)}
          />
        )}

        {isBebrasSimulatorOpen && (
          <BebrasSimulatorModal
            isOpen={isBebrasSimulatorOpen}
            onClose={() => setIsBebrasSimulatorOpen(false)}
            currentStudentName={profile.name}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'thinking', opts)}
          />
        )}

        {isSocraticDebuggerOpen && (
          <SmartSocraticDebuggerModal
            isOpen={isSocraticDebuggerOpen}
            onClose={() => setIsSocraticDebuggerOpen(false)}
            currentStudentName={profile.name}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'coding', opts)}
          />
        )}

        {isStudentReportCardOpen && (
          <StudentReportCardModal
            isOpen={isStudentReportCardOpen}
            onClose={() => setIsStudentReportCardOpen(false)}
            profile={profile}
            points={points}
            moduleProgress={effectiveModuleProgress}
            claimedActivities={claimedActivities}
            showcaseProjects={projects}
            onOpenParentSummary={() => {
              setIsStudentReportCardOpen(false);
              setIsParentSummaryOpen(true);
            }}
          />
        )}

        {isComputingGlossaryOpen && (
          <ComputingGlossaryModal
            isOpen={isComputingGlossaryOpen}
            onClose={() => setIsComputingGlossaryOpen(false)}
          />
        )}

        {isOnboardingOpen && (
          <OnboardingWizardModal
            isOpen={isOnboardingOpen}
            onClose={() => setIsOnboardingOpen(false)}
            studentName={profile.name}
            initialGrade={profile.grade}
            onCompleteOnboarding={handleCompleteOnboarding}
          />
        )}

        {isFullMockOnetOpen && (
          <FullMockOnetExamModal
            isOpen={isFullMockOnetOpen}
            onClose={() => setIsFullMockOnetOpen(false)}
            studentName={profile.name}
            onAwardPoints={(amount, reason, opts) => {
              addPoints(amount, reason, 'thinking', opts);
            }}
            onNavigateToLab={(moduleKey, subSection) => {
              setIsFullMockOnetOpen(false);
              handleNavigate(moduleKey, subSection);
            }}
          />
        )}

        {isParentSummaryOpen && (
          <ParentSummaryModal
            isOpen={isParentSummaryOpen}
            onClose={() => setIsParentSummaryOpen(false)}
            profile={profile}
            points={points}
            moduleProgress={effectiveModuleProgress}
            transactions={transactions}
          />
        )}

        {project2570Hub.open && (
          <CoderKidsProject2570Modal
            isOpen={project2570Hub.open}
            onClose={() => setProject2570Hub((prev) => ({ ...prev, open: false }))}
            initialTab={project2570Hub.tab}
            currentProfile={profile}
            profiles={profiles}
            currentPoints={points}
            moduleProgress={effectiveModuleProgress}
            claimedActivities={claimedActivities}
            gradeLevel={activeCurriculumGrade}
            projects={projects}
            isAdmin={isAdmin && viewRoleMode === 'teacher'}
            onIssueContestCertificate={(payload) => {
              setProject2570Hub((prev) => ({ ...prev, open: false }));
              setCertificatePrefill({
                track: 'coderKids2570',
                studentName: payload.studentName,
                awardTitle: payload.awardTitle,
                projectTitle: payload.projectTitle,
              });
              setIsCertificateModalOpen(true);
            }}
            onRewardPoints={(pts, reason, opts) => addPoints(pts, reason, 'showcase', opts)}
            onNavigateModule={(tab, subSection) => {
              setProject2570Hub((prev) => ({ ...prev, open: false }));
              handleNavigate(tab, subSection);
            }}
          />
        )}
      </Suspense>

      {/* Milestone & Completion Confetti Celebration Modal */}
      <ConfettiCelebration
        event={celebrationEvent}
        onClose={() => setCelebrationEvent(null)}
        onNavigate={handleNavigate}
        profile={profile}
      />

      {/* Day / Night Smooth Transition Effect Overlay */}
      <DayNightTransitionOverlay
        transitionEvent={transitionEvent}
        onTransitionEnd={() => setTransitionEvent(null)}
      />

      {/* Daily Activity Reward Toast Notification */}
      {dailyRewardToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] animate-fade-in"
        >
          <div
            className={`rounded-2xl shadow-xl border px-4 py-3.5 flex items-start gap-3 backdrop-blur-md ${
              dailyRewardToast.tone === 'success'
                ? 'bg-emerald-600/95 border-emerald-400 text-white'
                : 'bg-slate-900/95 border-amber-400/70 text-white'
            }`}
          >
            <span className="text-lg shrink-0 mt-0.5">
              {dailyRewardToast.tone === 'success' ? '✨' : '🔁'}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-extrabold leading-snug">{dailyRewardToast.title}</div>
              <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">
                {dailyRewardToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDailyRewardToast(null)}
              className="text-white/80 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="ปิดการแจ้งเตือน"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Offline Mode Indicator Toast */}
      <OfflineIndicator />

      {/* Footer */}
      <Footer />
    </div>
  );
}
