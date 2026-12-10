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

export interface WeightSpecEntry {
  name: string;
  shape: number[];
  dtype: 'float32';
}

interface DenseParams {
  inDim: number;
  outDim: number;
  w: Float32Array;
  b: Float32Array;
}

interface Conv2dParams {
  inC: number;
  outC: number;
  kSize: number; // 3
  w: Float32Array; // [kH, kW, inC, outC]
  b: Float32Array; // [outC]
}

interface MlpNetwork {
  kind: 'mlp';
  dense1: DenseParams; // [72 -> 36]
  dense2: DenseParams; // [36 -> numClasses]
}

interface CnnNetwork {
  kind: 'cnn';
  conv1: Conv2dParams; // [3x3, 3 -> 8], output 32x32x8 -> maxpool 16x16x8
  conv2: Conv2dParams; // [3x3, 8 -> 12], output 16x16x12 -> maxpool 8x8x12 = 768
  dense1: DenseParams; // [768 -> 24]
  dense2: DenseParams; // [24 -> numClasses]
}

type InternalNetwork = MlpNetwork | CnnNetwork;

export interface LightweightLayersModel {
  network: InternalNetwork;
  numClasses: number;
  layers: TfjsLayerSummary[];
  stopTraining: boolean;
  countParams: () => number;
  dispose: () => void;
}

