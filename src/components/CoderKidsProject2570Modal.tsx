import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  CalendarClock,
  ShieldCheck,
  HeartHandshake,
  Trophy,
  FileText,
  Printer,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Award,
  ThumbsUp,
  SlidersHorizontal,
  Star,
  Check,
  Search,
  Sparkles,
  RefreshCw,
  Info,
  UserCheck,
  GraduationCap,
  Lock,
  BookOpen,
  Code2,
  ExternalLink,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Users,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { ShowcaseProject, UserProfile } from '../types/index.ts';
import { soundEffects } from '../utils/soundEffects.ts';
import {
  getImmediatePorPor5Roster,
  PORPOR5_SYNC_EVENT,
  syncPorPor5RosterWithCloud,
  type PorPor5StudentRecord,
} from '../utils/porPor5SyncStore.ts';
import { loadExamHistory } from '../utils/examHistoryStore.ts';
import { formatStudentDisplayName, matchesFlexibleSearch } from '../utils/studentSearchUtils.ts';
import { buildPaginationItems } from '../utils/leaderboardUtils.ts';
import {
  CODER_KIDS_PROJECT_2570_META,
  RESOURCE_SKILL_CRITERIA,
  SATISFACTION_ITEMS,
  autoComputeBehaviorRecordForStudent,
  autoComputePracticeSessionsFromData,
  autoComputeResourceSkillFromLog,
  autoComputeStudentPracticeSessions,
  buildEffectiveDigitalResourceLogs,
  computeBehaviorSummary,
  computeCodingArtifactSummary,
  computeDigitalResourceRegistrySummary,
  computePracticeHoursSummary,
  computeProject2570Summary,
  computeSatisfactionSummary,
  evaluateBehaviorRecord,
  evaluateCodingArtifact,
  evaluateResourceSkillRecord,
  getActivityQuickLaunchTabsForGrade,
  getBehaviorCriteriaForActivity,
  loadProject2570LocalState,
  matchesStudentIdentity,
  rankContestProjects,
  resolveEffectiveBehaviorRecords,
  resolveEffectiveResourceSkillEvals,
  saveProject2570LocalState,
  type BehaviorDiscussionRecord,
  type BehaviorEvaluatorRole,
  type CodingArtifactEvalRecord,
  type ContestJudgeRubric,
  type PracticeSessionRecord,
  type Project2570LocalState,
  type ProjectActivityNo,
  type ResourceSkillEvalRecord,
  type ResourceSkillEvaluatorRole,
  type SatisfactionSurveyRecord,
} from '../utils/coderKidsProject2570Store.ts';
import {
  deleteProject2570BehaviorEvalFromFirestore,
  deleteProject2570RecordFromFirestore,
  deleteProject2570SurveyFromFirestore,
  firebaseAuth,
  isCloudFirestoreReadyForUser,
  listProject2570BehaviorEvalsFromFirestore,
  listProject2570RecordsFromFirestore,
  listProject2570ResourceLogsFromFirestore,
  listProject2570SurveysFromFirestore,
  saveProject2570BehaviorEvalToFirestore,
  saveProject2570RecordToFirestore,
  saveProject2570ResourceLogToFirestore,
  saveProject2570SurveyToFirestore,
  type CloudProject2570ResourceLog,
} from '../services/firestoreService.ts';
import {
  DIGITAL_LEARNING_RESOURCES_CATALOG,
  DIGITAL_RESOURCE_LOG_EVENT,
  formatThaiShortDate,
  getDigitalResourcesForGrade,
  getDigitalResourceTitle,
  loadLocalDigitalResourceLogs,
  mergeDigitalResourceLogs,
  recordDigitalResourceAccess,
  saveLocalDigitalResourceLogs,
} from '../utils/digitalResourceTracker.ts';
import {
  computeGradeCurriculumProgress,
  getGradeRequirementLabel,
  normalizeCurriculumGrade,
  type CurriculumGradeLevel,
} from '../utils/missionNavigation.ts';
import { printElementInIframe } from '../utils/printDocument.ts';
import { StudentRosterCombobox } from './StudentRosterCombobox.tsx';
import {
  buildGradeCohortReportData,
  buildIndividualStudentReportData,
  extractSortedRoomsForGrade,
  getNormalizedRoomLabel,
  type Project2570GradeReportFilter,
} from '../utils/project2570ReportBuilder.ts';

export type Project2570TabId =
  | 'schedule'
  | 'resources'
  | 'behavior'
  | 'satisfaction'
  | 'contest'
  | 'reports';

export interface ContestCertificatePayload {
  studentName: string;
  projectTitle: string;
  awardTitle: string;
}

interface CoderKidsProject2570ModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: Project2570TabId;
  currentProfile: UserProfile;
  profiles?: UserProfile[];
  currentPoints?: number;
  moduleProgress?: {
    safety?: boolean;
    thinking?: boolean;
    codingLab?: boolean;
    showcase?: boolean;
  };
  claimedActivities?: readonly string[];
  gradeLevel?: CurriculumGradeLevel;
  projects: ShowcaseProject[];
  isAdmin?: boolean;
  onIssueContestCertificate?: (payload: ContestCertificatePayload) => void;
  onRewardPoints?: (points: number, reason: string, opts?: { uniqueKey?: string }) => void;
  onNavigateModule?: (tab: string, subSection?: string) => void;
}

type Project2570ReportDocId = 'full' | 'resources' | 'student' | 'grade' | 1 | 2 | 3 | 4;

const REPORT_VIEWS: { id: Exclude<Project2570ReportDocId, 'student' | 'grade'>; label: string; deliverableRef: string }[] = [
  { id: 'full', label: 'รายงานสรุปผลโครงการฉบับสมบูรณ์', deliverableRef: 'ผลผลิตข้อ 14' },
  { id: 1, label: 'รายงานผลกิจกรรมที่ 1: ห้องเรียน ICT ปลอดภัย', deliverableRef: 'ผลผลิตข้อ 5' },
  { id: 2, label: 'รายงานผลกิจกรรมที่ 2: คิดอย่างนักโค้ดดิ้ง', deliverableRef: 'ผลผลิตข้อ 7' },
  { id: 3, label: 'รายงานผลกิจกรรมที่ 3: ชั่วโมงโปรแกรมเมอร์รุ่นจิ๋ว', deliverableRef: 'ผลผลิตข้อ 11' },
  { id: 4, label: 'รายงานผลกิจกรรมที่ 4: สุดยอดนักสร้างสรรค์ดิจิทัล', deliverableRef: 'ผลผลิตข้อ 13' },
  { id: 'resources', label: 'ทะเบียนบันทึกการใช้แหล่งเรียนรู้ดิจิทัล', deliverableRef: 'ผลผลิตข้อ 9' },
];

