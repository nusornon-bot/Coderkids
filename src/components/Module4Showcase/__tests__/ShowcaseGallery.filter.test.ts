import { describe, expect, it } from 'vitest';
import {
  collectShowcaseTags,
  filterShowcaseProjects,
  matchesShowcaseCategory,
  matchesShowcaseTags,
  normalizeShowcaseTag,
} from '../ShowcaseGallery.tsx';
import { INITIAL_SHOWCASE_PROJECTS } from '../../../data/learningData.ts';
import { ShowcaseProject } from '../../../types/index.ts';

const baseProject: ShowcaseProject = {
  id: 'test_proj',
  studentName: 'ด.ช. ทดสอบ โค้ดดิ้ง',
  grade: 'ป.6/1',
  title: 'โครงงานทดสอบ',
  description: 'รายละเอียดโครงงาน',
  tool: 'Scratch',
  thumbnailUrl: '/assets/aistudio/hero_showcase.png',
  likes: 0,
  tags: [],
  codeHighlights: '',
  reflectionNote: '',
};

describe('ShowcaseGallery category filter (matchesShowcaseCategory)', () => {
  it('matches all projects when category is "all"', () => {
    INITIAL_SHOWCASE_PROJECTS.forEach((proj) => {
      expect(matchesShowcaseCategory(proj, 'all')).toBe(true);
    });
  });

  it('matches Scratch and combined Scratch & Micro:bit projects for "scratch"', () => {
    const scratchProj: ShowcaseProject = { ...baseProject, tool: 'Scratch', title: 'เกมเขาวงกต' };
    const comboProj: ShowcaseProject = { ...baseProject, tool: 'Scratch & Micro:bit', title: 'จอยเกม' };
    const pythonProj: ShowcaseProject = { ...baseProject, tool: 'Python', title: 'เครื่องคิดเลข' };

    expect(matchesShowcaseCategory(scratchProj, 'scratch')).toBe(true);
    expect(matchesShowcaseCategory(comboProj, 'scratch')).toBe(true);
    expect(matchesShowcaseCategory(pythonProj, 'scratch')).toBe(false);
  });

  it('matches Micro:bit and combined Scratch & Micro:bit projects for "micro:bit"', () => {
    const microbitProj: ShowcaseProject = { ...baseProject, tool: 'Micro:bit', title: 'นาฬิกาจับเวลา' };
    const comboProj: ShowcaseProject = { ...baseProject, tool: 'Scratch & Micro:bit', title: 'จอยเกม' };
    const scratchOnlyProj: ShowcaseProject = { ...baseProject, tool: 'Scratch', title: 'นิทาน' };

    expect(matchesShowcaseCategory(microbitProj, 'micro:bit')).toBe(true);
    expect(matchesShowcaseCategory(comboProj, 'micro:bit')).toBe(true);
    expect(matchesShowcaseCategory(scratchOnlyProj, 'micro:bit')).toBe(false);
  });

  it('matches explicit Python tool, Python category, and Python Playground exports for "python"', () => {
    const pythonProj: ShowcaseProject = { ...baseProject, tool: 'Python', category: 'Python', title: 'ระบบสถิติ' };
    const playgroundExportProj: ShowcaseProject = {
      ...baseProject,
      tool: 'Scratch',
      tags: ['Python', 'Coding', 'Junior Playground'],
      title: 'สูตรคูณ Python',
    };
    const scratchGameProj: ShowcaseProject = {
      ...baseProject,
      tool: 'Scratch',
      title: 'เกมเก็บขยะ',
      tags: ['Game', 'Loop'],
    };

    expect(matchesShowcaseCategory(pythonProj, 'python')).toBe(true);
    expect(matchesShowcaseCategory(playgroundExportProj, 'python')).toBe(true);
    expect(matchesShowcaseCategory(scratchGameProj, 'python')).toBe(false);
  });

  it('matches explicit IoT tool, IoT/sensor tags, and smart sensor hardware descriptions for "iot"', () => {
    const iotProj: ShowcaseProject = { ...baseProject, tool: 'IoT', category: 'IoT', title: 'รดน้ำต้นไม้อัตโนมัติ' };
    const sensorMicrobitProj: ShowcaseProject = {
      ...baseProject,
      tool: 'Micro:bit',
      title: 'ระบบแจ้งเตือนความร้อน',
      tags: ['IoT Sensor', 'Smart School'],
    };
    const plainScratchProj: ShowcaseProject = {
      ...baseProject,
      tool: 'Scratch',
      title: 'นิทานออมเงิน',
      description: 'เกมตอบคำถามเรื่องการออม',
      tags: ['Animation', 'Broadcast'],
    };

    expect(matchesShowcaseCategory(iotProj, 'iot')).toBe(true);
    expect(matchesShowcaseCategory(sensorMicrobitProj, 'iot')).toBe(true);
    expect(matchesShowcaseCategory(plainScratchProj, 'iot')).toBe(false);
  });

  it('has at least one matching initial showcase project in every category', () => {
    expect(INITIAL_SHOWCASE_PROJECTS.some((p) => matchesShowcaseCategory(p, 'scratch'))).toBe(true);
    expect(INITIAL_SHOWCASE_PROJECTS.some((p) => matchesShowcaseCategory(p, 'micro:bit'))).toBe(true);
    expect(INITIAL_SHOWCASE_PROJECTS.some((p) => matchesShowcaseCategory(p, 'python'))).toBe(true);
    expect(INITIAL_SHOWCASE_PROJECTS.some((p) => matchesShowcaseCategory(p, 'iot'))).toBe(true);
  });
});