export interface TfjsTrainedModel {
  model: LightweightLayersModel;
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

// Deterministic PRNG for reproducible weight initialization & shuffling
function createRng(seed: number = 2569) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function heInit(size: number, fanIn: number, rng: () => number): Float32Array {
  const arr = new Float32Array(size);
  const scale = Math.sqrt(2 / Math.max(1, fanIn));
  for (let i = 0; i < size; i += 1) {
    // Box-Muller approximate normal
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    arr[i] = z * scale;
  }
  return arr;
}

function createDense(inDim: number, outDim: number, rng: () => number): DenseParams {
  return {
    inDim,
    outDim,
    w: heInit(inDim * outDim, inDim, rng),
    b: new Float32Array(outDim),
  };
}

function createConv2d(inC: number, outC: number, kSize: number, rng: () => number): Conv2dParams {
  const fanIn = kSize * kSize * inC;
  return {
    inC,
    outC,
    kSize,
    w: heInit(kSize * kSize * inC * outC, fanIn, rng),
    b: new Float32Array(outC),
  };
}

function countModelParams(network: InternalNetwork): number {
  if (network.kind === 'mlp') {
    return (
      network.dense1.w.length +
      network.dense1.b.length +
      network.dense2.w.length +
      network.dense2.b.length
    );
  }
  return (
    network.conv1.w.length +
    network.conv1.b.length +
    network.conv2.w.length +
    network.conv2.b.length +
    network.dense1.w.length +
    network.dense1.b.length +
    network.dense2.w.length +
    network.dense2.b.length
  );
}

function buildLayerSummaries(network: InternalNetwork, numClasses: number): TfjsLayerSummary[] {
  if (network.kind === 'cnn') {
    const conv1Params = network.conv1.w.length + network.conv1.b.length;
    const conv2Params = network.conv2.w.length + network.conv2.b.length;
    const dense1Params = network.dense1.w.length + network.dense1.b.length;
    const dense2Params = network.dense2.w.length + network.dense2.b.length;
    return [
      { name: 'conv2d_1', outputShape: `[null,${TFJS_IMAGE_SIZE},${TFJS_IMAGE_SIZE},8]`, params: conv1Params },
      { name: 'maxpool_1', outputShape: '[null,16,16,8]', params: 0 },
      { name: 'conv2d_2', outputShape: '[null,16,16,12]', params: conv2Params },
      { name: 'maxpool_2', outputShape: '[null,8,8,12]', params: 0 },
      { name: 'flatten', outputShape: '[null,768]', params: 0 },
      { name: 'dense_hidden', outputShape: '[null,24]', params: dense1Params },
      { name: 'output_softmax', outputShape: `[null,${numClasses}]`, params: dense2Params },
    ];
  }
  const dense1Params = network.dense1.w.length + network.dense1.b.length;
  const dense2Params = network.dense2.w.length + network.dense2.b.length;
  return [
    { name: 'dense_features', outputShape: '[null,36]', params: dense1Params },
    { name: 'dropout_regularize', outputShape: '[null,36]', params: 0 },
    { name: 'output_softmax', outputShape: `[null,${numClasses}]`, params: dense2Params },
  ];
}

function wrapLightweightModel(network: InternalNetwork, numClasses: number): LightweightLayersModel {
  const layers = buildLayerSummaries(network, numClasses);
  const totalParams = countModelParams(network);
  return {
    network,
    numClasses,
    layers,
    stopTraining: false,
    countParams: () => totalParams,
    dispose: () => {
      // Float32Array weights are garbage-collected automatically
    },
  };
}

function buildNetwork(architecture: TfjsArchitectureMode, numClasses: number): LightweightLayersModel {
  const rng = createRng(architecture === 'cnn' ? 25701 : 25702);
  if (architecture === 'cnn') {
    const network: CnnNetwork = {
      kind: 'cnn',
      conv1: createConv2d(3, 8, 3, rng),
      conv2: createConv2d(8, 12, 3, rng),
      dense1: createDense(8 * 8 * 12, 24, rng),
      dense2: createDense(24, numClasses, rng),
    };
    return wrapLightweightModel(network, numClasses);
  }
  const network: MlpNetwork = {
    kind: 'mlp',
    dense1: createDense(ML_FEATURE_SIZE, 36, rng),
    dense2: createDense(36, numClasses, rng),
  };
  return wrapLightweightModel(network, numClasses);
}

/**
 * Ensures the lightweight Float32 neural engine backend is ready.
 */
export async function ensureTfjsBackend(): Promise<string> {
  return typeof window !== 'undefined' ? 'webgl-lite' : 'cpu';
}

/**
 * Builds a deterministic 32x32x3 normalized RGB buffer from a 72-d feature vector
 * when DOM canvas/image decoding is unavailable (e.g. Node unit tests).
 */
function buildRgbBufferFromFeatures(features: readonly number[]): Float32Array {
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
  return buf;
}

function imageDataToRgbBuffer(data: Uint8ClampedArray): Float32Array {
  const totalPixels = TFJS_IMAGE_SIZE * TFJS_IMAGE_SIZE;
  const buf = new Float32Array(totalPixels * 3);
  for (let i = 0; i < totalPixels; i += 1) {
    buf[i * 3] = data[i * 4] / 255;
    buf[i * 3 + 1] = data[i * 4 + 1] / 255;
    buf[i * 3 + 2] = data[i * 4 + 2] / 255;
  }
  return buf;
}

async function dataUrlToRgbBuffer(
  dataUrl: string,
  fallbackFeatures?: readonly number[]
): Promise<Float32Array> {
  if (typeof document === 'undefined' || !dataUrl) {
    return buildRgbBufferFromFeatures(fallbackFeatures || new Array(ML_FEATURE_SIZE).fill(0.1));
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
      return buildRgbBufferFromFeatures(fallbackFeatures || []);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);
    ctx.drawImage(img, 0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);
    const imgData = ctx.getImageData(0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE).data;
    return imageDataToRgbBuffer(imgData);
  } catch {
    return buildRgbBufferFromFeatures(fallbackFeatures || []);
  }
}

export function canvasOrVideoToRgbTensor(
  source: HTMLCanvasElement | HTMLVideoElement
): Float32Array {
  if (typeof document === 'undefined') {
    return new Float32Array(TFJS_IMAGE_SIZE * TFJS_IMAGE_SIZE * 3);
  }
  const canvas = document.createElement('canvas');
  canvas.width = TFJS_IMAGE_SIZE;
  canvas.height = TFJS_IMAGE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Float32Array(TFJS_IMAGE_SIZE * TFJS_IMAGE_SIZE * 3);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);
  ctx.drawImage(source, 0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE);
  const imgData = ctx.getImageData(0, 0, TFJS_IMAGE_SIZE, TFJS_IMAGE_SIZE).data;
  return imageDataToRgbBuffer(imgData);
}

