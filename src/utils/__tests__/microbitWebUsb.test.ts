import { describe, expect, it } from 'vitest';
import {
  buildMicrobitUniversalHexPayload,
  flashMicrobitViaWebUsb,
  isWebUsbSupported,
} from '../microbitWebUsb.ts';

describe('microbitWebUsb helpers', () => {
  it('generates valid Intel HEX records ending with EOF marker :00000001FF', () => {
    const hex = buildMicrobitUniversalHexPayload({
      title: 'Smart Heart Display',
      pythonCode: 'from microbit import *\ndisplay.show(Image.HEART)',
      customBlocksSummary: 'on_start -> show_heart',
    });

    const lines = hex.split('\r\n');
    expect(lines[0]).toBe(':020000040003F7');
    expect(lines[lines.length - 1]).toBe(':00000001FF');
    expect(lines.length).toBeGreaterThan(3);

    for (const line of lines) {
      expect(line.startsWith(':')).toBe(true);
      expect(/^[0-9A-F]+$/.test(line.slice(1))).toBe(true);
    }
  });

  it('gracefully returns fallback_needed when WebUSB is unavailable in current runtime', async () => {
    expect(isWebUsbSupported()).toBe(false);
    const result = await flashMicrobitViaWebUsb({
      title: 'Test Project',
      hexContent: ':020000040003F7\r\n:00000001FF',
    });
    expect(result.ok).toBe(false);
    expect(result.method).toBe('fallback_needed');
    expect(result.message.length).toBeGreaterThan(0);
  });
});
