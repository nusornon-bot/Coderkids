import { describe, expect, it } from 'vitest';
import type { PorPor5StudentRecord } from '../porPor5SyncStore.ts';
import {
  buildGradeCohortReportData,
  buildIndividualStudentReportData,
  extractSortedRoomsForGrade,
} from '../project2570ReportBuilder.ts';
import { loadProject2570LocalState } from '../coderKidsProject2570Store.ts';

function makeStudent(overrides: Partial<PorPor5StudentRecord> = {}): PorPor5StudentRecord {
  return {
    id: 'stu_1',
    studentId: '10001',
    name: 'เด็กชาย โปรดปราน ศรีสว่าง',
    nickname: 'โปรด',
    gradeLevelTag: 'ป.6',
    room: 'ป.6/2',
    fullGradeText: 'ประถมศึกษาปีที่ 6/2',
    school: 'โรงเรียนอนุบาลนราธิวาส',
    avatarEmoji: '🐱',
    email: '10001@anubalnara.ac.th',
    points: 1684,
    indicator1: 4,
    indicator2: 4,
    indicator3: 3,
    indicator4: 4,
    pdpaScore: 24,
    logicScore: 23,
    codingScore: 28,
    showcaseScore: 16,
    totalScore: 91,
    rubricAvg: 3.75,
    gradeLevel: 'ดีเยี่ยม (4)',
    status: 'ผ่านเกณฑ์',
    attendancePercent: 100,
    notes: '',
    isRealStudent: true,
    isCurrentActiveUser: false,
    sourceLabel: 'Cloud',
    lastUpdated: '2026-12-14',
    completedModules: {
      safety: true,
      thinking: true,
      codingLab: true,
      showcase: true,
    },
    ...overrides,
  };
}

