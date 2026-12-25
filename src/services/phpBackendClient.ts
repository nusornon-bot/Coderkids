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
import { getDefaultShowcaseThumbnail } from '../utils/showcaseThumbnails.ts';
import type { VirtualClassroomSubmissionRecord } from '../utils/virtualClassroomSync.ts';

export interface PhpAuthUser {
  uid: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  displayName: string;
  nickname: string;
  avatarEmoji: string;
  avatarId: string;
  avatarColor: string;
  grade: string;
  school: string;
  studentId: string;
  bio: string;
  motto: string;
  codingLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  selectedTitle: string;
  themeColor: string;
  enrolledClassroomCode: string;
  points: number;
  streakDays: number;
  completedModulesCount: number;
  createdAt?: string;
}

// ============================================================================
// Runtime mode detection & strictly in-memory Bearer token session store
// (Auth tokens are NEVER persisted in localStorage or sessionStorage.)
// ============================================================================

export function isPhpBackendMode(): boolean {
  try {
    const mode = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_BACKEND_MODE;
    return mode === 'php';
  } catch {
    return false;
  }
}

export function getPhpApiBase(): string {
  try {
    const base =
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        ?.VITE_PHP_API_BASE || '/api';
    return base.replace(/\/+$/, '');
  } catch {
    return '/api';
  }
}

let inMemoryAuthToken: string | null = null;
let inMemoryCurrentUser: PhpAuthUser | null = null;
const authListeners = new Set<(user: PhpAuthUser | null) => void>();

function notifyAuthListeners(): void {
  for (const listener of authListeners) {
    try {
      listener(inMemoryCurrentUser);
    } catch {}
  }
}

export function setPhpSession(token: string | null, user: PhpAuthUser | null): void {
  inMemoryAuthToken = token && token.trim() ? token.trim() : null;
  inMemoryCurrentUser = user;
  notifyAuthListeners();
}

export function clearPhpSession(): void {
  inMemoryAuthToken = null;
  inMemoryCurrentUser = null;
  notifyAuthListeners();
}

export function getPhpAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getCurrentPhpUser(): PhpAuthUser | null {
  return inMemoryCurrentUser;
}

export function getPhpAuthHeaders(): Record<string, string> {
  if (!inMemoryAuthToken) return {};
  return { Authorization: `Bearer ${inMemoryAuthToken}` };
}

export function isPhpAuthenticated(): boolean {
  return Boolean(inMemoryAuthToken && inMemoryCurrentUser?.uid);
}

export function isPhpTeacher(): boolean {
  return inMemoryCurrentUser?.role === 'teacher' || inMemoryCurrentUser?.role === 'admin';
}

export function onPhpAuthStateChanged(listener: (user: PhpAuthUser | null) => void): () => void {
  authListeners.add(listener);
  try {
    listener(inMemoryCurrentUser);
  } catch {}
  return () => {
    authListeners.delete(listener);
  };
}

export function mapPhpUserToUserProfile(u: PhpAuthUser): UserProfile {
  return {
    id: u.uid,
    name: u.displayName || 'ผู้เรียน Coder Kids',
    nickname: u.nickname || '',
    studentId: u.studentId || u.uid.slice(0, 12),
    school: u.school || 'โรงเรียนในโครงการ Coder Kids',
    grade: u.grade || 'ป.4/1',
    bio: u.bio || 'พร้อมเริ่มต้นเรียนรู้วิทยาการคำนวณและสะสมแต้มผลงาน',
    motto: u.motto || 'เขียนโค้ดวันละนิด จิตแจ่มใส บั๊กหายวับ!',
    avatarId: u.avatarId || 'avatar_cat',
    avatarEmoji: u.avatarEmoji || '🦊',
    contactEmail: u.email,
    themeColor: (u.themeColor as UserProfile['themeColor']) || 'indigo',
    codingLevel: u.codingLevel || 'Beginner',
    techInterests: ['Scratch Game', 'Micro:bit IoT', 'Cyber Security'],
    selectedTitle: u.selectedTitle || 'นักประดิษฐ์รุ่นเยาว์',
    joinedDate: u.createdAt || new Date().toLocaleDateString('th-TH'),
    streakDays: u.streakDays || 1,
    unlockedRewardIds: ['title_junior'],
    enrolledClassroomCode: u.enrolledClassroomCode || undefined,
    role: u.role === 'admin' || u.role === 'teacher' ? 'teacher' : 'student',
  };
}

// ============================================================================
// Core HTTP helper
// ============================================================================

