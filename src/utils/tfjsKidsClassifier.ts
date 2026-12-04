import * as tf from '@tensorflow/tfjs';
import {
  ML_FEATURE_SIZE,
  cosineSimilarity,
  describeVisualCues,
  type MlClassDef,
  type MlEpochMetric,
  type MlMissionId,
  type MlNearestMatch,
  type MlPredictionResult,
  type MlSampleItem,
} from './kidsMlEngine.ts';

export type TfjsArchitectureMode = 'cnn' | 'mlp';

export interface TfjsLayerSummary {
  name: string;
  outputShape: string;
  params: number;
}

export interface TfjsTrainedModel {
  model: tf.LayersModel;
  architecture: TfjsArchitectureMode;
  backend: string;
  epochs: number;
  learningRate: number;
  paramCount: number;
  layers: TfjsLayerSummary[];
  classes: MlClassDef[];
  samples: MlSampleItem[];
  epochMetrics: MlEpochMetric[];
  trainingAccuracy: number;
  finalLoss: number;
  trainedAt: number;
}

export interface TfjsActivationFilterPreview {
  filterIndex: number;
  size: number;
  intensities: number[]; // 0..1 normalized
}

export interface TfjsExtendedPrediction extends MlPredictionResult {
  inferenceMs: number;
  backend: string;
  activationMaps: TfjsActivationFilterPreview[];
}

export const TFJS_IMAGE_SIZE = 32;

let backendInitPromise: Promise<string> | null = null;

/**
 * Ensures TensorFlow.js has an initialized backend (WebGL in browser, CPU fallback if unavailable).
 */
export async function ensureTfjsBackend(): Promise<string> {
  if (!backendInitPromise) {
    backendInitPromise = (async () => {
      try {
        await tf.ready();
        const current = tf.getBackend();
        if (!current) {
          await tf.setBackend('cpu');
        }
        return tf.getBackend() || 'cpu';
      } catch {
        try {
          await tf.setBackend('cpu');
          await tf.ready();
          return tf.getBackend() || 'cpu';
        } catch {
          return 'cpu';
        }
      }
    })();
  }
  return backendInitPromise;
}

/**
 * Builds a deterministic 32x32x3 normalized RGB tensor from a 72-d feature vector
 * when DOM canvas/image decoding is unavailable (e.g. Node unit tests).
 */
function buildRgbTensorFromFeatures(features: readonly number[]): tf.Tensor3D {
  const size = TFJS_IMAGE_SIZE;
  const buf = new Float32Array(size * size * 3);
  for (let y = 0; y < size; y += 1) {
    const cy = Math.min(3, Math.floor((y * 4) / size));
    for (let x = 0; x < size; x += 1) {
      const cx = Math.min(3, Math.floor((x * 4) / size));
      const fBase = (cy * 4 + cx) * 3;
      const idx = (y * size + x) * 3;
      buf[idx] = Math.min(1, Math.max(0, (features[fBase] ?? 0.2) * 2.5));
      buf[idx + 1] = Math.min(1, Math.max(0, (features[fBase + 1] ?? 0.2) * 2.5));
      buf[idx + 2] = Math.min(1, Math.max(0, (features[fBase + 2] ?? 0.2) * 2.5));
    }
  }
  return tf.tensor3d(buf, [size, size, 3], 'float32');
}

async function dataUrlToRgbTensor(
  dataUrl: string,
  fallbackFeatures?: readonly number[]
): Promise<tf.Tensor3D> {
  if (typeof document === 'undefined' || !dataUrl) {
    return buildRgbTensorFromFeatures(fallbackFeatures || new Array(ML_FEATURE_SIZE).fill(0.1));
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = dataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TFJS_IMAGE_SIZE;
    canvas.height = TFJS_IMAGE_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return buildRgbTensorFromFeatures(fallbackFeatures || []);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);
    ctx.drawImage(img, 0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);

    return tf.tidy(() => tf.browser.fromPixels(canvas).toFloat().div(255)) as tf.Tensor3D;
  } catch {
    return buildRgbTensorFromFeatures(fallbackFeatures || []);
  }
}

