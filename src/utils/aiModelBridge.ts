import type { MlClassDef, MlMissionId } from './kidsMlEngine.ts';
import {
  predictWithTfjsModel,
  type TfjsArchitectureMode,
  type TfjsTrainedModel,
} from './tfjsKidsClassifier.ts';
import {
  clearAiBridgeBundleFromDb,
  loadAiBridgeBundleFromDb,
  saveAiBridgeBundleToDb,
} from './kidsAiIndexedDb.ts';

export const AI_BRIDGE_META_STORAGE_KEY = 'coderkids_ai_bridge_meta_v1';
export const AI_BRIDGE_UPDATED_EVENT = 'coderkids-ai-bridge-updated';

export interface AiBridgeMetadata {
  missionId: MlMissionId;
  missionTitle: string;
  classes: MlClassDef[];
  trainingAccuracy: number;
  architecture: TfjsArchitectureMode;
  updatedAt: number;
  hasBundle: boolean;
}

export interface ConfusionMatrixClassSummary {
  classId: string;
  shortName: string;
  name: string;
  accentHex: string;
  total: number;
  correct: number;
  recallPercent: number;
}

export interface ConfusionMatrixResult {
  classes: Array<{
    id: string;
    shortName: string;
    name: string;
    accentHex: string;
  }>;
  /** matrix[actualIdx][predictedIdx] = sample count */
  matrix: number[][];
  perClass: ConfusionMatrixClassSummary[];
  overallAccuracyPercent: number;
  totalEvaluated: number;
}

let inMemoryFallbackBundle: string | null = null;
let inMemoryFallbackMeta: AiBridgeMetadata | null = null;

function dispatchBridgeUpdated(meta: AiBridgeMetadata | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(AI_BRIDGE_UPDATED_EVENT, { detail: meta }));
  } catch {
    // ignore dispatch error
  }
}

export async function publishAiModelToBridge(params: {
  missionId: MlMissionId;
  missionTitle: string;
  modelBundleJson: string;
  classes: MlClassDef[];
  trainingAccuracy: number;
  architecture?: TfjsArchitectureMode;
  updatedAt?: number;
}): Promise<AiBridgeMetadata> {
  const meta: AiBridgeMetadata = {
    missionId: params.missionId,
    missionTitle: params.missionTitle,
    classes: params.classes.map((c) => ({ ...c })),
    trainingAccuracy: Math.max(0, Math.min(100, Math.round(params.trainingAccuracy || 0))),
    architecture: params.architecture === 'mlp' ? 'mlp' : 'cnn',
    updatedAt: params.updatedAt || Date.now(),
    hasBundle: Boolean(params.modelBundleJson),
  };

  inMemoryFallbackBundle = params.modelBundleJson;
  inMemoryFallbackMeta = meta;

  if (params.modelBundleJson) {
    await saveAiBridgeBundleToDb(params.modelBundleJson);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AI_BRIDGE_META_STORAGE_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage quota errors
  }

  dispatchBridgeUpdated(meta);
  return meta;
}

export function loadAiBridgeMetadata(): AiBridgeMetadata | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(AI_BRIDGE_META_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AiBridgeMetadata>;
        if (parsed && Array.isArray(parsed.classes) && parsed.classes.length >= 2) {
          return {
            missionId: parsed.missionId || 'waste_sorting',
            missionTitle: parsed.missionTitle || 'Kids AI Model',
            classes: parsed.classes,
            trainingAccuracy: Number(parsed.trainingAccuracy || 0),
            architecture: parsed.architecture === 'mlp' ? 'mlp' : 'cnn',
            updatedAt: Number(parsed.updatedAt || Date.now()),
            hasBundle: Boolean(parsed.hasBundle),
          };
        }
      }
    }
  } catch {
    // fall through
  }
  return inMemoryFallbackMeta;
}

export async function loadAiBridgeModelBundle(): Promise<string | null> {
  const dbBundle = await loadAiBridgeBundleFromDb();
  if (dbBundle) return dbBundle;
  return inMemoryFallbackBundle;
}

export async function clearAiBridgeModel(): Promise<void> {
  inMemoryFallbackBundle = null;
  inMemoryFallbackMeta = null;
  await clearAiBridgeBundleFromDb();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AI_BRIDGE_META_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  dispatchBridgeUpdated(null);
}

/**
 * Evaluates a trained TensorFlow.js classifier across its training samples
 * to build an N x N Confusion Matrix and Per-Class Accuracy breakdown.
 */
export async function computeConfusionMatrix(
  trainedModel: TfjsTrainedModel,
  maxSamples = 80
): Promise<ConfusionMatrixResult> {
  const classes = trainedModel.classes.map((c) => ({
    id: c.id,
    shortName: c.shortName || c.name,
    name: c.name,
    accentHex: c.accentHex,
  }));

  const n = classes.length;
  const matrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const classIndex = new Map<string, number>();
  classes.forEach((c, idx) => classIndex.set(c.id, idx));

  const targetSamples = trainedModel.samples
    .filter((s) => classIndex.has(s.classId))
    .slice(0, maxSamples);

  let totalEvaluated = 0;
  let totalCorrect = 0;

  for (const sample of targetSamples) {
    const actualIdx = classIndex.get(sample.classId);
    if (actualIdx === undefined) continue;

    const pred = await predictWithTfjsModel(trainedModel, {
      features: sample.features,
      dataUrl: sample.dataUrl,
      includeActivations: false,
    });
    const predIdx = classIndex.get(pred.predictedClassId);
    if (predIdx === undefined) continue;

    matrix[actualIdx][predIdx] += 1;
    totalEvaluated += 1;
    if (actualIdx === predIdx) {
      totalCorrect += 1;
    }
  }

  const perClass: ConfusionMatrixClassSummary[] = classes.map((cls, rowIdx) => {
    const row = matrix[rowIdx] || [];
    const total = row.reduce((sum, val) => sum + val, 0);
    const correct = row[rowIdx] || 0;
    const recallPercent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      classId: cls.id,
      shortName: cls.shortName,
      name: cls.name,
      accentHex: cls.accentHex,
      total,
      correct,
      recallPercent,
    };
  });

  const overallAccuracyPercent =
    totalEvaluated > 0 ? Math.round((totalCorrect / totalEvaluated) * 100) : 0;

  return {
    classes,
    matrix,
    perClass,
    overallAccuracyPercent,
    totalEvaluated,
  };
}