async function phpFetch<T = any>(
  path: string,
  options: { method?: string; body?: unknown; skipAuth?: boolean; keepalive?: boolean } = {}
): Promise<T> {
  const url = `${getPhpApiBase()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!options.skipAuth && inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    keepalive: options.keepalive ? true : undefined,
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    if (res.status === 401 && inMemoryAuthToken && !options.skipAuth) {
      clearPhpSession();
    }
    throw new Error(data?.error || `PHP API Error (${res.status})`);
  }

  return data as T;
}

function createPollingSubscription<T>(
  fetcher: () => Promise<T>,
  onUpdate: (data: T) => void,
  intervalMs = 8000
): () => void {
  let active = true;
  const run = async () => {
    if (!active) return;
    try {
      const data = await fetcher();
      if (active) onUpdate(data);
    } catch {
      // keep polling quietly on transient network hiccups
    }
  };
  void run();
  const timer = setInterval(() => {
    void run();
  }, intervalMs);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

// ============================================================================
// Authentication Endpoints (/api/auth/*)
// ============================================================================

export async function fetchPhpAuthStatus(): Promise<{
  needsAdminBootstrap: boolean;
  backendMode: string;
}> {
  return phpFetch('/auth/status', { skipAuth: true });
}

export async function bootstrapPhpAdmin(params: {
  email: string;
  password: string;
  displayName: string;
  school: string;
}): Promise<{ token: string; user: PhpAuthUser; profile: UserProfile }> {
  const data = await phpFetch<{ ok: boolean; token: string; user: PhpAuthUser }>(
    '/auth/bootstrap-admin',
    { method: 'POST', body: params, skipAuth: true }
  );
  setPhpSession(data.token, data.user);
  return { token: data.token, user: data.user, profile: mapPhpUserToUserProfile(data.user) };
}

export async function registerPhpUser(params: {
  email: string;
  password: string;
  displayName: string;
  nickname?: string;
  grade?: string;
  school?: string;
  studentId?: string;
  avatarEmoji?: string;
}): Promise<{ token: string; user: PhpAuthUser; profile: UserProfile }> {
  const data = await phpFetch<{ ok: boolean; token: string; user: PhpAuthUser }>('/auth/register', {
    method: 'POST',
    body: params,
    skipAuth: true,
  });
  setPhpSession(data.token, data.user);
  return { token: data.token, user: data.user, profile: mapPhpUserToUserProfile(data.user) };
}

export async function loginPhpUser(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: PhpAuthUser; profile: UserProfile }> {
  const data = await phpFetch<{ ok: boolean; token: string; user: PhpAuthUser }>('/auth/login', {
    method: 'POST',
    body: params,
    skipAuth: true,
  });
  setPhpSession(data.token, data.user);
  return { token: data.token, user: data.user, profile: mapPhpUserToUserProfile(data.user) };
}

export async function logoutPhpUser(): Promise<void> {
  try {
    if (inMemoryAuthToken) {
      await phpFetch('/auth/logout', { method: 'POST' });
    }
  } catch {
    // ignore network failure on logout
  } finally {
    clearPhpSession();
  }
}

export async function fetchPhpMe(): Promise<PhpAuthUser | null> {
  if (!inMemoryAuthToken) return null;
  try {
    const data = await phpFetch<{ ok: boolean; user: PhpAuthUser }>('/auth/me');
    inMemoryCurrentUser = data.user;
    notifyAuthListeners();
    return data.user;
  } catch {
    return null;
  }
}

export async function phpTestConnection(): Promise<boolean> {
  try {
    const data = await phpFetch<{ status?: string }>('/health', { skipAuth: true });
    return data.status === 'ok';
  } catch {
    return false;
  }
}

// ============================================================================
// User Profile, Progress, Telemetry & Public Leaderboard
// ============================================================================

export async function phpSyncUserProfile(
  profile: UserProfile,
  points: number,
  completedModulesCount: number
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/users/profile', {
      method: 'PUT',
      body: {
        displayName: profile.name,
        nickname: profile.nickname,
        avatarEmoji: profile.avatarEmoji,
        avatarId: profile.avatarId,
        grade: profile.grade,
        school: profile.school,
        studentId: profile.studentId,
        bio: profile.bio,
        motto: profile.motto,
        codingLevel: profile.codingLevel,
        selectedTitle: profile.selectedTitle,
        themeColor: profile.themeColor,
        enrolledClassroomCode: profile.enrolledClassroomCode || '',
        points,
        streakDays: profile.streakDays || 1,
        completedModulesCount,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpLoadUserState(): Promise<{
  uid: string;
  profilePatch: Partial<UserProfile>;
  progress: {
    uid: string;
    points: number;
    moduleProgress: { safety: boolean; thinking: boolean; codingLab: boolean; showcase: boolean };
    unlockedRewardIds: string[];
    claimedActivities: string[];
    unlockedBadgeIds: string[];
    enrolledClassroomCode?: string;
    todayGoal?: TodayLearningGoal | null;
  } | null;
} | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; profile: PhpAuthUser; progress: any }>('/users/state');
    const u = data.profile;
    return {
      uid: u.uid,
      profilePatch: mapPhpUserToUserProfile(u),
      progress: data.progress
        ? {
            uid: u.uid,
            points: Number(data.progress.points || 0),
            moduleProgress: {
              safety: Boolean(data.progress.moduleProgress?.safety),
              thinking: Boolean(data.progress.moduleProgress?.thinking),
              codingLab: Boolean(data.progress.moduleProgress?.codingLab),
              showcase: Boolean(data.progress.moduleProgress?.showcase),
            },
            unlockedRewardIds: Array.isArray(data.progress.unlockedRewardIds)
              ? data.progress.unlockedRewardIds
              : [],
            claimedActivities: Array.isArray(data.progress.claimedActivities)
              ? data.progress.claimedActivities
              : [],
            unlockedBadgeIds: Array.isArray(data.progress.unlockedBadgeIds)
              ? data.progress.unlockedBadgeIds
              : [],
            ...(data.progress.enrolledClassroomCode
              ? { enrolledClassroomCode: String(data.progress.enrolledClassroomCode) }
              : {}),
            ...(data.progress.todayGoal ? { todayGoal: data.progress.todayGoal } : {}),
          }
        : null,
    };
  } catch {
    return null;
  }
}

export async function phpLoadLocalSyncItems(): Promise<{
  items: Record<string, string>;
  timestamps: Record<string, string>;
} | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{
      ok: boolean;
      items?: Record<string, string>;
      timestamps?: Record<string, string>;
    }>('/users/local-sync');
    return {
      items: data.items && typeof data.items === 'object' ? data.items : {},
      timestamps: data.timestamps && typeof data.timestamps === 'object' ? data.timestamps : {},
    };
  } catch {
    return null;
  }
}

export async function phpSaveLocalSyncItems(
  items: Record<string, string | null>,
  options: { keepalive?: boolean } = {}
): Promise<{
  ok: boolean;
  savedCount: number;
  deletedCount: number;
  skippedCount: number;
} | null> {
  if (!isPhpAuthenticated()) return null;
  const entries = Object.entries(items);
  if (entries.length === 0) {
    return { ok: true, savedCount: 0, deletedCount: 0, skippedCount: 0 };
  }
  try {
    const data = await phpFetch<{
      ok: boolean;
      savedCount?: number;
      deletedCount?: number;
      skippedCount?: number;
    }>('/users/local-sync', {
      method: 'PUT',
      body: { items },
      keepalive: options.keepalive,
    });
    return {
      ok: Boolean(data.ok),
      savedCount: Number(data.savedCount || 0),
      deletedCount: Number(data.deletedCount || 0),
      skippedCount: Number(data.skippedCount || 0),
    };
  } catch {
    return null;
  }
}

export async function phpSaveUserProgress(params: {
  points: number;
  moduleProgress: { safety: boolean; thinking: boolean; codingLab: boolean; showcase: boolean };
  unlockedRewardIds: string[];
  claimedActivities: string[];
  unlockedBadgeIds?: string[];
  enrolledClassroomCode?: string;
  todayGoal?: TodayLearningGoal | null;
}): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/users/progress', { method: 'PUT', body: params });
    return true;
  } catch {
    return false;
  }
}

export async function phpUpsertPublicLeaderboard(
  profile: UserProfile,
  points: number,
  completedModulesCount: number,
  skillScores?: { safety: number; thinking: number; codingLab: number; showcase: number }
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/leaderboard', {
      method: 'POST',
      body: {
        displayName: profile.name,
        nickname: profile.nickname,
        avatarEmoji: profile.avatarEmoji,
        avatarColor: 'bg-indigo-100',
        grade: profile.grade,
        school: profile.school,
        classroomCode: profile.enrolledClassroomCode || '',
        badgeTitle: profile.selectedTitle || 'นักประดิษฐ์รุ่นเยาว์',
        points,
        completedModulesCount,
        streakDays: profile.streakDays || 1,
        skillScores,
      },
    });
    return true;
  } catch {
    return false;
  }
}

function mapLeaderboardEntry(raw: any): LeaderboardEntry {
  const id = String(raw.uid || raw.id || '');
  return {
    id,
    studentName: String(raw.name || raw.displayName || 'ผู้เรียน'),
    nickname: raw.nickname || undefined,
    avatarEmoji: raw.avatar || raw.avatarEmoji || '🦊',
    avatarColor: raw.avatarColor || 'bg-indigo-500',
    grade: raw.grade || 'ป.4/1',
    school: raw.school || 'โรงเรียนในโครงการ Coder Kids',
    points: Number(raw.points || 0),
    completedModules: Number(raw.completedModulesCount ?? raw.completedModules ?? 0),
    badgeTitle: raw.badgeTitle || 'นักประดิษฐ์รุ่นเยาว์',
    streakDays: Number(raw.streakDays || 1),
    classroomCode: raw.classroomCode || undefined,
    skillScores: raw.skillScores || undefined,
    isCurrentUser: Boolean(inMemoryCurrentUser?.uid && id === inMemoryCurrentUser.uid),
  };
}

export async function phpListPublicLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const data = await phpFetch<{ ok: boolean; entries: any[] }>('/leaderboard', { skipAuth: true });
    return (data.entries || []).map(mapLeaderboardEntry);
  } catch {
    return [];
  }
}

export function phpSubscribePublicLeaderboard(
  onUpdate: (entries: LeaderboardEntry[]) => void
): () => void {
  return createPollingSubscription(phpListPublicLeaderboard, onUpdate, 10000);
}

export async function phpListAllStudentsTelemetry(): Promise<any[]> {
  if (!isPhpTeacher()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; students: any[] }>('/users/telemetry');
    return data.students || [];
  } catch {
    return [];
  }
}

// ============================================================================
// Flowcharts & Studio Projects
// ============================================================================

export async function phpSaveFlowchart(params: {
  id?: string;
  title: string;
  missionId?: string;
  templateId?: string;
  displayMode: 'visual' | 'text';
  snapToGrid: boolean;
  nodes: EditorNode[];
}): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/flowcharts', {
      method: 'POST',
      body: params,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpListUserFlowcharts(): Promise<
  Array<{
    id: string;
    title: string;
    missionId?: string;
    templateId?: string;
    displayMode: 'visual' | 'text';
    snapToGrid: boolean;
    nodes: EditorNode[];
    updatedAt?: string;
  }>
> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; flowcharts: any[] }>('/flowcharts');
    return data.flowcharts || [];
  } catch {
    return [];
  }
}

export async function phpSaveStudioProject(params: {
  id?: string;
  studioType: 'scratch' | 'microbit' | 'python';
  title: string;
  presetId?: string;
  codeContent: string;
  blocksJson?: string;
}): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/studio-projects', {
      method: 'POST',
      body: params,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpListStudioProjects(
  studioType?: 'scratch' | 'microbit' | 'python'
): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const q = studioType ? `?studioType=${encodeURIComponent(studioType)}` : '';
    const data = await phpFetch<{ ok: boolean; projects: any[] }>(`/studio-projects${q}`);
    return data.projects || [];
  } catch {
    return [];
  }
}

export async function phpDeleteStudioProject(projectId: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/studio-projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// Showcase Gallery (with 4-Dimension Rubric Grading)
// ============================================================================

function mapShowcaseProject(raw: any): ShowcaseProject {
  const tool = (raw.tool || raw.category || 'Scratch') as ShowcaseProject['tool'];
  const stage: ProjectStage = ['idea', 'draft', 'review', 'final'].includes(raw.stage)
    ? raw.stage
    : 'final';
  return {
    id: raw.id,
    cloudId: raw.id,
    ownerId: raw.ownerId,
    title: raw.title || 'โครงงานสร้างสรรค์',
    studentName: raw.studentName || raw.authorName || 'ผู้เรียน',
    grade: raw.grade || 'ป.4/1',
    tool,
    description: raw.description || '',
    codeHighlights: raw.codeHighlights || '',
    reflectionNote: raw.reflectionNote || '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    stage,
    projectUrl: raw.projectUrl || undefined,
    thumbnailUrl: raw.thumbnailUrl || getDefaultShowcaseThumbnail(tool),
    images: Array.isArray(raw.images) ? raw.images : undefined,
    likes: Number(raw.likes || 0),
    rubricEvaluation: raw.rubricEvaluation || undefined,
  };
}

export async function phpListShowcaseProjects(): Promise<ShowcaseProject[]> {
  try {
    const data = await phpFetch<{ ok: boolean; projects: any[] }>('/showcase', { skipAuth: true });
    return (data.projects || []).map(mapShowcaseProject);
  } catch {
    return [];
  }
}

export function phpSubscribeShowcaseProjects(
  onUpdate: (projects: ShowcaseProject[]) => void
): () => void {
  return createPollingSubscription(phpListShowcaseProjects, onUpdate, 8000);
}

export async function phpPublishShowcaseProject(params: {
  title: string;
  description: string;
  tool: ShowcaseProject['tool'];
  category: 'Scratch' | 'Micro:bit' | 'Python' | 'Flowchart';
  grade: string;
  authorName: string;
  authorAvatar?: string;
  codeHighlights?: string;
  reflectionNote?: string;
  tags?: string[];
  stage?: ProjectStage;
  projectUrl?: string;
  thumbnailUrl?: string;
  images?: string[];
}): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/showcase', {
      method: 'POST',
      body: params,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpUpdateShowcaseProject(
  projectId: string,
  updates: Partial<{
    title: string;
    description: string;
    tool: ShowcaseProject['tool'];
    stage: ProjectStage;
    projectUrl: string;
    codeHighlights: string;
    reflectionNote: string;
    tags: string[];
  }>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/showcase/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      body: updates,
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpDeleteShowcaseProject(projectId: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/showcase/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

export async function phpLikeShowcaseProject(projectId: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/showcase/${encodeURIComponent(projectId)}/like`, { method: 'POST' });
    return true;
  } catch {
    return false;
  }
}

