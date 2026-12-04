import { describe, expect, it, vi } from 'vitest';
import {
  CAMERA_PHOTO_FILTERS,
  drawCameraFilterOverlay,
} from '../cameraPhotoFilters.ts';

function makeMockCanvas2dContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    createRadialGradient: vi.fn(() => ({
      addColorStop: vi.fn(),
    })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
  } as unknown as CanvasRenderingContext2D;
}

describe('cameraPhotoFilters', () => {
  it('defines educational filters including Coder Glasses and Binary code overlay', () => {
    const ids = CAMERA_PHOTO_FILTERS.map((f) => f.id);
    expect(ids).toContain('none');
    expect(ids).toContain('coder_glasses');
    expect(ids).toContain('binary_matrix');
    expect(ids).toContain('robot_hud');
    expect(ids).toContain('math_chalkboard');
    expect(ids).toContain('graduation_scholar');
  });

  it('draws every educational filter cleanly onto CanvasRenderingContext2D and skips none', () => {
    const noneCtx = makeMockCanvas2dContext();
    drawCameraFilterOverlay(noneCtx, 240, 240, 'none', 0);
    expect(noneCtx.save).not.toHaveBeenCalled();

    for (const filter of CAMERA_PHOTO_FILTERS) {
      if (filter.id === 'none') continue;
      const ctx = makeMockCanvas2dContext();
      drawCameraFilterOverlay(ctx, 240, 240, filter.id, 5);
      expect(ctx.save).toHaveBeenCalledTimes(1);
      expect(ctx.restore).toHaveBeenCalledTimes(1);
    }
  });
});
