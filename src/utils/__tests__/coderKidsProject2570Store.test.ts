import { describe, expect, it } from 'vitest';
import {
  CODER_KIDS_PROJECT_2570_META,
  INITIAL_BEHAVIOR_RECORDS_2570,
  INITIAL_CONTEST_RUBRICS_2570,
  INITIAL_PRACTICE_SESSIONS_2570,
  INITIAL_SATISFACTION_SURVEYS_2570,
  RESOURCE_SKILL_CRITERIA,
  SATISFACTION_ITEMS,
  autoComputePracticeSessionsFromData,
  autoComputeStudentPracticeSessions,
  computeBehaviorSummary,
  computeCodingArtifactSummary,
  computeDigitalResourceRegistrySummary,
  computePracticeHoursSummary,
  computeProject2570Summary,
  computeSatisfactionSummary,
  evaluateBehaviorRecord,
  evaluateCodingArtifact,
  evaluateResourceSkillRecord,
  getBehaviorCriteriaForActivity,
  getDefaultProject2570State,
  matchesStudentIdentity,
  rankContestProjects,
} from '../coderKidsProject2570Store.ts';
import {
  DIGITAL_LEARNING_RESOURCES_CATALOG,
  mapAppTabToDigitalResourceId,
  mergeDigitalResourceLogs,
} from '../digitalResourceTracker.ts';
import type { ShowcaseProject } from '../../types/index.ts';
import type { PorPor5StudentRecord } from '../porPor5SyncStore.ts';

