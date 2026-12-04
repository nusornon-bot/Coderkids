export interface MistakeBankEntry {
  questionId: number;
  indicator: string;
  category: string;
  setId?: string;
  wrongCount: number;
  correctStreak: number;
  mastered: boolean;
  lastWrongAt: string;
  masteredAt?: string;
  source: 'examArena' | 'mockExam' | 'onetBattle';
}

export interface IndicatorMasteryItem {
  indicator: string;
  attempted: number;
  wrongEntries: number;
  pendingMistakes: number;
  masteredMistakes: number;
  remedialLab: RemedialLabRoute;
}

export interface RemedialLabRoute {
  moduleKey: string;
  subSection?: string;
  labLabel: string;
}

export interface ExamAnswerRecord {
  questionId: number;
  indicator: string;
  category: string;
  isCorrect: boolean;
  setId?: string;
}

const MISTAKE_BANK_STORAGE_KEY = 'coderkids_onet_mistake_bank_v1';

function normalizeStudentKey(studentKey?: string): string {
  const clean = (studentKey || 'default_student').trim().toLowerCase();
  return clean || 'default_student';
}

export function getIndicatorRemedialLab(indicator: string): RemedialLabRoute {
  const ind = (indicator || '').trim();
  if (ind.includes('4/1') || ind.includes('5/1') || ind.includes('6/1')) {
    if (ind.includes('5/1')) {
      return {
        moduleKey: 'thinking',
        subSection: 'flowchart',
        labLabel: 'ห้องแล็บผังงาน Flowchart & เงื่อนไข',
      };
    }
    return {
      moduleKey: 'thinking',
      subSection: 'logicLab',
      labLabel: 'ห้องแล็บเหตุผลเชิงตรรกะ & อัลกอริทึม',
    };
  }
  if (ind.includes('4/2') || ind.includes('5/2') || ind.includes('6/2')) {
    if (ind.includes('5/2') || ind.includes('6/2')) {
      return {
        moduleKey: 'codingLab',
        subSection: 'debugLab',
        labLabel: 'ห้องแล็บฝึกแก้บั๊กโค้ด (Debug Lab)',
      };
    }
    return {
      moduleKey: 'codingLab',
      subSection: 'scratch',
      labLabel: 'ห้องเขียนโค้ด Scratch Studio',
    };
  }
  if (ind.includes('4/3') || ind.includes('5/3') || ind.includes('6/3')) {
    return {
      moduleKey: 'safety',
      subSection: 'searchLab',
      labLabel: 'ห้องปฏิบัติการสืบค้นข้อมูล & ประเมินความน่าเชื่อถือ',
    };
  }
  if (ind.includes('4/4') || ind.includes('5/4')) {
    return {
      moduleKey: 'showcase',
      subSection: 'dataLab',
      labLabel: 'ห้องประมวลผลข้อมูล & แผนภูมิ',
    };
  }
  if (ind.includes('4/5') || ind.includes('5/5') || ind.includes('6/4')) {
    return {
      moduleKey: 'safety',
      subSection: 'pdpaLab',
      labLabel: 'ห้องแล็บความปลอดภัยไซเบอร์ & PDPA',
    };
  }
  return {
    moduleKey: 'thinking',
    subSection: 'pillars',
    labLabel: 'ห้องเรียน 4 เสาหลักการคิดเชิงคำนวณ',
  };
}

function readAllBanks(): Record<string, Record<number, MistakeBankEntry>> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(MISTAKE_BANK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
    return {};
  } catch {
    return {};
  }
}

function writeAllBanks(all: Record<string, Record<number, MistakeBankEntry>>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MISTAKE_BANK_STORAGE_KEY, JSON.stringify(all));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('coderkids:onet-mistake-bank-updated'));
    }
  } catch {}
}

export function loadMistakeBank(studentKey?: string): MistakeBankEntry[] {
  const key = normalizeStudentKey(studentKey);
  const all = readAllBanks();
  const map = all[key] || {};
  return Object.values(map).sort((a, b) => {
    if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
    return b.wrongCount - a.wrongCount;
  });
}

