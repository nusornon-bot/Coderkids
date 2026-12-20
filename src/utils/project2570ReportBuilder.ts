import type { ShowcaseProject } from '../types/index.ts';
import type { CloudProject2570ResourceLog } from '../services/firestoreService.ts';
import type { LocalExamAttemptRecord } from './examHistoryStore.ts';
import type { PorPor5StudentRecord } from './porPor5SyncStore.ts';
import { matchesFlexibleSearch } from './studentSearchUtils.ts';
import { parseGradeSortKey } from './leaderboardUtils.ts';
import {
  autoComputeStudentPracticeSessions,
  computeBehaviorSummary,
  computePracticeHoursSummary,
  computeProject2570Summary,
  evaluateCodingArtifact,
  evaluateResourceSkillRecord,
  matchesStudentIdentity,
  type BehaviorDiscussionRecord,
  type CodingArtifactEvalRecord,
  type PracticeSessionRecord,
  type Project2570KpiSummary,
  type RankedContestEntry,
  type ResourceSkillEvalRecord,
  type SatisfactionSurveyRecord,
} from './coderKidsProject2570Store.ts';
import {
  computeGradeCurriculumProgress,
  getGradeRequirementLabel,
  normalizeCurriculumGrade,
  type CurriculumGradeLevel,
} from './missionNavigation.ts';

export type Project2570GradeReportFilter = 'all' | 'ป.4' | 'ป.5' | 'ป.6';

export interface IndividualKpiRow {
  kpiNo: 1 | 2 | 3 | 4;
  title: string;
  tools: string;
  resultText: string;
  passed: boolean;
}

export interface IndividualStudentReportData {
  student: PorPor5StudentRecord;
  gradeLevel: CurriculumGradeLevel;
  gradeRequirementLabel: string;
  gradeMissionCompleted: number;
  gradeMissionRequired: number;
  gradeMissionPercent: number;
  completedActivitiesCount: number;
  sessions: PracticeSessionRecord[];
  hoursSummary: ReturnType<typeof computePracticeHoursSummary>;
  behaviorRecords: BehaviorDiscussionRecord[];
  behaviorSummary: ReturnType<typeof computeBehaviorSummary>;
  codingArtifacts: CodingArtifactEvalRecord[];
  contestEntries: RankedContestEntry[];
  resourceLogs: CloudProject2570ResourceLog[];
  resourceSkillEvals: ResourceSkillEvalRecord[];
  resourceStats: { uniqueCount: number; totalVisits: number };
  skillEvalStats: { count: number; avgPercent: number; qualityLevel: string };
  survey: SatisfactionSurveyRecord | null;
  kpis: IndividualKpiRow[];
  passedKpisCount: number;
}

export interface GradeRoomBreakdownRow {
  roomLabel: string;
  gradeTag: 'ป.4' | 'ป.5' | 'ป.6';
  studentCount: number;
  passedCount: number;
  passPercent: number;
  avgTotalScore: number;
  avgRubric4: number;
  avgPoints: number;
  resourceAccessedCount: number;
  resourceAccessPercent: number;
}

export interface GradeCohortStudentRow {
  student: PorPor5StudentRecord;
  completedActivitiesCount: number;
  resourceVisits: number;
  behaviorAvgPercent: number | null;
  codingArtifactsCount: number;
  contestProjectsCount: number;
  hasSurvey: boolean;
}

export interface GradeCohortReportData {
  gradeFilter: Project2570GradeReportFilter;
  roomFilter: string;
  scopeLabel: string;
  studentsCount: number;
  passedCount: number;
  passPercent: number;
  avgTotalScore: number;
  avgRubric4: number;
  avgPoints: number;
  maxPoints: number;
  avgPdpa: number;
  avgLogic: number;
  avgCoding: number;
  avgShowcase: number;
  resourceAccessedCount: number;
  resourceAccessPercent: number;
  kpiSummary: Project2570KpiSummary;
  roomBreakdown: GradeRoomBreakdownRow[];
  studentRows: GradeCohortStudentRow[];
}

