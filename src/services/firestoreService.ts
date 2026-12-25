import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  UserProfile,
  LeaderboardEntry,
  TodayLearningGoal,
  VirtualClassroomRoom,
  ClassroomAssignment,
  ClassScheduleItem,
  DigitalLessonMaterial,
  ClassroomPost,
  ShowcaseProject,
  ShowcaseRubricEvaluation,
  ProjectStage,
} from '../types/index.ts';
import type { EditorNode } from '../components/Module2Thinking/flowchartUtils.ts';
import { KNOWN_ADMIN_EMAILS } from './googleSheetsService.ts';
import { sortParticipantsByScoreDesc } from '../utils/liveScoreboardSort.ts';
import {
  isValidVirtualRoomCode,
  normalizeVirtualRoomCode,
  type VirtualClassroomSubmissionRecord,
} from '../utils/virtualClassroomSync.ts';
import { sanitizeStudentNickname } from '../utils/studentSearchUtils.ts';
import { getDefaultShowcaseThumbnail } from '../utils/showcaseThumbnails.ts';
import { buildShowcaseRubricEvaluation } from '../utils/showcaseProjectSync.ts';
import {
  isPhpBackendMode,
  isPhpAuthenticated,
  getCurrentPhpUser,
  phpTestConnection,
  phpSyncUserProfile,
  phpSaveFlowchart,
  phpListUserFlowcharts,
  phpPublishShowcaseProject,
  phpSubscribeShowcaseProjects,
  phpUpdateShowcaseProject,
  phpDeleteShowcaseProject,
  phpLikeShowcaseProject,
  phpGradeShowcaseProjectRubric,
  phpSubmitHomework,
  phpListHomework,
  phpGradeHomework,
  phpSaveStudioProject,
  phpListStudioProjects,
  phpDeleteStudioProject,
  phpCreateOrUpdateVirtualClassroom,
  phpGetVirtualClassroom,
  phpListVirtualClassrooms,
  phpSubscribeVirtualClassrooms,
  phpJoinVirtualClassroomMember,
  phpRemoveVirtualClassroomMember,
  phpSubscribeVirtualClassroomMembers,
  phpCreateVirtualClassroomAssignment,
  phpSubscribeVirtualClassroomAssignments,
  phpListVirtualClassroomAssignments,
  phpSubmitVirtualClassroomHomework,
  phpGradeVirtualClassroomSubmission,
  phpSubscribeVirtualClassroomSubmissions,
  phpCreateVirtualClassroomSchedule,
  phpSubscribeVirtualClassroomSchedules,
  phpCreateVirtualClassroomMaterial,
  phpDeleteVirtualClassroomMaterial,
  phpIncrementVirtualClassroomMaterialDownload,
  phpSubscribeVirtualClassroomMaterials,
  phpCreateVirtualClassroomPost,
  phpLikeVirtualClassroomPost,
  phpSubscribeVirtualClassroomPosts,
  phpLoadUserState,
  phpSaveUserProgress,
  phpUpsertPublicLeaderboard,
  phpListPublicLeaderboard,
  phpSubscribePublicLeaderboard,
  phpListAllStudentsTelemetry,
  phpLoadBattlePoints,
  phpSaveBattlePoints,
  phpSaveExamAttempt,
  phpListExamHistory,
  phpCreateOrUpdateLiveRoom,
  phpGetLiveRoom,
  phpSubscribeLiveRoom,
  phpJoinOrUpdateLiveParticipant,
  phpListLiveParticipants,
  phpSubscribeLiveParticipants,
  phpClearLiveRoomParticipants,
  phpCloseLiveRoom,
  phpListBattleQuestions,
  phpSaveBattleQuestion,
  phpDeleteBattleQuestion,
  phpCreateOrUpdateTeamBattleRoom,
  phpGetTeamBattleRoom,
  phpSubscribeTeamBattleRoom,
  phpJoinTeamBattleParticipant,
  phpSubscribeTeamBattleParticipants,
  phpSendTeamBattleBuzz,
  phpSubscribeTeamBattleBuzzes,
  phpClearTeamBattleBuzzes,
  phpRecordClassroomAttendance,
  phpListClassroomAttendance,
  phpSavePorPor5Records,
  phpListPorPor5Records,
  phpSaveProject2570Record,
  phpListProject2570Records,
  phpDeleteProject2570Record,
  phpSaveProject2570Survey,
  phpListProject2570Surveys,
  phpDeleteProject2570Survey,
  phpSaveProject2570BehaviorEval,
  phpListProject2570BehaviorEvals,
  phpDeleteProject2570BehaviorEval,
  phpSaveProject2570ResourceLog,
  phpListProject2570ResourceLogs,
  phpResetLiveRoomScores,
  phpHasParticipantJoinedLiveRoom,
  phpRemoveUnstartedLiveParticipant,
  phpGetBattleQuestionById,
  phpRemoveUnstartedTeamParticipant,
  phpSaveClassroomPolicy,
  phpSubscribeClassroomPolicy,
  phpSaveVirtualClassroomPollVote,
  phpSubscribeVirtualClassroomPollVotes,
} from './phpBackendClient.ts';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const firebaseAuth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth.currentUser?.uid,
      email: firebaseAuth.currentUser?.email,
      emailVerified: firebaseAuth.currentUser?.emailVerified,
      isAnonymous: firebaseAuth.currentUser?.isAnonymous,
      tenantId: firebaseAuth.currentUser?.tenantId,
      providerInfo:
        firebaseAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpTestConnection();
  }
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // PERMISSION_DENIED on /test/connection still confirms live server connectivity
    return true;
  }
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value.trim() : fallback;
  return s.slice(0, maxLen);
}

function isSafeUid(uid: string | undefined | null): uid is string {
  return Boolean(uid && /^[a-zA-Z0-9_-]{1,128}$/.test(uid));
}

export function isCloudFirestoreReadyForUser(): boolean {
  if (isPhpBackendMode()) {
    return isPhpAuthenticated();
  }
  const user = firebaseAuth.currentUser;
  return Boolean(user && user.emailVerified && isSafeUid(user.uid));
}

