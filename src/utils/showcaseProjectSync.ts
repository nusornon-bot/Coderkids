import type { ClassroomAssignment, ShowcaseProject } from '../types/index.ts';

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

/**
 * Merges Firestore-synced ShowcaseProjects with local projects (preserving local uploaded images
 * and stageHistory that are intentionally kept out of Firestore to stay well below the 1MB doc limit).
 */
export function mergeShowcaseProjectsWithCloud(
  localProjects: readonly ShowcaseProject[],
  cloudProjects: readonly ShowcaseProject[],
  deletedIds?: ReadonlySet<string>
): ShowcaseProject[] {
  const isDeleted = (proj: ShowcaseProject) =>
    Boolean(deletedIds && (deletedIds.has(proj.id) || (proj.cloudId && deletedIds.has(proj.cloudId))));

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
        ? localMatch!.thumbnailUrl
        : cp.thumbnailUrl || localMatch?.thumbnailUrl || '/src/assets/images/hero_computing_education_1791966913783.jpg',
      images: hasLocalCustomImages ? localMatch!.images : cp.images,
      codeHighlights: cp.codeHighlights || localMatch?.codeHighlights || '',
      reflectionNote: cp.reflectionNote || localMatch?.reflectionNote || '',
      tags: cp.tags && cp.tags.length > 0 ? cp.tags : localMatch?.tags || [],
      stage: cp.stage || localMatch?.stage || 'final',
      stageHistory: localMatch?.stageHistory || cp.stageHistory,
      likes: Math.max(cp.likes || 0, localMatch?.likes || 0),
    };
    mergedById.set(merged.id, merged);
  }

  for (const lp of localProjects) {
    if (!lp || isDeleted(lp)) continue;
    if (matchedLocalIds.has(lp.id) || mergedById.has(lp.id)) continue;
    if (lp.cloudId && mergedById.has(lp.cloudId)) continue;
    // If a project was previously synced from cloud (has cloudId) and is no longer returned
    // by the live cloud snapshot, it was deleted on another device — drop it.
    if (lp.cloudId && cloudProjects.length > 0 && !isBuiltInDemoShowcaseProject(lp.id)) {
      continue;
    }
    mergedById.set(lp.id, lp);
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