export async function phpGradeShowcaseProjectRubric(
  projectId: string,
  evaluation: ShowcaseRubricEvaluation
): Promise<ShowcaseRubricEvaluation | null> {
  if (!isPhpTeacher()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; rubricEvaluation: ShowcaseRubricEvaluation }>(
      `/showcase/${encodeURIComponent(projectId)}/rubric`,
      {
        method: 'POST',
        body: {
          computationalThinking: evaluation.computationalThinking,
          codingQuality: evaluation.codingQuality,
          creativityImpact: evaluation.creativityImpact,
          presentationEthics: evaluation.presentationEthics,
          teacherFeedback: evaluation.teacherFeedback || '',
        },
      }
    );
    return data.rubricEvaluation || evaluation;
  } catch {
    return null;
  }
}

// ============================================================================
// Homework Dropzone
// ============================================================================

export async function phpSubmitHomework(params: {
  studentName: string;
  studentClass: string;
  topic: string;
  title: string;
  projectUrl?: string;
  reflection?: string;
}): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/homework', {
      method: 'POST',
      body: params,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpListHomework(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; submissions: any[] }>('/homework');
    return data.submissions || [];
  } catch {
    return [];
  }
}

export async function phpGradeHomework(params: {
  homeworkId: string;
  gradeScore: number;
  teacherFeedback: string;
}): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(`/homework/${encodeURIComponent(params.homeworkId)}/grade`, {
      method: 'POST',
      body: { gradeScore: params.gradeScore, teacherFeedback: params.teacherFeedback },
    });
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// Virtual Classrooms (/api/classrooms/*)
// ============================================================================