export function getNormalizedRoomLabel(student: Pick<PorPor5StudentRecord, 'room' | 'fullGradeText' | 'gradeLevelTag'>): string {
  const room = (student.room || '').trim();
  if (room) return room;
  const full = (student.fullGradeText || '').trim();
  if (full) return full;
  return student.gradeLevelTag || 'ป.4';
}

export function extractSortedRoomsForGrade(
  roster: readonly PorPor5StudentRecord[],
  gradeFilter: Project2570GradeReportFilter
): string[] {
  const roomSet = new Set<string>();
  for (const stu of roster) {
    if (gradeFilter !== 'all' && stu.gradeLevelTag !== gradeFilter) continue;
    const label = getNormalizedRoomLabel(stu);
    if (label) roomSet.add(label);
  }
  return Array.from(roomSet).sort(
    (a, b) => parseGradeSortKey(a) - parseGradeSortKey(b) || a.localeCompare(b, 'th')
  );
}

function countCompletedModulesOnStudent(stu: PorPor5StudentRecord): number {
  if (Array.isArray(stu.claimedActivities) && stu.claimedActivities.length > 0) {
    const stuGrade = normalizeCurriculumGrade(stu.gradeLevelTag || stu.fullGradeText, 'ป.4');
    return computeGradeCurriculumProgress(stu.claimedActivities, stuGrade).completedModulesCount;
  }
  const cm = stu.completedModules;
  if (cm) {
    return [cm.safety, cm.thinking, cm.codingLab, cm.showcase].filter(Boolean).length;
  }
  let count = 0;
  if (stu.pdpaScore >= 12 || stu.indicator4 >= 3) count += 1;
  if (stu.logicScore >= 12 || stu.indicator1 >= 3) count += 1;
  if (stu.codingScore >= 15 || stu.indicator2 >= 3) count += 1;
  if (stu.showcaseScore >= 10 || stu.indicator3 >= 3) count += 1;
  return count;
}

