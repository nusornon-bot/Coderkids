import { describe, expect, it } from 'vitest';
import { matchesShowcaseCategory } from '../ShowcaseGallery.tsx';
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