export function recordExamOutcomeInMistakeBank(params: {
  studentKey?: string;
  answers: ExamAnswerRecord[];
  source: 'examArena' | 'mockExam' | 'onetBattle';
  nowIso?: string;
}): MistakeBankEntry[] {
  const key = normalizeStudentKey(params.studentKey);
  const all = readAllBanks();
  const currentMap: Record<number, MistakeBankEntry> = { ...(all[key] || {}) };
  const timestamp = params.nowIso || new Date().toISOString();

  for (const ans of params.answers) {
    if (!Number.isFinite(ans.questionId)) continue;
    const prev = currentMap[ans.questionId];

    if (!ans.isCorrect) {
      currentMap[ans.questionId] = {
        questionId: ans.questionId,
        indicator: ans.indicator || prev?.indicator || 'ว 4.2 ป.6/1',
        category: ans.category || prev?.category || 'thinking',
        setId: ans.setId || prev?.setId,
        wrongCount: (prev?.wrongCount || 0) + 1,
        correctStreak: 0,
        mastered: false,
        lastWrongAt: timestamp,
        source: params.source,
      };
    } else if (prev) {
      const nextStreak = (prev.correctStreak || 0) + 1;
      currentMap[ans.questionId] = {
        ...prev,
        correctStreak: nextStreak,
        mastered: true,
        masteredAt: timestamp,
      };
    }
  }

  all[key] = currentMap;
  writeAllBanks(all);
  return loadMistakeBank(params.studentKey);
}

export function getPendingMistakeQuestionIds(studentKey?: string): number[] {
  return loadMistakeBank(studentKey)
    .filter((entry) => !entry.mastered)
    .map((entry) => entry.questionId);
}

export function getMistakeBankSummary(studentKey?: string): {
  totalTracked: number;
  pendingCount: number;
  masteredCount: number;
  topWeakIndicator: IndicatorMasteryItem | null;
  byIndicator: IndicatorMasteryItem[];
} {
  const entries = loadMistakeBank(studentKey);
  const grouped = new Map<string, MistakeBankEntry[]>();

  for (const entry of entries) {
    const ind = entry.indicator || 'ว 4.2 ป.6/1';
    const arr = grouped.get(ind) || [];
    arr.push(entry);
    grouped.set(ind, arr);
  }

  const byIndicator: IndicatorMasteryItem[] = Array.from(grouped.entries())
    .map(([indicator, list]) => {
      const pendingMistakes = list.filter((e) => !e.mastered).length;
      const masteredMistakes = list.filter((e) => e.mastered).length;
      return {
        indicator,
        attempted: list.length,
        wrongEntries: list.reduce((acc, e) => acc + e.wrongCount, 0),
        pendingMistakes,
        masteredMistakes,
        remedialLab: getIndicatorRemedialLab(indicator),
      };
    })
    .sort((a, b) => b.pendingMistakes - a.pendingMistakes || b.wrongEntries - a.wrongEntries);

  const pendingCount = entries.filter((e) => !e.mastered).length;
  const masteredCount = entries.filter((e) => e.mastered).length;

  return {
    totalTracked: entries.length,
    pendingCount,
    masteredCount,
    topWeakIndicator: byIndicator.find((item) => item.pendingMistakes > 0) || byIndicator[0] || null,
    byIndicator,
  };
}

export function buildMockOnetExamQuestions<T extends { id: number; indicator: string }>(
  allQuestions: readonly T[],
  targetCount = 30
): T[] {
  const uniqueMap = new Map<number, T>();
  for (const q of allQuestions) {
    if (q && typeof q.id === 'number' && !uniqueMap.has(q.id)) {
      uniqueMap.set(q.id, q);
    }
  }
  const pool = Array.from(uniqueMap.values());
  if (pool.length <= targetCount) return pool;

  const shuffleCopy = <U,>(items: U[]): U[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Weighted blueprint buckets matching O-NET focus indicators
  const buckets: Array<{ match: (ind: string) => boolean; quota: number }> = [
    { match: (ind) => ind.includes('ป.4/1'), quota: 6 },
    { match: (ind) => ind.includes('ป.6/1'), quota: 7 },
    { match: (ind) => ind.includes('ป.6/4'), quota: 6 },
    { match: (ind) => ind.includes('ป.6/2') || ind.includes('ป.5/2') || ind.includes('ป.4/2'), quota: 5 },
    { match: (ind) => ind.includes('ป.6/3') || ind.includes('ป.5/3') || ind.includes('ป.4/3'), quota: 3 },
    { match: () => true, quota: 3 },
  ];

  const pickedIds = new Set<number>();
  const selected: T[] = [];

  for (const bucket of buckets) {
    const candidates = shuffleCopy(
      pool.filter((q) => !pickedIds.has(q.id) && bucket.match(q.indicator || ''))
    );
    for (const q of candidates.slice(0, bucket.quota)) {
      if (selected.length >= targetCount) break;
      pickedIds.add(q.id);
      selected.push(q);
    }
  }

  if (selected.length < targetCount) {
    const remaining = shuffleCopy(pool.filter((q) => !pickedIds.has(q.id)));
    for (const q of remaining) {
      if (selected.length >= targetCount) break;
      pickedIds.add(q.id);
      selected.push(q);
    }
  }

  return shuffleCopy(selected);
}