export function buildIndividualStudentReportData(params: {
  student: PorPor5StudentRecord;
  roster: PorPor5StudentRecord[];
  baseSessions: PracticeSessionRecord[];
  effectiveBehaviorRecords: readonly BehaviorDiscussionRecord[];
  codingArtifactEvals: readonly CodingArtifactEvalRecord[];
  surveys: readonly SatisfactionSurveyRecord[];
  contestRankings: readonly RankedContestEntry[];
  effectiveResourceLogs: readonly CloudProject2570ResourceLog[];
  effectiveResourceSkillEvals: readonly ResourceSkillEvalRecord[];
  projects: ShowcaseProject[];
  examHistory: LocalExamAttemptRecord[];
  claimedActivities?: readonly string[];
}): IndividualStudentReportData {
  const {
    student,
    roster,
    baseSessions,
    effectiveBehaviorRecords,
    codingArtifactEvals,
    surveys,
    contestRankings,
    effectiveResourceLogs,
    effectiveResourceSkillEvals,
    projects,
    examHistory,
    claimedActivities,
  } = params;

  const studentGrade = normalizeCurriculumGrade(student.gradeLevelTag || student.fullGradeText, 'ป.4');
  const effectiveClaimed = claimedActivities ?? student.claimedActivities;
  const gradeSummary = computeGradeCurriculumProgress(effectiveClaimed || [], studentGrade);
  const effectiveModuleFlags =
    effectiveClaimed && effectiveClaimed.length > 0
      ? gradeSummary.moduleProgressFlags
      : student.completedModules;

  const identity = { uid: student.id, name: student.name };

  const behaviorRecords = effectiveBehaviorRecords.filter((rec) =>
    matchesStudentIdentity({ ownerId: rec.ownerId, studentName: rec.studentName }, identity)
  );
  const behaviorSummary = computeBehaviorSummary(behaviorRecords);

  const codingArtifacts = codingArtifactEvals.filter((rec) =>
    matchesStudentIdentity({ studentName: rec.studentName }, identity)
  );

  const contestEntries = contestRankings.filter((entry) =>
    matchesStudentIdentity({ studentName: entry.project.studentName }, identity)
  );

  const resourceLogs = effectiveResourceLogs.filter((log) =>
    matchesStudentIdentity({ ownerId: log.ownerId, studentName: log.studentName }, identity)
  );

  const resourceSkillEvals = effectiveResourceSkillEvals.filter((ev) =>
    matchesStudentIdentity({ ownerId: ev.ownerId, studentName: ev.studentName }, identity)
  );

  const survey =
    surveys.find((s) =>
      matchesStudentIdentity({ ownerId: s.ownerId, respondentName: s.respondentName }, identity)
    ) || null;

  const uniqueResources = new Set<string>();
  let totalVisits = 0;
  for (const log of resourceLogs) {
    totalVisits += Math.max(0, Number(log.totalVisits) || 0);
    for (const rid of log.visitedResources || []) {
      uniqueResources.add(rid);
    }
  }
  const resourceStats = { uniqueCount: uniqueResources.size, totalVisits };

  let skillEvalStats = { count: 0, avgPercent: 0, qualityLevel: '' };
  if (resourceSkillEvals.length > 0) {
    let sum16 = 0;
    for (const ev of resourceSkillEvals) {
      sum16 += evaluateResourceSkillRecord(ev).total16;
    }
    const avgPercent = Math.round(((sum16 / resourceSkillEvals.length) / 16) * 100);
    const qualityLevel =
      avgPercent >= 85 ? 'ดีเยี่ยม' : avgPercent >= 70 ? 'ดี' : avgPercent >= 55 ? 'พอใช้' : 'ควรปรับปรุง';
    skillEvalStats = { count: resourceSkillEvals.length, avgPercent, qualityLevel };
  }

  const studentExamHistory =
    student.examAttempts ?? (student.isCurrentActiveUser ? examHistory : []);

  const practiceCalc = autoComputeStudentPracticeSessions({
    sessions: baseSessions,
    studentUid: student.id,
    studentName: student.name,
    roster,
    gradeLevel: studentGrade,
    moduleProgress: effectiveModuleFlags,
    claimedActivities: effectiveClaimed,
    projects,
    behaviorRecords,
    surveys: survey ? [survey] : [],
    examHistory: studentExamHistory,
    codingArtifactEvals: codingArtifacts,
  });

  const sessions = practiceCalc.sessions;
  const hoursSummary = computePracticeHoursSummary(sessions);
  const completedActivitiesFromCalc = ([1, 2, 3, 4] as const).filter(
    (actNo) => practiceCalc.byActivity[actNo].completedStudents >= 1
  ).length;
  const completedActivitiesCount =
    effectiveClaimed && effectiveClaimed.length > 0
      ? completedActivitiesFromCalc
      : Math.max(countCompletedModulesOnStudent(student), completedActivitiesFromCalc);

  const kpi1Passed = Boolean(
    effectiveModuleFlags?.codingLab ||
      student.codingScore >= 15 ||
      student.indicator2 >= 3 ||
      codingArtifacts.some((a) => evaluateCodingArtifact(a).passed)
  );

  const kpi2Passed = Boolean(
    effectiveModuleFlags?.showcase ||
      student.showcaseScore >= 10 ||
      student.indicator3 >= 3 ||
      contestEntries.some((c) => c.isJudged && c.rubricTotal16 >= 12) ||
      (survey && (survey.q6SearchPresent ?? survey.q4ToolsMedia) >= 4)
  );

  const kpi3Passed =
    behaviorSummary.uniqueStudentsCount > 0
      ? behaviorSummary.uniqueStudentsPassedCount > 0
      : Boolean(
          effectiveModuleFlags?.safety ||
            student.pdpaScore >= 12 ||
            student.indicator4 >= 3
        );

  const kpi4Passed =
    skillEvalStats.count > 0 ? skillEvalStats.avgPercent >= 70 : resourceStats.uniqueCount >= 1;

  const kpis: IndividualKpiRow[] = [
    {
      kpiNo: 1,
      title: '1. ทักษะการคิดเชิงคำนวณและเขียนโปรแกรมอย่างง่ายเพื่อแก้ปัญหา',
      tools: 'ตารางฝึกปฏิบัติ · แบบประเมินชิ้นงานโค้ด · คะแนน ปพ.5',
      resultText: `ปฏิบัติแล้ว ${hoursSummary.totalCompletedHours}/${hoursSummary.totalPlannedHours} ชม. (ผ่าน ${completedActivitiesCount}/4 กิจกรรม)${
        codingArtifacts.length > 0 ? ` · ชิ้นงานโค้ด ${codingArtifacts.length} ชิ้น` : ''
      } · ปพ.5 โค้ดดิ้ง ${student.codingScore}/30`,
      passed: kpi1Passed,
    },
    {
      kpiNo: 2,
      title: '2. การใช้เทคโนโลยีสารสนเทศสืบค้น รวบรวม และนำเสนอข้อมูล',
      tools: 'ผลงานโครงงานดิจิทัล (Rubric) · แบบสอบถามสืบค้น/นำเสนอ',
      resultText: `โครงงานดิจิทัล ${contestEntries.length} ชิ้น${
        survey
          ? ` · แบบสอบถามสืบค้น/นำเสนอ ${survey.q6SearchPresent ?? survey.q4ToolsMedia}/5`
          : ' · ยังไม่ได้ส่งแบบสอบถาม'
      } · ปพ.5 โครงงาน ${student.showcaseScore}/20`,
      passed: kpi2Passed,
    },
    {
      kpiNo: 3,
      title: '3. การใช้งานเทคโนโลยีอย่างมีจริยธรรม ปลอดภัย และการอภิปราย',
      tools: 'แบบบันทึกพฤติกรรม ICT · แบบประเมินการอภิปราย',
      resultText:
        behaviorSummary.count > 0
          ? `บันทึกผล ${behaviorSummary.count} รายการ · เฉลี่ยร้อยละ ${behaviorSummary.avgPercent} (พฤติกรรม ${behaviorSummary.behaviorAvg4.toFixed(2)}/4 · อภิปราย ${behaviorSummary.discussionAvg4.toFixed(2)}/4)`
          : `ปพ.5 ความปลอดภัย ${student.pdpaScore}/25 (ระดับ ${student.indicator4}/4)`,
      passed: kpi3Passed,
    },
    {
      kpiNo: 4,
      title: '4. การเข้าถึงและใช้แหล่งเรียนรู้ดิจิทัลของโรงเรียน',
      tools: 'ทะเบียนการเข้าใช้แหล่งเรียนรู้ · แบบประเมินทักษะแหล่งเรียนรู้',
      resultText: `เข้าใช้งาน ${resourceStats.uniqueCount} แหล่งเรียนรู้ (${resourceStats.totalVisits} ครั้ง)${
        skillEvalStats.count > 0
          ? ` · ทักษะเฉลี่ยร้อยละ ${skillEvalStats.avgPercent} (${skillEvalStats.qualityLevel})`
          : ' · รอประเมินทักษะ'
      }`,
      passed: kpi4Passed,
    },
  ];

  const passedKpisCount = kpis.filter((k) => k.passed).length;

  return {
    student,
    gradeLevel: studentGrade,
    gradeRequirementLabel: getGradeRequirementLabel(studentGrade),
    gradeMissionCompleted: gradeSummary.totalCompletedMissions,
    gradeMissionRequired: gradeSummary.totalRequiredMissions,
    gradeMissionPercent: gradeSummary.overallPercent,
    completedActivitiesCount,
    sessions,
    hoursSummary,
    behaviorRecords,
    behaviorSummary,
    codingArtifacts,
    contestEntries,
    resourceLogs,
    resourceSkillEvals,
    resourceStats,
    skillEvalStats,
    survey,
    kpis,
    passedKpisCount,
  };
}

