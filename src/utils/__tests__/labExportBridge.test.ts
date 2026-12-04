import { describe, expect, it } from 'vitest';
import {
  buildFlowchartDraft,
  buildKidsAILabDraft,
  buildMicrobitDraft,
  buildPythonPlaygroundDraft,
  buildScratchDraft,
} from '../labExportBridge.ts';
import { buildParentSummaryDigest, formatParentSummaryForLine } from '../parentSummaryDigest.ts';
import { DEFAULT_PROFILE } from '../../data/learningData.ts';

describe('labExportBridge & parentSummaryDigest', () => {
  it('builds valid showcase drafts from lab outputs', () => {
    const aiDraft = buildKidsAILabDraft({
      missionTitle: 'คัดแยกขยะรีไซเคิล',
      accuracyPercent: 92,
      classNames: ['ขยะพลาสติก', 'ขยะกระดาษ'],
      totalSamples: 12,
      classifierMode: 'Linear',
    });
    expect(aiDraft.title).toContain('คัดแยกขยะรีไซเคิล');
    expect(aiDraft.description).toContain('92%');

    const pyDraft = buildPythonPlaygroundDraft({
      title: 'สูตรคูณ Python',
      lang: 'python',
      code: 'print(2 * 3)',
      output: '6',
    });
    expect(pyDraft.tool).toBe('Scratch');
    expect(pyDraft.codeHighlights).toBe('print(2 * 3)');

    const scDraft = buildScratchDraft({ blockNames: ['เมื่อคลิกธงเขียว', 'เดิน 10 ก้าว'] });
    expect(scDraft.description).toContain('2 คำสั่ง');

    const mbDraft = buildMicrobitDraft({
      presetName: 'หัวใจเต้น',
      summary: 'แสดงหัวใจ 5x5 LED',
      rawCode: 'basic.showIcon(IconNames.Heart)',
    });
    expect(mbDraft.tool).toBe('Micro:bit');

    const fcDraft = buildFlowchartDraft({
      title: 'คำนวณเกรด',
      nodeCount: 5,
      pythonPreview: 'if score >= 50: pass',
    });
    expect(fcDraft.description).toContain('5 สัญลักษณ์');
  });

  it('builds parent summary digest and LINE export text from real learner state', () => {
    const digest = buildParentSummaryDigest({
      profile: { ...DEFAULT_PROFILE, name: 'ด.ช. ภูมิใจ เรียนดี', grade: 'ป.6/1', streakDays: 5 },
      points: 350,
      moduleProgress: { safety: true, thinking: true, codingLab: false, showcase: false },
      transactions: [
        { id: 't1', description: 'PDPA', amount: 40, type: 'earn', timestamp: 'วันนี้', category: 'safety' },
        { id: 't2', description: 'Logic', amount: 50, type: 'earn', timestamp: 'วันนี้', category: 'thinking' },
      ],
      mistakeEntries: [],
    });

    expect(digest.completedModulesCount).toBe(2);
    expect(digest.domains).toHaveLength(4);
    const lineText = formatParentSummaryForLine(digest);
    expect(lineText).toContain('ด.ช. ภูมิใจ เรียนดี');
    expect(lineText).toContain('2/4 โมดูล');
  });
});
