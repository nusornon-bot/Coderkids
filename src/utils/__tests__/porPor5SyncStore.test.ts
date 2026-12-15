import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockIsCloudReady,
  mockListPorPor5,
  mockListAllStudentsTelemetry,
  mockSavePorPor5,
  mockFetchStudentsFromSheet,
} = vi.hoisted(() => ({
  mockIsCloudReady: vi.fn(() => true),
  mockListPorPor5: vi.fn(async (): Promise<any[]> => []),
  mockListAllStudentsTelemetry: vi.fn(async (): Promise<any[]> => []),
  mockSavePorPor5: vi.fn(async () => true),
  mockFetchStudentsFromSheet: vi.fn(async (): Promise<any> => ({ students: [], rawRows: [] })),
}));

vi.mock('../../services/firestoreService.ts', () => ({
  isCloudFirestoreReadyForUser: mockIsCloudReady,
  listPorPor5RecordsFromFirestore: mockListPorPor5,
  listAllStudentsTelemetryFromFirestore: mockListAllStudentsTelemetry,
  savePorPor5RecordsToFirestore: mockSavePorPor5,
}));

vi.mock('../../services/googleSheetsService.ts', () => ({
  TARGET_SPREADSHEET_ID: 'test-sheet-id',
  fetchStudentsFromGoogleSheet: mockFetchStudentsFromSheet,
  readLogsFromGoogleSheet: vi.fn(async () => ({ rows: [] })),
  getFirebaseAuthHeaders: vi.fn(async () => ({})),
  saveProfileToGoogleSheet: vi.fn(async () => ({ success: true, sheetTitle: 'Students' })),
}));

import {
  computeAutoScoresFromTelemetry,
  computeGradeLevelFromTotal,
  getImmediatePorPor5Roster,
  indicatorFromScore,
  parseGradeAndRoom,
  recalculateFromIndicators,
  recalculateFromModuleScores,
  scoreFromIndicator,
  syncPorPor5RosterWithCloud,
  type PorPor5StudentRecord,
} from '../porPor5SyncStore.ts';
import type { LocalExamAttemptRecord } from '../examHistoryStore.ts';

function makeBaseRecord(): PorPor5StudentRecord {
  return {
    id: 'stu_1',
    studentId: '10894',
    name: 'เด็กชายต้นกล้า วิทยาการ',
    nickname: 'ต้นกล้า',
    gradeLevelTag: 'ป.5',
    room: '5/1',
    fullGradeText: 'ป.5/1',
    school: 'โรงเรียนอนุบาลนราธิวาส',
    avatarEmoji: '🐱',
    email: '10894@anubalnara.ac.th',
    points: 120,
    indicator1: 3,
    indicator2: 3,
    indicator3: 3,
    indicator4: 3,
    pdpaScore: 19,
    logicScore: 19,
    codingScore: 23,
    showcaseScore: 15,
    totalScore: 76,
    rubricAvg: 3,
    gradeLevel: 'ดีมาก (3.5)',
    status: 'ผ่านเกณฑ์',
    attendancePercent: 98,
    notes: '',
    isRealStudent: true,
    isCurrentActiveUser: false,
    sourceLabel: 'Test',
    lastUpdated: '10:00',
  };
}