// --- Core Neural Ops (Forward & Backward) ---

function denseForward(x: Float32Array, p: DenseParams, applyRelu: boolean): Float32Array {
  const out = new Float32Array(p.outDim);
  const { inDim, outDim, w, b } = p;
  for (let o = 0; o < outDim; o += 1) {
    let sum = b[o];
    for (let i = 0; i < inDim; i += 1) {
      sum += x[i] * w[i * outDim + o];
    }
    out[o] = applyRelu ? (sum > 0 ? sum : 0) : sum;
  }
  return out;
}

function softmax(logits: Float32Array): Float32Array {
  let maxVal = -Infinity;
  for (let i = 0; i < logits.length; i += 1) {
    if (logits[i] > maxVal) maxVal = logits[i];
  }
  const exps = new Float32Array(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i += 1) {
    const e = Math.exp(logits[i] - maxVal);
    exps[i] = e;
    sum += e;
  }
  const denom = sum || 1;
  for (let i = 0; i < logits.length; i += 1) {
    exps[i] /= denom;
  }
  return exps;
}

function conv2dSameReluForward(
  input: Float32Array,
  h: number,
  w: number,
  p: Conv2dParams
): Float32Array {
  const { inC, outC, w: kernel, b } = p;
  const out = new Float32Array(h * w * outC);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const outBase = (y * w + x) * outC;
      for (let oc = 0; oc < outC; oc += 1) {
        let sum = b[oc];
        for (let ky = -1; ky <= 1; ky += 1) {
          const iy = y + ky;
          if (iy < 0 || iy >= h) continue;
          const kRowOffset = (ky + 1) * 3;
          for (let kx = -1; kx <= 1; kx += 1) {
            const ix = x + kx;
            if (ix < 0 || ix >= w) continue;
            const inBase = (iy * w + ix) * inC;
            const kBase = ((kRowOffset + (kx + 1)) * inC) * outC + oc;
            for (let ic = 0; ic < inC; ic += 1) {
              sum += input[inBase + ic] * kernel[kBase + ic * outC];
            }
          }
        }
        out[outBase + oc] = sum > 0 ? sum : 0;
      }
    }
  }
  return out;
}

function maxPool2x2Forward(
  input: Float32Array,
  h: number,
  w: number,
  c: number
): { out: Float32Array; maxIdx: Int32Array } {
  const outH = h >> 1;
  const outW = w >> 1;
  const out = new Float32Array(outH * outW * c);
  const maxIdx = new Int32Array(outH * outW * c);

  for (let oy = 0; oy < outH; oy += 1) {
    const iy0 = oy * 2;
    for (let ox = 0; ox < outW; ox += 1) {
      const ix0 = ox * 2;
      const outBase = (oy * outW + ox) * c;
      const idx00 = (iy0 * w + ix0) * c;
      const idx01 = (iy0 * w + ix0 + 1) * c;
      const idx10 = ((iy0 + 1) * w + ix0) * c;
      const idx11 = ((iy0 + 1) * w + ix0 + 1) * c;
      for (let ch = 0; ch < c; ch += 1) {
        let bestVal = input[idx00 + ch];
        let bestPos = idx00 + ch;
        const v01 = input[idx01 + ch];
        if (v01 > bestVal) {
          bestVal = v01;
          bestPos = idx01 + ch;
        }
        const v10 = input[idx10 + ch];
        if (v10 > bestVal) {
          bestVal = v10;
          bestPos = idx10 + ch;
        }
        const v11 = input[idx11 + ch];
        if (v11 > bestVal) {
          bestVal = v11;
          bestPos = idx11 + ch;
        }
        out[outBase + ch] = bestVal;
        maxIdx[outBase + ch] = bestPos;
      }
    }
  }
  return { out, maxIdx };
}

