import { describe, expect, it } from 'vitest';
import {
  CODER_KIDS_PROJECT_2570_META,
  INITIAL_BEHAVIOR_RECORDS_2570,
  INITIAL_CONTEST_RUBRICS_2570,
  INITIAL_PRACTICE_SESSIONS_2570,
  INITIAL_SATISFACTION_SURVEYS_2570,
  RESOURCE_SKILL_CRITERIA,
  SATISFACTION_ITEMS,
  autoComputeBehaviorRecordForStudent,
  autoComputePracticeSessionsFromData,
  autoComputeResourceSkillFromLog,
  autoComputeStudentPracticeSessions,
  buildEffectiveDigitalResourceLogs,
  computeBehaviorSummary,
  computeCodingArtifactSummary,
  computeDigitalResourceRegistrySummary,
  computePracticeHoursSummary,
  computeProject2570Summary,
  computeSatisfactionSummary,
  evaluateBehaviorRecord,
  evaluateCodingArtifact,
  evaluateResourceSkillRecord,
  getActivityQuickLaunchTabsForGrade,
  getBehaviorCriteriaForActivity,
  getDefaultProject2570State,
  matchesStudentIdentity,
  rankContestProjects,
  resolveEffectiveBehaviorRecords,
  resolveEffectiveResourceSkillEvals,
} from '../coderKidsProject2570Store.ts';
import {
  DIGITAL_LEARNING_RESOURCES_CATALOG,
  getDigitalResourcesForGrade,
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

  it('prevents unjudged contest rubrics from inflating KPI #2 and preserves 0% roster pass rate without selection bias', () => {
    const lowRoster: PorPor5StudentRecord[] = Array.from({ length: 4 }, (_, idx) => ({
      id: `low_${idx}`,
      studentId: `ST-L${idx + 1}`,
      name: `ด.ช. ทดสอบ ${idx + 1}`,
      nickname: `ท${idx + 1}`,
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 100,
      indicator1: 2,
      indicator2: 2,
      indicator3: 1, // 0% pass on Indicator 3 (search & present)
      indicator4: 2,
      pdpaScore: 10,
      logicScore: 10,
      codingScore: 10,
      showcaseScore: 0,
      totalScore: 30,
      rubricAvg: 1.75,
      gradeLevel: 'ควรปรับปรุง (1)',
      status: 'ปรับปรุง',
      attendancePercent: 50,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Test',
      lastUpdated: '2027-08-01',
    }));

    const unjudgedProjects: ShowcaseProject[] = [
      {
        id: 'unjudged_1',
        title: 'โครงงานยังไม่ตรวจ',
        studentName: 'ด.ช. ทดสอบ 1',
        grade: 'ป.6/1',
        tool: 'Scratch',
        description: '',
        thumbnailUrl: '',
        codeHighlights: '',
        reflectionNote: '',
        likes: 0,
        stage: 'final',
        tags: [],
      },
    ];

    // rankContestProjects sets default 12/16 placeholder but flags isJudged = false
    const rankedUnjudged = rankContestProjects(unjudgedProjects, {}, {});
    expect(rankedUnjudged[0].isJudged).toBe(false);
    expect(rankedUnjudged[0].rubricTotal16).toBe(12);

    const summary = computeProject2570Summary({
      roster: lowRoster,
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: [],
      surveys: [
        {
          ...INITIAL_SATISFACTION_SURVEYS_2570[0],
          q6SearchPresent: 5, // 100% survey, 0% roster Indicator 3 -> avg must be 50%, NOT 100%
        },
      ],
      contestEntries: rankedUnjudged,
    });

    const kpi2 = summary.officialKpis.find((k) => k.kpiNo === 2);
    expect(kpi2).toBeDefined();
    expect(kpi2?.achievedPercent).toBe(50);
    expect(kpi2?.passed).toBe(false);
  });

  it('synchronizes digital resource registry stats with PorPor5 active students and deduplicates local/cloud UIDs', () => {
    const merged = mergeDigitalResourceLogs(
      [
        {
          ownerId: 'local_stu_1',
          studentName: 'ด.ช. ภูผา ใจดี',
          gradeRoom: 'ป.5/1',
          totalVisits: 3,
          uniqueResourcesCount: 1,
          visitedResources: ['digital_library_ebook'],
          lastResourceTitle: 'e-Book',
          lastAccessDateText: '1 ก.ค. 70',
        },
      ],
      [
        {
          ownerId: 'firebase_uid_phupha',
          studentName: 'ภูผา ใจดี',
          gradeRoom: 'ป.5/1',
          totalVisits: 2,
          uniqueResourcesCount: 1,
          visitedResources: ['module_3_coding'],
          lastResourceTitle: 'Scratch Studio',
          lastAccessDateText: '2 ก.ค. 70',
        },
      ]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].ownerId).toBe('firebase_uid_phupha');
    expect(merged[0].uniqueResourcesCount).toBe(2);
    expect(merged[0].totalVisits).toBeGreaterThanOrEqual(2);

    const mockRoster: PorPor5StudentRecord[] = [
      {
        id: 'firebase_uid_phupha',
        studentId: 'ST-1',
        name: 'ด.ช. ภูผา ใจดี',
        nickname: 'ภูผา',
        gradeLevelTag: 'ป.5',
        room: '5/1',
        fullGradeText: 'ป.5/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: '🐱',
        email: '',
        points: 200,
        indicator1: 3,
        indicator2: 3,
        indicator3: 3,
        indicator4: 3,
        pdpaScore: 20,
        logicScore: 15,
        codingScore: 18,
        showcaseScore: 0,
        totalScore: 53,
        rubricAvg: 3,
        gradeLevel: 'ดี (3)',
        status: 'ผ่านเกณฑ์',
        attendancePercent: 90,
        notes: '',
        isRealStudent: true,
        isCurrentActiveUser: false,
        sourceLabel: 'Cloud',
        lastUpdated: '2027-07-02',
      },
      {
        id: 'firebase_uid_namfon',
        studentId: 'ST-2',
        name: 'ด.ญ. น้ำฝน สดใส',
        nickname: 'น้ำฝน',
        gradeLevelTag: 'ป.5',
        room: '5/1',
        fullGradeText: 'ป.5/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: '🐰',
        email: '',
        points: 120,
        indicator1: 3,
        indicator2: 1,
        indicator3: 1,
        indicator4: 3,
        pdpaScore: 18,
        logicScore: 14,
        codingScore: 0,
        showcaseScore: 0,
        totalScore: 32,
        rubricAvg: 2,
        gradeLevel: 'ผ่านเกณฑ์ (2)',
        status: 'ปรับปรุง',
        attendancePercent: 80,
        notes: '',
        isRealStudent: true,
        isCurrentActiveUser: false,
        sourceLabel: 'Cloud',
        lastUpdated: '2027-07-02',
      },
    ];

    const effectiveLogs = buildEffectiveDigitalResourceLogs(merged, mockRoster);
    expect(effectiveLogs).toHaveLength(2);

    const regSummary = computeDigitalResourceRegistrySummary({
      logs: merged,
      skillEvals: [
        {
          id: 'sk1',
          studentName: 'ด.ช. ภูผา ใจดี',
          gradeRoom: 'ป.5/1',
          evaluatorRole: 'teacher',
          dateText: '2 ก.ค. 70',
          accessSafe: 3,
          searchInfo: 4,
          applyLearning: 4,
          selfDirected: 4, // 15/16 = 93.75%
          notes: '',
        },
        {
          id: 'sk2',
          studentName: 'ด.ญ. น้ำฝน สดใส',
          gradeRoom: 'ป.5/1',
          evaluatorRole: 'teacher',
          dateText: '2 ก.ค. 70',
          accessSafe: 3,
          searchInfo: 4,
          applyLearning: 3,
          selfDirected: 3, // 13/16 = 81.25%
          notes: '',
        },
      ],
      roster: mockRoster,
    });
    expect(regSummary.accessedStudentsCount).toBe(effectiveLogs.length);
    expect(regSummary.targetStudents).toBe(2);
    expect(regSummary.totalVisits).toBeGreaterThanOrEqual(4);
    expect(regSummary.avgUniqueResources).toBeGreaterThan(0);
    // Exact average of (15 + 13) / 32 = 28/32 = 87.5 -> 88% (no double-rounding drift)
    expect(regSummary.avgSkillPercent).toBe(88);
    expect(regSummary.avgSkillScore16).toBe(14);
  });

  it('avoids rounding drift in computeBehaviorSummary and separates planned vs conducted attendance in computePracticeHoursSummary', () => {
    // 3 records each 23/24 = 95.833% (rounded individually = 96%, exact sum = 69/72 = 95.833% -> 96%)
    // + 1 record 22/24 = 91.667% (exact 4-record sum = 91/96 = 94.79% -> 95%)
    const teacherRecords = [
      { ...INITIAL_BEHAVIOR_RECORDS_2570[0], id: 'b1', evaluatorRole: 'teacher' as const, safeUsage: 4, ethicsCopyright: 4, mediaLiteracy: 4, digitalEmpathy: 4, discussionParticipation: 4, discussionReasoning: 3 }, // 23/24
      { ...INITIAL_BEHAVIOR_RECORDS_2570[0], id: 'b2', evaluatorRole: 'teacher' as const, safeUsage: 4, ethicsCopyright: 4, mediaLiteracy: 4, digitalEmpathy: 4, discussionParticipation: 3, discussionReasoning: 3 }, // 22/24
      { ...INITIAL_BEHAVIOR_RECORDS_2570[0], id: 'b3', evaluatorRole: 'teacher' as const, safeUsage: 4, ethicsCopyright: 4, mediaLiteracy: 4, digitalEmpathy: 4, discussionParticipation: 3, discussionReasoning: 3 }, // 22/24
    ];
    const behSummary = computeBehaviorSummary(teacherRecords);
    // All records are teacher records -> teacherAvgPercent MUST equal avgPercent exactly
    expect(behSummary.teacherAvgPercent).toBe(behSummary.avgPercent);

    // Practice hours: 42 planned hours, 34 completed hours (81% of planned, 85% of 40h), 1 session still planned (0%)
    const mixedSessions = INITIAL_PRACTICE_SESSIONS_2570.map((s, idx) =>
      idx === 7
        ? { ...s, status: 'planned' as const, participantCount: 0, targetParticipants: 100 }
        : { ...s, status: 'completed' as const, participantCount: 90, targetParticipants: 100 }
    );
    const hours = computePracticeHoursSummary(mixedSessions);
    expect(hours.totalPlannedHours).toBe(42);
    expect(hours.totalCompletedHours).toBe(34);
    expect(hours.plannedCompletionPercent).toBe(81);
    expect(hours.conductedAvgAttendancePercent).toBe(90);
    expect(hours.avgAttendancePercent).toBeLessThan(hours.conductedAvgAttendancePercent);
  });

  it('deduplicates Thai name prefixes, counts codingArtifactEvals in Activity 3, and ignores local teacher examHistory when roster exists', () => {
    const defaultSessions = getDefaultProject2570State().sessions;
    const roster: PorPor5StudentRecord[] = [
      {
        id: 'u1',
        studentId: 'ST-1',
        name: 'ด.ช. เก่ง กล้า',
        nickname: 'เก่ง',
        gradeLevelTag: 'ป.6',
        room: '6/1',
        fullGradeText: 'ป.6/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: '🦁',
        email: '',
        points: 100,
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
        notes: '',
        isRealStudent: true,
        isCurrentActiveUser: false,
        sourceLabel: 'Cloud',
        lastUpdated: '2027-01-01',
      },
    ];

    const res = autoComputePracticeSessionsFromData({
      sessions: defaultSessions,
      roster,
      projects: [],
      behaviorRecords: [],
      surveys: [],
      // Local browser examHistory should NOT falsely mark roster student as active in Activity 2
      examHistory: [
        {
          id: 'ex_local_1',
          examMode: 'mock_onet',
          title: 'Mock O-NET ป.6',
          score: 9,
          maxScore: 10,
          percent: 90,
          correctCount: 9,
          totalQuestions: 10,
          durationSeconds: 180,
          tabSwitchCount: 0,
          weakestIndicator: 'ว 4.2 ป.6/1',
          indicatorSummary: [],
          createdAtMs: Date.now(),
          dateLabel: 'ล่าสุด',
        },
      ],
      // Coding artifact with unprefixed name should match roster student without inflating target to 2
      codingArtifactEvals: [
        {
          id: 'ca_1',
          studentName: 'เก่ง กล้า',
          gradeRoom: 'ป.6/1',
          tool: 'Scratch',
          artifactTitle: 'เกมคณิตศาสตร์',
          dateText: '10 มิ.ย. 70',
          evaluatorName: 'ครู',
          problemSolving: 4,
          blockLogic: 4,
          debugging: 4,
          realLifeUse: 4,
          notes: '',
        },
      ],
    });

    expect(res.totalRealStudents).toBe(1);
    expect(res.byActivity[2].activeStudents).toBe(0);
    expect(res.byActivity[3].activeStudents).toBe(1);
    expect(res.byActivity[3].targetStudents).toBe(1);
    expect(res.byActivity[3].attendancePercent).toBe(100);
  });

  it('auto-computes Digital Learning Resource Skill Assessment from registry logs across usage tiers', () => {
    const lowLog = {
      ownerId: 'uid_low',
      studentName: 'ด.ช. ก้าวแรก',
      gradeRoom: 'ป.4/1',
      totalVisits: 1,
      uniqueResourcesCount: 1,
      visitedResources: ['digital_library_ebook'],
      lastResourceTitle: 'คลังสื่อ e-Book',
      lastAccessDateText: '5 ก.ค. 70',
    };
    const lowAuto = autoComputeResourceSkillFromLog(lowLog);
    const lowEval = evaluateResourceSkillRecord(lowAuto);
    expect(lowAuto.evaluatorRole).toBe('system');
    expect(lowEval.total16).toBe(9);
    expect(lowEval.passed).toBe(false);

    const moderateLog = {
      ownerId: 'uid_mid',
      studentName: 'ด.ญ. พอเพียง',
      gradeRoom: 'ป.5/1',
      totalVisits: 2,
      uniqueResourcesCount: 2,
      visitedResources: ['module_1_safety', 'module_3_coding'],
      lastResourceTitle: 'Scratch Studio',
      lastAccessDateText: '6 ก.ค. 70',
    };
    const midAuto = autoComputeResourceSkillFromLog(moderateLog);
    const midEval = evaluateResourceSkillRecord(midAuto);
    expect(midEval.total16).toBe(12);
    expect(midEval.passed).toBe(true);
    expect(midEval.qualityLevel).toBe('ดี');

    const richLog = {
      ownerId: 'uid_rich',
      studentName: 'ด.ช. สร้างสรรค์',
      gradeRoom: 'ป.6/1',
      totalVisits: 5,
      uniqueResourcesCount: 4,
      visitedResources: ['module_1_safety', 'module_2_thinking', 'module_3_coding', 'module_4_showcase'],
      lastResourceTitle: 'Showcase Studio',
      lastAccessDateText: '7 ก.ค. 70',
    };
    const richAuto = autoComputeResourceSkillFromLog(richLog);
    const richEval = evaluateResourceSkillRecord(richAuto);
    expect(richEval.total16).toBe(16);
    expect(richEval.passed).toBe(true);
    expect(richEval.qualityLevel).toBe('ดีเยี่ยม');
  });

  it('resolves auto vs teacher resource skill evaluations with teacher override priority and KPI #4 sync', () => {
    const logs = [
      {
        ownerId: 'uid_phupha',
        studentName: 'ด.ช. ภูผา ใจดี',
        gradeRoom: 'ป.5/1',
        totalVisits: 5,
        uniqueResourcesCount: 4,
        visitedResources: ['module_1_safety', 'module_2_thinking', 'module_3_coding', 'module_4_showcase'],
        lastResourceTitle: 'Showcase Studio',
        lastAccessDateText: '7 ก.ค. 70',
      },
      {
        ownerId: 'uid_mali',
        studentName: 'ด.ญ. มะลิ หอม',
        gradeRoom: 'ป.5/1',
        totalVisits: 1,
        uniqueResourcesCount: 1,
        visitedResources: ['digital_library_ebook'],
        lastResourceTitle: 'คลังสื่อ e-Book',
        lastAccessDateText: '7 ก.ค. 70',
      },
    ];

    // Auto mode with no manual teacher evaluations -> 2 system rows (1 passed, 1 not passed = 50%)
    const autoOnly = resolveEffectiveResourceSkillEvals({
      effectiveLogs: logs,
      manualSkillEvals: [],
      autoEvaluateFromRegistry: true,
    });
    expect(autoOnly).toHaveLength(2);
    expect(autoOnly.every((r) => r.evaluatorRole === 'system')).toBe(true);

    // Teacher manually evaluates มะลิ (using unprefixed Thai name) -> replaces มะลิ's system row without duplicates
    const teacherOverride = {
      id: 'teacher_mali_1',
      studentName: 'มะลิ หอม',
      gradeRoom: 'ป.5/1',
      evaluatorRole: 'teacher' as const,
      evaluatorName: 'นายนุสรณ์ อ่อนทอง',
      dateText: '8 ก.ค. 70',
      accessSafe: 4,
      searchInfo: 4,
      applyLearning: 4,
      selfDirected: 3,
      notes: 'ครูสังเกตการเข้าใช้งานจริงในห้องเรียน',
    };

    const withOverride = resolveEffectiveResourceSkillEvals({
      effectiveLogs: logs,
      manualSkillEvals: [teacherOverride],
      autoEvaluateFromRegistry: true,
    });
    expect(withOverride).toHaveLength(2);
    expect(withOverride.filter((r) => r.evaluatorRole === 'teacher')).toHaveLength(1);
    expect(withOverride.filter((r) => r.evaluatorRole === 'system')).toHaveLength(1);

    // Manual-only mode omits system rows
    const manualOnly = resolveEffectiveResourceSkillEvals({
      effectiveLogs: logs,
      manualSkillEvals: [teacherOverride],
      autoEvaluateFromRegistry: false,
    });
    expect(manualOnly).toHaveLength(1);
    expect(manualOnly[0].evaluatorRole).toBe('teacher');

    // Registry summary & Project 2570 summary reflect auto mode + teacher override seamlessly
    const regAutoSummary = computeDigitalResourceRegistrySummary({
      logs,
      skillEvals: [teacherOverride],
      roster: [],
      autoEvaluateFromRegistry: true,
    });
    expect(regAutoSummary.skillEvalCount).toBe(2);
    expect(regAutoSummary.skillPassedPercent).toBe(100);

    const projectSummary = computeProject2570Summary({
      roster: [],
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: [],
      surveys: [],
      contestEntries: [],
      digitalResourceLogs: logs,
      resourceSkillEvals: [teacherOverride],
      autoEvaluateResourceSkill: true,
    });
    const kpi4 = projectSummary.officialKpis.find((k) => k.kpiNo === 4);
    expect(kpi4?.achievedPercent).toBe(100);
    expect(kpi4?.passed).toBe(true);
  });

  it('auto-evaluates ICT behavior and conservative discussion baseline per activity and honors teacher overrides', () => {
    const activeStudent: PorPor5StudentRecord = {
      id: 'uid_beh_1',
      studentId: 'ST-B1',
      name: 'ด.ญ. อารียา ปลอดภัย',
      nickname: 'อารียา',
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🦊',
      email: '',
      points: 450,
      indicator1: 4,
      indicator2: 1,
      indicator3: 1,
      indicator4: 4,
      pdpaScore: 23,
      logicScore: 22,
      codingScore: 0,
      showcaseScore: 0,
      totalScore: 45,
      rubricAvg: 2.5,
      gradeLevel: 'ผ่านเกณฑ์ (2)',
      status: 'ผ่านเกณฑ์',
      attendancePercent: 95,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Cloud',
      lastUpdated: '2027-07-08',
      completedModules: {
        safety: true,
        thinking: true,
        codingLab: false,
        showcase: false,
      },
    };

    // Activity 1 has strong PDPA evidence -> auto record generated; discussionReasoning capped at 3 without deep reflection/exam
    const act1Auto = autoComputeBehaviorRecordForStudent({
      student: activeStudent,
      activityNo: 1,
      resourceLog: {
        ownerId: 'uid_beh_1',
        studentName: 'ด.ญ. อารียา ปลอดภัย',
        gradeRoom: 'ป.6/1',
        totalVisits: 4,
        uniqueResourcesCount: 2,
        visitedResources: ['module_1_safety', 'internet_search_lab'],
        lastResourceTitle: 'แล็บสืบค้นข้อมูลปลอดภัย',
        lastAccessDateText: '8 ก.ค. 70',
      },
    });
    expect(act1Auto).not.toBeNull();
    expect(act1Auto?.evaluatorRole).toBe('system');
    expect(act1Auto?.safeUsage).toBe(4);
    expect(act1Auto?.discussionReasoning).toBe(3);
    expect(evaluateBehaviorRecord(act1Auto!).passedGoodOrAbove).toBe(true);

    // Activity 3 has NO evidence -> returns null (never fabricates scores for unstarted activities)
    const act3Auto = autoComputeBehaviorRecordForStudent({
      student: activeStudent,
      activityNo: 3,
    });
    expect(act3Auto).toBeNull();

    // With deep reflection note on Showcase project, discussionReasoning can reach 4
    const act1WithReflection = autoComputeBehaviorRecordForStudent({
      student: activeStudent,
      activityNo: 1,
      studentProjects: [
        {
          id: 'p_ref_1',
          title: 'เกมปลอดภัยไซเบอร์',
          studentName: 'ด.ญ. อารียา ปลอดภัย',
          grade: 'ป.6/1',
          tool: 'Scratch',
          description: 'อธิบายการป้องกันฟิชชิ่งและข้อมูลส่วนตัว PDPA',
          thumbnailUrl: '',
          codeHighlights: 'if-else',
          reflectionNote: 'ฉันเรียนรู้วิธีตรวจสอบลิงก์ปลอมและไม่เปิดเผยข้อมูลส่วนตัวในอินเทอร์เน็ต',
          likes: 3,
          stage: 'final',
          tags: ['PDPA'],
        },
      ],
    });
    expect(act1WithReflection?.discussionReasoning).toBe(4);

    // resolveEffectiveBehaviorRecords: auto mode generates system records for Act 1 & Act 2;
    // adding a teacher record for Act 1 (even without Thai prefix) replaces Act 1 system record without duplication
    const teacherAct1 = {
      id: 'beh_teacher_1',
      studentName: 'อารียา ปลอดภัย',
      gradeRoom: 'ป.6/1',
      activityNo: 1 as const,
      dateText: '9 ก.ค. 70',
      evaluatorRole: 'teacher' as const,
      evaluatorName: 'นายนุสรณ์ อ่อนทอง',
      safeUsage: 4,
      ethicsCopyright: 4,
      mediaLiteracy: 4,
      digitalEmpathy: 4,
      discussionParticipation: 4,
      discussionReasoning: 4,
      notes: 'ครูสังเกตการอภิปรายหน้าชั้นเรียนดีเยี่ยม',
    };

    const resolved = resolveEffectiveBehaviorRecords({
      roster: [activeStudent],
      manualBehaviorRecords: [teacherAct1],
      autoEvaluateBehavior: true,
    });
    expect(resolved).toHaveLength(2); // Act 1 (teacher) + Act 2 (system)
    expect(resolved.filter((r) => r.evaluatorRole === 'teacher')).toHaveLength(1);
    expect(resolved.filter((r) => r.evaluatorRole === 'system')).toHaveLength(1);

    const summary = computeBehaviorSummary(resolved);
    expect(summary.teacherCount).toBe(1);
    expect(summary.systemCount).toBe(1);
    expect(summary.passGoodPercent).toBe(100);

    // computeProject2570Summary with autoEvaluateBehavior syncs KPI #3 cleanly
    const projectSummary = computeProject2570Summary({
      roster: [activeStudent],
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: [],
      surveys: [],
      contestEntries: [],
      autoEvaluateBehavior: true,
    });
    const kpi3 = projectSummary.officialKpis.find((k) => k.kpiNo === 3);
    expect(projectSummary.behaviorSummary.systemCount).toBe(2);
    expect(kpi3?.achievedPercent).toBe(100);
    expect(kpi3?.passed).toBe(true);
  });

  it('computes KPI #3 per unique student with teacher > system > student priority (no self-eval inflation or multi-activity double count)', () => {
    const records = [
      // Student A, Act 1: Teacher says NOT passed (12/24 = 50%)
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[0],
        id: 'beh_a_act1_teacher',
        studentName: 'ด.ช. ทดสอบ หนึ่ง',
        gradeRoom: 'ป.5/1',
        activityNo: 1 as const,
        evaluatorRole: 'teacher' as const,
        safeUsage: 2,
        ethicsCopyright: 2,
        mediaLiteracy: 2,
        digitalEmpathy: 2,
        discussionParticipation: 2,
        discussionReasoning: 2,
      },
      // Student A, Act 1: Student self-eval claims 100% (must NOT override teacher eval)
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[0],
        id: 'beh_a_act1_self',
        studentName: 'ทดสอบ หนึ่ง',
        gradeRoom: 'ป.5/1',
        activityNo: 1 as const,
        evaluatorRole: 'student' as const,
        safeUsage: 4,
        ethicsCopyright: 4,
        mediaLiteracy: 4,
        digitalEmpathy: 4,
        discussionParticipation: 4,
        discussionReasoning: 4,
      },
      // Student B, Act 1 + Act 2: Passed in BOTH activities (must count as 1 unique student, not 2)
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[0],
        id: 'beh_b_act1_teacher',
        studentName: 'ด.ญ. ทดสอบ สอง',
        gradeRoom: 'ป.5/1',
        activityNo: 1 as const,
        evaluatorRole: 'teacher' as const,
        safeUsage: 4,
        ethicsCopyright: 4,
        mediaLiteracy: 4,
        digitalEmpathy: 4,
        discussionParticipation: 4,
        discussionReasoning: 4,
      },
      {
        ...INITIAL_BEHAVIOR_RECORDS_2570[0],
        id: 'beh_b_act2_system',
        studentName: 'ด.ญ. ทดสอบ สอง',
        gradeRoom: 'ป.5/1',
        activityNo: 2 as const,
        evaluatorRole: 'system' as const,
        safeUsage: 4,
        ethicsCopyright: 4,
        mediaLiteracy: 4,
        digitalEmpathy: 4,
        discussionParticipation: 4,
        discussionReasoning: 3,
      },
    ];

    const summary = computeBehaviorSummary(records);
    // Raw record passGoodPercent would be 3/4 = 75%, whereas unique students is 1/2 = 50%
    expect(summary.count).toBe(4);
    expect(summary.uniqueStudentsCount).toBe(2);
    expect(summary.uniqueStudentsPassedCount).toBe(1);
    expect(summary.uniqueStudentsPassedPercent).toBe(50);

    const projSummary = computeProject2570Summary({
      roster: [],
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: records,
      surveys: [],
      contestEntries: [],
      autoEvaluateBehavior: false,
    });
    const kpi3 = projSummary.officialKpis.find((k) => k.kpiNo === 3);
    expect(kpi3?.achievedPercent).toBe(50);
  });

  it('deduplicates KPI #4 resource skill evaluations to 1 authoritative result per unique student (teacher > system > student)', () => {
    const skillEvals = [
      {
        id: 'sk_self_1',
        studentName: 'ด.ช. เก่ง มาก',
        gradeRoom: 'ป.6/1',
        evaluatorRole: 'student' as const,
        evaluatorName: 'ด.ช. เก่ง มาก',
        dateText: '8 ก.ค. 70',
        accessSafe: 4,
        searchInfo: 4,
        applyLearning: 4,
        selfDirected: 4, // 16/16 passed self-eval
        notes: '',
      },
      {
        id: 'sk_teacher_1',
        studentName: 'เก่ง มาก',
        gradeRoom: 'ป.6/1',
        evaluatorRole: 'teacher' as const,
        evaluatorName: 'นายนุสรณ์ อ่อนทอง',
        dateText: '8 ก.ค. 70',
        accessSafe: 2,
        searchInfo: 2,
        applyLearning: 2,
        selfDirected: 2, // 8/16 failed teacher eval (must win)
        notes: '',
      },
    ];

    const regSummary = computeDigitalResourceRegistrySummary({
      logs: [],
      skillEvals,
      roster: [],
      autoEvaluateFromRegistry: false,
    });
    expect(regSummary.skillEvalCount).toBe(2);
    expect(regSummary.uniqueSkillStudentsCount).toBe(1);
    expect(regSummary.skillPassedCount).toBe(0);
    expect(regSummary.skillPassedPercent).toBe(0);
    expect(regSummary.avgSkillScore16).toBe(8);
    expect(regSummary.avgSkillPercent).toBe(50);
  });

  it('eliminates small-sample selection bias in KPI #1 and KPI #2 and unifies targetStudents denominator across all 4 activities', () => {
    const makeStudent = (idx: number, passedCoding: boolean): PorPor5StudentRecord => ({
      id: `st_bias_${idx}`,
      studentId: `SB-${idx}`,
      name: `ด.ช. นักเรียน ทดสอบ${idx}`,
      nickname: `น้อง${idx}`,
      gradeLevelTag: 'ป.6',
      room: '6/1',
      fullGradeText: 'ป.6/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🦁',
      email: '',
      points: 100,
      indicator1: 2,
      indicator2: passedCoding ? 3 : 1,
      indicator3: 1,
      indicator4: 2,
      pdpaScore: 10,
      logicScore: 10,
      codingScore: passedCoding ? 18 : 5,
      showcaseScore: 0,
      totalScore: passedCoding ? 38 : 25,
      rubricAvg: 2,
      gradeLevel: 'ผ่านเกณฑ์ (2)',
      status: 'ผ่านเกณฑ์',
      attendancePercent: 80,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Cloud',
      lastUpdated: '2027-07-01',
    });

    // 10 roster students: 5 passed coding (50%), 0 passed showcase/indicator3 (0%)
    const roster10 = Array.from({ length: 10 }, (_, i) => makeStudent(i + 1, i < 5));

    // Judging 1 passing contest project for student #1 out of 10 roster students -> 1/10 = 10% (NOT 100%)
    const judgedProject: ShowcaseProject = {
      id: 'p_bias_1',
      title: 'โครงงานตัวอย่าง',
      studentName: 'ด.ช. นักเรียน ทดสอบ1',
      grade: 'ป.6/1',
      tool: 'Scratch',
      description: 'โครงงานนำเสนอข้อมูล',
      thumbnailUrl: '',
      codeHighlights: '',
      reflectionNote: '',
      likes: 5,
      stage: 'final',
      tags: [],
    };
    const judgedContestEntries = rankContestProjects(
      [judgedProject],
      {
        p_bias_1: {
          projectId: 'p_bias_1',
          computationalThinking: 4,
          codingQuality: 4,
          creativityImpact: 4,
          presentationEthics: 4,
          judgeName: 'ครู',
          judgeComment: '',
          updatedAtIso: '2027-08-01T00:00:00.000Z',
        },
      },
      {}
    );

    // Grading 1 artifact for an ALREADY-passed student (#1) must keep KPI #1 at 50% (NOT 75%)
    const summarySameStudent = computeProject2570Summary({
      roster: roster10,
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: [],
      surveys: [],
      contestEntries: judgedContestEntries,
      codingArtifactEvals: [
        {
          id: 'ca_bias_1',
          studentName: 'นักเรียน ทดสอบ1',
          gradeRoom: 'ป.6/1',
          tool: 'Scratch',
          artifactTitle: 'เกมคณิต',
          dateText: '1 ก.ค. 70',
          evaluatorName: 'ครู',
          problemSolving: 4,
          blockLogic: 4,
          debugging: 4,
          realLifeUse: 4,
          notes: '',
        },
      ],
    });

    const kpi1Same = summarySameStudent.officialKpis.find((k) => k.kpiNo === 1);
    const kpi2Bias = summarySameStudent.officialKpis.find((k) => k.kpiNo === 2);
    expect(kpi1Same?.achievedPercent).toBe(50);
    expect(kpi2Bias?.achievedPercent).toBe(10);

    // Grading 1 passing artifact for a previously UNPASSED student (#6) raises KPI #1 to 6/10 = 60%
    const summaryUnpassedStudent = computeProject2570Summary({
      roster: roster10,
      examHistory: [],
      sessions: INITIAL_PRACTICE_SESSIONS_2570,
      behaviorRecords: [],
      surveys: [],
      contestEntries: [],
      codingArtifactEvals: [
        {
          id: 'ca_bias_6',
          studentName: 'นักเรียน ทดสอบ6',
          gradeRoom: 'ป.6/1',
          tool: 'Micro:bit',
          artifactTitle: 'เซนเซอร์วัดแสง',
          dateText: '2 ก.ค. 70',
          evaluatorName: 'ครู',
          problemSolving: 4,
          blockLogic: 4,
          debugging: 3,
          realLifeUse: 3,
          notes: '',
        },
      ],
    });
    expect(summaryUnpassedStudent.officialKpis.find((k) => k.kpiNo === 1)?.achievedPercent).toBe(60);

    // Unified targetStudents denominator: 2 roster students + 1 external project author in Activity 4 => targetStudents === 3 across ALL 4 activities
    const autoUnified = autoComputePracticeSessionsFromData({
      sessions: getDefaultProject2570State().sessions,
      roster: roster10.slice(0, 2),
      projects: [
        {
          id: 'p_ext_1',
          title: 'โครงงานภายนอก',
          studentName: 'ด.ญ. นักเรียน นอกบัญชี',
          grade: 'ป.6/2',
          tool: 'Scratch',
          description: 'โครงงานสร้างสรรค์',
          thumbnailUrl: '',
          codeHighlights: '',
          reflectionNote: '',
          likes: 1,
          stage: 'final',
          tags: [],
        },
      ],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });
    expect(autoUnified.byActivity[1].targetStudents).toBe(3);
    expect(autoUnified.byActivity[2].targetStudents).toBe(3);
    expect(autoUnified.byActivity[3].targetStudents).toBe(3);
    expect(autoUnified.byActivity[4].targetStudents).toBe(3);
  });

  it('does not synthesize false-failing Activity 1 behavior rows from XP-only generic digital_library_ebook fallback', () => {
    const xpOnlyStudent: PorPor5StudentRecord = {
      id: 'st_xp_only',
      studentId: '10950',
      name: 'ด.ช. ทดสอบ คะแนน',
      nickname: 'ทดสอบ',
      gradeLevelTag: 'ป.4',
      room: '4/1',
      fullGradeText: 'ป.4/1',
      school: 'โรงเรียนอนุบาลนราธิวาส',
      avatarEmoji: '🐱',
      email: '',
      points: 3900,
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
      attendancePercent: 80,
      notes: '',
      isRealStudent: true,
      isCurrentActiveUser: false,
      sourceLabel: 'Cloud',
      lastUpdated: '12:00',
      completedModules: { safety: false, thinking: false, codingLab: false, showcase: false },
    };

    const effectiveLogs = buildEffectiveDigitalResourceLogs([], [xpOnlyStudent]);
    expect(effectiveLogs).toHaveLength(1);
    expect(effectiveLogs[0].visitedResources).toEqual(['digital_library_ebook']);

    const resolvedBeh = resolveEffectiveBehaviorRecords({
      roster: [xpOnlyStudent],
      manualBehaviorRecords: [],
      autoEvaluateBehavior: true,
      effectiveResourceLogs: effectiveLogs,
    });
    expect(resolvedBeh).toHaveLength(0);
  });

  it('syncs partial core module sub-missions proportionally without jumping to 100% completion after 1 activity', () => {
    const defaultSessions = getDefaultProject2570State().sessions;

    // Student finished only 1 of 8 sub-missions in Module 1, even though legacy moduleProgress.safety is true
    const oneOfEight = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_partial',
      studentName: 'ด.ช. พัฒนา ทีละขั้น',
      roster: [],
      moduleProgress: { safety: true, thinking: false, codingLab: false, showcase: false },
      claimedActivities: ['mission_done_safety_pdpaLab'],
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(oneOfEight.byActivity[1].subMissionCompleted).toBe(1);
    expect(oneOfEight.byActivity[1].subMissionTotal).toBe(8);
    expect(oneOfEight.byActivity[1].completedStudents).toBe(0);
    expect(oneOfEight.byActivity[1].activeStudents).toBe(1);
    expect(oneOfEight.byActivity[1].completedSessionsCount).toBe(0);
    expect(computePracticeHoursSummary(oneOfEight.sessions).totalCompletedHours).toBe(0);

    // Completing 4 of 8 sub-missions (50%) completes 1 of 2 sessions (4h) and puts 2nd session in_progress
    const fourOfEight = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_partial',
      studentName: 'ด.ช. พัฒนา ทีละขั้น',
      roster: [],
      moduleProgress: { safety: true, thinking: false, codingLab: false, showcase: false },
      claimedActivities: [
        'mission_done_safety_pdpaLab',
        'mission_done_safety_pdpa',
        'mission_done_safety_password',
        'mission_done_safety_pdpaGenerator',
      ],
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(fourOfEight.byActivity[1].subMissionCompleted).toBe(4);
    expect(fourOfEight.byActivity[1].completedStudents).toBe(0);
    expect(fourOfEight.byActivity[1].completedSessionsCount).toBe(1);
    expect(computePracticeHoursSummary(fourOfEight.sessions).totalCompletedHours).toBe(4);

    // Completing all 5 sub-missions in Module 2 marks Activity 2 as 100% completed (10h)
    const fullMod2 = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_partial',
      studentName: 'ด.ช. พัฒนา ทีละขั้น',
      roster: [],
      moduleProgress: { safety: false, thinking: true, codingLab: false, showcase: false },
      claimedActivities: [
        'mission_done_thinking_pillars',
        'sub_done_mod2_flowchart_quiz',
        'sub_done_mod2_flowchart_editor',
        'sub_done_mod2_flowchart_complex_quiz',
        'mission_done_thinking_controls',
        'sub_done_mod2_algo_maze_lv1',
        'sub_done_mod2_algo_maze_lv2',
        'sub_done_mod2_algo_maze_lv3',
        'sub_done_mod2_algo_maze_lv4',
        'sub_done_mod2_algo_maze_lv5',
        'sub_done_mod2_logic_binary',
        'sub_done_mod2_logic_ox',
        'sub_done_mod2_logic_sudoku',
        'sub_done_mod2_logic_storyboard',
        'sub_done_mod2_logic_checkpoint',
      ],
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(fullMod2.byActivity[2].subMissionCompleted).toBe(5);
    expect(fullMod2.byActivity[2].subMissionTotal).toBe(5);
    expect(fullMod2.byActivity[2].completedStudents).toBe(1);
    expect(fullMod2.byActivity[2].completedSessionsCount).toBe(2);
    expect(computePracticeHoursSummary(fullMod2.sessions).totalCompletedHours).toBe(10);
  });

  it('excludes built-in demo showcase projects (proj_1..proj_6) from inflating class-wide practice targets and maps worksheets/examArena routes accurately', () => {
    const defaultSessions = getDefaultProject2570State().sessions;
    const realRoster: PorPor5StudentRecord[] = [
      {
        id: 'stu_real_1',
        studentId: '10001',
        name: 'ด.ช. นักเรียนจริง หนึ่ง',
        nickname: 'หนึ่ง',
        gradeLevelTag: 'ป.5',
        room: '5/1',
        fullGradeText: 'ป.5/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: '🐱',
        email: '',
        points: 100,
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
        attendancePercent: 100,
        notes: '',
        isRealStudent: true,
        isCurrentActiveUser: false,
        sourceLabel: 'Cloud',
        lastUpdated: '2027-01-01',
      },
    ];

    const demoProjects: ShowcaseProject[] = [
      {
        id: 'proj_1',
        title: 'เกมตัวอย่าง',
        studentName: 'ด.ช. ภัทรพล สุขสวัสดิ์',
        grade: 'ชั้นมัธยมศึกษาปีที่ 1/2',
        tool: 'Scratch',
        description: '',
        thumbnailUrl: '',
        codeHighlights: '',
        reflectionNote: '',
        likes: 24,
        stage: 'final',
        tags: [],
      },
      {
        id: 'proj_2',
        title: 'ตัวอย่าง Micro:bit',
        studentName: 'ด.ญ. กานต์พิชชา วงศ์สว่าง',
        grade: 'ชั้นมัธยมศึกษาปีที่ 2/1',
        tool: 'Micro:bit',
        description: '',
        thumbnailUrl: '',
        codeHighlights: '',
        reflectionNote: '',
        likes: 15,
        stage: 'final',
        tags: [],
      },
    ];

    const calc = autoComputePracticeSessionsFromData({
      sessions: defaultSessions,
      roster: realRoster,
      projects: demoProjects,
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });

    expect(calc.totalRealStudents).toBe(1);
    expect(calc.byActivity[4].targetStudents).toBe(1);
    expect(calc.byActivity[4].activeStudents).toBe(0);
    expect(calc.byActivity[4].completedStudents).toBe(0);

    // Verify corrected quick-launch routes in DIGITAL_LEARNING_RESOURCES_CATALOG and mapAppTabToDigitalResourceId
    const worksheetsItem = DIGITAL_LEARNING_RESOURCES_CATALOG.find((r) => r.id === 'unplugged_worksheets');
    const examItem = DIGITAL_LEARNING_RESOURCES_CATALOG.find((r) => r.id === 'exam_arena');
    expect(worksheetsItem?.targetTab).toBe('worksheets');
    expect(examItem?.targetTab).toBe('examArena');
    expect(mapAppTabToDigitalResourceId('worksheets')?.resourceId).toBe('unplugged_worksheets');
    expect(mapAppTabToDigitalResourceId('examArena')?.resourceId).toBe('exam_arena');
  });

  it('synchronizes cumulative ป.4 / ป.5 / ป.6 curriculum completion, quick-launch tabs, and digital resources', () => {
    const defaultSessions = getDefaultProject2570State().sessions;
    const p4FullClaimed = [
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

    // A ป.4 student finishing all 8 ป.4 missions achieves 100% completion across all 4 activities & 42/42h
    const p4Completed = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_p4',
      studentName: 'ด.ญ. ปอสี่ เก่งมาก',
      roster: [],
      gradeLevel: 'ป.4',
      claimedActivities: p4FullClaimed,
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });
    expect(p4Completed.byActivity[1].subMissionCompleted).toBe(3);
    expect(p4Completed.byActivity[1].subMissionTotal).toBe(3);
    expect(p4Completed.byActivity[2].subMissionCompleted).toBe(2);
    expect(p4Completed.byActivity[2].subMissionTotal).toBe(2);
    expect(p4Completed.byActivity[3].subMissionCompleted).toBe(1);
    expect(p4Completed.byActivity[3].subMissionTotal).toBe(1);
    expect(p4Completed.byActivity[4].subMissionCompleted).toBe(2);
    expect(p4Completed.byActivity[4].subMissionTotal).toBe(2);
    expect([1, 2, 3, 4].every((n) => p4Completed.byActivity[n as 1 | 2 | 3 | 4].completedStudents === 1)).toBe(true);
    expect(computePracticeHoursSummary(p4Completed.sessions).totalCompletedHours).toBe(42);

    // A ป.5 student with only those same 8 ป.4 missions sees proportional partial progress (3/5, 2/4, 1/4, 2/4)
    const p5Partial = autoComputeStudentPracticeSessions({
      sessions: defaultSessions,
      studentUid: 'uid_p5',
      studentName: 'ด.ช. ปอห้า กำลังสะสม',
      roster: [],
      gradeLevel: 'ป.5',
      claimedActivities: p4FullClaimed,
      projects: [],
      behaviorRecords: [],
      surveys: [],
      examHistory: [],
    });
    expect(p5Partial.byActivity[1].subMissionCompleted).toBe(3);
    expect(p5Partial.byActivity[1].subMissionTotal).toBe(5);
    expect(p5Partial.byActivity[2].subMissionCompleted).toBe(2);
    expect(p5Partial.byActivity[2].subMissionTotal).toBe(4);
    expect(p5Partial.byActivity[3].subMissionCompleted).toBe(1);
    expect(p5Partial.byActivity[3].subMissionTotal).toBe(4);
    expect(p5Partial.byActivity[4].subMissionCompleted).toBe(2);
    expect(p5Partial.byActivity[4].subMissionTotal).toBe(4);
    expect([1, 2, 3, 4].every((n) => p5Partial.byActivity[n as 1 | 2 | 3 | 4].completedStudents === 0)).toBe(true);

    // Quick-launch tabs hide ป.5/ป.6-only tabs for ป.4 and reveal them cumulatively for ป.5, ป.6 & teacher
    const act1 = CODER_KIDS_PROJECT_2570_META.activities[0];
    const act4 = CODER_KIDS_PROJECT_2570_META.activities[3];
    expect(getActivityQuickLaunchTabsForGrade(act1, 'ป.4').some((q) => q.subSection === 'searchLab')).toBe(false);
    expect(getActivityQuickLaunchTabsForGrade(act1, 'ป.6').some((q) => q.subSection === 'searchLab')).toBe(true);
    expect(getActivityQuickLaunchTabsForGrade(act4, 'ป.4').some((q) => q.subSection === 'dataLab')).toBe(false);
    expect(getActivityQuickLaunchTabsForGrade(act4, 'ป.4').some((q) => q.subSection === 'dailyJournal')).toBe(true);
    expect(getActivityQuickLaunchTabsForGrade(act4, 'ป.5').some((q) => q.subSection === 'dataLab')).toBe(true);
    expect(getActivityQuickLaunchTabsForGrade(act1, 'ป.4', true).some((q) => q.subSection === 'searchLab')).toBe(true);

    // Digital resource catalog respects cumulative grade locks and exposes all 13 for ป.6/teacher
    const p4Resources = getDigitalResourcesForGrade('ป.4');
    const p5Resources = getDigitalResourcesForGrade('ป.5');
    const p6Resources = getDigitalResourcesForGrade('ป.6');
    const teacherResources = getDigitalResourcesForGrade('ป.4', true);
    expect(p4Resources.some((r) => r.id === 'internet_search_lab' || r.id === 'data_processing_lab')).toBe(false);
    expect(p5Resources.some((r) => r.id === 'data_processing_lab')).toBe(true);
    expect(p5Resources.some((r) => r.id === 'internet_search_lab')).toBe(false);
    expect(p6Resources).toHaveLength(DIGITAL_LEARNING_RESOURCES_CATALOG.length);
    expect(teacherResources).toHaveLength(DIGITAL_LEARNING_RESOURCES_CATALOG.length);
  });
});
