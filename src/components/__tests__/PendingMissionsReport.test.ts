import { describe, expect, it } from 'vitest';
import { buildAllModulesMissionReport } from '../PendingMissionsReport.tsx';
import { makeSubPartDoneKey, MODULE_SUBMISSIONS } from '../../utils/missionNavigation.ts';

describe('PendingMissionsReport (buildAllModulesMissionReport)', () => {
  it('reports all sub-missions across all 4 modules as not_started when claimedActivities is empty', () => {
    const report = buildAllModulesMissionReport([]);
    const expectedTotal =
      MODULE_SUBMISSIONS.safety.length +
      MODULE_SUBMISSIONS.thinking.length +
      MODULE_SUBMISSIONS.codingLab.length +
      MODULE_SUBMISSIONS.showcase.length;

    expect(report.groups).toHaveLength(4);
    expect(report.totalSubMissions).toBe(expectedTotal);
    expect(report.totalCompleted).toBe(0);
    expect(report.totalPending).toBe(expectedTotal);
    expect(report.overallPercent).toBe(0);

    report.groups.forEach((group) => {
      expect(group.completedCount).toBe(0);
      expect(group.pendingCount).toBe(group.totalCount);
      group.items.forEach((item) => {
        expect(item.status).toBe('not_started');
      });
    });
  });

  it('distinguishes completed single-part missions and partially completed multi-part missions', () => {
    const claimed = [
      makeSubPartDoneKey('mod1_pdpa_lab'),
      makeSubPartDoneKey('mod1_safety_quiz'), // 1 of 3 parts inside safety/quiz
      makeSubPartDoneKey('mod3_music_lab_quest_quest_bell'), // 1 of 4 parts inside codingLab/musicLab
    ];

    const report = buildAllModulesMissionReport(claimed);
    const safetyGroup = report.groups.find((g) => g.moduleKey === 'safety')!;
    const codingGroup = report.groups.find((g) => g.moduleKey === 'codingLab')!;

    const pdpaItem = safetyGroup.items.find((i) => i.meta.subTab === 'pdpaLab')!;
    expect(pdpaItem.status).toBe('completed');

    const quizItem = safetyGroup.items.find((i) => i.meta.subTab === 'quiz')!;
    expect(quizItem.status).toBe('in_progress');
    expect(quizItem.progress.completed).toBe(1);
    expect(quizItem.progress.total).toBe(3);
    expect(quizItem.progress.missingLabels).toHaveLength(2);

    const musicItem = codingGroup.items.find((i) => i.meta.subTab === 'musicLab')!;
    expect(musicItem.status).toBe('in_progress');
    expect(musicItem.progress.completed).toBe(1);
    expect(musicItem.progress.total).toBe(4);
    expect(musicItem.progress.missingLabels).not.toContain('ภารกิจ 1: นับถอยหลังปล่อยจรวด');
  });

  it('marks a module as 100% completed when all required activities are claimed', () => {
    const allShowcaseKeys = MODULE_SUBMISSIONS.showcase.flatMap((meta) =>
      meta.requiredActivityIds?.length
        ? meta.requiredActivityIds.map((id) => makeSubPartDoneKey(id))
        : [makeSubPartDoneKey(meta.activityKey)]
    );

    const report = buildAllModulesMissionReport(allShowcaseKeys);
    const showcaseGroup = report.groups.find((g) => g.moduleKey === 'showcase')!;
    expect(showcaseGroup.completedCount).toBe(showcaseGroup.totalCount);
    expect(showcaseGroup.pendingCount).toBe(0);
    expect(showcaseGroup.percent).toBe(100);
  });
});