describe('ShowcaseGallery tag & combined filtering', () => {
  it('normalizes tags by stripping leading # and trimming spaces', () => {
    expect(normalizeShowcaseTag('  ##Game   Design  ')).toBe('Game Design');
    expect(normalizeShowcaseTag('#AI')).toBe('AI');
    expect(normalizeShowcaseTag('   ')).toBe('');
  });

  it('collects unique tags sorted by frequency and deduplicated case-insensitively', () => {
    const sample: ShowcaseProject[] = [
      { ...baseProject, id: 'p1', tags: ['#AI', 'Game Design', 'ai'] },
      { ...baseProject, id: 'p2', tags: ['AI', 'Cyber Security'] },
      { ...baseProject, id: 'p3', tags: ['Game Design', 'IoT Sensor'] },
    ];
    const tags = collectShowcaseTags(sample);
    expect(tags.slice(0, 2)).toEqual([
      { key: 'ai', tag: 'AI', count: 2 },
      { key: 'game design', tag: 'Game Design', count: 2 },
    ]);
    expect(tags.map((t) => t.key)).toEqual(['ai', 'game design', 'cyber security', 'iot sensor']);
  });

  it('matches projects against selected tags case-insensitively (with or without #)', () => {
    const proj: ShowcaseProject = {
      ...baseProject,
      tags: ['#Cyber Security', 'Algorithm'],
    };
    expect(matchesShowcaseTags(proj, [])).toBe(true);
    expect(matchesShowcaseTags(proj, ['cyber security'])).toBe(true);
    expect(matchesShowcaseTags(proj, ['#Algorithm'])).toBe(true);
    expect(matchesShowcaseTags(proj, ['IoT Sensor', 'algorithm'])).toBe(true);
    expect(matchesShowcaseTags(proj, ['IoT Sensor'])).toBe(false);
  });

  it('combines category, stage, tags, and search query cleanly in filterShowcaseProjects', () => {
    const p1: ShowcaseProject = {
      ...baseProject,
      id: 'p1',
      title: 'เกมพิทักษ์รหัสผ่าน',
      tool: 'Scratch',
      stage: 'final',
      tags: ['Cyber Security', 'Game Design'],
    };
    const p2: ShowcaseProject = {
      ...baseProject,
      id: 'p2',
      title: 'สถานีวัดอุณหภูมิอัจฉริยะ',
      tool: 'Micro:bit',
      stage: 'review',
      tags: ['IoT Sensor', 'Smart School'],
    };
    const p3: ShowcaseProject = {
      ...baseProject,
      id: 'p3',
      title: 'นิทานไซเบอร์',
      tool: 'Scratch',
      stage: 'draft',
      tags: ['Cyber Security', 'Interactive Story'],
    };

    const all = [p1, p2, p3];

    expect(
      filterShowcaseProjects(all, { category: 'scratch', selectedTags: ['cyber security'] }).map((p) => p.id)
    ).toEqual(['p1', 'p3']);

    expect(
      filterShowcaseProjects(all, {
        category: 'scratch',
        stage: 'final',
        selectedTags: ['cyber security'],
      }).map((p) => p.id)
    ).toEqual(['p1']);

    expect(
      filterShowcaseProjects(all, { searchQuery: '#Smart School' }).map((p) => p.id)
    ).toEqual(['p2']);
  });
});