export function buildGradeCohortReportData(params: {
  roster: PorPor5StudentRecord[];
  gradeFilter: Project2570GradeReportFilter;
  roomFilter: string;
  searchQuery?: string;
  sessions: PracticeSessionRecord[];
  rawBehaviorRecords: BehaviorDiscussionRecord[];
  effectiveBehaviorRecords: readonly BehaviorDiscussionRecord[];
  codingArtifactEvals: CodingArtifactEvalRecord[];
  surveys: SatisfactionSurveyRecord[];
  contestRankings: RankedContestEntry[];
  rawDigitalResourceLogs: CloudProject2570ResourceLog[];
  effectiveResourceLogs: readonly CloudProject2570ResourceLog[];
  rawResourceSkillEvals: ResourceSkillEvalRecord[];
  projects: ShowcaseProject[];
  examHistory: LocalExamAttemptRecord[];
  autoEvaluateResourceSkill: boolean;
  autoEvaluateBehavior: boolean;
}): GradeCohortReportData {
  const {
    roster,
    gradeFilter,
    roomFilter,
    searchQuery = '',
    sessions,
    rawBehaviorRecords,
    effectiveBehaviorRecords,
    codingArtifactEvals,
    surveys,
    contestRankings,
    rawDigitalResourceLogs,
    effectiveResourceLogs,
    rawResourceSkillEvals,
    projects,
    examHistory,
    autoEvaluateResourceSkill,
    autoEvaluateBehavior,
  } = params;

  const trimmedQuery = searchQuery.trim();

  const cohortRoster = roster.filter((stu) => {
    if (gradeFilter !== 'all' && stu.gradeLevelTag !== gradeFilter) return false;
    if (roomFilter !== 'all' && getNormalizedRoomLabel(stu) !== roomFilter) return false;
    if (trimmedQuery) {
      return matchesFlexibleSearch(
        trimmedQuery,
        [stu.name, stu.nickname, stu.studentId],
        [stu.fullGradeText, stu.room, stu.gradeLevelTag]
      );
    }
    return true;
  });

  const matchesCohort = (rec: { ownerId?: string; studentName?: string; respondentName?: string }) =>
    cohortRoster.some((stu) => matchesStudentIdentity(rec, { uid: stu.id, name: stu.name }));

  const cohortBehaviorRecords = rawBehaviorRecords.filter((rec) =>
    matchesCohort({ ownerId: rec.ownerId, studentName: rec.studentName })
  );
  const cohortCodingArtifacts = codingArtifactEvals.filter((rec) =>
    matchesCohort({ studentName: rec.studentName })
  );
  const cohortSurveys = surveys.filter((rec) =>
    matchesCohort({ ownerId: rec.ownerId, respondentName: rec.respondentName })
  );
  const cohortContestEntries = contestRankings.filter((entry) =>
    matchesCohort({ studentName: entry.project.studentName })
  );
  const cohortRawResourceLogs = rawDigitalResourceLogs.filter((log) =>
    matchesCohort({ ownerId: log.ownerId, studentName: log.studentName })
  );
  const cohortRawResourceSkills = rawResourceSkillEvals.filter((ev) =>
    matchesCohort({ ownerId: ev.ownerId, studentName: ev.studentName })
  );
  const cohortProjects = projects.filter((p) => matchesCohort({ studentName: p.studentName }));

  const kpiSummary = computeProject2570Summary({
    roster: cohortRoster,
    examHistory,
    sessions,
    behaviorRecords: cohortBehaviorRecords,
    surveys: cohortSurveys,
    contestEntries: cohortContestEntries,
    codingArtifactEvals: cohortCodingArtifacts,
    digitalResourceLogs: cohortRawResourceLogs,
    resourceSkillEvals: cohortRawResourceSkills,
    autoEvaluateResourceSkill,
    autoEvaluateBehavior,
    projects: cohortProjects,
  });

  const studentsCount = cohortRoster.length;
  let passedCount = 0;
  let sumTotalScore = 0;
  let sumRubric4 = 0;
  let sumPoints = 0;
  let maxPoints = 0;
  let sumPdpa = 0;
  let sumLogic = 0;
  let sumCoding = 0;
  let sumShowcase = 0;
  let resourceAccessedCount = 0;

  // Build room grouping map + per-student rows
  const roomMap = new Map<
    string,
    {
      roomLabel: string;
      gradeTag: 'ป.4' | 'ป.5' | 'ป.6';
      studentCount: number;
      passedCount: number;
      sumTotalScore: number;
      sumRubric4: number;
      sumPoints: number;
      resourceAccessedCount: number;
    }
  >();

  const studentRows: GradeCohortStudentRow[] = cohortRoster.map((stu) => {
    const idObj = { uid: stu.id, name: stu.name };

    if (stu.status === 'ผ่านเกณฑ์') passedCount += 1;
    sumTotalScore += stu.totalScore || 0;
    sumRubric4 += stu.rubricAvg || 0;
    sumPoints += stu.points || 0;
    if ((stu.points || 0) > maxPoints) maxPoints = stu.points || 0;
    sumPdpa += stu.pdpaScore || 0;
    sumLogic += stu.logicScore || 0;
    sumCoding += stu.codingScore || 0;
    sumShowcase += stu.showcaseScore || 0;

    let resourceVisits = 0;
    for (const log of effectiveResourceLogs) {
      if (matchesStudentIdentity({ ownerId: log.ownerId, studentName: log.studentName }, idObj)) {
        resourceVisits += Math.max(0, Number(log.totalVisits) || 0);
      }
    }
    const hasResourceAccess = resourceVisits > 0;
    if (hasResourceAccess) resourceAccessedCount += 1;

    const stuBehaviors = effectiveBehaviorRecords.filter((rec) =>
      matchesStudentIdentity({ ownerId: rec.ownerId, studentName: rec.studentName }, idObj)
    );
    const behaviorAvgPercent =
      stuBehaviors.length > 0 ? computeBehaviorSummary(stuBehaviors).avgPercent : null;

    const codingArtifactsCount = codingArtifactEvals.filter((rec) =>
      matchesStudentIdentity({ studentName: rec.studentName }, idObj)
    ).length;

    const contestProjectsCount = contestRankings.filter((entry) =>
      matchesStudentIdentity({ studentName: entry.project.studentName }, idObj)
    ).length;

    const hasSurvey = surveys.some((s) =>
      matchesStudentIdentity({ ownerId: s.ownerId, respondentName: s.respondentName }, idObj)
    );

    const roomLabel = getNormalizedRoomLabel(stu);
    const existingRoom = roomMap.get(roomLabel);
    if (existingRoom) {
      existingRoom.studentCount += 1;
      if (stu.status === 'ผ่านเกณฑ์') existingRoom.passedCount += 1;
      existingRoom.sumTotalScore += stu.totalScore || 0;
      existingRoom.sumRubric4 += stu.rubricAvg || 0;
      existingRoom.sumPoints += stu.points || 0;
      if (hasResourceAccess) existingRoom.resourceAccessedCount += 1;
    } else {
      roomMap.set(roomLabel, {
        roomLabel,
        gradeTag: stu.gradeLevelTag,
        studentCount: 1,
        passedCount: stu.status === 'ผ่านเกณฑ์' ? 1 : 0,
        sumTotalScore: stu.totalScore || 0,
        sumRubric4: stu.rubricAvg || 0,
        sumPoints: stu.points || 0,
        resourceAccessedCount: hasResourceAccess ? 1 : 0,
      });
    }

    return {
      student: stu,
      completedActivitiesCount: countCompletedModulesOnStudent(stu),
      resourceVisits,
      behaviorAvgPercent,
      codingArtifactsCount,
      contestProjectsCount,
      hasSurvey,
    };
  });

  // Sort students by 4-competency totalScore descending first, then cumulative XP descending (matches Leaderboard!)
  studentRows.sort((a, b) => {
    const scoreDiff = (b.student.totalScore || 0) - (a.student.totalScore || 0);
    if (scoreDiff !== 0) return scoreDiff;
    const ptsDiff = (b.student.points || 0) - (a.student.points || 0);
    if (ptsDiff !== 0) return ptsDiff;
    return a.student.name.localeCompare(b.student.name, 'th');
  });

  const roomBreakdown: GradeRoomBreakdownRow[] = Array.from(roomMap.values())
    .sort(
      (a, b) =>
        parseGradeSortKey(a.roomLabel) - parseGradeSortKey(b.roomLabel) ||
        a.roomLabel.localeCompare(b.roomLabel, 'th')
    )
    .map((r) => ({
      roomLabel: r.roomLabel,
      gradeTag: r.gradeTag,
      studentCount: r.studentCount,
      passedCount: r.passedCount,
      passPercent: r.studentCount > 0 ? Math.round((r.passedCount / r.studentCount) * 100) : 0,
      avgTotalScore: r.studentCount > 0 ? Math.round(r.sumTotalScore / r.studentCount) : 0,
      avgRubric4:
        r.studentCount > 0 ? Math.round((r.sumRubric4 / r.studentCount) * 100) / 100 : 0,
      avgPoints: r.studentCount > 0 ? Math.round(r.sumPoints / r.studentCount) : 0,
      resourceAccessedCount: r.resourceAccessedCount,
      resourceAccessPercent:
        r.studentCount > 0 ? Math.round((r.resourceAccessedCount / r.studentCount) * 100) : 0,
    }));

  const gradeTextMap: Record<Project2570GradeReportFilter, string> = {
    all: 'ทุกระดับชั้น (ป.4 – ป.6)',
    'ป.4': 'ระดับชั้นประถมศึกษาปีที่ 4 (ป.4)',
    'ป.5': 'ระดับชั้นประถมศึกษาปีที่ 5 (ป.5)',
    'ป.6': 'ระดับชั้นประถมศึกษาปีที่ 6 (ป.6)',
  };

  const scopeLabel =
    roomFilter !== 'all'
      ? `${gradeTextMap[gradeFilter]} · ห้อง ${roomFilter}`
      : gradeTextMap[gradeFilter];

  return {
    gradeFilter,
    roomFilter,
    scopeLabel,
    studentsCount,
    passedCount,
    passPercent: studentsCount > 0 ? Math.round((passedCount / studentsCount) * 100) : 0,
    avgTotalScore: studentsCount > 0 ? Math.round(sumTotalScore / studentsCount) : 0,
    avgRubric4: studentsCount > 0 ? Math.round((sumRubric4 / studentsCount) * 100) / 100 : 0,
    avgPoints: studentsCount > 0 ? Math.round(sumPoints / studentsCount) : 0,
    maxPoints,
    avgPdpa: studentsCount > 0 ? Math.round((sumPdpa / studentsCount) * 10) / 10 : 0,
    avgLogic: studentsCount > 0 ? Math.round((sumLogic / studentsCount) * 10) / 10 : 0,
    avgCoding: studentsCount > 0 ? Math.round((sumCoding / studentsCount) * 10) / 10 : 0,
    avgShowcase: studentsCount > 0 ? Math.round((sumShowcase / studentsCount) * 10) / 10 : 0,
    resourceAccessedCount,
    resourceAccessPercent:
      studentsCount > 0 ? Math.round((resourceAccessedCount / studentsCount) * 100) : 0,
    kpiSummary,
    roomBreakdown,
    studentRows,
  };
}
