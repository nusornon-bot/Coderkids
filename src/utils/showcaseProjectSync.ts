import type {
  ClassroomAssignment,
  ShowcaseProject,
  ShowcaseRubricEvaluation,
  ShowcaseRubricLevelLabel,
} from '../types/index.ts';
import { resolveShowcaseThumbnail } from './showcaseThumbnails.ts';

const BUILT_IN_DEMO_PROJECT_IDS = new Set([
  'proj_1',
  'proj_2',
  'proj_3',
  'proj_4',
  'proj_5',
  'proj_6',
]);

export function isBuiltInDemoShowcaseProject(projectId: string): boolean {
  return BUILT_IN_DEMO_PROJECT_IDS.has(String(projectId || '').trim());
}

function normalizeStudentNameForOwnership(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นาย|นางสาว|น\.ส\.)\s*/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ShowcaseActorContext {
  currentUid?: string | null;
  currentStudentName?: string;
  isTeacherAdmin?: boolean;
}

/**
 * Determines whether the active user can edit or delete a given ShowcaseProject.
 * Built-in demo showcase projects (proj_1..proj_6) are read-only so students/teachers
 * never accidentally wipe reference examples.
 */
export function canManageShowcaseProject(
  project: ShowcaseProject,
  actor: ShowcaseActorContext
): boolean {
  if (!project || isBuiltInDemoShowcaseProject(project.id)) {
    return false;
  }

  if (actor.isTeacherAdmin) {
    return true;
  }

  const uid = String(actor.currentUid || '').trim();
  const projOwnerId = String(project.ownerId || '').trim();
  if (uid && projOwnerId) {
    return uid === projOwnerId;
  }

  // Fallback for locally created projects (or before Firebase UID was stamped):
  // match by normalized student name, and never let someone edit another UID's project.
  if (projOwnerId && !uid) {
    return false;
  }

  const actorName = normalizeStudentNameForOwnership(actor.currentStudentName || '');
  const projectAuthor = normalizeStudentNameForOwnership(project.studentName || '');
  if (!actorName || !projectAuthor) {
    return false;
  }

  return actorName === projectAuthor;
}

export interface MergeShowcaseCloudOptions {
  /**
   * When true (live Firestore snapshot for a verified user), Cloud Firestore is the authoritative
   * source of truth for all published non-demo projects. Any local non-demo project absent from
   * `cloudProjects` (including legacy entries without `cloudId` or when all student projects have
   * been deleted) is dropped so teacher-deleted projects never linger in Student Mode.
   */
  authoritativeCloud?: boolean;
  /**
   * Optional set of project IDs currently in-flight being published to Firestore, so an immediate
   * optimistic local creation isn't momentarily dropped before Firestore confirms the write.
   */
  pendingPublishIds?: ReadonlySet<string>;
}

/**
 * Computes total score (4..16) and Thai OBEC quality level from the 4 Showcase Rubric dimensions.
 */
export function buildShowcaseRubricEvaluation(input: {
  computationalThinking: number;
  codingQuality: number;
  creativityImpact: number;
  presentationEthics: number;
  teacherFeedback?: string;
  gradedByName: string;
  gradedAt?: string;
}): ShowcaseRubricEvaluation {
  const clamp14 = (v: number) => Math.max(1, Math.min(4, Math.round(Number(v) || 1)));
  const computationalThinking = clamp14(input.computationalThinking);
  const codingQuality = clamp14(input.codingQuality);
  const creativityImpact = clamp14(input.creativityImpact);
  const presentationEthics = clamp14(input.presentationEthics);
  const totalScore = computationalThinking + codingQuality + creativityImpact + presentationEthics;
  const levelLabel: ShowcaseRubricLevelLabel =
    totalScore >= 14
      ? 'ดีเยี่ยม'
      : totalScore >= 11
      ? 'ดี'
      : totalScore >= 8
      ? 'ผ่านเกณฑ์'
      : 'ควรพัฒนา';

  const trimmedFeedback = String(input.teacherFeedback || '').trim().slice(0, 600);
  return {
    computationalThinking,
    codingQuality,
    creativityImpact,
    presentationEthics,
    totalScore,
    levelLabel,
    ...(trimmedFeedback ? { teacherFeedback: trimmedFeedback } : {}),
    gradedByName: String(input.gradedByName || 'คุณครูผู้สอน').trim().slice(0, 120) || 'คุณครูผู้สอน',
    gradedAt: String(input.gradedAt || new Date().toISOString()).trim().slice(0, 40),
  };
}

/**
 * Merges Firestore-synced ShowcaseProjects with local projects (preserving local uploaded images
 * and stageHistory that are intentionally kept out of Firestore to stay well below the 1MB doc limit).
 */
