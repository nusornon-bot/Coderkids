import { describe, expect, it } from 'vitest';
import {
  buildWebcamSampleName,
  computeCenteredSquareCrop,
} from '../webcamCapture.ts';

describe('webcamCapture helpers', () => {
  it('computes centered square crop rectangles for landscape, portrait, and empty dimensions', () => {
    expect(computeCenteredSquareCrop(640, 480)).toEqual({
      sx: 80,
      sy: 0,
      side: 480,
    });

    expect(computeCenteredSquareCrop(480, 640)).toEqual({
      sx: 0,
      sy: 80,
      side: 480,
    });

    expect(computeCenteredSquareCrop(0, 0, 240)).toEqual({
      sx: 0,
      sy: 0,
      side: 240,
    });
  });

  it('builds sequential Thai sample labels from custom prefix or class fallback', () => {
    expect(buildWebcamSampleName('ขวดน้ำใส', 'รีไซเคิล', 3)).toBe('ขวดน้ำใส #3');
    expect(buildWebcamSampleName('   ', 'อินทรีย์', 1)).toBe('กล้อง (อินทรีย์) #1');
    expect(buildWebcamSampleName('', '', 0)).toBe('กล้อง (ตัวอย่าง) #1');
  });
});