export function canvasOrVideoToRgbTensor(
  source: HTMLCanvasElement | HTMLVideoElement
): tf.Tensor3D {
  return tf.tidy(() => {
    const raw = tf.browser.fromPixels(source);
    const resized = tf.image.resizeBilinear(raw, [TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE]);
    return resized.toFloat().div(255) as tf.Tensor3D;
  });
}

function buildSequentialModel(
  architecture: TfjsArchitectureMode,
  numClasses: number,
  learningRate: number
): tf.Sequential {
  const model = tf.sequential();

  if (architecture === 'cnn') {
    model.add(
      tf.layers.conv2d({
        inputShape: [TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE, 3],
        filters: 8,
        kernelSize: 3,
        padding: 'same',
        activation: 'relu',
        name: 'conv2d_1',
      })
    );
    model.add(
      tf.layers.maxPooling2d({
        poolSize: [2, 2],
        name: 'maxpool_1',
      })
    );
    model.add(
      tf.layers.conv2d({
        filters: 12,
        kernelSize: 3,
        padding: 'same',
        activation: 'relu',
        name: 'conv2d_2',
      })
    );
    model.add(
      tf.layers.maxPooling2d({
        poolSize: [2, 2],
        name: 'maxpool_2',
      })
    );
    model.add(tf.layers.flatten({ name: 'flatten' }));
    model.add(
      tf.layers.dense({
        units: 24,
        activation: 'relu',
        name: 'dense_hidden',
      })
    );
    model.add(
      tf.layers.dense({
        units: numClasses,
        activation: 'softmax',
        name: 'output_softmax',
      })
    );
  } else {
    model.add(
      tf.layers.dense({
        inputShape: [ML_FEATURE_SIZE],
        units: 36,
        activation: 'relu',
        name: 'dense_features',
      })
    );
    model.add(
      tf.layers.dropout({
        rate: 0.1,
        name: 'dropout_regularize',
      })
    );
    model.add(
      tf.layers.dense({
        units: numClasses,
        activation: 'softmax',
        name: 'output_softmax',
      })
    );
  }

  model.compile({
    optimizer: tf.train.adam(learningRate),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });

  return model;
}

export function disposeTfjsModel(trained: TfjsTrainedModel | null | undefined): void {
  if (!trained?.model) return;
  try {
    trained.model.dispose();
  } catch {
    // Ignore if already disposed
  }
}

