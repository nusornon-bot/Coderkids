import { describe, expect, it } from 'vitest';
import type { ClassroomAssignment, ShowcaseProject } from '../../types/index.ts';
import {
  buildShowcaseRubricEvaluation,
  canManageShowcaseProject,
  isBuiltInDemoShowcaseProject,
  mergeShowcaseProjectsWithCloud,
  pickMatchingClassroomAssignment,
} from '../showcaseProjectSync.ts';
import {
  BUNDLED_SHOWCASE_IMAGES,
  resolveShowcaseThumbnail,
} from '../showcaseThumbnails.ts';

function makeProject(overrides: Partial<ShowcaseProject> = {}): ShowcaseProject {
  return {
    id: 'proj_user_1',
    title: 'เกมแยกขยะ AI',
    studentName: 'ด.ช. กวินท์ ใจดี',
    grade: 'ป.6/1',
    description: 'โปรเจกต์ Scratch ตรวจจับขยะด้วย AI',
    tool: 'Scratch',
    thumbnailUrl: '/thumb.png',
    likes: 3,
    tags: ['#Scratch', '#AI'],
    codeHighlights: 'when green flag clicked -> forever',
    reflectionNote: 'ได้ฝึกออกแบบลูปและเงื่อนไข',
    stage: 'final',
    ...overrides,
  };
}

function makeAssignment(overrides: Partial<ClassroomAssignment> = {}): ClassroomAssignment {
  return {
    id: 'hw_1',
    title: 'สร้างเกมแยกขยะใน Scratch Studio',
    moduleKey: 'codingLab',
    dueDate: '2026-12-30',
    maxScore: 20,
    rewardPoints: 100,
    status: 'pending',
    teacherNote: 'ส่งลิงก์หรือโค้ดจาก Scratch',
    ...overrides,
  };
}

describe('isBuiltInDemoShowcaseProject', () => {
  it('identifies built-in demo projects proj_1..proj_6', () => {
    expect(isBuiltInDemoShowcaseProject('proj_1')).toBe(true);
    expect(isBuiltInDemoShowcaseProject('proj_6')).toBe(true);
    expect(isBuiltInDemoShowcaseProject('proj_1730000000000')).toBe(false);
    expect(isBuiltInDemoShowcaseProject('')).toBe(false);
  });
});

describe('canManageShowcaseProject', () => {
  it('blocks editing or deleting built-in demo projects even for admins', () => {
    const demo = makeProject({ id: 'proj_1', ownerId: 'uid_teacher' });
    expect(
      canManageShowcaseProject(demo, {
        currentUid: 'uid_teacher',
        currentStudentName: demo.studentName,
        isTeacherAdmin: true,
      })
    ).toBe(false);
  });

  it('allows the owner matching Firebase UID and blocks other students', () => {
    const ownProject = makeProject({ id: 'proj_abc', ownerId: 'uid_student_a' });
    expect(
      canManageShowcaseProject(ownProject, {
        currentUid: 'uid_student_a',
        currentStudentName: 'ชื่ออื่น',
      })
    ).toBe(true);

    expect(
      canManageShowcaseProject(ownProject, {
        currentUid: 'uid_student_b',
        currentStudentName: ownProject.studentName,
      })
    ).toBe(false);
  });

  it('prevents unauthenticated user from managing a UID-owned project', () => {
    const cloudOwned = makeProject({ id: 'proj_abc', ownerId: 'uid_student_a' });
    expect(
      canManageShowcaseProject(cloudOwned, {
        currentUid: null,
        currentStudentName: cloudOwned.studentName,
      })
    ).toBe(false);
  });

  it('falls back to normalized Thai student name for local projects without ownerId', () => {
    const localOnly = makeProject({
      id: 'proj_local_1',
      studentName: 'เด็กชาย กวินท์ ใจดี (ป.6/1)',
      ownerId: undefined,
    });
    expect(
      canManageShowcaseProject(localOnly, {
        currentUid: 'uid_student_a',
        currentStudentName: 'ด.ช. กวินท์ ใจดี',
      })
    ).toBe(true);

    expect(
      canManageShowcaseProject(localOnly, {
        currentUid: 'uid_student_b',
        currentStudentName: 'ด.ญ. มะลิ',
      })
    ).toBe(false);
  });

  it('allows teacher admin to manage any non-demo project', () => {
    const studentProj = makeProject({ id: 'proj_student_9', ownerId: 'uid_student_a' });
    expect(
      canManageShowcaseProject(studentProj, {
        currentUid: 'uid_teacher',
        isTeacherAdmin: true,
      })
    ).toBe(true);
  });
});