function mapClassroomRoom(r: any): VirtualClassroomRoom {
  const code = String(r.room_code || r.roomCode || r.code || r.id || '');
  return {
    id: `room_${code}`,
    code,
    name: r.name || 'ห้องเรียน Coder Kids',
    teacherName: r.teacher_name || r.teacherName || 'คุณครูผู้สอน',
    grade: r.grade || 'ป.4',
    school: r.school || 'โรงเรียนในโครงการ Coder Kids',
    description: r.description || '',
    studentsCount: Number(r.students_count ?? r.studentsCount ?? 0),
    createdAt: r.created_at || r.createdAt || new Date().toISOString(),
  };
}

export async function phpCreateOrUpdateVirtualClassroom(params: {
  code: string;
  name: string;
  teacherName: string;
  grade: string;
  school: string;
  description?: string;
  studentsCount?: number;
}): Promise<VirtualClassroomRoom | null> {
  if (!isPhpTeacher()) return null;
  try {
    await phpFetch('/classrooms', {
      method: 'POST',
      body: { ...params, roomCode: params.code },
    });
    return {
      id: `room_${params.code.toUpperCase()}`,
      code: params.code.toUpperCase(),
      name: params.name,
      teacherName: params.teacherName,
      grade: params.grade,
      school: params.school,
      description: params.description || '',
      studentsCount: params.studentsCount ?? 1,
      createdAt: 'วันนี้',
    };
  } catch {
    return null;
  }
}