describe('porPor5SyncStore calculation helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchStudentsFromSheet.mockResolvedValue({ students: [], rawRows: [] });
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('normalizes Thai grade strings and room numbers cleanly', () => {
    expect(parseGradeAndRoom('ป.4/2')).toEqual({
      gradeLevelTag: 'ป.4',
      room: '4/2',
      fullGradeText: 'ป.4/2',
    });
    expect(parseGradeAndRoom('ประถมศึกษาปีที่ 5/3')).toEqual({
      gradeLevelTag: 'ป.5',
      room: '5/3',
      fullGradeText: 'ป.5/3',
    });
    expect(parseGradeAndRoom('ป.6')).toEqual({
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
    });
  });

  it('computes PorPor 5 grade level and indicator mappings accurately', () => {
    expect(computeGradeLevelFromTotal(85)).toBe('ดีเยี่ยม (4)');
    expect(computeGradeLevelFromTotal(76)).toBe('ดีมาก (3.5)');
    expect(computeGradeLevelFromTotal(71)).toBe('ดี (3)');
    expect(computeGradeLevelFromTotal(55)).toBe('ผ่านเกณฑ์ (2)');
    expect(computeGradeLevelFromTotal(42)).toBe('ควรปรับปรุง (1)');

    expect(indicatorFromScore(22, 25)).toBe(4);
    expect(scoreFromIndicator(4, 25)).toBe(23);
  });

  it('recalculates total scores and status when indicators or module scores change', () => {
    const base = makeBaseRecord();

    const upgraded = recalculateFromIndicators(base, {
      indicator1: 4,
      indicator2: 4,
      indicator3: 4,
      indicator4: 4,
    });
    expect(upgraded.totalScore).toBeGreaterThanOrEqual(90);
    expect(upgraded.rubricAvg).toBe(4);
    expect(upgraded.gradeLevel).toBe('ดีเยี่ยม (4)');
    expect(upgraded.status).toBe('ผ่านเกณฑ์');
    expect(upgraded.isManualOverride).toBe(true);

    const failed = recalculateFromModuleScores(base, {
      pdpaScore: 10,
      logicScore: 10,
      codingScore: 12,
      showcaseScore: 8,
    });
    expect(failed.totalScore).toBe(40);
    expect(failed.gradeLevel).toBe('ควรปรับปรุง (1)');
    expect(failed.status).toBe('ปรับปรุง');
    expect(failed.isManualOverride).toBe(true);
  });

  it('scores 0 for all uncompleted modules when a student has XP but 0/4 completed modules and no exams', () => {
    const base = makeBaseRecord();
    const computed = computeAutoScoresFromTelemetry({
      baseRecord: base,
      points: 65,
      moduleProgress: { safety: false, thinking: false, codingLab: false, showcase: false },
      examHistory: [],
    });

    expect(computed.pdpaScore).toBe(0);
    expect(computed.logicScore).toBe(0);
    expect(computed.codingScore).toBe(0);
    expect(computed.showcaseScore).toBe(0);
    expect(computed.totalScore).toBe(0);
    expect(computed.status).toBe('ปรับปรุง');
    expect(computed.gradeLevel).toBe('ควรปรับปรุง (1)');
    expect(computed.notes).toContain('0/4 โมดูล');
  });

  it('awards scores strictly to completed modules and domain-specific exams while keeping uncompleted modules at 0', () => {
    const base = makeBaseRecord();
    const exams: LocalExamAttemptRecord[] = [
      {
        id: 'ex_pdpa',
        examMode: 'exam_arena',
        title: 'แบบทดสอบพลเมืองดิจิทัล',
        score: 8,
        maxScore: 10,
        percent: 80,
        correctCount: 8,
        totalQuestions: 10,
        durationSeconds: 180,
        tabSwitchCount: 0,
        weakestIndicator: 'ไม่มี',
        indicatorSummary: ['ว 4.2 ป.5/4:80%'],
        createdAtMs: 1000,
        dateLabel: 'วันนี้',
      },
    ];

    const onlyThinkingDone = computeAutoScoresFromTelemetry({
      baseRecord: base,
      points: 120,
      moduleProgress: { safety: false, thinking: true, codingLab: false, showcase: false },
      examHistory: exams,
    });

    // Module 2 (logic) completed -> gets real score
    expect(onlyThinkingDone.logicScore).toBeGreaterThanOrEqual(20);
    // Module 1 (PDPA) not completed, but 80% on indicator /4 exam -> partial exam credit (8/25)
    expect(onlyThinkingDone.pdpaScore).toBe(8);
    // Module 3 & 4 not completed and no exam evidence -> strictly 0
    expect(onlyThinkingDone.codingScore).toBe(0);
    expect(onlyThinkingDone.showcaseScore).toBe(0);
  });

  it('computes realistic PorPor 5 telemetry scores from completed modules, exams, and XP', () => {
    const base = makeBaseRecord();
    const exams: LocalExamAttemptRecord[] = [
      {
        id: 'ex1',
        examMode: 'mock_onet',
        title: 'Mock 1',
        score: 27,
        maxScore: 30,
        percent: 90,
        correctCount: 27,
        totalQuestions: 30,
        durationSeconds: 700,
        tabSwitchCount: 0,
        weakestIndicator: 'ไม่มี',
        indicatorSummary: [],
        createdAtMs: 1000,
        dateLabel: 'วันนี้',
      },
    ];

    const computed = computeAutoScoresFromTelemetry({
      baseRecord: base,
      points: 280,
      moduleProgress: { safety: true, thinking: true, codingLab: true, showcase: true },
      examHistory: exams,
      attendanceCount: 5,
    });

    expect(computed.totalScore).toBeGreaterThanOrEqual(90);
    expect(computed.gradeLevel).toBe('ดีเยี่ยม (4)');
    expect(computed.attendancePercent).toBe(100);
    expect(computed.notes).toContain('4/4 โมดูล');
    expect(computed.notes).toContain('90%');
  });

  it('merges live Cloud Firestore student telemetry into teacher reports while preserving saved teacher overrides and clearing stale auto-scores', async () => {
    mockListPorPor5.mockResolvedValueOnce([
      {
        studentId: '10895',
        name: 'ด.ญ. มะลิวัลย์ ใจดี',
        gradeRoom: 'ป.6/1',
        pdpaScore: 24,
        logicScore: 24,
        codingScore: 28,
        showcaseScore: 19,
        totalScore: 95,
        indicator1: 4,
        indicator2: 4,
        indicator3: 4,
        indicator4: 4,
        attendancePercent: 100,
        notes: 'ครูประเมินผลงานดีเยี่ยม',
      } as any,
      {
        studentId: '10899',
        name: 'พณสร ไทยจินดา',
        gradeRoom: 'ป.5/5',
        pdpaScore: 17,
        logicScore: 16,
        codingScore: 19,
        showcaseScore: 13,
        totalScore: 65,
        indicator1: 2,
        indicator2: 2,
        indicator3: 2,
        indicator4: 3,
        attendancePercent: 98,
        notes: 'คำนวณอัตโนมัติจากผลงานจริง • ผ่าน 0/4 โมดูล • สะสม 85 XP',
      } as any,
    ]);

    mockListAllStudentsTelemetry.mockResolvedValueOnce([
      {
        uid: 'uid_student_1',
        studentId: '10894',
        displayName: 'ด.ช. กิตติภพ สุริยวงศ์',
        nickname: 'ภพ',
        avatarEmoji: '🦊',
        grade: 'ประถมศึกษาปีที่ 6/2',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        email: '10894@anubalnara.ac.th',
        points: 260,
        completedModulesCount: 3,
        streakDays: 4,
        moduleProgress: { safety: true, thinking: true, codingLab: true, showcase: false },
        claimedActivitiesCount: 12,
        unlockedBadgesCount: 4,
        examAttempts: [
          {
            id: 'att_1',
            examMode: 'mock_onet',
            title: 'O-NET ชุด 1',
            score: 18,
            maxScore: 20,
            percent: 90,
            correctCount: 18,
            totalQuestions: 20,
            durationSeconds: 420,
            tabSwitchCount: 0,
            weakestIndicator: 'ว 4.2 ป.6/3',
            indicatorSummary: [],
            createdAtMs: 1700000000000,
          },
        ],
        updatedAtLabel: 'วันนี้ 10:15',
      },
      {
        uid: 'uid_student_2',
        studentId: '10895',
        displayName: 'ด.ญ. มะลิวัลย์ ใจดี',
        nickname: 'มะลิ',
        avatarEmoji: '🐼',
        grade: 'ประถมศึกษาปีที่ 6/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        email: '10895@anubalnara.ac.th',
        points: 180,
        completedModulesCount: 2,
        streakDays: 2,
        moduleProgress: { safety: true, thinking: true, codingLab: false, showcase: false },
        claimedActivitiesCount: 6,
        unlockedBadgesCount: 2,
        examAttempts: [],
        updatedAtLabel: 'วันนี้ 10:20',
      },
      {
        uid: 'uid_student_3',
        studentId: '10899',
        displayName: 'พณสร ไทยจินดา',
        nickname: 'พณสร',
        avatarEmoji: '🐱',
        grade: 'ป.5/5',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        email: '10899@anubalnara.ac.th',
        points: 65,
        completedModulesCount: 0,
        streakDays: 1,
        moduleProgress: { safety: false, thinking: false, codingLab: false, showcase: false },
        claimedActivitiesCount: 1,
        unlockedBadgesCount: 0,
        examAttempts: [],
        updatedAtLabel: 'วันนี้ 10:25',
      },
    ] as any);

    mockFetchStudentsFromSheet.mockResolvedValueOnce({
      students: [
        {
          id: 'sheet_10899',
          studentId: '10899',
          name: 'พณสร ไทยจินดา',
          nickname: 'พณสร',
          grade: 'ป.5/5',
          school: 'โรงเรียนอนุบาลนราธิวาส',
          avatarEmoji: '🐱',
          contactEmail: '10899@anubalnara.ac.th',
        },
      ],
      rawRows: [
        ['รหัส', 'ห้อง', 'ชื่อ', '', '', '', '', '', 'แต้ม'],
        ['10899', 'ป.5/5', 'พณสร ไทยจินดา', '', '', '', '', '', ''],
      ],
    });

    const res = await syncPorPor5RosterWithCloud({});

    expect(res.records).toHaveLength(3);
    const stu1 = res.records.find((r) => r.studentId === '10894');
    const stu2 = res.records.find((r) => r.studentId === '10895');
    const stu3 = res.records.find((r) => r.studentId === '10899');

    // Completed 3/4 modules -> showcase (module 4) must remain 0
    expect(stu1).toBeDefined();
    expect(stu1?.email).toBe('10894@anubalnara.ac.th');
    expect(stu1?.fullGradeText).toBe('ป.6/2');
    expect(stu1?.points).toBe(260);
    expect(stu1?.pdpaScore).toBeGreaterThanOrEqual(20);
    expect(stu1?.logicScore).toBeGreaterThanOrEqual(20);
    expect(stu1?.codingScore).toBeGreaterThanOrEqual(24);
    expect(stu1?.showcaseScore).toBe(0);
    expect(stu1?.notes).toContain('3/4 โมดูล');
    expect(stu1?.notes).toContain('90%');

    // Manual teacher override in porpor5Records must remain intact while gaining live email/points
    expect(stu2).toBeDefined();
    expect(stu2?.totalScore).toBe(95);
    expect(stu2?.notes).toBe('ครูประเมินผลงานดีเยี่ยม');
    expect(stu2?.email).toBe('10895@anubalnara.ac.th');
    expect(stu2?.points).toBe(180);

    // Stale auto-generated 17/16/19/13 record + blank Google Sheets XP cell must recompute to authentic 0 scores & real 65 XP
    expect(stu3).toBeDefined();
    expect(stu3?.points).toBe(65);
    expect(stu3?.pdpaScore).toBe(0);
    expect(stu3?.logicScore).toBe(0);
    expect(stu3?.codingScore).toBe(0);
    expect(stu3?.showcaseScore).toBe(0);
    expect(stu3?.totalScore).toBe(0);
    expect(stu3?.status).toBe('ปรับปรุง');

    // Read-only sync must not write back to Firestore porpor5Records
    expect(mockSavePorPor5).not.toHaveBeenCalled();
    expect(res.message).toContain('Cloud Firestore 3 คน');
  });

  it('excludes admin/guest profiles, fetches up to 200 cloud telemetry students, merges Thai prefixes, and uses skillScores fallback when moduleProgress is omitted', async () => {
    const adminProfile: any = {
      id: 'admin_nusorn',
      role: 'admin',
      name: 'นายนุสรณ์ อ่อนทอง',
      studentId: 'ADMIN-01',
      grade: 'ป.6/1',
      points: 999,
    };
    const guestProfile: any = {
      id: 'guest_learner',
      role: 'student',
      name: 'นักเรียนผู้มาเยือน',
      grade: 'ป.4/1',
      points: 50,
    };
    const immediate = getImmediatePorPor5Roster({
      currentProfile: adminProfile,
      profiles: [guestProfile],
      currentPoints: 999,
    });
    expect(immediate).toHaveLength(0);

    mockListAllStudentsTelemetry.mockResolvedValueOnce([
      {
        uid: 'uid_top1',
        studentId: '10888',
        displayName: 'เด็กชายศิริวัฒน์ แซ่ลี้',
        nickname: 'วัฒน์',
        avatarEmoji: '🦁',
        grade: 'ประถมศึกษาปีที่ 6/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        email: '10888@anubalnara.ac.th',
        points: 21692,
        completedModulesCount: 3,
        streakDays: 7,
        // Simulate unenriched >120 or non-admin read where private moduleProgress is undefined,
        // while publicLeaderboard skillScores already reflects 3/4 completed modules
        moduleProgress: undefined,
        skillScores: { safety: 95, thinking: 95, codingLab: 95, showcase: 0 },
        claimedActivitiesCount: 0,
        unlockedBadgesCount: 0,
        examAttempts: [],
        updatedAtLabel: 'วันนี้ 12:00',
      },
    ] as any);

    mockFetchStudentsFromSheet.mockResolvedValueOnce({
      students: [
        {
          id: 'sheet_10888',
          studentId: '',
          name: 'ด.ช. ศิริวัฒน์ แซ่ลี้',
          nickname: 'วัฒน์',
          grade: 'ป.6/1',
          school: 'โรงเรียนอนุบาลนราธิวาส',
          avatarEmoji: '🦁',
          contactEmail: '',
        },
      ],
      rawRows: [],
    });

    const synced = await syncPorPor5RosterWithCloud({
      currentProfile: adminProfile,
      profiles: [guestProfile],
    });

    expect(mockListAllStudentsTelemetry).toHaveBeenCalledWith(200, { forceRefresh: undefined });
    // Admin and guest excluded; เด็กชาย + ด.ช. merged into 1 record
    expect(synced.records).toHaveLength(1);
    const topStu = synced.records[0];
    expect(topStu.points).toBe(21692);
    expect(topStu.completedModules).toEqual({
      safety: true,
      thinking: true,
      codingLab: true,
      showcase: false,
    });
    expect(topStu.pdpaScore).toBeGreaterThanOrEqual(20);
    expect(topStu.logicScore).toBeGreaterThanOrEqual(20);
    expect(topStu.codingScore).toBeGreaterThanOrEqual(24);
    expect(topStu.showcaseScore).toBe(0);
    expect(topStu.status).toBe('ผ่านเกณฑ์');
  });
});
