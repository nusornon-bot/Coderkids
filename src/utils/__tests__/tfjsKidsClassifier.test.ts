import { describe, expect, it } from 'vitest';
import {
  deserializeTfjsModelFromJson,
  disposeTfjsModel,
  predictWithTfjsModel,
  serializeTfjsModelToJson,
  trainTfjsKidsClassifier,
} from '../tfjsKidsClassifier.ts';
import { ML_FEATURE_SIZE, type MlClassDef, type MlSampleItem } from '../kidsMlEngine.ts';

function makeFeaturePattern(dominantStart: number): number[] {
  const vec = new Array(ML_FEATURE_SIZE).fill(0.02);
  for (let i = 0; i < 12; i += 1) {
    vec[(dominantStart + i) % ML_FEATURE_SIZE] = 0.85;
  }
  const norm = Math.sqrt(vec.reduce((a, v) => a + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

describe('tfjsKidsClassifier', () => {
  const classes: MlClassDef[] = [
    {
      id: 'class_a',
      name: 'กลุ่มสีแดง',
      shortName: 'แดง',
      accentHex: '#dc2626',
      badgeText: 'A',
      description: 'Class A',
    },
    {
      id: 'class_b',
      name: 'กลุ่มสีเขียว',
      shortName: 'เขียว',
      accentHex: '#16a34a',
      badgeText: 'B',
      description: 'Class B',
    },
  ];

  const samples: MlSampleItem[] = [
    { id: 's1', classId: 'class_a', name: 'Red 1', dataUrl: '', features: makeFeaturePattern(0), source: 'preset' },
    { id: 's2', classId: 'class_a', name: 'Red 2', dataUrl: '', features: makeFeaturePattern(2), source: 'preset' },
    { id: 's3', classId: 'class_b', name: 'Green 1', dataUrl: '', features: makeFeaturePattern(30), source: 'preset' },
    { id: 's4', classId: 'class_b', name: 'Green 2', dataUrl: '', features: makeFeaturePattern(32), source: 'preset' },
  ];

  it('trains an MLP TensorFlow.js model and classifies matching feature patterns', async () => {
    const streamedEpochs: number[] = [];
    const trained = await trainTfjsKidsClassifier({
      classes,
      samples,
      epochs: 12,
      learningRate: 0.02,
      architecture: 'mlp',
      onEpochMetric: (m) => streamedEpochs.push(m.epoch),
    });

    try {
      expect(streamedEpochs).toHaveLength(12);
      expect(trained.paramCount).toBeGreaterThan(0);
      expect(trained.layers.length).toBeGreaterThanOrEqual(2);

      const predA = await predictWithTfjsModel(trained, { features: makeFeaturePattern(1) });
      expect(predA.predictedClassId).toBe('class_a');
      expect(predA.probabilities.reduce((acc, p) => acc + p.probability, 0)).toBe(100);

      const predB = await predictWithTfjsModel(trained, { features: makeFeaturePattern(31) });
      expect(predB.predictedClassId).toBe('class_b');
    } finally {
      disposeTfjsModel(trained);
    }
  }, 25000);

  it('trains a Conv2D CNN TensorFlow.js model with 32x32 RGB input tensors', async () => {
    const trained = await trainTfjsKidsClassifier({
      classes,
      samples,
      epochs: 6,
      learningRate: 0.02,
      architecture: 'cnn',
    });

    try {
      expect(trained.architecture).toBe('cnn');
      expect(trained.layers.some((l) => l.name.startsWith('conv2d'))).toBe(true);

      const pred = await predictWithTfjsModel(trained, {
        features: makeFeaturePattern(0),
        includeActivations: true,
      });
      expect(pred.probabilities).toHaveLength(2);
      expect(pred.probabilities.reduce((acc, p) => acc + p.probability, 0)).toBe(100);
      expect(pred.activationMaps.length).toBeGreaterThan(0);
    } finally {
      disposeTfjsModel(trained);
    }
  }, 25000);

  it('serializes a trained Conv2D CNN model to JSON and reloads it with identical predictions', async () => {
    const trained = await trainTfjsKidsClassifier({
      classes,
      samples,
      epochs: 8,
      learningRate: 0.02,
      architecture: 'cnn',
    });

    let reloadedWrapper: Awaited<ReturnType<typeof deserializeTfjsModelFromJson>> | null = null;
    try {
      const beforePred = await predictWithTfjsModel(trained, {
        features: makeFeaturePattern(0),
        includeActivations: true,
      });

      const jsonText = await serializeTfjsModelToJson(trained, 'waste_sorting');
      reloadedWrapper = await deserializeTfjsModelFromJson(jsonText);

      expect(reloadedWrapper.missionId).toBe('waste_sorting');
      expect(reloadedWrapper.trainedModel.architecture).toBe('cnn');
      expect(reloadedWrapper.trainedModel.classes).toHaveLength(2);
      expect(reloadedWrapper.trainedModel.paramCount).toBe(trained.paramCount);

      const afterPred = await predictWithTfjsModel(reloadedWrapper.trainedModel, {
        features: makeFeaturePattern(0),
        includeActivations: true,
      });

      expect(afterPred.predictedClassId).toBe(beforePred.predictedClassId);
      expect(afterPred.confidence).toBe(beforePred.confidence);
      expect(afterPred.activationMaps.length).toBeGreaterThan(0);
    } finally {
      disposeTfjsModel(trained);
      if (reloadedWrapper) {
        disposeTfjsModel(reloadedWrapper.trainedModel);
      }
    }
  }, 25000);

  it('rejects invalid or non-bundle JSON files cleanly', async () => {
    await expect(deserializeTfjsModelFromJson('{not json')).rejects.toThrow(/JSON/);
    await expect(
      deserializeTfjsModelFromJson(
        JSON.stringify({ modelTopology: {}, weightsManifest: [{ paths: ['weights.bin'] }] })
      )
    ).rejects.toThrow(/weightsManifest|\.bin/);
  });
});