describe('mergeShowcaseProjectsWithCloud', () => {
  it('merges cloud edits over local while preserving local custom images and stageHistory', () => {
    const rubric = buildShowcaseRubricEvaluation({
      computationalThinking: 4,
      codingQuality: 4,
      creativityImpact: 3,
      presentationEthics: 4,
      teacherFeedback: 'ยอดเยี่ยมมาก',
      gradedByName: 'ครูอนุสรณ์',
    });
    const local = [
      makeProject({
        id: 'proj_u1',
        cloudId: 'proj_u1',
        title: 'ชื่อเดิม',
        thumbnailUrl: 'data:image/png;base64,LOCAL_IMG',
        images: ['data:image/png;base64,LOCAL_IMG'],
        likes: 2,
        stageHistory: {
          draft: { date: '2026-12-01', note: 'ร่างแรก', milestonesDone: ['วางแผน'] },
        },
      }),
      makeProject({ id: 'proj_1', title: 'ผลงานตัวอย่าง 1' }),
    ];

    const cloud = [
      makeProject({
        id: 'proj_u1',
        cloudId: 'proj_u1',
        title: 'ชื่อใหม่จากคลาวด์',
        description: 'อัปเดตคำอธิบายแล้ว',
        thumbnailUrl: '/default.jpg',
        likes: 5,
        ownerId: 'uid_student_a',
        rubricEvaluation: rubric,
      }),
    ];

    const merged = mergeShowcaseProjectsWithCloud(local, cloud);
    expect(merged.map((p) => p.id)).toEqual(['proj_u1', 'proj_1']);
    expect(merged[0].title).toBe('ชื่อใหม่จากคลาวด์');
    expect(merged[0].thumbnailUrl).toBe('data:image/png;base64,LOCAL_IMG');
    expect(merged[0].images).toEqual(['data:image/png;base64,LOCAL_IMG']);
    expect(merged[0].stageHistory?.draft?.note).toBe('ร่างแรก');
    expect(merged[0].rubricEvaluation?.totalScore).toBe(15);
    expect(merged[0].likes).toBe(5);
  });

  it('excludes deleted project IDs and drops cloud projects removed on another device', () => {
    const local = [
      makeProject({ id: 'proj_deleted_local', cloudId: 'proj_deleted_local' }),
      makeProject({ id: 'proj_removed_remote', cloudId: 'proj_removed_remote' }),
      makeProject({ id: 'proj_1', title: 'ตัวอย่าง' }),
    ];
    const cloud = [
      makeProject({ id: 'proj_deleted_local', cloudId: 'proj_deleted_local' }),
      makeProject({ id: 'proj_active_cloud', cloudId: 'proj_active_cloud' }),
    ];

    const merged = mergeShowcaseProjectsWithCloud(local, cloud, new Set(['proj_deleted_local']));
    expect(merged.map((p) => p.id)).toEqual(['proj_active_cloud', 'proj_1']);
  });

  it('drops teacher-deleted student projects in authoritative cloud mode even without cloudId or when cloud list is empty', () => {
    const local = [
      makeProject({ id: 'proj_legacy_deleted', cloudId: undefined, title: 'ผลงานเก่าที่ครูลบแล้ว' }),
      makeProject({ id: 'proj_cloud_deleted', cloudId: 'proj_cloud_deleted', title: 'ผลงานคลาวด์ที่ครูลบแล้ว' }),
      makeProject({ id: 'proj_inflight', cloudId: 'proj_inflight', title: 'ผลงานเพิ่งกดส่ง' }),
      makeProject({ id: 'proj_1', title: 'ตัวอย่าง 1' }),
    ];

    const mergedEmptyCloud = mergeShowcaseProjectsWithCloud(local, [], undefined, {
      authoritativeCloud: true,
      pendingPublishIds: new Set(['proj_inflight']),
    });
    expect(mergedEmptyCloud.map((p) => p.id)).toEqual(['proj_inflight', 'proj_1']);
  });
});