export async function phpGetVirtualClassroom(roomCode: string): Promise<VirtualClassroomRoom | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; classroom: any }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}`
    );
    return data.classroom ? mapClassroomRoom(data.classroom) : null;
  } catch {
    return null;
  }
}

export async function phpListVirtualClassrooms(): Promise<VirtualClassroomRoom[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; classrooms: any[] }>('/classrooms');
    return (data.classrooms || []).map(mapClassroomRoom);
  } catch {
    return [];
  }
}

export function phpSubscribeVirtualClassrooms(
  onUpdate: (rooms: VirtualClassroomRoom[]) => void
): () => void {
  return createPollingSubscription(phpListVirtualClassrooms, onUpdate, 10000);
}

export async function phpJoinVirtualClassroomMember(params: {
  roomCode: string;
  displayName: string;
  avatarEmoji?: string;
  grade?: string;
  memberId?: string;
}): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/classrooms/${encodeURIComponent(params.roomCode.toUpperCase())}/members`, {
      method: 'POST',
      body: params,
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpRemoveVirtualClassroomMember(
  roomCode: string,
  memberId: string
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/members/${encodeURIComponent(memberId)}`,
      { method: 'DELETE' }
    );
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeVirtualClassroomMembers(
  roomCode: string,
  onUpdate: (members: any[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; members: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/members`
    );
    return (data.members || []).map((m) => ({
      id: m.member_id,
      memberId: m.member_id,
      displayName: m.display_name,
      avatarEmoji: m.avatar_emoji || '🦊',
      grade: m.grade || 'ป.4/1',
      role: m.role || 'student',
      joinedAt: m.joined_at,
    }));
  }, onUpdate, 8000);
}

export async function phpCreateVirtualClassroomAssignment(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  if (!isPhpTeacher()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/assignments`,
      { method: 'POST', body: payload }
    );
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpListVirtualClassroomAssignments(
  roomCode: string
): Promise<ClassroomAssignment[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; assignments: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/assignments`
    );
    return (data.assignments || []).map((a) => ({
      id: a.id,
      targetRoomCode: a.room_code || roomCode.toUpperCase(),
      title: a.title,
      moduleKey: a.module_key || 'general',
      dueDate: a.due_date || '',
      teacherNote: a.teacher_note || '',
      rewardPoints: Number(a.reward_points || 30),
      maxScore: Number(a.max_score || 10),
      status: 'pending' as const,
    }));
  } catch {
    return [];
  }
}

export function phpSubscribeVirtualClassroomAssignments(
  roomCode: string,
  onUpdate: (items: ClassroomAssignment[]) => void
): () => void {
  return createPollingSubscription(
    () => phpListVirtualClassroomAssignments(roomCode),
    onUpdate,
    10000
  );
}

export async function phpSubmitVirtualClassroomHomework(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/submissions`,
      { method: 'POST', body: payload }
    );
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpGradeVirtualClassroomSubmission(
  roomCode: string,
  submissionId: string,
  score: number,
  teacherFeedback: string
): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/submissions/${encodeURIComponent(submissionId)}`,
      { method: 'PUT', body: { score, teacherFeedback } }
    );
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeVirtualClassroomSubmissions(
  roomCode: string,
  onUpdate: (items: VirtualClassroomSubmissionRecord[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; submissions: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/submissions`
    );
    return (data.submissions || []).map((s) => ({
      id: s.id,
      roomCode: s.room_code,
      assignmentId: s.assignment_id,
      studentMemberId: s.student_member_id,
      studentName: s.student_name,
      submissionText: s.submission_text || '',
      submissionUrl: s.submission_url || '',
      submissionFileName: s.submission_file_name || '',
      status: (s.status === 'graded' ? 'graded' : 'submitted') as 'graded' | 'submitted',
      score: s.score !== null && s.score !== undefined ? Number(s.score) : undefined,
      teacherFeedback: s.teacher_feedback || '',
      submittedAt: s.submitted_at,
    }));
  }, onUpdate, 8000);
}

export async function phpCreateVirtualClassroomSchedule(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  if (!isPhpTeacher()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/schedules`,
      { method: 'POST', body: payload }
    );
    return data.id || null;
  } catch {
    return null;
  }
}