export const CoderKidsProject2570Modal: React.FC<CoderKidsProject2570ModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'schedule',
  currentProfile,
  profiles,
  currentPoints,
  moduleProgress,
  claimedActivities,
  gradeLevel,
  projects,
  isAdmin = false,
  onIssueContestCertificate,
  onRewardPoints,
  onNavigateModule,
}) => {
  const effectiveCurriculumGrade = useMemo(
    () => gradeLevel ?? normalizeCurriculumGrade(currentProfile.grade, 'ป.4'),
    [gradeLevel, currentProfile.grade]
  );
  const gradeCurriculumSummary = useMemo(
    () => computeGradeCurriculumProgress(claimedActivities || [], effectiveCurriculumGrade),
    [claimedActivities, effectiveCurriculumGrade]
  );
  const [activeTab, setActiveTab] = useState<Project2570TabId>(initialTab);
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const resourceSkillFormRef = useRef<HTMLFormElement>(null);
  const behaviorFormRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<Project2570LocalState>(() => loadProject2570LocalState());
  const [digitalResourceLogs, setDigitalResourceLogs] = useState<CloudProject2570ResourceLog[]>(() =>
    loadLocalDigitalResourceLogs()
  );
  const [activityFilter, setActivityFilter] = useState<'all' | ProjectActivityNo>('all');
  const [sessionSearchQuery, setSessionSearchQuery] = useState('');
  const [codingArtifactSearchQuery, setCodingArtifactSearchQuery] = useState('');
  const [resourceSearchQuery, setResourceSearchQuery] = useState('');
  const [resourceSkillRoleFilter, setResourceSkillRoleFilter] = useState<
    'all' | ResourceSkillEvaluatorRole
  >('all');
  const [showResourceSkillFormulaInfo, setShowResourceSkillFormulaInfo] = useState(false);
  const [behaviorSearchQuery, setBehaviorSearchQuery] = useState('');
  const [behaviorActivityFilter, setBehaviorActivityFilter] = useState<'all' | ProjectActivityNo>('all');
  const [behaviorRoleFilter, setBehaviorRoleFilter] = useState<'all' | BehaviorEvaluatorRole>('all');
  const [showBehaviorFormulaInfo, setShowBehaviorFormulaInfo] = useState(false);
  const [showHoursFormulaInfo, setShowHoursFormulaInfo] = useState(false);
  const [surveySearchQuery, setSurveySearchQuery] = useState('');
  const [contestSearchQuery, setContestSearchQuery] = useState('');
  const [contestPage, setContestPage] = useState(1);
  const contestListRef = useRef<HTMLDivElement | null>(null);
  const [reportDocId, setReportDocId] = useState<Project2570ReportDocId>('full');
  // Teacher-only A4 report search & filter states (individual student + grade/classroom level)
  const [teacherStudentReportGradeFilter, setTeacherStudentReportGradeFilter] =
    useState<Project2570GradeReportFilter>('all');
  const [teacherStudentReportSearch, setTeacherStudentReportSearch] = useState('');
  const [selectedReportStudentId, setSelectedReportStudentId] = useState<string>('');
  const [teacherGradeReportFilter, setTeacherGradeReportFilter] =
    useState<Project2570GradeReportFilter>('all');
  const [teacherGradeReportRoom, setTeacherGradeReportRoom] = useState<string>('all');
  const [teacherGradeReportSearch, setTeacherGradeReportSearch] = useState('');
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);

  // Add Practice Session Form State
  const [showAddSession, setShowAddSession] = useState(false);
  const [newSession, setNewSession] = useState<{
    activityNo: ProjectActivityNo;
    weekLabel: string;
    dateText: string;
    title: string;
    gradeTarget: PracticeSessionRecord['gradeTarget'];
    hours: number;
    participantCount: number;
    targetParticipants: number;
    instructor: string;
    notes: string;
  }>({
    activityNo: 3,
    weekLabel: 'ครั้งที่ 9',
    dateText: 'ก.ค. 2570',
    title: '',
    gradeTarget: 'ป.4–ป.6',
    hours: 2,
    participantCount: 115,
    targetParticipants: 120,
    instructor: 'นายนุสรณ์ อ่อนทอง',
    notes: '',
  });

  // Behavior & Discussion Form State
  const [newBehavior, setNewBehavior] = useState<{
    studentName: string;
    gradeRoom: string;
    activityNo: ProjectActivityNo;
    safeUsage: number;
    ethicsCopyright: number;
    mediaLiteracy: number;
    digitalEmpathy: number;
    discussionParticipation: number;
    discussionReasoning: number;
    notes: string;
  }>({
    studentName: '',
    gradeRoom: isAdmin ? '' : currentProfile.grade || 'ป.4/1',
    activityNo: 1,
    safeUsage: 4,
    ethicsCopyright: 4,
    mediaLiteracy: 4,
    digitalEmpathy: 4,
    discussionParticipation: 4,
    discussionReasoning: 3,
    notes: '',
  });

  // Activity 3 Basic Coding Artifact Form State (Deliverable #10 / KPI #1)
  const [newCodingArtifact, setNewCodingArtifact] = useState<{
    studentName: string;
    gradeRoom: string;
    tool: CodingArtifactEvalRecord['tool'];
    artifactTitle: string;
    problemSolving: number;
    blockLogic: number;
    debugging: number;
    realLifeUse: number;
    notes: string;
  }>({
    studentName: '',
    gradeRoom: isAdmin ? '' : currentProfile.grade || 'ป.4/1',
    tool: 'Scratch',
    artifactTitle: '',
    problemSolving: 4,
    blockLogic: 4,
    debugging: 3,
    realLifeUse: 4,
    notes: '',
  });

  // Digital Resource Skill Assessment Form State (Deliverable #9 / KPI #4)
  const [newResourceSkill, setNewResourceSkill] = useState<{
    studentName: string;
    gradeRoom: string;
    accessSafe: number;
    searchInfo: number;
    applyLearning: number;
    selfDirected: number;
    notes: string;
  }>({
    studentName: '',
    gradeRoom: isAdmin ? '' : currentProfile.grade || 'ป.4/1',
    accessSafe: 4,
    searchInfo: 4,
    applyLearning: 4,
    selfDirected: 4,
    notes: '',
  });

  // Satisfaction & Search/Presentation Questionnaire Form State (8 items — KPI #2 & KPI #4)
  const [surveyForm, setSurveyForm] = useState<{
    respondentName: string;
    gradeRoom: string;
    q1Content: number;
    q2CodingFun: number;
    q3SafetyAware: number;
    q4ToolsMedia: number;
    q5Overall: number;
    q6SearchPresent: number;
    q7DigitalResources: number;
    q8SelfLearning: number;
    favoriteActivity: ProjectActivityNo;
    suggestion: string;
  }>({
    respondentName: currentProfile.name || '',
    gradeRoom: currentProfile.grade || 'ป.4/1',
    q1Content: 5,
    q2CodingFun: 5,
    q3SafetyAware: 5,
    q4ToolsMedia: 5,
    q5Overall: 5,
    q6SearchPresent: 5,
    q7DigitalResources: 5,
    q8SelfLearning: 5,
    favoriteActivity: 3,
    suggestion: '',
  });
  const [surveySubmittedBanner, setSurveySubmittedBanner] = useState(false);

  // Contest Judge Rubric Editing State
  const [editingRubricProjectId, setEditingRubricProjectId] = useState<string | null>(null);
  const [rubricDraft, setRubricDraft] = useState<ContestJudgeRubric | null>(null);

  const currentLearnerUid = firebaseAuth.currentUser?.uid || currentProfile.id || 'local_learner';

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSurveyForm((prev) => ({
        ...prev,
        respondentName: prev.respondentName || currentProfile.name || '',
        gradeRoom: prev.gradeRoom || currentProfile.grade || 'ป.4/1',
      }));
      if (isAdmin) {
        const cleanTeacherGrade = (val: string) =>
          val && val === currentProfile.grade ? '' : val;
        setNewBehavior((prev) => ({ ...prev, gradeRoom: cleanTeacherGrade(prev.gradeRoom) }));
        setNewCodingArtifact((prev) => ({ ...prev, gradeRoom: cleanTeacherGrade(prev.gradeRoom) }));
        setNewResourceSkill((prev) => ({ ...prev, gradeRoom: cleanTeacherGrade(prev.gradeRoom) }));
      } else {
        setNewBehavior((prev) => ({
          ...prev,
          studentName: currentProfile.name || prev.studentName || '',
          gradeRoom: currentProfile.grade || prev.gradeRoom || 'ป.4/1',
        }));
        setNewResourceSkill((prev) => ({
          ...prev,
          studentName: currentProfile.name || prev.studentName || '',
          gradeRoom: currentProfile.grade || prev.gradeRoom || 'ป.4/1',
        }));
      }
    }
  }, [isOpen, initialTab, isAdmin, currentProfile.name, currentProfile.grade]);

  // Reset scroll container to top whenever switching tabs
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  // Persist local state whenever updated
  useEffect(() => {
    saveProject2570LocalState(state);
  }, [state]);

  // Keep local digital resource access logs synced live via event listener
  useEffect(() => {
    if (!isOpen) return;
    setDigitalResourceLogs(loadLocalDigitalResourceLogs());
    const handleResourceEvent = (ev: Event) => {
      const custom = ev as CustomEvent<CloudProject2570ResourceLog[]>;
      if (Array.isArray(custom.detail)) {
        setDigitalResourceLogs((prev) => mergeDigitalResourceLogs(custom.detail, prev));
      } else {
        setDigitalResourceLogs((prev) =>
          mergeDigitalResourceLogs(loadLocalDigitalResourceLogs(), prev)
        );
      }
    };
    window.addEventListener(DIGITAL_RESOURCE_LOG_EVENT, handleResourceEvent);
    return () => window.removeEventListener(DIGITAL_RESOURCE_LOG_EVENT, handleResourceEvent);
  }, [isOpen]);

  // Hydrate cloud Firestore records, student self-evaluations, resource logs & surveys when opened
  useEffect(() => {
    if (!isOpen || !isCloudFirestoreReadyForUser()) return;
    let cancelled = false;
    (async () => {
      try {
        const [cloudRecords, cloudSurveys, cloudStudentBehaviorEvals, cloudResourceLogs] =
          await Promise.all([
            listProject2570RecordsFromFirestore(),
            listProject2570SurveysFromFirestore(isAdmin),
            listProject2570BehaviorEvalsFromFirestore(isAdmin),
            listProject2570ResourceLogsFromFirestore(isAdmin),
          ]);
        if (cancelled) return;

        if (cloudResourceLogs.length > 0) {
          setDigitalResourceLogs((prev) => mergeDigitalResourceLogs(prev, cloudResourceLogs));
        }

        if (
          cloudRecords.length > 0 ||
          cloudSurveys.length > 0 ||
          cloudStudentBehaviorEvals.length > 0
        ) {
          setState((prev) => {
            const nextSessions = [...prev.sessions];
            const nextBehaviors = [...prev.behaviorRecords];
            const nextCodingArtifacts = [...prev.codingArtifactEvals];
            const nextResourceSkills = [...prev.resourceSkillEvals];
            const nextRubrics = { ...prev.contestRubrics };
            let hasCloudManualSession = false;

            for (const rec of cloudRecords) {
              try {
                const parsed = JSON.parse(rec.payloadJson);
                if (rec.recordType === 'practice_session' && parsed && parsed.id) {
                  const isManualSession =
                    !parsed.isAutoGenerated &&
                    !(parsed.status === 'planned' && Number(parsed.participantCount || 0) === 0);
                  if (isManualSession) {
                    hasCloudManualSession = true;
                  }
                  const idx = nextSessions.findIndex((s) => s.id === parsed.id);
                  if (idx >= 0) nextSessions[idx] = { ...nextSessions[idx], ...parsed };
                  else nextSessions.push(parsed);
                } else if (rec.recordType === 'behavior_eval' && parsed && parsed.id) {
                  const normalized: BehaviorDiscussionRecord = {
                    ...parsed,
                    evaluatorRole: parsed.evaluatorRole === 'student' ? 'student' : 'teacher',
                  };
                  const idx = nextBehaviors.findIndex((b) => b.id === normalized.id);
                  if (idx >= 0) nextBehaviors[idx] = { ...nextBehaviors[idx], ...normalized };
                  else nextBehaviors.unshift(normalized);
                } else if (rec.recordType === 'coding_artifact_eval' && parsed && parsed.id) {
                  const idx = nextCodingArtifacts.findIndex((a) => a.id === parsed.id);
                  if (idx >= 0) nextCodingArtifacts[idx] = { ...nextCodingArtifacts[idx], ...parsed };
                  else nextCodingArtifacts.unshift(parsed);
                } else if (rec.recordType === 'resource_skill_eval' && parsed && parsed.id) {
                  const idx = nextResourceSkills.findIndex((r) => r.id === parsed.id);
                  if (idx >= 0) nextResourceSkills[idx] = { ...nextResourceSkills[idx], ...parsed };
                  else nextResourceSkills.unshift(parsed);
                } else if (rec.recordType === 'contest_rubric' && parsed && parsed.projectId) {
                  nextRubrics[parsed.projectId] = parsed;
                }
              } catch {
                // Skip malformed JSON
              }
            }

            for (const ev of cloudStudentBehaviorEvals) {
              const mapped: BehaviorDiscussionRecord = {
                id: ev.id,
                ownerId: ev.ownerId,
                evaluatorRole: 'student',
                evaluatorName: ev.studentName,
                studentName: ev.studentName,
                gradeRoom: ev.gradeRoom,
                activityNo: ev.activityNo,
                dateText: ev.dateText,
                safeUsage: ev.safeUsage,
                ethicsCopyright: ev.ethicsCopyright,
                mediaLiteracy: ev.mediaLiteracy,
                digitalEmpathy: ev.digitalEmpathy,
                discussionParticipation: ev.discussionParticipation,
                discussionReasoning: ev.discussionReasoning,
                notes: ev.notes || '',
              };
              const idx = nextBehaviors.findIndex((b) => b.id === mapped.id);
              if (idx >= 0) nextBehaviors[idx] = mapped;
              else nextBehaviors.unshift(mapped);
            }

            const mergedSurveys = [...prev.surveys];
            for (const s of cloudSurveys) {
              const idx = mergedSurveys.findIndex((item) => item.id === s.id);
              const mapped: SatisfactionSurveyRecord = {
                id: s.id,
                ownerId: s.ownerId,
                respondentName: s.respondentName,
                gradeRoom: s.gradeRoom,
                q1Content: s.q1Content,
                q2CodingFun: s.q2CodingFun,
                q3SafetyAware: s.q3SafetyAware,
                q4ToolsMedia: s.q4ToolsMedia,
                q5Overall: s.q5Overall,
                q6SearchPresent: s.q6SearchPresent,
                q7DigitalResources: s.q7DigitalResources,
                q8SelfLearning: s.q8SelfLearning,
                favoriteActivity: s.favoriteActivity,
                suggestion: s.suggestion || '',
                createdAtIso: s.createdAtIso,
              };
              if (idx >= 0) mergedSurveys[idx] = mapped;
              else mergedSurveys.unshift(mapped);
            }

            return {
              ...prev,
              sessions: nextSessions,
              behaviorRecords: nextBehaviors,
              codingArtifactEvals: nextCodingArtifacts,
              resourceSkillEvals: nextResourceSkills,
              contestRubrics: nextRubrics,
              surveys: mergedSurveys,
              autoSyncHours: hasCloudManualSession ? false : prev.autoSyncHours,
            };
          });
        }
      } catch {
        // Offline-first fallback already active
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAdmin]);

  const examHistory = useMemo(() => (isOpen ? loadExamHistory() : []), [isOpen]);

  // Live data from PorPor5 (immediate + Cloud Firestore/Google Sheets sync + live cross-modal event sync)
  const [roster, setRoster] = useState<PorPor5StudentRecord[]>(() =>
    getImmediatePorPor5Roster({
      currentProfile,
      profiles,
      currentPoints,
      moduleProgress,
      claimedActivities,
      examHistory: loadExamHistory(),
    })
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const latestExams = loadExamHistory();
    setRoster(
      getImmediatePorPor5Roster({
        currentProfile,
        profiles,
        currentPoints,
        moduleProgress,
        claimedActivities,
        examHistory: latestExams,
      })
    );

    syncPorPor5RosterWithCloud({
      currentProfile,
      profiles,
      currentPoints,
      moduleProgress,
      claimedActivities,
      examHistory: latestExams,
    })
      .then((res) => {
        if (!cancelled && res.records.length > 0) {
          setRoster(res.records);
        }
      })
      .catch(() => {
        // Keep immediate local roster if offline
      });

    const handleSyncEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<
        PorPor5StudentRecord[] | { records?: PorPor5StudentRecord[] }
      >;
      const incoming = Array.isArray(customEv.detail)
        ? customEv.detail
        : customEv.detail?.records;
      if (Array.isArray(incoming)) {
        setRoster(incoming);
      } else {
        setRoster(
          getImmediatePorPor5Roster({
            currentProfile,
            profiles,
            currentPoints,
            moduleProgress,
            claimedActivities,
            examHistory: loadExamHistory(),
          })
        );
      }
    };

    window.addEventListener(PORPOR5_SYNC_EVENT, handleSyncEvent);
    return () => {
      cancelled = true;
      window.removeEventListener(PORPOR5_SYNC_EVENT, handleSyncEvent);
    };
  }, [isOpen, currentProfile, profiles, currentPoints, moduleProgress, claimedActivities]);

  // Students always see their own personal auto-calculated 40-hour progress;
  // teachers can toggle between class-wide auto-calc and manual editing.
  const isAutoSyncHours = !isAdmin ? true : state.autoSyncHours !== false;

  const autoCalcResult = useMemo(() => {
    if (!isAdmin) {
      return autoComputeStudentPracticeSessions({
        sessions: state.sessions,
        studentUid: currentLearnerUid,
        studentName: currentProfile.name || '',
        roster,
        gradeLevel: effectiveCurriculumGrade,
        moduleProgress,
        claimedActivities,
        projects,
        behaviorRecords: state.behaviorRecords,
        surveys: state.surveys,
        examHistory,
        codingArtifactEvals: state.codingArtifactEvals,
      });
    }
    return autoComputePracticeSessionsFromData({
      sessions: state.sessions,
      roster,
      projects,
      behaviorRecords: state.behaviorRecords,
      surveys: state.surveys,
      examHistory,
      codingArtifactEvals: state.codingArtifactEvals,
    });
  }, [
    isAdmin,
    state.sessions,
    currentLearnerUid,
    currentProfile.name,
    roster,
    effectiveCurriculumGrade,
    moduleProgress,
    claimedActivities,
    projects,
    state.behaviorRecords,
    state.surveys,
    examHistory,
    state.codingArtifactEvals,
  ]);

  const effectiveSessions = useMemo(
    () => (!isAdmin || isAutoSyncHours ? autoCalcResult.sessions : state.sessions),
    [isAdmin, isAutoSyncHours, autoCalcResult.sessions, state.sessions]
  );

  const hoursSummary = useMemo(
    () => computePracticeHoursSummary(effectiveSessions),
    [effectiveSessions]
  );

  const studentCompletedActivitiesCount = useMemo(() => {
    return ([1, 2, 3, 4] as ProjectActivityNo[]).filter(
      (actNo) => autoCalcResult.byActivity[actNo].completedStudents >= 1
    ).length;
  }, [autoCalcResult]);

  const activeBehaviorCriteria = useMemo(
    () => getBehaviorCriteriaForActivity(newBehavior.activityNo),
    [newBehavior.activityNo]
  );

  const selectedBehaviorActMeta = useMemo(
    () =>
      CODER_KIDS_PROJECT_2570_META.activities.find(
        (a) => a.activityNo === newBehavior.activityNo
      ) || CODER_KIDS_PROJECT_2570_META.activities[0],
    [newBehavior.activityNo]
  );

  const filteredSessions = useMemo(() => {
    const byActivity =
      activityFilter === 'all'
        ? effectiveSessions
        : effectiveSessions.filter((s) => s.activityNo === activityFilter);
    if (!sessionSearchQuery.trim()) return byActivity;
    return byActivity.filter((s) =>
      matchesFlexibleSearch(
        sessionSearchQuery,
        [
          s.weekLabel,
          s.dateText,
          s.title,
          s.instructor,
          s.notes,
          s.deliverableRef,
          `กิจกรรมที่ ${s.activityNo}`,
        ],
        [s.gradeTarget]
      )
    );
  }, [effectiveSessions, activityFilter, sessionSearchQuery]);

  const filteredHoursSummary = useMemo(
    () => computePracticeHoursSummary(filteredSessions),
    [filteredSessions]
  );
  const isSessionFilterActive = activityFilter !== 'all' || sessionSearchQuery.trim().length > 0;

  // Effective digital resource logs (shared by Tab 2, Tab 3 auto-behavior evaluation, and Tab 6 A4 Report)
  const effectiveResourceLogs = useMemo(
    () => buildEffectiveDigitalResourceLogs(digitalResourceLogs, roster),
    [digitalResourceLogs, roster]
  );

  const autoSyncBehavior = state.autoSyncBehavior !== false;

  const effectiveBehaviorRecords = useMemo(
    () =>
      resolveEffectiveBehaviorRecords({
        roster,
        manualBehaviorRecords: state.behaviorRecords,
        autoEvaluateBehavior: autoSyncBehavior,
        effectiveResourceLogs,
        projects,
        codingArtifactEvals: state.codingArtifactEvals,
        surveys: state.surveys,
      }),
    [
      roster,
      state.behaviorRecords,
      autoSyncBehavior,
      effectiveResourceLogs,
      projects,
      state.codingArtifactEvals,
      state.surveys,
    ]
  );

  // Scope visible behavior records: teachers see all (system auto + teacher + student self-evals);
  // students strictly see ONLY their own self-evaluations, system auto-evaluations, and teacher evaluations of themselves.
  const visibleBehaviorRecords = useMemo(() => {
    if (isAdmin) return effectiveBehaviorRecords;
    return effectiveBehaviorRecords.filter((rec) =>
      matchesStudentIdentity(rec, {
        uid: currentLearnerUid,
        name: currentProfile.name,
      })
    );
  }, [isAdmin, effectiveBehaviorRecords, currentProfile.name, currentLearnerUid]);

  const visibleBehaviorRoleCounts = useMemo(() => {
    let system = 0;
    let teacher = 0;
    let student = 0;
    for (const r of visibleBehaviorRecords) {
      if (r.evaluatorRole === 'system') system += 1;
      else if (r.evaluatorRole === 'student') student += 1;
      else teacher += 1;
    }
    return { total: visibleBehaviorRecords.length, system, teacher, student };
  }, [visibleBehaviorRecords]);

  const filteredBehaviorRecords = useMemo(() => {
    const byRole =
      behaviorRoleFilter === 'all'
        ? visibleBehaviorRecords
        : visibleBehaviorRecords.filter((rec) =>
            behaviorRoleFilter === 'student'
              ? rec.evaluatorRole === 'student'
              : behaviorRoleFilter === 'system'
              ? rec.evaluatorRole === 'system'
              : rec.evaluatorRole !== 'student' && rec.evaluatorRole !== 'system'
          );
    const byActivity =
      behaviorActivityFilter === 'all'
        ? byRole
        : byRole.filter((rec) => rec.activityNo === behaviorActivityFilter);
    if (!behaviorSearchQuery.trim()) return byActivity;
    return byActivity.filter((rec) =>
      matchesFlexibleSearch(
        behaviorSearchQuery,
        [
          rec.studentName,
          rec.dateText,
          rec.notes,
          rec.evaluatorName || '',
          rec.evaluatorRole === 'system'
            ? 'ระบบประเมินอัตโนมัติ'
            : rec.evaluatorRole === 'student'
            ? 'นักเรียนประเมินตนเอง'
            : 'ครูประเมิน',
          `กิจกรรมที่ ${rec.activityNo}`,
        ],
        [rec.gradeRoom]
      )
    );
  }, [visibleBehaviorRecords, behaviorRoleFilter, behaviorActivityFilter, behaviorSearchQuery]);

  const filteredBehaviorSummary = useMemo(
    () => computeBehaviorSummary(filteredBehaviorRecords),
    [filteredBehaviorRecords]
  );
  const isBehaviorFilterActive =
    behaviorRoleFilter !== 'all' ||
    behaviorActivityFilter !== 'all' ||
    behaviorSearchQuery.trim().length > 0;

  const selectedBehaviorAutoPreview = useMemo(() => {
    if (!isAdmin || !newBehavior.studentName.trim()) return null;
    const matchedStudent = roster.find((stu) =>
      matchesStudentIdentity({ ownerId: stu.id, studentName: stu.name }, { name: newBehavior.studentName })
    );
    if (!matchedStudent) return null;
    const identity = { uid: matchedStudent.id, name: matchedStudent.name };
    const matchedLog = effectiveResourceLogs.find((l) =>
      matchesStudentIdentity({ ownerId: l.ownerId, studentName: l.studentName }, identity)
    );
    const matchedProjects = projects.filter((p) =>
      matchesStudentIdentity({ studentName: p.studentName }, identity)
    );
    const matchedArtifacts = state.codingArtifactEvals.filter((a) =>
      matchesStudentIdentity({ studentName: a.studentName }, identity)
    );
    const matchedSurveys = state.surveys.filter((s) =>
      matchesStudentIdentity({ ownerId: s.ownerId, respondentName: s.respondentName }, identity)
    );
    const matchedSelfEval = state.behaviorRecords.find(
      (b) =>
        b.evaluatorRole === 'student' &&
        b.activityNo === newBehavior.activityNo &&
        matchesStudentIdentity(b, identity)
    );
    return autoComputeBehaviorRecordForStudent({
      student: matchedStudent,
      activityNo: newBehavior.activityNo,
      resourceLog: matchedLog,
      studentProjects: matchedProjects,
      studentCodingArtifacts: matchedArtifacts,
      studentSelfEval: matchedSelfEval,
      studentSurveys: matchedSurveys,
    });
  }, [
    isAdmin,
    newBehavior.studentName,
    newBehavior.activityNo,
    roster,
    effectiveResourceLogs,
    projects,
    state.codingArtifactEvals,
    state.surveys,
    state.behaviorRecords,
  ]);

  const myOwnSurvey = useMemo(() => {
    const mySurveyId = `sat_${currentLearnerUid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    return (
      state.surveys.find(
        (s) =>
          s.id === mySurveyId ||
          s.ownerId === currentLearnerUid ||
          matchesStudentIdentity(s, { uid: currentLearnerUid, name: currentProfile.name })
      ) || null
    );
  }, [state.surveys, currentLearnerUid, currentProfile.name]);

  // Pre-fill student's existing survey if they revisit the Questionnaire tab
  useEffect(() => {
    if (!isOpen || isAdmin || !myOwnSurvey) return;
    setSurveyForm({
      respondentName: myOwnSurvey.respondentName,
      gradeRoom: myOwnSurvey.gradeRoom,
      q1Content: myOwnSurvey.q1Content,
      q2CodingFun: myOwnSurvey.q2CodingFun,
      q3SafetyAware: myOwnSurvey.q3SafetyAware,
      q4ToolsMedia: myOwnSurvey.q4ToolsMedia,
      q5Overall: myOwnSurvey.q5Overall,
      q6SearchPresent: myOwnSurvey.q6SearchPresent ?? myOwnSurvey.q4ToolsMedia,
      q7DigitalResources: myOwnSurvey.q7DigitalResources ?? myOwnSurvey.q4ToolsMedia,
      q8SelfLearning: myOwnSurvey.q8SelfLearning ?? myOwnSurvey.q5Overall,
      favoriteActivity: myOwnSurvey.favoriteActivity,
      suggestion: myOwnSurvey.suggestion || '',
    });
  }, [isOpen, isAdmin, myOwnSurvey]);

  const filteredSurveys = useMemo(() => {
    if (!surveySearchQuery.trim()) return state.surveys;
    return state.surveys.filter((s) =>
      matchesFlexibleSearch(
        surveySearchQuery,
        [s.respondentName, s.suggestion, `กิจกรรมที่ ${s.favoriteActivity}`],
        [s.gradeRoom]
      )
    );
  }, [state.surveys, surveySearchQuery]);

  const filteredSatisfactionSummary = useMemo(
    () => computeSatisfactionSummary(filteredSurveys),
    [filteredSurveys]
  );
  const isSurveyFilterActive = surveySearchQuery.trim().length > 0;

  const favoriteActivityBreakdown = useMemo(() => {
    const counts: Record<ProjectActivityNo, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const s of filteredSurveys) {
      if (counts[s.favoriteActivity] !== undefined) {
        counts[s.favoriteActivity] += 1;
      }
    }
    return counts;
  }, [filteredSurveys]);

  const contestRankings = useMemo(
    () => rankContestProjects(projects, state.contestRubrics, state.contestExtraVotes),
    [projects, state.contestRubrics, state.contestExtraVotes]
  );

  const filteredContestRankings = useMemo(() => {
    if (!contestSearchQuery.trim()) return contestRankings;
    return contestRankings.filter((entry) =>
      matchesFlexibleSearch(
        contestSearchQuery,
        [
          entry.project.title,
          entry.project.studentName,
          entry.project.tool,
          entry.project.description,
          entry.awardTier,
          ...(entry.project.tags || []),
        ],
        [entry.project.grade]
      )
    );
  }, [contestRankings, contestSearchQuery]);

  const CONTEST_PAGE_SIZE = 10;
  const contestTotalPages = Math.max(
    1,
    Math.ceil(filteredContestRankings.length / CONTEST_PAGE_SIZE)
  );
  const safeContestPage = Math.max(1, Math.min(contestTotalPages, contestPage));
  const contestStartIdx = (safeContestPage - 1) * CONTEST_PAGE_SIZE;
  const paginatedContestRankings = useMemo(
    () =>
      filteredContestRankings.slice(
        contestStartIdx,
        contestStartIdx + CONTEST_PAGE_SIZE
      ),
    [filteredContestRankings, contestStartIdx]
  );
  const contestPaginationItems = useMemo(
    () => buildPaginationItems(safeContestPage, contestTotalPages),
    [safeContestPage, contestTotalPages]
  );

  useEffect(() => {
    setContestPage(1);
  }, [contestSearchQuery]);

  const handleChangeContestPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(contestTotalPages, nextPage));
    soundEffects.play('click');
    setContestPage(clamped);
    contestListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Activity 3 Basic Coding Artifacts (privacy-isolated for students)
  const visibleCodingArtifacts = useMemo(() => {
    if (isAdmin) return state.codingArtifactEvals;
    return state.codingArtifactEvals.filter((rec) =>
      matchesStudentIdentity(rec, { uid: currentLearnerUid, name: currentProfile.name })
    );
  }, [isAdmin, state.codingArtifactEvals, currentLearnerUid, currentProfile.name]);

  const filteredCodingArtifacts = useMemo(() => {
    if (!codingArtifactSearchQuery.trim()) return visibleCodingArtifacts;
    return visibleCodingArtifacts.filter((rec) =>
      matchesFlexibleSearch(
        codingArtifactSearchQuery,
        [rec.studentName, rec.artifactTitle, rec.tool, rec.notes, rec.evaluatorName],
        [rec.gradeRoom]
      )
    );
  }, [visibleCodingArtifacts, codingArtifactSearchQuery]);

  const visibleCodingArtifactSummary = useMemo(
    () => computeCodingArtifactSummary(filteredCodingArtifacts),
    [filteredCodingArtifacts]
  );

  // Digital Learning Resource Access Registry & Skill Assessments (uses effectiveResourceLogs defined above)

  const visibleResourceLogs = useMemo(() => {
    if (isAdmin) return effectiveResourceLogs;
    return effectiveResourceLogs.filter((log) =>
      matchesStudentIdentity(
        { ownerId: log.ownerId, studentName: log.studentName },
        { uid: currentLearnerUid, name: currentProfile.name }
      )
    );
  }, [isAdmin, effectiveResourceLogs, currentLearnerUid, currentProfile.name]);

  const filteredResourceLogs = useMemo(() => {
    if (!resourceSearchQuery.trim()) return visibleResourceLogs;
    return visibleResourceLogs.filter((log) =>
      matchesFlexibleSearch(
        resourceSearchQuery,
        [
          log.studentName,
          log.lastResourceTitle,
          ...(log.visitedResources || []).map((id) => getDigitalResourceTitle(id)),
        ],
        [log.gradeRoom]
      )
    );
  }, [visibleResourceLogs, resourceSearchQuery]);

  const studentResourceStats = useMemo(() => {
    const uniqueRes = new Set<string>();
    let visits = 0;
    for (const log of visibleResourceLogs) {
      visits += Math.max(1, Number(log.totalVisits) || 1);
      for (const rid of log.visitedResources || []) {
        uniqueRes.add(rid);
      }
    }
    return {
      totalVisits: visits,
      uniqueCount: uniqueRes.size,
    };
  }, [visibleResourceLogs]);

  const autoSyncResourceSkill = state.autoSyncResourceSkill !== false;

  const effectiveResourceSkillEvals = useMemo(
    () =>
      resolveEffectiveResourceSkillEvals({
        effectiveLogs: effectiveResourceLogs,
        manualSkillEvals: state.resourceSkillEvals,
        autoEvaluateFromRegistry: autoSyncResourceSkill,
      }),
    [effectiveResourceLogs, state.resourceSkillEvals, autoSyncResourceSkill]
  );

  const visibleResourceSkillEvals = useMemo(() => {
    if (isAdmin) return effectiveResourceSkillEvals;
    return effectiveResourceSkillEvals.filter((ev) =>
      matchesStudentIdentity(ev, { uid: currentLearnerUid, name: currentProfile.name })
    );
  }, [isAdmin, effectiveResourceSkillEvals, currentLearnerUid, currentProfile.name]);

  const resourceSkillRoleCounts = useMemo(() => {
    let system = 0;
    let teacher = 0;
    let student = 0;
    for (const ev of visibleResourceSkillEvals) {
      if (ev.evaluatorRole === 'system') system += 1;
      else if (ev.evaluatorRole === 'student') student += 1;
      else teacher += 1;
    }
    return { total: visibleResourceSkillEvals.length, system, teacher, student };
  }, [visibleResourceSkillEvals]);

  const filteredResourceSkillEvals = useMemo(() => {
    const byRole =
      !isAdmin || resourceSkillRoleFilter === 'all'
        ? visibleResourceSkillEvals
        : visibleResourceSkillEvals.filter((ev) => ev.evaluatorRole === resourceSkillRoleFilter);
    if (!isAdmin || !resourceSearchQuery.trim()) return byRole;
    return byRole.filter((ev) =>
      matchesFlexibleSearch(
        resourceSearchQuery,
        [
          ev.studentName,
          ev.notes,
          ev.evaluatorName || '',
          ev.evaluatorRole === 'system'
            ? 'ระบบประเมินอัตโนมัติ'
            : ev.evaluatorRole === 'student'
            ? 'นักเรียนประเมินตนเอง'
            : 'ครูประเมิน',
        ],
        [ev.gradeRoom]
      )
    );
  }, [isAdmin, visibleResourceSkillEvals, resourceSkillRoleFilter, resourceSearchQuery]);

  const selectedStudentResourceLog = useMemo(() => {
    if (!isAdmin || !newResourceSkill.studentName.trim()) return null;
    return (
      effectiveResourceLogs.find((log) =>
        matchesStudentIdentity(
          { ownerId: log.ownerId, studentName: log.studentName },
          { name: newResourceSkill.studentName }
        )
      ) || null
    );
  }, [isAdmin, effectiveResourceLogs, newResourceSkill.studentName]);

  const selectedStudentAutoSkill = useMemo(
    () => (selectedStudentResourceLog ? autoComputeResourceSkillFromLog(selectedStudentResourceLog) : null),
    [selectedStudentResourceLog]
  );

  const studentSkillEvalStats = useMemo(() => {
    if (visibleResourceSkillEvals.length === 0) {
      return { count: 0, avgPercent: 0, qualityLevel: '' };
    }
    let sum16 = 0;
    for (const ev of visibleResourceSkillEvals) {
      sum16 += evaluateResourceSkillRecord(ev).total16;
    }
    const avgPercent = Math.round(((sum16 / visibleResourceSkillEvals.length) / 16) * 100);
    const qualityLevel =
      avgPercent >= 85 ? 'ดีเยี่ยม' : avgPercent >= 70 ? 'ดี' : avgPercent >= 55 ? 'พอใช้' : 'ควรปรับปรุง';
    return { count: visibleResourceSkillEvals.length, avgPercent, qualityLevel };
  }, [visibleResourceSkillEvals]);

  const digitalResourceSummary = useMemo(
    () =>
      computeDigitalResourceRegistrySummary({
        logs: digitalResourceLogs,
        skillEvals: state.resourceSkillEvals,
        roster,
        autoEvaluateFromRegistry: autoSyncResourceSkill,
      }),
    [digitalResourceLogs, state.resourceSkillEvals, roster, autoSyncResourceSkill]
  );

  const filteredResourceVisitsSum = useMemo(
    () => filteredResourceLogs.reduce((acc, l) => acc + Math.max(1, Number(l.totalVisits) || 1), 0),
    [filteredResourceLogs]
  );

  // Official Project 2570 summary in Tab 6 always uses complete synchronized project datasets (4 Official KPIs)
  const projectSummary = useMemo(
    () =>
      computeProject2570Summary({
        roster,
        examHistory,
        sessions: effectiveSessions,
        behaviorRecords: state.behaviorRecords,
        surveys: state.surveys,
        contestEntries: contestRankings,
        codingArtifactEvals: state.codingArtifactEvals,
        digitalResourceLogs,
        resourceSkillEvals: state.resourceSkillEvals,
        autoEvaluateResourceSkill: autoSyncResourceSkill,
        autoEvaluateBehavior: autoSyncBehavior,
        projects,
      }),
    [
      roster,
      examHistory,
      effectiveSessions,
      state.behaviorRecords,
      state.surveys,
      contestRankings,
      state.codingArtifactEvals,
      digitalResourceLogs,
      state.resourceSkillEvals,
      autoSyncResourceSkill,
      autoSyncBehavior,
      projects,
    ]
  );

  // Strictly student-scoped personal A4 report summaries (never exposes other students' records)
  const studentOwnRosterRecord = useMemo(
    () =>
      roster.find((r) =>
        matchesStudentIdentity(
          { ownerId: r.id, studentName: r.name },
          { uid: currentLearnerUid, name: currentProfile.name }
        )
      ) || null,
    [roster, currentLearnerUid, currentProfile.name]
  );

  const studentOwnContestEntries = useMemo(
    () =>
      contestRankings.filter((entry) =>
        matchesStudentIdentity(
          { studentName: entry.project.studentName },
          { uid: currentLearnerUid, name: currentProfile.name }
        )
      ),
    [contestRankings, currentLearnerUid, currentProfile.name]
  );

  const studentPersonalBehaviorSummary = useMemo(
    () => computeBehaviorSummary(visibleBehaviorRecords),
    [visibleBehaviorRecords]
  );

  const studentPersonalKpis = useMemo(() => {
    const hasGranularTracking = Array.isArray(claimedActivities);
    const act1Complete = hasGranularTracking
      ? autoCalcResult.byActivity[1].completedStudents >= 1
      : Boolean(moduleProgress?.safety || studentOwnRosterRecord?.completedModules?.safety);
    const act3Complete = hasGranularTracking
      ? autoCalcResult.byActivity[3].completedStudents >= 1
      : Boolean(moduleProgress?.codingLab || studentOwnRosterRecord?.completedModules?.codingLab);
    const act4Complete = hasGranularTracking
      ? autoCalcResult.byActivity[4].completedStudents >= 1
      : Boolean(moduleProgress?.showcase || studentOwnRosterRecord?.completedModules?.showcase);
    const hasManualPorPor5 = Boolean(studentOwnRosterRecord?.isManualOverride);

    const kpi1Passed = Boolean(
      act3Complete ||
        ((!hasGranularTracking || hasManualPorPor5) &&
          studentOwnRosterRecord &&
          (studentOwnRosterRecord.codingScore >= 15 || studentOwnRosterRecord.indicator2 >= 3)) ||
        visibleCodingArtifacts.some((a) => evaluateCodingArtifact(a).passed)
    );
    const kpi2Passed = Boolean(
      act4Complete ||
        ((!hasGranularTracking || hasManualPorPor5) &&
          studentOwnRosterRecord &&
          (studentOwnRosterRecord.showcaseScore >= 10 || studentOwnRosterRecord.indicator3 >= 3)) ||
        studentOwnContestEntries.some((c) => c.isJudged && c.rubricTotal16 >= 12) ||
        (myOwnSurvey && (myOwnSurvey.q6SearchPresent ?? myOwnSurvey.q4ToolsMedia) >= 4)
    );
    const kpi3Passed =
      studentPersonalBehaviorSummary.uniqueStudentsCount > 0
        ? studentPersonalBehaviorSummary.uniqueStudentsPassedCount > 0
        : Boolean(
            act1Complete ||
              ((!hasGranularTracking || hasManualPorPor5) &&
                studentOwnRosterRecord &&
                (studentOwnRosterRecord.pdpaScore >= 12 || studentOwnRosterRecord.indicator4 >= 3))
          );
    const kpi4Passed =
      studentSkillEvalStats.count > 0
        ? studentSkillEvalStats.avgPercent >= 70
        : studentResourceStats.uniqueCount >= 1;

    return [
      {
        kpiNo: 1,
        title: '1. ทักษะการคิดเชิงคำนวณและเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหา',
        tools: 'ตารางฝึกปฏิบัติ · แบบประเมินชิ้นงานโค้ด · คะแนน ปพ.5',
        resultText: `ปฏิบัติแล้ว ${hoursSummary.totalCompletedHours}/${hoursSummary.totalPlannedHours} ชม. (ผ่าน ${studentCompletedActivitiesCount}/4 กิจกรรม)${
          visibleCodingArtifacts.length > 0 ? ` · ชิ้นงานโค้ด ${visibleCodingArtifacts.length} ชิ้น` : ''
        }`,
        passed: kpi1Passed,
      },
      {
        kpiNo: 2,
        title: '2. การใช้เทคโนโลยีสารสนเทศสืบค้น รวบรวม และนำเสนอข้อมูล',
        tools: 'ผลงานโครงงานดิจิทัล (Rubric) · แบบสอบถามสืบค้น/นำเสนอ',
        resultText: `โครงงานดิจิทัลของฉัน ${studentOwnContestEntries.length} ชิ้น${
          myOwnSurvey
            ? ` · แบบสอบถามสืบค้น/นำเสนอ ${myOwnSurvey.q6SearchPresent ?? myOwnSurvey.q4ToolsMedia}/5`
            : ' · ยังไม่ได้ส่งแบบสอบถาม'
        }`,
        passed: kpi2Passed,
      },
      {
        kpiNo: 3,
        title: '3. การใช้งานเทคโนโลยีอย่างมีจริยธรรม ปลอดภัย และการอภิปราย',
        tools: 'แบบบันทึกพฤติกรรม ICT · แบบประเมินการอภิปราย',
        resultText:
          studentPersonalBehaviorSummary.count > 0
            ? `บันทึกผล ${studentPersonalBehaviorSummary.count} รายการ · เฉลี่ยร้อยละ ${studentPersonalBehaviorSummary.avgPercent} (พฤติกรรม ${studentPersonalBehaviorSummary.behaviorAvg4.toFixed(2)}/4 · อภิปราย ${studentPersonalBehaviorSummary.discussionAvg4.toFixed(2)}/4)`
            : 'ยังไม่มีบันทึกการประเมินพฤติกรรม',
        passed: kpi3Passed,
      },
      {
        kpiNo: 4,
        title: '4. การเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน',
        tools: 'ทะเบียนการเข้าใช้แหล่งเรียนรู้ · แบบประเมินทักษะแหล่งเรียนรู้',
        resultText: `เข้าใช้งาน ${studentResourceStats.uniqueCount} แหล่งเรียนรู้ (${studentResourceStats.totalVisits} ครั้ง)${
          studentSkillEvalStats.count > 0
            ? ` · ทักษะเฉลี่ยร้อยละ ${studentSkillEvalStats.avgPercent} (${studentSkillEvalStats.qualityLevel})`
            : ' · รอประเมินทักษะ'
        }`,
        passed: kpi4Passed,
      },
    ];
  }, [
    claimedActivities,
    autoCalcResult,
    moduleProgress?.codingLab,
    moduleProgress?.showcase,
    moduleProgress?.safety,
    studentOwnRosterRecord,
    visibleCodingArtifacts,
    studentOwnContestEntries,
    myOwnSurvey,
    studentPersonalBehaviorSummary,
    studentSkillEvalStats,
    studentResourceStats,
    hoursSummary.totalCompletedHours,
    hoursSummary.totalPlannedHours,
    studentCompletedActivitiesCount,
  ]);

  if (!isOpen) return null;

  const flashNotice = (msg: string) => {
    setCloudNotice(msg);
    setTimeout(() => setCloudNotice(null), 3200);
  };

  // --- Handlers: Tab 1 (Practice Sessions & Auto-Calculation) ---
  const handleToggleAutoSyncHours = (enableAuto: boolean) => {
    if (!isAdmin) return;
    if (enableAuto) {
      setState((prev) => ({
        ...prev,
        sessions: autoCalcResult.sessions,
        autoSyncHours: true,
      }));
      soundEffects.play('correct');
      flashNotice(`คำนวณตารางฝึกปฏิบัติอัตโนมัติจากข้อมูลผู้เรียนจริง (${roster.length} คน) แล้ว`);
    } else {
      setState((prev) => ({
        ...prev,
        sessions: effectiveSessions,
        autoSyncHours: false,
      }));
      soundEffects.play('click');
      flashNotice('สลับเป็นโหมดกำหนดตารางฝึกปฏิบัติเองโดยคุณครู');
    }
  };

  const handleSaveAutoSessionsToCloud = async () => {
    if (!isAdmin) return;
    const computed = autoCalcResult.sessions.map((s) => ({
      ...s,
      isAutoGenerated: true,
    }));
    setState((prev) => ({ ...prev, sessions: computed, autoSyncHours: true }));
    soundEffects.play('correct');
    if (isCloudFirestoreReadyForUser()) {
      await Promise.all(
        computed.map((s) =>
          saveProject2570RecordToFirestore({
            id: s.id,
            recordType: 'practice_session',
            activityNo: s.activityNo,
            title: s.title,
            payloadJson: JSON.stringify(s),
          })
        )
      );
      flashNotice('บันทึกตารางฝึกปฏิบัติจากข้อมูลจริงลงคลาวด์เรียบร้อยแล้ว');
    } else {
      flashNotice('อัปเดตตารางฝึกปฏิบัติจากข้อมูลจริงเรียบร้อยแล้ว');
    }
  };

  const handleToggleSessionStatus = (session: PracticeSessionRecord) => {
    if (!isAdmin) return;
    const nextStatus: PracticeSessionRecord['status'] =
      session.status === 'completed'
        ? 'in_progress'
        : session.status === 'in_progress'
        ? 'planned'
        : 'completed';
    const updated: PracticeSessionRecord = { ...session, status: nextStatus };
    setState((prev) => ({
      ...prev,
      autoSyncHours: false,
      sessions: effectiveSessions.map((s) => (s.id === session.id ? updated : s)),
    }));
    soundEffects.play('click');
    if (isCloudFirestoreReadyForUser()) {
      void saveProject2570RecordToFirestore({
        id: updated.id,
        recordType: 'practice_session',
        activityNo: updated.activityNo,
        title: updated.title,
        payloadJson: JSON.stringify(updated),
      });
    }
  };

  const handleUpdateSessionHoursOrAttendance = (
    sessionId: string,
    field: 'hours' | 'participantCount',
    value: number
  ) => {
    if (!isAdmin) return;
    const safeVal = Math.max(0, Math.min(field === 'hours' ? 40 : 500, Math.round(value || 0)));
    setState((prev) => {
      const updatedList = effectiveSessions.map((s) =>
        s.id === sessionId ? { ...s, [field]: safeVal } : s
      );
      const target = updatedList.find((s) => s.id === sessionId);
      if (target && isCloudFirestoreReadyForUser()) {
        void saveProject2570RecordToFirestore({
          id: target.id,
          recordType: 'practice_session',
          activityNo: target.activityNo,
          title: target.title,
          payloadJson: JSON.stringify(target),
        });
      }
      return { ...prev, autoSyncHours: false, sessions: updatedList };
    });
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newSession.title.trim()) return;
    const actMeta = CODER_KIDS_PROJECT_2570_META.activities.find(
      (a) => a.activityNo === newSession.activityNo
    );
    const created: PracticeSessionRecord = {
      id: `ps_${Date.now()}`,
      activityNo: newSession.activityNo,
      weekLabel: newSession.weekLabel.trim() || `ครั้งที่ ${effectiveSessions.length + 1}`,
      dateText: newSession.dateText.trim() || 'ปีงบประมาณ 2570',
      title: newSession.title.trim(),
      gradeTarget: newSession.gradeTarget,
      hours: Math.max(1, Math.min(20, Number(newSession.hours) || 2)),
      participantCount: Math.max(0, Number(newSession.participantCount) || 0),
      targetParticipants: Math.max(1, Number(newSession.targetParticipants) || Math.max(1, roster.length) || 120),
      status: 'completed',
      instructor: newSession.instructor.trim() || 'นายนุสรณ์ อ่อนทอง',
      deliverableRef: actMeta?.deliverableNumbers || 'ผลผลิตข้อ 8',
      notes: newSession.notes.trim(),
    };
    setState((prev) => ({
      ...prev,
      autoSyncHours: false,
      sessions: [...effectiveSessions, created],
    }));
    setNewSession((prev) => ({
      ...prev,
      weekLabel: `ครั้งที่ ${effectiveSessions.length + 2}`,
      title: '',
      notes: '',
    }));
    setShowAddSession(false);
    soundEffects.play('correct');
    flashNotice('บันทึกรายการตารางฝึกปฏิบัติเรียบร้อยแล้ว');
    if (isCloudFirestoreReadyForUser()) {
      void saveProject2570RecordToFirestore({
        id: created.id,
        recordType: 'practice_session',
        activityNo: created.activityNo,
        title: created.title,
        payloadJson: JSON.stringify(created),
      });
    }
  };

  const handleDeleteSession = (id: string) => {
    if (!isAdmin) return;
    setState((prev) => ({
      ...prev,
      autoSyncHours: false,
      sessions: effectiveSessions.filter((s) => s.id !== id),
    }));
    soundEffects.play('click');
    if (isCloudFirestoreReadyForUser()) {
      void deleteProject2570RecordFromFirestore(id);
    }
  };

  // --- Handlers: Activity 3 Basic Coding Artifact Evaluation (Deliverable #10 / KPI #1) ---
  const handleAddCodingArtifactEval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newCodingArtifact.studentName.trim() || !newCodingArtifact.artifactTitle.trim()) {
      return;
    }
    const created: CodingArtifactEvalRecord = {
      id: `code_art_${Date.now()}`,
      studentName: newCodingArtifact.studentName.trim(),
      gradeRoom: newCodingArtifact.gradeRoom.trim() || 'ป.4/1',
      tool: newCodingArtifact.tool,
      artifactTitle: newCodingArtifact.artifactTitle.trim(),
      dateText: formatThaiShortDate(),
      evaluatorName: currentProfile.name || 'นายนุสรณ์ อ่อนทอง',
      problemSolving: newCodingArtifact.problemSolving,
      blockLogic: newCodingArtifact.blockLogic,
      debugging: newCodingArtifact.debugging,
      realLifeUse: newCodingArtifact.realLifeUse,
      notes: newCodingArtifact.notes.trim(),
    };
    setState((prev) => ({
      ...prev,
      codingArtifactEvals: [created, ...prev.codingArtifactEvals],
    }));
    setNewCodingArtifact((prev) => ({
      ...prev,
      studentName: '',
      gradeRoom: '',
      artifactTitle: '',
      notes: '',
    }));
    soundEffects.play('correct');
    flashNotice(`บันทึกผลประเมินชิ้นงานโค้ดดิ้งของ ${created.studentName} แล้ว`);
    if (isCloudFirestoreReadyForUser()) {
      void saveProject2570RecordToFirestore({
        id: created.id,
        recordType: 'coding_artifact_eval',
        activityNo: 3,
        title: `${created.studentName}: ${created.artifactTitle}`,
        payloadJson: JSON.stringify(created),
      });
    }
  };

  const handleDeleteCodingArtifactEval = (id: string) => {
    if (!isAdmin) return;
    setState((prev) => ({
      ...prev,
      codingArtifactEvals: prev.codingArtifactEvals.filter((a) => a.id !== id),
    }));
    soundEffects.play('click');
    if (isCloudFirestoreReadyForUser()) {
      void deleteProject2570RecordFromFirestore(id);
    }
  };

  // --- Handlers: Digital Learning Resource Quick Launch & Skill Assessment (Deliverable #9 / KPI #4) ---
  const handleQuickLaunchResource = (tab: string, subSection: string | undefined, resourceId: string) => {
    soundEffects.play('click');
    if (currentProfile?.name && currentProfile.id !== 'guest_learner') {
      const updated = recordDigitalResourceAccess({
        resourceId,
        studentName: currentProfile.name,
        gradeRoom: currentProfile.grade,
        ownerId: currentLearnerUid,
        forceCloudSync: true,
      });
      if (updated) {
        setDigitalResourceLogs((prev) => mergeDigitalResourceLogs([updated], prev));
      }
    }
    if (onNavigateModule) {
      onNavigateModule(tab, subSection);
    }
  };

  const handleToggleAutoSyncResourceSkill = (enableAuto: boolean) => {
    if (!isAdmin) return;
    setState((prev) => ({
      ...prev,
      autoSyncResourceSkill: enableAuto,
    }));
    soundEffects.play('click');
    flashNotice(
      enableAuto
        ? `เปิดระบบประเมินทักษะอัตโนมัติจากทะเบียนแหล่งเรียนรู้ (${effectiveResourceLogs.length} คน) แล้ว`
        : 'สลับเป็นโหมดครูประเมินทักษะการใช้แหล่งเรียนรู้เองรายบุคคลแล้ว'
    );
  };

  const handlePrefillTeacherResourceSkill = (params: {
    studentName: string;
    gradeRoom?: string;
    existingEval?: ResourceSkillEvalRecord | null;
    log?: CloudProject2570ResourceLog | null;
  }) => {
    if (!isAdmin) return;
    const matchedLog =
      params.log ||
      effectiveResourceLogs.find((l) =>
        matchesStudentIdentity(
          { ownerId: l.ownerId, studentName: l.studentName },
          { name: params.studentName }
        )
      ) ||
      null;
    const existingTeacher =
      params.existingEval && params.existingEval.evaluatorRole === 'teacher'
        ? params.existingEval
        : state.resourceSkillEvals.find(
            (e) =>
              e.evaluatorRole === 'teacher' &&
              matchesStudentIdentity(e, { uid: matchedLog?.ownerId, name: params.studentName })
          ) || null;
    const suggested = existingTeacher || (matchedLog ? autoComputeResourceSkillFromLog(matchedLog) : null);

    setNewResourceSkill({
      studentName: params.studentName,
      gradeRoom: params.gradeRoom || matchedLog?.gradeRoom || existingTeacher?.gradeRoom || 'ป.4/1',
      accessSafe: suggested?.accessSafe ?? 4,
      searchInfo: suggested?.searchInfo ?? 4,
      applyLearning: suggested?.applyLearning ?? 4,
      selfDirected: suggested?.selfDirected ?? 4,
      notes: existingTeacher?.notes || suggested?.notes || '',
    });
    soundEffects.play('click');
    resourceSkillFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleConfirmAllAutoResourceSkillsToTeacher = async () => {
    if (!isAdmin) return;
    const autoOnly = effectiveResourceSkillEvals.filter((e) => e.evaluatorRole === 'system');
    if (autoOnly.length === 0) {
      flashNotice('นักเรียนทุกคนในทะเบียนมีผลครูประเมินบันทึกไว้แล้ว');
      return;
    }
    const todayText = formatThaiShortDate();
    const teacherName = currentProfile.name || 'คุณครูผู้สอน';
    const promoted: ResourceSkillEvalRecord[] = autoOnly.map((ev) => ({
      ...ev,
      id: ev.id.replace(/^auto_res_skill_/, 'res_skill_auto_'),
      evaluatorRole: 'teacher',
      evaluatorName: teacherName,
      dateText: todayText,
    }));

    setState((prev) => {
      const nextList = [...prev.resourceSkillEvals];
      for (const rec of promoted) {
        const idx = nextList.findIndex(
          (r) =>
            r.id === rec.id ||
            (r.evaluatorRole === 'teacher' &&
              matchesStudentIdentity(r, { uid: rec.ownerId, name: rec.studentName }))
        );
        if (idx >= 0) nextList[idx] = rec;
        else nextList.unshift(rec);
      }
      return {
        ...prev,
        resourceSkillEvals: nextList,
      };
    });

    soundEffects.play('correct');
    if (isCloudFirestoreReadyForUser()) {
      await Promise.all(
        promoted.map((record) =>
          saveProject2570RecordToFirestore({
            id: record.id,
            recordType: 'resource_skill_eval',
            activityNo: 3,
            title: `${record.studentName} (${record.gradeRoom})`,
            payloadJson: JSON.stringify(record),
          })
        )
      );
      flashNotice(`ยืนยันและบันทึกผลประเมินทักษะจากทะเบียนเป็นผลครูประเมินลงคลาวด์ครบ ${promoted.length} คนแล้ว`);
    } else {
      flashNotice(`ยืนยันผลประเมินทักษะจากทะเบียนเป็นผลครูประเมินครบ ${promoted.length} คนแล้ว`);
    }
  };

  const handleSubmitResourceSkillEval = async (e: React.FormEvent) => {
    e.preventDefault();
    const isTeacherEval = isAdmin;
    const studentNameClean = isTeacherEval
      ? newResourceSkill.studentName.trim()
      : (currentProfile.name || '').trim() || newResourceSkill.studentName.trim() || 'นักเรียนผู้ร่วมโครงการ';
    if (!studentNameClean) return;

    const gradeRoomClean = newResourceSkill.gradeRoom.trim() || (isTeacherEval ? 'ป.4/1' : currentProfile.grade || 'ป.4/1');
    const dateText = formatThaiShortDate();
    const existingTeacherForStudent = isTeacherEval
      ? state.resourceSkillEvals.find(
          (r) =>
            r.evaluatorRole === 'teacher' &&
            matchesStudentIdentity(r, { name: studentNameClean })
        )
      : undefined;
    const evalId = isTeacherEval
      ? existingTeacherForStudent?.id || `res_skill_${Date.now()}`
      : `res_self_${currentLearnerUid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    const record: ResourceSkillEvalRecord = {
      id: evalId,
      studentName: studentNameClean,
      gradeRoom: gradeRoomClean,
      evaluatorRole: isTeacherEval ? 'teacher' : 'student',
      evaluatorName: isTeacherEval ? currentProfile.name || 'คุณครูผู้สอน' : studentNameClean,
      ...(isTeacherEval ? {} : { ownerId: currentLearnerUid }),
      dateText,
      accessSafe: newResourceSkill.accessSafe,
      searchInfo: newResourceSkill.searchInfo,
      applyLearning: newResourceSkill.applyLearning,
      selfDirected: newResourceSkill.selfDirected,
      notes: newResourceSkill.notes.trim(),
    };

    setState((prev) => {
      const exists = prev.resourceSkillEvals.some((r) => r.id === record.id);
      return {
        ...prev,
        resourceSkillEvals: exists
          ? prev.resourceSkillEvals.map((r) => (r.id === record.id ? record : r))
          : [record, ...prev.resourceSkillEvals],
      };
    });

    setNewResourceSkill((prev) => ({
      ...prev,
      studentName: isTeacherEval ? '' : studentNameClean,
      gradeRoom: isTeacherEval ? '' : gradeRoomClean,
      notes: '',
    }));
    soundEffects.play('correct');

    if (isTeacherEval) {
      flashNotice(
        existingTeacherForStudent
          ? `ครูอัปเดตผลประเมินทักษะแหล่งเรียนรู้ของ ${record.studentName} แล้ว`
          : `ครูบันทึกผลประเมินทักษะแหล่งเรียนรู้ของ ${record.studentName} แล้ว`
      );
      if (isCloudFirestoreReadyForUser()) {
        void saveProject2570RecordToFirestore({
          id: record.id,
          recordType: 'resource_skill_eval',
          activityNo: 3,
          title: `${record.studentName} (${record.gradeRoom})`,
          payloadJson: JSON.stringify(record),
        });
      }
    } else {
      confetti({ particleCount: 36, spread: 50, origin: { y: 0.72 } });
      if (onRewardPoints) {
        onRewardPoints(15, 'ประเมินทักษะการใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน', {
          uniqueKey: 'coderkids_2570_resource_skill_self',
        });
      }

      // Persist self-skill scores onto the student's digital resource log document (local + Cloud Firestore)
      const existingLogs = loadLocalDigitalResourceLogs();
      const idx = existingLogs.findIndex(
        (l) =>
          l.ownerId === currentLearnerUid ||
          l.studentName.trim().toLowerCase() === studentNameClean.toLowerCase()
      );
      const baseLog: CloudProject2570ResourceLog =
        idx >= 0
          ? {
              ...existingLogs[idx],
              ownerId: currentLearnerUid,
              studentName: studentNameClean,
              gradeRoom: gradeRoomClean,
              selfSkillAccess: record.accessSafe,
              selfSkillSearch: record.searchInfo,
              selfSkillApply: record.applyLearning,
              selfSkillSelfLearn: record.selfDirected,
            }
          : {
              ownerId: currentLearnerUid,
              studentName: studentNameClean,
              gradeRoom: gradeRoomClean,
              totalVisits: 1,
              uniqueResourcesCount: 1,
              visitedResources: ['digital_library_ebook'],
              lastResourceTitle: getDigitalResourceTitle('digital_library_ebook'),
              lastAccessDateText: dateText,
              selfSkillAccess: record.accessSafe,
              selfSkillSearch: record.searchInfo,
              selfSkillApply: record.applyLearning,
              selfSkillSelfLearn: record.selfDirected,
            };
      if (idx >= 0) existingLogs[idx] = baseLog;
      else existingLogs.unshift(baseLog);
      saveLocalDigitalResourceLogs(existingLogs);
      setDigitalResourceLogs((prev) => mergeDigitalResourceLogs([baseLog], prev));

      if (isCloudFirestoreReadyForUser()) {
        const synced = await saveProject2570ResourceLogToFirestore({
          studentName: baseLog.studentName,
          gradeRoom: baseLog.gradeRoom,
          totalVisits: baseLog.totalVisits,
          uniqueResourcesCount: baseLog.uniqueResourcesCount,
          visitedResources: baseLog.visitedResources,
          lastResourceTitle: baseLog.lastResourceTitle,
          lastAccessDateText: baseLog.lastAccessDateText,
          selfSkillAccess: baseLog.selfSkillAccess,
          selfSkillSearch: baseLog.selfSkillSearch,
          selfSkillApply: baseLog.selfSkillApply,
          selfSkillSelfLearn: baseLog.selfSkillSelfLearn,
        });
        flashNotice(
          synced
            ? 'ส่งแบบประเมินทักษะการใช้แหล่งเรียนรู้ดิจิทัลลงคลาวด์แล้ว'
            : 'บันทึกแบบประเมินทักษะการใช้แหล่งเรียนรู้ดิจิทัลแล้ว'
        );
      } else {
        flashNotice('บันทึกแบบประเมินทักษะการใช้แหล่งเรียนรู้ดิจิทัลแล้ว');
      }
    }
  };

  const handleDeleteResourceSkillEval = (rec: ResourceSkillEvalRecord) => {
    const canDelete = isAdmin || (rec.evaluatorRole === 'student' && rec.ownerId === currentLearnerUid);
    if (!canDelete) return;
    setState((prev) => ({
      ...prev,
      resourceSkillEvals: prev.resourceSkillEvals.filter((r) => r.id !== rec.id),
    }));
    soundEffects.play('click');
    if (isAdmin && rec.evaluatorRole === 'teacher' && isCloudFirestoreReadyForUser()) {
      void deleteProject2570RecordFromFirestore(rec.id);
    }
  };

  // --- Handlers: Tab 3 (Behavior & Discussion — Auto, Student Self-Eval & Teacher Eval) ---
  const handleToggleAutoSyncBehavior = (enableAuto: boolean) => {
    if (!isAdmin) return;
    setState((prev) => ({
      ...prev,
      autoSyncBehavior: enableAuto,
    }));
    soundEffects.play('click');
    flashNotice(
      enableAuto
        ? 'เปิดระบบประเมินพฤติกรรม ICT และการอภิปรายอัตโนมัติจากข้อมูลการเรียนรู้จริงแล้ว'
        : 'สลับเป็นโหมดครูสังเกตและบันทึกผลประเมินพฤติกรรมด้วยตนเองแล้ว'
    );
  };

  const handlePrefillTeacherBehavior = (rec: BehaviorDiscussionRecord) => {
    if (!isAdmin) return;
    setNewBehavior({
      studentName: rec.studentName,
      gradeRoom: rec.gradeRoom || 'ป.4/1',
      activityNo: rec.activityNo,
      safeUsage: rec.safeUsage,
      ethicsCopyright: rec.ethicsCopyright,
      mediaLiteracy: rec.mediaLiteracy,
      digitalEmpathy: rec.digitalEmpathy,
      discussionParticipation: rec.discussionParticipation,
      discussionReasoning: rec.discussionReasoning,
      notes: rec.evaluatorRole === 'teacher' ? rec.notes || '' : rec.notes || '',
    });
    soundEffects.play('click');
    behaviorFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleConfirmAllAutoBehaviorsToTeacher = async () => {
    if (!isAdmin) return;
    const autoOnly = effectiveBehaviorRecords.filter((b) => b.evaluatorRole === 'system');
    if (autoOnly.length === 0) {
      flashNotice('รายการทั้งหมดมีผลครูประเมินบันทึกไว้แล้ว');
      return;
    }
    const todayText = new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const teacherName = currentProfile.name || 'คุณครูผู้สอน';
    const promoted: BehaviorDiscussionRecord[] = autoOnly.map((rec) => ({
      ...rec,
      id: rec.id.replace(/^auto_beh_/, 'beh_auto_'),
      evaluatorRole: 'teacher',
      evaluatorName: teacherName,
      dateText: todayText,
    }));

    setState((prev) => {
      const nextList = [...prev.behaviorRecords];
      for (const rec of promoted) {
        const idx = nextList.findIndex(
          (b) =>
            b.id === rec.id ||
            (b.evaluatorRole !== 'student' &&
              b.evaluatorRole !== 'system' &&
              b.activityNo === rec.activityNo &&
              matchesStudentIdentity(b, { uid: rec.ownerId, name: rec.studentName }))
        );
        if (idx >= 0) nextList[idx] = rec;
        else nextList.unshift(rec);
      }
      return {
        ...prev,
        behaviorRecords: nextList,
      };
    });

    soundEffects.play('correct');
    flashNotice(`ยืนยันผลประเมินอัตโนมัติเป็นผลครูประเมินทั้งหมด ${promoted.length} รายการแล้ว`);
    if (isCloudFirestoreReadyForUser()) {
      for (const rec of promoted) {
        void saveProject2570RecordToFirestore({
          id: rec.id,
          recordType: 'behavior_eval',
          activityNo: rec.activityNo,
          title: `${rec.studentName} (${rec.gradeRoom})`,
          payloadJson: JSON.stringify(rec),
        });
      }
    }
  };

  const handleAddBehaviorRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const isTeacherEval = isAdmin;
    const studentNameClean = isTeacherEval
      ? newBehavior.studentName.trim()
      : (currentProfile.name || '').trim() || newBehavior.studentName.trim() || 'นักเรียนผู้ร่วมโครงการ';
    if (!studentNameClean) return;

    const todayText = new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const existingTeacherForPair = isTeacherEval
      ? state.behaviorRecords.find(
          (b) =>
            b.evaluatorRole !== 'student' &&
            b.evaluatorRole !== 'system' &&
            b.activityNo === newBehavior.activityNo &&
            matchesStudentIdentity(b, { name: studentNameClean })
        )
      : undefined;

    const evalId = isTeacherEval
      ? existingTeacherForPair?.id || `beh_${Date.now()}`
      : `self_${currentLearnerUid.replace(/[^a-zA-Z0-9_-]/g, '_')}_act${newBehavior.activityNo}`;

    const record: BehaviorDiscussionRecord = {
      id: evalId,
      studentName: studentNameClean,
      gradeRoom: newBehavior.gradeRoom.trim() || currentProfile.grade || 'ป.4/1',
      activityNo: newBehavior.activityNo,
      dateText: todayText,
      evaluatorRole: isTeacherEval ? 'teacher' : 'student',
      evaluatorName: isTeacherEval
        ? currentProfile.name || 'คุณครูผู้สอน'
        : studentNameClean,
      ...(isTeacherEval ? {} : { ownerId: currentLearnerUid }),
      safeUsage: newBehavior.safeUsage,
      ethicsCopyright: newBehavior.ethicsCopyright,
      mediaLiteracy: newBehavior.mediaLiteracy,
      digitalEmpathy: newBehavior.digitalEmpathy,
      discussionParticipation: newBehavior.discussionParticipation,
      discussionReasoning: newBehavior.discussionReasoning,
      notes: newBehavior.notes.trim(),
    };

    setState((prev) => {
      const exists = prev.behaviorRecords.some((b) => b.id === record.id);
      return {
        ...prev,
        behaviorRecords: exists
          ? prev.behaviorRecords.map((b) => (b.id === record.id ? record : b))
          : [record, ...prev.behaviorRecords],
      };
    });

    setNewBehavior((prev) => ({
      ...prev,
      studentName: isTeacherEval ? '' : studentNameClean,
      gradeRoom: isTeacherEval ? '' : prev.gradeRoom,
      notes: '',
    }));
    soundEffects.play('correct');

    if (isTeacherEval) {
      flashNotice(`ครูบันทึกผลประเมินพฤติกรรมของ ${record.studentName} (กิจกรรมที่ ${record.activityNo}) แล้ว`);
      if (isCloudFirestoreReadyForUser()) {
        void saveProject2570RecordToFirestore({
          id: record.id,
          recordType: 'behavior_eval',
          activityNo: record.activityNo,
          title: `${record.studentName} (${record.gradeRoom})`,
          payloadJson: JSON.stringify(record),
        });
      }
    } else {
      confetti({ particleCount: 36, spread: 50, origin: { y: 0.72 } });
      if (onRewardPoints) {
        onRewardPoints(
          15,
          `นักเรียนประเมินตนเองด้านพฤติกรรม ICT (กิจกรรมที่ ${record.activityNo})`,
          { uniqueKey: `coderkids_2570_behavior_self_act_${record.activityNo}` }
        );
      }
      if (isCloudFirestoreReadyForUser()) {
        const synced = await saveProject2570BehaviorEvalToFirestore({
          id: record.id,
          studentName: record.studentName,
          gradeRoom: record.gradeRoom,
          activityNo: record.activityNo,
          dateText: record.dateText,
          safeUsage: record.safeUsage,
          ethicsCopyright: record.ethicsCopyright,
          mediaLiteracy: record.mediaLiteracy,
          digitalEmpathy: record.digitalEmpathy,
          discussionParticipation: record.discussionParticipation,
          discussionReasoning: record.discussionReasoning,
          notes: record.notes,
        });
        flashNotice(
          synced
            ? `ส่งแบบประเมินตนเอง (กิจกรรมที่ ${record.activityNo}) ลงคลาวด์เรียบร้อยแล้ว`
            : `บันทึกแบบประเมินตนเอง (กิจกรรมที่ ${record.activityNo}) เรียบร้อยแล้ว`
        );
      } else {
        flashNotice(`บันทึกแบบประเมินตนเอง (กิจกรรมที่ ${record.activityNo}) เรียบร้อยแล้ว`);
      }
    }
  };

  const handleDeleteBehaviorRecord = (rec: BehaviorDiscussionRecord) => {
    if (rec.evaluatorRole === 'system') return;
    const canDelete =
      isAdmin || (rec.evaluatorRole === 'student' && rec.ownerId === currentLearnerUid);
    if (!canDelete) return;
    setState((prev) => ({
      ...prev,
      behaviorRecords: prev.behaviorRecords.filter((b) => b.id !== rec.id),
    }));
    soundEffects.play('click');
    if (isCloudFirestoreReadyForUser()) {
      if (rec.evaluatorRole === 'student') {
        void deleteProject2570BehaviorEvalFromFirestore(rec.id);
      } else if (isAdmin) {
        void deleteProject2570RecordFromFirestore(rec.id);
      }
    }
  };

  // --- Handlers: Tab 3 (Satisfaction Survey — Student Evaluator Only) ---
  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdmin) return; // Satisfaction survey is strictly for students to evaluate
    const uid = currentLearnerUid;
    const surveyId = `sat_${uid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const entry: SatisfactionSurveyRecord = {
      id: surveyId,
      ownerId: uid,
      respondentName: surveyForm.respondentName.trim() || currentProfile.name || 'นักเรียนผู้ร่วมโครงการ',
      gradeRoom: surveyForm.gradeRoom.trim() || currentProfile.grade || 'ป.4/1',
      q1Content: surveyForm.q1Content,
      q2CodingFun: surveyForm.q2CodingFun,
      q3SafetyAware: surveyForm.q3SafetyAware,
      q4ToolsMedia: surveyForm.q4ToolsMedia,
      q5Overall: surveyForm.q5Overall,
      q6SearchPresent: surveyForm.q6SearchPresent,
      q7DigitalResources: surveyForm.q7DigitalResources,
      q8SelfLearning: surveyForm.q8SelfLearning,
      favoriteActivity: surveyForm.favoriteActivity,
      suggestion: surveyForm.suggestion.trim(),
      createdAtIso: new Date().toISOString(),
    };

    setState((prev) => {
      const exists = prev.surveys.some((s) => s.id === entry.id);
      return {
        ...prev,
        surveys: exists
          ? prev.surveys.map((s) => (s.id === entry.id ? entry : s))
          : [entry, ...prev.surveys],
      };
    });

    setSurveySubmittedBanner(true);
    soundEffects.play('correct');
    confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });

    if (onRewardPoints) {
      onRewardPoints(20, 'ร่วมตอบแบบสอบถามโครงการ Coder Kids 2570', {
        uniqueKey: 'coderkids_2570_satisfaction_survey',
      });
    }

    if (isCloudFirestoreReadyForUser()) {
      const synced = await saveProject2570SurveyToFirestore({
        id: entry.id,
        respondentName: entry.respondentName,
        gradeRoom: entry.gradeRoom,
        q1Content: entry.q1Content,
        q2CodingFun: entry.q2CodingFun,
        q3SafetyAware: entry.q3SafetyAware,
        q4ToolsMedia: entry.q4ToolsMedia,
        q5Overall: entry.q5Overall,
        q6SearchPresent: entry.q6SearchPresent,
        q7DigitalResources: entry.q7DigitalResources,
        q8SelfLearning: entry.q8SelfLearning,
        favoriteActivity: entry.favoriteActivity,
        suggestion: entry.suggestion,
      });
      flashNotice(
        synced
          ? 'บันทึกแบบสอบถามโครงการลงฐานข้อมูลคลาวด์เรียบร้อยแล้ว'
          : 'บันทึกแบบสอบถามโครงการเรียบร้อยแล้ว'
      );
    } else {
      flashNotice('บันทึกแบบสอบถามโครงการเรียบร้อยแล้ว');
    }
  };

  const handleDeleteSurvey = (surveyId: string) => {
    if (!isAdmin) return;
    setState((prev) => ({
      ...prev,
      surveys: prev.surveys.filter((s) => s.id !== surveyId),
    }));
    soundEffects.play('click');
    if (isCloudFirestoreReadyForUser()) {
      void deleteProject2570SurveyFromFirestore(surveyId);
    }
  };

  // --- Handlers: Tab 4 (Digital Creator Contest) ---
  const handleTogglePopularVote = (projectId: string) => {
    setState((prev) => {
      const alreadyVoted = prev.votedProjectIds.includes(projectId);
      const currentExtra = prev.contestExtraVotes[projectId] || 0;
      return {
        ...prev,
        votedProjectIds: alreadyVoted
          ? prev.votedProjectIds.filter((id) => id !== projectId)
          : [...prev.votedProjectIds, projectId],
        contestExtraVotes: {
          ...prev.contestExtraVotes,
          [projectId]: Math.max(0, currentExtra + (alreadyVoted ? -1 : 1)),
        },
      };
    });
    soundEffects.play('click');
  };

  const handleOpenRubricEditor = (entry: (typeof contestRankings)[number]) => {
    setEditingRubricProjectId(entry.project.id);
    setRubricDraft({ ...entry.rubric });
  };

  const handleSaveContestRubric = () => {
    if (!rubricDraft) return;
    const saved: ContestJudgeRubric = {
      ...rubricDraft,
      updatedAtIso: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      contestRubrics: {
        ...prev.contestRubrics,
        [saved.projectId]: saved,
      },
    }));
    setEditingRubricProjectId(null);
    setRubricDraft(null);
    soundEffects.play('correct');
    flashNotice('บันทึกคะแนน Rubric ของคณะกรรมการเรียบร้อยแล้ว');
    if (isAdmin && isCloudFirestoreReadyForUser()) {
      void saveProject2570RecordToFirestore({
        id: `rubric_${saved.projectId}`,
        recordType: 'contest_rubric',
        activityNo: 4,
        title: `Rubric ${saved.projectId}`,
        payloadJson: JSON.stringify(saved),
      });
    }
  };

  const handleBudgetSpentChange = (activityNo: ProjectActivityNo, amount: number) => {
    const safeVal = Math.max(0, Math.min(100000, Math.round(amount || 0)));
    setState((prev) => ({
      ...prev,
      budgetSpentByActivity: {
        ...prev.budgetSpentByActivity,
        [activityNo]: safeVal,
      },
    }));
  };

  const totalBudgetSpent =
    (state.budgetSpentByActivity[1] || 0) +
    (state.budgetSpentByActivity[2] || 0) +
    (state.budgetSpentByActivity[3] || 0) +
    (state.budgetSpentByActivity[4] || 0);

  // Reset teacher-only report modes if switched out of teacher mode
  useEffect(() => {
    if (!isAdmin && (reportDocId === 'student' || reportDocId === 'grade')) {
      setReportDocId('full');
    }
  }, [isAdmin, reportDocId]);

  const rosterGradeCounts = useMemo(() => {
    let p4 = 0;
    let p5 = 0;
    let p6 = 0;
    for (const s of roster) {
      if (s.gradeLevelTag === 'ป.4') p4 += 1;
      else if (s.gradeLevelTag === 'ป.5') p5 += 1;
      else if (s.gradeLevelTag === 'ป.6') p6 += 1;
    }
    return { all: roster.length, p4, p5, p6 };
  }, [roster]);

  const filteredRosterForStudentReport = useMemo(() => {
    if (teacherStudentReportGradeFilter === 'all') return roster;
    return roster.filter((s) => s.gradeLevelTag === teacherStudentReportGradeFilter);
  }, [roster, teacherStudentReportGradeFilter]);

  const activeReportStudent = useMemo(() => {
    if (filteredRosterForStudentReport.length === 0) return null;
    if (selectedReportStudentId) {
      const exactInFiltered = filteredRosterForStudentReport.find(
        (s) => s.id === selectedReportStudentId
      );
      if (exactInFiltered) return exactInFiltered;
      const exactInAll = roster.find((s) => s.id === selectedReportStudentId);
      if (exactInAll && teacherStudentReportGradeFilter === 'all') return exactInAll;
    }
    return filteredRosterForStudentReport[0];
  }, [
    filteredRosterForStudentReport,
    roster,
    selectedReportStudentId,
    teacherStudentReportGradeFilter,
  ]);

  const activeReportStudentIndex = useMemo(() => {
    if (!activeReportStudent) return -1;
    return filteredRosterForStudentReport.findIndex((s) => s.id === activeReportStudent.id);
  }, [filteredRosterForStudentReport, activeReportStudent]);

  const teacherIndividualReportData = useMemo(() => {
    if (!isAdmin || activeTab !== 'reports' || reportDocId !== 'student' || !activeReportStudent) {
      return null;
    }
    return buildIndividualStudentReportData({
      student: activeReportStudent,
      roster,
      baseSessions: state.sessions,
      effectiveBehaviorRecords,
      codingArtifactEvals: state.codingArtifactEvals,
      surveys: state.surveys,
      contestRankings,
      effectiveResourceLogs,
      effectiveResourceSkillEvals,
      projects,
      examHistory,
      claimedActivities: activeReportStudent.isCurrentActiveUser
        ? claimedActivities
        : activeReportStudent.claimedActivities,
    });
  }, [
    isAdmin,
    activeTab,
    reportDocId,
    activeReportStudent,
    roster,
    state.sessions,
    effectiveBehaviorRecords,
    state.codingArtifactEvals,
    state.surveys,
    contestRankings,
    effectiveResourceLogs,
    effectiveResourceSkillEvals,
    projects,
    examHistory,
    claimedActivities,
  ]);

  const availableRoomsForGradeReport = useMemo(
    () => extractSortedRoomsForGrade(roster, teacherGradeReportFilter),
    [roster, teacherGradeReportFilter]
  );

  useEffect(() => {
    if (
      teacherGradeReportRoom !== 'all' &&
      !availableRoomsForGradeReport.includes(teacherGradeReportRoom)
    ) {
      setTeacherGradeReportRoom('all');
    }
  }, [availableRoomsForGradeReport, teacherGradeReportRoom]);

  const teacherGradeReportData = useMemo(() => {
    if (!isAdmin || activeTab !== 'reports' || reportDocId !== 'grade') {
      return null;
    }
    return buildGradeCohortReportData({
      roster,
      gradeFilter: teacherGradeReportFilter,
      roomFilter: teacherGradeReportRoom,
      searchQuery: teacherGradeReportSearch,
      sessions: effectiveSessions,
      rawBehaviorRecords: state.behaviorRecords,
      effectiveBehaviorRecords,
      codingArtifactEvals: state.codingArtifactEvals,
      surveys: state.surveys,
      contestRankings,
      rawDigitalResourceLogs: digitalResourceLogs,
      effectiveResourceLogs,
      rawResourceSkillEvals: state.resourceSkillEvals,
      projects,
      examHistory,
      autoEvaluateResourceSkill: autoSyncResourceSkill,
      autoEvaluateBehavior: autoSyncBehavior,
    });
  }, [
    isAdmin,
    activeTab,
    reportDocId,
    roster,
    teacherGradeReportFilter,
    teacherGradeReportRoom,
    teacherGradeReportSearch,
    effectiveSessions,
    state.behaviorRecords,
    effectiveBehaviorRecords,
    state.codingArtifactEvals,
    state.surveys,
    contestRankings,
    digitalResourceLogs,
    effectiveResourceLogs,
    state.resourceSkillEvals,
    projects,
    examHistory,
    autoSyncResourceSkill,
    autoSyncBehavior,
  ]);

  const selectedActivityMeta =
    reportDocId === 'full' ||
    reportDocId === 'resources' ||
    reportDocId === 'student' ||
    reportDocId === 'grade'
      ? null
      : CODER_KIDS_PROJECT_2570_META.activities.find((a) => a.activityNo === reportDocId) || null;

  const selectedActivitySessions =
    reportDocId === 'full' ||
    reportDocId === 'resources' ||
    reportDocId === 'student' ||
    reportDocId === 'grade'
      ? effectiveSessions
      : effectiveSessions.filter((s) => s.activityNo === reportDocId);

  const reportDateThai = new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const tabs: { id: Project2570TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'schedule', label: '1. ตารางปฏิบัติ & ชิ้นงาน', icon: CalendarClock },
    { id: 'resources', label: '2. แหล่งเรียนรู้ดิจิทัล', icon: BookOpen },
    { id: 'behavior', label: '3. พฤติกรรม & อภิปราย', icon: ShieldCheck },
    { id: 'satisfaction', label: '4. แบบสอบถาม & สืบค้น', icon: HeartHandshake },
    { id: 'contest', label: '5. ประกวดโครงงาน', icon: Trophy },
    { id: 'reports', label: '6. รายงานผล A4', icon: FileText },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:p-0 print:block">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none print:rounded-none print:overflow-visible">
        {/* Top Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-950/60 print:hidden">
          <div>
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {CODER_KIDS_PROJECT_2570_META.division} · {CODER_KIDS_PROJECT_2570_META.school} · ปีงบประมาณ {CODER_KIDS_PROJECT_2570_META.fiscalYear}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              ศูนย์บริหารโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว (4 กิจกรรม · 4 ตัวชี้วัด)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${
                isAdmin
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
              }`}
            >
              {isAdmin ? (
                <>
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>โหมดคุณครู</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>โหมดนักเรียน</span>
                </>
              )}
            </span>
            {cloudNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                {cloudNotice}
              </span>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="เมนูศูนย์บริหารโครงการ Coder Kids"
          className="shrink-0 px-4 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 print:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  soundEffects.play('click');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700 shadow-2xs'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Scrollable Content */}
        <div
          ref={mainScrollRef}
          className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-6 print:overflow-visible print:p-0"
        >
          {/* =================================================================
              TAB 1: 40-HOUR PRACTICE SCHEDULE & ATTENDANCE TRACKER
          ================================================================== */}
          {activeTab === 'schedule' && (
            <div className="space-y-6">
              {/* Top KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? 'ความสำเร็จตามตัวชี้วัดโครงการ (เป้า ≥ 85%)'
                      : 'ชั่วโมงฝึกปฏิบัติของฉันที่ผ่านแล้ว'}
                  </div>
                  {isAdmin ? (
                    <>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                          {projectSummary.overallPassedKpiCount} / {projectSummary.totalKpiCount} ตัวชี้วัด
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            projectSummary.overallPassedKpiCount === projectSummary.totalKpiCount
                              ? 'bg-emerald-500'
                              : 'bg-indigo-600'
                          }`}
                          style={{
                            width: `${Math.round(
                              (projectSummary.overallPassedKpiCount / Math.max(1, projectSummary.totalKpiCount)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        ปฏิบัติแล้ว {hoursSummary.totalCompletedHours}/{hoursSummary.totalPlannedHours} ชม. ({hoursSummary.completedSessions}/{hoursSummary.totalSessions} รอบ)
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                          {hoursSummary.totalCompletedHours} / {hoursSummary.totalPlannedHours} ชม.
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            hoursSummary.plannedCompletionPercent >= 85 ? 'bg-emerald-500' : 'bg-indigo-600'
                          }`}
                          style={{ width: `${hoursSummary.plannedCompletionPercent}%` }}
                        />
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        {hoursSummary.plannedCompletionPercent >= 85
                          ? `ผ่านเกณฑ์การเข้าร่วมฝึกปฏิบัติเรียบร้อยแล้ว (${hoursSummary.plannedCompletionPercent}%)`
                          : `ผ่านแล้ว ${hoursSummary.completedSessions}/${hoursSummary.totalSessions} รอบ (${hoursSummary.plannedCompletionPercent}%)`}
                      </div>
                    </>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    แผนชั่วโมงฝึกปฏิบัติรวมทั้งหมด
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {hoursSummary.totalPlannedHours} ชม.
                  </div>
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAdmin
                      ? `เป้าหมาย ≥ 40 ชม. · ทั้งหมด ${hoursSummary.totalSessions} ครั้ง · เสร็จสิ้น ${hoursSummary.completedSessions} ครั้ง`
                      : `เป้าหมาย ≥ 40 ชม. · ทั้งหมด ${hoursSummary.totalSessions} รอบ · ผ่านแล้ว ${hoursSummary.completedSessions} รอบ`}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAdmin ? 'อัตราการเข้าร่วมกิจกรรมเฉลี่ย' : 'ความก้าวหน้าการเข้าร่วมของฉัน'}
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {isAdmin &&
                    hoursSummary.completedSessions + hoursSummary.inProgressSessions > 0
                      ? hoursSummary.conductedAvgAttendancePercent
                      : hoursSummary.avgAttendancePercent}
                    %
                  </div>
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAdmin
                      ? hoursSummary.completedSessions + hoursSummary.inProgressSessions > 0 &&
                        hoursSummary.completedSessions + hoursSummary.inProgressSessions <
                          hoursSummary.totalSessions
                        ? `เฉลี่ยจาก ${
                            hoursSummary.completedSessions + hoursSummary.inProgressSessions
                          }/${hoursSummary.totalSessions} รอบที่จัดแล้ว (รวมตามแผน ${
                            hoursSummary.avgAttendancePercent
                          }%) · เกณฑ์ผ่าน 85%`
                        : 'กลุ่มเป้าหมาย ป.4 – ป.6 · เกณฑ์ผ่าน 85%'
                      : `เฉพาะข้อมูลของ ${currentProfile.name || 'นักเรียน'} · เกณฑ์ผ่าน 85%`}
                  </div>
                </div>

                {isAdmin ? (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      งบประมาณโครงการ (ปี 2570)
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {CODER_KIDS_PROJECT_2570_META.totalBudgetBaht.toLocaleString('th-TH')} บาท
                    </div>
                    <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      เบิกจ่ายจริง {totalBudgetSpent.toLocaleString('th-TH')} บาท (ขอถัวจ่ายทุกรายการ)
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      กิจกรรมหลักที่ฉันผ่านแล้ว ({effectiveCurriculumGrade})
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                      {studentCompletedActivitiesCount} / 4 กิจกรรม
                    </div>
                    <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      หลักสูตรสะสม {effectiveCurriculumGrade}: {gradeCurriculumSummary.totalCompletedMissions}/{gradeCurriculumSummary.totalRequiredMissions} ภารกิจ ({gradeCurriculumSummary.overallPercent}%)
                    </div>
                  </div>
                )}
              </div>

              {/* Auto-Calculation Controls & Transparent Formula Explanation */}
              <div className="p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {!isAdmin
                            ? `ตารางฝึกปฏิบัติของฉัน (${currentProfile.name || 'นักเรียน'}) — หลักสูตรสะสม ${effectiveCurriculumGrade}`
                            : isAutoSyncHours
                            ? `โหมดคำนวณอัตโนมัติจากข้อมูลผู้เรียนจริง (${roster.length} คน)`
                            : 'โหมดกำหนดชั่วโมงและผู้เข้าร่วมเองโดยคุณครู'}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            isAutoSyncHours
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          }`}
                        >
                          {!isAdmin
                            ? 'แสดงเฉพาะข้อมูลของฉัน'
                            : isAutoSyncHours
                            ? 'ซิงก์อัตโนมัติเปิดอยู่'
                            : 'กำหนดเอง'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {isAdmin ? (
                          <>
                            ชั่วโมงที่ดำเนินการแล้วนับจากรอบที่มีสถานะ <strong>“เสร็จสิ้น”</strong> · อัตราเข้าร่วมเฉลี่ยคำนวณจาก <strong>(ผู้เข้าร่วมจริง ÷ นักเรียนเป้าหมาย)</strong> เชื่อมโยงข้อมูล ปพ.5 ทั้ง 4 โมดูล, โครงงาน และแบบประเมินอัตโนมัติ
                          </>
                        ) : (
                          <>
                            คำนวณชั่วโมงและสถานะของ <strong>{currentProfile.name || 'นักเรียน'}</strong> ตามเกณฑ์ <strong>{getGradeRequirementLabel(effectiveCurriculumGrade)}</strong> จากความก้าวหน้าทั้ง 4 โมดูล, ผลสอบ, โครงงาน และแบบประเมินของตนเองโดยเฉพาะ
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHoursFormulaInfo((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>{showHoursFormulaInfo ? 'ซ่อนเกณฑ์คำนวณ' : 'ดูที่มาการคำนวณ'}</span>
                    </button>

                    {isAdmin && (
                      <>
                        {isAutoSyncHours ? (
                          <>
                            <button
                              type="button"
                              onClick={handleSaveAutoSessionsToCloud}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>ซิงก์ &amp; บันทึกลงคลาวด์</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAutoSyncHours(false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-bold hover:border-slate-400 transition-colors cursor-pointer"
                            >
                              <span>สลับเป็นแก้ไขเอง</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleAutoSyncHours(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>คำนวณอัตโนมัติจากข้อมูลจริง</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {showHoursFormulaInfo && (
                  <div className="pt-3 border-t border-indigo-200/70 dark:border-indigo-800/60 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                    {CODER_KIDS_PROJECT_2570_META.activities.map((act) => {
                      const info = autoCalcResult.byActivity[act.activityNo];
                      return (
                        <div
                          key={act.activityNo}
                          className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-indigo-100 dark:border-indigo-900/50 space-y-0.5"
                        >
                          <div className="font-bold text-indigo-700 dark:text-indigo-300">
                            {isAdmin
                              ? `กิจกรรมที่ ${act.activityNo}: ${act.shortTitle} (${info.activeStudents}/${info.targetStudents} คน · ${info.attendancePercent}%)`
                              : `กิจกรรมที่ ${act.activityNo}: ${act.shortTitle} (${
                                  info.completedStudents >= 1
                                    ? 'ผ่านแล้ว'
                                    : info.activeStudents >= 1
                                    ? 'กำลังเรียน'
                                    : 'ยังไม่เริ่ม'
                                } · ${info.completedSessionsCount}/${info.totalSessionsCount} รอบ)`}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            {isAdmin
                              ? `แหล่งข้อมูล: ${info.sourceSummary} · ผ่านเกณฑ์ ${info.completedStudents} คน (${info.completedSessionsCount}/${info.totalSessionsCount} รอบเสร็จสิ้น)`
                              : `ที่มาของฉัน: ${info.sourceSummary}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4-Activity Breakdown Grid with Quick-Launch to Digital Learning Resources */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {CODER_KIDS_PROJECT_2570_META.activities.map((act) => {
                  const stat = hoursSummary.byActivity[act.activityNo];
                  const autoAct = autoCalcResult.byActivity[act.activityNo];
                  const selected = activityFilter === act.activityNo;
                  const studentStatusLabel =
                    autoAct.completedStudents >= 1
                      ? 'ผ่านแล้ว'
                      : autoAct.activeStudents >= 1
                      ? 'กำลังเรียน'
                      : 'ยังไม่เริ่ม';
                  return (
                    <div
                      key={act.activityNo}
                      className={`p-4 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-300 dark:ring-indigo-800'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActivityFilter((prev) =>
                            prev === act.activityNo ? 'all' : act.activityNo
                          )
                        }
                        className="text-left w-full cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-indigo-700 dark:text-indigo-400">
                            กิจกรรมที่ {act.activityNo}
                          </span>
                          <span className="tabular-nums">{act.period}</span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                          “{act.shortTitle}”
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>
                            {isAdmin ? 'ปฏิบัติจริง' : 'ผ่านแล้ว'}{' '}
                            <strong>{stat.completedHours}</strong>/{stat.plannedHours} ชม.
                          </span>
                          {isAdmin ? (
                            <span>งบ {act.budgetBaht.toLocaleString('th-TH')} บ.</span>
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                autoAct.completedStudents >= 1
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : autoAct.activeStudents >= 1
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {studentStatusLabel}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {isAdmin ? (
                            <>
                              {act.deliverableNumbers} · เข้าร่วม{' '}
                              {isAutoSyncHours && autoAct.targetStudents > 0
                                ? `${autoAct.attendancePercent}% (${autoAct.activeStudents}/${autoAct.targetStudents} คน)`
                                : `${stat.avgAttendancePercent}%`}
                            </>
                          ) : (
                            <>
                              {act.deliverableNumbers}
                              {typeof autoAct.subMissionTotal === 'number' && autoAct.subMissionTotal > 0
                                ? ` · ภารกิจหลัก ${autoAct.subMissionCompleted ?? 0}/${autoAct.subMissionTotal} (${autoAct.subMissionPercent ?? 0}%)`
                                : ''}
                              {' · '}
                              {autoAct.completedSessionsCount}/{autoAct.totalSessionsCount} รอบที่ผ่าน
                            </>
                          )}
                        </div>
                      </button>

                      {/* Quick-Launch Buttons to Linked School Digital Learning Resources */}
                      {(() => {
                        const visibleQuickLaunchTabs = getActivityQuickLaunchTabsForGrade(
                          act,
                          effectiveCurriculumGrade,
                          isAdmin
                        );
                        if (!onNavigateModule || visibleQuickLaunchTabs.length === 0) return null;
                        return (
                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-1.5">
                            {visibleQuickLaunchTabs.map((ql) => (
                              <button
                                key={`${act.activityNo}_${ql.resourceId}`}
                                type="button"
                                onClick={() =>
                                  handleQuickLaunchResource(ql.tab, ql.subSection, ql.resourceId)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 dark:bg-slate-800 dark:hover:bg-indigo-950/80 dark:text-slate-300 dark:hover:text-indigo-200 transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[150px]">{ql.label}</span>
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              {/* Toolbar & Search */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs flex-1 min-w-[260px]">
                  <button
                    onClick={() => setActivityFilter('all')}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      activityFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    แสดงทุกกิจกรรม ({effectiveSessions.length})
                  </button>
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={sessionSearchQuery}
                      onChange={(e) => setSessionSearchQuery(e.target.value)}
                      placeholder="ค้นหาหัวข้อ, วิทยากร, ชั้น, เดือน..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    {sessionSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setSessionSearchQuery('')}
                        aria-label="ล้างคำค้นหาตารางปฏิบัติ"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => setShowAddSession((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มรอบฝึกปฏิบัติ</span>
                  </button>
                )}
              </div>

              {/* Filtered Schedule Stats Strip */}
              {isSessionFilterActive && (
                <div className="px-4 py-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-indigo-900 dark:text-indigo-200 tabular-nums">
                    <span className="font-bold">
                      ผลกรอง: {filteredSessions.length} / {effectiveSessions.length} รอบ
                    </span>
                    <span>
                      ปฏิบัติแล้ว <strong>{filteredHoursSummary.totalCompletedHours}</strong> /{' '}
                      {filteredHoursSummary.totalPlannedHours} ชม.
                    </span>
                    <span>
                      อัตราเข้าร่วมเฉลี่ย{' '}
                      <strong>
                        {isAdmin &&
                        filteredHoursSummary.completedSessions +
                          filteredHoursSummary.inProgressSessions >
                          0
                          ? filteredHoursSummary.conductedAvgAttendancePercent
                          : filteredHoursSummary.avgAttendancePercent}
                        %
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActivityFilter('all');
                      setSessionSearchQuery('');
                    }}
                    className="text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    ล้างตัวกรอง
                  </button>
                </div>
              )}

              {/* Add Session Drawer */}
              {showAddSession && (
                <form
                  onSubmit={handleAddSession}
                  className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
                >
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      กิจกรรมหลัก
                    </label>
                    <select
                      value={newSession.activityNo}
                      onChange={(e) =>
                        setNewSession((p) => ({
                          ...p,
                          activityNo: Number(e.target.value) as ProjectActivityNo,
                        }))
                      }
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {CODER_KIDS_PROJECT_2570_META.activities.map((a) => (
                        <option key={a.activityNo} value={a.activityNo}>
                          กิจกรรมที่ {a.activityNo}: {a.shortTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ครั้งที่ / ช่วงเวลา
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newSession.weekLabel}
                        onChange={(e) => setNewSession((p) => ({ ...p, weekLabel: e.target.value }))}
                        placeholder="ครั้งที่ 9"
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={newSession.dateText}
                        onChange={(e) => setNewSession((p) => ({ ...p, dateText: e.target.value }))}
                        placeholder="ก.ค. 2570"
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      หัวข้อการฝึกปฏิบัติ / เวิร์กช็อป
                    </label>
                    <input
                      type="text"
                      required
                      value={newSession.title}
                      onChange={(e) => setNewSession((p) => ({ ...p, title: e.target.value }))}
                      placeholder="เช่น ฝึกสร้างเกม Scratch จับขยะรีไซเคิลด้วยตัวแปรและเงื่อนไข"
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ระดับชั้น
                    </label>
                    <select
                      value={newSession.gradeTarget}
                      onChange={(e) =>
                        setNewSession((p) => ({
                          ...p,
                          gradeTarget: e.target.value as PracticeSessionRecord['gradeTarget'],
                        }))
                      }
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="ป.4–ป.6">ป.4–ป.6</option>
                      <option value="ป.4">ป.4</option>
                      <option value="ป.5">ป.5</option>
                      <option value="ป.6">ป.6</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      จำนวนชั่วโมง
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={newSession.hours}
                      onChange={(e) => setNewSession((p) => ({ ...p, hours: Number(e.target.value) }))}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ผู้เข้าร่วม / เป้าหมาย (คน)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={newSession.participantCount}
                        onChange={(e) =>
                          setNewSession((p) => ({ ...p, participantCount: Number(e.target.value) }))
                        }
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                      />
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={newSession.targetParticipants}
                        onChange={(e) =>
                          setNewSession((p) => ({ ...p, targetParticipants: Number(e.target.value) }))
                        }
                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      วิทยากร / ครูผู้รับผิดชอบ
                    </label>
                    <input
                      type="text"
                      value={newSession.instructor}
                      onChange={(e) => setNewSession((p) => ({ ...p, instructor: e.target.value }))}
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      บันทึกผลการฝึกปฏิบัติ
                    </label>
                    <input
                      type="text"
                      value={newSession.notes}
                      onChange={(e) => setNewSession((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="เช่น นักเรียนสร้างชิ้นงานได้ครบทุกคน พร้อมบันทึกผลใน Showcase"
                      className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                    >
                      บันทึกตาราง
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddSession(false)}
                      className="py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </form>
              )}

              {/* Practice Schedule & Attendance Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3 font-bold">รอบ / ช่วงเวลา</th>
                      <th className="py-3 px-3 font-bold">กิจกรรม & หัวข้อฝึกปฏิบัติ</th>
                      <th className="py-3 px-3 font-bold text-center">ชั่วโมง</th>
                      <th className="py-3 px-3 font-bold text-center">
                        {isAdmin ? 'ผู้เข้าร่วม (คน)' : 'การเข้าร่วมของฉัน'}
                      </th>
                      <th className="py-3 px-3 font-bold text-center">สถานะ</th>
                      {isAdmin && <th className="py-3 px-3 font-bold text-right">จัดการ</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredSessions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isAdmin ? 6 : 5}
                          className="py-10 px-4 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400"
                        >
                          ไม่พบรอบฝึกปฏิบัติที่ตรงกับคำค้นหาหรือกิจกรรมที่เลือก
                        </td>
                      </tr>
                    ) : (
                    filteredSessions.map((session) => {
                      const attPct =
                        session.targetParticipants > 0
                          ? Math.min(
                              100,
                              Math.round((session.participantCount / session.targetParticipants) * 100)
                            )
                          : 0;
                      const studentParticipated = session.participantCount >= 1;
                      return (
                        <tr
                          key={session.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-3 align-top whitespace-nowrap">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {session.weekLabel}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {session.dateText} · {session.gradeTarget}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top">
                            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                              กิจกรรมที่ {session.activityNo} · {session.deliverableRef}
                            </div>
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {session.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              ผู้สอน: {session.instructor}
                              {session.notes ? ` · ${session.notes}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top text-center">
                            {isAdmin ? (
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={session.hours}
                                onChange={(e) =>
                                  handleUpdateSessionHoursOrAttendance(
                                    session.id,
                                    'hours',
                                    Number(e.target.value)
                                  )
                                }
                                aria-label={`ชั่วโมง ${session.weekLabel}`}
                                className="w-16 text-center p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white tabular-nums"
                              />
                            ) : (
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {session.hours}
                              </span>
                            )}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              ชม.
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top text-center">
                            {isAdmin ? (
                              <>
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    min={0}
                                    max={500}
                                    value={session.participantCount}
                                    onChange={(e) =>
                                      handleUpdateSessionHoursOrAttendance(
                                        session.id,
                                        'participantCount',
                                        Number(e.target.value)
                                      )
                                    }
                                    aria-label={`ผู้เข้าร่วม ${session.weekLabel}`}
                                    className="w-16 text-center p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white tabular-nums"
                                  />
                                  <span className="text-xs text-slate-500 tabular-nums">
                                    /{session.targetParticipants}
                                  </span>
                                </div>
                                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                                  {attPct}%
                                </div>
                              </>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                  studentParticipated
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                }`}
                              >
                                {studentParticipated ? 'เข้าร่วมแล้ว' : 'ยังไม่เริ่ม'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top text-center">
                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => handleToggleSessionStatus(session)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                isAdmin ? 'cursor-pointer' : 'cursor-default opacity-90'
                              } ${
                                session.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                  : session.status === 'in_progress'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                                  : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                              }`}
                            >
                              {session.status === 'completed' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {session.status === 'completed'
                                  ? isAdmin
                                    ? 'เสร็จสิ้น'
                                    : 'ผ่านแล้ว'
                                  : session.status === 'in_progress'
                                  ? isAdmin
                                    ? 'กำลังดำเนินการ'
                                    : 'กำลังเรียน'
                                  : 'ตามแผน'}
                              </span>
                            </button>
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-3 align-top text-right">
                              <button
                                onClick={() => handleDeleteSession(session.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                title="ลบรายการนี้"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>

              {/* =================================================================
                  ACTIVITY 3 BASIC CODING ARTIFACT EVALUATION (Deliverable #10 / KPI #1)
              ================================================================== */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-400">
                      <Code2 className="w-4 h-4" />
                      <span>กิจกรรมที่ 3 · ผลผลิตข้อ 10 · ตัวชี้วัดที่ 1</span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {isAdmin
                        ? 'แบบประเมินชิ้นงานการเขียนโปรแกรมเบื้องต้นของผู้เรียน'
                        : `ผลการประเมินชิ้นงานเขียนโปรแกรมเบื้องต้นของฉัน (${currentProfile.name || 'นักเรียน'})`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      ประเมินทักษะการเขียนโปรแกรมอย่างง่าย (Scratch / Micro:bit / ผังงาน) เพื่อแก้ปัญหาในชีวิตประจำวัน (เต็ม 16 คะแนน · ผ่านเกณฑ์ระดับดี ≥ 70%)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200">
                      ประเมินแล้ว {visibleCodingArtifactSummary.count} ชิ้น
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-bold text-emerald-700 dark:text-emerald-300">
                      ผ่านเกณฑ์ {visibleCodingArtifactSummary.passedPercent}% (เฉลี่ย {visibleCodingArtifactSummary.avgScore16.toFixed(1)}/16)
                    </span>
                    {!isAdmin && onNavigateModule && (
                      <button
                        type="button"
                        onClick={() => handleQuickLaunchResource('codingLab', undefined, 'module_3_coding')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>สร้างชิ้นงานใน Coding Lab</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Teacher Evaluation Form for Activity 3 Coding Artifacts */}
                {isAdmin && (
                  <form
                    onSubmit={handleAddCodingArtifactEval}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          ชื่อ – นามสกุลนักเรียน
                        </label>
                        <StudentRosterCombobox
                          required
                          value={newCodingArtifact.studentName}
                          roster={roster}
                          ariaLabel="ชื่อ-นามสกุลนักเรียน (ประเมินชิ้นงานโค้ดดิ้ง)"
                          placeholder="พิมพ์ค้นหาชื่อ, ชื่อเล่น หรือห้อง (เช่น 5/1)..."
                          onChange={(val) =>
                            setNewCodingArtifact((p) => ({ ...p, studentName: val }))
                          }
                          onSelectStudent={(stu) =>
                            setNewCodingArtifact((p) => ({
                              ...p,
                              studentName: stu.name,
                              gradeRoom: stu.fullGradeText || p.gradeRoom || 'ป.4/1',
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          ระดับชั้น / ห้อง
                        </label>
                        <input
                          type="text"
                          value={newCodingArtifact.gradeRoom}
                          onChange={(e) =>
                            setNewCodingArtifact((p) => ({ ...p, gradeRoom: e.target.value }))
                          }
                          placeholder="เช่น ป.4/1 (เติมอัตโนมัติเมื่อเลือกนักเรียน)"
                          className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          เครื่องมือที่ใช้พัฒนา
                        </label>
                        <select
                          value={newCodingArtifact.tool}
                          onChange={(e) =>
                            setNewCodingArtifact((p) => ({
                              ...p,
                              tool: e.target.value as CodingArtifactEvalRecord['tool'],
                            }))
                          }
                          className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          <option value="Scratch">Scratch (Block Coding)</option>
                          <option value="Micro:bit">Micro:bit Simulator / Board</option>
                          <option value="Flowchart / Unplugged">Flowchart / Unplugged</option>
                          <option value="Python / Block Coding">Python / Block Coding</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          ชื่อชิ้นงานโปรแกรมเบื้องต้น
                        </label>
                        <input
                          type="text"
                          required
                          value={newCodingArtifact.artifactTitle}
                          onChange={(e) =>
                            setNewCodingArtifact((p) => ({ ...p, artifactTitle: e.target.value }))
                          }
                          placeholder="เช่น เกมแยกขยะรีไซเคิลด้วย Scratch"
                          className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {(
                        [
                          { key: 'problemSolving', label: '1. ออกแบบขั้นตอนแก้ปัญหา (1–4)' },
                          { key: 'blockLogic', label: '2. ความถูกต้องของโค้ด/ลูป/เงื่อนไข (1–4)' },
                          { key: 'debugging', label: '3. การตรวจสอบและแก้บั๊ก (1–4)' },
                          { key: 'realLifeUse', label: '4. ประยุกต์ใช้ในชีวิตประจำวัน (1–4)' },
                        ] as const
                      ).map((crit) => (
                        <div key={crit.key} className="space-y-1">
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            {crit.label}
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() =>
                                  setNewCodingArtifact((p) => ({ ...p, [crit.key]: v }))
                                }
                                className={`py-1.5 rounded-md font-bold tabular-nums border cursor-pointer ${
                                  newCodingArtifact[crit.key] === v
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={newCodingArtifact.notes}
                        onChange={(e) =>
                          setNewCodingArtifact((p) => ({ ...p, notes: e.target.value }))
                        }
                        placeholder="ข้อเสนอแนะเพิ่มเติมจากคุณครู (ไม่บังคับ)..."
                        className="flex-1 min-w-[220px] p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>บันทึกผลประเมินชิ้นงาน</span>
                      </button>
                    </div>
                  </form>
                )}

                {isAdmin && visibleCodingArtifacts.length > 0 && (
                  <div className="relative max-w-sm">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={codingArtifactSearchQuery}
                      onChange={(e) => setCodingArtifactSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อนักเรียน, ชื่อชิ้นงาน, Scratch, Micro:bit..."
                      className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    {codingArtifactSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCodingArtifactSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="ล้างคำค้นหาชิ้นงานโค้ด"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-3 font-bold">นักเรียน / ห้อง</th>
                        <th className="py-2.5 px-3 font-bold">ชื่อชิ้นงาน &amp; เครื่องมือ</th>
                        <th className="py-2.5 px-3 font-bold text-center">คะแนน (16)</th>
                        <th className="py-2.5 px-3 font-bold text-center">ระดับคุณภาพ</th>
                        <th className="py-2.5 px-3 font-bold">ข้อเสนอแนะ</th>
                        {isAdmin && <th className="py-2.5 px-3 font-bold text-right">ลบ</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredCodingArtifacts.length === 0 ? (
                        <tr>
                          <td
                            colSpan={isAdmin ? 6 : 5}
                            className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5"
                          >
                            {codingArtifactSearchQuery.trim() ? (
                              <>
                                <div>
                                  ไม่พบชิ้นงานเขียนโปรแกรมที่ตรงกับคำค้นหา “{codingArtifactSearchQuery}”
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setCodingArtifactSearchQuery('')}
                                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  ล้างคำค้นหา
                                </button>
                              </>
                            ) : isAdmin ? (
                              'ยังไม่มีบันทึกการประเมินชิ้นงานเขียนโปรแกรมเบื้องต้น (ผลผลิตข้อ 10) — คุณครูสามารถค้นหาชื่อนักเรียนและบันทึกผลประเมินจากฟอร์มด้านบนได้ทันที'
                            ) : (
                              'ยังไม่มีผลประเมินชิ้นงานเขียนโปรแกรมเบื้องต้นของคุณ — ลองสร้างชิ้นงานใน Scratch หรือ Micro:bit เพื่อให้คุณครูประเมิน'
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredCodingArtifacts.map((art) => {
                          const score = evaluateCodingArtifact(art);
                          return (
                            <tr key={art.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 dark:text-white">{art.studentName}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {art.gradeRoom} · {art.dateText}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 dark:text-white">{art.artifactTitle}</div>
                                <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                                  {art.tool} · ครูผู้ประเมิน: {art.evaluatorName}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                {score.total16}/16 ({score.percent}%)
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`text-xs font-bold ${
                                    score.qualityLevel === 'ดีเยี่ยม'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : score.qualityLevel === 'ดี'
                                      ? 'text-indigo-700 dark:text-indigo-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {score.qualityLevel}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                                {art.notes || '—'}
                              </td>
                              {isAdmin && (
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCodingArtifactEval(art.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                                    title="ลบรายการ"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 2: DIGITAL LEARNING RESOURCE ACCESS REGISTRY & SKILL ASSESSMENT
              (DELIVERABLE #9 & OFFICIAL KPI #4 >= 85%)
          ================================================================== */}
          {activeTab === 'resources' && (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? 'อัตราการเข้าถึงแหล่งเรียนรู้ดิจิทัล (ตัวชี้วัดที่ 4)'
                      : 'จำนวนครั้งที่ฉันเข้าใช้แหล่งเรียนรู้ดิจิทัล'}
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {isAdmin
                      ? `${digitalResourceSummary.accessPercent}%`
                      : `${studentResourceStats.totalVisits} ครั้ง`}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAdmin
                      ? `${digitalResourceSummary.accessedStudentsCount} / ${digitalResourceSummary.targetStudents} คน (เป้า ≥ 85%)`
                      : 'บันทึกอัตโนมัติทุกครั้งที่เปิด e-Book, 3D Lab และบทเรียน'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAdmin ? 'ยอดเข้าใช้งานสะสมทั้งหมด' : 'จำนวนแหล่งเรียนรู้ที่ฉันเปิดใช้งานแล้ว'}
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {isAdmin
                      ? `${digitalResourceSummary.totalVisits} ครั้ง`
                      : `${studentResourceStats.uniqueCount} / ${DIGITAL_LEARNING_RESOURCES_CATALOG.length} แหล่ง`}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAdmin
                      ? `เฉลี่ย ${digitalResourceSummary.avgUniqueResources} แหล่งเรียนรู้/คน`
                      : 'เลือกเปิดแหล่งเรียนรู้เพิ่มเติมจากรายการด้านล่าง'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ผลประเมินทักษะการใช้แหล่งเรียนรู้
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {isAdmin
                      ? `${digitalResourceSummary.skillPassedPercent}%`
                      : studentSkillEvalStats.count > 0
                      ? `${studentSkillEvalStats.avgPercent}%`
                      : 'รอประเมิน'}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isAdmin
                      ? `ผ่านเกณฑ์ ${digitalResourceSummary.skillPassedCount}/${digitalResourceSummary.uniqueSkillStudentsCount} คน (เฉลี่ย ${digitalResourceSummary.avgSkillPercent}% · ${digitalResourceSummary.skillEvalCount} รายการ)`
                      : studentSkillEvalStats.count > 0
                      ? `ระดับ: ${studentSkillEvalStats.qualityLevel} (${studentSkillEvalStats.count} รายการ)`
                      : 'ส่งแบบประเมินตนเองด้านล่างรับ +15 แต้ม'}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isAdmin ? 'ทะเบียนผลผลิตข้อ 9 (ปีงบประมาณ 2570)' : 'สถานะการใช้แหล่งเรียนรู้ของฉัน'}
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                    {isAdmin
                      ? digitalResourceSummary.meetsAccess85
                        ? 'บรรลุเป้าหมาย ≥ 85%'
                        : 'กำลังบันทึกสถิติ'
                      : studentResourceStats.uniqueCount > 0
                      ? 'เข้าใช้งานแล้ว'
                      : 'ยังไม่เริ่มใช้งาน'}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {isAdmin
                      ? 'ซิงก์ทะเบียนผู้เรียนจริงเข้าสู่รายงานผล A4 อัตโนมัติ'
                      : `เฉพาะข้อมูลของ ${currentProfile.name || 'นักเรียน'} (บันทึกอัตโนมัติ)`}
                  </div>
                </div>
              </div>

              {/* Quick-Launch School Digital Learning Resources Grid */}
              {(() => {
                const visibleResources = getDigitalResourcesForGrade(effectiveCurriculumGrade, isAdmin);
                return (
                  <div className="p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/25 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          ทางลัดเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียนอนุบาลนราธิวาส ({visibleResources.length} แหล่ง
                          {!isAdmin && visibleResources.length < DIGITAL_LEARNING_RESOURCES_CATALOG.length
                            ? ` สำหรับชั้น ${effectiveCurriculumGrade}`
                            : ''}
                          )
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          คลิกเปิดแหล่งเรียนรู้ที่ต้องการ — ระบบจะบันทึกสถิติการเข้าใช้งานลงในทะเบียน (ผลผลิตข้อ 9) ให้อัตโนมัติ
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {visibleResources.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() =>
                            handleQuickLaunchResource(res.targetTab, res.targetSubSection, res.id)
                          }
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left transition-all flex items-start justify-between gap-2 cursor-pointer group"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
                              <span>กิจกรรมที่ {res.activityNo}</span>
                              {res.gradeBadge && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                  {res.gradeBadge}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 truncate">
                              {res.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                              {res.description}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0 mt-1" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Teacher Mode Control Banner: Auto-Evaluate from Registry vs Teacher Manual Assessment */}
              {isAdmin && (
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    autoSyncResourceSkill
                      ? 'border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-[240px] flex-1">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          autoSyncResourceSkill
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {autoSyncResourceSkill
                            ? 'โหมดระบบประเมินอัตโนมัติจากทะเบียนเข้าใช้งานแหล่งเรียนรู้ (เปิดอยู่)'
                            : 'โหมดครูประเมินทักษะการใช้แหล่งเรียนรู้ด้วยตนเอง'}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {autoSyncResourceSkill
                            ? `ระบบคำนวณคะแนนเกณฑ์ 4 ด้านอัตโนมัติจากสถิติในทะเบียนผลผลิตข้อ 9 (${resourceSkillRoleCounts.system} คน) และให้ผลครูประเมิน (${resourceSkillRoleCounts.teacher} คน) มีผลทับค่าอัตโนมัติทันทีเมื่อครูปรับคะแนน`
                            : 'แสดงเฉพาะผลการประเมินที่ครูบันทึกเองและที่นักเรียนประเมินตนเอง (สามารถเลือกนักเรียนในแบบฟอร์มเพื่อดึงคะแนนแนะนำจากทะเบียนมาช่วยประเมินได้)'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setShowResourceSkillFormulaInfo((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:border-sky-400 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>{showResourceSkillFormulaInfo ? 'ซ่อนเกณฑ์คำนวณ' : 'ดูเกณฑ์ประเมินอัตโนมัติ'}</span>
                      </button>

                      {autoSyncResourceSkill && resourceSkillRoleCounts.system > 0 && (
                        <button
                          type="button"
                          onClick={handleConfirmAllAutoResourceSkillsToTeacher}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>ยืนยันเป็นผลครูประเมินทั้งหมด ({resourceSkillRoleCounts.system} คน)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleAutoSyncResourceSkill(!autoSyncResourceSkill)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                          autoSyncResourceSkill
                            ? 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-indigo-400'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>
                          {autoSyncResourceSkill
                            ? 'สลับเป็นโหมดครูประเมินเอง'
                            : 'เปิดระบบประเมินอัตโนมัติจากทะเบียน'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {showResourceSkillFormulaInfo && (
                    <div className="pt-3 border-t border-sky-200/80 dark:border-sky-800/70 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white">
                          ข้อ 1: การเข้าถึงและใช้งานอย่างปลอดภัย (1–4)
                        </div>
                        <div className="mt-0.5">
                          4 = เข้าแหล่งปลอดภัย/พื้นฐาน (ICT ปลอดภัย, e-Book, ห้องเรียน) ≥ 3 ครั้ง/แหล่ง · 3 = เข้าแหล่งพื้นฐานหรือ ≥ 2 ครั้ง · 2 = เข้าใช้ 1 ครั้ง
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white">
                          ข้อ 2: การสืบค้นและเลือกใช้สื่อตรงเรื่อง (1–4)
                        </div>
                        <div className="mt-0.5">
                          4 = ใช้หลากหลาย ≥ 4 แหล่ง หรือ ≥ 3 แหล่งร่วมกับแหล่งสืบค้น/คลังสื่อ · 3 = ใช้ ≥ 2 แหล่ง · 2 = ใช้ 1 แหล่ง
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white">
                          ข้อ 3: ประยุกต์แก้ปัญหาและสร้างชิ้นงาน (1–4)
                        </div>
                        <div className="mt-0.5">
                          4 = ใช้ห้องแล็บปฏิบัติ/สร้างผลงาน (Scratch, Micro:bit, Python, Flowchart, Showcase, 3D) ≥ 2 แหล่ง · 3 = ≥ 1 แหล่งปฏิบัติ · 2 = สื่อทั่วไป
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white">
                          ข้อ 4: เรียนรู้ด้วยตนเองต่อเนื่อง Lifelong Learning (1–4)
                        </div>
                        <div className="mt-0.5">
                          4 = เข้าใช้ ≥ 5 ครั้ง หรือ ≥ 4 แหล่ง (หรือ ≥ 3 แหล่งร่วมกับคลังข้อสอบ/สนามโค้ด) · 3 = ≥ 3 ครั้ง หรือ ≥ 2 แหล่ง · 2 = 1–2 ครั้ง
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Dual-Role Digital Resource Skill Assessment Form */}
              <form
                ref={resourceSkillFormRef}
                onSubmit={handleSubmitResourceSkillEval}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold mb-1 ${
                        isAdmin
                          ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                      }`}
                    >
                      {isAdmin ? <GraduationCap className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                      <span>
                        {isAdmin
                          ? 'ครูประเมิน / ปรับคะแนนทักษะการใช้แหล่งเรียนรู้ดิจิทัลของนักเรียน'
                          : 'นักเรียนประเมินทักษะการใช้งานแหล่งเรียนรู้ดิจิทัลของตนเอง (+15 แต้ม)'}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      แบบประเมินการใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน (ตัวชี้วัดที่ 4 · เกณฑ์ 1–4 คะแนน)
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ชื่อ – นามสกุลนักเรียน
                    </label>
                    <StudentRosterCombobox
                      required
                      readOnly={!isAdmin}
                      value={newResourceSkill.studentName}
                      roster={roster}
                      ariaLabel="ชื่อ-นามสกุลนักเรียน (ประเมินทักษะแหล่งเรียนรู้ดิจิทัล)"
                      placeholder="พิมพ์ค้นหาชื่อ, ชื่อเล่น หรือห้อง (เช่น 5/1)..."
                      inputClassName="py-2.5"
                      onChange={(val) =>
                        setNewResourceSkill((p) => ({ ...p, studentName: val }))
                      }
                      onSelectStudent={(stu) => {
                        const matchedLog = effectiveResourceLogs.find((l) =>
                          matchesStudentIdentity(
                            { ownerId: l.ownerId, studentName: l.studentName },
                            { uid: stu.id, name: stu.name }
                          )
                        );
                        const existingTeacher = state.resourceSkillEvals.find(
                          (e) =>
                            e.evaluatorRole === 'teacher' &&
                            matchesStudentIdentity(e, { uid: stu.id, name: stu.name })
                        );
                        const suggested =
                          existingTeacher ||
                          (matchedLog ? autoComputeResourceSkillFromLog(matchedLog) : null);
                        setNewResourceSkill((p) => ({
                          ...p,
                          studentName: stu.name,
                          gradeRoom: stu.fullGradeText || matchedLog?.gradeRoom || p.gradeRoom || 'ป.4/1',
                          ...(suggested
                            ? {
                                accessSafe: suggested.accessSafe,
                                searchInfo: suggested.searchInfo,
                                applyLearning: suggested.applyLearning,
                                selfDirected: suggested.selfDirected,
                                notes: existingTeacher?.notes || suggested.notes || '',
                              }
                            : {}),
                        }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ระดับชั้น / ห้อง
                    </label>
                    <input
                      type="text"
                      required
                      value={newResourceSkill.gradeRoom}
                      onChange={(e) =>
                        setNewResourceSkill((p) => ({ ...p, gradeRoom: e.target.value }))
                      }
                      placeholder={
                        isAdmin ? 'เช่น ป.4/1 (เติมอัตโนมัติเมื่อเลือกนักเรียน)' : 'ป.4/1'
                      }
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Live Registry Evidence Card when Teacher selects a student */}
                {isAdmin && selectedStudentResourceLog && selectedStudentAutoSkill && (
                  <div className="p-3 rounded-xl border border-sky-200 dark:border-sky-800/80 bg-sky-50/70 dark:bg-sky-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-[220px] flex-1">
                      <div className="font-bold text-sky-900 dark:text-sky-200 tabular-nums">
                        ข้อมูลจากทะเบียนแหล่งเรียนรู้: เข้าใช้ {selectedStudentResourceLog.totalVisits} ครั้ง ·{' '}
                        {selectedStudentResourceLog.uniqueResourcesCount} แหล่งเรียนรู้
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        คะแนนแนะนำจากทะเบียน: ข้อ 1 = {selectedStudentAutoSkill.accessSafe}, ข้อ 2 ={' '}
                        {selectedStudentAutoSkill.searchInfo}, ข้อ 3 = {selectedStudentAutoSkill.applyLearning}, ข้อ 4 ={' '}
                        {selectedStudentAutoSkill.selfDirected} (รวม{' '}
                        <strong>
                          {evaluateResourceSkillRecord(selectedStudentAutoSkill).total16}/16 ·{' '}
                          {evaluateResourceSkillRecord(selectedStudentAutoSkill).qualityLevel}
                        </strong>
                        )
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setNewResourceSkill((p) => ({
                          ...p,
                          accessSafe: selectedStudentAutoSkill.accessSafe,
                          searchInfo: selectedStudentAutoSkill.searchInfo,
                          applyLearning: selectedStudentAutoSkill.applyLearning,
                          selfDirected: selectedStudentAutoSkill.selfDirected,
                          notes: selectedStudentAutoSkill.notes,
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer shrink-0"
                    >
                      ดึงคะแนนแนะนำจากทะเบียน
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {RESOURCE_SKILL_CRITERIA.map((crit) => (
                    <div
                      key={crit.key}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {isAdmin ? crit.teacherLabel : crit.studentLabel}
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              setNewResourceSkill((p) => ({ ...p, [crit.key]: v }))
                            }
                            className={`py-1.5 rounded-lg font-bold border tabular-nums cursor-pointer ${
                              newResourceSkill[crit.key] === v
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={newResourceSkill.notes}
                    onChange={(e) =>
                      setNewResourceSkill((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder={
                      isAdmin
                        ? 'บันทึกสังเกตการใช้แหล่งเรียนรู้ของนักเรียน (ไม่บังคับ)...'
                        : 'แหล่งเรียนรู้ดิจิทัลที่ฉันชอบมากที่สุดหรือสิ่งที่ได้เรียนรู้ (ไม่บังคับ)...'
                    }
                    className="flex-1 min-w-[220px] p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                  >
                    {isAdmin ? 'บันทึกผลประเมิน (ครู)' : 'ส่งแบบประเมินทักษะของฉัน (+15 แต้ม)'}
                  </button>
                </div>
              </form>

              {/* Digital Resource Access Registry Table (Deliverable #9) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {isAdmin
                      ? `ทะเบียนบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน (${filteredResourceLogs.length} คน · ผลผลิตข้อ 9)`
                      : 'ประวัติการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของฉัน (บันทึกอัตโนมัติ)'}
                  </h3>
                  {isAdmin && (
                    <div className="relative w-full sm:w-72">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={resourceSearchQuery}
                        onChange={(e) => setResourceSearchQuery(e.target.value)}
                        placeholder="ค้นหาชื่อนักเรียน, ห้อง, แหล่งเรียนรู้..."
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                      />
                      {resourceSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setResourceSearchQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isAdmin && resourceSearchQuery.trim().length > 0 && (
                  <div className="px-4 py-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-indigo-900 dark:text-indigo-200 tabular-nums">
                      <span className="font-bold">
                        ผลกรองทะเบียน: {filteredResourceLogs.length} / {visibleResourceLogs.length} คน
                      </span>
                      <span>
                        ยอดเข้าใช้สะสม <strong>{filteredResourceVisitsSum}</strong> ครั้ง
                      </span>
                      <span>
                        ผลประเมินทักษะที่ตรงเงื่อนไข <strong>{filteredResourceSkillEvals.length}</strong> รายการ
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setResourceSearchQuery('')}
                      className="text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                    >
                      ล้างตัวกรอง
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-3 font-bold">นักเรียน / ห้อง</th>
                        <th className="py-2.5 px-3 font-bold text-center">เข้าใช้งาน (ครั้ง)</th>
                        <th className="py-2.5 px-3 font-bold">แหล่งเรียนรู้ดิจิทัลที่เข้าใช้งาน</th>
                        <th className="py-2.5 px-3 font-bold">ใช้งานล่าสุด</th>
                        {isAdmin && <th className="py-2.5 px-3 font-bold text-right">ประเมินทักษะ</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredResourceLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={isAdmin ? 5 : 4}
                            className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5"
                          >
                            {resourceSearchQuery.trim() ? (
                              <>
                                <div>
                                  ไม่พบรายชื่อหรือแหล่งเรียนรู้ที่ตรงกับคำค้นหา “{resourceSearchQuery}”
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setResourceSearchQuery('')}
                                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  ล้างคำค้นหา
                                </button>
                              </>
                            ) : (
                              'ยังไม่มีรายการบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัล — ลองคลิกเปิดแหล่งเรียนรู้จากทางลัดด้านบน ระบบจะบันทึกให้อัตโนมัติทันที'
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredResourceLogs.map((log) => {
                          const matchedTeacherEval = isAdmin
                            ? state.resourceSkillEvals.find(
                                (e) =>
                                  e.evaluatorRole === 'teacher' &&
                                  matchesStudentIdentity(e, {
                                    uid: log.ownerId,
                                    name: log.studentName,
                                  })
                              ) || null
                            : null;
                          const previewEval =
                            matchedTeacherEval ||
                            (autoSyncResourceSkill ? autoComputeResourceSkillFromLog(log) : null);
                          const previewScore = previewEval
                            ? evaluateResourceSkillRecord(previewEval)
                            : null;
                          return (
                            <tr key={log.ownerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {log.studentName}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {log.gradeRoom}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                {log.totalVisits} ครั้ง
                                <div className="text-[11px] font-medium text-slate-500">
                                  ({log.uniqueResourcesCount} แหล่ง)
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex flex-wrap gap-1">
                                  {(log.visitedResources || []).slice(0, 5).map((rid) => (
                                    <span
                                      key={rid}
                                      className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold"
                                    >
                                      {getDigitalResourceTitle(rid)}
                                    </span>
                                  ))}
                                  {(log.visitedResources || []).length > 5 && (
                                    <span className="text-[11px] text-slate-500">
                                      +{(log.visitedResources || []).length - 5} อื่นๆ
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                                <div className="font-semibold text-slate-800 dark:text-slate-200">
                                  {log.lastResourceTitle}
                                </div>
                                <div className="text-[11px] text-slate-500">{log.lastAccessDateText}</div>
                              </td>
                              {isAdmin && (
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  {previewScore && (
                                    <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums mb-1">
                                      {previewScore.total16}/16 ({previewScore.qualityLevel})
                                      <span className="ml-1 font-normal text-slate-500">
                                        · {matchedTeacherEval ? 'ครู' : 'อัตโนมัติ'}
                                      </span>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePrefillTeacherResourceSkill({
                                        studentName: log.studentName,
                                        gradeRoom: log.gradeRoom,
                                        existingEval: matchedTeacherEval,
                                        log,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
                                  >
                                    {matchedTeacherEval ? 'แก้ไข (ครู)' : 'ครูประเมิน'}
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Resource Skill Evaluations List */}
              {visibleResourceSkillEvals.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      ผลการประเมินทักษะการใช้แหล่งเรียนรู้ดิจิทัล ({filteredResourceSkillEvals.length}
                      {isAdmin && (resourceSearchQuery.trim() || resourceSkillRoleFilter !== 'all')
                        ? ` / ${visibleResourceSkillEvals.length}`
                        : ''}{' '}
                      รายการ)
                    </h4>
                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {(
                          [
                            { id: 'all', label: `ทั้งหมด (${resourceSkillRoleCounts.total})` },
                            { id: 'system', label: `ระบบอัตโนมัติ (${resourceSkillRoleCounts.system})` },
                            { id: 'teacher', label: `ครูประเมิน (${resourceSkillRoleCounts.teacher})` },
                            { id: 'student', label: `นักเรียนประเมินเอง (${resourceSkillRoleCounts.student})` },
                          ] as const
                        ).map((roleBtn) => (
                          <button
                            key={roleBtn.id}
                            type="button"
                            onClick={() => setResourceSkillRoleFilter(roleBtn.id)}
                            className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                              resourceSkillRoleFilter === roleBtn.id
                                ? roleBtn.id === 'system'
                                  ? 'bg-sky-600 text-white border-sky-600'
                                  : roleBtn.id === 'student'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {roleBtn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                          <th className="py-2 px-3 font-bold">นักเรียน</th>
                          <th className="py-2 px-3 font-bold text-center">ผู้ประเมิน</th>
                          <th className="py-2 px-3 font-bold text-center">คะแนน (16)</th>
                          <th className="py-2 px-3 font-bold text-center">ระดับ</th>
                          <th className="py-2 px-3 font-bold">บันทึกเพิ่มเติม</th>
                          <th className="py-2 px-3 font-bold text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {filteredResourceSkillEvals.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 px-4 text-center text-xs text-slate-500">
                              ไม่พบผลการประเมินทักษะที่ตรงกับตัวกรองที่เลือก
                            </td>
                          </tr>
                        ) : (
                          filteredResourceSkillEvals.map((ev) => {
                            const score = evaluateResourceSkillRecord(ev);
                            const canDelete =
                              (isAdmin && ev.evaluatorRole === 'teacher') ||
                              (ev.evaluatorRole === 'student' && ev.ownerId === currentLearnerUid);
                            return (
                              <tr key={ev.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                                  {ev.studentName}{' '}
                                  <span className="font-normal text-slate-500">({ev.gradeRoom})</span>
                                </td>
                                <td className="py-2 px-3 text-center whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                      ev.evaluatorRole === 'system'
                                        ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                                        : ev.evaluatorRole === 'student'
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                    }`}
                                  >
                                    {ev.evaluatorRole === 'system'
                                      ? 'ระบบประเมินอัตโนมัติ'
                                      : ev.evaluatorRole === 'student'
                                      ? 'นักเรียนประเมินตนเอง'
                                      : 'ครูประเมิน'}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-center font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                  {score.total16}/16 ({score.percent}%)
                                </td>
                                <td className="py-2 px-3 text-center font-bold">{score.qualityLevel}</td>
                                <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                  {ev.notes || '—'}
                                </td>
                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    {isAdmin && (ev.evaluatorRole === 'system' || ev.evaluatorRole === 'teacher') && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handlePrefillTeacherResourceSkill({
                                            studentName: ev.studentName,
                                            gradeRoom: ev.gradeRoom,
                                            existingEval: ev.evaluatorRole === 'teacher' ? ev : null,
                                          })
                                        }
                                        className="px-2 py-1 rounded text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                                      >
                                        {ev.evaluatorRole === 'system' ? 'ปรับคะแนน (ครู)' : 'แก้ไข'}
                                      </button>
                                    )}
                                    {canDelete && !ev.id.startsWith('log_self_') ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteResourceSkillEval(ev)}
                                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                        title="ลบรายการนี้"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    ) : (
                                      !isAdmin && <span className="text-slate-400">—</span>
                                    )}
                                  </div>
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
            </div>
          )}

          {/* =================================================================
              TAB 3: TECHNOLOGY BEHAVIOR & CLASSROOM DISCUSSION EVALUATION
              (DUAL ROLE: STUDENT SELF-EVALUATION + TEACHER EVALUATION)
          ================================================================== */}
          {activeTab === 'behavior' && (
            <div className="space-y-6">
              {/* Summary Metrics (strictly synchronized with filteredBehaviorRecords) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isBehaviorFilterActive
                      ? 'รายการที่ตรงเงื่อนไข'
                      : isAdmin
                      ? 'รายการประเมินทั้งหมด (อัตโนมัติ + ครู + นักเรียน)'
                      : 'รายการประเมินของฉัน'}
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {filteredBehaviorSummary.count} รายการ
                    {isBehaviorFilterActive && (
                      <span className="text-xs font-medium text-slate-400 ml-1.5">
                        / {visibleBehaviorRecords.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    ครู {filteredBehaviorSummary.teacherCount} · อัตโนมัติ {filteredBehaviorSummary.systemCount} · ตนเอง {filteredBehaviorSummary.studentSelfCount}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    พฤติกรรมการใช้งานเทคโนโลยี (เต็ม 4.00)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {filteredBehaviorSummary.behaviorAvg4.toFixed(2)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    ทักษะและพฤติกรรมตามกิจกรรมที่ 1–4
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    การอภิปรายในชั้นเรียน (เต็ม 4.00)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-teal-700 dark:text-teal-300 tabular-nums">
                    {filteredBehaviorSummary.discussionAvg4.toFixed(2)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    การมีส่วนร่วมและการให้เหตุผลเชิงตรรกะ
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    ผ่านเกณฑ์ระดับดีขึ้นไป (&ge; 70%)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {filteredBehaviorSummary.uniqueStudentsPassedPercent}%
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    ผ่าน {filteredBehaviorSummary.uniqueStudentsPassedCount}/{filteredBehaviorSummary.uniqueStudentsCount} คน · ครู {filteredBehaviorSummary.teacherAvgPercent}% · อัตโนมัติ {filteredBehaviorSummary.systemAvgPercent}% · ตนเอง {filteredBehaviorSummary.studentSelfAvgPercent}%
                  </div>
                </div>
              </div>

              {/* Teacher Mode Control Banner: Auto-Evaluate Behavior & Discussion vs Manual */}
              {isAdmin && (
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    autoSyncBehavior
                      ? 'border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-[240px] flex-1">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          autoSyncBehavior
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {autoSyncBehavior
                            ? 'โหมดระบบประเมินพฤติกรรม ICT & อภิปรายอัตโนมัติจากข้อมูลจริง (เปิดอยู่)'
                            : 'โหมดครูสังเกตและประเมินพฤติกรรมด้วยตนเอง'}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {autoSyncBehavior
                            ? `ระบบวิเคราะห์ผลเบื้องต้นจากคะแนน ปพ.5 (4 ตัวชี้วัด ว 4.2), ทะเบียนแหล่งเรียนรู้, ชิ้นงาน และบันทึกสะท้อนคิด (${visibleBehaviorRoleCounts.system} รายการ) โดยผลครูประเมิน (${visibleBehaviorRoleCounts.teacher} รายการ) จะแทนที่ค่าอัตโนมัติทันทีโดยไม่นับซ้ำ`
                            : 'แสดงเฉพาะรายการที่ครูบันทึกและที่นักเรียนประเมินตนเอง (สามารถเลือกชื่อนักเรียนในแบบฟอร์มเพื่อดึงคะแนนแนะนำจากข้อมูลจริงมาช่วยประเมินได้)'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setShowBehaviorFormulaInfo((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>{showBehaviorFormulaInfo ? 'ซ่อนเกณฑ์อัตโนมัติ' : 'ดูเกณฑ์ประเมินอัตโนมัติ'}</span>
                      </button>

                      {autoSyncBehavior && visibleBehaviorRoleCounts.system > 0 && (
                        <button
                          type="button"
                          onClick={handleConfirmAllAutoBehaviorsToTeacher}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>ยืนยันเป็นผลครูประเมินทั้งหมด ({visibleBehaviorRoleCounts.system} รายการ)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleAutoSyncBehavior(!autoSyncBehavior)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold border cursor-pointer transition-colors ${
                          autoSyncBehavior
                            ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'border-sky-600 bg-sky-600 hover:bg-sky-700 text-white'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>
                          {autoSyncBehavior
                            ? 'สลับเป็นโหมดครูประเมินเอง'
                            : 'เปิดระบบประเมินอัตโนมัติจากข้อมูลจริง'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {showBehaviorFormulaInfo && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-sky-200/70 dark:border-sky-800/60 text-[11px] text-slate-700 dark:text-slate-300">
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                        <div className="font-bold text-slate-900 dark:text-white">
                          พฤติกรรม 4 ข้อ (เต็ม 16 คะแนน) — ประเมินตามบริบทกิจกรรม 1–4
                        </div>
                        <p className="mt-0.5 leading-relaxed">
                          • <strong>กิจกรรม 1:</strong> คะแนน PDPA / ว 4.2 ข้อ 4 และการใช้แหล่งเรียนรู้ปลอดภัย ·{' '}
                          <strong>กิจกรรม 2:</strong> คะแนนตรรกะ CT / ว 4.2 ข้อ 1 และผลทำข้อสอบ ·{' '}
                          <strong>กิจกรรม 3:</strong> คะแนนโค้ดดิ้ง / ว 4.2 ข้อ 2 และชิ้นงานข้อ 10 ·{' '}
                          <strong>กิจกรรม 4:</strong> คะแนนโครงงาน / ว 4.2 ข้อ 3 และผลงาน Showcase
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                        <div className="font-bold text-slate-900 dark:text-white">
                          การอภิปราย 2 ข้อ (เต็ม 8 คะแนน) — คะแนนแนะนำเบื้องต้นให้ครูตรวจสอบ
                        </div>
                        <p className="mt-0.5 leading-relaxed">
                          ประเมินจากบันทึกสะท้อนคิด (Reflection Note), การส่งประเมินตนเอง/แบบสอบถาม, ความสม่ำเสมอการเข้าเรียน และความลึกของการอธิบายเหตุผล (ข้อการให้เหตุผลจำกัดเพดานเบื้องต้นที่ 3/4 หากยังไม่มีบันทึกสะท้อนคิดเชิงลึก — ครูสามารถกดปุ่ม <strong>“ปรับคะแนน (ครู)”</strong> หลังสังเกตหน้าชั้นเรียนได้ทันที)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Dual-Role Recording Form */}
              <form
                ref={behaviorFormRef}
                onSubmit={handleAddBehaviorRecord}
                className={`p-5 rounded-xl border space-y-4 ${
                  isAdmin
                    ? 'border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold mb-1">
                      {isAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200">
                          <GraduationCap className="w-3.5 h-3.5" />
                          แบบประเมินโดยคุณครู (ประเมินนักเรียน / ปรับคะแนนจากระบบอัตโนมัติ)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                          <UserCheck className="w-3.5 h-3.5" />
                          แบบประเมินตนเอง (สำหรับนักเรียน)
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {isAdmin
                        ? 'บันทึกผลการสังเกตพฤติกรรม ICT และการอภิปรายของนักเรียน'
                        : 'ประเมินตนเองด้านพฤติกรรมการใช้เทคโนโลยีและการอภิปรายในชั้นเรียน'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      เกณฑ์คะแนน 4 ระดับ: 4 = ดีเยี่ยม · 3 = ดี · 2 = พอใช้ · 1 = ควรปรับปรุง
                      {!isAdmin && ' · ส่งประเมินตนเองรับ +15 แต้ม/กิจกรรม และครูจะเห็นผลการประเมินเพื่อเทียบเคียง'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isAdmin ? 'ชื่อ-สกุลนักเรียนที่ประเมิน' : 'ชื่อ-สกุลนักเรียน (ผู้ประเมินตนเอง)'}
                    </label>
                    <StudentRosterCombobox
                      required
                      readOnly={!isAdmin && Boolean(currentProfile.name)}
                      value={
                        !isAdmin && currentProfile.name
                          ? currentProfile.name
                          : newBehavior.studentName
                      }
                      roster={isAdmin ? roster : []}
                      ariaLabel="ชื่อ-สกุลนักเรียนที่ประเมินพฤติกรรม"
                      placeholder={
                        isAdmin
                          ? 'พิมพ์ค้นหาชื่อ, ชื่อเล่น หรือห้องจาก ปพ.5...'
                          : 'ชื่อ-สกุลของนักเรียน...'
                      }
                      inputClassName="py-2.5"
                      onChange={(val) => {
                        if (!isAdmin && currentProfile.name) return;
                        setNewBehavior((p) => ({ ...p, studentName: val }));
                      }}
                      onSelectStudent={(stu) => {
                        if (!isAdmin) return;
                        const existingTeacher = state.behaviorRecords.find(
                          (b) =>
                            b.evaluatorRole !== 'student' &&
                            b.evaluatorRole !== 'system' &&
                            b.activityNo === newBehavior.activityNo &&
                            matchesStudentIdentity(b, { uid: stu.id, name: stu.name })
                        );
                        const identity = { uid: stu.id, name: stu.name };
                        const autoRec = autoComputeBehaviorRecordForStudent({
                          student: stu,
                          activityNo: newBehavior.activityNo,
                          resourceLog: effectiveResourceLogs.find((l) =>
                            matchesStudentIdentity({ ownerId: l.ownerId, studentName: l.studentName }, identity)
                          ),
                          studentProjects: projects.filter((p) =>
                            matchesStudentIdentity({ studentName: p.studentName }, identity)
                          ),
                          studentCodingArtifacts: state.codingArtifactEvals.filter((a) =>
                            matchesStudentIdentity({ studentName: a.studentName }, identity)
                          ),
                          studentSelfEval: state.behaviorRecords.find(
                            (b) =>
                              b.evaluatorRole === 'student' &&
                              b.activityNo === newBehavior.activityNo &&
                              matchesStudentIdentity(b, identity)
                          ),
                          studentSurveys: state.surveys.filter((s) =>
                            matchesStudentIdentity({ ownerId: s.ownerId, respondentName: s.respondentName }, identity)
                          ),
                        });
                        const prefill = existingTeacher || autoRec;
                        setNewBehavior((p) => ({
                          ...p,
                          studentName: stu.name,
                          gradeRoom: stu.fullGradeText || p.gradeRoom || 'ป.4/1',
                          safeUsage: prefill?.safeUsage ?? p.safeUsage,
                          ethicsCopyright: prefill?.ethicsCopyright ?? p.ethicsCopyright,
                          mediaLiteracy: prefill?.mediaLiteracy ?? p.mediaLiteracy,
                          digitalEmpathy: prefill?.digitalEmpathy ?? p.digitalEmpathy,
                          discussionParticipation:
                            prefill?.discussionParticipation ?? p.discussionParticipation,
                          discussionReasoning: prefill?.discussionReasoning ?? p.discussionReasoning,
                          notes: existingTeacher?.notes || autoRec?.notes || p.notes,
                        }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ระดับชั้น / ห้อง
                    </label>
                    <input
                      type="text"
                      value={newBehavior.gradeRoom}
                      onChange={(e) => setNewBehavior((p) => ({ ...p, gradeRoom: e.target.value }))}
                      placeholder={
                        isAdmin ? 'เช่น ป.4/1 (เติมอัตโนมัติเมื่อเลือกนักเรียน)' : 'ป.4/1'
                      }
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      กิจกรรมที่ประเมิน
                    </label>
                    <select
                      value={newBehavior.activityNo}
                      onChange={(e) =>
                        setNewBehavior((p) => ({
                          ...p,
                          activityNo: Number(e.target.value) as ProjectActivityNo,
                        }))
                      }
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {CODER_KIDS_PROJECT_2570_META.activities.map((a) => (
                        <option key={a.activityNo} value={a.activityNo}>
                          กิจกรรมที่ {a.activityNo}: {a.shortTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Learning Evidence & Suggested Auto Score Box (Teacher Mode) */}
                {isAdmin && selectedBehaviorAutoPreview && (
                  <div className="p-3 rounded-lg bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="min-w-[220px] flex-1">
                      <div className="font-bold text-sky-900 dark:text-sky-200">
                        หลักฐานการเรียนรู้จริงในกิจกรรมที่ {newBehavior.activityNo} — คะแนนแนะนำอัตโนมัติ{' '}
                        {evaluateBehaviorRecord(selectedBehaviorAutoPreview).totalScore24}/24 (
                        {evaluateBehaviorRecord(selectedBehaviorAutoPreview).qualityLevel})
                      </div>
                      <div className="text-[11px] text-sky-800/90 dark:text-sky-300/90 mt-0.5 leading-relaxed">
                        {selectedBehaviorAutoPreview.notes}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewBehavior((p) => ({
                          ...p,
                          safeUsage: selectedBehaviorAutoPreview.safeUsage,
                          ethicsCopyright: selectedBehaviorAutoPreview.ethicsCopyright,
                          mediaLiteracy: selectedBehaviorAutoPreview.mediaLiteracy,
                          digitalEmpathy: selectedBehaviorAutoPreview.digitalEmpathy,
                          discussionParticipation: selectedBehaviorAutoPreview.discussionParticipation,
                          discussionReasoning: selectedBehaviorAutoPreview.discussionReasoning,
                          notes: selectedBehaviorAutoPreview.notes,
                        }));
                        soundEffects.play('click');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ดึงคะแนนแนะนำจากข้อมูลจริง</span>
                    </button>
                  </div>
                )}

                {/* Activity-Aligned Criteria Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    รายการประเมินสำหรับกิจกรรมที่ {newBehavior.activityNo}: “{selectedBehaviorActMeta?.shortTitle}”
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    ปรับรายการอัตโนมัติตามกิจกรรมที่เลือก (พฤติกรรม 4 ข้อ · อภิปราย 2 ข้อ)
                  </div>
                </div>

                {/* 6 Activity-Aligned Criteria Selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {activeBehaviorCriteria.map((item) => (
                    <div
                      key={item.key}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col justify-between"
                    >
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-2 leading-snug">
                        {isAdmin ? item.teacherLabel : item.studentLabel}
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((score) => (
                          <button
                            key={score}
                            type="button"
                            onClick={() =>
                              setNewBehavior((prev) => ({ ...prev, [item.key]: score }))
                            }
                            className={`py-1.5 rounded-md font-bold tabular-nums border cursor-pointer transition-colors ${
                              newBehavior[item.key] === score
                                ? isAdmin
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    maxLength={400}
                    value={newBehavior.notes}
                    onChange={(e) => setNewBehavior((p) => ({ ...p, notes: e.target.value }))}
                    placeholder={
                      isAdmin
                        ? 'บันทึกพฤติกรรมเด่นหรือข้อสังเกตของครูระหว่างการอภิปรายในชั้นเรียน...'
                        : `สะท้อนคิดกิจกรรมที่ ${newBehavior.activityNo}: สิ่งที่ฉันทำได้ดีและสิ่งที่อยากพัฒนาเพิ่มเติม...`
                    }
                    className="flex-1 p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors ${
                      isAdmin
                        ? 'bg-indigo-600 hover:bg-indigo-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAdmin ? 'บันทึกผลประเมิน (ครู)' : 'ส่งแบบประเมินตนเอง (+15 แต้ม)'}</span>
                  </button>
                </div>
              </form>

              {/* Behavior Search, Role Filter & Activity Filter Bar */}
              <div className="space-y-2.5">
                {!isAdmin && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      ผลการประเมินของฉัน ({currentProfile.name || 'นักเรียน'})
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      แสดงเฉพาะรายการที่ฉันประเมินตนเอง ผลระบบประเมินอัตโนมัติ และรายการที่ครูประเมินให้ฉันเท่านั้น
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {(
                      [
                        { id: 'all', label: `ทั้งหมด (${visibleBehaviorRoleCounts.total})` },
                        ...(visibleBehaviorRoleCounts.system > 0 || autoSyncBehavior
                          ? [
                              {
                                id: 'system' as const,
                                label: `ระบบอัตโนมัติ (${visibleBehaviorRoleCounts.system})`,
                              },
                            ]
                          : []),
                        {
                          id: 'teacher',
                          label: isAdmin
                            ? `ครูประเมิน (${visibleBehaviorRoleCounts.teacher})`
                            : `ครูประเมินให้ฉัน (${visibleBehaviorRoleCounts.teacher})`,
                        },
                        {
                          id: 'student',
                          label: isAdmin
                            ? `นักเรียนประเมินตนเอง (${visibleBehaviorRoleCounts.student})`
                            : `ฉันประเมินตนเอง (${visibleBehaviorRoleCounts.student})`,
                        },
                      ] as Array<{ id: 'all' | BehaviorEvaluatorRole; label: string }>
                    ).map((roleTab) => (
                      <button
                        key={roleTab.id}
                        type="button"
                        onClick={() => setBehaviorRoleFilter(roleTab.id)}
                        className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                          behaviorRoleFilter === roleTab.id
                            ? roleTab.id === 'student'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : roleTab.id === 'system'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {roleTab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {(['all', 1, 2, 3, 4] as const).map((actNo) => (
                      <button
                        key={String(actNo)}
                        type="button"
                        onClick={() => setBehaviorActivityFilter(actNo)}
                        className={`px-2.5 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                          behaviorActivityFilter === actNo
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {actNo === 'all' ? 'ทุกกิจกรรม' : `กิจกรรม ${actNo}`}
                      </button>
                    ))}
                    {isBehaviorFilterActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setBehaviorSearchQuery('');
                          setBehaviorActivityFilter('all');
                          setBehaviorRoleFilter('all');
                        }}
                        className="px-2.5 py-1.5 rounded-lg font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                      >
                        ล้างตัวกรอง
                      </button>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[240px] max-w-sm">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={behaviorSearchQuery}
                        onChange={(e) => setBehaviorSearchQuery(e.target.value)}
                        placeholder="ค้นหาในรายการประเมิน (ชื่อนักเรียน, ห้อง 4/2, กิจกรรม, หมายเหตุ)..."
                        className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      />
                      {behaviorSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setBehaviorSearchQuery('')}
                          aria-label="ล้างคำค้นหาพฤติกรรม"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {isBehaviorFilterActive && (
                      <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        พบ {filteredBehaviorRecords.length} / {visibleBehaviorRecords.length} รายการ
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Records Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3 font-bold">นักเรียน / ห้อง</th>
                      <th className="py-3 px-3 font-bold text-center">ผู้ประเมิน</th>
                      <th className="py-3 px-3 font-bold text-center">พฤติกรรม ICT (16)</th>
                      <th className="py-3 px-3 font-bold text-center">การอภิปราย (8)</th>
                      <th className="py-3 px-3 font-bold text-center">รวม (24)</th>
                      <th className="py-3 px-3 font-bold text-center">ระดับคุณภาพ</th>
                      <th className="py-3 px-3 font-bold">บันทึกสังเกต / สะท้อนคิด</th>
                      <th className="py-3 px-3 font-bold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredBehaviorRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 px-4 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 space-y-2"
                        >
                          {behaviorSearchQuery.trim() ? (
                            <>
                              <div>
                                ไม่พบรายการประเมินพฤติกรรมที่ตรงกับคำค้นหา “{behaviorSearchQuery}”
                                {visibleBehaviorRecords.length === 0 && isAdmin
                                  ? ' (ยังไม่มีบันทึกการประเมินในระบบ — ค้นหาชื่อนักเรียนในแบบฟอร์มด้านบนเพื่อเริ่มบันทึกได้ทันที)'
                                  : ''}
                              </div>
                              <button
                                type="button"
                                onClick={() => setBehaviorSearchQuery('')}
                                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                              >
                                ล้างคำค้นหา
                              </button>
                            </>
                          ) : visibleBehaviorRecords.length === 0 ? (
                            isAdmin ? (
                              'ยังไม่มีบันทึกการประเมินพฤติกรรม ICT ในระบบ (เปิดโหมดประเมินอัตโนมัติ หรือค้นหาชื่อนักเรียนจากฟอร์มด้านบนเพื่อเริ่มบันทึกได้ทันที)'
                            ) : (
                              'ยังไม่มีประวัติการประเมินของคุณ — ลองส่งแบบประเมินตนเองด้านบนเพื่อรับ +15 แต้ม'
                            )
                          ) : (
                            'ไม่พบบันทึกพฤติกรรมที่ตรงกับเงื่อนไขที่เลือก'
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredBehaviorRecords.map((rec) => {
                        const ev = evaluateBehaviorRecord(rec);
                        const isSystemAuto = rec.evaluatorRole === 'system';
                        const isStudentSelf = rec.evaluatorRole === 'student';
                        const canDelete =
                          !isSystemAuto &&
                          (isAdmin || (isStudentSelf && rec.ownerId === currentLearnerUid));
                        return (
                          <tr
                            key={rec.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {rec.studentName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {rec.gradeRoom} · กิจกรรมที่ {rec.activityNo} · {rec.dateText}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  isSystemAuto
                                    ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                                    : isStudentSelf
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800'
                                }`}
                              >
                                {isSystemAuto
                                  ? 'ระบบประเมินอัตโนมัติ'
                                  : isStudentSelf
                                  ? 'นักเรียนประเมินตนเอง'
                                  : 'ครูประเมิน'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                              {ev.behaviorSum16}/16
                            </td>
                            <td className="py-3 px-3 text-center font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                              {ev.discussionSum8}/8
                            </td>
                            <td className="py-3 px-3 text-center font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                              {ev.totalScore24}/24 ({ev.percent}%)
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`text-xs font-bold ${
                                  ev.qualityLevel === 'ดีเยี่ยม'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : ev.qualityLevel === 'ดี'
                                    ? 'text-indigo-700 dark:text-indigo-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {ev.qualityLevel}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">
                              {rec.notes || '—'}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                {isAdmin && !isStudentSelf && (
                                  <button
                                    type="button"
                                    onClick={() => handlePrefillTeacherBehavior(rec)}
                                    className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                                      isSystemAuto
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    {isSystemAuto ? 'ปรับคะแนน (ครู)' : 'แก้ไข'}
                                  </button>
                                )}
                                {canDelete ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteBehaviorRecord(rec)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                                    title="ลบรายการ"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ) : !isAdmin ? (
                                  <span className="text-[11px] text-slate-400">—</span>
                                ) : null}
                              </div>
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

          {/* =================================================================
              TAB 3: STUDENT SATISFACTION SURVEY (STUDENT EVALUATOR ONLY — KPI #4)
          ================================================================== */}
          {activeTab === 'satisfaction' && (
            <div className="space-y-5">
              {isAdmin ? (
                /* ---------------- TEACHER VIEW: ANALYTICS & STUDENT RESPONSES ONLY ---------------- */
                <div className="space-y-5">
                  <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/25 flex flex-wrap items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-[240px]">
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                        แบบประเมินความพึงพอใจสำหรับ “นักเรียนเป็นผู้ประเมินเท่านั้น”
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        ในโหมดคุณครู ระบบจะแสดงสรุปผลสถิติความพึงพอใจ ค่าเฉลี่ยรายข้อ กิจกรรมที่นักเรียนชื่นชอบ และข้อเสนอแนะทั้งหมดจากนักเรียนเพื่อนำเข้าสู่รายงานผล A4 (หากคุณครูต้องการทดลองทำแบบประเมิน สามารถสลับเป็น <strong>“มุมมองนักเรียน”</strong> ที่แถบด้านบนได้)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left: Aggregated Satisfaction Analytics */}
                    <div className="lg:col-span-5 space-y-4">
                      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {isSurveyFilterActive
                              ? 'ผลแบบสอบถาม (ตามคำค้นหา)'
                              : 'สรุปผลแบบสอบถาม 8 ข้อ (ตัวชี้วัดที่ 2 & ตัวชี้วัดที่ 4)'}
                          </div>
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                            นักเรียนตอบ {filteredSatisfactionSummary.count}
                            {isSurveyFilterActive ? ` / ${state.surveys.length}` : ''} คน
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            <div className="text-xs text-slate-500 dark:text-slate-400">ค่าเฉลี่ยรวม (8 ข้อ)</div>
                            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                              {filteredSatisfactionSummary.overallAvg5.toFixed(2)} / 5.00
                            </div>
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                              ระดับ: {filteredSatisfactionSummary.qualityLabel}
                            </div>
                          </div>
                          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              พึงพอใจระดับดีขึ้นไป
                            </div>
                            <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                              {filteredSatisfactionSummary.goodOrHigherPercent}%
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                              {filteredSatisfactionSummary.goodOrHigherCount}/{filteredSatisfactionSummary.count} คน (เป้า &ge; 85%)
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                              ตัวชี้วัดที่ 2: สืบค้น &amp; นำเสนอข้อมูล
                            </div>
                            <div className="text-lg font-extrabold text-indigo-800 dark:text-indigo-200 tabular-nums mt-0.5">
                              {filteredSatisfactionSummary.searchPresentAvg5.toFixed(2)}/5 ({filteredSatisfactionSummary.searchPresentGoodPercent}%)
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              ตัวชี้วัดที่ 4: แหล่งเรียนรู้ &amp; เรียนรู้ตนเอง
                            </div>
                            <div className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums mt-0.5">
                              {filteredSatisfactionSummary.digitalResourceAvg5.toFixed(2)}/5 ({filteredSatisfactionSummary.digitalResourceGoodPercent}%)
                            </div>
                          </div>
                        </div>

                        {/* Per-item averages */}
                        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                          {SATISFACTION_ITEMS.map((item) => {
                            const avg = filteredSatisfactionSummary.itemAverages[item.key];
                            const pct = Math.min(100, Math.round((avg / 5) * 100));
                            return (
                              <div key={item.key} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                                    {item.label}
                                  </span>
                                  <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                                    {avg.toFixed(2)}
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-amber-500"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Favorite Activity Breakdown */}
                        <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            กิจกรรมที่นักเรียนชื่นชอบมากที่สุด
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            {CODER_KIDS_PROJECT_2570_META.activities.map((a) => {
                              const votes = favoriteActivityBreakdown[a.activityNo];
                              const pct =
                                filteredSurveys.length > 0
                                  ? Math.round((votes / filteredSurveys.length) * 100)
                                  : 0;
                              return (
                                <div
                                  key={a.activityNo}
                                  className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                                >
                                  <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                    กิจกรรมที่ {a.activityNo}: {a.shortTitle}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                    {votes} คน ({pct}%)
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Searchable Student Responses List */}
                    <div className="lg:col-span-7 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          รายการคำตอบและข้อเสนอแนะจากนักเรียน ({filteredSurveys.length} คน)
                        </h4>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={surveySearchQuery}
                          onChange={(e) => setSurveySearchQuery(e.target.value)}
                          placeholder="ค้นหาชื่อนักเรียน, ห้อง (เช่น 4/2, ป.5/5) หรือข้อเสนอแนะ..."
                          className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                        {surveySearchQuery && (
                          <button
                            type="button"
                            onClick={() => setSurveySearchQuery('')}
                            aria-label="ล้างคำค้นหาแบบประเมิน"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                        {filteredSurveys.length === 0 ? (
                          <div className="py-12 text-center text-xs sm:text-sm text-slate-400 space-y-2">
                            {surveySearchQuery.trim() ? (
                              <>
                                <div>
                                  ไม่พบคำตอบแบบสอบถามที่ตรงกับคำค้นหา “{surveySearchQuery}”
                                  {state.surveys.length === 0 ? ' (ยังไม่มีนักเรียนส่งแบบประเมิน)' : ''}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSurveySearchQuery('')}
                                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  ล้างคำค้นหา
                                </button>
                              </>
                            ) : state.surveys.length === 0 ? (
                              'ยังไม่มีนักเรียนส่งแบบประเมินความพึงพอใจ — ให้นักเรียนเข้าสู่ระบบแล้วประเมินในแท็บนี้หรือแท็บ "กิจกรรมโครงการ & ประเมินผล" บนหน้าหลัก'
                            ) : (
                              'ไม่พบข้อมูลแบบประเมินที่ตรงกับคำค้นหา'
                            )}
                          </div>
                        ) : (
                          filteredSurveys.map((s) => {
                            const q6 = s.q6SearchPresent ?? s.q4ToolsMedia;
                            const q7 = s.q7DigitalResources ?? s.q4ToolsMedia;
                            const q8 = s.q8SelfLearning ?? s.q5Overall;
                            const avgRow =
                              (s.q1Content +
                                s.q2CodingFun +
                                s.q3SafetyAware +
                                s.q4ToolsMedia +
                                s.q5Overall +
                                q6 +
                                q7 +
                                q8) /
                              8;
                            const favMeta = CODER_KIDS_PROJECT_2570_META.activities.find(
                              (a) => a.activityNo === s.favoriteActivity
                            );
                            return (
                              <div
                                key={s.id}
                                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-xs space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                      {s.respondentName}
                                    </span>{' '}
                                    <span className="text-slate-500 dark:text-slate-400">
                                      ({s.gradeRoom})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                                      {avgRow.toFixed(1)} / 5.0
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSurvey(s.id)}
                                      className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                      title="ลบรายการแบบประเมินนี้"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold">
                                  กิจกรรมที่ชอบมากที่สุด: กิจกรรมที่ {s.favoriteActivity}{' '}
                                  {favMeta ? `“${favMeta.shortTitle}”` : ''}
                                </div>
                                {s.suggestion && (
                                  <p className="text-slate-700 dark:text-slate-300">
                                    “{s.suggestion}”
                                  </p>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ---------------- STUDENT VIEW: INTERACTIVE SATISFACTION SURVEY FORM ---------------- */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Interactive Student Survey Form */}
                  <form
                    onSubmit={handleSubmitSurvey}
                    className="lg:col-span-7 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
                  >
                    <div>
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 text-xs font-bold mb-1.5">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>สำหรับนักเรียนประเมินความพึงพอใจ</span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        แบบสอบถามการใช้เทคโนโลยีสืบค้น นำเสนอ แหล่งเรียนรู้ดิจิทัล และความพึงพอใจ (8 ข้อ)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        ระดับ 5 = มากที่สุด · 4 = มาก · 3 = ปานกลาง · 2 = น้อย · 1 = ควรปรับปรุง · ส่งแบบสอบถามรับ +20 แต้ม
                      </p>
                    </div>

                    {(surveySubmittedBanner || myOwnSurvey) && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {surveySubmittedBanner
                            ? 'ขอบคุณที่ร่วมประเมินความพึงพอใจ! ข้อมูลถูกส่งให้คุณครูและนำเข้าสู่สถิติรายงานผลโครงการเรียบร้อยแล้ว'
                            : 'คุณเคยส่งแบบประเมินความพึงพอใจไว้แล้ว — สามารถปรับคะแนนหรือข้อเสนอแนะแล้วกดบันทึกอัปเดตได้'}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          ชื่อผู้ประเมิน (นักเรียน)
                        </label>
                        <input
                          type="text"
                          required
                          value={surveyForm.respondentName}
                          onChange={(e) =>
                            setSurveyForm((p) => ({ ...p, respondentName: e.target.value }))
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          ระดับชั้น / ห้อง
                        </label>
                        <input
                          type="text"
                          required
                          value={surveyForm.gradeRoom}
                          onChange={(e) =>
                            setSurveyForm((p) => ({ ...p, gradeRoom: e.target.value }))
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      {SATISFACTION_ITEMS.map((item) => (
                        <div
                          key={item.key}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                        >
                          <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 mb-2">
                            {item.label}
                          </div>
                          <div className="grid grid-cols-5 gap-1.5">
                            {[1, 2, 3, 4, 5].map((score) => {
                              const selected = surveyForm[item.key] === score;
                              return (
                                <button
                                  key={score}
                                  type="button"
                                  onClick={() =>
                                    setSurveyForm((prev) => ({ ...prev, [item.key]: score }))
                                  }
                                  className={`py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1 tabular-nums ${
                                    selected
                                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-300'
                                  }`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${selected ? 'fill-current' : ''}`}
                                  />
                                  <span>{score}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs">
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        กิจกรรมที่ชื่นชอบมากที่สุดในโครงการ
                      </label>
                      <select
                        value={surveyForm.favoriteActivity}
                        onChange={(e) =>
                          setSurveyForm((p) => ({
                            ...p,
                            favoriteActivity: Number(e.target.value) as ProjectActivityNo,
                          }))
                        }
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        {CODER_KIDS_PROJECT_2570_META.activities.map((a) => (
                          <option key={a.activityNo} value={a.activityNo}>
                            กิจกรรมที่ {a.activityNo}: {a.shortTitle}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-xs">
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        สิ่งที่ประทับใจหรือข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={400}
                        value={surveyForm.suggestion}
                        onChange={(e) =>
                          setSurveyForm((p) => ({ ...p, suggestion: e.target.value }))
                        }
                        placeholder="เช่น อยากให้เพิ่มโจทย์สร้างเกม Scratch และบอร์ด Micro:bit มากขึ้น..."
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
                    >
                      {myOwnSurvey
                        ? 'อัปเดตแบบประเมินความพึงพอใจของฉัน'
                        : 'ส่งแบบประเมินความพึงพอใจ (+20 แต้ม)'}
                    </button>
                  </form>

                  {/* Right: Student's Own Submission Summary */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        สถานะการประเมินความพึงพอใจของฉัน
                      </div>

                      {myOwnSurvey ? (
                        <div className="space-y-3">
                          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 space-y-1">
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              คะแนนเฉลี่ยความพึงพอใจที่คุณให้
                            </div>
                            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                              {(
                                (myOwnSurvey.q1Content +
                                  myOwnSurvey.q2CodingFun +
                                  myOwnSurvey.q3SafetyAware +
                                  myOwnSurvey.q4ToolsMedia +
                                  myOwnSurvey.q5Overall +
                                  (myOwnSurvey.q6SearchPresent ?? myOwnSurvey.q4ToolsMedia) +
                                  (myOwnSurvey.q7DigitalResources ?? myOwnSurvey.q4ToolsMedia) +
                                  (myOwnSurvey.q8SelfLearning ?? myOwnSurvey.q5Overall)) /
                                8
                              ).toFixed(2)}{' '}
                              / 5.00
                            </div>
                            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              ส่งเรียบร้อยแล้ว · {myOwnSurvey.respondentName} ({myOwnSurvey.gradeRoom})
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
                            {SATISFACTION_ITEMS.map((item) => {
                              const val =
                                myOwnSurvey[item.key] ??
                                (item.key === 'q8SelfLearning'
                                  ? myOwnSurvey.q5Overall
                                  : myOwnSurvey.q4ToolsMedia);
                              return (
                                <div key={item.key} className="flex items-center justify-between gap-2">
                                  <span className="text-slate-600 dark:text-slate-300 truncate">
                                    {item.label}
                                  </span>
                                  <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                                    {val} / 5
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {myOwnSurvey.suggestion && (
                            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                              <div className="font-bold text-slate-700 dark:text-slate-200 mb-0.5">
                                ข้อเสนอแนะของคุณ:
                              </div>
                              “{myOwnSurvey.suggestion}”
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
                          <HeartHandshake className="w-8 h-8 text-indigo-500 mx-auto" />
                          <div className="text-sm font-bold text-slate-800 dark:text-white">
                            ยังไม่ได้ส่งแบบประเมินความพึงพอใจ
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            กรอกคะแนนแบบสอบถาม 8 ข้อทางด้านซ้ายและเลือกกิจกรรมที่ชอบที่สุด เพื่อช่วยคุณครูพัฒนาโครงการ Coder Kids ให้ดียิ่งขึ้น
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 5: DIGITAL CREATOR CONTEST ("สุดยอดนักสร้างสรรค์ดิจิทัล")
          ================================================================== */}
          {activeTab === 'contest' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                    กิจกรรมที่ 4 · เดือนสิงหาคม 2570 · ผลผลิตข้อ 12–13
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    เวทีประกวดโครงงาน “สุดยอดนักสร้างสรรค์ดิจิทัล” ป.4 – ป.6
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    เกณฑ์ตัดสินรวม 100 คะแนน: คะแนน Rubric คณะกรรมการ 70% (4 ด้าน × 4 คะแนน) + คะแนนโหวต Popular Vote 30%
                  </p>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums text-right">
                  {contestSearchQuery.trim() ? (
                    <>
                      แสดง <strong>{filteredContestRankings.length}</strong> จาก{' '}
                      <strong>{contestRankings.length}</strong> ผลงาน
                    </>
                  ) : (
                    <>
                      โครงงานเข้าประกวด <strong>{contestRankings.length}</strong> ผลงาน
                    </>
                  )}
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    ประเมิน Rubric แล้ว{' '}
                    <strong>{contestRankings.filter((c) => c.isJudged).length}</strong>/{contestRankings.length} ผลงาน
                  </div>
                </div>
              </div>

              {contestRankings.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={contestSearchQuery}
                      onChange={(e) => setContestSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อโครงงาน, ชื่อนักเรียน, เครื่องมือ, ห้อง (เช่น 4/2, ป.5/5)..."
                      className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    {contestSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setContestSearchQuery('')}
                        aria-label="ล้างคำค้นหาโครงงานประกวด"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {contestSearchQuery.trim() && (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-200 tabular-nums">
                      <span>
                        พบ <strong>{filteredContestRankings.length}</strong> / {contestRankings.length} ผลงาน สำหรับ “{contestSearchQuery.trim()}”
                      </span>
                      <button
                        type="button"
                        onClick={() => setContestSearchQuery('')}
                        className="font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                      >
                        ล้าง
                      </button>
                    </div>
                  )}
                </div>
              )}

              {contestRankings.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500">
                  ยังไม่มีโครงงานในแกลเลอรี Showcase — ให้นักเรียนส่งผลงานในโมดูล 4 เพื่อเข้าร่วมประกวดอัตโนมัติ
                </div>
              ) : filteredContestRankings.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 space-y-2">
                  <div>ไม่พบโครงงานที่ตรงกับคำค้นหา “{contestSearchQuery}”</div>
                  <button
                    type="button"
                    onClick={() => setContestSearchQuery('')}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    ล้างคำค้นหา
                  </button>
                </div>
              ) : (
                <div ref={contestListRef} className="space-y-3 scroll-mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      แสดงลำดับที่{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {contestStartIdx + 1}–{Math.min(contestStartIdx + paginatedContestRankings.length, filteredContestRankings.length)}
                      </strong>{' '}
                      จากทั้งหมด{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {filteredContestRankings.length}
                      </strong>{' '}
                      โครงงาน (หน้าละ {CONTEST_PAGE_SIZE} โครงงาน)
                    </span>
                    {contestTotalPages > 1 && (
                      <span>
                        หน้า <strong className="text-slate-800 dark:text-slate-200">{safeContestPage}</strong> / {contestTotalPages}
                      </span>
                    )}
                  </div>
                  {paginatedContestRankings.map((entry) => {
                    const isVoted = state.votedProjectIds.includes(entry.project.id);
                    const isEditing = editingRubricProjectId === entry.project.id && rubricDraft;
                    return (
                      <div
                        key={entry.project.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5">
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-base tabular-nums shrink-0 ${
                                entry.rank === 1
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                  : entry.rank === 2
                                  ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                                  : entry.rank === 3
                                  ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              #{entry.rank}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-amber-700 dark:text-amber-400">
                                  {entry.awardTier}
                                </span>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {entry.project.studentName} ({entry.project.grade})
                                </span>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {entry.project.tool}
                                </span>
                              </div>
                              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                                {entry.project.title}
                              </h4>
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                {entry.project.description}
                              </p>
                              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                Rubric กรรมการ: <strong>{entry.rubricTotal16}/16</strong> ({entry.rubricWeighted70}/70)
                                {!entry.isJudged && (
                                  <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                                    (ค่าเริ่มต้น · รอกรรมการประเมิน)
                                  </span>
                                )}{' '}
                                · โหวต Popular: <strong>{entry.popularVotes}</strong> ({entry.popularWeighted30}/30)
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                            <div className="text-right">
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                คะแนนรวมสุทธิ
                              </div>
                              <div className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                {entry.finalScore100.toFixed(1)}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                onClick={() => handleTogglePopularVote(entry.project.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                  isVoted
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-400'
                                }`}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                                <span className="tabular-nums">
                                  {isVoted ? 'โหวตแล้ว' : 'โหวต'} ({entry.popularVotes})
                                </span>
                              </button>

                              <button
                                onClick={() =>
                                  isEditing
                                    ? (setEditingRubricProjectId(null), setRubricDraft(null))
                                    : handleOpenRubricEditor(entry)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>ให้คะแนน Rubric</span>
                              </button>

                              {onIssueContestCertificate && (
                                <button
                                  onClick={() =>
                                    onIssueContestCertificate({
                                      studentName: entry.project.studentName,
                                      projectTitle: entry.project.title,
                                      awardTitle: entry.awardTier,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm cursor-pointer"
                                >
                                  <Award className="w-3.5 h-3.5" />
                                  <span>ออกเกียรติบัตร</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Inline Rubric Judge Editor */}
                        {isEditing && rubricDraft && (
                          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 rounded-xl text-xs">
                            <div className="font-bold text-slate-900 dark:text-white">
                              ประเมินผลงานตามเกณฑ์ Rubric คณะกรรมการ (1–4 คะแนนต่อด้าน)
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              {(
                                [
                                  { key: 'computationalThinking', label: '1. การคิดเชิงคำนวณและตรรกะ' },
                                  { key: 'codingQuality', label: '2. ความถูกต้องของโค้ด/ชิ้นงาน' },
                                  { key: 'creativityImpact', label: '3. ความคิดสร้างสรรค์และประโยชน์' },
                                  { key: 'presentationEthics', label: '4. การนำเสนอและจริยธรรม ICT' },
                                ] as const
                              ).map((c) => (
                                <div key={c.key} className="space-y-1.5">
                                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                                    {c.label}
                                  </div>
                                  <div className="grid grid-cols-4 gap-1">
                                    {[1, 2, 3, 4].map((v) => (
                                      <button
                                        key={v}
                                        type="button"
                                        onClick={() =>
                                          setRubricDraft((prev) =>
                                            prev ? { ...prev, [c.key]: v } : prev
                                          )
                                        }
                                        className={`py-1.5 rounded-md font-bold tabular-nums border cursor-pointer ${
                                          rubricDraft[c.key] === v
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                        }`}
                                      >
                                        {v}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={rubricDraft.judgeName}
                                onChange={(e) =>
                                  setRubricDraft((prev) =>
                                    prev ? { ...prev, judgeName: e.target.value } : prev
                                  )
                                }
                                placeholder="ชื่อกรรมการผู้ประเมิน"
                                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                              />
                              <input
                                type="text"
                                value={rubricDraft.judgeComment}
                                onChange={(e) =>
                                  setRubricDraft((prev) =>
                                    prev ? { ...prev, judgeComment: e.target.value } : prev
                                  )
                                }
                                placeholder="ข้อเสนอแนะจากคณะกรรมการ..."
                                className="sm:col-span-2 p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRubricProjectId(null);
                                  setRubricDraft(null);
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveContestRubric}
                                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                              >
                                บันทึกคะแนนกรรมการ
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {contestTotalPages > 1 && (
                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                        แสดงลำดับที่{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {contestStartIdx + 1}–{Math.min(contestStartIdx + paginatedContestRankings.length, filteredContestRankings.length)}
                        </strong>{' '}
                        จาก{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {filteredContestRankings.length}
                        </strong>{' '}
                        โครงงาน · หน้า {safeContestPage} / {contestTotalPages}
                      </div>

                      <nav
                        aria-label="แบ่งหน้าการประกวดโครงงาน"
                        className="flex flex-wrap items-center gap-1"
                      >
                        <button
                          type="button"
                          onClick={() => handleChangeContestPage(1)}
                          disabled={safeContestPage <= 1}
                          aria-label="หน้าแรก"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          <ChevronsLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeContestPage(safeContestPage - 1)}
                          disabled={safeContestPage <= 1}
                          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>ก่อนหน้า</span>
                        </button>

                        {contestPaginationItems.map((item, idx) =>
                          item === 'ellipsis' ? (
                            <span
                              key={`contest_ellipsis_${idx}`}
                              className="px-1.5 text-slate-400 dark:text-slate-500 select-none"
                            >
                              …
                            </span>
                          ) : (
                            <button
                              key={item}
                              type="button"
                              onClick={() => handleChangeContestPage(item)}
                              aria-current={item === safeContestPage ? 'page' : undefined}
                              className={`min-w-8 h-8 px-2 rounded-lg font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                                item === safeContestPage
                                  ? 'bg-indigo-600 text-white border border-indigo-600 shadow-xs'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                              }`}
                            >
                              {item}
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          onClick={() => handleChangeContestPage(safeContestPage + 1)}
                          disabled={safeContestPage >= contestTotalPages}
                          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                        >
                          <span>ถัดไป</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeContestPage(contestTotalPages)}
                          disabled={safeContestPage >= contestTotalPages}
                          aria-label="หน้าสุดท้าย"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          <ChevronsRight className="w-3.5 h-3.5" />
                        </button>
                      </nav>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 6: OFFICIAL A4 REPORTS (TEACHER ONLY — REVISED PDF 2570)
          ================================================================== */}
          {isAdmin && activeTab === 'reports' && (
            <div className="space-y-5">
              {/* Report Selector & Print Controls (hidden when printing) */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {REPORT_VIEWS.map((rv) => (
                      <button
                        key={String(rv.id)}
                        type="button"
                        onClick={() => {
                          soundEffects.play('click');
                          setReportDocId(rv.id);
                        }}
                        className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          reportDocId === rv.id
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {rv.id === 'full'
                          ? 'สรุปโครงการ (ข้อ 14)'
                          : rv.id === 'resources'
                          ? 'ทะเบียนแหล่งเรียนรู้ (ข้อ 9)'
                          : `กิจกรรมที่ ${rv.id} (${rv.deliverableRef})`}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        setReportDocId('student');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        reportDocId === 'student'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:border-emerald-500'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>ค้นหารายบุคคล</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.play('click');
                        setReportDocId('grade');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        reportDocId === 'grade'
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:border-sky-500'
                      }`}
                    >
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                      <span>ค้นหารายระดับชั้น</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      const sheetEl = document.getElementById('project-2570-a4-report-sheet');
                      const docTitle =
                        reportDocId === 'full'
                          ? `รายงานผลการดำเนินงาน${CODER_KIDS_PROJECT_2570_META.title}`
                          : reportDocId === 'resources'
                          ? `ทะเบียนบันทึกการเข้าใช้แหล่งเรียนรู้ดิจิทัล_${CODER_KIDS_PROJECT_2570_META.school}`
                          : reportDocId === 'student'
                          ? `รายงานผลรายบุคคล_${(activeReportStudent?.name || 'นักเรียน').trim()}_โครงการ_Coder_Kids_2570`
                          : reportDocId === 'grade'
                          ? `รายงานผลระดับชั้น_${(teacherGradeReportRoom !== 'all' ? teacherGradeReportRoom : teacherGradeReportFilter === 'all' ? 'ทุกระดับชั้น' : teacherGradeReportFilter)}_โครงการ_Coder_Kids_2570`
                          : `รายงานผล${selectedActivityMeta?.title || 'โครงการ Coder Kids 2570'}`;
                      if (sheetEl) {
                        printElementInIframe(sheetEl, {
                          title: docTitle,
                          orientation: 'portrait',
                          marginMm: 12,
                          replaceInputsWithText: true,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    <span>พิมพ์รายงาน A4 / บันทึก PDF</span>
                  </button>
                </div>

                {/* Teacher Search Panel: Individual Student A4 Report */}
                {reportDocId === 'student' && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
                          กรองชั้น:
                        </span>
                        {(
                          [
                            { id: 'all', label: 'ทั้งหมด', count: rosterGradeCounts.all },
                            { id: 'ป.4', label: 'ป.4', count: rosterGradeCounts.p4 },
                            { id: 'ป.5', label: 'ป.5', count: rosterGradeCounts.p5 },
                            { id: 'ป.6', label: 'ป.6', count: rosterGradeCounts.p6 },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              soundEffects.play('click');
                              setTeacherStudentReportGradeFilter(g.id);
                              setSelectedReportStudentId('');
                              setTeacherStudentReportSearch('');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                              teacherStudentReportGradeFilter === g.id
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                            }`}
                          >
                            {g.label} ({g.count})
                          </button>
                        ))}
                      </div>

                      {filteredRosterForStudentReport.length > 0 && activeReportStudent && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            disabled={activeReportStudentIndex <= 0}
                            onClick={() => {
                              if (activeReportStudentIndex > 0) {
                                soundEffects.play('click');
                                const prevStu =
                                  filteredRosterForStudentReport[activeReportStudentIndex - 1];
                                setSelectedReportStudentId(prevStu.id);
                                setTeacherStudentReportSearch(prevStu.name);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>คนก่อนหน้า</span>
                          </button>
                          <span className="px-2 font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                            {activeReportStudentIndex + 1}/{filteredRosterForStudentReport.length}
                          </span>
                          <button
                            type="button"
                            disabled={
                              activeReportStudentIndex < 0 ||
                              activeReportStudentIndex >= filteredRosterForStudentReport.length - 1
                            }
                            onClick={() => {
                              if (
                                activeReportStudentIndex >= 0 &&
                                activeReportStudentIndex < filteredRosterForStudentReport.length - 1
                              ) {
                                soundEffects.play('click');
                                const nextStu =
                                  filteredRosterForStudentReport[activeReportStudentIndex + 1];
                                setSelectedReportStudentId(nextStu.id);
                                setTeacherStudentReportSearch(nextStu.name);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <span>คนถัดไป</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      <div className="md:col-span-7">
                        <StudentRosterCombobox
                          value={teacherStudentReportSearch}
                          onChange={(val) => {
                            setTeacherStudentReportSearch(val);
                            if (!val.trim()) {
                              setSelectedReportStudentId('');
                            }
                          }}
                          onSelectStudent={(stu) => {
                            soundEffects.play('click');
                            setSelectedReportStudentId(stu.id);
                            setTeacherStudentReportSearch(stu.name);
                          }}
                          roster={filteredRosterForStudentReport}
                          ariaLabel="ค้นหานักเรียนเพื่อดูรายงานผล A4 รายบุคคล"
                          placeholder="พิมพ์ค้นหาชื่อ-สกุล, ชื่อเล่น, รหัสนักเรียน หรือห้อง เช่น ป.6/2, 10674..."
                          inputClassName="text-xs sm:text-sm"
                        />
                      </div>
                      <div className="md:col-span-5 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <span className="truncate">
                          กำลังแสดง:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {activeReportStudent
                              ? `${activeReportStudent.name} (${getNormalizedRoomLabel(activeReportStudent)})`
                              : 'ยังไม่พบนักเรียน'}
                          </strong>
                        </span>
                        {activeReportStudent && (
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                            {activeReportStudent.totalScore}/100
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Teacher Search Panel: Grade / Classroom Level A4 Report */}
                {reportDocId === 'grade' && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
                          เลือกระดับชั้น:
                        </span>
                        {(
                          [
                            { id: 'all', label: 'ทุกระดับชั้น (ป.4–ป.6)', count: rosterGradeCounts.all },
                            { id: 'ป.4', label: 'ป.4', count: rosterGradeCounts.p4 },
                            { id: 'ป.5', label: 'ป.5', count: rosterGradeCounts.p5 },
                            { id: 'ป.6', label: 'ป.6', count: rosterGradeCounts.p6 },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              soundEffects.play('click');
                              setTeacherGradeReportFilter(g.id);
                              setTeacherGradeReportRoom('all');
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                              teacherGradeReportFilter === g.id
                                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                            }`}
                          >
                            {g.label} ({g.count})
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                          <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>ห้องเรียน:</span>
                          <select
                            value={teacherGradeReportRoom}
                            onChange={(e) => {
                              soundEffects.play('click');
                              setTeacherGradeReportRoom(e.target.value);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400 cursor-pointer"
                          >
                            <option value="all">
                              ทุกห้องในกลุ่มที่เลือก ({availableRoomsForGradeReport.length} ห้อง)
                            </option>
                            {availableRoomsForGradeReport.map((room) => (
                              <option key={room} value={room}>
                                ห้อง {room}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={teacherGradeReportSearch}
                          onChange={(e) => setTeacherGradeReportSearch(e.target.value)}
                          placeholder="ค้นหาชื่อ, รหัส หรือห้องเรียนภายในรายงานระดับชั้น..."
                          aria-label="ค้นหานักเรียนในรายงานผลระดับชั้น"
                          className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                        {teacherGradeReportSearch && (
                          <button
                            type="button"
                            onClick={() => setTeacherGradeReportSearch('')}
                            aria-label="ล้างคำค้นหารายงานระดับชั้น"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        💡 คลิกชื่อนักเรียนในตารางด้านล่างเพื่อเปิดดูรายงานผล A4 รายบุคคลได้ทันที
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Official A4 Document Sheet */}
              <div
                id="project-2570-a4-report-sheet"
                data-print-container="true"
                className="bg-white text-slate-900 border border-slate-300 rounded-xl p-6 sm:p-10 shadow-sm max-w-[210mm] mx-auto space-y-6 print:border-0 print:shadow-none print:rounded-none print:p-0 print:max-w-none"
              >
                {/* Document Header */}
                <div className="text-center border-b-2 border-slate-800 pb-4 space-y-1">
                  <div className="text-xs font-semibold text-slate-600">
                    {CODER_KIDS_PROJECT_2570_META.division} · {CODER_KIDS_PROJECT_2570_META.school}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {reportDocId === 'full'
                      ? `รายงานผลการดำเนินงาน${CODER_KIDS_PROJECT_2570_META.title}`
                      : reportDocId === 'resources'
                      ? 'สถิติและทะเบียนบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน'
                      : reportDocId === 'student'
                      ? `รายงานผลการเข้าร่วม${CODER_KIDS_PROJECT_2570_META.title} (รายบุคคล)`
                      : reportDocId === 'grade'
                      ? `รายงานผลการดำเนินงาน${CODER_KIDS_PROJECT_2570_META.title} (จำแนกตามระดับชั้น)`
                      : `รายงานผล${selectedActivityMeta?.title || ''}`}
                  </h1>
                  <div className="text-xs sm:text-sm text-slate-700">
                    ประจำปีงบประมาณ พ.ศ. {CODER_KIDS_PROJECT_2570_META.fiscalYear} ·{' '}
                    {reportDocId === 'full'
                      ? 'ผลผลิตข้อ 14'
                      : reportDocId === 'resources'
                      ? 'ผลผลิตข้อ 9 · ตัวชี้วัดที่ 4'
                      : reportDocId === 'student'
                      ? `รายงานผลผู้เรียนรายบุคคล · ${activeReportStudent ? getNormalizedRoomLabel(activeReportStudent) : 'ป.4–ป.6'}`
                      : reportDocId === 'grade'
                      ? teacherGradeReportData?.scopeLabel || 'ทุกระดับชั้น (ป.4 – ป.6)'
                      : selectedActivityMeta?.deliverableNumbers}{' '}
                    · วันที่จัดทำรายงาน {reportDateThai}
                  </div>
                </div>

                {/* Section 1: Identification Box (adapts for Student / Grade / Project views) */}
                {reportDocId === 'student' ? (
                  activeReportStudent ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg p-4">
                      <div>
                        <span className="font-bold">ชื่อ – นามสกุลผู้เรียน:</span>{' '}
                        {formatStudentDisplayName(activeReportStudent.name, activeReportStudent.nickname)}
                      </div>
                      <div>
                        <span className="font-bold">รหัสนักเรียน:</span>{' '}
                        <span className="font-mono">{activeReportStudent.studentId || '-'}</span>
                      </div>
                      <div>
                        <span className="font-bold">ระดับชั้น / ห้องเรียน:</span>{' '}
                        {activeReportStudent.fullGradeText || getNormalizedRoomLabel(activeReportStudent)}
                      </div>
                      <div>
                        <span className="font-bold">สถานศึกษา:</span>{' '}
                        {activeReportStudent.school || CODER_KIDS_PROJECT_2570_META.school}
                      </div>
                      <div>
                        <span className="font-bold">คะแนน ปพ.5 (ว 4.2) / ระดับคุณภาพ:</span>{' '}
                        <span className="tabular-nums font-bold">
                          {activeReportStudent.totalScore}/100 ({activeReportStudent.gradeLevel})
                        </span>
                      </div>
                      <div>
                        <span className="font-bold">คะแนนสะสม XP / กิจกรรมที่ผ่าน:</span>{' '}
                        <span className="tabular-nums">
                          {(activeReportStudent.points || 0).toLocaleString('th-TH')} แต้ม · ผ่าน{' '}
                          {teacherIndividualReportData?.completedActivitiesCount ?? 0}/4 กิจกรรม
                        </span>
                      </div>
                      {teacherIndividualReportData && (
                        <div className="sm:col-span-2">
                          <span className="font-bold">
                            เกณฑ์หลักสูตรสะสม ({teacherIndividualReportData.gradeLevel}):
                          </span>{' '}
                          {teacherIndividualReportData.gradeRequirementLabel}
                          {(teacherIndividualReportData.gradeMissionCompleted > 0 ||
                            activeReportStudent.isCurrentActiveUser ||
                            (activeReportStudent.claimedActivities?.length ?? 0) > 0) && (
                            <span className="tabular-nums">
                              {' '}
                              · ผ่านแล้ว {teacherIndividualReportData.gradeMissionCompleted}/
                              {teacherIndividualReportData.gradeMissionRequired} ภารกิจ (
                              {teacherIndividualReportData.gradeMissionPercent}%)
                            </span>
                          )}
                        </div>
                      )}
                      <div className="sm:col-span-2">
                        <span className="font-bold">ครูผู้รับผิดชอบโครงการ:</span>{' '}
                        {CODER_KIDS_PROJECT_2570_META.responsiblePerson}
                      </div>
                    </div>
                  ) : null
                ) : reportDocId === 'grade' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg p-4">
                    <div>
                      <span className="font-bold">กลุ่มเป้าหมายที่รายงาน:</span>{' '}
                      {teacherGradeReportData?.scopeLabel || 'ทุกระดับชั้น (ป.4 – ป.6)'}
                    </div>
                    <div>
                      <span className="font-bold">จำนวนผู้เรียนในรายงาน:</span>{' '}
                      <span className="tabular-nums font-bold">
                        {teacherGradeReportData?.studentsCount ?? 0} คน
                      </span>{' '}
                      (ผ่านเกณฑ์ ว 4.2 จำนวน {teacherGradeReportData?.passedCount ?? 0} คน · ร้อยละ{' '}
                      {teacherGradeReportData?.passPercent ?? 0})
                    </div>
                    <div>
                      <span className="font-bold">ชื่อโครงการ:</span> {CODER_KIDS_PROJECT_2570_META.title}
                    </div>
                    <div>
                      <span className="font-bold">ผู้รับผิดชอบโครงการ:</span>{' '}
                      {CODER_KIDS_PROJECT_2570_META.responsiblePerson}
                    </div>
                    {teacherGradeReportSearch.trim() && (
                      <div className="sm:col-span-2 text-slate-700">
                        <span className="font-bold">เงื่อนไขคำค้นหาเพิ่มเติม:</span> “{teacherGradeReportSearch.trim()}”
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg p-4">
                    <div>
                      <span className="font-bold">ชื่อโครงการ:</span> {CODER_KIDS_PROJECT_2570_META.title} ({CODER_KIDS_PROJECT_2570_META.projectType})
                    </div>
                    <div>
                      <span className="font-bold">ผู้รับผิดชอบโครงการ:</span>{' '}
                      {CODER_KIDS_PROJECT_2570_META.responsiblePerson}
                    </div>
                    <div>
                      <span className="font-bold">ระยะเวลาดำเนินการ:</span>{' '}
                      {selectedActivityMeta
                        ? selectedActivityMeta.period
                        : CODER_KIDS_PROJECT_2570_META.duration}
                    </div>
                    <div>
                      <span className="font-bold">งบประมาณได้รับจัดสรร:</span>{' '}
                      <span className="tabular-nums">
                        {(selectedActivityMeta
                          ? selectedActivityMeta.budgetBaht
                          : CODER_KIDS_PROJECT_2570_META.totalBudgetBaht
                        ).toLocaleString('th-TH')}{' '}
                        บาท
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-bold">สนองนโยบาย:</span>{' '}
                      {CODER_KIDS_PROJECT_2570_META.policies.join(' | ')}
                    </div>
                  </div>
                )}

                {reportDocId === 'student' ? (
                  /* =========================================================
                     TEACHER VIEW: INDIVIDUAL STUDENT A4 REPORT
                  ========================================================== */
                  teacherIndividualReportData ? (
                    <div className="space-y-5">
                      {/* 1. 4-Competency (ว 4.2 สสวท.) PorPor5 Breakdown */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          1. ผลประเมินสมรรถนะ 4 ด้าน ตามมาตรฐาน ว 4.2 สสวท. (บันทึก ปพ.5 รายบุคคล)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-2 px-2.5 text-left">ด้านสมรรถนะ / ตัวชี้วัด ว 4.2</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">คะแนนเต็ม</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">คะแนนที่ได้</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">ระดับ (1–4)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                1) ความปลอดภัยดิจิทัลและกฎหมาย PDPA (ว 4.2 ป.x/4)
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">25</td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.pdpaScore}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.indicator4}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                2) เหตุผลเชิงตรรกะและการคิดเชิงคำนวณ (ว 4.2 ป.x/1)
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">25</td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.logicScore}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.indicator1}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                3) การออกแบบและเขียนโปรแกรม Scratch &amp; Micro:bit (ว 4.2 ป.x/2)
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">30</td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.codingScore}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.indicator2}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                4) การสืบค้น รวบรวมข้อมูล และนำเสนอโครงงานดิจิทัล (ว 4.2 ป.x/3)
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">20</td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.showcaseScore}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                {teacherIndividualReportData.student.indicator3}
                              </td>
                            </tr>
                            <tr className="bg-slate-50 font-extrabold">
                              <td className="border border-slate-300 py-2 px-2.5">
                                รวมคะแนนสมรรถนะ 4 ด้าน · สรุปผล: {teacherIndividualReportData.student.status} ({teacherIndividualReportData.student.gradeLevel})
                              </td>
                              <td className="border border-slate-300 py-2 px-2 text-center tabular-nums">100</td>
                              <td className="border border-slate-300 py-2 px-2 text-center tabular-nums">
                                {teacherIndividualReportData.student.totalScore}
                              </td>
                              <td className="border border-slate-300 py-2 px-2 text-center tabular-nums">
                                {teacherIndividualReportData.student.rubricAvg.toFixed(2)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* 2. Individual 4 Project KPIs */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          2. สรุปผลการพัฒนาตามตัวชี้วัดโครงการ Coder Kids 4 ด้าน (ผ่าน {teacherIndividualReportData.passedKpisCount}/4 ตัวชี้วัด)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-2 px-2.5 text-left">ตัวชี้วัดการเรียนรู้</th>
                              <th className="border border-slate-300 py-2 px-2 text-left w-40">เครื่องมือ / หลักฐาน</th>
                              <th className="border border-slate-300 py-2 px-2 text-left">ผลการปฏิบัติจริง</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">สรุปผล</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teacherIndividualReportData.kpis.map((kpi) => (
                              <tr key={kpi.kpiNo}>
                                <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                  {kpi.title}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-[11px] text-slate-700">
                                  {kpi.tools}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-[11px] tabular-nums">
                                  {kpi.resultText}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                  {kpi.passed ? 'ผ่านเกณฑ์' : 'กำลังพัฒนา'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* 3. Individual Practice Schedule Summary */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          3. บันทึกการเข้าร่วมกิจกรรมและชั่วโมงฝึกปฏิบัติรายบุคคล (ปฏิบัติแล้ว{' '}
                          {teacherIndividualReportData.hoursSummary.totalCompletedHours}/
                          {teacherIndividualReportData.hoursSummary.totalPlannedHours} ชั่วโมง)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-20">รอบ/เดือน</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left">หัวข้อกิจกรรม / การฝึกปฏิบัติ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-16">ชั่วโมง</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">สถานะ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teacherIndividualReportData.sessions.map((s) => (
                              <tr key={s.id}>
                                <td className="border border-slate-300 py-1.5 px-2 text-center">
                                  {s.weekLabel}
                                  <div className="text-[10px] text-slate-500">{s.dateText}</div>
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  <div className="font-semibold">{s.title}</div>
                                  {s.notes && <div className="text-[11px] text-slate-600">{s.notes}</div>}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                  {s.hours}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                                  {s.status === 'completed'
                                    ? 'ผ่านแล้ว'
                                    : s.status === 'in_progress'
                                    ? 'กำลังเรียน'
                                    : 'ยังไม่เริ่ม'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* 4. Individual Evidence Summary (Behavior, Coding Artifacts, Contest, Resources) */}
                      {teacherIndividualReportData.behaviorRecords.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            4. ผลการประเมินพฤติกรรม ICT และการอภิปราย ({teacherIndividualReportData.behaviorRecords.length} รายการ · เฉลี่ยร้อยละ{' '}
                            {teacherIndividualReportData.behaviorSummary.avgPercent})
                          </h3>
                          <table className="w-full text-xs border-collapse border border-slate-300">
                            <thead>
                              <tr className="bg-slate-100 text-slate-800">
                                <th className="border border-slate-300 py-1.5 px-2 text-left">กิจกรรม / วันที่</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-36">แหล่งผู้ประเมิน</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-20">พฤติกรรม (16)</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-20">อภิปราย (8)</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">รวม / ระดับ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {teacherIndividualReportData.behaviorRecords.map((rec) => {
                                const ev = evaluateBehaviorRecord(rec);
                                return (
                                  <tr key={rec.id}>
                                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                      กิจกรรมที่ {rec.activityNo} ({rec.dateText})
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center">
                                      {rec.evaluatorRole === 'system'
                                        ? 'ระบบประเมินอัตโนมัติ'
                                        : rec.evaluatorRole === 'student'
                                        ? 'นักเรียนประเมินตนเอง'
                                        : 'ครูประเมิน'}
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                      {ev.behaviorSum16}/16
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                      {ev.discussionSum8}/8
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                      {ev.totalScore24}/24 ({ev.qualityLevel})
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {teacherIndividualReportData.codingArtifacts.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            ผลงานชิ้นงานการเขียนโปรแกรมเบื้องต้น กิจกรรมที่ 3 ({teacherIndividualReportData.codingArtifacts.length} ชิ้น)
                          </h3>
                          <table className="w-full text-xs border-collapse border border-slate-300">
                            <thead>
                              <tr className="bg-slate-100 text-slate-800">
                                <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อชิ้นงาน / แพลตฟอร์ม</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">วันที่</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">คะแนน (16)</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">ระดับคุณภาพ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {teacherIndividualReportData.codingArtifacts.map((art) => {
                                const sc = evaluateCodingArtifact(art);
                                return (
                                  <tr key={art.id}>
                                    <td className="border border-slate-300 py-1.5 px-2">
                                      <span className="font-semibold">{art.artifactTitle}</span>{' '}
                                      <span className="text-slate-600">({art.tool})</span>
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center">{art.dateText}</td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                      {sc.total16}/16 ({sc.percent}%)
                                    </td>
                                    <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                      {sc.qualityLevel}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {teacherIndividualReportData.contestEntries.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            ผลงานประกวดโครงงานดิจิทัล กิจกรรมที่ 4 ({teacherIndividualReportData.contestEntries.length} โครงงาน)
                          </h3>
                          <table className="w-full text-xs border-collapse border border-slate-300">
                            <thead>
                              <tr className="bg-slate-100 text-slate-800">
                                <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อโครงงาน</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-28">Rubric (16)</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-36">ผลรางวัล / สถานะ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {teacherIndividualReportData.contestEntries.map((entry) => (
                                <tr key={entry.project.id}>
                                  <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                    {entry.project.title}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {entry.isJudged ? `${entry.rubricTotal16}/16` : 'รอตรวจ Rubric'}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                    {entry.awardTier || 'เข้าร่วมประกวด'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Digital Resources & Survey Snapshot */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-lg border border-slate-300 space-y-1">
                          <div className="font-extrabold text-slate-900">สถิติการใช้แหล่งเรียนรู้ดิจิทัล</div>
                          <div>
                            เข้าใช้แล้ว{' '}
                            <strong className="tabular-nums">
                              {teacherIndividualReportData.resourceStats.uniqueCount}
                            </strong>{' '}
                            แหล่ง (รวม{' '}
                            <strong className="tabular-nums">
                              {teacherIndividualReportData.resourceStats.totalVisits}
                            </strong>{' '}
                            ครั้ง)
                          </div>
                          <div>
                            ผลประเมินทักษะแหล่งเรียนรู้:{' '}
                            <strong>
                              {teacherIndividualReportData.skillEvalStats.count > 0
                                ? `ร้อยละ ${teacherIndividualReportData.skillEvalStats.avgPercent} (${teacherIndividualReportData.skillEvalStats.qualityLevel})`
                                : 'รอประเมิน'}
                            </strong>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg border border-slate-300 space-y-1">
                          <div className="font-extrabold text-slate-900">แบบสอบถามความพึงพอใจและการสืบค้น</div>
                          {teacherIndividualReportData.survey ? (
                            <>
                              <div>
                                คะแนนความพึงพอใจเฉลี่ย:{' '}
                                <strong className="tabular-nums">
                                  {(
                                    (teacherIndividualReportData.survey.q1Content +
                                      teacherIndividualReportData.survey.q2CodingFun +
                                      teacherIndividualReportData.survey.q3SafetyAware +
                                      teacherIndividualReportData.survey.q4ToolsMedia +
                                      teacherIndividualReportData.survey.q5Overall) /
                                    5
                                  ).toFixed(2)}
                                  /5.00
                                </strong>
                              </div>
                              <div>
                                การสืบค้นและนำเสนอข้อมูล:{' '}
                                <strong className="tabular-nums">
                                  {teacherIndividualReportData.survey.q6SearchPresent ??
                                    teacherIndividualReportData.survey.q4ToolsMedia}
                                  /5
                                </strong>
                              </div>
                            </>
                          ) : (
                            <div className="text-slate-600">ยังไม่มีข้อมูลการตอบแบบสอบถามของนักเรียนคนนี้</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg">
                      ไม่พบรายชื่อนักเรียนในทะเบียน ปพ.5 สำหรับกลุ่มที่เลือก
                    </div>
                  )
                ) : reportDocId === 'grade' ? (
                  /* =========================================================
                     TEACHER VIEW: GRADE / CLASSROOM LEVEL A4 REPORT
                  ========================================================== */
                  teacherGradeReportData ? (
                    <div className="space-y-5">
                      {/* 4 Summary Metric Boxes */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="p-3 rounded-lg border border-slate-300 text-center">
                          <div className="text-slate-600">ผ่านเกณฑ์ ว 4.2</div>
                          <div className="text-lg font-extrabold tabular-nums">
                            {teacherGradeReportData.passedCount}/{teacherGradeReportData.studentsCount} คน
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            ร้อยละ {teacherGradeReportData.passPercent}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg border border-slate-300 text-center">
                          <div className="text-slate-600">เฉลี่ย 4 สมรรถนะ (ปพ.5)</div>
                          <div className="text-lg font-extrabold tabular-nums">
                            {teacherGradeReportData.avgTotalScore}/100
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            ระดับเฉลี่ย {teacherGradeReportData.avgRubric4.toFixed(2)}/4.00
                          </div>
                        </div>
                        <div className="p-3 rounded-lg border border-slate-300 text-center">
                          <div className="text-slate-600">ใช้แหล่งเรียนรู้ดิจิทัล</div>
                          <div className="text-lg font-extrabold tabular-nums">
                            {teacherGradeReportData.resourceAccessedCount}/{teacherGradeReportData.studentsCount} คน
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            ร้อยละ {teacherGradeReportData.resourceAccessPercent}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg border border-slate-300 text-center">
                          <div className="text-slate-600">คะแนนสะสม XP เฉลี่ย</div>
                          <div className="text-lg font-extrabold tabular-nums">
                            {teacherGradeReportData.avgPoints.toLocaleString('th-TH')}
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            สูงสุด {teacherGradeReportData.maxPoints.toLocaleString('th-TH')} XP
                          </div>
                        </div>
                      </div>

                      {/* 1. Cohort-Scoped 4 Official Project KPIs */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          1. สรุปผลการดำเนินงานเทียบตัวชี้วัดความสำเร็จ 4 ด้าน ({teacherGradeReportData.scopeLabel})
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-2 px-2.5 text-left">ตัวชี้วัดความสำเร็จ</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-20">เป้าหมาย</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-36">ผลจริงในกลุ่มที่เลือก</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">สรุปผล</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teacherGradeReportData.kpiSummary.officialKpis.map((kpi) => (
                              <tr key={kpi.kpiNo}>
                                <td className="border border-slate-300 py-1.5 px-2.5 font-semibold">
                                  {kpi.kpiNo}. {kpi.title}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                  {kpi.targetText}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  ร้อยละ {kpi.achievedPercent}
                                  <div className="text-[10px] font-normal text-slate-600">
                                    {kpi.detailText}
                                  </div>
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                  {kpi.passed ? 'บรรลุเป้าหมาย' : 'กำลังดำเนินการ'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* 2. Room-by-Room Breakdown (when multiple rooms are included) */}
                      {teacherGradeReportData.roomBreakdown.length > 1 && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-extrabold text-slate-900">
                            2. ตารางสรุปผลสัมฤทธิ์จำแนกรายห้องเรียน ({teacherGradeReportData.roomBreakdown.length} ห้องเรียน)
                          </h3>
                          <table className="w-full text-xs border-collapse border border-slate-300">
                            <thead>
                              <tr className="bg-slate-100 text-slate-800">
                                <th className="border border-slate-300 py-1.5 px-2 text-left">ห้องเรียน</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-20">จำนวน (คน)</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-28">ผ่านเกณฑ์ ว 4.2</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">เฉลี่ย ปพ.5</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-28">ใช้แหล่งเรียนรู้</th>
                                <th className="border border-slate-300 py-1.5 px-2 text-center w-24">XP เฉลี่ย</th>
                              </tr>
                            </thead>
                            <tbody>
                              {teacherGradeReportData.roomBreakdown.map((rm) => (
                                <tr key={rm.roomLabel}>
                                  <td className="border border-slate-300 py-1.5 px-2 font-bold">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        soundEffects.play('click');
                                        setTeacherGradeReportRoom(rm.roomLabel);
                                      }}
                                      className="text-left hover:underline text-slate-900 print:no-underline cursor-pointer"
                                      title="คลิกเพื่อกรองเฉพาะห้องนี้"
                                    >
                                      {rm.roomLabel}
                                    </button>
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                    {rm.studentCount}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold tabular-nums">
                                    {rm.passedCount} คน ({rm.passPercent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {rm.avgTotalScore}/100
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                    {rm.resourceAccessedCount} คน ({rm.resourceAccessPercent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                    {rm.avgPoints.toLocaleString('th-TH')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* 3. Student Roster & Evaluation Table */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {teacherGradeReportData.roomBreakdown.length > 1 ? '3.' : '2.'} รายชื่อและผลการประเมินผู้เรียนรายบุคคล ({teacherGradeReportData.studentRows.length} คน · เรียงตามผลประเมิน 4 สมรรถนะ และคะแนนสะสม)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-10">ที่</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-16">รหัส</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อ – นามสกุล</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-14">ห้อง</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-20">4 สมรรถนะ</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-14">กิจกรรม</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-16">แหล่งเรียนรู้</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-right w-18">แต้ม XP</th>
                              <th className="border border-slate-300 py-1.5 px-1.5 text-center w-20">สรุปผล</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teacherGradeReportData.studentRows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={9}
                                  className="border border-slate-300 py-6 text-center text-slate-500"
                                >
                                  ไม่พบรายชื่อนักเรียนที่ตรงกับระดับชั้น/คำค้นหาที่เลือก
                                </td>
                              </tr>
                            ) : (
                              teacherGradeReportData.studentRows.map((row, idx) => (
                                <tr key={row.student.id}>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center tabular-nums">
                                    {idx + 1}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center font-mono text-[11px]">
                                    {row.student.studentId || '-'}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        soundEffects.play('click');
                                        setSelectedReportStudentId(row.student.id);
                                        setTeacherStudentReportSearch(row.student.name);
                                        setTeacherStudentReportGradeFilter('all');
                                        setReportDocId('student');
                                      }}
                                      className="text-left hover:underline text-slate-900 print:no-underline cursor-pointer"
                                      title="คลิกเพื่อดูรายงานผล A4 รายบุคคลของนักเรียนคนนี้"
                                    >
                                      {row.student.name}
                                    </button>
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center tabular-nums">
                                    {getNormalizedRoomLabel(row.student)}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center font-bold tabular-nums">
                                    {row.student.totalScore}/100
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center tabular-nums">
                                    {row.completedActivitiesCount}/4
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center tabular-nums">
                                    {row.resourceVisits > 0 ? `${row.resourceVisits} ครั้ง` : '-'}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-right font-mono font-semibold tabular-nums">
                                    {(row.student.points || 0).toLocaleString('th-TH')}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-1.5 text-center font-bold">
                                    {row.student.status}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null
                ) : reportDocId === 'resources' ? (
                  /* =========================================================
                     DEDICATED PRINTABLE DELIVERABLE #9: DIGITAL RESOURCE REGISTER
                  ========================================================== */
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">นักเรียนเข้าใช้งาน</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {digitalResourceSummary.accessedStudentsCount}/{digitalResourceSummary.targetStudents} คน
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">ร้อยละการเข้าถึง (เป้า ≥ 85%)</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          ร้อยละ {digitalResourceSummary.accessPercent}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">จำนวนครั้งเข้าใช้สะสม</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {digitalResourceSummary.totalVisits} ครั้ง
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">ประเมินทักษะผ่านเกณฑ์</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          ร้อยละ {digitalResourceSummary.skillPassedPercent}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        1. ทะเบียนรายชื่อผู้เรียนที่เข้าใช้งานแหล่งเรียนรู้ดิจิทัลของโรงเรียน
                      </h3>
                      <table className="w-full text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 py-2 px-2 text-center w-10">ที่</th>
                            <th className="border border-slate-300 py-2 px-2 text-left">ชื่อ – นามสกุล</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-16">ชั้น</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-20">จำนวนครั้ง</th>
                            <th className="border border-slate-300 py-2 px-2 text-left">แหล่งเรียนรู้ดิจิทัลที่เข้าใช้</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-24">เข้าใช้ล่าสุด</th>
                          </tr>
                        </thead>
                        <tbody>
                          {effectiveResourceLogs.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="border border-slate-300 py-4 text-center text-slate-500">
                                ยังไม่มีรายการบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลในระบบ
                              </td>
                            </tr>
                          ) : (
                            effectiveResourceLogs.map((log, idx) => (
                              <tr key={`${log.ownerId}_${idx}`}>
                                <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                  {log.studentName}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center">
                                  {log.gradeRoom}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  {log.totalVisits}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  {(log.visitedResources || [])
                                    .map((rid) => getDigitalResourceTitle(rid))
                                    .join(', ')}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center">
                                  {log.lastAccessDateText}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {visibleResourceSkillEvals.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          2. สรุปผลการประเมินทักษะการใช้งานแหล่งเรียนรู้ดิจิทัล ({digitalResourceSummary.uniqueSkillStudentsCount} คน · {visibleResourceSkillEvals.length} รายการ · ผ่านเกณฑ์ร้อยละ {digitalResourceSummary.skillPassedPercent})
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อ – นามสกุล</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-28">ผู้ประเมิน</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">คะแนน (16)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">ระดับคุณภาพ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleResourceSkillEvals.map((ev) => {
                              const sc = evaluateResourceSkillRecord(ev);
                              return (
                                <tr key={ev.id}>
                                  <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                    {ev.studentName} ({ev.gradeRoom})
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center">
                                    {ev.evaluatorRole === 'system'
                                      ? 'ระบบประเมินอัตโนมัติ'
                                      : ev.evaluatorRole === 'student'
                                      ? 'นักเรียนประเมินตนเอง'
                                      : 'ครูประเมิน'}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {sc.total16}/16 ({sc.percent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                    {sc.qualityLevel}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Section 2: Official 4 KPIs Achievement Table (Exact from PDF Page 5) */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        1. สรุปผลการดำเนินงานเทียบตัวชี้วัดความสำเร็จ 4 ด้าน (ตามเอกสารโครงการหน้า 5)
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-2 px-2.5 text-left">ตัวชี้วัดความสำเร็จ</th>
                              <th className="border border-slate-300 py-2 px-2 text-left w-44">เครื่องมือที่ใช้วัด</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-20">เป้าหมาย</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-36">ผลการดำเนินงานจริง</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-20">สรุปผล</th>
                            </tr>
                          </thead>
                          <tbody>
                            {projectSummary.officialKpis.map((kpi) => (
                              <tr key={kpi.kpiNo}>
                                <td className="border border-slate-300 py-2 px-2.5">
                                  <div className="font-semibold">{kpi.title}</div>
                                  <div className="text-[10px] text-slate-600 mt-0.5">{kpi.detailText}</div>
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-[11px] text-slate-700">
                                  {kpi.tools}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-center tabular-nums">
                                  {kpi.targetText}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-center font-bold tabular-nums">
                                  ร้อยละ {kpi.achievedPercent}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-center font-bold">
                                  {kpi.passed ? 'บรรลุเป้า' : 'ติดตามเพิ่ม'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Section 3: Activity Execution & Practice Sessions Log */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        2. สรุปการดำเนินกิจกรรมและตารางฝึกปฏิบัติ (
                        {selectedActivityMeta
                          ? `กิจกรรมที่ ${selectedActivityMeta.activityNo}`
                          : 'ครบทั้ง 4 กิจกรรมหลัก'}
                        )
                      </h3>
                      <table className="w-full text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 py-2 px-2 text-center w-20">รอบ/เดือน</th>
                            <th className="border border-slate-300 py-2 px-2 text-left">หัวข้อกิจกรรม / การฝึกปฏิบัติ</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-16">ชั่วโมง</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-24">ผู้เข้าร่วม</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-20">สถานะ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedActivitySessions.map((s) => (
                            <tr key={s.id}>
                              <td className="border border-slate-300 py-1.5 px-2 text-center">
                                {s.weekLabel}
                                <div className="text-[10px] text-slate-500">{s.dateText}</div>
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2">
                                <div className="font-semibold">{s.title}</div>
                                {s.notes && <div className="text-[11px] text-slate-600">{s.notes}</div>}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                {s.hours}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                {s.participantCount}/{s.targetParticipants}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center">
                                {s.status === 'completed'
                                  ? 'เสร็จสิ้น'
                                  : s.status === 'in_progress'
                                  ? 'กำลังจัด'
                                  : 'ตามแผน'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Section 3A: ICT Behavior & Classroom Discussion Summary (KPI #3) */}
                    {(reportDocId === 'full' || reportDocId === 1 || reportDocId === 2) &&
                      (() => {
                        const reportBehRows =
                          reportDocId === 'full'
                            ? effectiveBehaviorRecords
                            : effectiveBehaviorRecords.filter((b) => b.activityNo === reportDocId);
                        if (reportBehRows.length === 0) return null;
                        const reportBehSummary = computeBehaviorSummary(reportBehRows);
                        return (
                          <div className="space-y-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              ผลการประเมินพฤติกรรมการใช้เทคโนโลยีและการอภิปรายในชั้นเรียน (ตัวชี้วัดที่ 3 · ผ่าน {reportBehSummary.uniqueStudentsPassedCount}/{reportBehSummary.uniqueStudentsCount} คน · ร้อยละ{' '}
                              {reportBehSummary.uniqueStudentsPassedPercent} · {reportBehRows.length} รายการ)
                            </h3>
                            <table className="w-full text-xs border-collapse border border-slate-300">
                              <thead>
                                <tr className="bg-slate-100 text-slate-800">
                                  <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อ – นามสกุล / กิจกรรม</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-32">แหล่งผู้ประเมิน</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-20">พฤติกรรม (16)</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-20">อภิปราย (8)</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-24">รวม / ระดับ</th>
                                </tr>
                              </thead>
                              <tbody>
                                {reportBehRows.slice(0, 12).map((rec) => {
                                  const ev = evaluateBehaviorRecord(rec);
                                  return (
                                    <tr key={rec.id}>
                                      <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                        {rec.studentName} ({rec.gradeRoom}) · กิจกรรม {rec.activityNo}
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center">
                                        {rec.evaluatorRole === 'system'
                                          ? 'ระบบประเมินอัตโนมัติ'
                                          : rec.evaluatorRole === 'student'
                                          ? 'นักเรียนประเมินตนเอง'
                                          : 'ครูประเมิน'}
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                        {ev.behaviorSum16}/16
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                        {ev.discussionSum8}/8
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                        {ev.totalScore24}/24 ({ev.qualityLevel})
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}

                    {/* Section 3B: Activity 3 Basic Coding Artifacts Summary (Deliverable #10) */}
                    {(reportDocId === 'full' || reportDocId === 3) && state.codingArtifactEvals.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          ผลการประเมินชิ้นงานการเขียนโปรแกรมเบื้องต้นของผู้เรียน (ผลผลิตข้อ 10)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อ – นามสกุล</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชิ้นงาน / เครื่องมือ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">คะแนน (16)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">ระดับคุณภาพ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {state.codingArtifactEvals.slice(0, 8).map((art) => {
                              const sc = evaluateCodingArtifact(art);
                              return (
                                <tr key={art.id}>
                                  <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                    {art.studentName} ({art.gradeRoom})
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2">
                                    {art.artifactTitle} — <span className="text-slate-600">{art.tool}</span>
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {sc.total16}/16 ({sc.percent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                    {sc.qualityLevel}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Section 4: Contest Top Winners (Deliverable #12) */}
                    {(reportDocId === 'full' || reportDocId === 4) && contestRankings.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          3. ผลการประกวดโครงงานกิจกรรม “สุดยอดนักสร้างสรรค์ดิจิทัล” (ผลผลิตข้อ 12)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-14">อันดับ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left">รางวัล</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อโครงงาน / ผู้จัดทำ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">Rubric (70)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">คะแนนรวม</th>
                            </tr>
                          </thead>
                          <tbody>
                            {contestRankings.slice(0, 6).map((c) => (
                              <tr key={c.project.id}>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  {c.rank}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                  {c.awardTier}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  <span className="font-semibold">{c.project.title}</span> — {c.project.studentName} ({c.project.grade})
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                  {c.rubricWeighted70.toFixed(1)}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  {c.finalScore100.toFixed(1)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Section 5: Budget Summary Table */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        สรุปการใช้งบประมาณรายจ่าย ประจำปีงบประมาณ พ.ศ. 2570
                        {selectedActivityMeta ? ` (กิจกรรมที่ ${selectedActivityMeta.activityNo})` : ''}
                      </h3>
                      <table className="w-full text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 py-1.5 px-2.5 text-left">รายการกิจกรรม (ค่าวัสดุ)</th>
                            <th className="border border-slate-300 py-1.5 px-2.5 text-right w-28">งบที่ได้รับ (บาท)</th>
                            <th className="border border-slate-300 py-1.5 px-2.5 text-right w-32">เบิกจ่ายจริง (บาท)</th>
                            <th className="border border-slate-300 py-1.5 px-2.5 text-right w-28">คงเหลือ (บาท)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedActivityMeta
                            ? [selectedActivityMeta]
                            : CODER_KIDS_PROJECT_2570_META.activities
                          ).map((act) => {
                            const spent = state.budgetSpentByActivity[act.activityNo] ?? 0;
                            const remain = act.budgetBaht - spent;
                            return (
                              <tr key={act.activityNo}>
                                <td className="border border-slate-300 py-1.5 px-2.5">{act.title}</td>
                                <td className="border border-slate-300 py-1.5 px-2.5 text-right tabular-nums">
                                  {act.budgetBaht.toLocaleString('th-TH')}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2.5 text-right tabular-nums">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100000}
                                    value={spent}
                                    onChange={(e) =>
                                      handleBudgetSpentChange(act.activityNo, Number(e.target.value))
                                    }
                                    className="w-24 text-right px-1.5 py-0.5 rounded border border-slate-200 tabular-nums print:border-0 print:p-0"
                                  />
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2.5 text-right tabular-nums">
                                  {remain.toLocaleString('th-TH')}
                                </td>
                              </tr>
                            );
                          })}
                          {reportDocId === 'full' && (
                            <tr className="bg-slate-50 font-bold">
                              <td className="border border-slate-300 py-2 px-2.5">
                                รวมงบประมาณทั้งสิ้น (หนึ่งหมื่นบาทถ้วน · ขอถัวเฉลี่ยจ่ายทุกรายการ)
                              </td>
                              <td className="border border-slate-300 py-2 px-2.5 text-right tabular-nums">
                                {CODER_KIDS_PROJECT_2570_META.totalBudgetBaht.toLocaleString('th-TH')}
                              </td>
                              <td className="border border-slate-300 py-2 px-2.5 text-right tabular-nums">
                                {totalBudgetSpent.toLocaleString('th-TH')}
                              </td>
                              <td className="border border-slate-300 py-2 px-2.5 text-right tabular-nums">
                                {(CODER_KIDS_PROJECT_2570_META.totalBudgetBaht - totalBudgetSpent).toLocaleString('th-TH')}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Section 6: 14 Deliverables Checklist (Full Report only) */}
                    {reportDocId === 'full' && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          รายการผลผลิตตามเอกสารโครงการ (ครบทั้ง 14 รายการ)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] border border-slate-300 rounded-lg p-3">
                          {CODER_KIDS_PROJECT_2570_META.allDeliverables.map((item) => (
                            <div key={item} className="flex items-start gap-1.5">
                              <CheckSquare className="w-3.5 h-3.5 text-slate-700 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Official Signatories (Exact 3 Signatories matching PDF Page 6 layout) */}
                <div className="pt-6 border-t border-slate-300 space-y-8 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center">
                    {CODER_KIDS_PROJECT_2570_META.signatories
                      .filter((s) => s.group === 'proposer' || s.group === 'reviewer')
                      .map((sig) => (
                        <div key={sig.name} className="space-y-1">
                          <div>ลงชื่อ........................................{sig.roleLabel}</div>
                          <div className="font-bold">( {sig.name} )</div>
                          <div className="text-slate-600">{sig.position}</div>
                        </div>
                      ))}
                  </div>

                  <div className="text-center max-w-sm mx-auto pt-2">
                    {CODER_KIDS_PROJECT_2570_META.signatories
                      .filter((s) => s.group === 'approver')
                      .map((sig) => (
                        <div key={sig.name} className="space-y-1">
                          <div>ลงชื่อ........................................{sig.roleLabel}</div>
                          <div className="font-bold">( {sig.name} )</div>
                          <div className="text-slate-600">{sig.position}</div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 6 (STUDENT MODE): PERSONAL A4 REPORT (STRICTLY OWN DATA ONLY)
          ================================================================== */}
          {!isAdmin && activeTab === 'reports' && (
            <div className="space-y-5">
              {/* Student Privacy Notice & Report Selector + Print Controls */}
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-3 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      รายงานผลส่วนบุคคลสำหรับ <strong>{currentProfile.name || 'ผู้เรียน'}</strong> ({currentProfile.grade || 'ป.4–ป.6'}) — แสดงเฉพาะข้อมูลผลการเข้าร่วมโครงการของตนเองเท่านั้น
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      const sheetEl = document.getElementById('project-2570-student-a4-report-sheet');
                      const studentSafeName = (currentProfile.name || 'ผู้เรียน').trim();
                      const docTitle =
                        reportDocId === 'full'
                          ? `รายงานผลการเข้าร่วมโครงการ_Coder_Kids_2570_${studentSafeName}`
                          : reportDocId === 'resources'
                          ? `รายงานการใช้แหล่งเรียนรู้ดิจิทัล_${studentSafeName}`
                          : `รายงานผล${selectedActivityMeta?.title || 'โครงการ_Coder_Kids_2570'}_${studentSafeName}`;
                      if (sheetEl) {
                        printElementInIframe(sheetEl, {
                          title: docTitle,
                          orientation: 'portrait',
                          marginMm: 12,
                          replaceInputsWithText: true,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    <span>พิมพ์รายงาน A4 ของฉัน / PDF</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {REPORT_VIEWS.map((rv) => (
                    <button
                      key={String(rv.id)}
                      type="button"
                      onClick={() => setReportDocId(rv.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        reportDocId === rv.id
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {rv.id === 'full'
                        ? 'สรุปผลของฉัน (ครบ 4 กิจกรรม)'
                        : rv.id === 'resources'
                        ? 'แหล่งเรียนรู้ดิจิทัลของฉัน'
                        : `กิจกรรมที่ ${rv.id}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Student Personal A4 Document Sheet */}
              <div
                id="project-2570-student-a4-report-sheet"
                data-print-container="true"
                className="bg-white text-slate-900 border border-slate-300 rounded-xl p-6 sm:p-10 shadow-sm max-w-[210mm] mx-auto space-y-6 print:border-0 print:shadow-none print:rounded-none print:p-0 print:max-w-none"
              >
                {/* Header */}
                <div className="text-center border-b-2 border-slate-800 pb-4 space-y-1">
                  <div className="text-xs font-semibold text-slate-600">
                    {CODER_KIDS_PROJECT_2570_META.division} · {CODER_KIDS_PROJECT_2570_META.school}
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {reportDocId === 'full'
                      ? `รายงานผลการเข้าร่วม${CODER_KIDS_PROJECT_2570_META.title} (รายบุคคล)`
                      : reportDocId === 'resources'
                      ? 'รายงานสถิติการใช้แหล่งเรียนรู้ดิจิทัลของนักเรียน (รายบุคคล)'
                      : `รายงานผลการเข้าร่วม${selectedActivityMeta?.title || ''} (รายบุคคล)`}
                  </h1>
                  <div className="text-xs sm:text-sm text-slate-700">
                    ประจำปีงบประมาณ พ.ศ. {CODER_KIDS_PROJECT_2570_META.fiscalYear} · วันที่ออกรายงาน {reportDateThai}
                  </div>
                </div>

                {/* Student Personal Identity Card */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm border border-slate-300 rounded-lg p-4">
                  <div>
                    <span className="font-bold">ชื่อ – นามสกุลผู้เรียน:</span>{' '}
                    {currentProfile.name || 'ผู้เรียน Coder Kids'}
                  </div>
                  <div>
                    <span className="font-bold">ระดับชั้น / ห้องเรียน:</span>{' '}
                    {currentProfile.grade || 'ป.4–ป.6'}
                  </div>
                  <div>
                    <span className="font-bold">สถานศึกษา:</span>{' '}
                    {currentProfile.school || CODER_KIDS_PROJECT_2570_META.school}
                  </div>
                  <div>
                    <span className="font-bold">คะแนนสะสม XP / กิจกรรมที่ผ่าน:</span>{' '}
                    <span className="tabular-nums">
                      {(currentPoints ?? 0).toLocaleString('th-TH')} แต้ม · ผ่าน {studentCompletedActivitiesCount}/4 กิจกรรม
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-bold">เกณฑ์หลักสูตรสะสม ({effectiveCurriculumGrade}):</span>{' '}
                    <span className="tabular-nums">
                      {getGradeRequirementLabel(effectiveCurriculumGrade)} · ผ่านแล้ว{' '}
                      {gradeCurriculumSummary.totalCompletedMissions}/
                      {gradeCurriculumSummary.totalRequiredMissions} ภารกิจ (
                      {gradeCurriculumSummary.overallPercent}%)
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-bold">ครูผู้รับผิดชอบโครงการ:</span>{' '}
                    {CODER_KIDS_PROJECT_2570_META.responsiblePerson}
                  </div>
                </div>

                {reportDocId === 'resources' ? (
                  /* STUDENT PERSONAL DIGITAL RESOURCE REPORT */
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">แหล่งเรียนรู้ที่เข้าใช้</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {studentResourceStats.uniqueCount} แหล่ง
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-300 text-center">
                        <div className="text-slate-600">จำนวนครั้งเข้าใช้สะสม</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {studentResourceStats.totalVisits} ครั้ง
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-300 text-center col-span-2 sm:col-span-1">
                        <div className="text-slate-600">ผลประเมินทักษะของฉัน</div>
                        <div className="text-lg font-extrabold tabular-nums">
                          {studentSkillEvalStats.count > 0
                            ? `${studentSkillEvalStats.avgPercent}% (${studentSkillEvalStats.qualityLevel})`
                            : 'รอประเมิน'}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        1. ประวัติการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของฉัน
                      </h3>
                      <table className="w-full text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 py-2 px-2 text-left">ชื่อ – นามสกุล</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-20">จำนวนครั้ง</th>
                            <th className="border border-slate-300 py-2 px-2 text-left">แหล่งเรียนรู้ดิจิทัลที่เข้าใช้</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-28">เข้าใช้ล่าสุด</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleResourceLogs.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="border border-slate-300 py-4 text-center text-slate-500">
                                ยังไม่มีบันทึกการเข้าใช้งานแหล่งเรียนรู้ดิจิทัลของฉัน
                              </td>
                            </tr>
                          ) : (
                            visibleResourceLogs.map((log, idx) => (
                              <tr key={`${log.ownerId}_${idx}`}>
                                <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                  {log.studentName} ({log.gradeRoom})
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  {log.totalVisits}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  {(log.visitedResources || [])
                                    .map((rid) => getDigitalResourceTitle(rid))
                                    .join(', ')}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center">
                                  {log.lastAccessDateText}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {visibleResourceSkillEvals.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          2. ผลการประเมินทักษะการใช้งานแหล่งเรียนรู้ดิจิทัลของฉัน ({visibleResourceSkillEvals.length} รายการ)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-left">แหล่งผู้ประเมิน</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-28">วันที่ประเมิน</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-28">คะแนน (16)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">ระดับคุณภาพ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleResourceSkillEvals.map((ev) => {
                              const sc = evaluateResourceSkillRecord(ev);
                              return (
                                <tr key={ev.id}>
                                  <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                    {ev.evaluatorRole === 'system'
                                      ? 'ระบบประเมินอัตโนมัติ'
                                      : ev.evaluatorRole === 'student'
                                      ? 'นักเรียนประเมินตนเอง'
                                      : `ครูประเมิน (${ev.evaluatorName || 'ครูผู้สอน'})`}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center">
                                    {ev.dateText}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {sc.total16}/16 ({sc.percent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                    {sc.qualityLevel}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Section 1: Student Personal 4 KPIs Achievement Table */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        1. สรุปผลการพัฒนาตามตัวชี้วัดโครงการ 4 ด้าน (เฉพาะของฉัน)
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-2 px-2.5 text-left">ตัวชี้วัดการเรียนรู้</th>
                              <th className="border border-slate-300 py-2 px-2 text-left w-44">หลักฐาน / เครื่องมือ</th>
                              <th className="border border-slate-300 py-2 px-2 text-left">ผลการปฏิบัติจริงของฉัน</th>
                              <th className="border border-slate-300 py-2 px-2 text-center w-24">สรุปผล</th>
                            </tr>
                          </thead>
                          <tbody>
                            {studentPersonalKpis.map((kpi) => (
                              <tr key={kpi.kpiNo}>
                                <td className="border border-slate-300 py-2 px-2.5 font-semibold">
                                  {kpi.title}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-[11px] text-slate-700">
                                  {kpi.tools}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-[11px] tabular-nums">
                                  {kpi.resultText}
                                </td>
                                <td className="border border-slate-300 py-2 px-2 text-center font-bold">
                                  {kpi.passed ? 'ผ่านเกณฑ์' : 'กำลังพัฒนา'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Section 2: Personal Practice Schedule Log */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        2. บันทึกการเข้าร่วมกิจกรรมและชั่วโมงฝึกปฏิบัติของฉัน (
                        {selectedActivityMeta
                          ? `กิจกรรมที่ ${selectedActivityMeta.activityNo}`
                          : `รวมปฏิบัติแล้ว ${hoursSummary.totalCompletedHours}/${hoursSummary.totalPlannedHours} ชม.`}
                        )
                      </h3>
                      <table className="w-full text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 py-2 px-2 text-center w-20">รอบ/เดือน</th>
                            <th className="border border-slate-300 py-2 px-2 text-left">หัวข้อกิจกรรม / การฝึกปฏิบัติ</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-16">ชั่วโมง</th>
                            <th className="border border-slate-300 py-2 px-2 text-center w-24">สถานะของฉัน</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedActivitySessions.map((s) => (
                            <tr key={s.id}>
                              <td className="border border-slate-300 py-1.5 px-2 text-center">
                                {s.weekLabel}
                                <div className="text-[10px] text-slate-500">{s.dateText}</div>
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2">
                                <div className="font-semibold">{s.title}</div>
                                {s.notes && <div className="text-[11px] text-slate-600">{s.notes}</div>}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                {s.hours}
                              </td>
                              <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                                {s.status === 'completed'
                                  ? 'ผ่านแล้ว'
                                  : s.status === 'in_progress'
                                  ? 'กำลังเรียน'
                                  : 'ยังไม่เริ่ม'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Section 3A: Student's Own ICT Behavior & Discussion Records */}
                    {(reportDocId === 'full' || reportDocId === 1 || reportDocId === 2) &&
                      (() => {
                        const myBehRows =
                          reportDocId === 'full'
                            ? visibleBehaviorRecords
                            : visibleBehaviorRecords.filter((b) => b.activityNo === reportDocId);
                        if (myBehRows.length === 0) return null;
                        const myBehSummary = computeBehaviorSummary(myBehRows);
                        return (
                          <div className="space-y-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              ผลการประเมินพฤติกรรม ICT และการอภิปรายของฉัน ({myBehRows.length} รายการ · เฉลี่ยร้อยละ {myBehSummary.avgPercent})
                            </h3>
                            <table className="w-full text-xs border-collapse border border-slate-300">
                              <thead>
                                <tr className="bg-slate-100 text-slate-800">
                                  <th className="border border-slate-300 py-1.5 px-2 text-left">กิจกรรม / วันที่</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-36">แหล่งผู้ประเมิน</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-20">พฤติกรรม (16)</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-20">อภิปราย (8)</th>
                                  <th className="border border-slate-300 py-1.5 px-2 text-center w-24">รวม / ระดับ</th>
                                </tr>
                              </thead>
                              <tbody>
                                {myBehRows.map((rec) => {
                                  const ev = evaluateBehaviorRecord(rec);
                                  return (
                                    <tr key={rec.id}>
                                      <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                        กิจกรรมที่ {rec.activityNo} ({rec.dateText})
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center">
                                        {rec.evaluatorRole === 'system'
                                          ? 'ระบบประเมินอัตโนมัติ'
                                          : rec.evaluatorRole === 'student'
                                          ? 'นักเรียนประเมินตนเอง'
                                          : 'ครูประเมิน'}
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                        {ev.behaviorSum16}/16
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                        {ev.discussionSum8}/8
                                      </td>
                                      <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                        {ev.totalScore24}/24 ({ev.qualityLevel})
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}

                    {/* Section 3B: Student's Own Activity 3 Coding Artifacts */}
                    {(reportDocId === 'full' || reportDocId === 3) && visibleCodingArtifacts.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          ผลการประเมินชิ้นงานการเขียนโปรแกรมเบื้องต้นของฉัน ({visibleCodingArtifacts.length} ชิ้น)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อชิ้นงาน / เครื่องมือ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">วันที่ตรวจ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-28">คะแนน (16)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">ระดับคุณภาพ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleCodingArtifacts.map((art) => {
                              const sc = evaluateCodingArtifact(art);
                              return (
                                <tr key={art.id}>
                                  <td className="border border-slate-300 py-1.5 px-2">
                                    <span className="font-semibold">{art.artifactTitle}</span> —{' '}
                                    <span className="text-slate-600">{art.tool}</span>
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center">
                                    {art.dateText}
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                    {sc.total16}/16 ({sc.percent}%)
                                  </td>
                                  <td className="border border-slate-300 py-1.5 px-2 text-center font-bold">
                                    {sc.qualityLevel}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Section 4: Student's Own Contest Projects */}
                    {(reportDocId === 'full' || reportDocId === 4) && studentOwnContestEntries.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          ผลงานโครงงานดิจิทัลของฉันในกิจกรรม “สุดยอดนักสร้างสรรค์ดิจิทัล” ({studentOwnContestEntries.length} ชิ้น)
                        </h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="border border-slate-300 py-1.5 px-2 text-left">ชื่อโครงงาน / เครื่องมือ</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-left w-36">สถานะ / รางวัล</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">Rubric (16)</th>
                              <th className="border border-slate-300 py-1.5 px-2 text-center w-24">คะแนนรวม</th>
                            </tr>
                          </thead>
                          <tbody>
                            {studentOwnContestEntries.map((c) => (
                              <tr key={c.project.id}>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  <span className="font-semibold">{c.project.title}</span> —{' '}
                                  <span className="text-slate-600">{c.project.tool}</span>
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                                  {c.isJudged ? c.awardTier : 'รอครูประเมิน Rubric'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center tabular-nums">
                                  {c.isJudged ? `${c.rubricTotal16}/16` : '—'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-bold tabular-nums">
                                  {c.isJudged ? c.finalScore100.toFixed(1) : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Section 5: Student's Own Satisfaction Survey Status */}
                    {reportDocId === 'full' && (
                      <div className="space-y-1.5 border border-slate-300 rounded-lg p-3.5 text-xs">
                        <div className="font-extrabold text-slate-900">
                          สถานะการทำแบบสอบถามและสะท้อนความคิดเห็นของฉัน
                        </div>
                        {myOwnSurvey ? (
                          <div className="text-slate-700 space-y-0.5 tabular-nums">
                            <div>
                              ส่งแบบสอบถามเรียบร้อยแล้ว
                              {myOwnSurvey.createdAtIso
                                ? `เมื่อ ${new Date(myOwnSurvey.createdAtIso).toLocaleDateString('th-TH', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: '2-digit',
                                  })}`
                                : ''}{' '}
                              · กิจกรรมที่ชื่นชอบ: กิจกรรมที่ {myOwnSurvey.favoriteActivity}
                            </div>
                            <div>
                              ความพึงพอใจโดยรวม {myOwnSurvey.q5Overall}/5 · ทักษะสืบค้นและนำเสนอ{' '}
                              {myOwnSurvey.q6SearchPresent ?? myOwnSurvey.q4ToolsMedia}/5 · แหล่งเรียนรู้ดิจิทัล{' '}
                              {myOwnSurvey.q7DigitalResources ?? myOwnSurvey.q4ToolsMedia}/5
                            </div>
                            {myOwnSurvey.suggestion && (
                              <div className="text-slate-600">ข้อเสนอแนะของฉัน: “{myOwnSurvey.suggestion}”</div>
                            )}
                          </div>
                        ) : (
                          <div className="text-slate-500">
                            ยังไม่ได้ทำแบบสอบถาม (สามารถทำแบบสอบถามได้ที่แท็บ “4. แบบสอบถาม &amp; สืบค้น”)
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Student Personal Report Signatories (Learner & Responsible Teacher) */}
                <div className="pt-6 border-t border-slate-300 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center">
                    <div className="space-y-1">
                      <div>ลงชื่อ........................................ผู้เรียน</div>
                      <div className="font-bold">( {currentProfile.name || 'ผู้เรียน Coder Kids'} )</div>
                      <div className="text-slate-600">
                        นักเรียนชั้น {currentProfile.grade || 'ป.4–ป.6'} {currentProfile.school || CODER_KIDS_PROJECT_2570_META.school}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div>ลงชื่อ........................................ครูผู้รับผิดชอบโครงการ</div>
                      <div className="font-bold">( นายนุสรณ์ อ่อนทอง )</div>
                      <div className="text-slate-600">ครู{CODER_KIDS_PROJECT_2570_META.school}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