export function mergeShowcaseProjectsWithCloud(
  localProjects: readonly ShowcaseProject[],
  cloudProjects: readonly ShowcaseProject[],
  deletedIds?: ReadonlySet<string>,
  options?: MergeShowcaseCloudOptions
): ShowcaseProject[] {
  const authoritativeCloud = Boolean(options?.authoritativeCloud);
  const pendingPublishIds = options?.pendingPublishIds;
  const isDeleted = (proj: ShowcaseProject) =>
    Boolean(deletedIds && (deletedIds.has(proj.id) || (proj.cloudId && deletedIds.has(proj.cloudId))));
  const isPendingPublish = (proj: ShowcaseProject) =>
    Boolean(pendingPublishIds && (pendingPublishIds.has(proj.id) || (proj.cloudId && pendingPublishIds.has(proj.cloudId))));

  const localByKey = new Map<string, ShowcaseProject>();
  for (const lp of localProjects) {
    if (!lp || isDeleted(lp)) continue;
    localByKey.set(lp.id, lp);
    if (lp.cloudId) localByKey.set(lp.cloudId, lp);
  }

  const mergedById = new Map<string, ShowcaseProject>();
  const matchedLocalIds = new Set<string>();

  for (const cp of cloudProjects) {
    if (!cp || isDeleted(cp)) continue;
    const localMatch = localByKey.get(cp.id) || (cp.cloudId ? localByKey.get(cp.cloudId) : undefined);
    if (localMatch) {
      matchedLocalIds.add(localMatch.id);
    }

    const hasLocalCustomImages = Boolean(localMatch?.images && localMatch.images.length > 0);
    const merged: ShowcaseProject = {
      ...localMatch,
      ...cp,
      id: cp.id,
      cloudId: cp.cloudId || cp.id,
      ownerId: cp.ownerId || localMatch?.ownerId,
      thumbnailUrl: hasLocalCustomImages
        ? resolveShowcaseThumbnail(localMatch!.thumbnailUrl, cp.tool || localMatch?.tool)
        : resolveShowcaseThumbnail(cp.thumbnailUrl || localMatch?.thumbnailUrl, cp.tool || localMatch?.tool),
      images: hasLocalCustomImages ? localMatch!.images : cp.images,
      codeHighlights: cp.codeHighlights || localMatch?.codeHighlights || '',
      reflectionNote: cp.reflectionNote || localMatch?.reflectionNote || '',
      tags: cp.tags && cp.tags.length > 0 ? cp.tags : localMatch?.tags || [],
      stage: cp.stage || localMatch?.stage || 'final',
      stageHistory: localMatch?.stageHistory || cp.stageHistory,
      rubricEvaluation: cp.rubricEvaluation || localMatch?.rubricEvaluation,
      likes: Math.max(cp.likes || 0, localMatch?.likes || 0),
    };
    mergedById.set(merged.id, merged);
  }

  for (const lp of localProjects) {
    if (!lp || isDeleted(lp)) continue;
    if (matchedLocalIds.has(lp.id) || mergedById.has(lp.id)) continue;
    if (lp.cloudId && mergedById.has(lp.cloudId)) continue;

    const isDemo = isBuiltInDemoShowcaseProject(lp.id);
    if (!isDemo) {
      // In authoritative cloud mode, drop any non-demo local project absent from Firestore
      // unless it is currently in-flight being published. This guarantees teacher-deleted
      // projects immediately disappear from Student Mode (even legacy items without cloudId
      // and even when Firestore has 0 remaining student projects).
      if (authoritativeCloud) {
        if (!isPendingPublish(lp)) {
          continue;
        }
      } else if (lp.cloudId && cloudProjects.length > 0) {
        continue;
      }
    }

    mergedById.set(lp.id, {
      ...lp,
      thumbnailUrl: resolveShowcaseThumbnail(lp.thumbnailUrl, lp.tool),
    });
  }

  const all = Array.from(mergedById.values());
  // Keep student/cloud creations ahead of built-in demo projects
  all.sort((a, b) => {
    const aDemo = isBuiltInDemoShowcaseProject(a.id) ? 1 : 0;
    const bDemo = isBuiltInDemoShowcaseProject(b.id) ? 1 : 0;
    return aDemo - bDemo;
  });
  return all;
}

/**
 * Picks the best matching Virtual Classroom assignment when a student exports a project
 * from Module 3 (Scratch / Micro:bit / Python / IoT) with "alsoSubmitToClassroom" checked.
 * Prioritizes pending assignments matching the tool, then ungraded submitted assignments
 * (for updates before teacher grading), and avoids overwriting already-graded assignments.
 */
export function pickMatchingClassroomAssignment(
  assignments: readonly ClassroomAssignment[],
  tool: ShowcaseProject['tool']
): ClassroomAssignment | null {
  if (!Array.isArray(assignments) || assignments.length === 0) return null;

  const toolHint = String(tool || '').toLowerCase();
  const matchesTool = (a: ClassroomAssignment): boolean => {
    const txt = `${a.title || ''} ${a.teacherNote || ''}`.toLowerCase();
    if (toolHint.includes('micro') && (txt.includes('micro') || txt.includes('iot') || txt.includes('เซ็นเซอร์'))) {
      return true;
    }
    if (toolHint.includes('scratch') && (txt.includes('scratch') || txt.includes('ai') || txt.includes('เกม'))) {
      return true;
    }
    if (toolHint.includes('python') && (txt.includes('python') || txt.includes('โค้ด'))) {
      return true;
    }
    if (toolHint.includes('iot') && (txt.includes('iot') || txt.includes('micro') || txt.includes('เซ็นเซอร์'))) {
      return true;
    }
    return false;
  };

  const pending = assignments.filter((a) => a.status === 'pending');
  const submitted = assignments.filter((a) => a.status === 'submitted');
  const codingOrShowcase = (list: ClassroomAssignment[]) =>
    list.find((a) => a.moduleKey === 'codingLab' || a.moduleKey === 'showcase');

  return (
    pending.find(matchesTool) ||
    codingOrShowcase(pending) ||
    pending[0] ||
    submitted.find(matchesTool) ||
    codingOrShowcase(submitted) ||
    submitted[0] ||
    null
  );
}
