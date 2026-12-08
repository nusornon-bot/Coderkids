import {
  isCloudFirestoreReadyForUser,
  listExamHistoryFromFirestore,
  saveExamAttemptToFirestore,
} from '../services/firestoreService.ts';

export type ExamAttemptMode = 'mock_onet' | 'exam_arena';

export interface LocalExamAttemptRecord {
  id: string;
  examMode: ExamAttemptMode;
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  tabSwitchCount: number;
  weakestIndicator: string;
  indicatorSummary: string[];
  createdAtMs: number;
  dateLabel: string;
}

export const EXAM_HISTORY_STORAGE_KEY = 'coderkids_exam_history_v1';
export const EXAM_HISTORY_UPDATED_EVENT = 'coderkids-exam-history-updated';
const MAX_LOCAL_ATTEMPTS = 40;

function formatThaiDateLabel(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'ล่าสุด';
  }
}

export function loadExamHistory(): LocalExamAttemptRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(EXAM_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is LocalExamAttemptRecord => Boolean(x && typeof x.id === 'string'))
      .sort((a, b) => a.createdAtMs - b.createdAtMs)
      .slice(-MAX_LOCAL_ATTEMPTS);
  } catch {
    return [];
  }
}

function saveExamHistoryLocal(list: LocalExamAttemptRecord[]): void {
  try {
    const trimmed = [...list].sort((a, b) => a.createdAtMs - b.createdAtMs).slice(-MAX_LOCAL_ATTEMPTS);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EXAM_HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EXAM_HISTORY_UPDATED_EVENT, { detail: trimmed }));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function recordExamAttempt(params: {
  examMode: ExamAttemptMode;
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  tabSwitchCount: number;
  weakestIndicator: string;
  indicatorSummary?: string[];
  nowMs?: number;
}): Promise<LocalExamAttemptRecord> {
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const attemptId = `exam_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
  const entry: LocalExamAttemptRecord = {
    id: attemptId,
    examMode: params.examMode,
    title: params.title,
    score: Math.max(0, Math.round(params.score)),
    maxScore: Math.max(1, Math.round(params.maxScore)),
    percent: Math.max(0, Math.min(100, Math.round(params.percent))),
    correctCount: Math.max(0, Math.round(params.correctCount)),
    totalQuestions: Math.max(1, Math.round(params.totalQuestions)),
    durationSeconds: Math.max(0, Math.round(params.durationSeconds)),
    tabSwitchCount: Math.max(0, Math.round(params.tabSwitchCount)),
    weakestIndicator: params.weakestIndicator || 'ทำได้ดีทุกตัวชี้วัด',
    indicatorSummary: params.indicatorSummary || [],
    createdAtMs: nowMs,
    dateLabel: formatThaiDateLabel(nowMs),
  };

  const existing = loadExamHistory();
  saveExamHistoryLocal([...existing, entry]);

  if (isCloudFirestoreReadyForUser()) {
    try {
      await saveExamAttemptToFirestore({
        attemptId,
        examMode: entry.examMode,
        title: entry.title,
        score: entry.score,
        maxScore: entry.maxScore,
        percent: entry.percent,
        correctCount: entry.correctCount,
        totalQuestions: entry.totalQuestions,
        durationSeconds: entry.durationSeconds,
        tabSwitchCount: entry.tabSwitchCount,
        weakestIndicator: entry.weakestIndicator,
        indicatorSummary: entry.indicatorSummary,
      });
    } catch {
      // Saved locally even if offline
    }
  }

  return entry;
}

export async function hydrateExamHistoryFromCloud(): Promise<LocalExamAttemptRecord[]> {
  const local = loadExamHistory();
  try {
    if (!isCloudFirestoreReadyForUser()) return local;
    const cloud = await listExamHistoryFromFirestore();
    if (!cloud || cloud.length === 0) return local;

    const mergedMap = new Map<string, LocalExamAttemptRecord>();
    for (const item of local) {
      mergedMap.set(item.id, item);
    }
    for (const c of cloud) {
      mergedMap.set(c.id, {
        id: c.id,
        examMode: c.examMode,
        title: c.title,
        score: c.score,
        maxScore: c.maxScore,
        percent: c.percent,
        correctCount: c.correctCount,
        totalQuestions: c.totalQuestions,
        durationSeconds: c.durationSeconds,
        tabSwitchCount: c.tabSwitchCount,
        weakestIndicator: c.weakestIndicator,
        indicatorSummary: c.indicatorSummary,
        createdAtMs: c.createdAtMs,
        dateLabel: formatThaiDateLabel(c.createdAtMs),
      });
    }
    const merged = Array.from(mergedMap.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
    saveExamHistoryLocal(merged);
    return merged;
  } catch {
    return local;
  }
}