describe('Coder Kids Project 2570 Store & Analytics Engine', () => {
  it('matches revised official PDF metadata: 4 activities, 4 objectives, 10,000 THB budget, 14 deliverables, 3 signatories', () => {
    expect(CODER_KIDS_PROJECT_2570_META.activities).toHaveLength(4);
    expect(CODER_KIDS_PROJECT_2570_META.objectives).toHaveLength(4);
    expect(CODER_KIDS_PROJECT_2570_META.quantitativeTargets).toHaveLength(4);
    expect(CODER_KIDS_PROJECT_2570_META.qualitativeTargets).toHaveLength(4);
    const budgetSum = CODER_KIDS_PROJECT_2570_META.activities.reduce(
      (sum, act) => sum + act.budgetBaht,
      0
    );
    expect(budgetSum).toBe(10000);
    expect(CODER_KIDS_PROJECT_2570_META.totalBudgetBaht).toBe(10000);
    expect(CODER_KIDS_PROJECT_2570_META.targetPassPercent).toBe(85);
    expect(CODER_KIDS_PROJECT_2570_META.allDeliverables).toHaveLength(14);
    expect(CODER_KIDS_PROJECT_2570_META.allDeliverables[8]).toContain('แหล่งเรียนรู้ดิจิทัล');
    expect(CODER_KIDS_PROJECT_2570_META.signatories).toHaveLength(3);
    expect(CODER_KIDS_PROJECT_2570_META.signatories.map((s) => s.name)).toEqual([
      'นายนุสรณ์ อ่อนทอง',
      'นางเพชรไพลิน ศรียา',
      'นางสาววันเพ็ญ นุ้ยสกุล',
    ]);
  });

  it('computes 40-hour practice schedule summary accurately across all 4 activities', () => {
    const summary = computePracticeHoursSummary(INITIAL_PRACTICE_SESSIONS_2570);
    expect(summary.totalPlannedHours).toBeGreaterThanOrEqual(40);
    expect(summary.totalCompletedHours).toBeGreaterThanOrEqual(40);
    expect(summary.meets40HourPlanned).toBe(true);
    expect(summary.meets40HourCompleted).toBe(true);
    expect(summary.byActivity[1].completedHours).toBe(8);
    expect(summary.byActivity[2].completedHours).toBe(10);
    expect(summary.byActivity[3].completedHours).toBe(16);
    expect(summary.byActivity[4].completedHours).toBe(8);

    // Partial completion below 40 hours should mark meets40HourCompleted as false
    const partial = computePracticeHoursSummary(INITIAL_PRACTICE_SESSIONS_2570.slice(0, 2));
    expect(partial.totalCompletedHours).toBe(8);
    expect(partial.meets40HourCompleted).toBe(false);
    expect(partial.progressPercent).toBe(20);
  });

  it('evaluates technology behavior (16 pts) and classroom discussion (8 pts) with bounds', () => {
    const first = evaluateBehaviorRecord(INITIAL_BEHAVIOR_RECORDS_2570[0]);
    expect(first.behaviorSum16).toBe(16);
    expect(first.discussionSum8).toBe(7);
    expect(first.totalScore24).toBe(23);
    expect(first.qualityLevel).toBe('ดีเยี่ยม');
    expect(first.passedGoodOrAbove).toBe(true);

    const low = evaluateBehaviorRecord({
      ...INITIAL_BEHAVIOR_RECORDS_2570[0],
      safeUsage: 1,
      ethicsCopyright: 2,
      mediaLiteracy: 1,
      digitalEmpathy: 1,
      discussionParticipation: 1,
      discussionReasoning: 1,
    });
    expect(low.totalScore24).toBe(7);
    expect(low.passedGoodOrAbove).toBe(false);
    expect(low.qualityLevel).toBe('ควรปรับปรุง');

    const summary = computeBehaviorSummary(INITIAL_BEHAVIOR_RECORDS_2570);
    expect(summary.count).toBe(INITIAL_BEHAVIOR_RECORDS_2570.length);
    expect(summary.passGoodPercent).toBe(100);
  });

  it('analyzes 5-level Likert satisfaction surveys and good-or-higher threshold', () => {
    const summary = computeSatisfactionSummary(INITIAL_SATISFACTION_SURVEYS_2570);
    expect(summary.count).toBe(4);
    expect(summary.overallAvg5).toBeGreaterThanOrEqual(4.5);
    expect(summary.goodOrHigherPercent).toBe(100);
    expect(summary.meetsGoodTarget).toBe(true);
    expect(summary.qualityLabel).toBe('มากที่สุด');

    const mixed = computeSatisfactionSummary([
      INITIAL_SATISFACTION_SURVEYS_2570[0],
      {
        ...INITIAL_SATISFACTION_SURVEYS_2570[0],
        id: 'sat_low',
        q1Content: 2,
        q2CodingFun: 2,
        q3SafetyAware: 2,
        q4ToolsMedia: 2,
        q5Overall: 2,
      },
    ]);
    expect(mixed.goodOrHigherPercent).toBe(50);
    expect(mixed.meetsGoodTarget).toBe(false);
  });

  it('ranks Digital Creator Contest projects by 70% Rubric + 30% Popular Vote and assigns award tiers', () => {
    const sampleProjects: ShowcaseProject[] = [
      {
        id: 'proj_1',
        title: 'เกมแยกขยะอัจฉริยะ',
        studentName: 'ด.ช. ก',
        grade: 'ป.6/1',
        tool: 'Scratch',
        description: 'เกมฝึกแยกขยะด้วยตัวแปรและลูป',
        thumbnailUrl: '',
        codeHighlights: 'repeat / if-else',
        reflectionNote: 'ฝึกแก้ปัญหาการแยกขยะในโรงเรียน',
        likes: 20,
        stage: 'final',
        tags: ['Scratch'],
      },
      {
        id: 'proj_2',
        title: 'เครื่องเตือนอุณหภูมิโรงเรือน',
        studentName: 'ด.ญ. ข',
        grade: 'ป.5/1',
        tool: 'Micro:bit',
        description: 'ใช้เซ็นเซอร์วัดอุณหภูมิและส่งเสียงเตือน',
        thumbnailUrl: '',
        codeHighlights: 'temperature > 35',
        reflectionNote: 'ช่วยเตือนเมื่ออากาศร้อนเกินไป',
        likes: 10,
        stage: 'final',
        tags: ['Micro:bit'],
      },
      {
        id: 'proj_3',
        title: 'การ์ตูนรู้ทันฟิชชิ่ง',
        studentName: 'ด.ช. ค',
        grade: 'ป.4/1',
        tool: 'Scratch',
        description: 'สื่อแอนิเมชันความปลอดภัยไซเบอร์',
        thumbnailUrl: '',
        codeHighlights: 'broadcast scenes',
        reflectionNote: 'สื่อสารความปลอดภัยดิจิทัลให้เพื่อน',
        likes: 5,
        stage: 'final',
        tags: ['PDPA'],
      },
      {
        id: 'proj_4',
        title: 'บอร์ดนับก้าวเดิน',
        studentName: 'ด.ญ. ง',
        grade: 'ป.5/2',
        tool: 'Micro:bit',
        description: 'ใช้ Accelerometer นับก้าวเดิน',
        thumbnailUrl: '',
        codeHighlights: 'on shake -> steps + 1',
        reflectionNote: 'ส่งเสริมการออกกำลังกาย',
        likes: 2,
        stage: 'final',
        tags: ['Micro:bit'],
      },
    ];

    const ranked = rankContestProjects(
      sampleProjects,
      INITIAL_CONTEST_RUBRICS_2570,
      { proj_1: 5, proj_2: 2 }
    );
    expect(ranked).toHaveLength(4);
    expect(ranked[0].project.id).toBe('proj_1');
    expect(ranked[0].awardTier).toBe('รางวัลชนะเลิศ');
    expect(ranked[0].finalScore100).toBe(100);
    expect(ranked[1].awardTier).toBe('รางวัลรองชนะเลิศอันดับ 1');
    expect(ranked[2].awardTier).toBe('รางวัลรองชนะเลิศอันดับ 2');
    expect(ranked[3].awardTier).toBe('รางวัลชมเชย');
  });

  it('synthesizes overall Project 2570 KPI compliance against 85% and 40h targets', () => {
    const mockRoster: PorPor5StudentRecord[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `s_${idx}`,
      studentId: `ST-${idx + 1}`,
      name: `นักเรียน ${idx + 1}`,
      nickname: `น้อง${idx + 1}`,
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 400,
      indicator1: idx < 9 ? 4 : 2,
      indicator2: 4,
      indicator3: 3,
      indicator4: 4,
      pdpaScore: 22,
      logicScore: idx < 9 ? 22 : 10,
      codingScore: 25,
      showcaseScore: 18,
      totalScore: idx < 9 ? 87 : 52,
      rubricAvg: idx < 9 ? 3.75 : 2.0,
      gradeLevel: idx < 9 ? 'ดีเยี่ยม (4)' : 'ควรปรับปรุง (1)',
      status: idx < 9 ? 'ผ่านเกณฑ์' : 'ปรับปรุง',
      attendancePercent: 95,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Test',
      lastUpdated: '2027-08-25',
    }));

    const summary = computeProject2570Summary({
      roster: mockRoster,
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: INITIAL_BEHAVIOR_RECORDS_2570,
      surveys: INITIAL_SATISFACTION_SURVEYS_2570,
      contestEntries: [],
    });

    expect(summary.totalStudentsAssessed).toBe(10);
    expect(summary.passedStudentsPercent).toBe(90);
    expect(summary.meets85PassTarget).toBe(true);
    expect(summary.meetsCtGoodTarget).toBe(true);
    expect(summary.hoursSummary.meets40HourCompleted).toBe(true);
    expect(summary.satisfactionSummary.meetsGoodTarget).toBe(true);
    expect(summary.officialKpis).toHaveLength(4);
    expect(summary.totalKpiCount).toBe(4);
    expect(summary.overallPassedKpiCount).toBe(4);
  });

  it('auto-computes 40-hour practice sessions from real PorPor5 roster, projects, behavior, and surveys', () => {
    const defaultSessions = getDefaultProject2570State().sessions;
    const mockRoster: PorPor5StudentRecord[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `real_${idx}`,
      studentId: `ST-${idx + 1}`,
      name: `นักเรียนจริง ${idx + 1}`,
      nickname: `น้อง${idx + 1}`,
      gradeLevelTag: 'ป.5',
      room: '5/1',
      fullGradeText: 'ป.5/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 300,
      indicator1: idx < 6 ? 3 : 1, // 6/10 >= 50% -> Activity 2 completed
      indicator2: idx < 3 ? 3 : 1, // 3/10 -> Activity 3 partial completed + in_progress
      indicator3: 1,
      indicator4: idx < 8 ? 4 : 1, // 8/10 -> Activity 1 completed
      pdpaScore: idx < 8 ? 20 : 0,
      logicScore: idx < 6 ? 18 : 0,
      codingScore: idx < 3 ? 22 : 0,
      showcaseScore: 0,
      totalScore: 60,
      rubricAvg: 3,
      gradeLevel: 'ดี (3)',
      status: 'ผ่านเกณฑ์',
      attendancePercent: 90,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Cloud',
      lastUpdated: '2027-01-10',
    }));

    const result = autoComputePracticeSessionsFromData({
      sessions: defaultSessions,
      roster: mockRoster,
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(result.totalRealStudents).toBe(10);
    expect(result.byActivity[1].activeStudents).toBe(8);
    expect(result.byActivity[1].targetStudents).toBe(10);
    expect(result.byActivity[1].completedSessionsCount).toBe(2); // Both Act 1 sessions completed
    expect(result.byActivity[2].completedSessionsCount).toBe(2); // Both Act 2 sessions completed
    expect(result.byActivity[3].completedSessionsCount).toBe(1); // Partial progress on Act 3
    expect(result.byActivity[4].activeStudents).toBe(0);

    const hours = computePracticeHoursSummary(result.sessions);
    // Act 1 (8h) + Act 2 (10h) + Act 3 first session (4h) = 22h completed
    expect(hours.totalCompletedHours).toBe(22);
    expect(hours.inProgressHours).toBe(6); // Act 3 second session in_progress
    expect(result.sessions.every((s) => s.targetParticipants === 10)).toBe(true);
  });

  it('tracks teacher evaluation vs student self-evaluation breakdown in computeBehaviorSummary', () => {
    const records = [
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[0],
        id: 'teacher_1',
        evaluatorRole: 'teacher' as const,
      },
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[2],
        id: 'student_self_1',
        evaluatorRole: 'student' as const,
        ownerId: 'uid_stu_1',
      },
    ];
    const summary = computeBehaviorSummary(records);
    expect(summary.count).toBe(2);
    expect(summary.teacherCount).toBe(1);
    expect(summary.studentSelfCount).toBe(1);
    expect(summary.teacherAvgPercent).toBeGreaterThan(summary.studentSelfAvgPercent);
  });

  it('matches student identity across UID and normalized Thai prefixes without leaking other students', () => {
    const student = { uid: 'uid_alice', name: 'นารี ใจดี' };

    expect(
      matchesStudentIdentity({ ownerId: 'uid_alice', studentName: 'ชื่ออื่น' }, student)
    ).toBe(true);
    expect(
      matchesStudentIdentity({ studentName: 'ด.ญ. นารี ใจดี' }, student)
    ).toBe(true);
    expect(
      matchesStudentIdentity({ studentName: 'เด็กหญิงนารี   ใจดี' }, student)
    ).toBe(true);
    expect(
      matchesStudentIdentity({ ownerId: 'uid_bob', studentName: 'ด.ช. สมชาย รักเรียน' }, student)
    ).toBe(false);
  });

  it('auto-computes personal 40-hour schedule strictly for one student and ignores other students', () => {
    const defaultSessions = getDefaultProject2570State().sessions;
    const otherStudent: PorPor5StudentRecord = {
      id: 'uid_other',
      studentId: 'ST-99',
      name: 'ด.ช. สมชาย เรียนจบหมดแล้ว',
      nickname: 'ชาย',
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🤖',
      email: '',
      points: 900,
      indicator1: 4,
      indicator2: 4,
      indicator3: 4,
      indicator4: 4,
      pdpaScore: 25,
      logicScore: 25,
      codingScore: 30,
      showcaseScore: 20,
      totalScore: 100,
      rubricAvg: 4,
      gradeLevel: 'ดีเยี่ยม (4)',
      status: 'ผ่านเกณฑ์',
      attendancePercent: 100,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Cloud',
      lastUpdated: '2027-01-10',
    };

    const meStudent: PorPor5StudentRecord = {
      ...otherStudent,
      id: 'uid_me',
      studentId: 'ST-01',
      name: 'นารี ใจดี',
      nickname: 'นารี',
      indicator1: 1,
      indicator2: 1,
      indicator3: 1,
      indicator4: 4,
      pdpaScore: 22,
      logicScore: 0,
      codingScore: 0,
      showcaseScore: 0,
      totalScore: 22,
      isCurrentActiveUser: true,
    };

    const result = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_me',
      studentName: 'นารี ใจดี',
      roster: [otherStudent, meStudent],
      moduleProgress: {
        safety: true,
        thinking: false,
        codingLab: false,
        showcase: false,
      },
      projects: [
        {
          id: 'proj_other',
          title: 'โครงงานของเพื่อน',
          studentName: 'ด.ช. สมชาย เรียนจบหมดแล้ว',
          grade: 'ป.6/1',
          tool: 'Scratch',
          description: '',
          thumbnailUrl: '',
          codeHighlights: '',
          reflectionNote: '',
          likes: 5,
          stage: 'final',
          tags: [],
        },
      ],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(result.totalRealStudents).toBe(1);
    expect(result.sessions.every((s) => s.targetParticipants === 1)).toBe(true);
    // Activity 1 passed (8h), Activities 2–4 untouched despite otherStudent having 100%
    expect(result.byActivity[1].completedStudents).toBe(1);
    expect(result.byActivity[2].activeStudents).toBe(0);
    expect(result.byActivity[3].activeStudents).toBe(0);
    expect(result.byActivity[4].activeStudents).toBe(0);

    const summary = computePracticeHoursSummary(result.sessions);
    expect(summary.totalCompletedHours).toBe(8);
  });

  it('provides distinct activity-aligned behavior & discussion criteria for all 4 activities', () => {
    const act1 = getBehaviorCriteriaForActivity(1);
    const act2 = getBehaviorCriteriaForActivity(2);
    const act3 = getBehaviorCriteriaForActivity(3);
    const act4 = getBehaviorCriteriaForActivity(4);

    for (const criteria of [act1, act2, act3, act4]) {
      expect(criteria).toHaveLength(6);
      expect(criteria.every((c) => c.studentLabel.trim().length > 0 && c.teacherLabel.trim().length > 0)).toBe(true);
    }

    // Criteria labels must adapt meaningfully across all 4 activities
    const firstStudentLabels = new Set([
      act1[0].studentLabel,
      act2[0].studentLabel,
      act3[0].studentLabel,
      act4[0].studentLabel,
    ]);
    expect(firstStudentLabels.size).toBe(4);
  });

  it('evaluates Activity 3 basic coding artifacts (Deliverable #10) and summarizes pass rate', () => {
    const passedArt = {
      id: 'art_1',
      studentName: 'ด.ช. ภูผา',
      gradeRoom: 'ป.5/1',
      tool: 'Scratch' as const,
      artifactTitle: 'เกมแยกขยะอัจฉริยะ',
      dateText: '12 มิ.ย. 70',
      evaluatorName: 'นายนุสรณ์ อ่อนทอง',
      problemSolving: 4,
      blockLogic: 4,
      debugging: 3,
      realLifeUse: 4,
      notes: 'โค้ดทำงานครบตามเงื่อนไข',
    };
    const lowArt = {
      ...passedArt,
      id: 'art_2',
      studentName: 'ด.ช. ต้นกล้า',
      problemSolving: 2,
      blockLogic: 2,
      debugging: 1,
      realLifeUse: 2,
    };

    const score1 = evaluateCodingArtifact(passedArt);
    expect(score1.total16).toBe(15);
    expect(score1.qualityLevel).toBe('ดีเยี่ยม');
    expect(score1.passed).toBe(true);

    const score2 = evaluateCodingArtifact(lowArt);
    expect(score2.total16).toBe(7);
    expect(score2.passed).toBe(false);

    const summary = computeCodingArtifactSummary([passedArt, lowArt]);
    expect(summary.count).toBe(2);
    expect(summary.passedCount).toBe(1);
    expect(summary.passedPercent).toBe(50);
  });

  it('tracks Digital Learning Resource Registry & Skill Assessments (Deliverable #9 & KPI #4)', () => {
    expect(RESOURCE_SKILL_CRITERIA).toHaveLength(4);
    expect(DIGITAL_LEARNING_RESOURCES_CATALOG.length).toBeGreaterThanOrEqual(10);

    const mapped3d = mapAppTabToDigitalResourceId('digitalLibrary', '3d');
    expect(mapped3d?.resourceId).toBe('digital_library_3d');
    const mappedSearch = mapAppTabToDigitalResourceId('safety', 'searchLab');
    expect(mappedSearch?.resourceId).toBe('internet_search_lab');

    const merged = mergeDigitalResourceLogs(
      [
        {
          ownerId: 'uid_1',
          studentName: 'ด.ญ. ฟ้าใส',
          gradeRoom: 'ป.5/1',
          totalVisits: 2,
          uniqueResourcesCount: 1,
          visitedResources: ['digital_library_ebook'],
          lastResourceTitle: 'คลังสื่อ e-Book',
          lastAccessDateText: '1 ก.ค. 70',
        },
      ],
      [
        {
          ownerId: 'uid_1',
          studentName: 'ด.ญ. ฟ้าใส',
          gradeRoom: 'ป.5/1',
          totalVisits: 5,
          uniqueResourcesCount: 2,
          visitedResources: ['digital_library_ebook', 'module_3_coding'],
          lastResourceTitle: 'Scratch Studio',
          lastAccessDateText: '2 ก.ค. 70',
          selfSkillAccess: 4,
          selfSkillSearch: 4,
          selfSkillApply: 3,
          selfSkillSelfLearn: 4,
        },
      ]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].totalVisits).toBe(5);
    expect(merged[0].visitedResources).toEqual(['digital_library_ebook', 'module_3_coding']);

    const skillEval = evaluateResourceSkillRecord({
      id: 'rs_1',
      studentName: 'ด.ญ. ฟ้าใส',
      gradeRoom: 'ป.5/1',
      evaluatorRole: 'teacher',
      dateText: '2 ก.ค. 70',
      accessSafe: 4,
      searchInfo: 4,
      applyLearning: 4,
      selfDirected: 3,
      notes: '',
    });
    expect(skillEval.total16).toBe(15);
    expect(skillEval.passed).toBe(true);

    const regSummary = computeDigitalResourceRegistrySummary({
      logs: merged,
      skillEvals: [],
      roster: [],
    });
    expect(regSummary.accessedStudentsCount).toBe(1);
    expect(regSummary.accessPercent).toBe(100);
    expect(regSummary.meetsAccess85).toBe(true);
    expect(regSummary.skillEvalCount).toBe(1);
    expect(regSummary.skillPassedPercent).toBe(100);
  });

  it('supports expanded 8-item questionnaire (q6SearchPresent, q7DigitalResources, q8SelfLearning)', () => {
    expect(SATISFACTION_ITEMS).toHaveLength(8);
    const summary = computeSatisfactionSummary([
      {
        ...INITIAL_SATISFACTION_SURVEYS_2570[0],
        q6SearchPresent: 5,
        q7DigitalResources: 4,
        q8SelfLearning: 5,
      },
    ]);
    expect(summary.searchPresentAvg5).toBe(5);
    expect(summary.searchPresentGoodPercent).toBe(100);
    expect(summary.digitalResourceAvg5).toBe(4.5);
    expect(summary.digitalResourceGoodPercent).toBe(100);
  });
});