interface AdamSlot {
  param: Float32Array;
  grad: Float32Array;
  m: Float32Array;
  v: Float32Array;
}

function createAdamSlots(network: InternalNetwork): AdamSlot[] {
  const arrays: Float32Array[] =
    network.kind === 'mlp'
      ? [network.dense1.w, network.dense1.b, network.dense2.w, network.dense2.b]
      : [
          network.conv1.w,
          network.conv1.b,
          network.conv2.w,
          network.conv2.b,
          network.dense1.w,
          network.dense1.b,
          network.dense2.w,
          network.dense2.b,
        ];
  return arrays.map((param) => ({
    param,
    grad: new Float32Array(param.length),
    m: new Float32Array(param.length),
    v: new Float32Array(param.length),
  }));
}

function zeroGrads(slots: AdamSlot[]): void {
  for (const s of slots) {
    s.grad.fill(0);
  }
}

function applyAdamStep(slots: AdamSlot[], lr: number, step: number, batchSize: number): void {
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-7;
  const invBatch = 1 / Math.max(1, batchSize);
  const bc1 = 1 - Math.pow(beta1, step);
  const bc2 = 1 - Math.pow(beta2, step);

  for (const s of slots) {
    const { param, grad, m, v } = s;
    for (let i = 0; i < param.length; i += 1) {
      const g = grad[i] * invBatch;
      const mNew = beta1 * m[i] + (1 - beta1) * g;
      const vNew = beta2 * v[i] + (1 - beta2) * g * g;
      m[i] = mNew;
      v[i] = vNew;
      const mHat = mNew / bc1;
      const vHat = vNew / bc2;
      param[i] -= (lr * mHat) / (Math.sqrt(vHat) + eps);
    }
  }
}

function conv2dBackward(
  input: Float32Array,
  output: Float32Array,
  dOut: Float32Array,
  h: number,
  w: number,
  p: Conv2dParams,
  dW: Float32Array,
  dB: Float32Array,
  computeDInput: boolean
): Float32Array | null {
  const { inC, outC, w: kernel } = p;
  const dIn = computeDInput ? new Float32Array(h * w * inC) : null;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const outBase = (y * w + x) * outC;
      for (let oc = 0; oc < outC; oc += 1) {
        if (output[outBase + oc] <= 0) continue; // ReLU derivative
        const grad = dOut[outBase + oc];
        if (grad === 0) continue;
        dB[oc] += grad;
        for (let ky = -1; ky <= 1; ky += 1) {
          const iy = y + ky;
          if (iy < 0 || iy >= h) continue;
          const kRowOffset = (ky + 1) * 3;
          for (let kx = -1; kx <= 1; kx += 1) {
            const ix = x + kx;
            if (ix < 0 || ix >= w) continue;
            const inBase = (iy * w + ix) * inC;
            const kBase = ((kRowOffset + (kx + 1)) * inC) * outC + oc;
            for (let ic = 0; ic < inC; ic += 1) {
              const wIdx = kBase + ic * outC;
              dW[wIdx] += input[inBase + ic] * grad;
              if (dIn) {
                dIn[inBase + ic] += kernel[wIdx] * grad;
              }
            }
          }
        }
      }
    }
  }
  return dIn;
}

