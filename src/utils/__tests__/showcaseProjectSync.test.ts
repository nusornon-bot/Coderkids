import { describe, expect, it } from 'vitest';
import type { ClassroomAssignment, ShowcaseProject } from '../../types/index.ts';
import {
  canManageShowcaseProject,
  isBuiltInDemoShowcaseProject,
  mergeShowcaseProjectsWithCloud,
  pickMatchingClassroomAssignment,
} from '../showcaseProjectSync.ts';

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
      }),
    ];

    const merged = mergeShowcaseProjectsWithCloud(local, cloud);
    expect(merged.map((p) => p.id)).toEqual(['proj_u1', 'proj_1']);
    expect(merged[0].title).toBe('ชื่อใหม่จากคลาวด์');
    expect(merged[0].thumbnailUrl).toBe('data:image/png;base64,LOCAL_IMG');
    expect(merged[0].images).toEqual(['data:image/png;base64,LOCAL_IMG']);
    expect(merged[0].stageHistory?.draft?.note).toBe('ร่างแรก');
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
