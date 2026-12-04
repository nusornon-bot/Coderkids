export interface LabShowcaseDraft {
  title: string;
  tool: 'Scratch' | 'Micro:bit' | 'Scratch & Micro:bit';
  toolLabel: string;
  description: string;
  codeHighlights: string;
  reflectionNote: string;
  tags: string[];
  sourceModule: 'kidsAILab' | 'juniorPlayground' | 'scratch' | 'microbit' | 'flowchart';
  projectUrl?: string;
}

function trimSafe(text: string, maxLen: number): string {
  const clean = (text || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 3)).trim()}...`;
}

export function buildKidsAILabDraft(params: {
  missionTitle: string;
  accuracyPercent: number;
  classNames: string[];
  totalSamples: number;
  classifierMode: string;
}): LabShowcaseDraft {
  const classesStr = params.classNames.filter(Boolean).join(', ') || 'หลายหมวดหมู่';
  return {
    title: trimSafe(`โมเดล AI จำแนกภาพ: ${params.missionTitle}`, 120),
    tool: 'Scratch & Micro:bit',
    toolLabel: 'Kids AI Lab (Machine Learning)',
    description: trimSafe(
      `ฝึกสอนโมเดล Machine Learning (${params.classifierMode}) ด้วยข้อมูลตัวอย่าง ${params.totalSamples} ภาพ เพื่อจำแนก ${classesStr} ได้ความแม่นยำ ${Math.round(params.accuracyPercent)}%`,
      400
    ),
    codeHighlights: trimSafe(
      `[Kids ML Engine]\nMission: ${params.missionTitle}\nClasses: ${classesStr}\nSamples: ${params.totalSamples} images\nAccuracy: ${Math.round(params.accuracyPercent)}%`,
      500
    ),
    reflectionNote:
      'ได้เรียนรู้ว่าคุณภาพและความหลากหลายของข้อมูลฝึกสอน (Training Data) ส่งผลโดยตรงต่อความแม่นยำของ AI',
    tags: ['AI', 'Machine Learning', 'Kids AI Lab'],
    sourceModule: 'kidsAILab',
  };
}

export function buildPythonPlaygroundDraft(params: {
  title: string;
  lang: 'python' | 'javascript';
  code: string;
  output?: string;
}): LabShowcaseDraft {
  const langLabel = params.lang === 'python' ? 'Python' : 'Micro:bit JS';
  return {
    title: trimSafe(params.title || `ผลงานโค้ด ${langLabel}`, 120),
    tool: params.lang === 'javascript' ? 'Micro:bit' : 'Scratch',
    toolLabel: `Junior Code Playground (${langLabel})`,
    description: trimSafe(
      `เขียนและทดสอบโปรแกรมด้วยภาษา ${langLabel} ในห้องปฏิบัติการ Junior Code Playground${
        params.output ? ` — ผลลัพธ์: ${params.output.split('\n')[0]}` : ''
      }`,
      400
    ),
    codeHighlights: trimSafe(params.code, 600),
    reflectionNote: `ได้ฝึกเขียนโค้ดภาษา ${langLabel} ตรวจหาบั๊ก และตรวจสอบผลลัพธ์การทำงานทีละบรรทัด`,
    tags: [langLabel, 'Coding', 'Junior Playground'],
    sourceModule: 'juniorPlayground',
  };
}

export function buildScratchDraft(params: {
  workspaceTitle?: string;
  blockNames: string[];
  exportedPython?: string;
}): LabShowcaseDraft {
  const blockCount = params.blockNames.length;
  const previewBlocks = params.blockNames.slice(0, 8).join(' -> ');
  return {
    title: trimSafe(params.workspaceTitle || `โปรแกรม Scratch (${blockCount} บล็อก)`, 120),
    tool: 'Scratch',
    toolLabel: 'Scratch Studio',
    description: trimSafe(
      `สร้างสคริปต์บล็อกโค้ด Scratch จำนวน ${blockCount} คำสั่ง (${previewBlocks}${blockCount > 8 ? ' ...' : ''})`,
      400
    ),
    codeHighlights: trimSafe(
      params.exportedPython || params.blockNames.map((b, i) => `${i + 1}. ${b}`).join('\n'),
      600
    ),
    reflectionNote: 'ได้ฝึกเรียงลำดับคำสั่ง ลูปทำซ้ำ และกำหนดพิกัดการเคลื่อนที่ของตัวละครใน Scratch Studio',
    tags: ['Scratch', 'Blocks', 'Algorithm'],
    sourceModule: 'scratch',
  };
}

export function buildMicrobitDraft(params: {
  presetName: string;
  summary: string;
  rawCode: string;
}): LabShowcaseDraft {
  return {
    title: trimSafe(`โครงงาน Micro:bit: ${params.presetName}`, 120),
    tool: 'Micro:bit',
    toolLabel: 'Micro:bit V2 Simulator',
    description: trimSafe(
      params.summary || `จำลองการทำงานและต่อวงจรบอร์ด Micro:bit V2 (${params.presetName})`,
      400
    ),
    codeHighlights: trimSafe(params.rawCode, 600),
    reflectionNote: 'ได้เรียนรู้หลักการรับข้อมูล Input จากเซ็นเซอร์ ประมวลผล และแสดงผล Output บนหลอด LED 5x5',
    tags: ['Micro:bit', 'IoT', 'Hardware'],
    sourceModule: 'microbit',
  };
}

export function buildFlowchartDraft(params: {
  title: string;
  nodeCount: number;
  pythonPreview: string;
}): LabShowcaseDraft {
  return {
    title: trimSafe(`ผังงานอัลกอริทึม: ${params.title || 'งานออกแบบของฉัน'}`, 120),
    tool: 'Scratch',
    toolLabel: 'Flowchart Lab',
    description: trimSafe(
      `ออกแบบผังงาน Flowchart ด้วยตนเองจำนวน ${params.nodeCount} สัญลักษณ์ พร้อมจำลองการทำงานทีละขั้นตอน`,
      400
    ),
    codeHighlights: trimSafe(params.pythonPreview, 600),
    reflectionNote: 'ได้ฝึกใช้สัญลักษณ์ผังงาน (Terminator, Process, Decision) วางแผนแก้ปัญหาก่อนเขียนโค้ดจริง',
    tags: ['Flowchart', 'Algorithm', 'Thinking'],
    sourceModule: 'flowchart',
  };
}
