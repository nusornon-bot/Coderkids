import { describe, expect, it } from 'vitest';
import {
  computeAuthenticCompetenciesFromTelemetry,
  computeLeaderboardCompetencies,
  filterShowcaseProjectsForStudent,
  getCompetencyProficiencyTier,
  normalizeStudentMatchName,
} from '../competencyAssessment.ts';
import { computeStudentSkills } from '../../components/StudentSkillRadarModal.tsx';
import type { LeaderboardEntry, ShowcaseProject } from '../../types/index.ts';
import type { LocalExamAttemptRecord } from '../examHistoryStore.ts';
import type { PorPor5StudentRecord } from '../porPor5SyncStore.ts';

function makeEntry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    id: 'student_1',
    studentId: '24098',
    studentName: 'เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ',
    avatarColor: '#4f46e5',
    grade: 'ป.4/1',
    school: 'โรงเรียนอนุบาลนราธิวาส',
    badgeTitle: 'ยอดนักคิด',
    points: 21692,
    completedModules: 3,
    ...overrides,
  };
}

function makeShowcaseProject(overrides: Partial<ShowcaseProject> = {}): ShowcaseProject {
  return {
    id: 'proj_test_1',
    title: 'Smart Plant Watering',
    studentName: 'ด.ช.นรินทร์พัฒน์ พร้อยมณีโชติ (ปอนด์)',
    grade: 'ป.4/1',
    tool: 'Micro:bit',
    description: 'ระบบรดน้ำอัตโนมัติ',
    thumbnailUrl: '',
    tags: ['IoT'],
    likes: 3,
    codeHighlights: 'on start -> check moisture',
    reflectionNote: 'ทดสอบแล้วทำงานได้จริง',
    ...overrides,
  };
}

function makeExam(overrides: Partial<LocalExamAttemptRecord> = {}): LocalExamAttemptRecord {
  return {
    id: 'exam_1',
    examMode: 'mock_onet',
    title: 'แบบทดสอบ ว 4.2 ป.5',
    score: 16,
    maxScore: 20,
    percent: 80,
    correctCount: 16,
    totalQuestions: 20,
    durationSeconds: 300,
    tabSwitchCount: 0,
    weakestIndicator: 'ว 4.2 ป.5/4',
    indicatorSummary: ['ว 4.2 ป.5/4:80%'],
    createdAtMs: 1700000000000,
    dateLabel: '10 ธ.ค.',
    ...overrides,
  };
}