export function phpSubscribeVirtualClassroomSchedules(
  roomCode: string,
  onUpdate: (items: ClassScheduleItem[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; schedules: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/schedules`
    );
    return (data.schedules || []).map((s) => ({
      id: s.id,
      roomCode: s.room_code || roomCode.toUpperCase(),
      dayOfWeek: s.day_of_week,
      dayLabel: s.day_label,
      startTime: s.start_time,
      endTime: s.end_time,
      period: Number(s.period || 1),
      subjectCode: s.subject_code,
      subjectName: s.subject_name,
      topic: s.topic,
      unitTitle: s.unit_title,
      roomLocation: s.room_location,
      teacherName: s.teacher_name,
      onlineMeetUrl: s.online_meet_url || undefined,
      colorTheme: s.color_theme || 'indigo',
    }));
  }, onUpdate, 12000);
}

export async function phpCreateVirtualClassroomMaterial(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  if (!isPhpTeacher()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/materials`,
      { method: 'POST', body: payload }
    );
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpDeleteVirtualClassroomMaterial(
  roomCode: string,
  materialId: string
): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/materials/${encodeURIComponent(materialId)}`,
      { method: 'DELETE' }
    );
    return true;
  } catch {
    return false;
  }
}

export async function phpIncrementVirtualClassroomMaterialDownload(
  roomCode: string,
  materialId: string
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/materials/${encodeURIComponent(materialId)}`,
      { method: 'POST' }
    );
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeVirtualClassroomMaterials(
  roomCode: string,
  onUpdate: (items: DigitalLessonMaterial[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; materials: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/materials`
    );
    return (data.materials || []).map((m) => ({
      id: m.id,
      roomCode: m.room_code || roomCode.toUpperCase(),
      title: m.title,
      description: m.description || '',
      fileType: m.file_type,
      fileTypeLabel: m.file_type_label,
      fileName: m.file_name,
      fileSize: m.file_size || '',
      externalUrl: m.external_url || undefined,
      uploadedBy: m.uploaded_by,
      uploadDate: m.created_at || '',
      unitTopic: m.unit_topic || '',
      downloadsCount: Number(m.downloads_count || 0),
      tags: Array.isArray(m.tags) ? m.tags : [],
      previewSnippet: m.preview_snippet || undefined,
    }));
  }, onUpdate, 12000);
}

export async function phpCreateVirtualClassroomPost(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/posts`,
      { method: 'POST', body: payload }
    );
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpLikeVirtualClassroomPost(
  roomCode: string,
  postId: string
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/posts/${encodeURIComponent(postId)}`,
      { method: 'POST' }
    );
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeVirtualClassroomPosts(
  roomCode: string,
  onUpdate: (items: ClassroomPost[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; posts: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/posts`
    );
    return (data.posts || []).map((p) => ({
      id: p.id,
      authorName: p.author_name,
      authorRole: (p.author_role === 'teacher' ? 'teacher' : 'student') as 'teacher' | 'student',
      content: p.content,
      timestamp: p.created_at || '',
      likes: Number(p.likes || 0),
      badge: p.badge || undefined,
    }));
  }, onUpdate, 8000);
}

export async function phpRecordClassroomAttendance(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(`/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/attendance`, {
      method: 'POST',
      body: payload,
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpListClassroomAttendance(roomCode: string): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; attendance: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/attendance`
    );
    return data.attendance || [];
  } catch {
    return [];
  }
}

// ============================================================================
// Live Quiz Battles, Battle Questions, Team Battles, Exam History & Stats
// ============================================================================

export async function phpCreateOrUpdateLiveRoom(payload: Record<string, unknown>): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch('/live-rooms', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpGetLiveRoom(roomCode: string): Promise<any | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; room: any }>(
      `/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}`
    );
    return data.room || null;
  } catch {
    return null;
  }
}

export function phpSubscribeLiveRoom(
  roomCode: string,
  onUpdate: (room: any | null) => void
): () => void {
  return createPollingSubscription(() => phpGetLiveRoom(roomCode), onUpdate, 3000);
}

export async function phpJoinOrUpdateLiveParticipant(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/participants`, {
      method: 'POST',
      body: payload,
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpListLiveParticipants(roomCode: string): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; participants: any[] }>(
      `/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/participants`
    );
    return data.participants || [];
  } catch {
    return [];
  }
}

export function phpSubscribeLiveParticipants(
  roomCode: string,
  onUpdate: (participants: any[]) => void
): () => void {
  return createPollingSubscription(() => phpListLiveParticipants(roomCode), onUpdate, 3000);
}

export async function phpClearLiveRoomParticipants(roomCode: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/participants`, {
      method: 'DELETE',
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpCloseLiveRoom(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(`/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/close`, {
      method: 'POST',
      body: payload,
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpListBattleQuestions(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; questions: any[] }>('/battle-questions');
    return data.questions || [];
  } catch {
    return [];
  }
}

export async function phpSaveBattleQuestion(payload: Record<string, unknown>): Promise<string | null> {
  if (!isPhpTeacher()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/battle-questions', {
      method: 'POST',
      body: payload,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpDeleteBattleQuestion(questionId: string): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(`/battle-questions/${encodeURIComponent(questionId)}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

export async function phpCreateOrUpdateTeamBattleRoom(
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch('/team-battles', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpGetTeamBattleRoom(roomCode: string): Promise<any | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; room: any }>(
      `/team-battles/${encodeURIComponent(roomCode.toUpperCase())}`
    );
    return data.room || null;
  } catch {
    return null;
  }
}

