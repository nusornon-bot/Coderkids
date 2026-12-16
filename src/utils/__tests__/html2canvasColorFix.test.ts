import { describe, expect, it } from 'vitest';
import {
  sanitizeCssColorValue,
  UNSUPPORTED_COLOR_FN_REGEX,
} from '../html2canvasColorFix.ts';

describe('html2canvasColorFix', () => {
  it('replaces standalone and composite oklch/oklab/color-mix CSS color expressions', () => {
    const fakeResolve = (expr: string) => {
      if (expr.includes('0.984')) return 'rgb(248, 250, 252)';
      if (expr.includes('/ 0.25')) return 'rgba(0, 0, 0, 0.25)';
      return 'rgb(15, 23, 42)';
    };

    const bg = sanitizeCssColorValue('oklch(0.984 0.003 247.858)', fakeResolve);
    expect(bg).toBe('rgb(248, 250, 252)');
    expect(UNSUPPORTED_COLOR_FN_REGEX.test(bg)).toBe(false);

    const shadow = sanitizeCssColorValue(
      '0px 25px 50px -12px oklch(0 0 0 / 0.25)',
      fakeResolve
    );
    expect(shadow).toBe('0px 25px 50px -12px rgba(0, 0, 0, 0.25)');
    expect(UNSUPPORTED_COLOR_FN_REGEX.test(shadow)).toBe(false);

    const mixed = sanitizeCssColorValue(
      'color-mix(in oklab, oklch(0.5 0.2 250) 70%, transparent)',
      fakeResolve
    );
    expect(mixed).toBe('rgb(15, 23, 42)');
    expect(UNSUPPORTED_COLOR_FN_REGEX.test(mixed)).toBe(false);
  });

  it('strips gradient color-interpolation hints and handles multiple oklch stops', () => {
    const gradient = sanitizeCssColorValue(
      'linear-gradient(in oklab, oklch(0.6 0.2 250), oklch(0.7 0.2 150))',
      () => 'rgb(16, 185, 129)'
    );
    expect(gradient).toBe('linear-gradient( rgb(16, 185, 129), rgb(16, 185, 129))');
    expect(UNSUPPORTED_COLOR_FN_REGEX.test(gradient)).toBe(false);
  });

  it('preserves standard rgb/hex values unchanged and keeps unresolved var() inside raw stylesheets', () => {
    const plain = sanitizeCssColorValue('rgb(255, 255, 255)', () => 'rgb(0, 0, 0)');
    expect(plain).toBe('rgb(255, 255, 255)');

    const withVar = sanitizeCssColorValue('oklch(0.5 0.2 var(--hue))', () => 'rgb(0, 0, 0)');
    expect(withVar).toBe('oklch(0.5 0.2 var(--hue))');
  });
});