describe('competencyAssessment', () => {
  it('returns strictly 0% across all 4 axes when 0/4 modules, no exams, and no Showcase works exist despite high XP', () => {
    const res = computeAuthenticCompetenciesFromTelemetry({
      moduleProgress: { safety: false, thinking: false, codingLab: false, showcase: false },
      points: 21692,
      examHistory: [],
      gradedHomework: [],
      showcaseProjects: [],
      studentName: 'เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ',
    });

    expect(res.safety).toBe(0);
    expect(res.thinking).toBe(0);
    expect(res.codingLab).toBe(0);
    expect(res.showcase).toBe(0);
    expect(res.average).toBe(0);
    expect(res.source).toBe('telemetry');
  });

  it('scores only completed modules and leaves uncompleted modules without evidence at 0%', () => {
    const res = computeAuthenticCompetenciesFromTelemetry({
      moduleProgress: { safety: true, thinking: false, codingLab: false, showcase: false },
      points: 450,
      examHistory: [],
      gradedHomework: [],
      showcaseProjects: [],
      studentName: 'เด็กหญิงทดสอบ ระบบ',
    });

    expect(res.safety).toBeGreaterThanOrEqual(80);
    expect(res.safety).toBeLessThanOrEqual(100);
    expect(res.thinking).toBe(0);
    expect(res.codingLab).toBe(0);
    expect(res.showcase).toBe(0);
  });

  it('caps partial domain exam & graded homework evidence at <= 40% when module is incomplete', () => {
    const res = computeAuthenticCompetenciesFromTelemetry({
      moduleProgress: { safety: false, thinking: false, codingLab: false, showcase: false },
      points: 500,
      examHistory: [
        makeExam({
          indicatorSummary: ['ว 4.2 ป.5/4:80%'], // maps to pdpa/safety -> 0.4 * 80 = 32
        }),
      ],
      gradedHomework: [
        {
          id: 'hw_1',
          topic: 'Flowchart & Algorithm',
          title: 'ใบงานผังงาน',
          gradeScore: 5, // 100% -> 0.4 * 100 = 40
        },
      ],
      showcaseProjects: [],
    });

    expect(res.safety).toBe(32);
    expect(res.thinking).toBe(40);
    expect(res.codingLab).toBe(0);
    expect(res.showcase).toBe(0);
  });

  it('normalizes Thai honorifics and parenthetical nicknames when matching Showcase Gallery authorship', () => {
    expect(normalizeStudentMatchName('ด.ช.นรินทร์พัฒน์ พร้อยมณีโชติ (ปอนด์)')).toBe(
      normalizeStudentMatchName('เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ')
    );

    const projects = [
      makeShowcaseProject({ id: 'p1', studentName: 'ด.ช.นรินทร์พัฒน์ พร้อยมณีโชติ (ปอนด์)' }),
      makeShowcaseProject({ id: 'p2', studentName: 'เด็กหญิงคนอื่น นามสกุลอื่น' }),
    ];

    const matched = filterShowcaseProjectsForStudent(projects, 'เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ');
    expect(matched).toHaveLength(1);
    expect(matched[0].id).toBe('p1');

    // Showcase project grants bounded partial credit (<= 40%) before Module 4 completion
    const partialRes = computeAuthenticCompetenciesFromTelemetry({
      moduleProgress: { safety: true, thinking: true, codingLab: true, showcase: false },
      points: 600,
      showcaseProjects: projects,
      studentName: 'เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ',
    });
    expect(partialRes.matchedShowcaseCount).toBe(1);
    expect(partialRes.showcase).toBeGreaterThan(0);
    expect(partialRes.showcase).toBeLessThanOrEqual(40);
  });

  it('fixes the video bug: 3/4 modules + 21692 XP + 0 Showcase works never reports 99% and gives showcase 0%', () => {
    const entry = makeEntry({
      points: 21692,
      completedModules: 3,
      skillScores: undefined,
    });

    const evaluated = computeLeaderboardCompetencies({
      entry,
      isCurrentUser: false,
      showcaseProjects: [],
    });

    expect(evaluated.source).toBe('summary');
    expect(evaluated.isEstimated).toBe(true);
    expect(evaluated.showcase).toBe(0);
    expect(evaluated.average).toBeLessThan(75);
    expect(evaluated.average).not.toBe(99);
  });

  it('produces identical summary scores regardless of studentId/studentName hash differences', () => {
    const e1 = makeEntry({ id: 'a1', studentId: '10001', studentName: 'เด็กชาย ก', points: 1200, completedModules: 2 });
    const e2 = makeEntry({ id: 'z9', studentId: '99999', studentName: 'เด็กหญิง ฮ', points: 1200, completedModules: 2 });

    const r1 = computeLeaderboardCompetencies({ entry: e1, isCurrentUser: false, showcaseProjects: [] });
    const r2 = computeLeaderboardCompetencies({ entry: e2, isCurrentUser: false, showcaseProjects: [] });

    expect(r1).toEqual(r2);
  });

  it('respects strict priority order: current user telemetry > PorPor5 manual override > Cloud skillScores > PorPor5 auto > summary', () => {
    const baseEntry = makeEntry({
      skillScores: { safety: 91, thinking: 82, codingLab: 73, showcase: 64 },
    });

    const manualPorPor5: PorPor5StudentRecord = {
      id: 'pp5_1',
      studentId: '24098',
      name: 'เด็กชายนรินทร์พัฒน์ พร้อยมณีโชติ',
      nickname: 'ปอนด์',
      gradeLevelTag: 'ป.4',
      room: 'ป.4/1',
      fullGradeText: 'ป.4/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 21692,
      indicator1: 4,
      indicator2: 4,
      indicator3: 3,
      indicator4: 4,
      pdpaScore: 20, // 80%
      logicScore: 20, // 80%
      codingScore: 24, // 80%
      showcaseScore: 10, // 50%
      totalScore: 74,
      rubricAvg: 3.75,
      gradeLevel: 'ดีมาก (3.5)',
      status: 'ผ่านเกณฑ์',
      attendancePercent: 100,
      notes: 'ครูประเมินจากแฟ้มสะสมงานจริง',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'PorPor5',
      lastUpdated: '10:00',
      isManualOverride: true,
    };

    // Priority 1: current user live telemetry
    const p1 = computeLeaderboardCompetencies({
      entry: baseEntry,
      isCurrentUser: true,
      moduleProgress: { safety: true, thinking: false, codingLab: false, showcase: false },
      currentUserPoints: 300,
      porPor5Record: manualPorPor5,
    });
    expect(p1.source).toBe('telemetry');
    expect(p1.thinking).toBe(0);

    // Priority 2: PorPor5 manual override beats cloud skillScores for other students
    const p2 = computeLeaderboardCompetencies({
      entry: baseEntry,
      isCurrentUser: false,
      porPor5Record: manualPorPor5,
    });
    expect(p2.source).toBe('porpor5');
    expect(p2.safety).toBe(80);
    expect(p2.showcase).toBe(50);

    // Priority 3: Cloud skillScores beats auto PorPor5 and summary
    const p3 = computeLeaderboardCompetencies({
      entry: baseEntry,
      isCurrentUser: false,
    });
    expect(p3.source).toBe('cloud');
    expect(p3.safety).toBe(91);
    expect(p3.thinking).toBe(82);
    expect(p3.codingLab).toBe(73);
    expect(p3.showcase).toBe(64);

    // computeStudentSkills delegates consistently
    const modalStats = computeStudentSkills(baseEntry, false, 3, 21692);
    expect(modalStats.source).toBe('cloud');
    expect(modalStats.strongest.key).toBe('safety');
    expect(modalStats.growth.key).toBe('showcase');
  });

  it('returns accurate proficiency tier labels including unassessed 0%', () => {
    expect(getCompetencyProficiencyTier(0).label).toBe('ยังไม่มีคะแนนประเมิน');
    expect(getCompetencyProficiencyTier(35).label).toContain('กำลังพัฒนา');
    expect(getCompetencyProficiencyTier(55).label).toContain('ผ่านเกณฑ์');
    expect(getCompetencyProficiencyTier(70).label).toContain('ชำนาญ');
    expect(getCompetencyProficiencyTier(90).label).toBe('ระดับเชี่ยวชาญ (Master)');
  });

  it('ignores stale all-zero Cloud skillScores when student has completedModules > 0', () => {
    const entry = makeEntry({
      studentId: '10674',
      studentName: 'เด็กชาย นันทพัทธ์ แก้วชมจิตต์',
      points: 21692,
      completedModules: 2,
      skillScores: { safety: 0, thinking: 0, codingLab: 0, showcase: 0 },
    });

    const evaluated = computeLeaderboardCompetencies({
      entry,
      isCurrentUser: false,
      showcaseProjects: [],
    });

    expect(evaluated.source).toBe('summary');
    expect(evaluated.safety).toBeGreaterThan(0);
    expect(evaluated.thinking).toBeGreaterThan(0);
    expect(evaluated.codingLab).toBeGreaterThan(0);
    expect(evaluated.showcase).toBe(0);
    expect(evaluated.average).toBeGreaterThan(0);
  });

  it('ignores untouched all-zero PorPor5 record when student has completedModules > 0, while keeping 0/4 students at 0%', () => {
    const untouchedZeroPorPor5: PorPor5StudentRecord = {
      id: 'pp5_zero',
      studentId: '10708',
      name: 'เด็กชาย ฟารีส มานะธีรกุล',
      nickname: '',
      gradeLevelTag: 'ป.6',
      room: 'ป.6/2',
      fullGradeText: 'ป.6/2',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 10450,
      indicator1: 1,
      indicator2: 1,
      indicator3: 1,
      indicator4: 1,
      pdpaScore: 0,
      logicScore: 0,
      codingScore: 0,
      showcaseScore: 0,
      totalScore: 0,
      rubricAvg: 1,
      gradeLevel: 'ควรปรับปรุง (1)',
      status: 'ปรับปรุง',
      attendancePercent: 0,
      notes: 'รอประเมิน',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'PorPor5',
      lastUpdated: '10:00',
      isManualOverride: true,
    };

    const withModules = computeLeaderboardCompetencies({
      entry: makeEntry({
        studentId: '10708',
        studentName: 'เด็กชาย ฟารีส มานะธีรกุล',
        points: 10450,
        completedModules: 3,
      }),
      isCurrentUser: false,
      porPor5Record: untouchedZeroPorPor5,
      showcaseProjects: [],
    });
    expect(withModules.source).toBe('summary');
    expect(withModules.average).toBeGreaterThan(0);

    const zeroModules = computeLeaderboardCompetencies({
      entry: makeEntry({
        studentId: '12088',
        studentName: 'เด็กชาย อาลีฟร์ ยือลี',
        points: 2315,
        completedModules: 0,
      }),
      isCurrentUser: false,
      porPor5Record: untouchedZeroPorPor5,
      showcaseProjects: [],
    });
    expect(zeroModules.average).toBe(0);
  });
});