describe('project2570ReportBuilder', () => {
  const roster: PorPor5StudentRecord[] = [
    makeStudent({
      id: 'stu_p6_2_a',
      studentId: '11253',
      name: 'เด็กชาย โปรดปราน ศรีสว่าง',
      gradeLevelTag: 'ป.6',
      room: 'ป.6/2',
      fullGradeText: 'ประถมศึกษาปีที่ 6/2',
      points: 1684,
      totalScore: 91,
      status: 'ผ่านเกณฑ์',
    }),
    makeStudent({
      id: 'stu_p6_2_b',
      studentId: '10708',
      name: 'เด็กชาย ฟารีส มานะธีรกุล',
      gradeLevelTag: 'ป.6',
      room: 'ป.6/2',
      fullGradeText: 'ประถมศึกษาปีที่ 6/2',
      points: 10450,
      totalScore: 71,
      status: 'ผ่านเกณฑ์',
      completedModules: { safety: true, thinking: true, codingLab: true, showcase: false },
    }),
    makeStudent({
      id: 'stu_p4_10',
      studentId: '12001',
      name: 'เด็กหญิง กานดา สุขใจ',
      gradeLevelTag: 'ป.4',
      room: 'ป.4/10',
      fullGradeText: 'ประถมศึกษาปีที่ 4/10',
      points: 450,
      totalScore: 55,
      status: 'ผ่านเกณฑ์',
      completedModules: { safety: true, thinking: false, codingLab: false, showcase: false },
    }),
    makeStudent({
      id: 'stu_p4_2',
      studentId: '12002',
      name: 'เด็กชาย ปกรณ์ กล้าหาญ',
      gradeLevelTag: 'ป.4',
      room: 'ป.4/2',
      fullGradeText: 'ประถมศึกษาปีที่ 4/2',
      points: 120,
      totalScore: 30,
      codingScore: 5,
      pdpaScore: 5,
      logicScore: 10,
      showcaseScore: 10,
      indicator1: 1,
      indicator2: 1,
      indicator3: 1,
      indicator4: 1,
      rubricAvg: 1.0,
      gradeLevel: 'ควรปรับปรุง (1)',
      status: 'ปรับปรุง',
      completedModules: { safety: false, thinking: false, codingLab: false, showcase: false },
    }),
  ];

  const baseState = loadProject2570LocalState();

  it('extracts rooms sorted numerically per grade level', () => {
    expect(extractSortedRoomsForGrade(roster, 'all')).toEqual(['ป.4/2', 'ป.4/10', 'ป.6/2']);
    expect(extractSortedRoomsForGrade(roster, 'ป.4')).toEqual(['ป.4/2', 'ป.4/10']);
    expect(extractSortedRoomsForGrade(roster, 'ป.6')).toEqual(['ป.6/2']);
    expect(extractSortedRoomsForGrade(roster, 'ป.5')).toEqual([]);
  });

  it('builds strictly scoped individual student report data with 4 KPIs and resource stats', () => {
    const report = buildIndividualStudentReportData({
      student: roster[0],
      roster,
      baseSessions: baseState.sessions,
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      effectiveResourceLogs: [
        {
          ownerId: 'stu_p6_2_a',
          studentName: 'เด็กชาย โปรดปราน ศรีสว่าง',
          gradeRoom: 'ป.6/2',
          uniqueResourcesCount: 2,
          visitedResources: ['scratch_studio', 'cyber_safety_lab'],
          totalVisits: 9,
          lastResourceTitle: 'Scratch Studio',
          lastAccessDateText: '14 ธ.ค. 69',
        },
        {
          ownerId: 'stu_p6_2_b',
          studentName: 'เด็กชาย ฟารีส มานะธีรกุล',
          gradeRoom: 'ป.6/2',
          uniqueResourcesCount: 1,
          visitedResources: ['scratch_studio'],
          totalVisits: 50,
          lastResourceTitle: 'Scratch Studio',
          lastAccessDateText: '14 ธ.ค. 69',
        },
      ],
      effectiveResourceSkillEvals: [],
      projects: [],
      examHistory: [],
    });

    expect(report.student.id).toBe('stu_p6_2_a');
    expect(report.resourceStats).toEqual({ uniqueCount: 2, totalVisits: 9 });
    expect(report.completedActivitiesCount).toBe(4);
    expect(report.kpis).toHaveLength(4);
    expect(report.passedKpisCount).toBe(4);
  });

  it('builds grade and room cohort reports with accurate counts, room breakdown, and competency-first ordering', () => {
    const p6Report = buildGradeCohortReportData({
      roster,
      gradeFilter: 'ป.6',
      roomFilter: 'all',
      sessions: baseState.sessions,
      rawBehaviorRecords: [],
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      rawDigitalResourceLogs: [],
      effectiveResourceLogs: [
        {
          ownerId: 'stu_p6_2_a',
          studentName: 'เด็กชาย โปรดปราน ศรีสว่าง',
          gradeRoom: 'ป.6/2',
          uniqueResourcesCount: 1,
          visitedResources: ['scratch_studio'],
          totalVisits: 4,
          lastResourceTitle: 'Scratch Studio',
          lastAccessDateText: '14 ธ.ค. 69',
        },
      ],
      rawResourceSkillEvals: [],
      projects: [],
      examHistory: [],
      autoEvaluateResourceSkill: true,
      autoEvaluateBehavior: true,
    });

    expect(p6Report.studentsCount).toBe(2);
    expect(p6Report.passedCount).toBe(2);
    expect(p6Report.passPercent).toBe(100);
    expect(p6Report.avgTotalScore).toBe(81);
    expect(p6Report.maxPoints).toBe(10450);
    expect(p6Report.resourceAccessedCount).toBe(1);
    expect(p6Report.resourceAccessPercent).toBe(50);
    // Ordered by 4-competency totalScore first (91 > 71), even though second student has more XP!
    expect(p6Report.studentRows.map((r) => r.student.id)).toEqual(['stu_p6_2_a', 'stu_p6_2_b']);

    // Filter ป.4 by specific room and search query
    const p4All = buildGradeCohortReportData({
      roster,
      gradeFilter: 'ป.4',
      roomFilter: 'all',
      sessions: baseState.sessions,
      rawBehaviorRecords: [],
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      rawDigitalResourceLogs: [],
      effectiveResourceLogs: [],
      rawResourceSkillEvals: [],
      projects: [],
      examHistory: [],
      autoEvaluateResourceSkill: true,
      autoEvaluateBehavior: true,
    });
    expect(p4All.roomBreakdown.map((r) => r.roomLabel)).toEqual(['ป.4/2', 'ป.4/10']);
    expect(p4All.passedCount).toBe(1);
    expect(p4All.passPercent).toBe(50);

    const searchFiltered = buildGradeCohortReportData({
      roster,
      gradeFilter: 'all',
      roomFilter: 'all',
      searchQuery: '12002',
      sessions: baseState.sessions,
      rawBehaviorRecords: [],
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      rawDigitalResourceLogs: [],
      effectiveResourceLogs: [],
      rawResourceSkillEvals: [],
      projects: [],
      examHistory: [],
      autoEvaluateResourceSkill: true,
      autoEvaluateBehavior: true,
    });
    expect(searchFiltered.studentsCount).toBe(1);
    expect(searchFiltered.studentRows[0].student.name).toBe('เด็กชาย ปกรณ์ กล้าหาญ');
  });

  it('isolates teacher local examHistory from other students and counts completed activities accurately per activity', () => {
    const untouchedStudent = makeStudent({
      ...roster[3],
      id: 'stu_untouched_zero',
      name: 'เด็กชาย ศูนย์คะแนน ยังไม่เริ่ม',
      pdpaScore: 0,
      logicScore: 0,
      codingScore: 0,
      showcaseScore: 0,
      totalScore: 0,
      indicator1: 1,
      indicator2: 1,
      indicator3: 1,
      indicator4: 1,
      isCurrentActiveUser: false,
      completedModules: { safety: false, thinking: false, codingLab: false, showcase: false },
    });
    const reportUntouched = buildIndividualStudentReportData({
      student: untouchedStudent,
      roster: [...roster, untouchedStudent],
      baseSessions: baseState.sessions,
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      effectiveResourceLogs: [],
      effectiveResourceSkillEvals: [],
      projects: [],
      // Local teacher examHistory must NOT falsely mark Activity 2 as in_progress for untouchedStudent
      examHistory: [
        {
          id: 'teacher_local_exam',
          examMode: 'mock_onet',
          title: 'Mock O-NET ป.6',
          score: 10,
          maxScore: 10,
          percent: 100,
          correctCount: 10,
          totalQuestions: 10,
          durationSeconds: 120,
          tabSwitchCount: 0,
          weakestIndicator: 'ว 4.2 ป.6/1',
          indicatorSummary: [],
          createdAtMs: Date.now(),
          dateLabel: 'วันนี้',
        },
      ],
    });

    const act2Sessions = reportUntouched.sessions.filter((s) => s.activityNo === 2);
    expect(act2Sessions.every((s) => s.status === 'planned')).toBe(true);
    expect(reportUntouched.completedActivitiesCount).toBe(0);

    // Student with Act 1 (2 sessions) + Act 2 (2 sessions) + Act 4 via project (1 session) = 5 completed sessions across 3 activities
    const threeActStudent = makeStudent({
      id: 'stu_3act',
      name: 'เด็กหญิง สามกิจกรรม ดีเด่น',
      pdpaScore: 22,
      logicScore: 22,
      codingScore: 0,
      showcaseScore: 0,
      indicator1: 4,
      indicator2: 1,
      indicator3: 1,
      indicator4: 4,
      completedModules: { safety: true, thinking: true, codingLab: false, showcase: false },
    });

    const reportThreeAct = buildIndividualStudentReportData({
      student: threeActStudent,
      roster: [...roster, threeActStudent],
      baseSessions: baseState.sessions,
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      effectiveResourceLogs: [],
      effectiveResourceSkillEvals: [],
      projects: [
        {
          id: 'proj_real_3act',
          title: 'โครงงานจริง',
          studentName: 'เด็กหญิง สามกิจกรรม ดีเด่น',
          grade: 'ป.6/2',
          tool: 'Scratch',
          description: '',
          thumbnailUrl: '',
          codeHighlights: '',
          reflectionNote: '',
          likes: 3,
          stage: 'final',
          tags: [],
        },
      ],
      examHistory: [],
    });

    expect(reportThreeAct.completedActivitiesCount).toBe(3);
  });

  it('evaluates individual student A4 report against cumulative grade requirements (ป.4 vs ป.5)', () => {
    const p4ClaimedAll8 = [
      'mission_done_safety_pdpaLab',
      'mission_done_safety_pdpa',
      'mission_done_safety_password',
      'mission_done_thinking_pillars',
      'sub_done_mod2_algo_maze_lv1',
      'sub_done_mod2_algo_maze_lv2',
      'sub_done_mod2_algo_maze_lv3',
      'sub_done_mod2_algo_maze_lv4',
      'sub_done_mod2_algo_maze_lv5',
      'mission_done_codingLab_scratch',
      'mission_done_showcase_gallery',
      'mission_done_showcase_dailyJournal',
    ];

    const p4Student = makeStudent({
      id: 'stu_p4_report',
      name: 'เด็กหญิง ปอสี่ ผ่านครบ',
      gradeLevelTag: 'ป.4',
      room: 'ป.4/1',
      fullGradeText: 'ป.4/1',
      claimedActivities: p4ClaimedAll8,
    });

    const p4Report = buildIndividualStudentReportData({
      student: p4Student,
      roster: [...roster, p4Student],
      baseSessions: baseState.sessions,
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      effectiveResourceLogs: [],
      effectiveResourceSkillEvals: [],
      projects: [],
      examHistory: [],
    });

    expect(p4Report.gradeLevel).toBe('ป.4');
    expect(p4Report.gradeMissionCompleted).toBe(8);
    expect(p4Report.gradeMissionRequired).toBe(8);
    expect(p4Report.gradeMissionPercent).toBe(100);
    expect(p4Report.completedActivitiesCount).toBe(4);
    expect(p4Report.hoursSummary.totalCompletedHours).toBe(42);

    const p5Student = makeStudent({
      id: 'stu_p5_report',
      name: 'เด็กชาย ปอห้า กำลังเรียน',
      gradeLevelTag: 'ป.5',
      room: 'ป.5/1',
      fullGradeText: 'ป.5/1',
      claimedActivities: p4ClaimedAll8,
    });

    const p5Report = buildIndividualStudentReportData({
      student: p5Student,
      roster: [...roster, p5Student],
      baseSessions: baseState.sessions,
      effectiveBehaviorRecords: [],
      codingArtifactEvals: [],
      surveys: [],
      contestRankings: [],
      effectiveResourceLogs: [],
      effectiveResourceSkillEvals: [],
      projects: [],
      examHistory: [],
    });

    expect(p5Report.gradeLevel).toBe('ป.5');
    expect(p5Report.gradeMissionCompleted).toBe(8);
    expect(p5Report.gradeMissionRequired).toBe(17);
    expect(p5Report.gradeMissionPercent).toBe(47);
    expect(p5Report.completedActivitiesCount).toBe(0);
  });
});
