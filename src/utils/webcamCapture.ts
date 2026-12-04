import {
  applyCameraFilterToCanvas,
  type CameraFilterId,
} from './cameraPhotoFilters.ts';

export type CameraFacingMode = 'user' | 'environment';

export interface SquareCropRect {
  sx: number;
  sy: number;
  side: number;
}

/**
 * Computes a centered square crop rectangle from any rectangular video stream.
 */
export function computeCenteredSquareCrop(
  videoWidth: number,
  videoHeight: number,
  fallbackSize = 240
): SquareCropRect {
  const safeW = videoWidth > 0 ? videoWidth : fallbackSize;
  const safeH = videoHeight > 0 ? videoHeight : fallbackSize;
  const side = Math.min(safeW, safeH);
  return {
    sx: Math.round((safeW - side) / 2),
    sy: Math.round((safeH - side) / 2),
    side,
  };
}

/**
 * Generates a readable sequential sample label for webcam captures.
 */
export function buildWebcamSampleName(
  customPrefix: string,
  classShortName: string,
  sequenceNumber: number
): string {
  const trimmed = customPrefix.trim();
  const base = trimmed || `กล้อง (${classShortName || 'ตัวอย่าง'})`;
  return `${base} #${Math.max(1, sequenceNumber)}`;
}

/**
 * Captures the current HTMLVideoElement frame into a square HTMLCanvasElement,
 * optionally applying a horizontal mirror flip and an educational photo filter.
 */
export function captureVideoFrameToCanvas(
  video: HTMLVideoElement,
  options: {
    size?: number;
    mirror?: boolean;
    filterId?: CameraFilterId;
    filterTick?: number;
  } = {}
): HTMLCanvasElement | null {
  const targetSize = options.size ?? 240;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { sx, sy, side } = computeCenteredSquareCrop(
    video.videoWidth,
    video.videoHeight,
    targetSize
  );

  ctx.save();
  if (options.mirror) {
    ctx.translate(targetSize, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, side, side, 0, 0, targetSize, targetSize);
  ctx.restore();

  if (options.filterId && options.filterId !== 'none') {
    applyCameraFilterToCanvas(canvas, options.filterId, options.filterTick ?? 0);
  }

  return canvas;
}