function nextFrameYield(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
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
  onModelCreated?: (model: LightweightLayersModel) => void;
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

  const model = buildNetwork(architecture, numClasses);
  onModelCreated?.(model);

  const labelIndices = validSamples.map((s) => classIndexById.get(s.classId)!);
  const inputBuffers: Float32Array[] = [];

  if (architecture === 'cnn') {
    for (const sample of validSamples) {
      inputBuffers.push(await dataUrlToRgbBuffer(sample.dataUrl, sample.features));
    }
  } else {
    for (const sample of validSamples) {
      const row = new Float32Array(ML_FEATURE_SIZE);
      for (let i = 0; i < ML_FEATURE_SIZE; i += 1) {
        row[i] = sample.features[i] ?? 0;
      }
      inputBuffers.push(row);
    }
  }

  const slots = createAdamSlots(model.network);
  const epochMetrics: MlEpochMetric[] = [];
  const batchSize = Math.min(16, Math.max(2, validSamples.length));
  const shuffleRng = createRng(9901);
  let adamStep = 0;

  for (let epoch = 0; epoch < safeEpochs; epoch += 1) {
    if (model.stopTraining) {
      break;
    }
    // Fisher-Yates shuffle indices
    const order = validSamples.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(shuffleRng() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }

    let epochLoss = 0;
    let correctCount = 0;

    for (let start = 0; start < order.length; start += batchSize) {
      const end = Math.min(order.length, start + batchSize);
      const currentBatchSize = end - start;
      zeroGrads(slots);

      for (let bi = start; bi < end; bi += 1) {
        const sampleIdx = order[bi];
        const x = inputBuffers[sampleIdx];
        const label = labelIndices[sampleIdx];

        if (model.network.kind === 'mlp') {
          const { dense1, dense2 } = model.network;
          const h1 = denseForward(x, dense1, true);
          const logits = denseForward(h1, dense2, false);
          const probs = softmax(logits);

          const pTrue = Math.max(1e-7, probs[label]);
          epochLoss += -Math.log(pTrue);
          let bestIdx = 0;
          for (let c = 1; c < numClasses; c += 1) {
            if (probs[c] > probs[bestIdx]) bestIdx = c;
          }
          if (bestIdx === label) correctCount += 1;

          // Backprop dense2
          const dLogits = new Float32Array(numClasses);
          for (let c = 0; c < numClasses; c += 1) {
            dLogits[c] = probs[c] - (c === label ? 1 : 0);
            slots[3].grad[c] += dLogits[c];
          }
          const dH1 = new Float32Array(dense1.outDim);
          for (let i = 0; i < dense1.outDim; i += 1) {
            const hi = h1[i];
            let acc = 0;
            for (let c = 0; c < numClasses; c += 1) {
              const dl = dLogits[c];
              slots[2].grad[i * numClasses + c] += hi * dl;
              acc += dense2.w[i * numClasses + c] * dl;
            }
            dH1[i] = hi > 0 ? acc : 0;
          }
          // Backprop dense1
          for (let o = 0; o < dense1.outDim; o += 1) {
            const dh = dH1[o];
            if (dh === 0) continue;
            slots[1].grad[o] += dh;
            for (let i = 0; i < dense1.inDim; i += 1) {
              slots[0].grad[i * dense1.outDim + o] += x[i] * dh;
            }
          }
        } else {
          const { conv1, conv2, dense1, dense2 } = model.network;
          const c1 = conv2dSameReluForward(x, 32, 32, conv1);
          const p1 = maxPool2x2Forward(c1, 32, 32, 8);
          const c2 = conv2dSameReluForward(p1.out, 16, 16, conv2);
          const p2 = maxPool2x2Forward(c2, 16, 16, 12);
          const h1 = denseForward(p2.out, dense1, true);
          const logits = denseForward(h1, dense2, false);
          const probs = softmax(logits);

          const pTrue = Math.max(1e-7, probs[label]);
          epochLoss += -Math.log(pTrue);
          let bestIdx = 0;
          for (let c = 1; c < numClasses; c += 1) {
            if (probs[c] > probs[bestIdx]) bestIdx = c;
          }
          if (bestIdx === label) correctCount += 1;

          // Backprop dense2 (slots 6, 7)
          const dLogits = new Float32Array(numClasses);
          for (let c = 0; c < numClasses; c += 1) {
            dLogits[c] = probs[c] - (c === label ? 1 : 0);
            slots[7].grad[c] += dLogits[c];
          }
          const dH1 = new Float32Array(dense1.outDim);
          for (let i = 0; i < dense1.outDim; i += 1) {
            const hi = h1[i];
            let acc = 0;
            for (let c = 0; c < numClasses; c += 1) {
              const dl = dLogits[c];
              slots[6].grad[i * numClasses + c] += hi * dl;
              acc += dense2.w[i * numClasses + c] * dl;
            }
            dH1[i] = hi > 0 ? acc : 0;
          }
          // Backprop dense1 (slots 4, 5)
          const dFlat = new Float32Array(dense1.inDim);
          for (let o = 0; o < dense1.outDim; o += 1) {
            const dh = dH1[o];
            if (dh === 0) continue;
            slots[5].grad[o] += dh;
            for (let i = 0; i < dense1.inDim; i += 1) {
              const wIdx = i * dense1.outDim + o;
              slots[4].grad[wIdx] += p2.out[i] * dh;
              dFlat[i] += dense1.w[wIdx] * dh;
            }
          }
          // Unpool p2 -> dC2
          const dC2 = new Float32Array(c2.length);
          for (let i = 0; i < dFlat.length; i += 1) {
            dC2[p2.maxIdx[i]] += dFlat[i];
          }
          // Backprop conv2 (slots 2, 3) -> dP1
          const dP1 = conv2dBackward(p1.out, c2, dC2, 16, 16, conv2, slots[2].grad, slots[3].grad, true)!;
          // Unpool p1 -> dC1
          const dC1 = new Float32Array(c1.length);
          for (let i = 0; i < dP1.length; i += 1) {
            dC1[p1.maxIdx[i]] += dP1[i];
          }
          // Backprop conv1 (slots 0, 1)
          conv2dBackward(x, c1, dC1, 32, 32, conv1, slots[0].grad, slots[1].grad, false);
        }
      }

      adamStep += 1;
      applyAdamStep(slots, learningRate, adamStep, currentBatchSize);
    }

    const avgLoss = epochLoss / validSamples.length;
    const accPercent = Math.max(0, Math.min(100, Math.round((correctCount / validSamples.length) * 100)));
    const metric: MlEpochMetric = {
      epoch: epoch + 1,
      loss: Number(Math.min(9.999, Math.max(0, avgLoss)).toFixed(3)),
      accuracy: accPercent,
    };
    epochMetrics.push(metric);
    onEpochMetric?.(metric);
    await nextFrameYield();
  }

  const lastMetric = epochMetrics[epochMetrics.length - 1] || {
    epoch: safeEpochs,
    loss: 0,
    accuracy: 0,
  };

  return {
    model,
    architecture,
    backend,
    epochs: safeEpochs,
    learningRate,
    paramCount: model.countParams(),
    layers: model.layers,
    classes: classes.map((c) => ({ ...c })),
    samples: [...validSamples],
    epochMetrics,
    trainingAccuracy: lastMetric.accuracy,
    finalLoss: lastMetric.loss,
    trainedAt: Date.now(),
  };
}

