export type CameraFilterId =
  | 'none'
  | 'coder_glasses'
  | 'binary_matrix'
  | 'robot_hud'
  | 'math_chalkboard'
  | 'graduation_scholar';

export interface CameraFilterOption {
  id: CameraFilterId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export const CAMERA_PHOTO_FILTERS: CameraFilterOption[] = [
  {
    id: 'none',
    label: 'ปกติ (ไม่ใส่ฟิลเตอร์)',
    shortLabel: 'ปกติ',
    description: 'ภาพกล้องต้นฉบับคมชัด เหมาะสำหรับจำแนกวัตถุจริง',
    accentHex: '#64748b',
  },
  {
    id: 'coder_glasses',
    label: 'แว่นตาโค้ดเดอร์ (Coder Glasses)',
    shortLabel: 'แว่นโค้ดเดอร์',
    description: 'แว่นตานักพัฒนาพิกเซลสุดเท่ พร้อมแสงสะท้อนหน้าจอโค้ด',
    accentHex: '#0284c7',
  },
  {
    id: 'binary_matrix',
    label: 'รหัสไบนารี 0/1 (Binary Overlay)',
    shortLabel: 'รหัส 0/1',
    description: 'สายฝนเลขฐานสอง 0 และ 1 โทนสีเขียวเมทริกซ์',
    accentHex: '#059669',
  },
  {
    id: 'robot_hud',
    label: 'สแกน AI Vision (Neural HUD)',
    shortLabel: 'AI Vision',
    description: 'กรอบเล็งเป้าหมายอัจฉริยะแบบหุ่นยนต์สแกนภาพ 32×32',
    accentHex: '#4f46e5',
  },
  {
    id: 'math_chalkboard',
    label: 'กระดานดำคณิตศาสตร์ (Math Chalk)',
    shortLabel: 'สูตรคณิตฯ',
    description: 'กรอบชอล์กสูตรคณิตศาสตร์ π, ∑, E=mc² รอบภาพ',
    accentHex: '#0f766e',
  },
  {
    id: 'graduation_scholar',
    label: 'หมวกบัณฑิต AI (Scholar Cap)',
    shortLabel: 'บัณฑิต AI',
    description: 'หมวกบัณฑิตพู่ทองและประกายดาวฉลองความสำเร็จ',
    accentHex: '#d97706',
  },
];

const BINARY_COLUMNS = [
  '01011010',
  '11001011',
  '00110101',
  '10101100',
  '01110010',
  '10010111',
  '01001101',
  '11100010',
];

/**
 * Draws an educational photo filter overlay onto any CanvasRenderingContext2D.
 * Works both on a transparent live-preview canvas stacked over <video>
 * and directly on top of captured training image canvases.
 */
export function drawCameraFilterOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filterId: CameraFilterId,
  tick = 0
): void {
  if (filterId === 'none' || width <= 0 || height <= 0) return;

  const s = Math.min(width, height) / 240;
  ctx.save();

  if (filterId === 'coder_glasses') {
    // Subtle cool cyan studio tint at borders
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.18,
      width * 0.5,
      height * 0.5,
      width * 0.7
    );
    grad.addColorStop(0, 'rgba(14, 165, 233, 0)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Pixel-art Coder Glasses centered in upper-middle third
    const gx = width * 0.5;
    const gy = height * 0.41;
    const lensW = 54 * s;
    const lensH = 30 * s;
    const bridgeW = 14 * s;

    // Frame shadow & dark pixel frame
    ctx.fillStyle = '#0f172a';
    // Left temple arm
    ctx.fillRect(gx - bridgeW / 2 - lensW - 14 * s, gy - lensH / 2 + 4 * s, 14 * s, 7 * s);
    // Right temple arm
    ctx.fillRect(gx + bridgeW / 2 + lensW, gy - lensH / 2 + 4 * s, 14 * s, 7 * s);
    // Top bar
    ctx.fillRect(
      gx - bridgeW / 2 - lensW - 3 * s,
      gy - lensH / 2 - 4 * s,
      lensW * 2 + bridgeW + 6 * s,
      7 * s
    );
    // Left lens body
    ctx.fillRect(gx - bridgeW / 2 - lensW, gy - lensH / 2, lensW, lensH);
    // Right lens body
    ctx.fillRect(gx + bridgeW / 2, gy - lensH / 2, lensW, lensH);
    // Center bridge
    ctx.fillRect(gx - bridgeW / 2, gy - lensH / 2 + 2 * s, bridgeW, 7 * s);

    // Inner cyan-tinted lens + diagonal code reflection highlights
    ctx.fillStyle = 'rgba(14, 116, 144, 0.78)';
    ctx.fillRect(
      gx - bridgeW / 2 - lensW + 4 * s,
      gy - lensH / 2 + 4 * s,
      lensW - 8 * s,
      lensH - 8 * s
    );
    ctx.fillRect(
      gx + bridgeW / 2 + 4 * s,
      gy - lensH / 2 + 4 * s,
      lensW - 8 * s,
      lensH - 8 * s
    );

    // White pixel reflection stripes
    ctx.fillStyle = '#e0f2fe';
    for (let i = 0; i < 3; i += 1) {
      const rxOff = (7 + i * 7) * s;
      const ryOff = (7 + i * 5) * s;
      ctx.fillRect(gx - bridgeW / 2 - lensW + rxOff, gy - lensH / 2 + ryOff, 6 * s, 4 * s);
      ctx.fillRect(gx + bridgeW / 2 + rxOff, gy - lensH / 2 + ryOff, 6 * s, 4 * s);
    }

    // Bottom-right code badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(width - 92 * s, height - 26 * s, 82 * s, 18 * s);
    ctx.fillStyle = '#38bdf8';
    ctx.font = `bold ${Math.round(10 * s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('</CODER>', width - 51 * s, height - 17 * s);
  } else if (filterId === 'binary_matrix') {
    // Emerald matrix wash
    ctx.fillStyle = 'rgba(6, 78, 59, 0.24)';
    ctx.fillRect(0, 0, width, height);

    ctx.font = `bold ${Math.round(11 * s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const colStep = width / BINARY_COLUMNS.length;
    for (let c = 0; c < BINARY_COLUMNS.length; c += 1) {
      const colStr = BINARY_COLUMNS[c];
      const x = c * colStep + colStep * 0.5;
      const drift = ((tick * 6 + c * 19) % 44) * s;
      for (let r = 0; r < colStr.length; r += 1) {
        const y = ((r * 30 * s + drift) % (height + 20 * s)) - 16 * s;
        // Keep center slightly lighter so subject remains clear for classifier
        const inCenter = x > width * 0.28 && x < width * 0.72 && y > height * 0.25 && y < height * 0.75;
        ctx.fillStyle =
          r === colStr.length - 1
            ? `rgba(167, 243, 208, ${inCenter ? 0.45 : 0.92})`
            : `rgba(16, 185, 129, ${inCenter ? 0.32 : 0.78})`;
        ctx.fillText(colStr[r], x, y);
      }
    }

    ctx.fillStyle = 'rgba(6, 78, 59, 0.88)';
    ctx.fillRect(10 * s, height - 26 * s, 108 * s, 18 * s);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = `bold ${Math.round(10 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('0101 BINARY AI', 16 * s, height - 17 * s);
  } else if (filterId === 'robot_hud') {
    // Faint neural grid lines
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.28)';
    ctx.lineWidth = Math.max(1, 1 * s);
    const step = width / 4;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(width, i * step);
      ctx.stroke();
    }

    // Animated scanning horizontal bar
    const scanY = ((tick * 8) % 180) * s + 30 * s;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.moveTo(18 * s, scanY);
    ctx.lineTo(width - 18 * s, scanY);
    ctx.stroke();

    // Target corner brackets
    const pad = 16 * s;
    const arm = 24 * s;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, 3 * s);
    const corners: Array<[number, number, number, number]> = [
      [pad, pad, 1, 1],
      [width - pad, pad, -1, 1],
      [pad, height - pad, 1, -1],
      [width - pad, height - pad, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + arm * dx, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + arm * dy);
      ctx.stroke();
    }

    // Top telemetry pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(22 * s, 10 * s, 134 * s, 18 * s);
    ctx.fillStyle = '#a5b4fc';
    ctx.font = `bold ${Math.round(9.5 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AI VISION • 32x32', 28 * s, 19 * s);
  } else if (filterId === 'math_chalkboard') {
    // Chalkboard green frame border
    ctx.strokeStyle = 'rgba(17, 94, 89, 0.85)';
    ctx.lineWidth = 14 * s;
    ctx.strokeRect(7 * s, 7 * s, width - 14 * s, height - 14 * s);

    ctx.strokeStyle = 'rgba(217, 119, 6, 0.9)';
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(14 * s, 14 * s, width - 28 * s, height - 28 * s);

    // Chalk formulas along edges
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.font = `bold ${Math.round(12 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('E = mc²', 22 * s, 20 * s);

    ctx.textAlign = 'right';
    ctx.fillText('π ≈ 3.14', width - 22 * s, 20 * s);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('∑ f(x)', 22 * s, height - 20 * s);

    ctx.textAlign = 'right';
    ctx.fillText('y = mx + b', width - 22 * s, height - 20 * s);
  } else if (filterId === 'graduation_scholar') {
    // Mortarboard graduation cap near top center
    const cx = width * 0.5;
    const cy = 34 * s;

    // Cap diamond board
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18 * s);
    ctx.lineTo(cx + 46 * s, cy);
    ctx.lineTo(cx, cy + 16 * s);
    ctx.lineTo(cx - 46 * s, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cap crown
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 22 * s, cy + 8 * s, 44 * s, 14 * s);

    // Gold tassel
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 36 * s, cy + 4 * s);
    ctx.lineTo(cx + 36 * s, cy + 28 * s);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + 36 * s, cy + 30 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();

    // Sparkle stars on left & right
    const drawSparkle = (sx: number, sy: number, r: number) => {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.28, sy - r * 0.28);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx + r * 0.28, sy + r * 0.28);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
      ctx.lineTo(sx - r, sy);
      ctx.lineTo(sx - r * 0.28, sy - r * 0.28);
      ctx.closePath();
      ctx.fill();
    };
    drawSparkle(36 * s, 44 * s, 10 * s);
    drawSparkle(width - 36 * s, 44 * s, 10 * s);

    // Bottom ribbon
    ctx.fillStyle = 'rgba(180, 83, 9, 0.9)';
    ctx.fillRect(width * 0.5 - 64 * s, height - 26 * s, 128 * s, 18 * s);
    ctx.fillStyle = '#fef3c7';
    ctx.font = `bold ${Math.round(10 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ AI GRADUATE ★', width * 0.5, height - 17 * s);
  }

  ctx.restore();
}

/**
 * Applies the selected educational photo filter directly onto a captured canvas.
 */
export function applyCameraFilterToCanvas(
  canvas: HTMLCanvasElement,
  filterId: CameraFilterId,
  tick = 0
): HTMLCanvasElement {
  if (filterId === 'none') return canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  drawCameraFilterOverlay(ctx, canvas.width, canvas.height, filterId, tick);
  return canvas;
}
