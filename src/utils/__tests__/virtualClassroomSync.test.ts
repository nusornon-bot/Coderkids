import { describe, expect, it } from 'vitest';
import {
  normalizeVirtualRoomCode,
  isValidVirtualRoomCode,
  isBuiltInDefaultRoomCode,
  mergeVirtualClassrooms,
  mergeAssignmentsWithSubmissions,
  buildStudentHomeworkDirectory,
  filterStudentHomeworkDirectory,
  filterAssignmentSubmissionsForTeacher,
  makeSafeClassroomMemberId,
  buildAvailableStudentsForClassroom,
  type VirtualClassroomMemberLike,
  type VirtualClassroomSubmissionRecord,
} from '../virtualClassroomSync.ts';
import type {
  ClassroomAssignment,
  LeaderboardEntry,
  UserProfile,
  VirtualClassroomRoom,
} from '../../types/index.ts';

describe('virtualClassroomSync', () => {
  it('normalizes room codes consistently (case-insensitive & trimmed)', () => {
    expect(normalizeVirtualRoomCode('  cs61  ')).toBe('CS61');
    expect(normalizeVirtualRoomCode('cod-2026')).toBe('COD-2026');
    expect(normalizeVirtualRoomCode('')).toBe('');
  });

  it('validates room codes matching Firestore rule pattern ^[A-Z0-9_-]{3,20}$', () => {
    expect(isValidVirtualRoomCode('CS61')).toBe(true);
    expect(isValidVirtualRoomCode('cs61')).toBe(true);
    expect(isValidVirtualRoomCode('COD-2026')).toBe(true);
    expect(isValidVirtualRoomCode('CK_P4_02')).toBe(true);
    expect(isValidVirtualRoomCode('AB')).toBe(false);
    expect(isValidVirtualRoomCode('ห้อง1')).toBe(false);
    expect(isValidVirtualRoomCode('A'.repeat(21))).toBe(false);
  });

  it('identifies built-in default room codes vs custom teacher rooms', () => {
    expect(isBuiltInDefaultRoomCode('cod-2026')).toBe(true);
    expect(isBuiltInDefaultRoomCode('CK-P4-02')).toBe(true);
    expect(isBuiltInDefaultRoomCode('CYBER-401')).toBe(true);
    expect(isBuiltInDefaultRoomCode('CS61')).toBe(false);
  });

  it('merges cloud and local classrooms with cloud precedence and custom rooms first', () => {
    const localRooms: VirtualClassroomRoom[] = [
      {
        id: 'room_1',
        code: 'COD-2026',
        name: 'Default Local Room',
        teacherName: 'ครู A',
        grade: 'ป.4/1',
        school: 'โรงเรียน',
        description: 'local',
        createdAt: 'วันนี้',
        studentsCount: 10,
      },
      {
        id: 'room_local_custom',
        code: 'cs61',
        name: 'Local CS61',
        teacherName: 'ครู B',
        grade: 'ป.6/1',
        school: 'โรงเรียน',
        description: 'stale local',
        createdAt: 'วันนี้',
        studentsCount: 1,
      },
    ];

    const cloudRooms: VirtualClassroomRoom[] = [
      {
        id: 'room_CS61',
        code: 'CS61',
        name: 'cs61',
        teacherName: 'นุสรณ์',
        grade: 'ประถมศึกษาปีที่ 6/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        description: 'cloud synced',
        createdAt: 'วันนี้',
        studentsCount: 25,
      },
    ];

    const merged = mergeVirtualClassrooms(localRooms, cloudRooms);
    expect(merged).toHaveLength(2);
    expect(merged[0].code).toBe('CS61');
    expect(merged[0].teacherName).toBe('นุสรณ์');
    expect(merged[0].studentsCount).toBe(25);
    expect(merged[1].code).toBe('COD-2026');
  });

  it('merges assignments with student submissions and teacher grades', () => {
    const assignments: ClassroomAssignment[] = [
      {
        id: 'hw_1',
        title: 'Scratch Maze',
        moduleKey: 'codingLab',
        dueDate: 'ศุกร์นี้',
        teacherNote: 'ทำให้ครบ',
        rewardPoints: 30,
        status: 'pending',
        maxScore: 30,
        targetRoomCode: 'CS61',
      },
      {
        id: 'hw_2',
        title: 'Micro:bit Thermometer',
        moduleKey: 'codingLab',
        dueDate: 'จันทร์หน้า',
        teacherNote: 'ส่งไฟล์ .hex',
        rewardPoints: 40,
        status: 'pending',
        maxScore: 40,
        targetRoomCode: 'CS61',
      },
    ];

    const submissions: VirtualClassroomSubmissionRecord[] = [
      {
        id: 'hw_1__student_1',
        roomCode: 'CS61',
        assignmentId: 'hw_1',
        studentMemberId: 'student_1',
        studentName: 'ด.ช.ต้นกล้า',
        submissionText: 'ส่งแล้วครับ',
        submissionUrl: 'https://scratch.mit.edu/projects/123',
        status: 'graded',
        score: 28,
        teacherFeedback: 'ทำได้ดีมาก',
        submittedAt: '10:30 น.',
      },
    ];

    const merged = mergeAssignmentsWithSubmissions(assignments, submissions);
    expect(merged[0].status).toBe('graded');
    expect(merged[0].score).toBe(28);
    expect(merged[0].teacherFeedback).toBe('ทำได้ดีมาก');
    expect(merged[0].submissionUrl).toBe('https://scratch.mit.edu/projects/123');
    expect(merged[1].status).toBe('pending');
  });

  describe('student homework directory search and status filtering', () => {
    const assignments: ClassroomAssignment[] = [
      {
        id: 'hw_1',
        title: 'เกมเขาวงกต Scratch',
        moduleKey: 'codingLab',
        dueDate: 'ศุกร์นี้',
        teacherNote: 'ส่งลิงก์หรือไฟล์',
        rewardPoints: 30,
        status: 'pending',
        maxScore: 30,
        targetRoomCode: 'CS61',
      },
      {
        id: 'hw_2',
        title: 'ผังงานอัลกอริทึม',
        moduleKey: 'thinking',
        dueDate: 'จันทร์หน้า',
        teacherNote: 'แนบไฟล์ภาพ',
        rewardPoints: 20,
        status: 'pending',
        maxScore: 20,
        targetRoomCode: 'CS61',
      },
    ];

    const members: VirtualClassroomMemberLike[] = [
      { memberId: 'teacher_1', displayName: 'ครูนุสรณ์ อ่อนทอง', role: 'teacher', avatarEmoji: '👩‍🏫' },
      { memberId: 'stu_1', displayName: 'ด.ช.ต้นกล้า ใจดี', role: 'student', avatarEmoji: '🐶', grade: 'ประถมศึกษาปีที่ 4/1' },
      { memberId: 'stu_2', displayName: 'ด.ญ.มะลิ แสนสุข', role: 'student', avatarEmoji: '🐱', grade: 'ประถมศึกษาปีที่ 5/5' },
      { memberId: 'stu_3', displayName: 'ด.ช.ภูผา รักเรียน', role: 'student', avatarEmoji: '🦊', grade: 'ป.6/2' },
    ];

    const submissions: VirtualClassroomSubmissionRecord[] = [
      {
        id: 'hw_1__stu_1',
        roomCode: 'CS61',
        assignmentId: 'hw_1',
        studentMemberId: 'stu_1',
        studentName: 'ด.ช.ต้นกล้า ใจดี',
        submissionText: 'เสร็จแล้วครับ',
        submissionFileName: 'tonkla_maze.sb3',
        status: 'submitted',
        submittedAt: '10:00 น.',
      },
      {
        id: 'hw_1__stu_2',
        roomCode: 'CS61',
        assignmentId: 'hw_1',
        studentMemberId: 'stu_2',
        studentName: 'ด.ญ.มะลิ แสนสุข',
        submissionText: 'ส่งงานเรียบร้อยค่ะ',
        submissionFileName: 'mali_maze.sb3',
        status: 'graded',
        score: 29,
        teacherFeedback: 'ยอดเยี่ยม',
        submittedAt: '09:30 น.',
      },
      {
        id: 'hw_2__stu_4',
        roomCode: 'CS61',
        assignmentId: 'hw_2',
        studentMemberId: 'stu_4',
        studentName: 'ด.ญ.แพรวา วงศ์สุวรรณ',
        submissionText: 'ส่งผังงานค่ะ',
        submissionFileName: 'praewa_flowchart.png',
        status: 'submitted',
        submittedAt: '11:15 น.',
      },
    ];

    it('builds directory combining members and submission-only students with accurate statuses', () => {
      const directory = buildStudentHomeworkDirectory(members, submissions, assignments, 'all');
      expect(directory).toHaveLength(5); // 4 students + 1 teacher

      const byId = new Map(directory.map((d) => [d.memberId, d]));
      expect(byId.get('stu_1')?.homeworkStatus).toBe('submitted');
      expect(byId.get('stu_1')?.pendingGradingCount).toBe(1);
      expect(byId.get('stu_2')?.homeworkStatus).toBe('graded');
      expect(byId.get('stu_2')?.gradedCount).toBe(1);
      expect(byId.get('stu_3')?.homeworkStatus).toBe('not_submitted');
      expect(byId.get('stu_3')?.submittedCount).toBe(0);
      expect(byId.get('stu_4')?.displayName).toBe('ด.ญ.แพรวา วงศ์สุวรรณ');
      expect(byId.get('stu_4')?.homeworkStatus).toBe('submitted');
      expect(byId.get('teacher_1')?.role).toBe('teacher');

      // Teachers are sorted after students
      expect(directory[directory.length - 1].role).toBe('teacher');
    });

    it('scopes student homework status to a single selected assignment', () => {
      const scopedHw1 = buildStudentHomeworkDirectory(members, submissions, assignments, 'hw_1');
      const byId = new Map(scopedHw1.map((d) => [d.memberId, d]));

      expect(byId.get('stu_1')?.homeworkStatus).toBe('submitted');
      expect(byId.get('stu_2')?.homeworkStatus).toBe('graded');
      expect(byId.get('stu_3')?.homeworkStatus).toBe('not_submitted');
      // stu_4 only submitted hw_2 and wasn't in members list, so not present under hw_1
      expect(byId.has('stu_4')).toBe(false);
    });

    it('filters directory by Thai name, memberId, or file name and excludes teachers on status filter', () => {
      const directory = buildStudentHomeworkDirectory(members, submissions, assignments, 'all');

      const notSubmitted = filterStudentHomeworkDirectory(directory, {
        statusFilter: 'not_submitted',
      });
      expect(notSubmitted.map((e) => e.memberId)).toEqual(['stu_3']);

      const waitingForGrading = filterStudentHomeworkDirectory(directory, {
        statusFilter: 'submitted',
      });
      expect(waitingForGrading.map((e) => e.memberId).sort()).toEqual(['stu_1', 'stu_4']);

      const searchByThaiName = filterStudentHomeworkDirectory(directory, {
        searchQuery: 'มะลิ',
        statusFilter: 'graded',
      });
      expect(searchByThaiName.map((e) => e.memberId)).toEqual(['stu_2']);

      const searchByFileName = filterStudentHomeworkDirectory(directory, {
        searchQuery: 'flowchart.png',
        statusFilter: 'all',
      });
      expect(searchByFileName.map((e) => e.memberId)).toEqual(['stu_4']);

      const searchByMemberId = filterStudentHomeworkDirectory(directory, {
        searchQuery: 'STU_3',
        statusFilter: 'all',
      });
      expect(searchByMemberId.map((e) => e.memberId)).toEqual(['stu_3']);
    });

    it('filters directory by grade level (ป.4, ป.5, ป.6), excludes teachers, and composes with status/search filters', () => {
      const membersWithRoomTrap: VirtualClassroomMemberLike[] = [
        ...members,
        {
          memberId: 'stu_4_5',
          displayName: 'ด.ญ. ฟ้าใส ป.4 ห้อง 5',
          role: 'student',
          avatarEmoji: '🐰',
          grade: 'ป.4/5',
        },
      ];
      const directory = buildStudentHomeworkDirectory(
        membersWithRoomTrap,
        submissions,
        assignments,
        'all'
      );

      // ป.4 must include stu_1 (ประถมศึกษาปีที่ 4/1) and stu_4_5 (ป.4/5), excluding teachers & other grades
      const p4 = filterStudentHomeworkDirectory(directory, { gradeFilter: 'p4' });
      expect(p4.map((e) => e.memberId).sort()).toEqual(['stu_1', 'stu_4_5']);
      expect(p4.every((e) => e.role === 'student')).toBe(true);

      // ป.5 must include only stu_2 (ประถมศึกษาปีที่ 5/5) and NOT stu_4_5 (ป.4/5)
      const p5 = filterStudentHomeworkDirectory(directory, { gradeFilter: 'p5' });
      expect(p5.map((e) => e.memberId)).toEqual(['stu_2']);

      // ป.6 must include only stu_3 (ป.6/2)
      const p6 = filterStudentHomeworkDirectory(directory, { gradeFilter: 'p6' });
      expect(p6.map((e) => e.memberId)).toEqual(['stu_3']);

      // Composing gradeFilter + statusFilter
      const p4NotSubmitted = filterStudentHomeworkDirectory(directory, {
        gradeFilter: 'p4',
        statusFilter: 'not_submitted',
      });
      expect(p4NotSubmitted.map((e) => e.memberId)).toEqual(['stu_4_5']);

      // Composing gradeFilter + searchQuery
      const p4Search = filterStudentHomeworkDirectory(directory, {
        gradeFilter: 'p4',
        searchQuery: 'ต้นกล้า',
      });
      expect(p4Search.map((e) => e.memberId)).toEqual(['stu_1']);
    });

    it('filters assignment submissions for teachers by student name and grading status', () => {
      const hw1Subs = submissions.filter((s) => s.assignmentId === 'hw_1');

      expect(
        filterAssignmentSubmissionsForTeacher(hw1Subs, { statusFilter: 'submitted' }).map(
          (s) => s.studentMemberId
        )
      ).toEqual(['stu_1']);

      expect(
        filterAssignmentSubmissionsForTeacher(hw1Subs, { statusFilter: 'graded' }).map(
          (s) => s.studentMemberId
        )
      ).toEqual(['stu_2']);

      expect(
        filterAssignmentSubmissionsForTeacher(hw1Subs, {
          searchQuery: 'ต้นกล้า',
          statusFilter: 'all',
        }).map((s) => s.studentMemberId)
      ).toEqual(['stu_1']);

      expect(
        filterAssignmentSubmissionsForTeacher(hw1Subs, {
          searchQuery: 'mali_maze',
          statusFilter: 'graded',
        }).map((s) => s.studentMemberId)
      ).toEqual(['stu_2']);
    });

    it('supports flexible grade search in student directory (e.g. 5/5 or ป.5/5)', () => {
      const directory = buildStudentHomeworkDirectory(members, submissions, assignments, 'all');

      expect(
        filterStudentHomeworkDirectory(directory, { searchQuery: '5/5' }).map((e) => e.memberId)
      ).toEqual(['stu_2']);

      expect(
        filterStudentHomeworkDirectory(directory, { searchQuery: 'ป.6/2' }).map((e) => e.memberId)
      ).toEqual(['stu_3']);
    });
  });

  describe('classroom student roster directory helpers', () => {
    it('sanitizes member IDs to satisfy Firestore rule pattern ^[a-zA-Z0-9_-]{1,128}$', () => {
      expect(makeSafeClassroomMemberId('uid_abc-123')).toBe('uid_abc-123');
      expect(makeSafeClassroomMemberId('  stu 10894 / p5  ')).toBe('stu_10894_p5');
      expect(makeSafeClassroomMemberId('ด.ช.ต้นกล้า')).toMatch(/^roster_\d+_[a-z0-9]+$/);
      expect(makeSafeClassroomMemberId('')).toMatch(/^roster_\d+_[a-z0-9]+$/);
    });

    it('merges Cloud and Sheet students, skips admins/guests, deduplicates by name, and marks existing room members', () => {
      const cloudStudents: LeaderboardEntry[] = [
        {
          id: 'uid_cloud_1',
          studentName: 'ด.ช.พณสร ไทยจินดา',
          studentId: '10894',
          avatarColor: 'bg-indigo-500',
          grade: 'ประถมศึกษาปีที่ 5/5',
          school: 'โรงเรียนอนุบาลนราธิวาส',
          avatarEmoji: '🐱',
          badgeTitle: 'นักคิดรุ่นเยาว์',
          points: 200,
          completedModules: 3,
        },
        {
          id: 'uid_cloud_2',
          studentName: 'ด.ญ.อริสา รักดี',
          studentId: '10901',
          avatarColor: 'bg-pink-500',
          grade: 'ประถมศึกษาปีที่ 4/1',
          school: 'โรงเรียนอนุบาลนราธิวาส',
          avatarEmoji: '🦊',
          badgeTitle: 'นักโค้ด',
          points: 150,
          completedModules: 2,
        },
      ];

      const baseProfile = {
        avatarId: 'cat',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        bio: '',
        joinedDate: '2026-01-01',
        streakDays: 1,
        unlockedRewardIds: [] as string[],
        selectedTitle: 'นักคิดรุ่นเยาว์',
      };

      const sheetProfiles: UserProfile[] = [
        {
          ...baseProfile,
          id: 'admin_teacher',
          name: 'ครูนุสรณ์ อ่อนทอง',
          grade: 'ครูผู้สอน',
          avatarEmoji: '👩‍🏫',
          role: 'admin',
        },
        {
          ...baseProfile,
          id: 'guest_learner',
          name: 'ผู้เยี่ยมชม',
          grade: 'ป.4',
          avatarEmoji: '🐱',
          role: 'student',
        },
        {
          ...baseProfile,
          id: 'sheet_dup',
          name: 'ด.ช.พณสร ไทยจินดา',
          studentId: '10894',
          grade: 'ป.5/5',
          avatarEmoji: '🐱',
          role: 'student',
        },
        {
          ...baseProfile,
          id: 'sheet_only',
          name: 'ด.ช.กวิน ใจกล้า',
          studentId: '10955',
          grade: 'ประถมศึกษาปีที่ 6/1',
          avatarEmoji: '🐼',
          role: 'student',
        },
      ];

      const existingMembers: VirtualClassroomMemberLike[] = [
        { memberId: 'uid_cloud_2', displayName: 'ด.ญ.อริสา รักดี', role: 'student' },
      ];

      const candidates = buildAvailableStudentsForClassroom({
        cloudStudents,
        sheetProfiles,
        existingMembers,
      });

      expect(candidates).toHaveLength(3);
      // Not-yet-in-room students appear before alreadyInRoom students
      expect(candidates[candidates.length - 1].displayName).toBe('ด.ญ.อริสา รักดี');
      expect(candidates[candidates.length - 1].alreadyInRoom).toBe(true);

      const sheetOnly = candidates.find((c) => c.studentId === '10955');
      expect(sheetOnly?.memberId).toBe('stu_10955');
      expect(sheetOnly?.source).toBe('sheet');
      expect(sheetOnly?.alreadyInRoom).toBe(false);

      const dedupedCloud = candidates.find((c) => c.studentId === '10894');
      expect(dedupedCloud?.memberId).toBe('uid_cloud_1');
      expect(dedupedCloud?.source).toBe('cloud');
    });
  });
});