function extractLayer1ActivationMaps(
  conv1Out: Float32Array,
  h: number,
  w: number,
  channels: number
): TfjsActivationFilterPreview[] {
  const previewCount = Math.min(4, channels || 0);
  const out: TfjsActivationFilterPreview[] = [];
  const gridSize = 16;

  for (let f = 0; f < previewCount; f += 1) {
    const rawVals: number[] = [];
    let maxVal = 1e-5;
    for (let gy = 0; gy < gridSize; gy += 1) {
      const sy = Math.min(h - 1, Math.floor((gy * h) / gridSize));
      for (let gx = 0; gx < gridSize; gx += 1) {
        const sx = Math.min(w - 1, Math.floor((gx * w) / gridSize));
        const val = Math.max(0, conv1Out[(sy * w + sx) * channels + f] || 0);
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

  let probsArray: number[] = [];
  let activationMaps: TfjsActivationFilterPreview[] = [];

  if (trained.model.network.kind === 'cnn') {
    const rgbBuf = query.canvasOrVideo
      ? canvasOrVideoToRgbTensor(query.canvasOrVideo)
      : await dataUrlToRgbBuffer(query.dataUrl || '', query.features);
    const { conv1, conv2, dense1, dense2 } = trained.model.network;
    const c1 = conv2dSameReluForward(rgbBuf, 32, 32, conv1);
    const p1 = maxPool2x2Forward(c1, 32, 32, 8);
    const c2 = conv2dSameReluForward(p1.out, 16, 16, conv2);
    const p2 = maxPool2x2Forward(c2, 16, 16, 12);
    const h1 = denseForward(p2.out, dense1, true);
    const logits = denseForward(h1, dense2, false);
    probsArray = Array.from(softmax(logits));
    if (query.includeActivations) {
      activationMaps = extractLayer1ActivationMaps(c1, 32, 32, 8);
    }
  } else {
    const featureRow = new Float32Array(ML_FEATURE_SIZE);
    for (let i = 0; i < ML_FEATURE_SIZE; i += 1) {
      featureRow[i] = query.features[i] ?? 0;
    }
    const { dense1, dense2 } = trained.model.network;
    const h1 = denseForward(featureRow, dense1, true);
    const logits = denseForward(h1, dense2, false);
    probsArray = Array.from(softmax(logits));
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
  weightSpecs: WeightSpecEntry[];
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

function extractWeightsAndSpecs(network: InternalNetwork): {
  specs: WeightSpecEntry[];
  buffers: ArrayBuffer[];
  topology: Record<string, unknown>;
} {
  if (network.kind === 'cnn') {
    const entries: Array<{ name: string; shape: number[]; arr: Float32Array }> = [
      { name: 'conv2d_1/kernel', shape: [3, 3, 3, 8], arr: network.conv1.w },
      { name: 'conv2d_1/bias', shape: [8], arr: network.conv1.b },
      { name: 'conv2d_2/kernel', shape: [3, 3, 8, 12], arr: network.conv2.w },
      { name: 'conv2d_2/bias', shape: [12], arr: network.conv2.b },
      { name: 'dense_hidden/kernel', shape: [768, 24], arr: network.dense1.w },
      { name: 'dense_hidden/bias', shape: [24], arr: network.dense1.b },
      { name: 'output_softmax/kernel', shape: [24, network.dense2.outDim], arr: network.dense2.w },
      { name: 'output_softmax/bias', shape: [network.dense2.outDim], arr: network.dense2.b },
    ];
    return {
      specs: entries.map((e) => ({ name: e.name, shape: e.shape, dtype: 'float32' })),
      buffers: entries.map((e) => e.arr.slice().buffer),
      topology: {
        class_name: 'Sequential',
        config: {
          architecture: 'cnn',
          numClasses: network.dense2.outDim,
          layers: buildLayerSummaries(network, network.dense2.outDim),
        },
      },
    };
  }
  const entries: Array<{ name: string; shape: number[]; arr: Float32Array }> = [
    { name: 'dense_features/kernel', shape: [ML_FEATURE_SIZE, 36], arr: network.dense1.w },
    { name: 'dense_features/bias', shape: [36], arr: network.dense1.b },
    { name: 'output_softmax/kernel', shape: [36, network.dense2.outDim], arr: network.dense2.w },
    { name: 'output_softmax/bias', shape: [network.dense2.outDim], arr: network.dense2.b },
  ];
  return {
    specs: entries.map((e) => ({ name: e.name, shape: e.shape, dtype: 'float32' })),
    buffers: entries.map((e) => e.arr.slice().buffer),
    topology: {
      class_name: 'Sequential',
      config: {
        architecture: 'mlp',
        numClasses: network.dense2.outDim,
        layers: buildLayerSummaries(network, network.dense2.outDim),
      },
    },
  };
}

function hydrateNetworkFromWeights(
  architecture: TfjsArchitectureMode,
  numClasses: number,
  weightSpecs: WeightSpecEntry[],
  weightData: ArrayBuffer
): LightweightLayersModel {
  const flat = new Float32Array(weightData);
  const byName = new Map<string, Float32Array>();
  let offset = 0;

  for (const spec of weightSpecs) {
    const size = Array.isArray(spec.shape)
      ? spec.shape.reduce((acc, dim) => acc * Math.max(0, Number(dim) || 0), 1)
      : 0;
    if (offset + size > flat.length) {
      throw new Error('ข้อมูลน้ำหนักของโมเดลไม่ครบตามขนาดที่ระบุ');
    }
    byName.set(spec.name, flat.slice(offset, offset + size));
    offset += size;
  }

  const outputBias = byName.get('output_softmax/bias');
  if (outputBias && outputBias.length !== numClasses) {
    throw new Error('จำนวนคลาสในโมเดลไม่ตรงกับข้อมูลหมวดหมู่ในไฟล์');
  }

  if (architecture === 'cnn') {
    const c1w = byName.get('conv2d_1/kernel');
    const c1b = byName.get('conv2d_1/bias');
    const c2w = byName.get('conv2d_2/kernel');
    const c2b = byName.get('conv2d_2/bias');
    const d1w = byName.get('dense_hidden/kernel');
    const d1b = byName.get('dense_hidden/bias');
    const d2w = byName.get('output_softmax/kernel');
    const d2b = byName.get('output_softmax/bias');
    if (!c1w || !c1b || !c2w || !c2b || !d1w || !d1b || !d2w || !d2b) {
      throw new Error('โครงสร้างน้ำหนักของโมเดล CNN ไม่สมบูรณ์');
    }
    if (d2w.length !== 24 * numClasses || d2b.length !== numClasses) {
      throw new Error('จำนวนคลาสในโมเดลไม่ตรงกับข้อมูลหมวดหมู่ในไฟล์');
    }
    const network: CnnNetwork = {
      kind: 'cnn',
      conv1: { inC: 3, outC: 8, kSize: 3, w: c1w, b: c1b },
      conv2: { inC: 8, outC: 12, kSize: 3, w: c2w, b: c2b },
      dense1: { inDim: 768, outDim: 24, w: d1w, b: d1b },
      dense2: { inDim: 24, outDim: numClasses, w: d2w, b: d2b },
    };
    return wrapLightweightModel(network, numClasses);
  }

  const d1w = byName.get('dense_features/kernel');
  const d1b = byName.get('dense_features/bias');
  const d2w = byName.get('output_softmax/kernel');
  const d2b = byName.get('output_softmax/bias');
  if (!d1w || !d1b || !d2w || !d2b) {
    throw new Error('โครงสร้างน้ำหนักของโมเดล MLP ไม่สมบูรณ์');
  }
  if (d2w.length !== 36 * numClasses || d2b.length !== numClasses) {
    throw new Error('จำนวนคลาสในโมเดลไม่ตรงกับข้อมูลหมวดหมู่ในไฟล์');
  }
  const network: MlpNetwork = {
    kind: 'mlp',
    dense1: { inDim: ML_FEATURE_SIZE, outDim: 36, w: d1w, b: d1b },
    dense2: { inDim: 36, outDim: numClasses, w: d2w, b: d2b },
  };
  return wrapLightweightModel(network, numClasses);
}

/**
 * Serializes a trained neural model (topology + float32 weights + class metadata)
 * into a single portable JSON string.
 */
export async function serializeTfjsModelToJson(
  trained: TfjsTrainedModel,
  missionId?: MlMissionId
): Promise<string> {
  const { specs, buffers, topology } = extractWeightsAndSpecs(trained.model.network);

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
    modelTopology: topology,
    weightSpecs: specs,
    weightDataBase64: arrayBufferToBase64(buffers),
  };

  return JSON.stringify(bundle, null, 2);
}

/**
 * Parses and validates a saved Kids AI Studio JSON bundle and reconstructs
 * the live neural network model in browser memory.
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

  const model = hydrateNetworkFromWeights(
    architecture,
    validClasses.length,
    candidate.weightSpecs as WeightSpecEntry[],
    weightData
  );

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
      layers: model.layers,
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
 * Triggers browser download of the trained neural model as a single `.json` file.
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
