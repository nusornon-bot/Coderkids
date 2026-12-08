import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearAiBridgeModel,
  computeConfusionMatrix,
  loadAiBridgeMetadata,
  loadAiBridgeModelBundle,
  publishAiModelToBridge,
} from '../aiModelBridge.ts';
import { ML_FEATURE_SIZE, type MlClassDef, type MlSampleItem } from '../kidsMlEngine.ts';
import {
  disposeTfjsModel,
  serializeTfjsModelToJson,
  trainTfjsKidsClassifier,
} from '../tfjsKidsClassifier.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makePattern(start: number): number[] {
  const vec = new Array(ML_FEATURE_SIZE).fill(0.02);
  for (let i = 0; i < 10; i += 1) {
    vec[(start + i) % ML_FEATURE_SIZE] = 0.88;
  }
  const norm = Math.sqrt(vec.reduce((a, v) => a + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

describe('aiModelBridge & computeConfusionMatrix', () => {
  const originalLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(async () => {
    await clearAiBridgeModel();
    if (originalLocalStorage !== undefined) {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it('publishes, loads, clears AI model metadata & bundle, and builds an N x N confusion matrix', async () => {
    const classes: MlClassDef[] = [
      {
        id: 'plastic',
        name: 'ขวดพลาสติก',
        shortName: 'พลาสติก',
        accentHex: '#0ea5e9',
        badgeText: 'P',
        description: 'Plastic bottle',
      },
      {
        id: 'paper',
        name: 'กระดาษ',
        shortName: 'กระดาษ',
        accentHex: '#f59e0b',
        badgeText: 'C',
        description: 'Paper box',
      },
    ];

    const samples: MlSampleItem[] = [
      { id: 's1', classId: 'plastic', name: 'P1', dataUrl: '', features: makePattern(0), source: 'preset' },
      { id: 's2', classId: 'plastic', name: 'P2', dataUrl: '', features: makePattern(1), source: 'preset' },
      { id: 's3', classId: 'paper', name: 'C1', dataUrl: '', features: makePattern(32), source: 'preset' },
      { id: 's4', classId: 'paper', name: 'C2', dataUrl: '', features: makePattern(33), source: 'preset' },
    ];

    const trained = await trainTfjsKidsClassifier({
      classes,
      samples,
      epochs: 12,
      learningRate: 0.02,
      architecture: 'mlp',
    });

    try {
      const matrixResult = await computeConfusionMatrix(trained);
      expect(matrixResult.classes).toHaveLength(2);
      expect(matrixResult.matrix).toHaveLength(2);
      expect(matrixResult.totalEvaluated).toBe(4);
      expect(matrixResult.overallAccuracyPercent).toBeGreaterThanOrEqual(50);

      const bundleJson = await serializeTfjsModelToJson(trained, 'waste_sorting');
      const meta = await publishAiModelToBridge({
        missionId: 'waste_sorting',
        missionTitle: 'คัดแยกขยะรีไซเคิล',
        modelBundleJson: bundleJson,
        classes,
        trainingAccuracy: matrixResult.overallAccuracyPercent,
        architecture: 'mlp',
      });

      expect(meta.hasBundle).toBe(true);
      expect(loadAiBridgeMetadata()?.missionTitle).toBe('คัดแยกขยะรีไซเคิล');
      const loadedBundle = await loadAiBridgeModelBundle();
      expect(loadedBundle).toBe(bundleJson);

      await clearAiBridgeModel();
      expect(loadAiBridgeMetadata()).toBeNull();
      expect(await loadAiBridgeModelBundle()).toBeNull();
    } finally {
      disposeTfjsModel(trained);
    }
  }, 25000);
});