describe('resolveShowcaseThumbnail', () => {
  it('remaps legacy /src/assets/images/* paths to Vite-bundled image URLs and preserves data URLs', () => {
    expect(
      resolveShowcaseThumbnail('/src/assets/images/module_scratch_microbit_1791966916245.jpg', 'Micro:bit')
    ).toBe(BUNDLED_SHOWCASE_IMAGES.scratchMicrobit);
    expect(
      resolveShowcaseThumbnail('/src/assets/images/hero_computing_education_1791966913783.jpg', 'Scratch')
    ).toBe(BUNDLED_SHOWCASE_IMAGES.heroComputing);
    expect(resolveShowcaseThumbnail('', 'Micro:bit')).toBe(BUNDLED_SHOWCASE_IMAGES.scratchMicrobit);
    expect(resolveShowcaseThumbnail('data:image/png;base64,ABC', 'Scratch')).toBe('data:image/png;base64,ABC');
  });
});

describe('buildShowcaseRubricEvaluation', () => {
  it('clamps scores 1..4, sums totalScore, and assigns correct Thai quality levels', () => {
    const excellent = buildShowcaseRubricEvaluation({
      computationalThinking: 5,
      codingQuality: 4,
      creativityImpact: 4,
      presentationEthics: 3,
      gradedByName: 'ครูอนุสรณ์',
    });
    expect(excellent.computationalThinking).toBe(4);
    expect(excellent.totalScore).toBe(15);
    expect(excellent.levelLabel).toBe('ดีเยี่ยม');

    const good = buildShowcaseRubricEvaluation({
      computationalThinking: 3,
      codingQuality: 3,
      creativityImpact: 3,
      presentationEthics: 2,
      gradedByName: 'ครูอนุสรณ์',
    });
    expect(good.totalScore).toBe(11);
    expect(good.levelLabel).toBe('ดี');

    const needsWork = buildShowcaseRubricEvaluation({
      computationalThinking: 0,
      codingQuality: 1,
      creativityImpact: 2,
      presentationEthics: 1,
      gradedByName: 'ครูอนุสรณ์',
    });
    expect(needsWork.computationalThinking).toBe(1);
    expect(needsWork.totalScore).toBe(5);
    expect(needsWork.levelLabel).toBe('ควรพัฒนา');
  });
});

describe('pickMatchingClassroomAssignment', () => {
  it('prefers pending assignment matching the tool', () => {
    const scratchHw = makeAssignment({ id: 'hw_scratch', title: 'เกม Scratch ผจญภัย', status: 'pending' });
    const microbitHw = makeAssignment({
      id: 'hw_microbit',
      title: 'ระบบรดน้ำต้นไม้ Micro:bit IoT',
      status: 'pending',
    });

    expect(pickMatchingClassroomAssignment([scratchHw, microbitHw], 'Micro:bit')?.id).toBe('hw_microbit');
    expect(pickMatchingClassroomAssignment([scratchHw, microbitHw], 'Scratch')?.id).toBe('hw_scratch');
  });

  it('falls back to ungraded submitted assignment for re-submission and never overwrites graded assignments', () => {
    const graded = makeAssignment({
      id: 'hw_graded',
      title: 'เกม Scratch',
      status: 'graded',
      score: 18,
    });
    const submitted = makeAssignment({
      id: 'hw_submitted',
      title: 'โครงงาน Micro:bit',
      status: 'submitted',
    });

    expect(pickMatchingClassroomAssignment([graded, submitted], 'Scratch')?.id).toBe('hw_submitted');
    expect(pickMatchingClassroomAssignment([graded], 'Scratch')).toBeNull();
  });
});
