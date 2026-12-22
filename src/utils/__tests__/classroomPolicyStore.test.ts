import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_CLASSROOM_POLICY,
  getAreaLabelThai,
  getRecommendedNextMission,
  isAreaLockedForLearner,
  isLabVisibleForLearner,
  loadClassroomPolicy,
  loadStudentGuidedPreference,
  normalizeClassroomPolicy,
  saveClassroomPolicyLocal,
  saveStudentGuidedPreference,
} from '../classroomPolicyStore.ts';
import { getModuleSubMissionsForGrade } from '../missionNavigation.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

describe('classroomPolicyStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('normalizes invalid fields and deduplicates lockedModules/hiddenLabs', () => {
    const normalized = normalizeClassroomPolicy({
      academicYear: '  2570  ',
      guidedStudentModeDefault: false,
      lockedModules: ['safety', 'safety', 'invalid_mod' as any, 'examArena'],
      hiddenLabs: ['bugHunter', 'bugHunter', 'unknown_lab'],
      teacherNotice: '  ประกาศทดสอบ  ',
      pacingLabel: '  สัปดาห์ที่ 2  ',
    });

    expect(normalized.academicYear).toBe('2570');
    expect(normalized.guidedStudentModeDefault).toBe(false);
    expect(normalized.lockedModules).toEqual(['safety', 'examArena']);
    expect(normalized.hiddenLabs).toEqual(['bugHunter']);
    expect(normalized.teacherNotice).toBe('ประกาศทดสอบ');
    expect(normalized.pacingLabel).toBe('สัปดาห์ที่ 2');
  });

  it('persists classroom policy and student guided preference to localStorage', () => {
    const saved = saveClassroomPolicyLocal({
      ...DEFAULT_CLASSROOM_POLICY,
      academicYear: '2570',
      lockedModules: ['codingLab'],
      hiddenLabs: ['luckyWheel'],
    });
    expect(loadClassroomPolicy().academicYear).toBe('2570');
    expect(loadClassroomPolicy().lockedModules).toEqual(['codingLab']);
    expect(saved.updatedAtIso).toBeTruthy();

    expect(loadStudentGuidedPreference(true)).toBe(true);
    saveStudentGuidedPreference(false);
    expect(loadStudentGuidedPreference(true)).toBe(false);
  });

  it('locks areas and hides labs for students but bypasses in teacher mode', () => {
    const policy = normalizeClassroomPolicy({
      lockedModules: ['safety', 'examArena'],
      hiddenLabs: ['mazeRunner'],
    });

    expect(isAreaLockedForLearner(policy, 'safety', false)).toBe(true);
    expect(isAreaLockedForLearner(policy, 'safety', true)).toBe(false);
    expect(isAreaLockedForLearner(policy, 'thinking', false)).toBe(false);

    expect(isLabVisibleForLearner(policy, 'mazeRunner', false)).toBe(false);
    expect(isLabVisibleForLearner(policy, 'mazeRunner', true)).toBe(true);
    expect(isLabVisibleForLearner(policy, 'bugHunter', false)).toBe(true);

    expect(getAreaLabelThai('safety')).toContain('โมดูล 1');
  });

  it('recommends the next unlocked mission and skips locked modules when alternatives exist', () => {
    const policyWithSafetyLocked = normalizeClassroomPolicy({
      lockedModules: ['safety'],
    });

    const rec = getRecommendedNextMission([], 'ป.4', policyWithSafetyLocked, false);
    expect(rec.moduleKey).toBe('thinking');
    expect(rec.isLockedByTeacher).toBe(false);
    expect(rec.isAllComplete).toBe(false);

    const recTeacher = getRecommendedNextMission([], 'ป.4', policyWithSafetyLocked, true);
    expect(recTeacher.moduleKey).toBe('safety');
    expect(recTeacher.isLockedByTeacher).toBe(false);
  });

  it('reports isAllComplete when all cumulative missions for a grade are completed', () => {
    const allP4Claims: string[] = [];
    for (const mod of ['safety', 'thinking', 'codingLab', 'showcase'] as const) {
      for (const m of getModuleSubMissionsForGrade(mod, 'ป.4')) {
        allP4Claims.push(m.doneKey);
        if (m.requiredActivityIds) {
          for (const partId of m.requiredActivityIds) {
            allP4Claims.push(`sub_done_${partId}`);
          }
        }
      }
    }

    const rec = getRecommendedNextMission(allP4Claims, 'ป.4', DEFAULT_CLASSROOM_POLICY, false);
    expect(rec.isAllComplete).toBe(true);
    expect(rec.completedInGrade).toBe(rec.totalInGrade);
  });
});