export async function trainTfjsKidsClassifier(params: {
  classes: MlClassDef[];
  samples: MlSampleItem[];
  epochs: number;
  learningRate?: number;
  architecture?: TfjsArchitectureMode;
  onEpochMetric?: (metric: MlEpochMetric) => void;
  onModelCreated?: (model: tf.LayersModel) => void;
}): Promise<TfjsTrainedModel> {
  const {
    classes,
    samples,
    epochs,
    learningRate = 0.01,
    architecture = 'cnn',
    onEpochMetric,
    onModelCreated,
  } = params;

  const backend = await ensureTfjsBackend();
  const safeEpochs = Math.max(5, Math.min(60, Math.round(epochs)));
  const numClasses = classes.length;

  const classIndexById = new Map<string, number>();
  classes.forEach((cls, idx) => classIndexById.set(cls.id, idx));

  const validSamples = samples.filter((s) => classIndexById.has(s.classId));
  if (numClasses < 2 || validSamples.length < 2) {
    throw new Error('ต้องมีอย่างน้อย 2 หมวดหมู่และภาพตัวอย่าง 2 ภาพขึ้นไป');
  }

  const model = buildSequentialModel(architecture, numClasses, learningRate);
  onModelCreated?.(model);

  const labelIndices = validSamples.map((s) => classIndexById.get(s.classId)!);
  let xs: tf.Tensor | null = null;
  let ys: tf.Tensor | null = null;

  try {
    if (architecture === 'cnn') {
      const sampleTensors: tf.Tensor3D[] = [];
      for (const sample of validSamples) {
        sampleTensors.push(await dataUrlToRgbTensor(sample.dataUrl, sample.features));
      }
      xs = tf.stack(sampleTensors);
      sampleTensors.forEach((t) => t.dispose());
    } else {
      const featureRows = validSamples.map((s) => {
        const row = new Array(ML_FEATURE_SIZE).fill(0);
        for (let i = 0; i < ML_FEATURE_SIZE; i += 1) {
          row[i] = s.features[i] ?? 0;
        }
        return row;
      });
      xs = tf.tensor2d(featureRows, [validSamples.length, ML_FEATURE_SIZE], 'float32');
    }

    ys = tf.tidy(() => tf.oneHot(tf.tensor1d(labelIndices, 'int32'), numClasses).toFloat());

    const epochMetrics: MlEpochMetric[] = [];
    const batchSize = Math.min(16, Math.max(2, validSamples.length));

    await model.fit(xs, ys, {
      epochs: safeEpochs,
      batchSize,
      shuffle: true,
      callbacks: {
        onEpochEnd: async (epochIdx, logs) => {
          const lossVal = Number(logs?.loss ?? 0);
          const rawAcc = logs?.acc ?? logs?.accuracy ?? 0;
          const accPercent = Math.max(0, Math.min(100, Math.round(Number(rawAcc) * 100)));
          const metric: MlEpochMetric = {
            epoch: epochIdx + 1,
            loss: Number(Math.min(9.999, Math.max(0, lossVal)).toFixed(3)),
            accuracy: accPercent,
          };
          epochMetrics.push(metric);
          onEpochMetric?.(metric);
          await tf.nextFrame();
        },
      },
    });

    const lastMetric = epochMetrics[epochMetrics.length - 1] || {
      epoch: safeEpochs,
      loss: 0,
      accuracy: 0,
    };

    const layers: TfjsLayerSummary[] = model.layers.map((layer) => ({
      name: layer.name,
      outputShape: JSON.stringify(layer.outputShape),
      params: layer.countParams(),
    }));

    return {
      model,
      architecture,
      backend,
      epochs: safeEpochs,
      learningRate,
      paramCount: model.countParams(),
      layers,
      classes: classes.map((c) => ({ ...c })),
      samples: [...validSamples],
      epochMetrics,
      trainingAccuracy: lastMetric.accuracy,
      finalLoss: lastMetric.loss,
      trainedAt: Date.now(),
    };
  } catch (err) {
    try {
      model.dispose();
    } catch {}
    throw err;
  } finally {
    if (xs) xs.dispose();
    if (ys) ys.dispose();
  }
}