export async function syncUserProfileToFirestore(
  profile: UserProfile,
  points: number,
  completedModulesCount: number
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSyncUserProfile(profile, points, completedModulesCount);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }

  const publicPath = `users/${user.uid}/public/profile`;
  const privatePath = `users/${user.uid}/private/info`;

  try {
    const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
    const existingPublic = await getDoc(publicRef);

    const safePoints = Math.max(0, Math.min(1_000_000, Math.round(points || 0)));
    const safeCompleted = Math.max(0, Math.min(20, Math.round(completedModulesCount || 0)));
    const safeStreak = Math.max(0, Math.min(3650, Math.round(profile.streakDays || 1)));
    const safeLevel =
      profile.codingLevel === 'Advanced' || profile.codingLevel === 'Intermediate'
        ? profile.codingLevel
        : 'Beginner';

    const publicPayload: Record<string, unknown> = {
      uid: user.uid,
      displayName: clampStr(profile.name, 120, 'ผู้เรียน Coder Kids') || 'ผู้เรียน Coder Kids',
      nickname: clampStr(sanitizeStudentNickname(profile.name, profile.nickname), 60, ''),
      avatarEmoji: clampStr(profile.avatarEmoji, 16, '🐱') || '🐱',
      grade: clampStr(profile.grade, 60, 'ป.4/1') || 'ป.4/1',
      school: clampStr(profile.school, 120, 'โรงเรียนอนุบาลนราธิวาส') || 'โรงเรียนอนุบาลนราธิวาส',
      points: existingPublic.exists() ? safePoints : Math.min(1000, safePoints),
      codingLevel: safeLevel,
      selectedTitle: clampStr(profile.selectedTitle, 100, 'นักประดิษฐ์รุ่นเยาว์'),
      streakDays: safeStreak,
      completedModulesCount: safeCompleted,
      ...(profile.avatarId ? { avatarId: clampStr(profile.avatarId, 64, '') } : {}),
      ...(profile.themeColor ? { themeColor: clampStr(profile.themeColor, 32, '') } : {}),
      ...(profile.enrolledClassroomCode
        ? { enrolledClassroomCode: clampStr(profile.enrolledClassroomCode, 20, '') }
        : {}),
      updatedAt: serverTimestamp(),
      ...(existingPublic.exists()
        ? { createdAt: existingPublic.data()?.createdAt || serverTimestamp() }
        : { createdAt: serverTimestamp() }),
    };

    await setDoc(publicRef, publicPayload, { merge: false });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      publicPath
    );
  }

  try {
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const existingPrivate = await getDoc(privateRef);
    const emailLower = (user.email || '').trim().toLowerCase();
    const isAdminEmail = KNOWN_ADMIN_EMAILS.some((e) => e.toLowerCase() === emailLower);

    const privatePayload: Record<string, unknown> = {
      uid: user.uid,
      studentId: clampStr(profile.studentId, 64, ''),
      contactEmail: clampStr(profile.contactEmail || user.email || '', 160, ''),
      bio: clampStr(profile.bio, 400, ''),
      motto: clampStr(profile.motto, 200, ''),
      role: existingPrivate.exists()
        ? existingPrivate.data()?.role || 'student'
        : isAdminEmail
        ? 'student' // Initial creation always obeys 'student' role rule unless promoted by admin
        : 'student',
      updatedAt: serverTimestamp(),
      ...(existingPrivate.exists()
        ? { createdAt: existingPrivate.data()?.createdAt || serverTimestamp() }
        : { createdAt: serverTimestamp() }),
    };

    await setDoc(privateRef, privatePayload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function saveFlowchartToFirestore(params: {
  flowchartId?: string;
  title: string;
  missionId?: string;
  templateId?: string | null;
  displayMode: 'visual' | 'text';
  snapToGrid: boolean;
  nodes: EditorNode[];
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpSaveFlowchart({
      id: params.flowchartId,
      title: params.title,
      missionId: params.missionId,
      templateId: params.templateId || undefined,
      displayMode: params.displayMode,
      snapToGrid: params.snapToGrid,
      nodes: params.nodes,
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }
  if (!Array.isArray(params.nodes) || params.nodes.length === 0) return null;

  const docId =
    params.flowchartId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.flowchartId)
      ? params.flowchartId
      : `fc_${Date.now()}`;
  const path = `users/${user.uid}/flowcharts/${docId}`;

  try {
    const ref = doc(db, 'users', user.uid, 'flowcharts', docId);
    const snap = await getDoc(ref);
    const sanitizedNodes = params.nodes.slice(0, 100).map((n) => ({
      uid: clampStr(n.uid, 64, 'node'),
      kind: n.kind,
      label: clampStr(n.label, 200, ''),
      x: typeof n.x === 'number' && Number.isFinite(n.x) ? Math.round(n.x) : 192,
      y: typeof n.y === 'number' && Number.isFinite(n.y) ? Math.round(n.y) : 24,
      ...(n.kind === 'decision'
        ? {
            trueAction: clampStr(n.trueAction, 200, ''),
            falseAction: clampStr(n.falseAction, 200, ''),
          }
        : {}),
    }));

    await setDoc(ref, {
      ownerId: user.uid,
      title: clampStr(params.title, 140, 'ผังงานของฉัน') || 'ผังงานของฉัน',
      ...(params.missionId ? { missionId: clampStr(params.missionId, 64, 'mission_free') } : {}),
      ...(params.templateId ? { templateId: clampStr(params.templateId, 64, '') } : {}),
      displayMode: params.displayMode === 'text' ? 'text' : 'visual',
      snapToGrid: Boolean(params.snapToGrid),
      nodes: sanitizedNodes,
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserFlowchartsFromFirestore(): Promise<
  Array<{
    id: string;
    title: string;
    displayMode: 'visual' | 'text';
    snapToGrid: boolean;
    nodes: EditorNode[];
  }>
> {
  if (isPhpBackendMode()) {
    return phpListUserFlowcharts();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }
  const path = `users/${user.uid}/flowcharts`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'flowcharts'),
      where('ownerId', '==', user.uid),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'ผังงาน'),
        displayMode: data.displayMode === 'text' ? 'text' : 'visual',
        snapToGrid: Boolean(data.snapToGrid),
        nodes: Array.isArray(data.nodes) ? (data.nodes as EditorNode[]) : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

const ALLOWED_SHOWCASE_TOOLS: ReadonlyArray<ShowcaseProject['tool']> = [
  'Scratch',
  'Micro:bit',
  'Scratch & Micro:bit',
  'Python',
  'IoT',
];

const ALLOWED_SHOWCASE_STAGES: ReadonlyArray<ProjectStage> = ['idea', 'draft', 'review', 'final'];

function mapToolToFirestoreCategory(
  tool?: ShowcaseProject['tool'],
  fallback?: 'Scratch' | 'Micro:bit' | 'Python' | 'Flowchart'
): 'Scratch' | 'Micro:bit' | 'Python' | 'Flowchart' {
  if (tool === 'Python') return 'Python';
  if (tool === 'Micro:bit' || tool === 'IoT') return 'Micro:bit';
  if (tool === 'Scratch' || tool === 'Scratch & Micro:bit') return 'Scratch';
  return fallback || 'Scratch';
}

function sanitizeShowcaseTags(tags?: readonly string[]): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((t) => clampStr(t, 40, ''))
    .filter(Boolean)
    .slice(0, 12);
}

function mapCloudShowcaseDocToProject(docId: string, data: Record<string, unknown>): ShowcaseProject {
  const rawTool = String(data.tool || '');
  const rawCategory = String(data.category || 'Scratch');
  const tool: ShowcaseProject['tool'] = (ALLOWED_SHOWCASE_TOOLS as readonly string[]).includes(rawTool)
    ? (rawTool as ShowcaseProject['tool'])
    : rawCategory === 'Python'
    ? 'Python'
    : rawCategory === 'Micro:bit'
    ? 'Micro:bit'
    : 'Scratch';
  const rawStage = String(data.stage || 'final');
  const stage: ProjectStage = (ALLOWED_SHOWCASE_STAGES as readonly string[]).includes(rawStage)
    ? (rawStage as ProjectStage)
    : 'final';
  const defaultThumbnail = getDefaultShowcaseThumbnail(tool);
  const rawRubric =
    data.rubricEvaluation && typeof data.rubricEvaluation === 'object'
      ? (data.rubricEvaluation as Record<string, unknown>)
      : null;
  const rubricEvaluation: ShowcaseRubricEvaluation | undefined =
    rawRubric &&
    typeof rawRubric.computationalThinking === 'number' &&
    typeof rawRubric.codingQuality === 'number' &&
    typeof rawRubric.creativityImpact === 'number' &&
    typeof rawRubric.presentationEthics === 'number'
      ? buildShowcaseRubricEvaluation({
          computationalThinking: rawRubric.computationalThinking,
          codingQuality: rawRubric.codingQuality,
          creativityImpact: rawRubric.creativityImpact,
          presentationEthics: rawRubric.presentationEthics,
          teacherFeedback:
            typeof rawRubric.teacherFeedback === 'string' ? rawRubric.teacherFeedback : undefined,
          gradedByName:
            typeof rawRubric.gradedByName === 'string' ? rawRubric.gradedByName : 'คุณครูผู้สอน',
          gradedAt: typeof rawRubric.gradedAt === 'string' ? rawRubric.gradedAt : undefined,
        })
      : undefined;

  return {
    id: docId,
    cloudId: docId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    title: String(data.title || 'โครงงานของฉัน'),
    studentName: String(data.authorName || 'นักเรียน Coder Kids'),
    grade: String(data.grade || 'ป.5'),
    tool,
    category:
      tool === 'Python'
        ? 'Python'
        : tool === 'IoT'
        ? 'IoT'
        : tool === 'Micro:bit'
        ? 'Micro:bit'
        : 'Scratch',
    description: String(data.description || ''),
    thumbnailUrl: defaultThumbnail,
    ...(typeof data.projectUrl === 'string' && data.projectUrl.trim()
      ? { projectUrl: data.projectUrl.trim() }
      : {}),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 12)
      : [],
    likes: typeof data.likesCount === 'number' && Number.isFinite(data.likesCount) ? Math.max(0, Math.round(data.likesCount)) : 0,
    codeHighlights: typeof data.codeHighlights === 'string' ? data.codeHighlights : '',
    reflectionNote: typeof data.reflectionNote === 'string' ? data.reflectionNote : '',
    featured: true,
    stage,
    ...(rubricEvaluation ? { rubricEvaluation } : {}),
  };
}

export async function publishShowcaseProjectToFirestore(params: {
  projectId?: string;
  authorName: string;
  authorAvatar?: string;
  grade?: string;
  category: 'Scratch' | 'Micro:bit' | 'Python' | 'Flowchart';
  tool?: ShowcaseProject['tool'];
  title: string;
  description: string;
  codeHighlights?: string;
  reflectionNote?: string;
  tags?: string[];
  stage?: ProjectStage;
  projectUrl?: string;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpPublishShowcaseProject({
      title: params.title,
      description: params.description,
      tool: params.tool || (params.category === 'Flowchart' ? 'Scratch' : params.category),
      category: params.category,
      grade: params.grade || 'ป.5',
      authorName: params.authorName,
      authorAvatar: params.authorAvatar,
      codeHighlights: params.codeHighlights,
      reflectionNote: params.reflectionNote,
      tags: params.tags,
      stage: params.stage,
      projectUrl: params.projectUrl,
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }
  const safeDocId =
    params.projectId && isSafeUid(params.projectId) ? params.projectId : undefined;
  const path = safeDocId ? `showcaseProjects/${safeDocId}` : 'showcaseProjects';
  const payload: Record<string, unknown> = {
    ownerId: user.uid,
    authorName: clampStr(params.authorName, 120, 'นักเรียน Coder Kids') || 'นักเรียน Coder Kids',
    authorAvatar: clampStr(params.authorAvatar, 16, '🐱'),
    grade: clampStr(params.grade, 40, 'ป.5'),
    category: mapToolToFirestoreCategory(params.tool, params.category),
    title: clampStr(params.title, 140, 'โครงงานของฉัน') || 'โครงงานของฉัน',
    description: clampStr(params.description, 1000, 'โครงงานวิทยาการคำนวณ') || 'โครงงานวิทยาการคำนวณ',
    projectUrl: clampStr(params.projectUrl, 400, ''),
    likesCount: 0,
    status: 'published',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.tool && (ALLOWED_SHOWCASE_TOOLS as readonly string[]).includes(params.tool)) {
    payload.tool = params.tool;
  }
  const cleanCode = clampStr(params.codeHighlights, 1500, '');
  if (cleanCode) payload.codeHighlights = cleanCode;
  const cleanReflection = clampStr(params.reflectionNote, 1000, '');
  if (cleanReflection) payload.reflectionNote = cleanReflection;
  const cleanTags = sanitizeShowcaseTags(params.tags);
  if (cleanTags.length > 0) payload.tags = cleanTags;
  if (params.stage && (ALLOWED_SHOWCASE_STAGES as readonly string[]).includes(params.stage)) {
    payload.stage = params.stage;
  }

  try {
    if (safeDocId) {
      await setDoc(doc(db, 'showcaseProjects', safeDocId), payload, { merge: false });
      return safeDocId;
    }
    const docRef = await addDoc(collection(db, 'showcaseProjects'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeShowcaseProjectsFromFirestore(
  onUpdate: (projects: ShowcaseProject[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeShowcaseProjects(onUpdate);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return () => {};
  }

  const path = 'showcaseProjects';
  const q = query(
    collection(db, 'showcaseProjects'),
    where('status', '==', 'published'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: Array<{ project: ShowcaseProject; sortMs: number }> = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const tsObj = (data.updatedAt || data.createdAt) as { toDate?: () => Date } | undefined;
        const sortMs = tsObj?.toDate?.()?.getTime?.() || 0;
        return {
          project: mapCloudShowcaseDocToProject(d.id, data),
          sortMs,
        };
      });
      items.sort((a, b) => b.sortMs - a.sortMs);
      onUpdate(items.map((item) => item.project));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function updateShowcaseProjectInFirestore(
  projectId: string,
  params: {
    authorName?: string;
    grade?: string;
    tool?: ShowcaseProject['tool'];
    title?: string;
    description?: string;
    codeHighlights?: string;
    reflectionNote?: string;
    tags?: string[];
    stage?: ProjectStage;
    projectUrl?: string;
  }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpUpdateShowcaseProject(projectId, params);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid) || !isSafeUid(projectId)) {
    return false;
  }

  const path = `showcaseProjects/${projectId}`;
  try {
    const ref = doc(db, 'showcaseProjects', projectId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;

    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.authorName !== undefined) {
      patch.authorName = clampStr(params.authorName, 120, 'นักเรียน Coder Kids') || 'นักเรียน Coder Kids';
    }
    if (params.grade !== undefined) {
      patch.grade = clampStr(params.grade, 40, 'ป.5');
    }
    if (params.tool !== undefined && (ALLOWED_SHOWCASE_TOOLS as readonly string[]).includes(params.tool)) {
      patch.tool = params.tool;
      patch.category = mapToolToFirestoreCategory(params.tool);
    }
    if (params.title !== undefined) {
      patch.title = clampStr(params.title, 140, 'โครงงานของฉัน') || 'โครงงานของฉัน';
    }
    if (params.description !== undefined) {
      patch.description = clampStr(params.description, 1000, 'โครงงานวิทยาการคำนวณ') || 'โครงงานวิทยาการคำนวณ';
    }
    if (params.codeHighlights !== undefined) {
      patch.codeHighlights = clampStr(params.codeHighlights, 1500, '');
    }
    if (params.reflectionNote !== undefined) {
      patch.reflectionNote = clampStr(params.reflectionNote, 1000, '');
    }
    if (params.tags !== undefined) {
      patch.tags = sanitizeShowcaseTags(params.tags);
    }
    if (params.stage !== undefined && (ALLOWED_SHOWCASE_STAGES as readonly string[]).includes(params.stage)) {
      patch.stage = params.stage;
    }
    if (params.projectUrl !== undefined) {
      patch.projectUrl = clampStr(params.projectUrl, 400, '');
    }

    await updateDoc(ref, patch);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShowcaseProjectInFirestore(projectId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteShowcaseProject(projectId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid) || !isSafeUid(projectId)) {
    return false;
  }

  const path = `showcaseProjects/${projectId}`;
  try {
    const ref = doc(db, 'showcaseProjects', projectId);
    await deleteDoc(ref);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementShowcaseProjectLikeInFirestore(projectId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpLikeShowcaseProject(projectId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid) || !isSafeUid(projectId)) {
    return false;
  }

  const path = `showcaseProjects/${projectId}`;
  try {
    const ref = doc(db, 'showcaseProjects', projectId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const currentLikes = Number(snap.data()?.likesCount) || 0;
    await updateDoc(ref, {
      likesCount: Math.min(1000000, Math.max(0, Math.round(currentLikes)) + 1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function gradeShowcaseProjectRubricInFirestore(
  projectId: string,
  evaluation: ShowcaseRubricEvaluation
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const res = await phpGradeShowcaseProjectRubric(projectId, buildShowcaseRubricEvaluation(evaluation));
    return Boolean(res);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid) || !isSafeUid(projectId)) {
    return false;
  }

  const normalized = buildShowcaseRubricEvaluation(evaluation);
  const path = `showcaseProjects/${projectId}`;
  try {
    const ref = doc(db, 'showcaseProjects', projectId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;

    await updateDoc(ref, {
      rubricEvaluation: normalized,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Homework Submissions Cloud Persistence (/homeworkSubmissions/{submissionId})
// ---------------------------------------------------------------------------
export interface CloudHomeworkRecord {
  id: string;
  ownerId: string;
  studentName: string;
  studentClass: string;
  topic: string;
  title: string;
  projectUrl: string;
  reflection: string;
  submittedAt: string;
  status: 'pending' | 'graded';
  gradeScore?: number;
  teacherFeedback?: string;
}

export async function submitHomeworkToFirestore(params: {
  submissionId?: string;
  studentName: string;
  studentClass: string;
  topic: string;
  title: string;
  projectUrl?: string;
  reflection: string;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpSubmitHomework(params);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const docId =
    params.submissionId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.submissionId)
      ? params.submissionId
      : `hw_${Date.now()}`;
  const path = `homeworkSubmissions/${docId}`;

  try {
    const ref = doc(db, 'homeworkSubmissions', docId);
    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      studentName: clampStr(params.studentName, 120, 'นักเรียน Coder Kids') || 'นักเรียน Coder Kids',
      studentClass: clampStr(params.studentClass, 60, 'ป.4/1') || 'ป.4/1',
      topic: clampStr(params.topic, 200, 'ใบงานวิทยาการคำนวณ') || 'ใบงานวิทยาการคำนวณ',
      title: clampStr(params.title, 160, 'ผลงานของฉัน') || 'ผลงานของฉัน',
      reflection: clampStr(params.reflection, 1000, ''),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanUrl = clampStr(params.projectUrl, 400, '');
    if (cleanUrl) {
      payload.projectUrl = cleanUrl;
    }

    await setDoc(ref, payload, { merge: false });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listHomeworkFromFirestore(
  isTeacherRole: boolean
): Promise<CloudHomeworkRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListHomework();
    return rows.map((r) => ({
      id: String(r.id),
      ownerId: String(r.ownerId || ''),
      studentName: String(r.studentName || 'นักเรียน'),
      studentClass: String(r.studentClass || 'ป.4/1'),
      topic: String(r.topic || ''),
      title: String(r.title || ''),
      projectUrl: String(r.projectUrl || ''),
      reflection: String(r.reflection || ''),
      submittedAt: String(r.createdAt || ''),
      status: r.status === 'graded' ? 'graded' : 'pending',
      ...(typeof r.gradeScore === 'number' ? { gradeScore: r.gradeScore } : {}),
      ...(typeof r.teacherFeedback === 'string' ? { teacherFeedback: r.teacherFeedback } : {}),
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }

  const path = 'homeworkSubmissions';
  try {
    const emailLower = (user.email || '').trim().toLowerCase();
    const isVerifiedAdminEmail = KNOWN_ADMIN_EMAILS.some((e) => e.toLowerCase() === emailLower);
    const canQueryAll = isTeacherRole && isVerifiedAdminEmail;

    const q = canQueryAll
      ? query(collection(db, 'homeworkSubmissions'), limit(50))
      : query(
          collection(db, 'homeworkSubmissions'),
          where('ownerId', '==', user.uid),
          limit(50)
        );

    const snap = await getDocs(q);
    const records: Array<CloudHomeworkRecord & { _sortMs: number }> = snap.docs.map((d) => {
      const data = d.data();
      const ts = data.updatedAt?.toDate?.() || data.createdAt?.toDate?.() || new Date();
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        studentName: String(data.studentName || 'นักเรียน'),
        studentClass: String(data.studentClass || 'ป.4/1'),
        topic: String(data.topic || ''),
        title: String(data.title || ''),
        projectUrl: String(data.projectUrl || ''),
        reflection: String(data.reflection || ''),
        submittedAt: ts.toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
        status: data.status === 'graded' ? 'graded' : 'pending',
        ...(typeof data.gradeScore === 'number' ? { gradeScore: data.gradeScore } : {}),
        ...(typeof data.teacherFeedback === 'string' ? { teacherFeedback: data.teacherFeedback } : {}),
        _sortMs: ts.getTime(),
      };
    });

    records.sort((a, b) => b._sortMs - a._sortMs);
    return records.map(({ _sortMs, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function gradeHomeworkInFirestore(params: {
  submissionId: string;
  gradeScore: number;
  teacherFeedback: string;
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpGradeHomework({
      homeworkId: params.submissionId,
      gradeScore: params.gradeScore,
      teacherFeedback: params.teacherFeedback,
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(params.submissionId)) {
    return false;
  }

  const path = `homeworkSubmissions/${params.submissionId}`;
  try {
    const ref = doc(db, 'homeworkSubmissions', params.submissionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const existing = snap.data();

    const safeScore = Math.max(1, Math.min(5, Math.round(params.gradeScore || 5)));
    const payload: Record<string, unknown> = {
      ownerId: existing.ownerId,
      studentName: existing.studentName,
      studentClass: existing.studentClass,
      topic: existing.topic,
      title: existing.title,
      ...(existing.projectUrl ? { projectUrl: existing.projectUrl } : {}),
      reflection: existing.reflection || '',
      status: 'graded',
      gradeScore: safeScore,
      teacherFeedback:
        clampStr(params.teacherFeedback, 600, 'ผลงานยอดเยี่ยมมากครับ! พัฒนาต่อไปนะครับ 🌟') ||
        'ผลงานยอดเยี่ยมมากครับ! พัฒนาต่อไปนะครับ 🌟',
      createdAt: existing.createdAt,
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Cloud Studio Projects (/users/{userId}/studioProjects/{studioProjectId})
// ---------------------------------------------------------------------------
export interface CloudStudioProjectRecord {
  id: string;
  studioType: 'scratch' | 'microbit' | 'python';
  title: string;
  presetId?: string;
  codeContent: string;
  blocksJson?: string;
  updatedAtLabel: string;
  source: 'cloud' | 'local';
}

export async function saveStudioProjectToFirestore(params: {
  projectId?: string;
  studioType: 'scratch' | 'microbit' | 'python';
  title: string;
  presetId?: string;
  codeContent: string;
  blocksJson?: string;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpSaveStudioProject({
      id: params.projectId,
      studioType: params.studioType,
      title: params.title,
      presetId: params.presetId,
      codeContent: params.codeContent,
      blocksJson: params.blocksJson,
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const docId =
    params.projectId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.projectId)
      ? params.projectId
      : `sp_${params.studioType}_${Date.now()}`;
  const path = `users/${user.uid}/studioProjects/${docId}`;

  try {
    const ref = doc(db, 'users', user.uid, 'studioProjects', docId);
    const snap = await getDoc(ref);

    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      studioType: params.studioType,
      title: clampStr(params.title, 140, 'โปรเจกต์ของฉัน') || 'โปรเจกต์ของฉัน',
      codeContent: clampStr(params.codeContent, 20000, '# Coder Kids Project') || '# Coder Kids Project',
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.presetId) {
      payload.presetId = clampStr(params.presetId, 64, '');
    }
    if (params.blocksJson) {
      payload.blocksJson = clampStr(params.blocksJson, 30000, '');
    }

    await setDoc(ref, payload, { merge: false });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listStudioProjectsFromFirestore(
  studioType?: 'scratch' | 'microbit' | 'python'
): Promise<CloudStudioProjectRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListStudioProjects(studioType);
    return rows.map((r) => ({
      id: String(r.id),
      studioType: r.studioType,
      title: String(r.title || 'โปรเจกต์ของฉัน'),
      ...(r.presetId ? { presetId: String(r.presetId) } : {}),
      codeContent: String(r.codeContent || ''),
      ...(r.blocksJson ? { blocksJson: String(r.blocksJson) } : {}),
      updatedAtLabel: String(r.updatedAt || ''),
      source: 'cloud' as const,
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }

  const path = `users/${user.uid}/studioProjects`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'studioProjects'),
      where('ownerId', '==', user.uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items: Array<CloudStudioProjectRecord & { _sortMs: number }> = snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.updatedAt?.toDate?.() || data.createdAt?.toDate?.() || new Date();
        const typeVal =
          data.studioType === 'microbit' || data.studioType === 'python'
            ? data.studioType
            : 'scratch';
        return {
          id: d.id,
          studioType: typeVal as 'scratch' | 'microbit' | 'python',
          title: String(data.title || 'โปรเจกต์ของฉัน'),
          ...(data.presetId ? { presetId: String(data.presetId) } : {}),
          codeContent: String(data.codeContent || ''),
          ...(data.blocksJson ? { blocksJson: String(data.blocksJson) } : {}),
          updatedAtLabel: ts.toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
          source: 'cloud' as const,
          _sortMs: ts.getTime(),
        };
      })
      .filter((item) => (!studioType ? true : item.studioType === studioType));

    items.sort((a, b) => b._sortMs - a._sortMs);
    return items.map(({ _sortMs, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteStudioProjectFromFirestore(projectId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteStudioProject(projectId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)) {
    return false;
  }
  const path = `users/${user.uid}/studioProjects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'studioProjects', projectId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Live Classroom Quiz Rooms (/liveRooms/{roomCode} & /participants/{uid})
// ---------------------------------------------------------------------------
export interface LiveRoomFinalWinner {
  rank: 1 | 2 | 3;
  userId: string;
  displayName: string;
  avatar: string;
  score: number;
  streak: number;
  xpReward: number;
}

export interface LiveQuizRoomRecord {
  roomCode: string;
  hostUid: string;
  hostName: string;
  title: string;
  stage: 'lobby' | 'question' | 'reveal' | 'podium';
  currentQuestionIndex: number;
  status: 'active' | 'closed';
  platformSet?: 'Scratch' | 'Micro:bit' | 'mixed';
  difficulty?: 'all' | 'easy' | 'medium' | 'hard';
  questionCount?: number;
  questionIds?: string[];
  totalParticipants?: number;
  finalTopWinners?: LiveRoomFinalWinner[];
}

export interface LiveQuizParticipantRecord {
  roomCode: string;
  userId: string;
  displayName: string;
  avatar: string;
  score: number;
  streak: number;
  lastAnswerIndex: number;
  hasAnsweredFirstQuestion?: boolean;
  updatedAtMs?: number;
}

export async function createOrUpdateLiveRoomInFirestore(params: {
  roomCode: string;
  hostName: string;
  title?: string;
  stage: 'lobby' | 'question' | 'reveal' | 'podium';
  currentQuestionIndex: number;
  status?: 'active' | 'closed';
  platformSet?: 'Scratch' | 'Micro:bit' | 'mixed';
  difficulty?: 'all' | 'easy' | 'medium' | 'hard';
  questionCount?: number;
  questionIds?: string[];
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpCreateOrUpdateLiveRoom(params as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = clampStr(params.roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return false;
  }

  const path = `liveRooms/${cleanCode}`;
  try {
    const ref = doc(db, 'liveRooms', cleanCode);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }

    const mutablePayload: Record<string, unknown> = {
      hostName: clampStr(params.hostName, 120, 'คุณครู') || 'คุณครู',
      title: clampStr(params.title, 140, 'Live Quiz Battle ว 4.2') || 'Live Quiz Battle ว 4.2',
      stage: params.stage,
      currentQuestionIndex: Math.max(0, Math.min(50, Math.round(params.currentQuestionIndex || 0))),
      status: params.status === 'closed' ? 'closed' : 'active',
      updatedAt: serverTimestamp(),
    };

    if (
      params.platformSet === 'Scratch' ||
      params.platformSet === 'Micro:bit' ||
      params.platformSet === 'mixed'
    ) {
      mutablePayload.platformSet = params.platformSet;
    }
    if (
      params.difficulty === 'all' ||
      params.difficulty === 'easy' ||
      params.difficulty === 'medium' ||
      params.difficulty === 'hard'
    ) {
      mutablePayload.difficulty = params.difficulty;
    }
    if (typeof params.questionCount === 'number' && Number.isFinite(params.questionCount)) {
      mutablePayload.questionCount = Math.max(1, Math.min(50, Math.round(params.questionCount)));
    }
    if (Array.isArray(params.questionIds) && params.questionIds.length > 0) {
      const cleanIds = params.questionIds
        .map((id) => clampStr(id, 128, ''))
        .filter((id) => id.length > 0)
        .slice(0, 50);
      if (cleanIds.length > 0) {
        mutablePayload.questionIds = cleanIds;
      }
    }

    if (snap.exists()) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(
        ref,
        {
          roomCode: cleanCode,
          hostUid: user.uid,
          ...mutablePayload,
          createdAt: serverTimestamp(),
        },
        { merge: false }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const GUEST_PARTICIPANT_STORAGE_KEY = 'coderkids_live_guest_pid_v1';
let inMemoryGuestParticipantId: string | null = null;

function isValidGuestParticipantId(id: string): boolean {
  return id.length >= 14 && id.length <= 72 && /^guest_[a-zA-Z0-9_-]+$/.test(id);
}

/**
 * Returns the active Firebase UID for verified users, or a stable guest participant ID
 * (`guest_<timestamp>_<rand>`) so students signed in via Student Profile / ID can join
 * teacher-opened Cloud Live Rooms and sync live scores to the classroom leaderboard.
 */
export function getLiveParticipantId(): string {
  if (isPhpBackendMode()) {
    const phpUser = getCurrentPhpUser();
    if (phpUser?.uid && isSafeUid(phpUser.uid)) {
      return phpUser.uid;
    }
  }
  const user = firebaseAuth.currentUser;
  if (user && user.emailVerified && isSafeUid(user.uid)) {
    return user.uid;
  }

  if (inMemoryGuestParticipantId && isValidGuestParticipantId(inMemoryGuestParticipantId)) {
    return inMemoryGuestParticipantId;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(GUEST_PARTICIPANT_STORAGE_KEY);
      if (saved && isValidGuestParticipantId(saved)) {
        inMemoryGuestParticipantId = saved;
        return saved;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(GUEST_PARTICIPANT_STORAGE_KEY);
      if (saved && isValidGuestParticipantId(saved)) {
        inMemoryGuestParticipantId = saved;
        return saved;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  const generated = `guest_${timePart}_${randPart}`;
  inMemoryGuestParticipantId = generated;

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GUEST_PARTICIPANT_STORAGE_KEY, generated);
    }
  } catch {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(GUEST_PARTICIPANT_STORAGE_KEY, generated);
      }
    } catch {
      // Fall back to in-memory ID for current session
    }
  }

  return generated;
}

function parseLiveRoomData(
  cleanCode: string,
  data: Record<string, unknown>
): LiveQuizRoomRecord {
  const parsedWinners: LiveRoomFinalWinner[] = Array.isArray(data.finalTopWinners)
    ? data.finalTopWinners
        .slice(0, 3)
        .map((entry, idx): LiveRoomFinalWinner | null => {
          if (!entry || typeof entry !== 'object') return null;
          const obj = entry as Record<string, unknown>;
          const rawRank = typeof obj.rank === 'number' ? Math.round(obj.rank) : idx + 1;
          const rank: 1 | 2 | 3 = rawRank === 1 || rawRank === 2 || rawRank === 3 ? rawRank : ((idx + 1) as 1 | 2 | 3);
          return {
            rank,
            userId: String(obj.userId || `winner_${rank}`),
            displayName: String(obj.displayName || 'ผู้เรียน'),
            avatar: String(obj.avatar || '⚡'),
            score: typeof obj.score === 'number' ? Math.max(0, Math.round(obj.score)) : 0,
            streak: typeof obj.streak === 'number' ? Math.max(0, Math.round(obj.streak)) : 0,
            xpReward: typeof obj.xpReward === 'number' ? Math.max(0, Math.round(obj.xpReward)) : 0,
          };
        })
        .filter((item): item is LiveRoomFinalWinner => item !== null)
    : [];

  return {
    roomCode: cleanCode,
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'คุณครู'),
    title: String(data.title || 'Live Quiz Battle'),
    stage:
      data.stage === 'question' || data.stage === 'reveal' || data.stage === 'podium'
        ? data.stage
        : 'lobby',
    currentQuestionIndex:
      typeof data.currentQuestionIndex === 'number' ? data.currentQuestionIndex : 0,
    status: data.status === 'closed' ? 'closed' : 'active',
    ...(data.platformSet === 'Scratch' ||
    data.platformSet === 'Micro:bit' ||
    data.platformSet === 'mixed'
      ? { platformSet: data.platformSet }
      : {}),
    ...(data.difficulty === 'all' ||
    data.difficulty === 'easy' ||
    data.difficulty === 'medium' ||
    data.difficulty === 'hard'
      ? { difficulty: data.difficulty }
      : {}),
    ...(typeof data.questionCount === 'number' ? { questionCount: data.questionCount } : {}),
    ...(Array.isArray(data.questionIds)
      ? { questionIds: data.questionIds.map((id: unknown) => String(id)) }
      : {}),
    ...(typeof data.totalParticipants === 'number'
      ? { totalParticipants: Math.max(0, Math.round(data.totalParticipants)) }
      : {}),
    ...(parsedWinners.length > 0 ? { finalTopWinners: parsedWinners } : {}),
  };
}

export async function getLiveRoomFromFirestore(
  roomCode: string
): Promise<LiveQuizRoomRecord | null> {
  if (isPhpBackendMode()) {
    const r = await phpGetLiveRoom(roomCode);
    if (!r) return null;
    return parseLiveRoomData(roomCode.toUpperCase(), {
      hostUid: r.host_uid,
      hostName: r.host_name,
      title: r.title,
      stage: r.stage,
      currentQuestionIndex: r.current_question_index,
      status: r.status,
      platformSet: r.platform_set,
      difficulty: r.difficulty,
      questionCount: r.question_count,
      questionIds: r.questionIds,
      totalParticipants: r.total_participants,
      finalTopWinners: r.finalTopWinners,
    });
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return null;
  }
  const path = `liveRooms/${cleanCode}`;
  try {
    const ref = doc(db, 'liveRooms', cleanCode);
    let snap;
    try {
      // Fetch directly from server first so newly created/reopened PINs are never masked by stale cache
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return null;
    return parseLiveRoomData(cleanCode, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Real-time listener for a Live Classroom room document so joined students are
 * notified immediately when the teacher closes the room.
 */
export function subscribeLiveRoomInFirestore(
  roomCode: string,
  onUpdate: (room: LiveQuizRoomRecord | null) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeLiveRoom(roomCode, (r) => {
      if (!r) {
        onUpdate(null);
        return;
      }
      onUpdate(
        parseLiveRoomData(roomCode.toUpperCase(), {
          hostUid: r.host_uid,
          hostName: r.host_name,
          title: r.title,
          stage: r.stage,
          currentQuestionIndex: r.current_question_index,
          status: r.status,
          platformSet: r.platform_set,
          difficulty: r.difficulty,
          questionCount: r.question_count,
          questionIds: r.questionIds,
          totalParticipants: r.total_participants,
          finalTopWinners: r.finalTopWinners,
        })
      );
    });
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    onUpdate(null);
    return () => {};
  }

  const path = `liveRooms/${cleanCode}`;
  return onSnapshot(
    doc(db, 'liveRooms', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseLiveRoomData(cleanCode, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (handledErr) {
        if (onError) {
          onError(handledErr);
        }
      }
    }
  );
}

/**
 * Deletes every student participant document inside a Live Classroom room.
 */
export async function clearLiveRoomParticipantsInFirestore(
  roomCode: string
): Promise<{ ok: boolean; removedCount: number }> {
  if (isPhpBackendMode()) {
    const ok = await phpClearLiveRoomParticipants(roomCode);
    return { ok, removedCount: 0 };
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return { ok: false, removedCount: 0 };
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return { ok: false, removedCount: 0 };
  }

  const path = `liveRooms/${cleanCode}/participants`;
  try {
    const q = query(
      collection(db, 'liveRooms', cleanCode, 'participants'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { ok: true, removedCount: 0 };
    }
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    return { ok: true, removedCount: snap.docs.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Resets all participant scores, streaks, and last answers to 0 inside an active room
 * so the teacher can clear previous scores for a fresh round without changing PIN.
 */
export async function resetLiveRoomScoresInFirestore(
  roomCode: string
): Promise<{ ok: boolean; resetCount: number }> {
  if (isPhpBackendMode()) {
    return phpResetLiveRoomScores(roomCode);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return { ok: false, resetCount: 0 };
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return { ok: false, resetCount: 0 };
  }

  const path = `liveRooms/${cleanCode}/participants`;
  try {
    const q = query(
      collection(db, 'liveRooms', cleanCode, 'participants'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { ok: true, resetCount: 0 };
    }
    await Promise.all(
      snap.docs.map((d) =>
        updateDoc(d.ref, {
          score: 0,
          streak: 0,
          lastAnswerIndex: -1,
          hasAnsweredFirstQuestion: false,
          updatedAt: serverTimestamp(),
        })
      )
    );
    return { ok: true, resetCount: snap.docs.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Closes a Live Classroom room on Firestore, snapshots final Top 3 winners & XP coin awards
 * onto the room document (so students see the graphical summary and claim XP rewards),
 * and automatically deletes all participant documents from the room.
 */
export async function closeLiveRoomAndClearParticipantsInFirestore(
  roomCode: string,
  options?: {
    fallbackParticipants?: readonly LiveQuizParticipantRecord[];
  }
): Promise<{
  closed: boolean;
  removedCount: number;
  finalParticipants: LiveQuizParticipantRecord[];
  finalTopWinners: LiveRoomFinalWinner[];
}> {
  if (isPhpBackendMode()) {
    const fallback = options?.fallbackParticipants ? [...options.fallbackParticipants] : [];
    const sorted = sortParticipantsByScoreDesc(fallback);
    const winners: LiveRoomFinalWinner[] = sorted.slice(0, 3).map((p, idx) => ({
      rank: (idx + 1) as 1 | 2 | 3,
      userId: p.userId,
      displayName: p.displayName,
      avatar: p.avatar,
      score: p.score,
      streak: p.streak,
      xpReward: idx === 0 ? 50 : idx === 1 ? 30 : 20,
    }));
    const closed = await phpCloseLiveRoom(roomCode, {
      totalParticipants: sorted.length,
      finalTopWinners: winners,
    });
    return { closed, removedCount: sorted.length, finalParticipants: sorted, finalTopWinners: winners };
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return { closed: false, removedCount: 0, finalParticipants: [], finalTopWinners: [] };
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return { closed: false, removedCount: 0, finalParticipants: [], finalTopWinners: [] };
  }

  const path = `liveRooms/${cleanCode}`;
  try {
    // 1. Read the latest participants right before clearing so we never lose last-second scores
    const participantsQuery = query(
      collection(db, 'liveRooms', cleanCode, 'participants'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const participantsSnap = await getDocs(participantsQuery);
    const fetchedParticipants: LiveQuizParticipantRecord[] = participantsSnap.docs.map((d) => {
      const data = d.data();
      const updatedMs =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : undefined;
      return {
        roomCode: cleanCode,
        userId: String(data.userId || d.id),
        displayName: String(data.displayName || 'ผู้เรียน'),
        avatar: String(data.avatar || '⚡'),
        score: typeof data.score === 'number' ? data.score : 0,
        streak: typeof data.streak === 'number' ? data.streak : 0,
        lastAnswerIndex: typeof data.lastAnswerIndex === 'number' ? data.lastAnswerIndex : -1,
        updatedAtMs: updatedMs,
      };
    });

    const sourceParticipants =
      fetchedParticipants.length > 0
        ? fetchedParticipants
        : [...(options?.fallbackParticipants || [])];
    const sortedParticipants = sortParticipantsByScoreDesc(sourceParticipants);

    const rankXpTable: Record<1 | 2 | 3, number> = { 1: 150, 2: 100, 3: 60 };
    const finalTopWinners: LiveRoomFinalWinner[] = sortedParticipants
      .slice(0, 3)
      .map((participant, index) => {
        const rank = (index + 1) as 1 | 2 | 3;
        const safeUserId = /^[a-zA-Z0-9_-]{1,128}$/.test(participant.userId)
          ? participant.userId
          : `winner_${rank}`;
        return {
          rank,
          userId: safeUserId,
          displayName: clampStr(participant.displayName, 120, 'ผู้เรียน') || 'ผู้เรียน',
          avatar: clampStr(participant.avatar, 16, '⚡') || '⚡',
          score: Math.max(0, Math.min(100000, Math.round(participant.score || 0))),
          streak: Math.max(0, Math.min(100, Math.round(participant.streak || 0))),
          xpReward: rankXpTable[rank],
        };
      });

    // 2. Delete all participants from the room automatically
    if (!participantsSnap.empty) {
      await Promise.all(participantsSnap.docs.map((d) => deleteDoc(d.ref)));
    }
    const removedCount = participantsSnap.docs.length;

    // 3. Mark room closed and store Top 3 winners snapshot for student reward delivery
    const ref = doc(db, 'liveRooms', cleanCode);
    let roomSnap;
    try {
      roomSnap = await getDocFromServer(ref);
    } catch {
      roomSnap = await getDoc(ref);
    }
    if (roomSnap.exists()) {
      await updateDoc(ref, {
        status: 'closed',
        stage: 'podium',
        totalParticipants: Math.max(0, Math.min(500, sortedParticipants.length)),
        finalTopWinners,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      closed: true,
      removedCount,
      finalParticipants: sortedParticipants,
      finalTopWinners,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function hasParticipantAnsweredFirstQuestionData(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  if (data.hasAnsweredFirstQuestion === true) return true;
  if (typeof data.lastAnswerIndex === 'number' && data.lastAnswerIndex >= 0) return true;
  if (typeof data.score === 'number' && data.score > 0) return true;
  return false;
}

export async function hasParticipantJoinedLiveRoomInFirestore(
  roomCode: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpHasParticipantJoinedLiveRoom(roomCode);
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return false;
  }

  const participantId = getLiveParticipantId();
  try {
    const ref = doc(db, 'liveRooms', cleanCode, 'participants', participantId);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return false;
    return hasParticipantAnsweredFirstQuestionData(snap.data() as Record<string, unknown>);
  } catch {
    return false;
  }
}

export async function removeUnstartedLiveParticipantFromFirestore(
  roomCode: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpRemoveUnstartedLiveParticipant(roomCode);
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return false;
  }

  const participantId = getLiveParticipantId();
  try {
    const ref = doc(db, 'liveRooms', cleanCode, 'participants', participantId);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return true;
    if (hasParticipantAnsweredFirstQuestionData(snap.data() as Record<string, unknown>)) {
      return false;
    }
    await deleteDoc(ref);
    return true;
  } catch {
    return false;
  }
}

export async function joinOrUpdateLiveParticipantInFirestore(
  params: {
    roomCode: string;
    displayName: string;
    avatar: string;
    score: number;
    streak: number;
    lastAnswerIndex: number;
    hasAnsweredFirstQuestion?: boolean;
  },
  options?: {
    preventDuplicateCreate?: boolean;
  }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpJoinOrUpdateLiveParticipant(params.roomCode, params as unknown as Record<string, unknown>);
  }
  const cleanCode = clampStr(params.roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return false;
  }

  const participantId = getLiveParticipantId();
  const path = `liveRooms/${cleanCode}/participants/${participantId}`;
  try {
    const ref = doc(db, 'liveRooms', cleanCode, 'participants', participantId);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    const mutableFields: Record<string, unknown> = {
      displayName: clampStr(params.displayName, 120, 'ผู้เรียน') || 'ผู้เรียน',
      avatar: clampStr(params.avatar, 16, '🐱') || '🐱',
      score: Math.max(0, Math.min(100000, Math.round(params.score || 0))),
      streak: Math.max(0, Math.min(100, Math.round(params.streak || 0))),
      lastAnswerIndex: Math.max(-1, Math.min(10, Math.round(params.lastAnswerIndex ?? -1))),
      updatedAt: serverTimestamp(),
    };
    if (typeof params.hasAnsweredFirstQuestion === 'boolean') {
      mutableFields.hasAnsweredFirstQuestion = params.hasAnsweredFirstQuestion;
    }

    if (snap.exists()) {
      const existingData = snap.data() as Record<string, unknown>;
      const existingAnsweredQ1 = hasParticipantAnsweredFirstQuestionData(existingData);
      if (options?.preventDuplicateCreate && existingAnsweredQ1) {
        return false;
      }
      if (existingAnsweredQ1 && mutableFields.hasAnsweredFirstQuestion === false) {
        mutableFields.hasAnsweredFirstQuestion = true;
      }
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(
        ref,
        {
          roomCode: cleanCode,
          userId: participantId,
          ...mutableFields,
          createdAt: serverTimestamp(),
        },
        { merge: false }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listLiveParticipantsFromFirestore(
  roomCode: string
): Promise<LiveQuizParticipantRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListLiveParticipants(roomCode);
    return sortParticipantsByScoreDesc(
      rows.map((r) => ({
        roomCode: roomCode.toUpperCase(),
        userId: String(r.user_id || r.userId || ''),
        displayName: String(r.display_name || r.displayName || 'ผู้เรียน'),
        avatar: String(r.avatar || '🐱'),
        score: Number(r.score || 0),
        streak: Number(r.streak || 0),
        lastAnswerIndex: Number(r.last_answer_index ?? r.lastAnswerIndex ?? -1),
      }))
    );
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    return [];
  }
  const path = `liveRooms/${cleanCode}/participants`;
  try {
    const q = query(
      collection(db, 'liveRooms', cleanCode, 'participants'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: LiveQuizParticipantRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const updatedMs =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : undefined;
      return {
        roomCode: cleanCode,
        userId: String(data.userId || d.id),
        displayName: String(data.displayName || 'ผู้เรียน'),
        avatar: String(data.avatar || '🐱'),
        score: typeof data.score === 'number' ? data.score : 0,
        streak: typeof data.streak === 'number' ? data.streak : 0,
        lastAnswerIndex: typeof data.lastAnswerIndex === 'number' ? data.lastAnswerIndex : -1,
        updatedAtMs: updatedMs,
      };
    });
    return sortParticipantsByScoreDesc(list);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Real-time Firestore listener for all participants & scores in an active Live Classroom room.
 * Automatically updates whenever any student joins or submits an answer.
 */
export function subscribeLiveParticipantsInFirestore(
  roomCode: string,
  onUpdate: (participants: LiveQuizParticipantRecord[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeLiveParticipants(roomCode, (rows) => {
      onUpdate(
        sortParticipantsByScoreDesc(
          rows.map((r) => ({
            roomCode: roomCode.toUpperCase(),
            userId: String(r.user_id || r.userId || ''),
            displayName: String(r.display_name || r.displayName || 'ผู้เรียน'),
            avatar: String(r.avatar || '🐱'),
            score: Number(r.score || 0),
            streak: Number(r.streak || 0),
            lastAnswerIndex: Number(r.last_answer_index ?? r.lastAnswerIndex ?? -1),
          }))
        )
      );
    });
  }
  const cleanCode = clampStr(roomCode, 12, '').toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,12}$/.test(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `liveRooms/${cleanCode}/participants`;
  const q = query(
    collection(db, 'liveRooms', cleanCode, 'participants'),
    where('roomCode', '==', cleanCode),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: LiveQuizParticipantRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const updatedMs =
          typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : undefined;
        return {
          roomCode: cleanCode,
          userId: String(data.userId || d.id),
          displayName: String(data.displayName || 'ผู้เรียน'),
          avatar: String(data.avatar || '🐱'),
          score: typeof data.score === 'number' ? data.score : 0,
          streak: typeof data.streak === 'number' ? data.streak : 0,
          lastAnswerIndex: typeof data.lastAnswerIndex === 'number' ? data.lastAnswerIndex : -1,
          updatedAtMs: updatedMs,
        };
      });
      onUpdate(sortParticipantsByScoreDesc(list));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) {
          onError(handledErr);
        }
      }
    }
  );
}

// ---------------------------------------------------------------------------
// Live Classroom Coding Battle Question Bank (/battleQuestions/{questionId})
// ---------------------------------------------------------------------------
export interface CloudBattleQuestionRecord {
  id: string;
  platform: 'Scratch' | 'Micro:bit';
  difficulty: 'easy' | 'medium' | 'hard';
  title: string;
  codeSnippet: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  createdByName: string;
  source: 'cloud';
}

export async function getBattleQuestionByIdFromFirestore(
  questionId: string
): Promise<CloudBattleQuestionRecord | null> {
  if (isPhpBackendMode()) {
    const q = await phpGetBattleQuestionById(questionId);
    if (!q || !Array.isArray(q.options) || q.options.length !== 4) return null;
    return {
      id: String(q.id || questionId),
      platform: q.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch',
      difficulty: q.difficulty === 'easy' || q.difficulty === 'hard' ? q.difficulty : 'medium',
      title: String(q.title || ''),
      codeSnippet: String(q.codeSnippet || ''),
      options: [
        String(q.options[0] || ''),
        String(q.options[1] || ''),
        String(q.options[2] || ''),
        String(q.options[3] || ''),
      ],
      correctIndex: Math.max(0, Math.min(3, Math.floor(Number(q.correctIndex || 0)))) as 0 | 1 | 2 | 3,
      explanation: String(q.explanation || ''),
      createdByName: String(q.createdByName || 'คุณครู'),
      source: 'cloud',
    };
  }
  const cleanId = clampStr(questionId, 128, '');
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) {
    return null;
  }
  const path = `battleQuestions/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'battleQuestions', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const opts = Array.isArray(data.options) ? data.options : [];
    if (opts.length !== 4) return null;
    const platformVal = data.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch';
    const diffVal =
      data.difficulty === 'easy' || data.difficulty === 'hard'
        ? data.difficulty
        : 'medium';
    const correctIdx =
      typeof data.correctIndex === 'number' &&
      data.correctIndex >= 0 &&
      data.correctIndex <= 3
        ? (Math.floor(data.correctIndex) as 0 | 1 | 2 | 3)
        : 0;
    return {
      id: snap.id,
      platform: platformVal as 'Scratch' | 'Micro:bit',
      difficulty: diffVal as 'easy' | 'medium' | 'hard',
      title: String(data.title || ''),
      codeSnippet: String(data.codeSnippet || ''),
      options: [
        String(opts[0] || ''),
        String(opts[1] || ''),
        String(opts[2] || ''),
        String(opts[3] || ''),
      ] as [string, string, string, string],
      correctIndex: correctIdx,
      explanation: String(data.explanation || ''),
      createdByName: String(data.createdByName || 'คุณครู'),
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listBattleQuestionsFromFirestore(): Promise<CloudBattleQuestionRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListBattleQuestions();
    return rows.map((r) => ({
      id: String(r.id),
      platform: r.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch',
      difficulty: r.difficulty === 'easy' || r.difficulty === 'hard' ? r.difficulty : 'medium',
      title: String(r.title || ''),
      codeSnippet: String(r.codeSnippet || ''),
      options: [
        String(r.options?.[0] || ''),
        String(r.options?.[1] || ''),
        String(r.options?.[2] || ''),
        String(r.options?.[3] || ''),
      ] as [string, string, string, string],
      correctIndex: (Math.max(0, Math.min(3, Number(r.correctIndex || 0))) as 0 | 1 | 2 | 3),
      explanation: String(r.explanation || ''),
      createdByName: String(r.createdByName || 'คุณครู'),
      source: 'cloud' as const,
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }

  const path = 'battleQuestions';
  try {
    const q = query(
      collection(db, 'battleQuestions'),
      where('status', '==', 'active'),
      limit(100)
    );
    const snap = await getDocs(q);
    const records: Array<CloudBattleQuestionRecord & { _sortMs: number }> = snap.docs
      .map((d) => {
        const data = d.data();
        const opts = Array.isArray(data.options) ? data.options : [];
        if (opts.length !== 4) return null;
        const platformVal = data.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch';
        const diffVal =
          data.difficulty === 'easy' || data.difficulty === 'hard'
            ? data.difficulty
            : 'medium';
        const correctIdx =
          typeof data.correctIndex === 'number' &&
          data.correctIndex >= 0 &&
          data.correctIndex <= 3
            ? (Math.floor(data.correctIndex) as 0 | 1 | 2 | 3)
            : 0;
        const ts = data.updatedAt?.toDate?.() || data.createdAt?.toDate?.() || new Date();
        return {
          id: d.id,
          platform: platformVal as 'Scratch' | 'Micro:bit',
          difficulty: diffVal as 'easy' | 'medium' | 'hard',
          title: String(data.title || ''),
          codeSnippet: String(data.codeSnippet || ''),
          options: [
            String(opts[0] || ''),
            String(opts[1] || ''),
            String(opts[2] || ''),
            String(opts[3] || ''),
          ] as [string, string, string, string],
          correctIndex: correctIdx,
          explanation: String(data.explanation || ''),
          createdByName: String(data.createdByName || 'คุณครู'),
          source: 'cloud' as const,
          _sortMs: ts.getTime(),
        };
      })
      .filter((item): item is CloudBattleQuestionRecord & { _sortMs: number } => item !== null);

    records.sort((a, b) => b._sortMs - a._sortMs);
    return records.map(({ _sortMs, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBattleQuestionToFirestore(params: {
  questionId?: string;
  platform: 'Scratch' | 'Micro:bit';
  difficulty: 'easy' | 'medium' | 'hard';
  title: string;
  codeSnippet: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  createdByName: string;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpSaveBattleQuestion({
      id: params.questionId,
      platform: params.platform,
      difficulty: params.difficulty,
      title: params.title,
      codeSnippet: params.codeSnippet,
      options: params.options,
      correctIndex: params.correctIndex,
      explanation: params.explanation,
      createdByName: params.createdByName,
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const docId =
    params.questionId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.questionId)
      ? params.questionId
      : `bq_${params.platform === 'Scratch' ? 'sc' : 'mb'}_${Date.now()}`;
  const path = `battleQuestions/${docId}`;

  try {
    const ref = doc(db, 'battleQuestions', docId);
    const snap = await getDoc(ref);
    const cleanOptions: [string, string, string, string] = [
      clampStr(params.options[0], 300, 'ตัวเลือก A') || 'ตัวเลือก A',
      clampStr(params.options[1], 300, 'ตัวเลือก B') || 'ตัวเลือก B',
      clampStr(params.options[2], 300, 'ตัวเลือก C') || 'ตัวเลือก C',
      clampStr(params.options[3], 300, 'ตัวเลือก D') || 'ตัวเลือก D',
    ];
    const safeCorrectIdx = Math.max(0, Math.min(3, Math.floor(params.correctIndex))) as 0 | 1 | 2 | 3;

    const payload: Record<string, unknown> = {
      platform: params.platform === 'Micro:bit' ? 'Micro:bit' : 'Scratch',
      difficulty:
        params.difficulty === 'easy' || params.difficulty === 'hard'
          ? params.difficulty
          : 'medium',
      title: clampStr(params.title, 200, 'คำถามประลองโค้ด') || 'คำถามประลองโค้ด',
      codeSnippet: clampStr(params.codeSnippet, 1500, '// ตัวอย่างโค้ด') || '// ตัวอย่างโค้ด',
      options: cleanOptions,
      correctIndex: safeCorrectIdx,
      explanation: clampStr(params.explanation, 600, 'ตรวจสอบลำดับและเงื่อนไขของคำสั่งให้ถูกต้อง') || 'ตรวจสอบลำดับและเงื่อนไขของคำสั่งให้ถูกต้อง',
      status: 'active',
      createdByUid: snap.exists() ? snap.data()?.createdByUid || user.uid : user.uid,
      createdByName: clampStr(params.createdByName, 120, 'คุณครู') || 'คุณครู',
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload, { merge: false });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBattleQuestionFromFirestore(questionId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteBattleQuestion(questionId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(questionId)) {
    return false;
  }
  const path = `battleQuestions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'battleQuestions', questionId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Virtual Classrooms Cloud Sync (/virtualClassrooms/{roomCode} & subcollections)
// ---------------------------------------------------------------------------
export interface VirtualClassroomMemberRecord {
  roomCode: string;
  memberId: string;
  displayName: string;
  avatarEmoji: string;
  grade?: string;
  role: 'student' | 'teacher';
}

function formatThaiTimestamp(ts: unknown): string {
  const dateObj =
    ts && typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : new Date();
  try {
    return dateObj.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'วันนี้';
  }
}

function formatThaiTimeAgo(ts: unknown): string {
  const dateObj =
    ts && typeof (ts as { toDate?: () => Date }).toDate === 'function'
      ? (ts as { toDate: () => Date }).toDate()
      : new Date();
  try {
    return dateObj.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'เมื่อสักครู่';
  }
}

function parseVirtualClassroomDoc(
  roomCode: string,
  data: Record<string, unknown>
): VirtualClassroomRoom {
  return {
    id: `room_${roomCode}`,
    code: roomCode,
    name: String(data.name || `ห้องเรียน ${roomCode}`),
    teacherName: String(data.teacherName || 'คุณครูผู้สอน'),
    grade: String(data.grade || 'ประถมศึกษาปีที่ 4/1'),
    school: String(data.school || 'โรงเรียนอนุบาลนราธิวาส'),
    description: String(data.description || 'ห้องเรียนวิทยาการคำนวณออนไลน์'),
    createdAt: formatThaiTimestamp(data.createdAt),
    studentsCount:
      typeof data.studentsCount === 'number' && Number.isFinite(data.studentsCount)
        ? Math.max(1, Math.round(data.studentsCount))
        : 1,
  };
}

export async function createOrUpdateVirtualClassroomInFirestore(params: {
  code: string;
  name: string;
  teacherName: string;
  grade: string;
  school: string;
  description?: string;
  studentsCount?: number;
}): Promise<VirtualClassroomRoom | null> {
  if (isPhpBackendMode()) {
    return phpCreateOrUpdateVirtualClassroom(params);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const cleanCode = normalizeVirtualRoomCode(params.code);
  if (!isValidVirtualRoomCode(cleanCode)) {
    return null;
  }

  const path = `virtualClassrooms/${cleanCode}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }

    const mutablePayload: Record<string, unknown> = {
      name: clampStr(params.name, 140, `ห้องเรียน ${cleanCode}`) || `ห้องเรียน ${cleanCode}`,
      teacherName: clampStr(params.teacherName, 120, 'คุณครูผู้สอน') || 'คุณครูผู้สอน',
      grade: clampStr(params.grade, 80, 'ประถมศึกษาปีที่ 4/1') || 'ประถมศึกษาปีที่ 4/1',
      school: clampStr(params.school, 120, 'โรงเรียนอนุบาลนราธิวาส') || 'โรงเรียนอนุบาลนราธิวาส',
      description: clampStr(params.description, 500, 'ห้องเรียนวิทยาการคำนวณออนไลน์'),
      studentsCount: Math.max(0, Math.min(1000, Math.round(params.studentsCount ?? 1))),
      status: 'active',
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      await updateDoc(ref, mutablePayload);
    } else {
      await setDoc(
        ref,
        {
          roomCode: cleanCode,
          hostUid: user.uid,
          ...mutablePayload,
          createdAt: serverTimestamp(),
        },
        { merge: false }
      );
    }

    return {
      id: `room_${cleanCode}`,
      code: cleanCode,
      name: String(mutablePayload.name),
      teacherName: String(mutablePayload.teacherName),
      grade: String(mutablePayload.grade),
      school: String(mutablePayload.school),
      description: String(mutablePayload.description || ''),
      createdAt: 'วันนี้',
      studentsCount: Number(mutablePayload.studentsCount || 1),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getVirtualClassroomFromFirestore(
  roomCode: string
): Promise<VirtualClassroomRoom | null> {
  if (isPhpBackendMode()) {
    return phpGetVirtualClassroom(roomCode);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    return null;
  }

  const path = `virtualClassrooms/${cleanCode}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (data.status === 'archived') return null;
    return parseVirtualClassroomDoc(cleanCode, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listVirtualClassroomsFromFirestore(): Promise<VirtualClassroomRoom[]> {
  if (isPhpBackendMode()) {
    return phpListVirtualClassrooms();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }

  const path = 'virtualClassrooms';
  try {
    const q = query(
      collection(db, 'virtualClassrooms'),
      where('status', '==', 'active'),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: Array<VirtualClassroomRoom & { _sortMs: number }> = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const roomCode = normalizeVirtualRoomCode(String(data.roomCode || d.id));
      const ts =
        (data.updatedAt as { toDate?: () => Date })?.toDate?.() ||
        (data.createdAt as { toDate?: () => Date })?.toDate?.() ||
        new Date();
      return {
        ...parseVirtualClassroomDoc(roomCode, data),
        _sortMs: ts.getTime(),
      };
    });
    items.sort((a, b) => b._sortMs - a._sortMs);
    return items.map(({ _sortMs, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeVirtualClassroomsInFirestore(
  onUpdate: (rooms: VirtualClassroomRoom[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassrooms(onUpdate);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    onUpdate([]);
    return () => {};
  }

  const path = 'virtualClassrooms';
  const q = query(
    collection(db, 'virtualClassrooms'),
    where('status', '==', 'active'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Array<VirtualClassroomRoom & { _sortMs: number }> = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const roomCode = normalizeVirtualRoomCode(String(data.roomCode || d.id));
        const ts =
          (data.updatedAt as { toDate?: () => Date })?.toDate?.() ||
          (data.createdAt as { toDate?: () => Date })?.toDate?.() ||
          new Date();
        return {
          ...parseVirtualClassroomDoc(roomCode, data),
          _sortMs: ts.getTime(),
        };
      });
      items.sort((a, b) => b._sortMs - a._sortMs);
      onUpdate(items.map(({ _sortMs, ...rest }) => rest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export function subscribeVirtualClassroomInFirestore(
  roomCode: string,
  onUpdate: (room: VirtualClassroomRoom | null) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    let active = true;
    const load = () => {
      void phpGetVirtualClassroom(roomCode).then((r) => {
        if (active) onUpdate(r);
      });
    };
    load();
    const timer = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate(null);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}`;
  return onSnapshot(
    doc(db, 'virtualClassrooms', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.status === 'archived') {
        onUpdate(null);
        return;
      }
      onUpdate(parseVirtualClassroomDoc(cleanCode, data));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function joinVirtualClassroomMemberInFirestore(params: {
  roomCode: string;
  displayName: string;
  avatarEmoji: string;
  grade?: string;
  role: 'student' | 'teacher';
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpJoinVirtualClassroomMember({
      roomCode: params.roomCode,
      displayName: params.displayName,
      avatarEmoji: params.avatarEmoji,
      grade: params.grade,
    });
  }
  const cleanCode = normalizeVirtualRoomCode(params.roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    return false;
  }

  const memberId = getLiveParticipantId();
  const safeRole: 'student' | 'teacher' =
    params.role === 'teacher' && isCloudFirestoreReadyForUser() ? 'teacher' : 'student';
  const path = `virtualClassrooms/${cleanCode}/members/${memberId}`;

  try {
    const roomSnap = await getDoc(doc(db, 'virtualClassrooms', cleanCode));
    if (!roomSnap.exists() || roomSnap.data()?.status === 'archived') {
      return false;
    }

    const ref = doc(db, 'virtualClassrooms', cleanCode, 'members', memberId);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }

    const displayName = clampStr(params.displayName, 120, 'ผู้เรียน Coder Kids') || 'ผู้เรียน Coder Kids';
    const avatarEmoji = clampStr(params.avatarEmoji, 16, '🐱') || '🐱';
    const grade = clampStr(params.grade, 80, '');

    if (snap.exists()) {
      await updateDoc(ref, {
        displayName,
        avatarEmoji,
        ...(grade ? { grade } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          roomCode: cleanCode,
          memberId,
          displayName,
          avatarEmoji,
          ...(grade ? { grade } : {}),
          role: safeRole,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addStudentToVirtualClassroomInFirestore(params: {
  roomCode: string;
  memberId?: string;
  displayName: string;
  avatarEmoji?: string;
  grade?: string;
}): Promise<VirtualClassroomMemberRecord | null> {
  if (isPhpBackendMode()) {
    const cleanCode = normalizeVirtualRoomCode(params.roomCode);
    const memberId = params.memberId || `roster_${Date.now()}`;
    const ok = await phpJoinVirtualClassroomMember({
      roomCode: cleanCode,
      memberId,
      displayName: params.displayName,
      avatarEmoji: params.avatarEmoji,
      grade: params.grade,
    });
    if (!ok) return null;
    return {
      roomCode: cleanCode,
      memberId,
      displayName: params.displayName,
      avatarEmoji: params.avatarEmoji || '🐱',
      grade: params.grade,
      role: 'student',
    };
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const cleanCode = normalizeVirtualRoomCode(params.roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    return null;
  }

  const cleanDisplayName = clampStr(params.displayName, 120, '');
  if (!cleanDisplayName) {
    return null;
  }

  const rawMemberId = String(params.memberId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  const memberId =
    rawMemberId && isSafeUid(rawMemberId)
      ? rawMemberId
      : `roster_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const avatarEmoji = clampStr(params.avatarEmoji, 16, '🐱') || '🐱';
  const grade = clampStr(params.grade, 80, '');
  const path = `virtualClassrooms/${cleanCode}/members/${memberId}`;

  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'members', memberId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName: cleanDisplayName,
        avatarEmoji,
        ...(grade ? { grade } : {}),
        role: 'student',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          roomCode: cleanCode,
          memberId,
          displayName: cleanDisplayName,
          avatarEmoji,
          ...(grade ? { grade } : {}),
          role: 'student',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    }

    return {
      roomCode: cleanCode,
      memberId,
      displayName: cleanDisplayName,
      avatarEmoji,
      ...(grade ? { grade } : {}),
      role: 'student',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeVirtualClassroomMemberInFirestore(
  roomCode: string,
  memberId: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpRemoveVirtualClassroomMember(roomCode, memberId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(memberId)) {
    return false;
  }

  const path = `virtualClassrooms/${cleanCode}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'virtualClassrooms', cleanCode, 'members', memberId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeVirtualClassroomMembersInFirestore(
  roomCode: string,
  onUpdate: (members: VirtualClassroomMemberRecord[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomMembers(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}/members`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanCode, 'members'),
    where('roomCode', '==', cleanCode),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const members: VirtualClassroomMemberRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          roomCode: cleanCode,
          memberId: String(data.memberId || d.id),
          displayName: String(data.displayName || 'ผู้เรียน'),
          avatarEmoji: String(data.avatarEmoji || '🐱'),
          grade: typeof data.grade === 'string' && data.grade.trim() ? data.grade.trim() : undefined,
          role: data.role === 'teacher' ? 'teacher' : 'student',
        };
      });
      onUpdate(members);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function createVirtualClassroomAssignmentInFirestore(
  roomCode: string,
  assignment: Omit<ClassroomAssignment, 'status'>
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const id = await phpCreateVirtualClassroomAssignment(roomCode, assignment as unknown as Record<string, unknown>);
    return Boolean(id);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(assignment.id)) {
    return false;
  }

  const path = `virtualClassrooms/${cleanCode}/assignments/${assignment.id}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'assignments', assignment.id);
    const reward = Math.max(5, Math.min(50, Math.round(assignment.rewardPoints || 30)));
    const maxScore = Math.max(1, Math.min(100, Math.round(assignment.maxScore || reward)));
    await setDoc(
      ref,
      {
        roomCode: cleanCode,
        title: clampStr(assignment.title, 200, 'การบ้านวิทยาการคำนวณ') || 'การบ้านวิทยาการคำนวณ',
        moduleKey: assignment.moduleKey || 'codingLab',
        dueDate: clampStr(assignment.dueDate, 80, 'ศุกร์นี้ 18:00 น.') || 'ศุกร์นี้ 18:00 น.',
        teacherNote: clampStr(assignment.teacherNote, 1000, ''),
        rewardPoints: reward,
        maxScore,
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeVirtualClassroomAssignmentsInFirestore(
  roomCode: string,
  onUpdate: (assignments: ClassroomAssignment[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomAssignments(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}/assignments`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanCode, 'assignments'),
    where('roomCode', '==', cleanCode),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Array<ClassroomAssignment & { _sortMs: number }> = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toDate?.() || new Date();
        const mod = data.moduleKey;
        const safeMod =
          mod === 'safety' || mod === 'thinking' || mod === 'codingLab' || mod === 'showcase'
            ? mod
            : 'general';
        const rewardPoints =
          typeof data.rewardPoints === 'number' ? Math.max(5, Math.min(50, data.rewardPoints)) : 30;
        return {
          id: d.id,
          title: String(data.title || 'การบ้าน'),
          moduleKey: safeMod,
          dueDate: String(data.dueDate || 'ศุกร์นี้ 18:00 น.'),
          teacherNote: String(data.teacherNote || ''),
          rewardPoints,
          maxScore: typeof data.maxScore === 'number' ? data.maxScore : rewardPoints,
          status: 'pending' as const,
          targetRoomCode: cleanCode,
          _sortMs: ts.getTime(),
        };
      });
      items.sort((a, b) => b._sortMs - a._sortMs);
      onUpdate(items.map(({ _sortMs, ...rest }) => rest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function listVirtualClassroomAssignmentsFromFirestore(
  roomCode: string
): Promise<ClassroomAssignment[]> {
  if (isPhpBackendMode()) {
    return phpListVirtualClassroomAssignments(roomCode);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    return [];
  }

  const path = `virtualClassrooms/${cleanCode}/assignments`;
  try {
    const q = query(
      collection(db, 'virtualClassrooms', cleanCode, 'assignments'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: Array<ClassroomAssignment & { _sortMs: number }> = snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toDate?.() || new Date();
      const mod = data.moduleKey;
      const safeMod =
        mod === 'safety' || mod === 'thinking' || mod === 'codingLab' || mod === 'showcase'
          ? mod
          : 'general';
      const rewardPoints =
        typeof data.rewardPoints === 'number' ? Math.max(5, Math.min(50, data.rewardPoints)) : 30;
      return {
        id: d.id,
        title: String(data.title || 'การบ้าน'),
        moduleKey: safeMod,
        dueDate: String(data.dueDate || 'ศุกร์นี้ 18:00 น.'),
        teacherNote: String(data.teacherNote || ''),
        rewardPoints,
        maxScore: typeof data.maxScore === 'number' ? data.maxScore : rewardPoints,
        status: 'pending' as const,
        targetRoomCode: cleanCode,
        _sortMs: ts.getTime(),
      };
    });
    items.sort((a, b) => b._sortMs - a._sortMs);
    return items.map(({ _sortMs, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitVirtualClassroomHomeworkInFirestore(
  roomCode: string,
  params: {
    assignmentId: string;
    studentName: string;
    submissionText: string;
    submissionUrl?: string;
    submissionFileName?: string;
  }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const id = await phpSubmitVirtualClassroomHomework(roomCode, params as unknown as Record<string, unknown>);
    return Boolean(id);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(params.assignmentId)) {
    return false;
  }

  const studentMemberId = getLiveParticipantId();
  const submissionId = `${params.assignmentId}__${studentMemberId}`.slice(0, 128);
  const path = `virtualClassrooms/${cleanCode}/submissions/${submissionId}`;

  const cleanStudentName =
    clampStr(params.studentName, 120, 'นักเรียน Coder Kids') || 'นักเรียน Coder Kids';
  const cleanText = clampStr(params.submissionText, 1000, 'นักเรียนส่งงานผ่านระบบเรียบร้อยแล้ว');
  const cleanUrl = clampStr(params.submissionUrl, 400, '');
  const cleanFile = clampStr(params.submissionFileName, 200, '');

  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'submissions', submissionId);
    const existingSnap = await getDoc(ref);

    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      // Terminal state protection: once graded by teacher, students cannot overwrite it
      if (existingData?.status === 'graded') {
        return false;
      }

      const updatePayload: Record<string, unknown> = {
        studentName: cleanStudentName,
        submissionText: cleanText,
        submissionUrl: cleanUrl,
        submissionFileName: cleanFile,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, updatePayload);
      return true;
    }

    const payload: Record<string, unknown> = {
      roomCode: cleanCode,
      assignmentId: params.assignmentId,
      studentMemberId,
      studentName: cleanStudentName,
      submissionText: cleanText,
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanUrl) payload.submissionUrl = cleanUrl;
    if (cleanFile) payload.submissionFileName = cleanFile;

    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function gradeVirtualClassroomSubmissionInFirestore(
  roomCode: string,
  submissionId: string,
  params: { score: number; teacherFeedback: string }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpGradeVirtualClassroomSubmission(roomCode, submissionId, params.score, params.teacherFeedback);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(submissionId)) {
    return false;
  }

  const path = `virtualClassrooms/${cleanCode}/submissions/${submissionId}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'submissions', submissionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    await updateDoc(ref, {
      status: 'graded',
      score: Math.max(0, Math.min(100, Math.round(params.score || 0))),
      teacherFeedback: clampStr(
        params.teacherFeedback,
        600,
        'ยอดเยี่ยมมาก ผลงานถูกต้องและมีความคิดสร้างสรรค์'
      ),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeVirtualClassroomSubmissionsInFirestore(
  roomCode: string,
  isTeacher: boolean,
  onUpdate: (submissions: VirtualClassroomSubmissionRecord[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomSubmissions(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const studentMemberId = getLiveParticipantId();
  const path = `virtualClassrooms/${cleanCode}/submissions`;
  const q = isTeacher
    ? query(
        collection(db, 'virtualClassrooms', cleanCode, 'submissions'),
        where('roomCode', '==', cleanCode),
        limit(100)
      )
    : query(
        collection(db, 'virtualClassrooms', cleanCode, 'submissions'),
        where('roomCode', '==', cleanCode),
        where('studentMemberId', '==', studentMemberId),
        limit(50)
      );

  return onSnapshot(
    q,
    (snap) => {
      const records: Array<VirtualClassroomSubmissionRecord & { _sortMs: number }> = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.updatedAt?.toDate?.() || data.createdAt?.toDate?.() || new Date();
        return {
          id: d.id,
          roomCode: cleanCode,
          assignmentId: String(data.assignmentId || ''),
          studentMemberId: String(data.studentMemberId || ''),
          studentName: String(data.studentName || 'นักเรียน'),
          submissionText: String(data.submissionText || ''),
          ...(data.submissionUrl ? { submissionUrl: String(data.submissionUrl) } : {}),
          ...(data.submissionFileName ? { submissionFileName: String(data.submissionFileName) } : {}),
          status: data.status === 'graded' ? 'graded' : 'submitted',
          ...(typeof data.score === 'number' ? { score: data.score } : {}),
          ...(data.teacherFeedback ? { teacherFeedback: String(data.teacherFeedback) } : {}),
          submittedAt: formatThaiTimeAgo(data.updatedAt || data.createdAt),
          _sortMs: ts.getTime(),
        };
      });
      records.sort((a, b) => b._sortMs - a._sortMs);
      onUpdate(records.map(({ _sortMs, ...rest }) => rest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function createVirtualClassroomScheduleInFirestore(
  roomCode: string,
  schedule: ClassScheduleItem
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const id = await phpCreateVirtualClassroomSchedule(roomCode, schedule as unknown as Record<string, unknown>);
    return Boolean(id);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(schedule.id)) {
    return false;
  }

  const path = `virtualClassrooms/${cleanCode}/schedules/${schedule.id}`;
  try {
    const payload: Record<string, unknown> = {
      roomCode: cleanCode,
      dayOfWeek: schedule.dayOfWeek,
      dayLabel: clampStr(schedule.dayLabel, 40, 'วันจันทร์') || 'วันจันทร์',
      startTime: clampStr(schedule.startTime, 20, '09:00') || '09:00',
      endTime: clampStr(schedule.endTime, 20, '10:00') || '10:00',
      period: Math.max(1, Math.min(12, Math.round(schedule.period || 1))),
      subjectCode: clampStr(schedule.subjectCode, 40, 'ว14101') || 'ว14101',
      subjectName: clampStr(schedule.subjectName, 120, 'วิทยาการคำนวณ') || 'วิทยาการคำนวณ',
      topic: clampStr(schedule.topic, 200, 'บทเรียนวิทยาการคำนวณ') || 'บทเรียนวิทยาการคำนวณ',
      unitTitle: clampStr(schedule.unitTitle, 140, 'หน่วยการเรียนรู้'),
      roomLocation: clampStr(schedule.roomLocation, 120, 'ห้องคอมพิวเตอร์'),
      teacherName: clampStr(schedule.teacherName, 120, 'คุณครูผู้สอน'),
      colorTheme: clampStr(schedule.colorTheme, 80, 'from-indigo-600 to-purple-700'),
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanMeet = clampStr(schedule.onlineMeetUrl, 400, '');
    if (cleanMeet) payload.onlineMeetUrl = cleanMeet;

    await setDoc(doc(db, 'virtualClassrooms', cleanCode, 'schedules', schedule.id), payload, {
      merge: false,
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeVirtualClassroomSchedulesInFirestore(
  roomCode: string,
  onUpdate: (schedules: ClassScheduleItem[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomSchedules(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}/schedules`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanCode, 'schedules'),
    where('roomCode', '==', cleanCode),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ClassScheduleItem[] = snap.docs.map((d) => {
        const data = d.data();
        const dayVal =
          data.dayOfWeek === 'tuesday' ||
          data.dayOfWeek === 'wednesday' ||
          data.dayOfWeek === 'thursday' ||
          data.dayOfWeek === 'friday'
            ? data.dayOfWeek
            : 'monday';
        return {
          id: d.id,
          roomCode: cleanCode,
          dayOfWeek: dayVal,
          dayLabel: String(data.dayLabel || 'วันจันทร์'),
          startTime: String(data.startTime || '09:00'),
          endTime: String(data.endTime || '10:00'),
          period: typeof data.period === 'number' ? data.period : 1,
          subjectCode: String(data.subjectCode || 'ว14101'),
          subjectName: String(data.subjectName || 'วิทยาการคำนวณ'),
          topic: String(data.topic || ''),
          unitTitle: String(data.unitTitle || ''),
          roomLocation: String(data.roomLocation || 'ห้องปฏิบัติการคอมพิวเตอร์'),
          teacherName: String(data.teacherName || 'คุณครูผู้สอน'),
          ...(data.onlineMeetUrl ? { onlineMeetUrl: String(data.onlineMeetUrl) } : {}),
          colorTheme: String(data.colorTheme || 'from-indigo-600 to-purple-700'),
        };
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function createVirtualClassroomMaterialInFirestore(
  roomCode: string,
  material: DigitalLessonMaterial
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const id = await phpCreateVirtualClassroomMaterial(roomCode, material as unknown as Record<string, unknown>);
    return Boolean(id);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(material.id)) {
    return false;
  }

  const path = `virtualClassrooms/${cleanCode}/materials/${material.id}`;
  try {
    const cleanTags = Array.isArray(material.tags)
      ? material.tags
          .map((t) => clampStr(t, 40, ''))
          .filter(Boolean)
          .slice(0, 15)
      : [];

    const payload: Record<string, unknown> = {
      roomCode: cleanCode,
      title: clampStr(material.title, 200, 'สื่อการเรียนรู้') || 'สื่อการเรียนรู้',
      description: clampStr(material.description, 800, ''),
      fileType: material.fileType || 'pdf',
      fileTypeLabel: clampStr(material.fileTypeLabel, 80, 'ไฟล์ดิจิทัล') || 'ไฟล์ดิจิทัล',
      fileName: clampStr(material.fileName, 160, 'lesson.pdf') || 'lesson.pdf',
      fileSize: clampStr(material.fileSize, 40, '2.5 MB'),
      uploadedBy: clampStr(material.uploadedBy, 120, 'คุณครูผู้สอน') || 'คุณครูผู้สอน',
      unitTopic: clampStr(material.unitTopic, 160, 'หน่วยการเรียนรู้'),
      tags: cleanTags,
      previewSnippet: clampStr(material.previewSnippet, 2000, ''),
      downloadsCount: Math.max(0, Math.round(material.downloadsCount || 1)),
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanExternalUrl = clampStr(material.externalUrl, 400, '');
    if (cleanExternalUrl) payload.externalUrl = cleanExternalUrl;

    await setDoc(doc(db, 'virtualClassrooms', cleanCode, 'materials', material.id), payload, {
      merge: false,
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVirtualClassroomMaterialInFirestore(
  roomCode: string,
  materialId: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteVirtualClassroomMaterial(roomCode, materialId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(materialId)) {
    return false;
  }
  const path = `virtualClassrooms/${cleanCode}/materials/${materialId}`;
  try {
    await deleteDoc(doc(db, 'virtualClassrooms', cleanCode, 'materials', materialId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementVirtualClassroomMaterialDownloadInFirestore(
  roomCode: string,
  materialId: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpIncrementVirtualClassroomMaterialDownload(roomCode, materialId);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(materialId)) {
    return false;
  }
  const path = `virtualClassrooms/${cleanCode}/materials/${materialId}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'materials', materialId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const curr = Number(snap.data()?.downloadsCount || 0);
    await updateDoc(ref, {
      downloadsCount: Math.max(1, curr + 1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeVirtualClassroomMaterialsInFirestore(
  roomCode: string,
  onUpdate: (materials: DigitalLessonMaterial[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomMaterials(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}/materials`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanCode, 'materials'),
    where('roomCode', '==', cleanCode),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Array<DigitalLessonMaterial & { _sortMs: number }> = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toDate?.() || new Date();
        const fType = data.fileType;
        const safeType =
          fType === 'slides' ||
          fType === 'worksheet' ||
          fType === 'code' ||
          fType === 'video' ||
          fType === 'link'
            ? fType
            : 'pdf';
        return {
          id: d.id,
          roomCode: cleanCode,
          title: String(data.title || 'สื่อบทเรียน'),
          description: String(data.description || ''),
          fileType: safeType,
          fileTypeLabel: String(data.fileTypeLabel || 'ไฟล์ดิจิทัล'),
          fileName: String(data.fileName || 'lesson.pdf'),
          fileSize: String(data.fileSize || '2.5 MB'),
          downloadUrl: `#download-${d.id}`,
          ...(data.externalUrl ? { externalUrl: String(data.externalUrl) } : {}),
          uploadDate: formatThaiTimestamp(data.createdAt),
          uploadedBy: String(data.uploadedBy || 'คุณครูผู้สอน'),
          unitTopic: String(data.unitTopic || 'หน่วยการเรียนรู้'),
          tags: Array.isArray(data.tags) ? data.tags.map((t: unknown) => String(t)) : [],
          previewSnippet: String(data.previewSnippet || ''),
          downloadsCount: typeof data.downloadsCount === 'number' ? data.downloadsCount : 1,
          _sortMs: ts.getTime(),
        };
      });
      list.sort((a, b) => b._sortMs - a._sortMs);
      onUpdate(list.map(({ _sortMs, ...rest }) => rest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

export async function createVirtualClassroomPostInFirestore(
  roomCode: string,
  params: {
    postId: string;
    authorName: string;
    authorRole: 'teacher' | 'student';
    content: string;
    badge?: string;
  }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    const id = await phpCreateVirtualClassroomPost(roomCode, params as unknown as Record<string, unknown>);
    return Boolean(id);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(params.postId)) {
    return false;
  }

  const authorId = getLiveParticipantId();
  const safeRole: 'teacher' | 'student' =
    params.authorRole === 'teacher' && isCloudFirestoreReadyForUser() ? 'teacher' : 'student';
  const path = `virtualClassrooms/${cleanCode}/posts/${params.postId}`;

  try {
    const payload: Record<string, unknown> = {
      roomCode: cleanCode,
      authorId,
      authorName: clampStr(params.authorName, 120, 'นักเรียน') || 'นักเรียน',
      authorRole: safeRole,
      content: clampStr(params.content, 1000, '') || '-',
      likes: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanBadge = clampStr(params.badge, 60, '');
    if (cleanBadge) payload.badge = cleanBadge;

    await setDoc(doc(db, 'virtualClassrooms', cleanCode, 'posts', params.postId), payload, {
      merge: false,
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function likeVirtualClassroomPostInFirestore(
  roomCode: string,
  postId: string
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpLikeVirtualClassroomPost(roomCode, postId);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode) || !isSafeUid(postId)) {
    return false;
  }
  const path = `virtualClassrooms/${cleanCode}/posts/${postId}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanCode, 'posts', postId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const curr = Number(snap.data()?.likes || 0);
    await updateDoc(ref, {
      likes: Math.max(1, curr + 1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeVirtualClassroomPostsInFirestore(
  roomCode: string,
  onUpdate: (posts: ClassroomPost[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeVirtualClassroomPosts(roomCode, onUpdate);
  }
  const cleanCode = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanCode)) {
    onUpdate([]);
    return () => {};
  }

  const path = `virtualClassrooms/${cleanCode}/posts`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanCode, 'posts'),
    where('roomCode', '==', cleanCode),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Array<ClassroomPost & { _sortMs: number }> = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toDate?.() || new Date();
        return {
          id: d.id,
          authorName: String(data.authorName || 'นักเรียน'),
          authorRole: data.authorRole === 'teacher' ? 'teacher' : 'student',
          content: String(data.content || ''),
          timestamp: formatThaiTimeAgo(data.createdAt),
          likes: typeof data.likes === 'number' ? data.likes : 1,
          ...(data.badge ? { badge: String(data.badge) } : {}),
          _sortMs: ts.getTime(),
        };
      });
      list.sort((a, b) => b._sortMs - a._sortMs);
      onUpdate(list.map(({ _sortMs, ...rest }) => rest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handledErr) {
        if (onError) onError(handledErr);
      }
    }
  );
}

// =========================================================================
// Cross-Device Progress Hydration & Zero-PII Public Leaderboard
// =========================================================================

export interface CloudUserProgressState {
  uid: string;
  points: number;
  moduleProgress: {
    safety: boolean;
    thinking: boolean;
    codingLab: boolean;
    showcase: boolean;
  };
  unlockedRewardIds: string[];
  claimedActivities: string[];
  unlockedBadgeIds: string[];
  enrolledClassroomCode?: string;
  todayGoal?: TodayLearningGoal | null;
}

export interface CloudLoadedUserState {
  uid: string;
  progress: CloudUserProgressState | null;
  profilePatch: Partial<UserProfile>;
}

const VALID_GOAL_CATEGORIES = new Set(['coding', 'hardware', 'thinking', 'safety', 'reflection']);

function sanitizeTodayGoalForFirestore(goal: TodayLearningGoal | null | undefined): Record<string, unknown> | undefined {
  if (!goal || !goal.goal || !goal.goal.trim()) return undefined;
  const cat = VALID_GOAL_CATEGORIES.has(goal.category) ? goal.category : 'coding';
  return {
    id: clampStr(goal.id, 80, `goal_${Date.now()}`) || `goal_${Date.now()}`,
    goal: clampStr(goal.goal, 300, 'ทบทวนบทเรียนวันนี้'),
    completed: Boolean(goal.completed),
    category: cat,
    createdAt: clampStr(goal.createdAt, 40, '08:00') || '08:00',
    ...(goal.completedAt ? { completedAt: clampStr(goal.completedAt, 40, '') } : {}),
    date: clampStr(goal.date, 20, new Date().toISOString().slice(0, 10)) || new Date().toISOString().slice(0, 10),
    ...(typeof goal.pointsClaimed === 'boolean' ? { pointsClaimed: goal.pointsClaimed } : {}),
  };
}

export async function loadUserStateFromFirestore(): Promise<CloudLoadedUserState | null> {
  if (isPhpBackendMode()) {
    return phpLoadUserState();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return null;
  }

  const progressRef = doc(db, 'users', user.uid, 'progress', 'state');
  const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  const [progressRes, publicRes, privateRes] = await Promise.allSettled([
    getDoc(progressRef),
    getDoc(publicRef),
    getDoc(privateRef),
  ]);

  let progress: CloudUserProgressState | null = null;
  if (progressRes.status === 'fulfilled' && progressRes.value.exists()) {
    const d = progressRes.value.data();
    const mp = (d.moduleProgress && typeof d.moduleProgress === 'object' ? d.moduleProgress : {}) as Record<string, unknown>;
    const rawGoal = d.todayGoal && typeof d.todayGoal === 'object' ? (d.todayGoal as Record<string, unknown>) : null;
    progress = {
      uid: user.uid,
      points: typeof d.points === 'number' && Number.isFinite(d.points) ? Math.max(0, Math.round(d.points)) : 0,
      moduleProgress: {
        safety: Boolean(mp.safety),
        thinking: Boolean(mp.thinking),
        codingLab: Boolean(mp.codingLab),
        showcase: Boolean(mp.showcase),
      },
      unlockedRewardIds: Array.isArray(d.unlockedRewardIds)
        ? d.unlockedRewardIds.filter((x): x is string => typeof x === 'string').slice(0, 100)
        : [],
      claimedActivities: Array.isArray(d.claimedActivities)
        ? d.claimedActivities.filter((x): x is string => typeof x === 'string').slice(0, 500)
        : [],
      unlockedBadgeIds: Array.isArray(d.unlockedBadgeIds)
        ? d.unlockedBadgeIds.filter((x): x is string => typeof x === 'string').slice(0, 60)
        : [],
      ...(typeof d.enrolledClassroomCode === 'string' && d.enrolledClassroomCode
        ? { enrolledClassroomCode: clampStr(d.enrolledClassroomCode, 20, '') }
        : {}),
      ...(rawGoal && typeof rawGoal.goal === 'string'
        ? {
            todayGoal: {
              id: String(rawGoal.id || `goal_${Date.now()}`),
              goal: String(rawGoal.goal),
              completed: Boolean(rawGoal.completed),
              category: (VALID_GOAL_CATEGORIES.has(String(rawGoal.category))
                ? String(rawGoal.category)
                : 'coding') as TodayLearningGoal['category'],
              createdAt: String(rawGoal.createdAt || ''),
              ...(typeof rawGoal.completedAt === 'string' ? { completedAt: rawGoal.completedAt } : {}),
              date: String(rawGoal.date || new Date().toISOString().slice(0, 10)),
              pointsClaimed: Boolean(rawGoal.pointsClaimed),
            },
          }
        : {}),
    };
  }

  const profilePatch: Partial<UserProfile> = {};
  if (publicRes.status === 'fulfilled' && publicRes.value.exists()) {
    const pub = publicRes.value.data();
    if (typeof pub.displayName === 'string' && pub.displayName) profilePatch.name = pub.displayName;
    if (typeof pub.nickname === 'string') profilePatch.nickname = pub.nickname;
    if (typeof pub.avatarEmoji === 'string' && pub.avatarEmoji) profilePatch.avatarEmoji = pub.avatarEmoji;
    if (typeof pub.avatarId === 'string' && pub.avatarId) profilePatch.avatarId = pub.avatarId;
    if (typeof pub.themeColor === 'string' && pub.themeColor) profilePatch.themeColor = pub.themeColor;
    if (typeof pub.grade === 'string' && pub.grade) profilePatch.grade = pub.grade;
    if (typeof pub.school === 'string' && pub.school) profilePatch.school = pub.school;
    if (typeof pub.selectedTitle === 'string' && pub.selectedTitle) profilePatch.selectedTitle = pub.selectedTitle;
    if (typeof pub.streakDays === 'number' && Number.isFinite(pub.streakDays)) profilePatch.streakDays = pub.streakDays;
    if (typeof pub.enrolledClassroomCode === 'string' && pub.enrolledClassroomCode) {
      profilePatch.enrolledClassroomCode = pub.enrolledClassroomCode;
    }
    if (
      pub.codingLevel === 'Beginner' ||
      pub.codingLevel === 'Intermediate' ||
      pub.codingLevel === 'Advanced'
    ) {
      profilePatch.codingLevel = pub.codingLevel;
    }
    if (!progress && typeof pub.points === 'number' && Number.isFinite(pub.points)) {
      profilePatch.points = Math.max(0, Math.round(pub.points));
    }
  }

  if (privateRes.status === 'fulfilled' && privateRes.value.exists()) {
    const priv = privateRes.value.data();
    if (typeof priv.studentId === 'string' && priv.studentId) profilePatch.studentId = priv.studentId;
    if (typeof priv.contactEmail === 'string' && priv.contactEmail) profilePatch.contactEmail = priv.contactEmail;
    if (typeof priv.bio === 'string') profilePatch.bio = priv.bio;
    if (typeof priv.motto === 'string') profilePatch.motto = priv.motto;
  }

  if (!progress && Object.keys(profilePatch).length === 0) {
    return null;
  }

  return {
    uid: user.uid,
    progress,
    profilePatch,
  };
}

export async function saveUserProgressToFirestore(params: {
  points: number;
  moduleProgress: {
    safety: boolean;
    thinking: boolean;
    codingLab: boolean;
    showcase: boolean;
  };
  unlockedRewardIds: string[];
  claimedActivities: string[];
  unlockedBadgeIds: string[];
  enrolledClassroomCode?: string;
  todayGoal?: TodayLearningGoal | null;
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveUserProgress(params);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }

  const path = `users/${user.uid}/progress/state`;
  try {
    const ref = doc(db, 'users', user.uid, 'progress', 'state');
    const existingSnap = await getDoc(ref);
    const safePoints = Math.max(0, Math.min(1_000_000, Math.round(params.points || 0)));
    const prevPoints = existingSnap.exists() ? Number(existingSnap.data()?.points || 0) : 0;
    const boundedPoints = existingSnap.exists()
      ? Math.min(safePoints, prevPoints + 1000)
      : Math.min(5000, safePoints);

    const sanitizedRewards = (params.unlockedRewardIds || [])
      .filter((x) => typeof x === 'string' && x.length > 0)
      .map((x) => clampStr(x, 80, ''))
      .slice(0, 100);
    const sanitizedClaimed = (params.claimedActivities || [])
      .filter((x) => typeof x === 'string' && x.length > 0)
      .map((x) => clampStr(x, 120, ''))
      .slice(-500);
    const sanitizedBadges = (params.unlockedBadgeIds || [])
      .filter((x) => typeof x === 'string' && x.length > 0)
      .map((x) => clampStr(x, 80, ''))
      .slice(0, 60);
    const sanitizedGoal = sanitizeTodayGoalForFirestore(params.todayGoal);

    const payload: Record<string, unknown> = {
      uid: user.uid,
      points: boundedPoints,
      moduleProgress: {
        safety: Boolean(params.moduleProgress?.safety),
        thinking: Boolean(params.moduleProgress?.thinking),
        codingLab: Boolean(params.moduleProgress?.codingLab),
        showcase: Boolean(params.moduleProgress?.showcase),
      },
      unlockedRewardIds: sanitizedRewards,
      claimedActivities: sanitizedClaimed,
      unlockedBadgeIds: sanitizedBadges,
      ...(params.enrolledClassroomCode
        ? { enrolledClassroomCode: clampStr(params.enrolledClassroomCode, 20, '') }
        : {}),
      ...(sanitizedGoal ? { todayGoal: sanitizedGoal } : {}),
      createdAt: existingSnap.exists()
        ? existingSnap.data()?.createdAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertPublicLeaderboardInFirestore(
  profile: UserProfile,
  points: number,
  completedModulesCount: number,
  skillScores?: {
    safety: number;
    thinking: number;
    codingLab: number;
    showcase: number;
  }
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpUpsertPublicLeaderboard(profile, points, completedModulesCount, skillScores);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return false;
  }
  if (profile.role === 'admin' || (typeof profile.id === 'string' && profile.id.startsWith('admin_'))) {
    return false;
  }

  const path = `publicLeaderboard/${user.uid}`;
  try {
    const ref = doc(db, 'publicLeaderboard', user.uid);
    const existingSnap = await getDoc(ref);
    const safePoints = Math.max(0, Math.min(1_000_000, Math.round(points || 0)));
    const prevPoints = existingSnap.exists() ? Number(existingSnap.data()?.points || 0) : 0;
    const boundedPoints = existingSnap.exists()
      ? Math.min(safePoints, prevPoints + 1000)
      : Math.min(5000, safePoints);
    const safeCompleted = Math.max(0, Math.min(4, Math.round(completedModulesCount || 0)));
    const prevStreak = existingSnap.exists() ? Number(existingSnap.data()?.streakDays || 1) : 1;
    const rawStreak = Math.max(1, Math.min(3650, Math.round(profile.streakDays || 1)));
    const boundedStreak = existingSnap.exists() ? Math.min(rawStreak, prevStreak + 2) : rawStreak;

    const clampSkill = (val: unknown): number =>
      typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 0;

    const rawSanitizedSkillScores = skillScores
      ? {
          safety: clampSkill(skillScores.safety),
          thinking: clampSkill(skillScores.thinking),
          codingLab: clampSkill(skillScores.codingLab),
          showcase: clampSkill(skillScores.showcase),
        }
      : undefined;
    const hasPositiveIncomingSkills = Boolean(
      rawSanitizedSkillScores &&
        (rawSanitizedSkillScores.safety > 0 ||
          rawSanitizedSkillScores.thinking > 0 ||
          rawSanitizedSkillScores.codingLab > 0 ||
          rawSanitizedSkillScores.showcase > 0)
    );
    const existingSkillScores = existingSnap.exists()
      ? parseSkillScoresMap(existingSnap.data()?.skillScores)
      : undefined;
    const hasPositiveExistingSkills = Boolean(
      existingSkillScores &&
        (existingSkillScores.safety > 0 ||
          existingSkillScores.thinking > 0 ||
          existingSkillScores.codingLab > 0 ||
          existingSkillScores.showcase > 0)
    );
    const sanitizedSkillScores = hasPositiveIncomingSkills
      ? rawSanitizedSkillScores
      : safeCompleted > 0
      ? hasPositiveExistingSkills
        ? existingSkillScores
        : undefined
      : rawSanitizedSkillScores;

    const avatarColor =
      profile.themeColor === 'amber'
        ? 'bg-amber-500'
        : profile.themeColor === 'emerald'
        ? 'bg-emerald-500'
        : 'bg-indigo-500';

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: clampStr(profile.name, 120, 'ผู้เรียน Coder Kids') || 'ผู้เรียน Coder Kids',
      nickname: clampStr(sanitizeStudentNickname(profile.name, profile.nickname), 60, ''),
      avatarEmoji: clampStr(profile.avatarEmoji, 16, '🐱') || '🐱',
      avatarColor,
      grade: clampStr(profile.grade, 60, 'ประถมศึกษาปีที่ 4/1') || 'ประถมศึกษาปีที่ 4/1',
      school: clampStr(profile.school, 120, 'โรงเรียนอนุบาลนราธิวาส') || 'โรงเรียนอนุบาลนราธิวาส',
      classroomCode: clampStr(profile.enrolledClassroomCode || 'COD-2026', 20, 'COD-2026'),
      badgeTitle: clampStr(
        profile.selectedTitle || (safeCompleted >= 3 ? 'ระดับผู้เชี่ยวชาญ (Master)' : 'นักคิดรุ่นเยาว์'),
        100,
        'นักคิดรุ่นเยาว์'
      ),
      points: boundedPoints,
      completedModulesCount: safeCompleted,
      streakDays: boundedStreak,
      ...(sanitizedSkillScores ? { skillScores: sanitizedSkillScores } : {}),
      status: 'active',
      createdAt: existingSnap.exists()
        ? existingSnap.data()?.createdAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function parseSkillScoresMap(
  raw: unknown
): { safety: number; thinking: number; codingLab: number; showcase: number } | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const clamp = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null;
  const safety = clamp(obj.safety);
  const thinking = clamp(obj.thinking);
  const codingLab = clamp(obj.codingLab);
  const showcase = clamp(obj.showcase);
  if (safety === null || thinking === null || codingLab === null || showcase === null) {
    return undefined;
  }
  return { safety, thinking, codingLab, showcase };
}

function mapPublicLeaderboardDoc(
  id: string,
  data: Record<string, unknown>,
  currentUid: string
): LeaderboardEntry {
  const skillScores = parseSkillScoresMap(data.skillScores);
  const studentName = String(data.displayName || 'ผู้เรียน Coder Kids');
  return {
    id,
    studentName,
    nickname: typeof data.nickname === 'string' ? sanitizeStudentNickname(studentName, data.nickname) : '',
    avatarColor: typeof data.avatarColor === 'string' ? data.avatarColor : 'bg-indigo-500',
    avatarEmoji: typeof data.avatarEmoji === 'string' ? data.avatarEmoji : '🐱',
    grade: String(data.grade || 'ประถมศึกษาปีที่ 4/1'),
    school: String(data.school || 'โรงเรียนอนุบาลนราธิวาส'),
    classroomCode: typeof data.classroomCode === 'string' ? data.classroomCode : 'COD-2026',
    badgeTitle: typeof data.badgeTitle === 'string' ? data.badgeTitle : 'นักคิดรุ่นเยาว์',
    points:
      typeof data.points === 'number' && Number.isFinite(data.points)
        ? Math.max(0, Math.round(data.points))
        : 0,
    completedModules:
      typeof data.completedModulesCount === 'number' && Number.isFinite(data.completedModulesCount)
        ? Math.max(0, Math.min(4, Math.round(data.completedModulesCount)))
        : 0,
    streakDays:
      typeof data.streakDays === 'number' && Number.isFinite(data.streakDays)
        ? Math.max(1, Math.round(data.streakDays))
        : 1,
    ...(skillScores ? { skillScores } : {}),
    isCurrentUser: id === currentUid,
  };
}

export async function listPublicLeaderboardFromFirestore(): Promise<LeaderboardEntry[]> {
  if (isPhpBackendMode()) {
    return phpListPublicLeaderboard();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) {
    return [];
  }

  const path = 'publicLeaderboard';
  try {
    const q = query(
      collection(db, 'publicLeaderboard'),
      where('status', '==', 'active'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPublicLeaderboardDoc(d.id, d.data(), user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublicLeaderboardInFirestore(
  onUpdate: (entries: LeaderboardEntry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribePublicLeaderboard(onUpdate);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) {
    onUpdate([]);
    return () => {};
  }

  const path = 'publicLeaderboard';
  const currentUid = user.uid;
  const q = query(
    collection(db, 'publicLeaderboard'),
    where('status', '==', 'active'),
    limit(200)
  );

  return onSnapshot(
    q,
    (snap) => {
      const entries = snap.docs.map((d) => mapPublicLeaderboardDoc(d.id, d.data(), currentUid));
      onUpdate(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export interface LiveStudentLeaderboardTelemetry {
  uid: string;
  displayName: string;
  nickname: string;
  avatarEmoji: string;
  grade: string;
  school: string;
  points: number;
  completedModulesCount: number;
  updatedAtMs: number;
  updatedAtLabel: string;
}

export function subscribeStudentTelemetryLeaderboardInFirestore(
  onUpdate: (items: LiveStudentLeaderboardTelemetry[], meta: { fromCache: boolean; hasPendingWrites: boolean }) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribePublicLeaderboard((entries) => {
      onUpdate(
        entries.map((e) => ({
          uid: e.id,
          displayName: e.studentName,
          nickname: e.nickname || '',
          avatarEmoji: e.avatarEmoji || '🐱',
          grade: e.grade,
          school: e.school,
          points: e.points,
          completedModulesCount: e.completedModules,
          updatedAtMs: Date.now(),
          updatedAtLabel: 'อัปเดตจาก MySQL',
        })),
        { fromCache: false, hasPendingWrites: false }
      );
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return () => {};
  }

  const path = 'publicLeaderboard';
  const q = query(
    collection(db, 'publicLeaderboard'),
    where('status', '==', 'active'),
    limit(120)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: LiveStudentLeaderboardTelemetry[] = [];
      for (const d of snap.docs) {
        const uid = d.id;
        if (!isSafeUid(uid)) continue;
        const data = d.data();
        const updatedMs =
          typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : 0;
        const updatedAtLabel = updatedMs
          ? new Date(updatedMs).toLocaleString('th-TH', {
              timeZone: 'Asia/Bangkok',
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })
          : '';
        const displayName = String(data.displayName || 'ผู้เรียน Coder Kids').trim() || 'ผู้เรียน Coder Kids';
        items.push({
          uid,
          displayName,
          nickname: typeof data.nickname === 'string' ? sanitizeStudentNickname(displayName, data.nickname) : '',
          avatarEmoji:
            typeof data.avatarEmoji === 'string' && data.avatarEmoji.trim()
              ? data.avatarEmoji.trim()
              : '🐱',
          grade: String(data.grade || 'ประถมศึกษาปีที่ 4/1').trim() || 'ประถมศึกษาปีที่ 4/1',
          school:
            String(data.school || 'โรงเรียนอนุบาลนราธิวาส').trim() || 'โรงเรียนอนุบาลนราธิวาส',
          points:
            typeof data.points === 'number' && Number.isFinite(data.points)
              ? Math.max(0, Math.round(data.points))
              : 0,
          completedModulesCount:
            typeof data.completedModulesCount === 'number' &&
            Number.isFinite(data.completedModulesCount)
              ? Math.max(0, Math.min(4, Math.round(data.completedModulesCount)))
              : 0,
          updatedAtMs: updatedMs,
          updatedAtLabel,
        });
      }
      onUpdate(items, {
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export interface CloudStudentTelemetryRecord {
  uid: string;
  studentId: string;
  displayName: string;
  nickname: string;
  avatarEmoji: string;
  grade: string;
  school: string;
  classroomCode: string;
  email: string;
  points: number;
  completedModulesCount: number;
  streakDays: number;
  moduleProgress?: {
    safety: boolean;
    thinking: boolean;
    codingLab: boolean;
    showcase: boolean;
  };
  skillScores?: {
    safety: number;
    thinking: number;
    codingLab: number;
    showcase: number;
  };
  claimedActivitiesCount: number;
  claimedActivities?: string[];
  unlockedBadgesCount: number;
  examAttempts: Array<{
    id: string;
    examMode: 'mock_onet' | 'exam_arena';
    title: string;
    score: number;
    maxScore: number;
    percent: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    tabSwitchCount: number;
    weakestIndicator: string;
    indicatorSummary: string[];
    createdAtMs: number;
  }>;
  gradedHomework?: Array<{
    id: string;
    topic: string;
    title: string;
    gradeScore: number;
  }>;
  updatedAtLabel: string;
  updatedAtMs?: number;
}

const STUDENTS_TELEMETRY_CACHE_TTL_MS = 60_000;
let studentsTelemetryCache: {
  key: string;
  fetchedAt: number;
  data: CloudStudentTelemetryRecord[];
} | null = null;

export function invalidateStudentsTelemetryCache(): void {
  studentsTelemetryCache = null;
}

/**
 * Fetches all real students who signed in with Google/school email and synced to Cloud Firestore.
 * Uses bounded queries on publicLeaderboard and (for teacher/admin accounts) enriches each student
 * with their real progress state, school email/studentId, graded homework, and O-NET exam history.
 * Includes a 60-second in-memory TTL cache to protect Firestore read quotas.
 */
export async function listAllStudentsTelemetryFromFirestore(
  maxStudents = 200,
  options?: { forceRefresh?: boolean }
): Promise<CloudStudentTelemetryRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListAllStudentsTelemetry();
    return rows.slice(0, maxStudents).map((r) => ({
      uid: String(r.uid),
      studentId: String(r.studentId || ''),
      displayName: String(r.name || 'ผู้เรียน'),
      nickname: String(r.nickname || ''),
      avatarEmoji: String(r.avatar || '🦊'),
      grade: String(r.grade || 'ป.4/1'),
      school: String(r.school || ''),
      classroomCode: String(r.enrolledClassroomCode || ''),
      email: '',
      points: Number(r.points || 0),
      completedModulesCount: Number(r.completedModulesCount || 0),
      streakDays: Number(r.streakDays || 1),
      moduleProgress: r.moduleProgress,
      claimedActivities: Array.isArray(r.claimedActivities)
        ? r.claimedActivities.filter((x: unknown): x is string => typeof x === 'string').slice(-500)
        : undefined,
      claimedActivitiesCount: Array.isArray(r.claimedActivities) ? r.claimedActivities.length : 0,
      unlockedBadgesCount: Array.isArray(r.unlockedBadgeIds) ? r.unlockedBadgeIds.length : 0,
      examAttempts: [],
      updatedAtLabel: String(r.updatedAt || ''),
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return [];
  }

  const boundedLimit = Math.max(1, Math.min(200, Math.round(maxStudents)));
  const cacheKey = `${user.uid}:${boundedLimit}`;
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    studentsTelemetryCache &&
    studentsTelemetryCache.key === cacheKey &&
    now - studentsTelemetryCache.fetchedAt < STUDENTS_TELEMETRY_CACHE_TTL_MS
  ) {
    return studentsTelemetryCache.data.map((entry) => ({
      ...entry,
      moduleProgress: entry.moduleProgress ? { ...entry.moduleProgress } : undefined,
      skillScores: entry.skillScores ? { ...entry.skillScores } : undefined,
      claimedActivities: entry.claimedActivities ? [...entry.claimedActivities] : undefined,
      examAttempts: [...entry.examAttempts],
      gradedHomework: entry.gradedHomework ? [...entry.gradedHomework] : undefined,
    }));
  }

  const studentsByUid = new Map<string, CloudStudentTelemetryRecord>();

  // 1. Primary roster discovery from /publicLeaderboard (active students synced via Google OAuth)
  try {
    const q = query(
      collection(db, 'publicLeaderboard'),
      where('status', '==', 'active'),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const uid = d.id;
      if (!isSafeUid(uid)) continue;
      const data = d.data();
      const updatedMs =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : 0;
      const updatedAtLabel = updatedMs
        ? new Date(updatedMs).toLocaleString('th-TH', {
            timeZone: 'Asia/Bangkok',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      const parsedSkillScores = parseSkillScoresMap(data.skillScores);
      const displayName = String(data.displayName || 'ผู้เรียน Coder Kids').trim() || 'ผู้เรียน Coder Kids';
      studentsByUid.set(uid, {
        uid,
        studentId: '',
        displayName,
        nickname: typeof data.nickname === 'string' ? sanitizeStudentNickname(displayName, data.nickname) : '',
        avatarEmoji: typeof data.avatarEmoji === 'string' && data.avatarEmoji.trim() ? data.avatarEmoji.trim() : '🐱',
        grade: String(data.grade || 'ประถมศึกษาปีที่ 4/1').trim() || 'ประถมศึกษาปีที่ 4/1',
        school: String(data.school || 'โรงเรียนอนุบาลนราธิวาส').trim() || 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: typeof data.classroomCode === 'string' ? data.classroomCode.trim() : 'COD-2026',
        email: '',
        points:
          typeof data.points === 'number' && Number.isFinite(data.points)
            ? Math.max(0, Math.round(data.points))
            : 0,
        completedModulesCount:
          typeof data.completedModulesCount === 'number' && Number.isFinite(data.completedModulesCount)
            ? Math.max(0, Math.min(4, Math.round(data.completedModulesCount)))
            : 0,
        streakDays:
          typeof data.streakDays === 'number' && Number.isFinite(data.streakDays)
            ? Math.max(1, Math.round(data.streakDays))
            : 1,
        ...(parsedSkillScores ? { skillScores: parsedSkillScores } : {}),
        claimedActivitiesCount: 0,
        unlockedBadgesCount: 0,
        examAttempts: [],
        gradedHomework: [],
        updatedAtLabel,
        updatedAtMs: updatedMs,
      });
    }
  } catch (error) {
    console.warn('Could not list publicLeaderboard for teacher telemetry:', error);
  }

  // 2. Secondary discovery & graded homework aggregation from /homeworkSubmissions (admin only)
  const callerEmail = (user.email || '').trim().toLowerCase();
  const isBootstrappedTeacher = KNOWN_ADMIN_EMAILS.some(
    (known) => callerEmail === known.toLowerCase()
  );

  const homeworkByUid = new Map<
    string,
    Array<{ id: string; topic: string; title: string; gradeScore: number }>
  >();

  if (isBootstrappedTeacher) {
    try {
      const hwSnap = await getDocs(query(collection(db, 'homeworkSubmissions'), limit(120)));
      for (const d of hwSnap.docs) {
        const data = d.data();
        const uid = typeof data.ownerId === 'string' ? data.ownerId.trim() : '';
        if (!isSafeUid(uid)) continue;

        if (!studentsByUid.has(uid)) {
          studentsByUid.set(uid, {
            uid,
            studentId: '',
            displayName: String(data.studentName || 'ผู้เรียน Coder Kids').trim() || 'ผู้เรียน Coder Kids',
            nickname: '',
            avatarEmoji: '🐱',
            grade: String(data.studentClass || 'ประถมศึกษาปีที่ 4/1').trim() || 'ประถมศึกษาปีที่ 4/1',
            school: 'โรงเรียนอนุบาลนราธิวาส',
            classroomCode: 'COD-2026',
            email: '',
            points: 0,
            completedModulesCount: 0,
            streakDays: 1,
            claimedActivitiesCount: 0,
            unlockedBadgesCount: 0,
            examAttempts: [],
            gradedHomework: [],
            updatedAtLabel: '',
          });
        }

        if (data.status === 'graded' && Number(data.gradeScore) > 0) {
          const score = Math.max(1, Math.min(5, Math.round(Number(data.gradeScore))));
          const list = homeworkByUid.get(uid) || [];
          list.push({
            id: d.id,
            topic: String(data.topic || ''),
            title: String(data.title || ''),
            gradeScore: score,
          });
          homeworkByUid.set(uid, list);
        }
      }
    } catch {
      // Non-admin or empty homework collection — continue with discovered students
    }
  }

  // Attach aggregated graded homework to each student record
  for (const [uid, hwList] of homeworkByUid.entries()) {
    const entry = studentsByUid.get(uid);
    if (entry) {
      entry.gradedHomework = hwList;
    }
  }

  // 3. Enrich discovered students with their real private info (school email & studentId),
  //    4-module progress state, and O-NET/Exam Arena history (prioritize highest XP / completed modules)
  const allEntries = Array.from(studentsByUid.values()).sort(
    (a, b) =>
      b.points - a.points ||
      b.completedModulesCount - a.completedModulesCount ||
      (b.updatedAtMs || 0) - (a.updatedAtMs || 0)
  );
  const enrichTargets = allEntries.slice(0, 120);
  const BATCH_SIZE = 8;

  for (let i = 0; i < enrichTargets.length; i += BATCH_SIZE) {
    const batch = enrichTargets.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (entry) => {
        const [privateSnap, progressSnap, examSnap] = await Promise.all([
          getDoc(doc(db, 'users', entry.uid, 'private', 'info')).catch(() => null),
          getDoc(doc(db, 'users', entry.uid, 'progress', 'state')).catch(() => null),
          getDocs(
            query(
              collection(db, 'users', entry.uid, 'examHistory'),
              where('uid', '==', entry.uid),
              limit(15)
            )
          ).catch(() => null),
        ]);

        if (privateSnap && privateSnap.exists()) {
          const pData = privateSnap.data();
          if (typeof pData.contactEmail === 'string' && pData.contactEmail.trim()) {
            entry.email = pData.contactEmail.trim().toLowerCase();
          }
          if (typeof pData.studentId === 'string' && pData.studentId.trim()) {
            entry.studentId = pData.studentId.trim();
          }
        }

        if (progressSnap && progressSnap.exists()) {
          const prog = progressSnap.data();
          const progPoints = Number(prog.points);
          if (Number.isFinite(progPoints) && progPoints > entry.points) {
            entry.points = Math.max(0, Math.round(progPoints));
          }
          if (prog.moduleProgress && typeof prog.moduleProgress === 'object') {
            const mp = {
              safety: Boolean(prog.moduleProgress.safety),
              thinking: Boolean(prog.moduleProgress.thinking),
              codingLab: Boolean(prog.moduleProgress.codingLab),
              showcase: Boolean(prog.moduleProgress.showcase),
            };
            entry.moduleProgress = mp;
            entry.completedModulesCount = Object.values(mp).filter(Boolean).length;
          }
          if (Array.isArray(prog.claimedActivities)) {
            const validClaimed = prog.claimedActivities
              .filter((x): x is string => typeof x === 'string')
              .slice(-500);
            entry.claimedActivities = validClaimed;
            entry.claimedActivitiesCount = validClaimed.length;
          }
          if (Array.isArray(prog.unlockedBadgeIds)) {
            entry.unlockedBadgesCount = prog.unlockedBadgeIds.length;
          }
          if (typeof prog.updatedAt?.toMillis === 'function') {
            const progUpdatedMs = prog.updatedAt.toMillis();
            if (!entry.updatedAtMs || progUpdatedMs > entry.updatedAtMs) {
              entry.updatedAtMs = progUpdatedMs;
              entry.updatedAtLabel = new Date(progUpdatedMs).toLocaleString('th-TH', {
                timeZone: 'Asia/Bangkok',
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });
            }
          }
        }

        if (examSnap && !examSnap.empty) {
          entry.examAttempts = examSnap.docs
            .map((ed) => {
              const edata = ed.data();
              return {
                id: ed.id,
                examMode: (edata.examMode === 'exam_arena' ? 'exam_arena' : 'mock_onet') as
                  | 'mock_onet'
                  | 'exam_arena',
                title: String(edata.title || 'แบบทดสอบ O-NET'),
                score: Math.max(0, Math.round(Number(edata.score || 0))),
                maxScore: Math.max(1, Math.round(Number(edata.maxScore || 100))),
                percent: Math.max(0, Math.min(100, Math.round(Number(edata.percent || 0)))),
                correctCount: Math.max(0, Math.round(Number(edata.correctCount || 0))),
                totalQuestions: Math.max(1, Math.round(Number(edata.totalQuestions || 1))),
                durationSeconds: Math.max(0, Math.round(Number(edata.durationSeconds || 0))),
                tabSwitchCount: Math.max(0, Math.round(Number(edata.tabSwitchCount || 0))),
                weakestIndicator: String(edata.weakestIndicator || ''),
                indicatorSummary: Array.isArray(edata.indicatorSummary)
                  ? edata.indicatorSummary.map(String)
                  : [],
                createdAtMs:
                  typeof edata.createdAt?.toMillis === 'function'
                    ? edata.createdAt.toMillis()
                    : Date.now(),
              };
            })
            .sort((a, b) => a.createdAtMs - b.createdAtMs);
        }

        // Infer studentId from school email prefix (e.g. 10894@anubalnara.ac.th -> 10894) if still missing
        if (!entry.studentId && entry.email && entry.email.includes('@')) {
          entry.studentId = entry.email.split('@')[0].trim();
        }
        if (!entry.studentId) {
          entry.studentId = `FS-${entry.uid.slice(0, 6).toUpperCase()}`;
        }
      })
    );
  }

  for (const entry of allEntries) {
    if (!entry.studentId && entry.email && entry.email.includes('@')) {
      entry.studentId = entry.email.split('@')[0].trim();
    }
    if (!entry.studentId) {
      entry.studentId = `FS-${entry.uid.slice(0, 6).toUpperCase()}`;
    }
  }

  studentsTelemetryCache = {
    key: cacheKey,
    fetchedAt: Date.now(),
    data: allEntries,
  };

  return allEntries;
}

// ---------------------------------------------------------------------------
// Isolated Battle XP Wallet Cloud Sync (/users/{uid}/battleStats/state)
// ---------------------------------------------------------------------------
export interface CloudUserBattleStats {
  uid: string;
  totalBattlePoints: number;
  codingBattlePoints: number;
  onetBattlePoints: number;
  teamBattlePoints: number;
  quickBattlePoints: number;
  unlockedRewardIds: string[];
  claimedActivities: string[];
  recentLogs: string[];
}

export async function loadBattlePointsFromFirestore(): Promise<CloudUserBattleStats | null> {
  if (isPhpBackendMode()) {
    return phpLoadBattlePoints();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return null;

  const path = `users/${user.uid}/battleStats/state`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'battleStats', 'state'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || user.uid),
      totalBattlePoints: Math.max(0, Math.round(Number(d.totalBattlePoints || 0))),
      codingBattlePoints: Math.max(0, Math.round(Number(d.codingBattlePoints || 0))),
      onetBattlePoints: Math.max(0, Math.round(Number(d.onetBattlePoints || 0))),
      teamBattlePoints: Math.max(0, Math.round(Number(d.teamBattlePoints || 0))),
      quickBattlePoints: Math.max(0, Math.round(Number(d.quickBattlePoints || 0))),
      unlockedRewardIds: Array.isArray(d.unlockedRewardIds) ? d.unlockedRewardIds.map(String) : [],
      claimedActivities: Array.isArray(d.claimedActivities) ? d.claimedActivities.map(String) : [],
      recentLogs: Array.isArray(d.recentLogs) ? d.recentLogs.map(String) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBattlePointsToFirestore(params: {
  totalBattlePoints: number;
  codingBattlePoints: number;
  onetBattlePoints: number;
  teamBattlePoints: number;
  quickBattlePoints: number;
  unlockedRewardIds: string[];
  claimedActivities: string[];
  recentLogs: string[];
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveBattlePoints(params as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;

  const path = `users/${user.uid}/battleStats/state`;
  try {
    const ref = doc(db, 'users', user.uid, 'battleStats', 'state');
    const existingSnap = await getDoc(ref);
    const safeTotal = Math.max(0, Math.min(1_000_000, Math.round(params.totalBattlePoints || 0)));
    const prevTotal = existingSnap.exists() ? Number(existingSnap.data()?.totalBattlePoints || 0) : 0;
    const boundedTotal = existingSnap.exists()
      ? Math.min(safeTotal, prevTotal + 1500)
      : Math.min(5000, safeTotal);

    const payload: Record<string, unknown> = {
      uid: user.uid,
      totalBattlePoints: boundedTotal,
      codingBattlePoints: Math.max(0, Math.min(1_000_000, Math.round(params.codingBattlePoints || 0))),
      onetBattlePoints: Math.max(0, Math.min(1_000_000, Math.round(params.onetBattlePoints || 0))),
      teamBattlePoints: Math.max(0, Math.min(1_000_000, Math.round(params.teamBattlePoints || 0))),
      quickBattlePoints: Math.max(0, Math.min(1_000_000, Math.round(params.quickBattlePoints || 0))),
      unlockedRewardIds: (params.unlockedRewardIds || []).map((x) => clampStr(x, 80, '')).filter(Boolean).slice(0, 100),
      claimedActivities: (params.claimedActivities || []).map((x) => clampStr(x, 120, '')).filter(Boolean).slice(-500),
      recentLogs: (params.recentLogs || []).map((x) => clampStr(x, 240, '')).filter(Boolean).slice(0, 50),
      createdAt: existingSnap.exists() ? existingSnap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Mock O-NET & Exam Arena Cloud History (/users/{uid}/examHistory/{attemptId})
// ---------------------------------------------------------------------------
export interface CloudExamHistoryAttempt {
  id: string;
  uid: string;
  examMode: 'mock_onet' | 'exam_arena';
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  tabSwitchCount: number;
  weakestIndicator: string;
  indicatorSummary: string[];
  notes?: string;
  createdAtMs: number;
}

export async function saveExamAttemptToFirestore(params: {
  attemptId?: string;
  examMode: 'mock_onet' | 'exam_arena';
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  tabSwitchCount: number;
  weakestIndicator: string;
  indicatorSummary?: string[];
  notes?: string;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    return phpSaveExamAttempt(params as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return null;

  const attemptId =
    params.attemptId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.attemptId)
      ? params.attemptId
      : `exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${user.uid}/examHistory/${attemptId}`;
  try {
    const payload: Record<string, unknown> = {
      uid: user.uid,
      examMode: params.examMode === 'exam_arena' ? 'exam_arena' : 'mock_onet',
      title: clampStr(params.title, 140, 'แบบทดสอบ O-NET วิทยาการคำนวณ') || 'แบบทดสอบ O-NET วิทยาการคำนวณ',
      score: Math.max(0, Math.min(200, Math.round(params.score || 0))),
      maxScore: Math.max(1, Math.min(200, Math.round(params.maxScore || 100))),
      percent: Math.max(0, Math.min(100, Math.round(params.percent || 0))),
      correctCount: Math.max(0, Math.min(200, Math.round(params.correctCount || 0))),
      totalQuestions: Math.max(1, Math.min(200, Math.round(params.totalQuestions || 1))),
      durationSeconds: Math.max(0, Math.min(86400, Math.round(params.durationSeconds || 0))),
      tabSwitchCount: Math.max(0, Math.min(500, Math.round(params.tabSwitchCount || 0))),
      weakestIndicator: clampStr(params.weakestIndicator, 120, ''),
      indicatorSummary: (params.indicatorSummary || []).map((x) => clampStr(x, 120, '')).filter(Boolean).slice(0, 12),
      ...(params.notes ? { notes: clampStr(params.notes, 300, '') } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', user.uid, 'examHistory', attemptId), payload, { merge: false });
    return attemptId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listExamHistoryFromFirestore(targetUid?: string): Promise<CloudExamHistoryAttempt[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListExamHistory(targetUid);
    return rows.map((r) => ({
      id: String(r.id),
      uid: String(r.uid || ''),
      examMode: r.examMode === 'exam_arena' ? 'exam_arena' : 'mock_onet',
      title: String(r.title || 'แบบทดสอบ O-NET'),
      score: Number(r.score || 0),
      maxScore: Number(r.maxScore || 100),
      percent: Number(r.percent || 0),
      correctCount: Number(r.correctCount || 0),
      totalQuestions: Number(r.totalQuestions || 0),
      durationSeconds: Number(r.durationSeconds || 0),
      tabSwitchCount: Number(r.tabSwitchCount || 0),
      weakestIndicator: String(r.weakestIndicator || ''),
      indicatorSummary: Array.isArray(r.indicatorSummary) ? r.indicatorSummary : [],
      ...(r.notes ? { notes: String(r.notes) } : {}),
      createdAtMs: r.createdAt ? new Date(r.createdAt).getTime() || Date.now() : Date.now(),
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return [];
  const uid = targetUid && isSafeUid(targetUid) ? targetUid : user.uid;
  const path = `users/${uid}/examHistory`;
  try {
    const q = query(
      collection(db, 'users', uid, 'examHistory'),
      where('uid', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    const items: CloudExamHistoryAttempt[] = snap.docs.map((d) => {
      const data = d.data();
      const createdAtMs =
        typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        uid: String(data.uid || uid),
        examMode: data.examMode === 'exam_arena' ? 'exam_arena' : 'mock_onet',
        title: String(data.title || 'แบบทดสอบ O-NET'),
        score: Math.max(0, Math.round(Number(data.score || 0))),
        maxScore: Math.max(1, Math.round(Number(data.maxScore || 100))),
        percent: Math.max(0, Math.min(100, Math.round(Number(data.percent || 0)))),
        correctCount: Math.max(0, Math.round(Number(data.correctCount || 0))),
        totalQuestions: Math.max(1, Math.round(Number(data.totalQuestions || 1))),
        durationSeconds: Math.max(0, Math.round(Number(data.durationSeconds || 0))),
        tabSwitchCount: Math.max(0, Math.round(Number(data.tabSwitchCount || 0))),
        weakestIndicator: String(data.weakestIndicator || ''),
        indicatorSummary: Array.isArray(data.indicatorSummary) ? data.indicatorSummary.map(String) : [],
        notes: typeof data.notes === 'string' ? data.notes : undefined,
        createdAtMs,
      };
    });
    items.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Real-time Team Battle Arena & Student Buzzer (/teamBattleRooms/{roomCode})
// ---------------------------------------------------------------------------
export type TeamBattleColor = 'red' | 'blue' | 'green' | 'yellow';

export interface TeamBattleRoomState {
  roomCode: string;
  hostUid: string;
  hostName: string;
  title: string;
  stage: 'lobby' | 'question' | 'podium';
  currentQuestionIndex: number;
  currentPhase: 'answering' | 'buzzer' | 'locked' | 'revealed';
  teamScores: Record<TeamBattleColor, number>;
  activeBuzzTeamId: TeamBattleColor | '';
  activeBuzzStudentName: string;
  status: 'active' | 'closed';
}

export interface TeamBattleParticipantRecord {
  roomCode: string;
  userId: string;
  displayName: string;
  teamId: TeamBattleColor;
  buzzCount: number;
  hasAnsweredFirstQuestion: boolean;
}

export interface TeamBattleBuzzRecord {
  id: string;
  roomCode: string;
  participantId: string;
  displayName: string;
  teamId: TeamBattleColor;
  questionIndex: number;
  buzzOrderMs: number;
}

function normalizeTeamCode(code: string): string {
  return clampStr(code, 12, '').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export async function createOrUpdateTeamBattleRoomInFirestore(params: {
  roomCode: string;
  hostName: string;
  title: string;
  stage: 'lobby' | 'question' | 'podium';
  currentQuestionIndex: number;
  currentPhase: 'answering' | 'buzzer' | 'locked' | 'revealed';
  teamScores: Record<TeamBattleColor, number>;
  activeBuzzTeamId?: TeamBattleColor | '';
  activeBuzzStudentName?: string;
  status?: 'active' | 'closed';
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpCreateOrUpdateTeamBattleRoom(params as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const cleanCode = normalizeTeamCode(params.roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return false;

  const path = `teamBattleRooms/${cleanCode}`;
  try {
    const ref = doc(db, 'teamBattleRooms', cleanCode);
    const snap = await getDoc(ref);
    const safeScores = {
      red: Math.max(0, Math.min(100000, Math.round(params.teamScores.red || 0))),
      blue: Math.max(0, Math.min(100000, Math.round(params.teamScores.blue || 0))),
      green: Math.max(0, Math.min(100000, Math.round(params.teamScores.green || 0))),
      yellow: Math.max(0, Math.min(100000, Math.round(params.teamScores.yellow || 0))),
    };
    const mutable: Record<string, unknown> = {
      hostName: clampStr(params.hostName, 120, 'คุณครู') || 'คุณครู',
      title: clampStr(params.title, 140, 'Team Battle Arena') || 'Team Battle Arena',
      stage: params.stage,
      currentQuestionIndex: Math.max(0, Math.min(50, Math.round(params.currentQuestionIndex || 0))),
      currentPhase: params.currentPhase,
      teamScores: safeScores,
      activeBuzzTeamId: params.activeBuzzTeamId || '',
      activeBuzzStudentName: clampStr(params.activeBuzzStudentName, 120, ''),
      status: params.status === 'closed' ? 'closed' : 'active',
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        roomCode: cleanCode,
        hostUid: user.uid,
        ...mutable,
        createdAt: serverTimestamp(),
      }, { merge: false });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getTeamBattleRoomFromFirestore(roomCode: string): Promise<TeamBattleRoomState | null> {
  if (isPhpBackendMode()) {
    const r = await phpGetTeamBattleRoom(roomCode);
    if (!r) return null;
    return {
      roomCode: String(r.room_code || roomCode).toUpperCase(),
      hostUid: String(r.host_uid || ''),
      hostName: String(r.host_name || 'คุณครู'),
      title: String(r.title || 'Team Battle Arena'),
      stage: (r.stage as TeamBattleRoomState['stage']) || 'lobby',
      currentQuestionIndex: Number(r.current_question_index || 0),
      currentPhase: (r.current_phase as TeamBattleRoomState['currentPhase']) || 'answering',
      teamScores: r.teamScores || { red: 0, blue: 0, green: 0, yellow: 0 },
      activeBuzzTeamId: (r.active_buzz_team_id as TeamBattleColor | '') || '',
      activeBuzzStudentName: String(r.active_buzz_student_name || ''),
      status: r.status === 'closed' ? 'closed' : 'active',
    };
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return null;
  const path = `teamBattleRooms/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'teamBattleRooms', cleanCode));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      roomCode: cleanCode,
      hostUid: String(d.hostUid || ''),
      hostName: String(d.hostName || 'คุณครู'),
      title: String(d.title || 'Team Battle Arena'),
      stage: (d.stage as TeamBattleRoomState['stage']) || 'lobby',
      currentQuestionIndex: Number(d.currentQuestionIndex || 0),
      currentPhase: (d.currentPhase as TeamBattleRoomState['currentPhase']) || 'answering',
      teamScores: {
        red: Number(d.teamScores?.red || 0),
        blue: Number(d.teamScores?.blue || 0),
        green: Number(d.teamScores?.green || 0),
        yellow: Number(d.teamScores?.yellow || 0),
      },
      activeBuzzTeamId: (d.activeBuzzTeamId as TeamBattleColor | '') || '',
      activeBuzzStudentName: String(d.activeBuzzStudentName || ''),
      status: d.status === 'closed' ? 'closed' : 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeTeamBattleRoomInFirestore(
  roomCode: string,
  onUpdate: (room: TeamBattleRoomState | null) => void,
  onError?: (error: unknown) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeTeamBattleRoom(roomCode, (r) => {
      if (!r) {
        onUpdate(null);
        return;
      }
      onUpdate({
        roomCode: String(r.room_code || roomCode).toUpperCase(),
        hostUid: String(r.host_uid || ''),
        hostName: String(r.host_name || 'คุณครู'),
        title: String(r.title || 'Team Battle Arena'),
        stage: (r.stage as TeamBattleRoomState['stage']) || 'lobby',
        currentQuestionIndex: Number(r.current_question_index || 0),
        currentPhase: (r.current_phase as TeamBattleRoomState['currentPhase']) || 'answering',
        teamScores: r.teamScores || { red: 0, blue: 0, green: 0, yellow: 0 },
        activeBuzzTeamId: (r.active_buzz_team_id as TeamBattleColor | '') || '',
        activeBuzzStudentName: String(r.active_buzz_student_name || ''),
        status: r.status === 'closed' ? 'closed' : 'active',
      });
    });
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) {
    onUpdate(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'teamBattleRooms', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        roomCode: cleanCode,
        hostUid: String(d.hostUid || ''),
        hostName: String(d.hostName || 'คุณครู'),
        title: String(d.title || 'Team Battle Arena'),
        stage: (d.stage as TeamBattleRoomState['stage']) || 'lobby',
        currentQuestionIndex: Number(d.currentQuestionIndex || 0),
        currentPhase: (d.currentPhase as TeamBattleRoomState['currentPhase']) || 'answering',
        teamScores: {
          red: Number(d.teamScores?.red || 0),
          blue: Number(d.teamScores?.blue || 0),
          green: Number(d.teamScores?.green || 0),
          yellow: Number(d.teamScores?.yellow || 0),
        },
        activeBuzzTeamId: (d.activeBuzzTeamId as TeamBattleColor | '') || '',
        activeBuzzStudentName: String(d.activeBuzzStudentName || ''),
        status: d.status === 'closed' ? 'closed' : 'active',
      });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function joinTeamBattleParticipantInFirestore(params: {
  roomCode: string;
  displayName: string;
  teamId: TeamBattleColor;
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpJoinTeamBattleParticipant(params.roomCode, params as unknown as Record<string, unknown>);
  }
  const cleanCode = normalizeTeamCode(params.roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return false;
  const participantId = getLiveParticipantId();
  const path = `teamBattleRooms/${cleanCode}/participants/${participantId}`;
  try {
    const ref = doc(db, 'teamBattleRooms', cleanCode, 'participants', participantId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: clampStr(params.displayName, 120, 'ผู้เรียน') || 'ผู้เรียน',
        teamId: params.teamId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        roomCode: cleanCode,
        userId: participantId,
        displayName: clampStr(params.displayName, 120, 'ผู้เรียน') || 'ผู้เรียน',
        teamId: params.teamId,
        buzzCount: 0,
        hasAnsweredFirstQuestion: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: false });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeUnstartedTeamParticipantFromFirestore(roomCode: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpRemoveUnstartedTeamParticipant(roomCode);
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return false;
  const participantId = getLiveParticipantId();
  try {
    const ref = doc(db, 'teamBattleRooms', cleanCode, 'participants', participantId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return true;
    const d = snap.data();
    if (d.hasAnsweredFirstQuestion === true || Number(d.buzzCount || 0) > 0) return false;
    await deleteDoc(ref);
    return true;
  } catch {
    return false;
  }
}

export function subscribeTeamBattleParticipantsInFirestore(
  roomCode: string,
  onUpdate: (participants: TeamBattleParticipantRecord[]) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeTeamBattleParticipants(roomCode, (rows) => {
      onUpdate(
        rows.map((r) => ({
          roomCode: roomCode.toUpperCase(),
          userId: String(r.user_id || r.userId || ''),
          displayName: String(r.display_name || r.displayName || 'ผู้เรียน'),
          teamId: (r.team_id || r.teamId || 'red') as TeamBattleColor,
          buzzCount: Number(r.buzz_count || 0),
          hasAnsweredFirstQuestion: Boolean(r.has_answered_first_question),
        }))
      );
    });
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'teamBattleRooms', cleanCode, 'participants'),
    where('roomCode', '==', cleanCode),
    limit(60)
  );
  return onSnapshot(q, (snap) => {
    const items: TeamBattleParticipantRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        roomCode: cleanCode,
        userId: String(data.userId || d.id),
        displayName: String(data.displayName || 'ผู้เรียน'),
        teamId: (data.teamId as TeamBattleColor) || 'red',
        buzzCount: Math.max(0, Number(data.buzzCount || 0)),
        hasAnsweredFirstQuestion: Boolean(data.hasAnsweredFirstQuestion),
      };
    });
    onUpdate(items);
  });
}

export async function sendTeamBattleBuzzInFirestore(params: {
  roomCode: string;
  displayName: string;
  teamId: TeamBattleColor;
  questionIndex: number;
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSendTeamBattleBuzz(params.roomCode, params as unknown as Record<string, unknown>);
  }
  const cleanCode = normalizeTeamCode(params.roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return false;
  const participantId = getLiveParticipantId();
  const nowMs = Date.now();
  const buzzId = `buzz_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `teamBattleRooms/${cleanCode}/buzzes/${buzzId}`;
  try {
    await setDoc(doc(db, 'teamBattleRooms', cleanCode, 'buzzes', buzzId), {
      roomCode: cleanCode,
      participantId,
      displayName: clampStr(params.displayName, 120, 'ผู้เรียน') || 'ผู้เรียน',
      teamId: params.teamId,
      questionIndex: Math.max(0, Math.min(50, Math.round(params.questionIndex || 0))),
      buzzOrderMs: nowMs,
      createdAt: serverTimestamp(),
    }, { merge: false });

    const pRef = doc(db, 'teamBattleRooms', cleanCode, 'participants', participantId);
    const pSnap = await getDoc(pRef);
    if (pSnap.exists()) {
      const prevCount = Number(pSnap.data()?.buzzCount || 0);
      await updateDoc(pRef, {
        buzzCount: Math.min(500, prevCount + 1),
        hasAnsweredFirstQuestion: true,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeTeamBattleBuzzesInFirestore(
  roomCode: string,
  onUpdate: (buzzes: TeamBattleBuzzRecord[]) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeTeamBattleBuzzes(roomCode, (rows) => {
      onUpdate(
        rows.map((r) => ({
          id: String(r.id),
          roomCode: roomCode.toUpperCase(),
          participantId: String(r.participant_id || ''),
          displayName: String(r.display_name || 'ผู้เรียน'),
          teamId: (r.team_id || 'red') as TeamBattleColor,
          questionIndex: Number(r.question_index || 0),
          buzzOrderMs: Number(r.buzz_order_ms || 0),
        }))
      );
    });
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'teamBattleRooms', cleanCode, 'buzzes'),
    where('roomCode', '==', cleanCode),
    limit(40)
  );
  return onSnapshot(q, (snap) => {
    const list: TeamBattleBuzzRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        roomCode: cleanCode,
        participantId: String(data.participantId || ''),
        displayName: String(data.displayName || 'ผู้เรียน'),
        teamId: (data.teamId as TeamBattleColor) || 'red',
        questionIndex: Number(data.questionIndex || 0),
        buzzOrderMs: Number(data.buzzOrderMs || 0),
      };
    });
    list.sort((a, b) => a.buzzOrderMs - b.buzzOrderMs);
    onUpdate(list);
  });
}

export async function clearTeamBattleBuzzesInFirestore(roomCode: string): Promise<void> {
  if (isPhpBackendMode()) {
    await phpClearTeamBattleBuzzes(roomCode);
    return;
  }
  const cleanCode = normalizeTeamCode(roomCode);
  if (!/^[A-Z0-9_-]{4,12}$/.test(cleanCode)) return;
  try {
    const q = query(
      collection(db, 'teamBattleRooms', cleanCode, 'buzzes'),
      where('roomCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch {
    // Ignore if non-host
  }
}

// ---------------------------------------------------------------------------
// QR Pass & Classroom Attendance (/virtualClassrooms/{roomCode}/attendance)
// ---------------------------------------------------------------------------
export interface CloudClassroomAttendanceRecord {
  id: string;
  roomCode: string;
  studentId: string;
  studentName: string;
  grade: string;
  status: 'present' | 'late' | 'excused';
  method: 'qr_scan' | 'manual_teacher';
  bonusPoints: number;
  recordedByUid: string;
  sessionDate?: string;
}

export async function recordClassroomAttendanceInFirestore(params: {
  roomCode: string;
  studentId: string;
  studentName: string;
  grade: string;
  status?: 'present' | 'late' | 'excused';
  method?: 'qr_scan' | 'manual_teacher';
  bonusPoints?: number;
}): Promise<string | null> {
  if (isPhpBackendMode()) {
    const ok = await phpRecordClassroomAttendance(params.roomCode, params as unknown as Record<string, unknown>);
    return ok ? `att_${Date.now()}` : null;
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return null;
  const cleanRoom = normalizeVirtualRoomCode(params.roomCode);
  if (!isValidVirtualRoomCode(cleanRoom)) return null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const safeStudentKey = clampStr(params.studentId, 40, 'stu').replace(/[^a-zA-Z0-9_-]/g, '');
  const attendanceId = `att_${todayStr}_${safeStudentKey || user.uid.slice(0, 10)}`;
  const path = `virtualClassrooms/${cleanRoom}/attendance/${attendanceId}`;
  try {
    await setDoc(
      doc(db, 'virtualClassrooms', cleanRoom, 'attendance', attendanceId),
      {
        roomCode: cleanRoom,
        studentId: clampStr(params.studentId, 64, 'CK-STU') || 'CK-STU',
        studentName: clampStr(params.studentName, 120, 'นักเรียน') || 'นักเรียน',
        grade: clampStr(params.grade, 40, 'ป.4/1') || 'ป.4/1',
        status: params.status || 'present',
        method: params.method || 'qr_scan',
        bonusPoints: Math.max(0, Math.min(25, Math.round(params.bonusPoints ?? 10))),
        recordedByUid: user.uid,
        sessionDate: todayStr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return attendanceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listClassroomAttendanceFromFirestore(
  roomCode: string
): Promise<CloudClassroomAttendanceRecord[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListClassroomAttendance(roomCode);
    return rows.map((r) => ({
      id: String(r.id),
      roomCode: String(r.room_code || roomCode).toUpperCase(),
      studentId: String(r.student_id || ''),
      studentName: String(r.student_name || ''),
      grade: String(r.grade || ''),
      status: (r.status || 'present') as CloudClassroomAttendanceRecord['status'],
      method: (r.method || 'qr_scan') as CloudClassroomAttendanceRecord['method'],
      bonusPoints: Number(r.bonus_points || 10),
      recordedByUid: String(r.recorded_by_uid || ''),
      sessionDate: r.session_date || undefined,
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return [];
  const cleanRoom = normalizeVirtualRoomCode(roomCode);
  if (!isValidVirtualRoomCode(cleanRoom)) return [];
  const path = `virtualClassrooms/${cleanRoom}/attendance`;
  try {
    const q = query(
      collection(db, 'virtualClassrooms', cleanRoom, 'attendance'),
      where('roomCode', '==', cleanRoom),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        roomCode: cleanRoom,
        studentId: String(data.studentId || ''),
        studentName: String(data.studentName || ''),
        grade: String(data.grade || ''),
        status: (data.status as 'present' | 'late' | 'excused') || 'present',
        method: (data.method as 'qr_scan' | 'manual_teacher') || 'qr_scan',
        bonusPoints: Number(data.bonusPoints || 0),
        recordedByUid: String(data.recordedByUid || ''),
        sessionDate: typeof data.sessionDate === 'string' ? data.sessionDate : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Direct Firestore Persistence for Teacher PorPor5 (/porpor5Records)
// ---------------------------------------------------------------------------
export interface CloudPorPor5RecordInput {
  studentId: string;
  name: string;
  gradeRoom: string;
  pdpaScore: number;
  logicScore: number;
  codingScore: number;
  showcaseScore: number;
  totalScore: number;
  gradeLevel?: string;
  status: string;
  indicator1?: number;
  indicator2?: number;
  indicator3?: number;
  indicator4?: number;
  attendancePercent?: number;
  notes?: string;
}

export async function savePorPor5RecordsToFirestore(
  records: CloudPorPor5RecordInput[]
): Promise<number> {
  if (isPhpBackendMode()) {
    const ok = await phpSavePorPor5Records(records);
    return ok ? records.length : 0;
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return 0;
  let saved = 0;
  for (const r of records.slice(0, 60)) {
    const safeId = clampStr(r.studentId || r.name, 64, 'stu').replace(/[^a-zA-Z0-9_-]/g, '_');
    const docId = `pp5_${safeId}`.slice(0, 120);
    const path = `porpor5Records/${docId}`;
    try {
      const ref = doc(db, 'porpor5Records', docId);
      const snap = await getDoc(ref);
      const normalizedStatus = ['ผ่านเกณฑ์', 'รอพัฒนา', 'ดีเยี่ยม', 'ปรับปรุง'].includes(r.status)
        ? r.status
        : 'ผ่านเกณฑ์';
      const payload: Record<string, unknown> = {
        studentId: clampStr(r.studentId, 64, docId) || docId,
        name: clampStr(r.name, 120, 'นักเรียน') || 'นักเรียน',
        gradeRoom: clampStr(r.gradeRoom, 40, 'ป.4/1') || 'ป.4/1',
        pdpaScore: Math.max(0, Math.min(100, Math.round(r.pdpaScore || 0))),
        logicScore: Math.max(0, Math.min(100, Math.round(r.logicScore || 0))),
        codingScore: Math.max(0, Math.min(100, Math.round(r.codingScore || 0))),
        showcaseScore: Math.max(0, Math.min(100, Math.round(r.showcaseScore || 0))),
        totalScore: Math.max(0, Math.min(100, Math.round(r.totalScore || 0))),
        gradeLevel: clampStr(r.gradeLevel, 40, ''),
        status: normalizedStatus,
        ...(typeof r.indicator1 === 'number' ? { indicator1: Math.max(1, Math.min(4, Math.round(r.indicator1))) } : {}),
        ...(typeof r.indicator2 === 'number' ? { indicator2: Math.max(1, Math.min(4, Math.round(r.indicator2))) } : {}),
        ...(typeof r.indicator3 === 'number' ? { indicator3: Math.max(1, Math.min(4, Math.round(r.indicator3))) } : {}),
        ...(typeof r.indicator4 === 'number' ? { indicator4: Math.max(1, Math.min(4, Math.round(r.indicator4))) } : {}),
        ...(typeof r.attendancePercent === 'number' ? { attendancePercent: Math.max(0, Math.min(100, Math.round(r.attendancePercent))) } : {}),
        ...(r.notes ? { notes: clampStr(r.notes, 300, '') } : {}),
        teacherUid: user.uid,
        createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload, { merge: false });
      saved++;
    } catch {
      // Non-admin clients or partial validation skips safely
      break;
    }
  }
  return saved;
}

export async function listPorPor5RecordsFromFirestore(): Promise<CloudPorPor5RecordInput[]> {
  if (isPhpBackendMode()) {
    return phpListPorPor5Records();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const snap = await getDocs(query(collection(db, 'porpor5Records'), limit(120)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        studentId: String(data.studentId || d.id),
        name: String(data.name || ''),
        gradeRoom: String(data.gradeRoom || 'ป.4/1'),
        pdpaScore: Number(data.pdpaScore || 0),
        logicScore: Number(data.logicScore || 0),
        codingScore: Number(data.codingScore || 0),
        showcaseScore: Number(data.showcaseScore || 0),
        totalScore: Number(data.totalScore || 0),
        gradeLevel: typeof data.gradeLevel === 'string' ? data.gradeLevel : undefined,
        status: String(data.status || 'ผ่านเกณฑ์'),
        indicator1: typeof data.indicator1 === 'number' ? data.indicator1 : undefined,
        indicator2: typeof data.indicator2 === 'number' ? data.indicator2 : undefined,
        indicator3: typeof data.indicator3 === 'number' ? data.indicator3 : undefined,
        indicator4: typeof data.indicator4 === 'number' ? data.indicator4 : undefined,
        attendancePercent: typeof data.attendancePercent === 'number' ? data.attendancePercent : undefined,
        notes: typeof data.notes === 'string' ? data.notes : undefined,
      };
    });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Direct Firestore Persistence for Coder Kids Project 2570
// (/project2570Records & /project2570Surveys)
// ---------------------------------------------------------------------------
export interface CloudProject2570RecordInput {
  id: string;
  recordType:
    | 'practice_session'
    | 'behavior_eval'
    | 'contest_rubric'
    | 'coding_artifact_eval'
    | 'resource_skill_eval';
  activityNo: 1 | 2 | 3 | 4;
  title: string;
  payloadJson: string;
  status?: 'active' | 'archived';
}

export async function saveProject2570RecordToFirestore(
  input: CloudProject2570RecordInput
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveProject2570Record(input as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(input.id, 100, `rec_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `project2570Records/${safeId}`;
  try {
    const ref = doc(db, 'project2570Records', safeId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      recordType: input.recordType,
      activityNo: Math.max(1, Math.min(4, Math.round(input.activityNo || 1))),
      title: clampStr(input.title, 200, 'รายการโครงการ 2570') || 'รายการโครงการ 2570',
      payloadJson: clampStr(input.payloadJson, 8000, '{}') || '{}',
      status: input.status === 'archived' ? 'archived' : 'active',
      teacherUid: snap.exists() ? String(snap.data()?.teacherUid || user.uid) : user.uid,
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped project2570Record write (${path}):`, error);
    return false;
  }
}

export async function listProject2570RecordsFromFirestore(): Promise<CloudProject2570RecordInput[]> {
  if (isPhpBackendMode()) {
    return phpListProject2570Records();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const q = query(
      collection(db, 'project2570Records'),
      where('status', '==', 'active'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rt = data.recordType;
      const recordType: CloudProject2570RecordInput['recordType'] =
        rt === 'behavior_eval' ||
        rt === 'contest_rubric' ||
        rt === 'coding_artifact_eval' ||
        rt === 'resource_skill_eval'
          ? rt
          : 'practice_session';
      const actRaw = Number(data.activityNo || 1);
      const activityNo = (actRaw >= 1 && actRaw <= 4 ? Math.round(actRaw) : 1) as 1 | 2 | 3 | 4;
      return {
        id: d.id,
        recordType,
        activityNo,
        title: String(data.title || ''),
        payloadJson: String(data.payloadJson || '{}'),
        status: data.status === 'archived' ? 'archived' : 'active',
      };
    });
  } catch {
    return [];
  }
}

export interface CloudProject2570SurveyInput {
  id: string;
  respondentName: string;
  gradeRoom: string;
  q1Content: number;
  q2CodingFun: number;
  q3SafetyAware: number;
  q4ToolsMedia: number;
  q5Overall: number;
  q6SearchPresent?: number;
  q7DigitalResources?: number;
  q8SelfLearning?: number;
  favoriteActivity: 1 | 2 | 3 | 4;
  suggestion?: string;
}

export async function saveProject2570SurveyToFirestore(
  input: CloudProject2570SurveyInput
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveProject2570Survey(input as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(input.id, 100, `sat_${user.uid}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `project2570Surveys/${safeId}`;
  const clamp5 = (n: number) => Math.max(1, Math.min(5, Math.round(Number(n) || 5)));
  try {
    const ref = doc(db, 'project2570Surveys', safeId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      ownerId: snap.exists() ? String(snap.data()?.ownerId || user.uid) : user.uid,
      respondentName: clampStr(input.respondentName, 120, 'ผู้เรียน') || 'ผู้เรียน',
      gradeRoom: clampStr(input.gradeRoom, 40, 'ป.4/1') || 'ป.4/1',
      q1Content: clamp5(input.q1Content),
      q2CodingFun: clamp5(input.q2CodingFun),
      q3SafetyAware: clamp5(input.q3SafetyAware),
      q4ToolsMedia: clamp5(input.q4ToolsMedia),
      q5Overall: clamp5(input.q5Overall),
      ...(typeof input.q6SearchPresent === 'number'
        ? { q6SearchPresent: clamp5(input.q6SearchPresent) }
        : {}),
      ...(typeof input.q7DigitalResources === 'number'
        ? { q7DigitalResources: clamp5(input.q7DigitalResources) }
        : {}),
      ...(typeof input.q8SelfLearning === 'number'
        ? { q8SelfLearning: clamp5(input.q8SelfLearning) }
        : {}),
      favoriteActivity: Math.max(1, Math.min(4, Math.round(input.favoriteActivity || 3))),
      ...(input.suggestion && input.suggestion.trim().length > 0
        ? { suggestion: clampStr(input.suggestion, 400, '') }
        : {}),
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped project2570Survey write (${path}):`, error);
    return false;
  }
}

export async function listProject2570SurveysFromFirestore(
  isTeacherAdmin: boolean
): Promise<(CloudProject2570SurveyInput & { ownerId: string; createdAtIso: string })[]> {
  if (isPhpBackendMode()) {
    const rows = await phpListProject2570Surveys();
    return rows.map((r) => ({
      ...r,
      createdAtIso: r.createdAt || new Date().toISOString(),
    }));
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return [];
  try {
    const q = isTeacherAdmin
      ? query(collection(db, 'project2570Surveys'), limit(200))
      : query(
          collection(db, 'project2570Surveys'),
          where('ownerId', '==', user.uid),
          limit(20)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const favRaw = Number(data.favoriteActivity || 3);
      const createdTs = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString();
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        respondentName: String(data.respondentName || 'ผู้เรียน'),
        gradeRoom: String(data.gradeRoom || 'ป.4/1'),
        q1Content: Number(data.q1Content || 5),
        q2CodingFun: Number(data.q2CodingFun || 5),
        q3SafetyAware: Number(data.q3SafetyAware || 5),
        q4ToolsMedia: Number(data.q4ToolsMedia || 5),
        q5Overall: Number(data.q5Overall || 5),
        ...(typeof data.q6SearchPresent === 'number'
          ? { q6SearchPresent: Number(data.q6SearchPresent) }
          : {}),
        ...(typeof data.q7DigitalResources === 'number'
          ? { q7DigitalResources: Number(data.q7DigitalResources) }
          : {}),
        ...(typeof data.q8SelfLearning === 'number'
          ? { q8SelfLearning: Number(data.q8SelfLearning) }
          : {}),
        favoriteActivity: (favRaw >= 1 && favRaw <= 4 ? Math.round(favRaw) : 3) as 1 | 2 | 3 | 4,
        suggestion: typeof data.suggestion === 'string' ? data.suggestion : '',
        createdAtIso: createdTs,
      };
    });
  } catch {
    return [];
  }
}

export async function deleteProject2570SurveyFromFirestore(surveyId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteProject2570Survey(surveyId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(surveyId, 100, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safeId) return false;
  try {
    await deleteDoc(doc(db, 'project2570Surveys', safeId));
    return true;
  } catch {
    return false;
  }
}

export async function deleteProject2570RecordFromFirestore(recordId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteProject2570Record(recordId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(recordId, 100, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safeId) return false;
  try {
    await deleteDoc(doc(db, 'project2570Records', safeId));
    return true;
  } catch {
    return false;
  }
}

export interface CloudProject2570BehaviorEvalInput {
  id: string;
  studentName: string;
  gradeRoom: string;
  activityNo: 1 | 2 | 3 | 4;
  dateText: string;
  safeUsage: number;
  ethicsCopyright: number;
  mediaLiteracy: number;
  digitalEmpathy: number;
  discussionParticipation: number;
  discussionReasoning: number;
  notes?: string;
}

export async function saveProject2570BehaviorEvalToFirestore(
  input: CloudProject2570BehaviorEvalInput
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveProject2570BehaviorEval(input as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(input.id, 100, `self_${user.uid}_act${input.activityNo}`).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const path = `project2570BehaviorEvals/${safeId}`;
  const clamp4 = (n: number) => Math.max(1, Math.min(4, Math.round(Number(n) || 3)));
  try {
    const ref = doc(db, 'project2570BehaviorEvals', safeId);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      ownerId: snap.exists() ? String(snap.data()?.ownerId || user.uid) : user.uid,
      evaluatorRole: 'student',
      studentName: clampStr(input.studentName, 120, 'ผู้เรียน') || 'ผู้เรียน',
      gradeRoom: clampStr(input.gradeRoom, 40, 'ป.4/1') || 'ป.4/1',
      activityNo: Math.max(1, Math.min(4, Math.round(input.activityNo || 1))),
      dateText: clampStr(input.dateText, 40, '2570') || '2570',
      safeUsage: clamp4(input.safeUsage),
      ethicsCopyright: clamp4(input.ethicsCopyright),
      mediaLiteracy: clamp4(input.mediaLiteracy),
      digitalEmpathy: clamp4(input.digitalEmpathy),
      discussionParticipation: clamp4(input.discussionParticipation),
      discussionReasoning: clamp4(input.discussionReasoning),
      ...(input.notes && input.notes.trim().length > 0
        ? { notes: clampStr(input.notes, 400, '') }
        : {}),
      createdAt: snap.exists() ? snap.data()?.createdAt || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped project2570BehaviorEval write (${path}):`, error);
    return false;
  }
}

export async function listProject2570BehaviorEvalsFromFirestore(
  isTeacherAdmin: boolean
): Promise<(CloudProject2570BehaviorEvalInput & { ownerId: string; evaluatorRole: 'student' })[]> {
  if (isPhpBackendMode()) {
    return phpListProject2570BehaviorEvals();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return [];
  try {
    const q = isTeacherAdmin
      ? query(collection(db, 'project2570BehaviorEvals'), limit(250))
      : query(
          collection(db, 'project2570BehaviorEvals'),
          where('ownerId', '==', user.uid),
          limit(40)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const actRaw = Number(data.activityNo || 1);
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        evaluatorRole: 'student' as const,
        studentName: String(data.studentName || 'ผู้เรียน'),
        gradeRoom: String(data.gradeRoom || 'ป.4/1'),
        activityNo: (actRaw >= 1 && actRaw <= 4 ? Math.round(actRaw) : 1) as 1 | 2 | 3 | 4,
        dateText: String(data.dateText || ''),
        safeUsage: Number(data.safeUsage || 3),
        ethicsCopyright: Number(data.ethicsCopyright || 3),
        mediaLiteracy: Number(data.mediaLiteracy || 3),
        digitalEmpathy: Number(data.digitalEmpathy || 3),
        discussionParticipation: Number(data.discussionParticipation || 3),
        discussionReasoning: Number(data.discussionReasoning || 3),
        notes: typeof data.notes === 'string' ? data.notes : '',
      };
    });
  } catch {
    return [];
  }
}

export async function deleteProject2570BehaviorEvalFromFirestore(evalId: string): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpDeleteProject2570BehaviorEval(evalId);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const safeId = clampStr(evalId, 100, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safeId) return false;
  try {
    await deleteDoc(doc(db, 'project2570BehaviorEvals', safeId));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Direct Firestore Persistence for Digital Learning Resource Access Registry
// (/project2570ResourceLogs/{userId} — Deliverable #9 & KPI #4)
// ---------------------------------------------------------------------------
export interface CloudProject2570ResourceLog {
  ownerId: string;
  studentName: string;
  gradeRoom: string;
  totalVisits: number;
  uniqueResourcesCount: number;
  visitedResources: string[];
  lastResourceTitle: string;
  lastAccessDateText: string;
  selfSkillAccess?: number;
  selfSkillSearch?: number;
  selfSkillApply?: number;
  selfSkillSelfLearn?: number;
}

export async function saveProject2570ResourceLogToFirestore(
  input: Omit<CloudProject2570ResourceLog, 'ownerId'>
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveProject2570ResourceLog(input as unknown as Record<string, unknown>);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const path = `project2570ResourceLogs/${user.uid}`;
  const clamp4 = (n: number) => Math.max(1, Math.min(4, Math.round(Number(n) || 3)));
  const sanitizedResources = Array.from(
    new Set(
      (input.visitedResources || [])
        .map((r) => clampStr(String(r || ''), 60, ''))
        .filter((r) => r.length > 0)
    )
  ).slice(0, 20);
  if (sanitizedResources.length === 0) {
    sanitizedResources.push('digital_library_ebook');
  }

  try {
    const ref = doc(db, 'project2570ResourceLogs', user.uid);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? snap.data() : null;
    const mergedResources = Array.from(
      new Set([
        ...(Array.isArray(existing?.visitedResources)
          ? (existing.visitedResources as string[]).map((r) => clampStr(String(r || ''), 60, '')).filter(Boolean)
          : []),
        ...sanitizedResources,
      ])
    ).slice(0, 20);
    const mergedVisits = Math.max(
      1,
      Math.min(100000, Math.max(Number(existing?.totalVisits || 0), Math.round(input.totalVisits || 1)))
    );

    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      studentName: clampStr(input.studentName, 120, 'ผู้เรียน') || 'ผู้เรียน',
      gradeRoom: clampStr(input.gradeRoom, 40, 'ป.4/1') || 'ป.4/1',
      totalVisits: mergedVisits,
      uniqueResourcesCount: Math.max(1, Math.min(50, mergedResources.length)),
      visitedResources: mergedResources,
      lastResourceTitle: clampStr(input.lastResourceTitle, 140, 'คลังแหล่งเรียนรู้ดิจิทัล') || 'คลังแหล่งเรียนรู้ดิจิทัล',
      lastAccessDateText: clampStr(input.lastAccessDateText, 40, '2570') || '2570',
      ...(typeof input.selfSkillAccess === 'number'
        ? { selfSkillAccess: clamp4(input.selfSkillAccess) }
        : typeof existing?.selfSkillAccess === 'number'
        ? { selfSkillAccess: clamp4(existing.selfSkillAccess) }
        : {}),
      ...(typeof input.selfSkillSearch === 'number'
        ? { selfSkillSearch: clamp4(input.selfSkillSearch) }
        : typeof existing?.selfSkillSearch === 'number'
        ? { selfSkillSearch: clamp4(existing.selfSkillSearch) }
        : {}),
      ...(typeof input.selfSkillApply === 'number'
        ? { selfSkillApply: clamp4(input.selfSkillApply) }
        : typeof existing?.selfSkillApply === 'number'
        ? { selfSkillApply: clamp4(existing.selfSkillApply) }
        : {}),
      ...(typeof input.selfSkillSelfLearn === 'number'
        ? { selfSkillSelfLearn: clamp4(input.selfSkillSelfLearn) }
        : typeof existing?.selfSkillSelfLearn === 'number'
        ? { selfSkillSelfLearn: clamp4(existing.selfSkillSelfLearn) }
        : {}),
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload, { merge: false });
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped project2570ResourceLog write (${path}):`, error);
    return false;
  }
}

export async function listProject2570ResourceLogsFromFirestore(
  isTeacherAdmin: boolean
): Promise<CloudProject2570ResourceLog[]> {
  if (isPhpBackendMode()) {
    return phpListProject2570ResourceLogs();
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return [];
  try {
    const q = isTeacherAdmin
      ? query(collection(db, 'project2570ResourceLogs'), limit(250))
      : query(
          collection(db, 'project2570ResourceLogs'),
          where('ownerId', '==', user.uid),
          limit(5)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const visited = Array.isArray(data.visitedResources)
        ? data.visitedResources.map((x: unknown) => String(x || '')).filter(Boolean)
        : [];
      return {
        ownerId: String(data.ownerId || d.id),
        studentName: String(data.studentName || 'ผู้เรียน'),
        gradeRoom: String(data.gradeRoom || 'ป.4/1'),
        totalVisits: Math.max(1, Number(data.totalVisits || 1)),
        uniqueResourcesCount: Math.max(1, Number(data.uniqueResourcesCount || visited.length || 1)),
        visitedResources: visited,
        lastResourceTitle: String(data.lastResourceTitle || 'คลังแหล่งเรียนรู้ดิจิทัล'),
        lastAccessDateText: String(data.lastAccessDateText || ''),
        ...(typeof data.selfSkillAccess === 'number' ? { selfSkillAccess: Number(data.selfSkillAccess) } : {}),
        ...(typeof data.selfSkillSearch === 'number' ? { selfSkillSearch: Number(data.selfSkillSearch) } : {}),
        ...(typeof data.selfSkillApply === 'number' ? { selfSkillApply: Number(data.selfSkillApply) } : {}),
        ...(typeof data.selfSkillSelfLearn === 'number' ? { selfSkillSelfLearn: Number(data.selfSkillSelfLearn) } : {}),
      };
    });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Classroom Pacing Policies, Guided Mode & Academic Year Config
// ---------------------------------------------------------------------------
export interface CloudClassroomPolicy {
  academicYear: string;
  guidedStudentModeDefault: boolean;
  lockedModules: string[];
  hiddenLabs: string[];
  teacherNotice: string;
  pacingLabel: string;
  status: 'active' | 'archived';
  updatedByUid: string;
}

const DEFAULT_POLICY_DOC_ID = 'default';

export async function saveClassroomPolicyToFirestore(
  input: Omit<CloudClassroomPolicy, 'status' | 'updatedByUid'>
): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveClassroomPolicy({
      academicYear: clampStr(input.academicYear, 10, '2569') || '2569',
      guidedStudentModeDefault: Boolean(input.guidedStudentModeDefault),
      lockedModules: Array.from(
        new Set((input.lockedModules || []).map((x) => clampStr(String(x || ''), 40, '')).filter(Boolean))
      ).slice(0, 12),
      hiddenLabs: Array.from(
        new Set((input.hiddenLabs || []).map((x) => clampStr(String(x || ''), 50, '')).filter(Boolean))
      ).slice(0, 35),
      teacherNotice: clampStr(input.teacherNotice, 300, ''),
      pacingLabel: clampStr(input.pacingLabel, 120, ''),
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const path = `classroomPolicies/${DEFAULT_POLICY_DOC_ID}`;
  const lockedModules = Array.from(
    new Set((input.lockedModules || []).map((x) => clampStr(String(x || ''), 40, '')).filter(Boolean))
  ).slice(0, 12);
  const hiddenLabs = Array.from(
    new Set((input.hiddenLabs || []).map((x) => clampStr(String(x || ''), 50, '')).filter(Boolean))
  ).slice(0, 35);

  try {
    const ref = doc(db, 'classroomPolicies', DEFAULT_POLICY_DOC_ID);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? snap.data() : null;
    await setDoc(
      ref,
      {
        academicYear: clampStr(input.academicYear, 10, '2569') || '2569',
        guidedStudentModeDefault: Boolean(input.guidedStudentModeDefault),
        lockedModules,
        hiddenLabs,
        teacherNotice: clampStr(input.teacherNotice, 300, ''),
        pacingLabel: clampStr(input.pacingLabel, 120, ''),
        status: 'active',
        updatedByUid: user.uid,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped classroomPolicy write (${path}):`, error);
    return false;
  }
}

export function subscribeClassroomPolicyFromFirestore(
  onPolicy: (policy: CloudClassroomPolicy | null) => void
): () => void {
  if (isPhpBackendMode()) {
    return phpSubscribeClassroomPolicy((p) => {
      if (!p) {
        onPolicy(null);
        return;
      }
      onPolicy({
        academicYear: String(p.academicYear || '2569'),
        guidedStudentModeDefault: Boolean(p.guidedStudentModeDefault),
        lockedModules: Array.isArray(p.lockedModules)
          ? p.lockedModules.map((x: unknown) => String(x || '')).filter(Boolean)
          : [],
        hiddenLabs: Array.isArray(p.hiddenLabs)
          ? p.hiddenLabs.map((x: unknown) => String(x || '')).filter(Boolean)
          : [],
        teacherNotice: String(p.teacherNotice || ''),
        pacingLabel: String(p.pacingLabel || ''),
        status: p.status === 'archived' ? 'archived' : 'active',
        updatedByUid: String(p.updatedByUid || ''),
      });
    });
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) {
    return () => {};
  }
  const path = `classroomPolicies/${DEFAULT_POLICY_DOC_ID}`;
  const ref = doc(db, 'classroomPolicies', DEFAULT_POLICY_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onPolicy(null);
        return;
      }
      const d = snap.data();
      onPolicy({
        academicYear: String(d.academicYear || '2569'),
        guidedStudentModeDefault: Boolean(d.guidedStudentModeDefault),
        lockedModules: Array.isArray(d.lockedModules)
          ? d.lockedModules.map((x: unknown) => String(x || '')).filter(Boolean)
          : [],
        hiddenLabs: Array.isArray(d.hiddenLabs)
          ? d.hiddenLabs.map((x: unknown) => String(x || '')).filter(Boolean)
          : [],
        teacherNotice: String(d.teacherNotice || ''),
        pacingLabel: String(d.pacingLabel || ''),
        status: d.status === 'archived' ? 'archived' : 'active',
        updatedByUid: String(d.updatedByUid || ''),
      });
    },
    (error) => {
      console.warn(`[Firestore] classroomPolicy listener fallback (${path}):`, error);
    }
  );
}

// ---------------------------------------------------------------------------
// Virtual Classroom Cross-Device Live Poll Votes
// ---------------------------------------------------------------------------
export interface CloudVirtualClassroomPollVote {
  id: string;
  roomCode: string;
  pollId: string;
  optionId: string;
  voterUid: string;
  voterName: string;
}

export async function saveVirtualClassroomPollVoteToFirestore(params: {
  roomCode: string;
  pollId: string;
  optionId: string;
  voterName: string;
}): Promise<boolean> {
  if (isPhpBackendMode()) {
    return phpSaveVirtualClassroomPollVote(params);
  }
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified || !isSafeUid(user.uid)) return false;
  const cleanRoom = clampStr(params.roomCode.toUpperCase(), 20, '');
  const cleanPollId = clampStr(params.pollId.replace(/[^a-zA-Z0-9_-]/g, '_'), 64, '');
  const cleanOptionId = clampStr(params.optionId.replace(/[^a-zA-Z0-9_-]/g, '_'), 64, '');
  if (!cleanRoom || !cleanPollId || !cleanOptionId) return false;
  const voteId = `${cleanPollId}_${user.uid}`.slice(0, 128);
  const path = `virtualClassrooms/${cleanRoom}/pollVotes/${voteId}`;
  try {
    const ref = doc(db, 'virtualClassrooms', cleanRoom, 'pollVotes', voteId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? snap.data() : null;
    await setDoc(
      ref,
      {
        roomCode: cleanRoom,
        pollId: cleanPollId,
        optionId: cleanOptionId,
        voterUid: user.uid,
        voterName: clampStr(params.voterName, 120, 'ผู้เรียน') || 'ผู้เรียน',
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return true;
  } catch (error) {
    console.warn(`[Firestore] Skipped virtual classroom poll vote (${path}):`, error);
    return false;
  }
}

export function subscribeVirtualClassroomPollVotesInFirestore(
  roomCode: string,
  pollId: string,
  onVotes: (votes: CloudVirtualClassroomPollVote[]) => void
): () => void {
  if (isPhpBackendMode()) {
    const cleanRoom = clampStr(roomCode.toUpperCase(), 20, '');
    const cleanPollId = clampStr(pollId.replace(/[^a-zA-Z0-9_-]/g, '_'), 64, '');
    if (!cleanRoom || !cleanPollId) return () => {};
    return phpSubscribeVirtualClassroomPollVotes(cleanRoom, cleanPollId, (rows) => {
      onVotes(
        rows.map((r) => ({
          id: String(r.id || ''),
          roomCode: String(r.roomCode || cleanRoom),
          pollId: String(r.pollId || cleanPollId),
          optionId: String(r.optionId || ''),
          voterUid: String(r.voterUid || ''),
          voterName: String(r.voterName || 'ผู้เรียน'),
        }))
      );
    });
  }
  const user = firebaseAuth.currentUser;
  const cleanRoom = clampStr(roomCode.toUpperCase(), 20, '');
  const cleanPollId = clampStr(pollId.replace(/[^a-zA-Z0-9_-]/g, '_'), 64, '');
  if (!user || !user.emailVerified || !isSafeUid(user.uid) || !cleanRoom || !cleanPollId) {
    return () => {};
  }
  const path = `virtualClassrooms/${cleanRoom}/pollVotes`;
  const q = query(
    collection(db, 'virtualClassrooms', cleanRoom, 'pollVotes'),
    where('roomCode', '==', cleanRoom),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const votes: CloudVirtualClassroomPollVote[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomCode: String(data.roomCode || cleanRoom),
            pollId: String(data.pollId || ''),
            optionId: String(data.optionId || ''),
            voterUid: String(data.voterUid || ''),
            voterName: String(data.voterName || 'ผู้เรียน'),
          };
        })
        .filter((v) => v.pollId === cleanPollId);
      onVotes(votes);
    },
    (error) => {
      console.warn(`[Firestore] pollVotes subscription fallback (${path}):`, error);
    }
  );
}




