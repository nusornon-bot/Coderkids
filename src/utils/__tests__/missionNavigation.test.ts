import { describe, expect, it } from 'vitest';
import {
  ALL_CURRICULUM_GRADES,
  computeAllGradesCertificateStatus,
  computeGradeCurriculumProgress,
  findSubMissionByActivityId,
  findSubMissionMeta,
  getModuleMissionStats,
  getModuleSubMissionsForGrade,
  getNextMissionStep,
  getSubMissionProgress,
  hasCompletedSubMission,
  makeSubPartDoneKey,
  MODULE_SUBMISSIONS,
  normalizeCurriculumGrade,
  type CoreModuleKey,
  type CurriculumGradeLevel,
} from '../missionNavigation.ts';

function collectAllDoneKeysForGrades(grades: readonly CurriculumGradeLevel[]): string[] {
  const keys: string[] = [];
  const moduleKeys: CoreModuleKey[] = ['safety', 'thinking', 'codingLab', 'showcase'];
  for (const mk of moduleKeys) {
    for (const meta of MODULE_SUBMISSIONS[mk]) {
      if (!grades.includes(meta.gradeLevel)) continue;
      keys.push(meta.doneKey);
      if (meta.requiredActivityIds?.length) {
        for (const reqId of meta.requiredActivityIds) {
          keys.push(makeSubPartDoneKey(reqId));
        }
      } else {
        keys.push(makeSubPartDoneKey(meta.activityKey));
      }
    }
  }
  return keys;
}