function extractLayer1ActivationMaps(
  model: tf.LayersModel,
  inputBatch: tf.Tensor4D
): TfjsActivationFilterPreview[] {
  try {
    const firstLayer = model.layers[0];
    if (!firstLayer) return [];
    const actTensor = tf.tidy(() => firstLayer.apply(inputBatch) as tf.Tensor4D);
    const [, h, w, channels] = actTensor.shape;
    const data = actTensor.dataSync();
    actTensor.dispose();

    const previewCount = Math.min(4, channels || 0);
    const out: TfjsActivationFilterPreview[] = [];

    // Downsample to 16x16 grid for crisp UI canvas/grid preview
    const gridSize = 16;
    for (let f = 0; f < previewCount; f += 1) {
      const rawVals: number[] = [];
      let maxVal = 1e-5;
      for (let gy = 0; gy < gridSize; gy += 1) {
        const sy = Math.min(h - 1, Math.floor((gy * h) / gridSize));
        for (let gx = 0; gx < gridSize; gx += 1) {
          const sx = Math.min(w - 1, Math.floor((gx * w) / gridSize));
          const val = Math.max(0, data[(sy * w + sx) * channels + f] || 0);
          if (val > maxVal) maxVal = val;
          rawVals.push(val);
        }
      }
      out.push({
        filterIndex: f,
        size: gridSize,
        intensities: rawVals.map((v) => Number((v / maxVal).toFixed(3))),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function predictWithTfjsModel(
  trained: TfjsTrainedModel,
  query: {
    features: readonly number[];
    dataUrl?: string;
    canvasOrVideo?: HTMLCanvasElement | HTMLVideoElement;
    includeActivations?: boolean;
  }
): Promise<TfjsExtendedPrediction> {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  let inputTensor3D: tf.Tensor3D | null = null;
  if (trained.architecture === 'cnn') {
    if (query.canvasOrVideo) {
      inputTensor3D = canvasOrVideoToRgbTensor(query.canvasOrVideo);
    } else {
      inputTensor3D = await dataUrlToRgbTensor(query.dataUrl || '', query.features);
    }
  }

  let probsArray: number[] = [];
  let activationMaps: TfjsActivationFilterPreview[] = [];

  try {
    if (trained.architecture === 'cnn' && inputTensor3D) {
      const batch = inputTensor3D.expandDims(0) as tf.Tensor4D;
      const outTensor = trained.model.predict(batch) as tf.Tensor;
      probsArray = Array.from(await outTensor.data());
      outTensor.dispose();

      if (query.includeActivations) {
        activationMaps = extractLayer1ActivationMaps(trained.model, batch);
      }
      batch.dispose();
    } else {
      const featureRow = new Array(ML_FEATURE_SIZE).fill(0);
      for (let i = 0; i < ML_FEATURE_SIZE; i += 1) {
        featureRow[i] = query.features[i] ?? 0;
      }
      probsArray = tf.tidy(() => {
        const input = tf.tensor2d([featureRow], [1, ML_FEATURE_SIZE], 'float32');
        const out = trained.model.predict(input) as tf.Tensor;
        return Array.from(out.dataSync());
      });
    }
  } finally {
    if (inputTensor3D) inputTensor3D.dispose();
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const inferenceMs = Math.max(1, Math.round(endMs - startMs));

  const probabilities = trained.classes
    .map((cls, idx) => ({
      classId: cls.id,
      className: cls.name,
      accentHex: cls.accentHex,
      probability: Math.round((probsArray[idx] ?? 0) * 100),
    }))
    .sort((a, b) => b.probability - a.probability);

  if (probabilities.length > 0) {
    const sum = probabilities.reduce((acc, p) => acc + p.probability, 0);
    if (sum !== 100) {
      probabilities[0].probability = Math.max(
        0,
        Math.min(100, probabilities[0].probability + (100 - sum))
      );
    }
  }

  const nearestMatches: MlNearestMatch[] = trained.samples
    .map((sample) => ({
      sample,
      sim: cosineSimilarity(query.features, sample.features),
    }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, 3)
    .map((m) => ({
      sampleId: m.sample.id,
      name: m.sample.name,
      classId: m.sample.classId,
      dataUrl: m.sample.dataUrl,
      similarity: Math.max(0, Math.min(99, Math.round(m.sim * 100))),
    }));

  const top = probabilities[0];
  return {
    predictedClassId: top?.classId || trained.classes[0]?.id || '',
    predictedClassName: top?.className || trained.classes[0]?.name || '',
    confidence: top?.probability ?? 0,
    probabilities,
    nearestMatches,
    visualCues: describeVisualCues([...query.features]),
    inferenceMs,
    backend: trained.backend,
    activationMaps,
  };
}

export const KIDS_AI_MODEL_FORMAT = 'kids-ai-studio-tfjs-v1' as const;

export interface SerializedKidsTfjsModelBundle {
  format: typeof KIDS_AI_MODEL_FORMAT;
  exportedAt: number;
  missionId?: MlMissionId;
  architecture: TfjsArchitectureMode;
  epochs: number;
  learningRate: number;
  trainingAccuracy: number;
  finalLoss: number;
  trainedAt: number;
  classes: MlClassDef[];
  epochMetrics: MlEpochMetric[];
  samples: MlSampleItem[];
  modelTopology: Record<string, unknown>;
  weightSpecs: tf.io.WeightsManifestEntry[];
  weightDataBase64: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer | ArrayBuffer[]): string {
  const parts = Array.isArray(buffer) ? buffer : [buffer];
  const totalBytes = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const part of parts) {
    merged.set(new Uint8Array(part), offset);
    offset += part.byteLength;
  }

  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < merged.length; i += chunkSize) {
    const slice = merged.subarray(i, Math.min(i + chunkSize, merged.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Serializes a trained TensorFlow.js model (topology + float32 weights + class metadata)
 * into a single portable JSON string.
 */
export async function serializeTfjsModelToJson(
  trained: TfjsTrainedModel,
  missionId?: MlMissionId
): Promise<string> {
  let capturedArtifacts: tf.io.ModelArtifacts | null = null;

  await trained.model.save(
    tf.io.withSaveHandler(async (artifacts) => {
      capturedArtifacts = artifacts;
      return {
        modelArtifactsInfo: {
          dateSaved: new Date(),
          modelTopologyType: 'JSON',
        },
      };
    })
  );

  if (!capturedArtifacts) {
    throw new Error('ไม่สามารถอ่านโครงสร้างโมเดล TensorFlow.js ได้');
  }

  const artifacts = capturedArtifacts as tf.io.ModelArtifacts;
  if (!artifacts.modelTopology || !artifacts.weightSpecs || !artifacts.weightData) {
    throw new Error('ข้อมูลน้ำหนักหรือโครงสร้างของโมเดลไม่ครบถ้วน');
  }

  const bundle: SerializedKidsTfjsModelBundle = {
    format: KIDS_AI_MODEL_FORMAT,
    exportedAt: Date.now(),
    missionId,
    architecture: trained.architecture,
    epochs: trained.epochs,
    learningRate: trained.learningRate,
    trainingAccuracy: trained.trainingAccuracy,
    finalLoss: trained.finalLoss,
    trainedAt: trained.trainedAt,
    classes: trained.classes.map((c) => ({ ...c })),
    epochMetrics: trained.epochMetrics.map((m) => ({ ...m })),
    samples: trained.samples.map((s) => ({
      ...s,
      features: [...s.features],
    })),
    modelTopology: artifacts.modelTopology as Record<string, unknown>,
    weightSpecs: artifacts.weightSpecs,
    weightDataBase64: arrayBufferToBase64(artifacts.weightData),
  };

  return JSON.stringify(bundle, null, 2);
}

/**
 * Parses and validates a saved Kids AI Studio JSON bundle and reconstructs
 * the live TensorFlow.js LayersModel in browser memory.
 */
export async function deserializeTfjsModelFromJson(rawJsonText: string): Promise<{
  trainedModel: TfjsTrainedModel;
  missionId?: MlMissionId;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new Error('ไฟล์ JSON ไม่ถูกต้อง กรุณาเลือกไฟล์โมเดล .json จาก Kids AI Studio');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('รูปแบบข้อมูลในไฟล์โมเดลไม่ถูกต้อง');
  }

  const candidate = parsed as Partial<SerializedKidsTfjsModelBundle> & {
    weightsManifest?: unknown;
  };

  if (candidate.format !== KIDS_AI_MODEL_FORMAT) {
    if (candidate.modelTopology && Array.isArray(candidate.weightsManifest)) {
      throw new Error(
        'ไฟล์นี้เป็น model.json แบบแยกไฟล์น้ำหนัก (.bin) กรุณาใช้ไฟล์ .json ที่ดาวน์โหลดจากปุ่ม "ดาวน์โหลดโมเดล (.json)" ใน Kids AI Studio'
      );
    }
    throw new Error('ไฟล์นี้ไม่ใช่โมเดลที่บันทึกจาก Kids AI Studio');
  }

  const architecture: TfjsArchitectureMode =
    candidate.architecture === 'mlp' ? 'mlp' : 'cnn';

  if (
    !Array.isArray(candidate.classes) ||
    candidate.classes.length < 2 ||
    candidate.classes.length > 5
  ) {
    throw new Error('ไม่พบข้อมูลหมวดหมู่ (ต้องมี 2–5 หมวดหมู่)');
  }

  const validClasses: MlClassDef[] = candidate.classes.map((cls, idx) => {
    if (!cls || typeof cls !== 'object' || typeof cls.id !== 'string' || typeof cls.name !== 'string') {
      throw new Error(`ข้อมูลหมวดหมู่ลำดับที่ ${idx + 1} ไม่ถูกต้อง`);
    }
    return {
      id: cls.id,
      name: cls.name,
      shortName: typeof cls.shortName === 'string' ? cls.shortName : cls.name.slice(0, 14),
      accentHex: typeof cls.accentHex === 'string' ? cls.accentHex : '#4f46e5',
      badgeText: typeof cls.badgeText === 'string' ? cls.badgeText : `คลาสที่ ${idx + 1}`,
      description: typeof cls.description === 'string' ? cls.description : '',
    };
  });

  if (
    !candidate.modelTopology ||
    typeof candidate.modelTopology !== 'object' ||
    !Array.isArray(candidate.weightSpecs) ||
    typeof candidate.weightDataBase64 !== 'string' ||
    candidate.weightDataBase64.length === 0
  ) {
    throw new Error('โครงสร้างโครงข่ายประสาทหรือค่าน้ำหนักในไฟล์ JSON ไม่สมบูรณ์');
  }

  const backend = await ensureTfjsBackend();
  let weightData: ArrayBuffer;
  try {
    weightData = base64ToArrayBuffer(candidate.weightDataBase64);
  } catch {
    throw new Error('ไม่สามารถถอดรหัสค่าน้ำหนักของโมเดลได้');
  }

  const model = await tf.loadLayersModel(
    tf.io.fromMemory({
      modelTopology: candidate.modelTopology,
      weightSpecs: candidate.weightSpecs,
      weightData,
    })
  );

  const outputShape = model.outputs?.[0]?.shape;
  const outputUnits = Array.isArray(outputShape) ? outputShape[outputShape.length - 1] : undefined;
  if (typeof outputUnits === 'number' && outputUnits !== validClasses.length) {
    model.dispose();
    throw new Error('จำนวนคลาสในโมเดลไม่ตรงกับข้อมูลหมวดหมู่ในไฟล์');
  }

  const layers: TfjsLayerSummary[] = model.layers.map((layer) => ({
    name: layer.name,
    outputShape: JSON.stringify(layer.outputShape),
    params: layer.countParams(),
  }));

  const validSamples: MlSampleItem[] = Array.isArray(candidate.samples)
    ? candidate.samples.filter(
        (s): s is MlSampleItem =>
          Boolean(s) &&
          typeof s.id === 'string' &&
          typeof s.classId === 'string' &&
          typeof s.name === 'string' &&
          Array.isArray(s.features)
      )
    : [];

  const validEpochMetrics: MlEpochMetric[] = Array.isArray(candidate.epochMetrics)
    ? candidate.epochMetrics.filter(
        (m): m is MlEpochMetric =>
          Boolean(m) &&
          typeof m.epoch === 'number' &&
          typeof m.loss === 'number' &&
          typeof m.accuracy === 'number'
      )
    : [];

  const validMissionId: MlMissionId | undefined =
    candidate.missionId === 'waste_sorting' ||
    candidate.missionId === 'fruits_veggies' ||
    candidate.missionId === 'custom_lab'
      ? candidate.missionId
      : undefined;

  return {
    missionId: validMissionId,
    trainedModel: {
      model,
      architecture,
      backend,
      epochs: typeof candidate.epochs === 'number' ? candidate.epochs : Math.max(5, validEpochMetrics.length || 20),
      learningRate: typeof candidate.learningRate === 'number' ? candidate.learningRate : 0.01,
      paramCount: model.countParams(),
      layers,
      classes: validClasses,
      samples: validSamples,
      epochMetrics: validEpochMetrics,
      trainingAccuracy:
        typeof candidate.trainingAccuracy === 'number' ? candidate.trainingAccuracy : 0,
      finalLoss: typeof candidate.finalLoss === 'number' ? candidate.finalLoss : 0,
      trainedAt: typeof candidate.trainedAt === 'number' ? candidate.trainedAt : Date.now(),
    },
  };
}

/**
 * Triggers browser download of the trained TensorFlow.js model as a single `.json` file.
 */
export async function downloadTfjsModelJson(
  trained: TfjsTrainedModel,
  missionId?: MlMissionId
): Promise<boolean> {
  try {
    if (typeof document === 'undefined') return false;
    const jsonString = await serializeTfjsModelToJson(trained, missionId);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    const slug = missionId || 'custom';
    anchor.href = url;
    anchor.download = `kids-ai-studio-${slug}-${trained.architecture}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export async function downloadTfjsModelFiles(trained: TfjsTrainedModel): Promise<boolean> {
  return downloadTfjsModelJson(trained);
}
