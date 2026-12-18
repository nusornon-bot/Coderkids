import { describe, expect, it } from 'vitest';
import {
  findSubMissionByActivityId,
  findSubMissionMeta,
  getModuleMissionStats,
  getNextMissionStep,
  getSubMissionProgress,
  hasCompletedSubMission,
  makeSubPartDoneKey,
  MODULE_SUBMISSIONS,
} from '../missionNavigation.ts';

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
});