export function phpSubscribeTeamBattleRoom(
  roomCode: string,
  onUpdate: (room: any | null) => void
): () => void {
  return createPollingSubscription(() => phpGetTeamBattleRoom(roomCode), onUpdate, 2500);
}

export async function phpJoinTeamBattleParticipant(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/participants`, {
      method: 'POST',
      body: payload,
    });
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeTeamBattleParticipants(
  roomCode: string,
  onUpdate: (participants: any[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; participants: any[] }>(
      `/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/participants`
    );
    return data.participants || [];
  }, onUpdate, 2500);
}

export async function phpSendTeamBattleBuzz(
  roomCode: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/buzzes`, {
      method: 'POST',
      body: payload,
    });
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeTeamBattleBuzzes(
  roomCode: string,
  onUpdate: (buzzes: any[]) => void
): () => void {
  return createPollingSubscription(async () => {
    if (!isPhpAuthenticated()) return [];
    const data = await phpFetch<{ ok: boolean; buzzes: any[] }>(
      `/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/buzzes`
    );
    return data.buzzes || [];
  }, onUpdate, 2000);
}

export async function phpClearTeamBattleBuzzes(roomCode: string): Promise<void> {
  if (!isPhpTeacher()) return;
  try {
    await phpFetch(`/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/buzzes`, {
      method: 'DELETE',
    });
  } catch {}
}

export async function phpLoadBattlePoints(): Promise<any | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; stats: any }>('/battle-stats');
    return data.stats || null;
  } catch {
    return null;
  }
}

export async function phpSaveBattlePoints(payload: Record<string, unknown>): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/battle-stats', { method: 'PUT', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpSaveExamAttempt(payload: Record<string, unknown>): Promise<string | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; id: string }>('/exam-history', {
      method: 'POST',
      body: payload,
    });
    return data.id || null;
  } catch {
    return null;
  }
}

export async function phpListExamHistory(targetUid?: string): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const q = targetUid ? `?uid=${encodeURIComponent(targetUid)}` : '';
    const data = await phpFetch<{ ok: boolean; attempts: any[] }>(`/exam-history${q}`);
    return data.attempts || [];
  } catch {
    return [];
  }
}

// ============================================================================
// OBEC PorPor 5 & Project 2570
// ============================================================================

export async function phpSavePorPor5Records(records: any[]): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch('/porpor5/save', { method: 'POST', body: { records } });
    return true;
  } catch {
    return false;
  }
}

export async function phpListPorPor5Records(): Promise<any[]> {
  if (!isPhpTeacher()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; records: any[] }>('/porpor5/list');
    return data.records || [];
  } catch {
    return [];
  }
}

export async function phpSaveProject2570Record(payload: Record<string, unknown>): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch('/project2570/records', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpListProject2570Records(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; records: any[] }>('/project2570/records');
    return (data.records || []).map((r) => ({
      id: r.id,
      recordType: r.record_type,
      activityNo: Number(r.activity_no || 1),
      title: r.title,
      payloadJson: r.payload_json,
      status: r.status || 'active',
    }));
  } catch {
    return [];
  }
}

