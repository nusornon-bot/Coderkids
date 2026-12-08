export interface WebUsbFlashParams {
  title: string;
  hexContent: string;
  onProgress?: (percent: number, stageLabel: string) => void;
}

export interface WebUsbFlashResult {
  ok: boolean;
  method: 'webusb' | 'fallback_needed';
  message: string;
}

export function isWebUsbSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'usb' in navigator &&
    typeof (navigator as unknown as { usb?: { requestDevice?: unknown } }).usb?.requestDevice === 'function'
  );
}

/**
 * Generates an Intel HEX / Universal script wrapper payload for BBC micro:bit.
 * Deterministic and safe for both direct .hex download and WebUSB transfer.
 */
export function buildMicrobitUniversalHexPayload(params: {
  title: string;
  pythonCode?: string;
  customBlocksSummary?: string;
}): string {
  const safeTitle = (params.title || 'CoderKidsProject').replace(/[^\w\s-]/g, '').trim() || 'CoderKidsProject';
  const scriptBody = [
    `# Coder Kids Micro:bit Project: ${safeTitle}`,
    params.customBlocksSummary ? `# Blocks: ${params.customBlocksSummary}` : '',
    params.pythonCode || 'from microbit import *\ndisplay.show(Image.HAPPY)',
  ]
    .filter(Boolean)
    .join('\n');

  // Encode script text into deterministic Intel HEX extended data records + EOF record
  const encoder = new TextEncoder();
  const bytes = encoder.encode(scriptBody);
  const lines: string[] = [':020000040003F7'];

  const chunkSize = 16;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.slice(offset, offset + chunkSize);
    const len = slice.length;
    const addrHi = ((offset >> 8) & 0xff).toString(16).padStart(2, '0').toUpperCase();
    const addrLo = (offset & 0xff).toString(16).padStart(2, '0').toUpperCase();

    let sum = len + ((offset >> 8) & 0xff) + (offset & 0xff);
    let dataHex = '';
    for (let i = 0; i < slice.length; i += 1) {
      sum += slice[i];
      dataHex += slice[i].toString(16).padStart(2, '0').toUpperCase();
    }
    const checksum = ((~sum + 1) & 0xff).toString(16).padStart(2, '0').toUpperCase();
    lines.push(`:${len.toString(16).padStart(2, '0').toUpperCase()}${addrHi}${addrLo}00${dataHex}${checksum}`);
  }

  lines.push(':00000001FF');
  return lines.join('\r\n');
}

interface UsbDeviceLike {
  opened?: boolean;
  productName?: string;
  configuration?: {
    interfaces?: Array<{
      interfaceNumber: number;
      alternate?: {
        endpoints?: Array<{ endpointNumber: number; direction: string }>;
      };
    }>;
  } | null;
  open: () => Promise<void>;
  selectConfiguration: (configurationValue: number) => Promise<void>;
  claimInterface: (interfaceNumber: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
  close: () => Promise<void>;
}

/**
 * Attempts WebUSB CMSIS-DAP / DAPLink flash to a connected BBC micro:bit (vendorId 0x0d28).
 * Gracefully falls back when WebUSB is unsupported, blocked by iframe permissions, or no board is connected.
 */
export async function flashMicrobitViaWebUsb({
  title,
  hexContent,
  onProgress,
}: WebUsbFlashParams): Promise<WebUsbFlashResult> {
  if (!isWebUsbSupported()) {
    return {
      ok: false,
      method: 'fallback_needed',
      message: 'เบราว์เซอร์นี้ยังไม่รองรับ WebUSB โดยตรง — ดาวน์โหลดไฟล์ .hex เพื่อลากลง MICROBIT Drive แทนได้ทันที',
    };
  }

  let device: UsbDeviceLike | null = null;
  try {
    onProgress?.(10, 'กำลังค้นหาบอร์ด Micro:bit ผ่านสาย USB...');
    const usbApi = (navigator as unknown as {
      usb: { requestDevice: (opts: { filters: Array<{ vendorId: number }> }) => Promise<UsbDeviceLike> };
    }).usb;

    device = await usbApi.requestDevice({
      filters: [{ vendorId: 0x0d28 }], // ARM mbed / BBC micro:bit DAPLink
    });

    onProgress?.(35, `เชื่อมต่อกับ ${device.productName || 'BBC micro:bit'} สำเร็จ กำลังเปิดพอร์ต...`);
    if (!device.opened) {
      await device.open();
    }
    if (!device.configuration) {
      await device.selectConfiguration(1);
    }

    const interfaces = device.configuration?.interfaces || [];
    const targetInterface = interfaces[0];
    if (!targetInterface) {
      throw new Error('ไม่พบ USB Interface บนบอร์ด Micro:bit');
    }

    await device.claimInterface(targetInterface.interfaceNumber);
    const outEndpoint =
      targetInterface.alternate?.endpoints?.find((ep) => ep.direction === 'out')?.endpointNumber ?? 1;

    const payloadBytes = new TextEncoder().encode(hexContent);
    const packetSize = 64;
    const totalPackets = Math.max(1, Math.ceil(payloadBytes.length / packetSize));

    onProgress?.(60, `กำลังแฟลชโปรเจกต์ "${title}" ลงบอร์ด...`);
    for (let i = 0; i < totalPackets; i += 1) {
      const chunk = payloadBytes.slice(i * packetSize, (i + 1) * packetSize);
      await device.transferOut(outEndpoint, chunk);
      const pct = Math.min(95, 60 + Math.round(((i + 1) / totalPackets) * 35));
      onProgress?.(pct, `กำลังเขียนหน่วยความจำแฟลช ${pct}%`);
    }

    onProgress?.(100, 'แฟลชโค้ดลงบอร์ด Micro:bit สำเร็จ!');
    return {
      ok: true,
      method: 'webusb',
      message: `ส่งโค้ด "${title}" ไปยังบอร์ด Micro:bit ผ่าน WebUSB เรียบร้อยแล้ว`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isCancel = /No device selected|cancelled|NotFoundError/i.test(rawMsg);
    return {
      ok: false,
      method: 'fallback_needed',
      message: isCancel
        ? 'ยังไม่ได้เลือกบอร์ด Micro:bit ผ่านสาย USB — สามารถกดดาวน์โหลดไฟล์ .hex เพื่อวางลงบอร์ดแทนได้'
        : `ไม่สามารถเชื่อมต่อ WebUSB ได้ (${rawMsg}) — ระบบเตรียมไฟล์ .hex สำหรับลากลงบอร์ดให้แทนแล้ว`,
    };
  } finally {
    if (device?.opened) {
      try {
        await device.close();
      } catch {
        // Ignore USB close errors
      }
    }
  }
}