describe('missionNavigation', () => {
  it('detects single-part completion via lifetime mission_done keys, sub_done keys, or daily_mod keys', () => {
    const pdpaLab = MODULE_SUBMISSIONS.safety[0];
    const safeSharing = MODULE_SUBMISSIONS.safety[1];
    const passwordLab = MODULE_SUBMISSIONS.safety[2];

    expect(
      hasCompletedSubMission(['daily_mod_2026-12-15__mod1_pdpa_lab'], pdpaLab)
    ).toBe(true);
    expect(
      hasCompletedSubMission(['mission_done_safety_pdpa'], safeSharing)
    ).toBe(true);
    expect(
      hasCompletedSubMission([makeSubPartDoneKey('mod1_password_lab')], passwordLab)
    ).toBe(true);
    expect(hasCompletedSubMission([], pdpaLab)).toBe(false);
  });

  it('requires ALL required sub-activities for multi-part missions and ignores stale partial mission_done keys', () => {
    const netiquette = findSubMissionMeta('safety', 'netiquette')!;
    const searchLab = findSubMissionMeta('safety', 'searchLab')!;
    const safetyQuiz = findSubMissionMeta('safety', 'quiz')!;
    const flowchart = findSubMissionMeta('thinking', 'flowchart')!;
    const logicLab = findSubMissionMeta('thinking', 'logicLab')!;
    const dataLab = findSubMissionMeta('showcase', 'dataLab')!;

    // Partial netiquette (1/4) + stale doneKey must NOT count as done
    const partialNetiquette = [
      'mission_done_safety_netiquette',
      'daily_mod_2026-12-16__mod1_netiquette_sc1',
    ];
    expect(hasCompletedSubMission(partialNetiquette, netiquette)).toBe(false);
    expect(getSubMissionProgress(partialNetiquette, netiquette).completed).toBe(1);
    expect(getSubMissionProgress(partialNetiquette, netiquette).total).toBe(4);
    expect(getSubMissionProgress(partialNetiquette, netiquette).missingIds).toHaveLength(3);

    // Full netiquette (4/4) -> done
    const fullNetiquette = [
      'daily_mod_2026-12-16__mod1_netiquette_sc1',
      makeSubPartDoneKey('mod1_netiquette_sc2'),
      'daily_mod_2026-12-16__mod1_netiquette_sc3',
      makeSubPartDoneKey('mod1_netiquette_sc4'),
    ];
    expect(hasCompletedSubMission(fullNetiquette, netiquette)).toBe(true);

    // SearchLab: answering 1 case must NOT mark searchLab complete
    const partialSearch = ['daily_mod_2026-12-16__mod1_search_summary_case_energy'];
    expect(hasCompletedSubMission(partialSearch, searchLab)).toBe(false);
    expect(getSubMissionProgress(partialSearch, searchLab).completed).toBe(1);
    expect(getSubMissionProgress(partialSearch, searchLab).total).toBe(3);

    // SearchLab complete only when both cross-check cases AND complex quiz pass
    const fullSearch = [
      makeSubPartDoneKey('mod1_search_summary_case_energy'),
      makeSubPartDoneKey('mod1_search_summary_case_health'),
      makeSubPartDoneKey('mod1_search_complex_quiz'),
    ];
    expect(hasCompletedSubMission(fullSearch, searchLab)).toBe(true);

    // SafetyQuiz requires main MCQ + both O-NET complex sets
    expect(
      hasCompletedSubMission([makeSubPartDoneKey('mod1_safety_quiz')], safetyQuiz)
    ).toBe(false);
    expect(
      hasCompletedSubMission(
        [
          makeSubPartDoneKey('mod1_safety_quiz'),
          makeSubPartDoneKey('mod1_safety_quiz_pdpa-safety'),
          makeSubPartDoneKey('mod1_safety_quiz_digital-citizenship'),
        ],
        safetyQuiz
      )
    ).toBe(true);

    // Flowchart requires quiz + editor + complex quiz
    expect(
      hasCompletedSubMission(
        [makeSubPartDoneKey('mod2_flowchart_quiz'), makeSubPartDoneKey('mod2_flowchart_editor')],
        flowchart
      )
    ).toBe(false);
    expect(
      hasCompletedSubMission(
        [
          makeSubPartDoneKey('mod2_flowchart_quiz'),
          makeSubPartDoneKey('mod2_flowchart_editor'),
          makeSubPartDoneKey('mod2_flowchart_complex_quiz'),
        ],
        flowchart
      )
    ).toBe(true);

    // LogicLab requires all 5 parts
    expect(
      hasCompletedSubMission([makeSubPartDoneKey('mod2_logic_checkpoint')], logicLab)
    ).toBe(false);
    expect(
      hasCompletedSubMission(
        [
          makeSubPartDoneKey('mod2_logic_binary'),
          makeSubPartDoneKey('mod2_logic_ox'),
          makeSubPartDoneKey('mod2_logic_sudoku'),
          makeSubPartDoneKey('mod2_logic_storyboard'),
          makeSubPartDoneKey('mod2_logic_checkpoint'),
        ],
        logicLab
      )
    ).toBe(true);

    // DataLab requires menu + software + quiz
    expect(
      hasCompletedSubMission([makeSubPartDoneKey('mod4_data_lab_quiz')], dataLab)
    ).toBe(false);
    expect(
      hasCompletedSubMission(
        [
          makeSubPartDoneKey('mod4_data_lab_menu'),
          makeSubPartDoneKey('mod4_data_lab_software'),
          makeSubPartDoneKey('mod4_data_lab_quiz'),
        ],
        dataLab
      )
    ).toBe(true);
  });

  it('computes module mission stats and completed map accurately', () => {
    const stats = getModuleMissionStats(
      [
        'daily_mod_2026-12-16__mod1_pdpa_lab',
        'daily_mod_2026-12-16__mod1_safe_sharing',
        'daily_mod_2026-12-16__mod1_search_summary_case_energy',
      ],
      'safety'
    );
    expect(stats.completedCount).toBe(2);
    expect(stats.totalCount).toBe(8);
    expect(stats.completedMap.pdpaLab).toBe(true);
    expect(stats.completedMap.pdpa).toBe(true);
    expect(stats.completedMap.searchLab).toBe(false);
    expect(stats.completedMap.password).toBe(false);
  });

  it('resolves sequential next sub-tab within module and jumps to next module on the last sub-tab', () => {
    const afterPdpaLab = getNextMissionStep('safety', 'pdpaLab');
    expect(afterPdpaLab.type).toBe('subTab');
    expect(afterPdpaLab.moduleKey).toBe('safety');
    expect(afterPdpaLab.subTab).toBe('pdpa');

    const afterDigitalCitizenship = getNextMissionStep('safety', 'digitalCitizenship');
    expect(afterDigitalCitizenship.type).toBe('subTab');
    expect(afterDigitalCitizenship.moduleKey).toBe('safety');
    expect(afterDigitalCitizenship.subTab).toBe('quiz');

    const afterLastSafety = getNextMissionStep('safety', 'quiz');
    expect(afterLastSafety.type).toBe('module');
    expect(afterLastSafety.moduleKey).toBe('thinking');
    expect(afterLastSafety.subTab).toBe('pillars');

    const afterReviews = getNextMissionStep('showcase', 'reviews');
    expect(afterReviews.type).toBe('subTab');
    expect(afterReviews.moduleKey).toBe('showcase');
    expect(afterReviews.subTab).toBe('dataLab');

    const afterDataLab = getNextMissionStep('showcase', 'dataLab');
    expect(afterDataLab.type).toBe('subTab');
    expect(afterDataLab.moduleKey).toBe('showcase');
    expect(afterDataLab.subTab).toBe('dailyJournal');

    const afterLastShowcase = getNextMissionStep('showcase', 'reflection');
    expect(afterLastShowcase.type).toBe('module');
    expect(afterLastShowcase.moduleKey).toBe('learningMap');
  });

  it('maps activity IDs back to their corresponding sub-mission metadata', () => {
    expect(findSubMissionByActivityId('safety', 'mod1_pdpa_lab')?.subTab).toBe('pdpaLab');
    expect(findSubMissionByActivityId('safety', 'mod1_search_summary_case_energy')?.subTab).toBe(
      'searchLab'
    );
    expect(findSubMissionByActivityId('thinking', 'mod2_algo_maze_lv2')?.subTab).toBe('puzzle');
    const musicMeta = findSubMissionByActivityId('codingLab', 'mod3_music_lab_quest_quest_bell');
    expect(musicMeta?.subTab).toBe('musicLab');
    expect(musicMeta?.partLabels?.['mod3_music_lab_quest_quest_bell']).toContain(
      'นับถอยหลังปล่อยจรวด'
    );
  });

  it('normalizes Thai grade strings cleanly without misreading room numbers', () => {
    expect(normalizeCurriculumGrade('ป.4/5')).toBe('ป.4');
    expect(normalizeCurriculumGrade('ป.5/6')).toBe('ป.5');
    expect(normalizeCurriculumGrade('ป.6/1')).toBe('ป.6');
    expect(normalizeCurriculumGrade('', 'ป.4')).toBe('ป.4');
  });

  it('locks module sub-missions strictly by cumulative grade level (ป.4 -> ป.5 -> ป.6)', () => {
    // ป.4 sees only ป.4 missions (8 total)
    expect(getModuleSubMissionsForGrade('safety', 'ป.4').map((m) => m.subTab)).toEqual([
      'pdpaLab',
      'pdpa',
      'password',
    ]);
    expect(getModuleSubMissionsForGrade('thinking', 'ป.4').map((m) => m.subTab)).toEqual([
      'pillars',
      'puzzle',
    ]);
    expect(getModuleSubMissionsForGrade('codingLab', 'ป.4').map((m) => m.subTab)).toEqual([
      'scratch',
    ]);
    expect(getModuleSubMissionsForGrade('showcase', 'ป.4').map((m) => m.subTab)).toEqual([
      'gallery',
      'dailyJournal',
    ]);
    expect(findSubMissionMeta('safety', 'searchLab', 'ป.4')).toBeUndefined();
    expect(findSubMissionMeta('codingLab', 'microbit', 'ป.4')).toBeUndefined();

    // ป.4 next step after 'password' jumps directly to thinking -> pillars
    const p4AfterPassword = getNextMissionStep('safety', 'password', 'ป.4');
    expect(p4AfterPassword.type).toBe('module');
    expect(p4AfterPassword.moduleKey).toBe('thinking');
    expect(p4AfterPassword.subTab).toBe('pillars');

    // ป.4 next step after 'dailyJournal' jumps to learningMap
    const p4AfterDailyJournal = getNextMissionStep('showcase', 'dailyJournal', 'ป.4');
    expect(p4AfterDailyJournal.type).toBe('module');
    expect(p4AfterDailyJournal.moduleKey).toBe('learningMap');

    // ป.5 sees cumulative ป.4 + ป.5 (17 total: 5 + 4 + 4 + 4), sorted ป.4 first then ป.5
    const p5Safety = getModuleSubMissionsForGrade('safety', 'ป.5');
    expect(p5Safety.map((m) => m.subTab)).toEqual([
      'pdpaLab',
      'pdpa',
      'password',
      'netiquette',
      'quiz',
    ]);
    expect(getModuleSubMissionsForGrade('thinking', 'ป.5')).toHaveLength(4);
    expect(getModuleSubMissionsForGrade('codingLab', 'ป.5')).toHaveLength(4);
    expect(getModuleSubMissionsForGrade('showcase', 'ป.5')).toHaveLength(4);
    expect(findSubMissionMeta('codingLab', 'debugLab', 'ป.5')).toBeUndefined();

    // ป.6 sees all 23 missions cumulatively (8 + 5 + 5 + 5)
    expect(getModuleSubMissionsForGrade('safety', 'ป.6')).toHaveLength(8);
    expect(getModuleSubMissionsForGrade('thinking', 'ป.6')).toHaveLength(5);
    expect(getModuleSubMissionsForGrade('codingLab', 'ป.6')).toHaveLength(5);
    expect(getModuleSubMissionsForGrade('showcase', 'ป.6')).toHaveLength(5);
  });

  it('requires cumulative prior-grade missions for ป.5 and ป.6 progress and certificates', () => {
    const onlyP4Keys = collectAllDoneKeysForGrades(['ป.4']);
    const onlyP5Keys = collectAllDoneKeysForGrades(['ป.5']);
    const p4AndP5Keys = collectAllDoneKeysForGrades(['ป.4', 'ป.5']);
    const allKeys = collectAllDoneKeysForGrades(ALL_CURRICULUM_GRADES);

    // Finishing only ป.4 = 100% for ป.4, 8/17 (47%) for ป.5, 8/23 (35%) for ป.6
    const p4SummaryWhenP4Done = computeGradeCurriculumProgress(onlyP4Keys, 'ป.4');
    expect(p4SummaryWhenP4Done.totalCompletedMissions).toBe(8);
    expect(p4SummaryWhenP4Done.totalRequiredMissions).toBe(8);
    expect(p4SummaryWhenP4Done.overallPercent).toBe(100);
    expect(p4SummaryWhenP4Done.isAllCompleted).toBe(true);

    const p5SummaryWhenOnlyP4Done = computeGradeCurriculumProgress(onlyP4Keys, 'ป.5');
    expect(p5SummaryWhenOnlyP4Done.totalCompletedMissions).toBe(8);
    expect(p5SummaryWhenOnlyP4Done.totalRequiredMissions).toBe(17);
    expect(p5SummaryWhenOnlyP4Done.overallPercent).toBe(47);
    expect(p5SummaryWhenOnlyP4Done.isAllCompleted).toBe(false);

    // Finishing only ป.5 without ป.4 MUST NOT reach 100% for ป.5
    const p5SummaryWithoutP4 = computeGradeCurriculumProgress(onlyP5Keys, 'ป.5');
    expect(p5SummaryWithoutP4.totalCompletedMissions).toBe(9);
    expect(p5SummaryWithoutP4.totalRequiredMissions).toBe(17);
    expect(p5SummaryWithoutP4.overallPercent).toBe(53);
    expect(p5SummaryWithoutP4.isAllCompleted).toBe(false);

    // Finishing ป.4 + ป.5 unlocks ป.5 certificate (17/17 = 100%) but NOT ป.6 (17/23 = 74%)
    const p5StudentCerts = computeAllGradesCertificateStatus(p4AndP5Keys, 'ป.5', false);
    expect(p5StudentCerts['ป.4'].unlocked).toBe(true);
    expect(p5StudentCerts['ป.5'].unlocked).toBe(true);
    expect(p5StudentCerts['ป.5'].percent).toBe(100);
    expect(p5StudentCerts['ป.6'].unlocked).toBe(false);
    expect(p5StudentCerts['ป.6'].isGradeLockedOut).toBe(true);

    // ป.4 student cannot unlock ป.5 / ป.6 tracks even with extra keys
    const p4StudentCerts = computeAllGradesCertificateStatus(allKeys, 'ป.4', false);
    expect(p4StudentCerts['ป.4'].unlocked).toBe(true);
    expect(p4StudentCerts['ป.5'].unlocked).toBe(false);
    expect(p4StudentCerts['ป.5'].isGradeLockedOut).toBe(true);
    expect(p4StudentCerts['ป.6'].unlocked).toBe(false);
    expect(p4StudentCerts['ป.6'].isGradeLockedOut).toBe(true);

    // ป.6 student requires all 23 missions (ป.4 + ป.5 + ป.6) to unlock Master ป.6 certificate
    const p6PartialCerts = computeAllGradesCertificateStatus(p4AndP5Keys, 'ป.6', false);
    expect(p6PartialCerts['ป.6'].unlocked).toBe(false);
    expect(p6PartialCerts['ป.6'].completedMissions).toBe(17);
    expect(p6PartialCerts['ป.6'].requiredMissions).toBe(23);
    expect(p6PartialCerts['ป.6'].percent).toBe(74);

    const p6FullCerts = computeAllGradesCertificateStatus(allKeys, 'ป.6', false);
    expect(p6FullCerts['ป.4'].unlocked).toBe(true);
    expect(p6FullCerts['ป.5'].unlocked).toBe(true);
    expect(p6FullCerts['ป.6'].unlocked).toBe(true);
    expect(p6FullCerts['ป.6'].percent).toBe(100);

    // Teacher Admin can preview/print all tracks regardless of activity state
    const teacherCerts = computeAllGradesCertificateStatus([], 'ป.4', true);
    expect(teacherCerts['ป.4'].unlocked).toBe(true);
    expect(teacherCerts['ป.5'].unlocked).toBe(true);
    expect(teacherCerts['ป.6'].unlocked).toBe(true);
  });
});