export async function phpDeleteProject2570Record(recordId: string): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch(`/project2570/records/${encodeURIComponent(recordId)}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

export async function phpSaveProject2570Survey(payload: Record<string, unknown>): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/project2570/surveys', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpListProject2570Surveys(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; surveys: any[] }>('/project2570/surveys');
    return (data.surveys || []).map((s) => ({
      id: s.id,
      ownerId: s.owner_id,
      respondentName: s.respondent_name,
      gradeRoom: s.grade_room,
      q1Content: Number(s.q1_content),
      q2CodingFun: Number(s.q2_coding_fun),
      q3SafetyAware: Number(s.q3_safety_aware),
      q4ToolsMedia: Number(s.q4_tools_media),
      q5Overall: Number(s.q5_overall),
      q6SearchPresent: Number(s.q6_search_present),
      q7DigitalResources: Number(s.q7_digital_resources),
      q8SelfLearning: Number(s.q8_self_learning),
      favoriteActivity: Number(s.favorite_activity),
      suggestion: s.suggestion || '',
      createdAt: s.created_at,
    }));
  } catch {
    return [];
  }
}

export async function phpDeleteProject2570Survey(surveyId: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/project2570/surveys/${encodeURIComponent(surveyId)}`, { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

export async function phpSaveProject2570BehaviorEval(
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/project2570/behavior-evals', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpListProject2570BehaviorEvals(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; evals: any[] }>('/project2570/behavior-evals');
    return (data.evals || []).map((e) => ({
      id: e.id,
      ownerId: e.owner_id,
      evaluatorRole: e.evaluator_role || 'student',
      studentName: e.student_name,
      gradeRoom: e.grade_room,
      activityNo: Number(e.activity_no || 1),
      dateText: e.date_text,
      safeUsage: Number(e.safe_usage),
      ethicsCopyright: Number(e.ethics_copyright),
      mediaLiteracy: Number(e.media_literacy),
      digitalEmpathy: Number(e.digital_empathy),
      discussionParticipation: Number(e.discussion_participation),
      discussionReasoning: Number(e.discussion_reasoning),
      notes: e.notes || '',
    }));
  } catch {
    return [];
  }
}

export async function phpDeleteProject2570BehaviorEval(evalId: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/project2570/behavior-evals/${encodeURIComponent(evalId)}`, {
      method: 'DELETE',
    });
    return true;
  } catch {
    return false;
  }
}

export async function phpSaveProject2570ResourceLog(
  payload: Record<string, unknown>
): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch('/project2570/resource-logs', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export async function phpListProject2570ResourceLogs(): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; logs: any[] }>('/project2570/resource-logs');
    return (data.logs || []).map((l) => ({
      ownerId: l.owner_id,
      studentName: l.student_name,
      gradeRoom: l.grade_room,
      totalVisits: Number(l.total_visits || 0),
      uniqueResourcesCount: Number(l.unique_resources_count || 0),
      visitedResources: Array.isArray(l.visitedResources) ? l.visitedResources : [],
      lastResourceTitle: l.last_resource_title || '',
      lastAccessDateText: l.last_access_date_text || '',
      selfSkillAccess: l.self_skill_access ?? undefined,
      selfSkillSearch: l.self_skill_search ?? undefined,
      selfSkillApply: l.self_skill_apply ?? undefined,
      selfSkillSelfLearn: l.self_skill_self_learn ?? undefined,
    }));
  } catch {
    return [];
  }
}

// ============================================================================
// Live Room / Team Battle Extra Helpers, Classroom Policy & Poll Votes
// ============================================================================

export async function phpResetLiveRoomScores(
  roomCode: string
): Promise<{ ok: boolean; resetCount: number }> {
  if (!isPhpTeacher()) return { ok: false, resetCount: 0 };
  try {
    const data = await phpFetch<{ ok: boolean; resetCount?: number }>(
      `/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/reset-scores`,
      { method: 'POST' }
    );
    return { ok: Boolean(data.ok), resetCount: Number(data.resetCount || 0) };
  } catch {
    return { ok: false, resetCount: 0 };
  }
}

export async function phpHasParticipantJoinedLiveRoom(roomCode: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    const data = await phpFetch<{ ok: boolean; joined?: boolean }>(
      `/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/participants/me`
    );
    return Boolean(data.joined);
  } catch {
    return false;
  }
}

export async function phpRemoveUnstartedLiveParticipant(roomCode: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    const data = await phpFetch<{ ok: boolean; removed?: boolean }>(
      `/live-rooms/${encodeURIComponent(roomCode.toUpperCase())}/participants/me`,
      { method: 'DELETE' }
    );
    return Boolean(data.removed ?? data.ok);
  } catch {
    return false;
  }
}

export async function phpGetBattleQuestionById(questionId: string): Promise<any | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; question: any }>(
      `/battle-questions/${encodeURIComponent(questionId)}`
    );
    return data.question || null;
  } catch {
    return null;
  }
}

export async function phpRemoveUnstartedTeamParticipant(roomCode: string): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    const data = await phpFetch<{ ok: boolean; removed?: boolean }>(
      `/team-battles/${encodeURIComponent(roomCode.toUpperCase())}/participants/me`,
      { method: 'DELETE' }
    );
    return Boolean(data.removed ?? data.ok);
  } catch {
    return false;
  }
}

export async function phpGetClassroomPolicy(): Promise<any | null> {
  if (!isPhpAuthenticated()) return null;
  try {
    const data = await phpFetch<{ ok: boolean; policy: any }>('/classroom-policy');
    return data.policy || null;
  } catch {
    return null;
  }
}

export async function phpSaveClassroomPolicy(payload: Record<string, unknown>): Promise<boolean> {
  if (!isPhpTeacher()) return false;
  try {
    await phpFetch('/classroom-policy', { method: 'POST', body: payload });
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeClassroomPolicy(onPolicy: (policy: any | null) => void): () => void {
  if (!isPhpAuthenticated()) {
    onPolicy(null);
    return () => {};
  }
  return createPollingSubscription(() => phpGetClassroomPolicy(), onPolicy, 12000);
}

export async function phpListVirtualClassroomPollVotes(
  roomCode: string,
  pollId: string
): Promise<any[]> {
  if (!isPhpAuthenticated()) return [];
  try {
    const data = await phpFetch<{ ok: boolean; votes: any[] }>(
      `/classrooms/${encodeURIComponent(roomCode.toUpperCase())}/poll-votes?pollId=${encodeURIComponent(pollId)}`
    );
    return data.votes || [];
  } catch {
    return [];
  }
}

export async function phpSaveVirtualClassroomPollVote(params: {
  roomCode: string;
  pollId: string;
  optionId: string;
  voterName: string;
}): Promise<boolean> {
  if (!isPhpAuthenticated()) return false;
  try {
    await phpFetch(`/classrooms/${encodeURIComponent(params.roomCode.toUpperCase())}/poll-votes`, {
      method: 'POST',
      body: {
        pollId: params.pollId,
        optionId: params.optionId,
        voterName: params.voterName,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export function phpSubscribeVirtualClassroomPollVotes(
  roomCode: string,
  pollId: string,
  onVotes: (votes: any[]) => void
): () => void {
  if (!isPhpAuthenticated()) {
    onVotes([]);
    return () => {};
  }
  return createPollingSubscription(
    () => phpListVirtualClassroomPollVotes(roomCode, pollId),
    onVotes,
    6000
  );
}

