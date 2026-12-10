import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockIsCloudReady,
  mockListPorPor5,
  mockListAllStudentsTelemetry,
  mockSavePorPor5,
} = vi.hoisted(() => ({
  mockIsCloudReady: vi.fn(() => true),
  mockListPorPor5: vi.fn(async (): Promise<any[]> => []),
  mockListAllStudentsTelemetry: vi.fn(async (): Promise<any[]> => []),
  mockSavePorPor5: vi.fn(async () => true),
}));

vi.mock('../../services/firestoreService.ts', () => ({
  isCloudFirestoreReadyForUser: mockIsCloudReady,
  listPorPor5RecordsFromFirestore: mockListPorPor5,
  listAllStudentsTelemetryFromFirestore: mockListAllStudentsTelemetry,
  savePorPor5RecordsToFirestore: mockSavePorPor5,
}));

vi.mock('../../services/googleSheetsService.ts', () => ({
  TARGET_SPREADSHEET_ID: 'test-sheet-id',
  fetchStudentsFromGoogleSheet: vi.fn(async () => ({ students: [], rawRows: [] })),
  readLogsFromGoogleSheet: vi.fn(async () => ({ rows: [] })),
  getFirebaseAuthHeaders: vi.fn(async () => ({})),
  saveProfileToGoogleSheet: vi.fn(async () => ({ success: true, sheetTitle: 'Students' })),
}));

import {
  computeAutoScoresFromTelemetry,
  computeGradeLevelFromTotal,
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

    const failed = recalculateFromModuleScores(base, {
      pdpaScore: 10,
      logicScore: 10,
      codingScore: 12,
      showcaseScore: 8,
    });
    expect(failed.totalScore).toBe(40);
    expect(failed.gradeLevel).toBe('ควรปรับปรุง (1)');
    expect(failed.status).toBe('ปรับปรุง');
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

  it('merges live Cloud Firestore student telemetry into teacher reports while preserving saved teacher overrides', async () => {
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
    ] as any);

    const res = await syncPorPor5RosterWithCloud({});

    expect(res.records).toHaveLength(2);
    const stu1 = res.records.find((r) => r.studentId === '10894');
    const stu2 = res.records.find((r) => r.studentId === '10895');

    expect(stu1).toBeDefined();
    expect(stu1?.email).toBe('10894@anubalnara.ac.th');
    expect(stu1?.fullGradeText).toBe('ป.6/2');
    expect(stu1?.points).toBe(260);
    expect(stu1?.notes).toContain('3/4 โมดูล');
    expect(stu1?.notes).toContain('90%');

    // Manual teacher override in porpor5Records must remain intact while gaining live email/points
    expect(stu2).toBeDefined();
    expect(stu2?.totalScore).toBe(95);
    expect(stu2?.notes).toBe('ครูประเมินผลงานดีเยี่ยม');
    expect(stu2?.email).toBe('10895@anubalnara.ac.th');
    expect(stu2?.points).toBe(180);
    expect(res.message).toContain('Cloud Firestore 2 คน');
  });
});
