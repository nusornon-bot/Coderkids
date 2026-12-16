import { describe, expect, it } from 'vitest';
import {
  findSubMissionByActivityId,
  getModuleMissionStats,
  getNextMissionStep,
  hasCompletedSubMission,
  MODULE_SUBMISSIONS,
} from '../missionNavigation.ts';

describe('missionNavigation', () => {
  it('detects completion via both lifetime mission_done keys and date-scoped daily_mod keys', () => {
    const pdpaLab = MODULE_SUBMISSIONS.safety[0];
    const safeSharing = MODULE_SUBMISSIONS.safety[1];
    const netiquette = MODULE_SUBMISSIONS.safety[3];

    expect(
      hasCompletedSubMission(['daily_mod_2026-12-15__mod1_pdpa_lab'], pdpaLab)
    ).toBe(true);
    expect(
      hasCompletedSubMission(['mission_done_safety_pdpa'], safeSharing)
    ).toBe(true);
    expect(
      hasCompletedSubMission(['daily_mod_2026-12-16__mod1_netiquette_case_1'], netiquette)
    ).toBe(true);
    expect(hasCompletedSubMission([], pdpaLab)).toBe(false);
  });

  it('computes module mission stats and completed map accurately', () => {
    const stats = getModuleMissionStats(
      [
        'daily_mod_2026-12-16__mod1_pdpa_lab',
        'daily_mod_2026-12-16__mod1_safe_sharing',
      ],
      'safety'
    );
    expect(stats.completedCount).toBe(2);
    expect(stats.totalCount).toBe(8);
    expect(stats.completedMap.pdpaLab).toBe(true);
    expect(stats.completedMap.pdpa).toBe(true);
    expect(stats.completedMap.password).toBe(false);
  });

  it('resolves sequential next sub-tab within module and jumps to next module on the last sub-tab', () => {
    const afterPdpaLab = getNextMissionStep('safety', 'pdpaLab');
    expect(afterPdpaLab.type).toBe('subTab');
    expect(afterPdpaLab.moduleKey).toBe('safety');
    expect(afterPdpaLab.subTab).toBe('pdpa');

    const afterLastSafety = getNextMissionStep('safety', 'digitalCitizenship');
    expect(afterLastSafety.type).toBe('module');
    expect(afterLastSafety.moduleKey).toBe('thinking');
    expect(afterLastSafety.subTab).toBe('pillars');

    const afterLastShowcase = getNextMissionStep('showcase', 'dataLab');
    expect(afterLastShowcase.type).toBe('module');
    expect(afterLastShowcase.moduleKey).toBe('learningMap');
  });

  it('maps activity IDs back to their corresponding sub-mission metadata', () => {
    expect(findSubMissionByActivityId('safety', 'mod1_pdpa_lab')?.subTab).toBe('pdpaLab');
    expect(findSubMissionByActivityId('thinking', 'mod2_algo_maze_lv2')?.subTab).toBe('puzzle');
    expect(findSubMissionByActivityId('codingLab', 'mod3_music_lab_quest_1')?.subTab).toBe('musicLab');
  });
});
