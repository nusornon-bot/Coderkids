/**
 * Unified A4 Print Engine for Coder Kids (Iframe-Safe, Zero Popups, Dark-Mode-Proof)
 *
 * Avoids `window.open()` (banned in sandboxed iframes) and avoids raw `window.print()`
 * pitfalls where `position: fixed` modals repeat on every page, dark-mode classes waste
 * ink, and background dashboard content leaks across 6+ pages.
 */

export type PrintOrientation = 'portrait' | 'landscape';

export interface PrintHtmlDocumentOptions {
  title: string;
  orientation?: PrintOrientation;
  marginMm?: number;
  html: string;
  extraCss?: string;
}

export interface PrintElementOptions {
  title: string;
  orientation?: PrintOrientation;
  marginMm?: number;
  preserveColors?: boolean;
  replaceInputsWithText?: boolean;
  extraCss?: string;
}

export function escapePrintHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatThaiPrintDate(date: Date = new Date()): string {
  try {
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatThaiPrintDateTime(date: Date = new Date()): string {
  try {
    return date.toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}

function createHiddenPrintIframe(): HTMLIFrameElement {
  const existing = document.getElementById('coderkids-print-iframe');
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'coderkids-print-iframe';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);
  return iframe;
}

function triggerIframePrintAndCleanup(iframe: HTMLIFrameElement): void {
  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      iframe.remove();
    } catch {}
  };

  win.addEventListener('afterprint', cleanup, { once: true });
  setTimeout(cleanup, 60_000);

  const linkPromises: Promise<void>[] = [];
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  for (const link of links) {
    if (link.sheet) continue;
    linkPromises.push(
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 700);
        link.addEventListener(
          'load',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
        link.addEventListener(
          'error',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      })
    );
  }

  const fontsReady =
    doc.fonts && typeof doc.fonts.ready?.then === 'function'
      ? Promise.race([
          doc.fonts.ready.then(() => undefined).catch(() => undefined),
          new Promise<void>((resolve) => setTimeout(resolve, 450)),
        ])
      : Promise.resolve();

  Promise.all([Promise.all(linkPromises), fontsReady]).then(() => {
    setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        cleanup();
        window.print();
      }
    }, 80);
  });
}

const OFFICIAL_PRINT_BASE_CSS = `
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff !important;
    color: #0f172a !important;
    font-family: 'Prompt', 'Sarabun', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    font-size: 11pt;
    line-height: 1.45;
  }
  .doc-header {
    text-align: center;
    border-bottom: 2px solid #1e293b;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .doc-school {
    font-size: 10pt;
    font-weight: 600;
    color: #334155;
  }
  .doc-title {
    font-size: 15pt;
    font-weight: 700;
    color: #0f172a;
    margin: 3px 0;
  }
  .doc-subtitle {
    font-size: 9.5pt;
    color: #475569;
  }
  .meta-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 8px 12px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-size: 9.5pt;
    margin-bottom: 12px;
  }
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 12px;
  }
  .stat-card {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 7px 10px;
    background: #ffffff;
  }
  .stat-label {
    font-size: 8.5pt;
    color: #475569;
  }
  .stat-value {
    font-size: 13pt;
    font-weight: 700;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  table.report-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9pt;
    margin-bottom: 14px;
    font-variant-numeric: tabular-nums;
  }
  table.report-table thead {
    display: table-header-group;
  }
  table.report-table tfoot {
    display: table-footer-group;
  }
  table.report-table tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  table.report-table th,
  table.report-table td {
    border: 1px solid #94a3b8;
    padding: 5px 6px;
    vertical-align: middle;
  }
  table.report-table th {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    text-align: center;
  }
  table.report-table tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  .text-left { text-align: left !important; }
  .text-center { text-align: center !important; }
  .text-right { text-align: right !important; }
  .font-bold { font-weight: 700; }
  .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .muted { color: #475569; font-size: 8pt; }
  .status-pass { color: #047857; font-weight: 700; }
  .status-improve { color: #b91c1c; font-weight: 700; }
  .legend-box {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 12px;
    background: #f8fafc;
    font-size: 8.5pt;
    margin-bottom: 14px;
    break-inside: avoid;
  }
  .signature-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    margin-top: 22px;
    padding-top: 8px;
    text-align: center;
    font-size: 9.5pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .signature-line {
    margin-top: 30px;
    margin-bottom: 4px;
    color: #334155;
  }
  .doc-header h1 {
    font-size: 15pt;
    font-weight: 700;
    color: #0f172a;
    margin: 0 0 4px;
  }
  .doc-sub {
    font-size: 10pt;
    font-weight: 600;
    color: #334155;
    margin-bottom: 2px;
  }
  .doc-meta {
    font-size: 8.5pt;
    color: #475569;
  }
  .summary-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 12px;
  }
  .summary-card {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 10px;
    background: #f8fafc;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .summary-card .label {
    font-size: 8.5pt;
    color: #475569;
    margin-bottom: 2px;
  }
  .summary-card .value {
    font-size: 13pt;
    font-weight: 700;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  .callout-box {
    border: 1px solid #cbd5e1;
    border-left: 3px solid #334155;
    border-radius: 6px;
    padding: 8px 12px;
    background: #f8fafc;
    font-size: 9.5pt;
    margin-bottom: 12px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .section-title {
    font-size: 11pt;
    font-weight: 700;
    color: #0f172a;
    margin: 12px 0 6px;
    padding-bottom: 3px;
    border-bottom: 1px solid #cbd5e1;
  }
  .card {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 12px;
    background: #ffffff;
    font-size: 9.5pt;
    margin-bottom: 10px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9pt;
    margin-bottom: 14px;
    font-variant-numeric: tabular-nums;
  }
  table thead {
    display: table-header-group;
  }
  table tfoot {
    display: table-footer-group;
  }
  table tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  table th,
  table td {
    border: 1px solid #94a3b8;
    padding: 5px 6px;
    vertical-align: middle;
  }
  table th {
    background: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    text-align: left;
  }
  table tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  .c { text-align: center !important; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .badge-pass {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    background: #ecfdf5;
    border: 1px solid #6ee7b7;
    color: #047857;
    font-weight: 700;
    font-size: 8.5pt;
  }
  .badge-muted {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    color: #475569;
    font-size: 8.5pt;
  }
  .doc-footer {
    margin-top: 14px;
    padding-top: 6px;
    border-top: 1px solid #cbd5e1;
    display: flex;
    justify-content: space-between;
    font-size: 8pt;
    color: #64748b;
  }
`;

/**
 * Prints a clean, standalone official Thai A4 HTML document inside a hidden iframe.
 * Always light-mode, white paper, exact page orientation, zero modal duplication.
 */
export function printHtmlDocument(options: PrintHtmlDocumentOptions): void {
  if (typeof document === 'undefined') return;
  const orientation: PrintOrientation = options.orientation ?? 'portrait';
  const marginMm = options.marginMm ?? 12;

  const iframe = createHiddenPrintIframe();
  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    window.print();
    return;
  }

  // Copy font stylesheet links (e.g., Google Fonts Prompt) so Thai typography matches the app
  const fontLinksHtml = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')
  )
    .map((l) => `<link rel="stylesheet" href="${escapePrintHtml(l.href)}" />`)
    .join('\n');

  const safeTitle = escapePrintHtml(options.title);
  const fullDoc = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  ${fontLinksHtml}
  <style>
    @page {
      size: A4 ${orientation};
      margin: ${marginMm}mm;
    }
    ${OFFICIAL_PRINT_BASE_CSS}
    ${options.extraCss ?? ''}
  </style>
</head>
<body>
  ${options.html}
</body>
</html>`;

  doc.open();
  doc.write(fullDoc);
  doc.close();

  triggerIframePrintAndCleanup(iframe);
}

/**
 * Builds the standard 3-column Thai school official signature block HTML.
 */
export function buildOfficialSignatureHtml(options?: {
  teacherName?: string;
  schoolName?: string;
}): string {
  const teacherLine = options?.teacherName
    ? `(${escapePrintHtml(options.teacherName)})`
    : '(.......................................................)';
  const schoolSuffix = options?.schoolName ? escapePrintHtml(options.schoolName) : 'สถานศึกษา';

  return `
    <div class="signature-grid">
      <div>
        <div class="signature-line">ลงชื่อ .......................................................</div>
        <div>${teacherLine}</div>
        <div class="muted">ครูผู้สอนประจำวิชาวิทยาการคำนวณ</div>
      </div>
      <div>
        <div class="signature-line">ลงชื่อ .......................................................</div>
        <div>(.......................................................)</div>
        <div class="muted">หัวหน้ากลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี</div>
      </div>
      <div>
        <div class="signature-line">ลงชื่อ .......................................................</div>
        <div>(.......................................................)</div>
        <div class="muted">ผู้อำนวยการ${schoolSuffix}</div>
      </div>
    </div>
  `;
}

/**
 * Clones a specific DOM element (such as a report card, certificate, A4 worksheet, or
 * official project document) into a clean, light-mode hidden iframe and prints ONLY that
 * element with proper A4 sizing, live input values, canvas snapshots, and zero dark-mode ink waste.
 */
export function printElementInIframe(
  element: HTMLElement | null | undefined,
  options: PrintElementOptions
): boolean {
  if (typeof document === 'undefined' || !element) {
    return false;
  }

  const orientation: PrintOrientation = options.orientation ?? 'portrait';
  const marginMm = options.marginMm ?? 10;
  const replaceInputsWithText = options.replaceInputsWithText ?? true;

  const clone = element.cloneNode(true) as HTMLElement;

  // Strip scripts and explicitly print-hidden controls
  clone.querySelectorAll('script, [data-no-print="true"]').forEach((node) => node.remove());
  clone.querySelectorAll<HTMLElement>('*').forEach((node) => {
    const cls = typeof node.className === 'string' ? node.className : '';
    if (/(?:^|\s)print:hidden(?:\s|$)/.test(cls)) {
      node.remove();
    }
  });

  // Convert live canvas elements to PNG images so charts/QR/visuals print cleanly
  const origCanvases = Array.from(element.querySelectorAll('canvas'));
  const cloneCanvases = Array.from(clone.querySelectorAll('canvas'));
  origCanvases.forEach((origCanvas, idx) => {
    const targetCanvas = cloneCanvases[idx];
    if (!targetCanvas || !targetCanvas.parentNode) return;
    try {
      const img = document.createElement('img');
      img.src = origCanvas.toDataURL('image/png');
      img.className = origCanvas.className;
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      targetCanvas.parentNode.replaceChild(img, targetCanvas);
    } catch {
      // Ignore tainted canvas
    }
  });

  // Sync live form control values into printable static text (or attributes)
  const origInputs = Array.from(element.querySelectorAll('input'));
  const cloneInputs = Array.from(clone.querySelectorAll('input'));
  origInputs.forEach((origInput, idx) => {
    const targetInput = cloneInputs[idx];
    if (!targetInput || !targetInput.parentNode) return;
    const type = (origInput.type || 'text').toLowerCase();
    if (type === 'checkbox' || type === 'radio') {
      if (origInput.checked) targetInput.setAttribute('checked', 'checked');
      else targetInput.removeAttribute('checked');
    } else if (type === 'hidden') {
      targetInput.remove();
    } else if (replaceInputsWithText) {
      const span = document.createElement('span');
      span.className = 'print-field-value';
      span.textContent = origInput.value || origInput.placeholder || '';
      targetInput.parentNode.replaceChild(span, targetInput);
    } else {
      targetInput.setAttribute('value', origInput.value);
    }
  });

  const origTextareas = Array.from(element.querySelectorAll('textarea'));
  const cloneTextareas = Array.from(clone.querySelectorAll('textarea'));
  origTextareas.forEach((origTa, idx) => {
    const targetTa = cloneTextareas[idx];
    if (!targetTa || !targetTa.parentNode) return;
    if (replaceInputsWithText) {
      const div = document.createElement('div');
      div.className = 'print-textarea-value';
      div.style.whiteSpace = 'pre-wrap';
      div.textContent = origTa.value || '';
      targetTa.parentNode.replaceChild(div, targetTa);
    } else {
      targetTa.textContent = origTa.value;
    }
  });

  const origSelects = Array.from(element.querySelectorAll('select'));
  const cloneSelects = Array.from(clone.querySelectorAll('select'));
  origSelects.forEach((origSel, idx) => {
    const targetSel = cloneSelects[idx];
    if (!targetSel || !targetSel.parentNode) return;
    const selectedText = origSel.options[origSel.selectedIndex]?.text || origSel.value || '';
    if (replaceInputsWithText) {
      const span = document.createElement('span');
      span.className = 'print-field-value';
      span.textContent = selectedText;
      targetSel.parentNode.replaceChild(span, targetSel);
    }
  });

  const iframe = createHiddenPrintIframe();
  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    return false;
  }

  // Copy all active stylesheets & <style> blocks into the light-mode iframe (no `.dark` class on <html>)
  const headStyles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => node.outerHTML)
    .join('\n');

  const safeTitle = escapePrintHtml(options.title);
  const lightSurfaceCss = options.preserveColors
    ? ''
    : `
      .print-root,
      .print-root > div {
        background: #ffffff !important;
        color: #0f172a !important;
      }
      .print-root .bg-slate-900,
      .print-root .bg-slate-950,
      .print-root .bg-slate-800 {
        background-color: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      .print-root .text-white {
        color: #0f172a !important;
      }
      .print-root .bg-indigo-600 .text-white,
      .print-root .bg-indigo-700 .text-white,
      .print-root .bg-emerald-600 .text-white,
      .print-root .bg-slate-900.text-white {
        color: #ffffff !important;
      }
    `;

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  ${headStyles}
  <style>
    @page {
      size: A4 ${orientation};
      margin: ${marginMm}mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #0f172a !important;
      height: auto !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .print-root {
      position: static !important;
      inset: auto !important;
      width: 100% !important;
      max-width: none !important;
      max-height: none !important;
      height: auto !important;
      overflow: visible !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      padding: 0 !important;
      margin: 0 !important;
    }
    .print-root .fixed,
    .print-root .sticky {
      position: static !important;
    }
    .print-root .overflow-hidden,
    .print-root .overflow-y-auto,
    .print-root .overflow-x-auto,
    .print-root .overflow-auto {
      overflow: visible !important;
      max-height: none !important;
      height: auto !important;
    }
    .print-root .max-h-\\[90vh\\],
    .print-root .max-h-\\[92vh\\],
    .print-root .max-h-\\[94vh\\],
    .print-root .max-h-\\[95vh\\],
    .print-root [class*="max-h-"] {
      max-height: none !important;
      height: auto !important;
    }
    .print-root .shadow-2xl,
    .print-root .shadow-xl,
    .print-root .shadow-lg,
    .print-root .shadow-md,
    .print-root .shadow-sm {
      box-shadow: none !important;
    }
    .print-root table {
      width: 100% !important;
      border-collapse: collapse !important;
    }
    .print-root thead {
      display: table-header-group !important;
    }
    .print-root tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .print-field-value {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    ${lightSurfaceCss}
    ${options.extraCss ?? ''}
  </style>
</head>
<body>
  <div class="print-root" id="coderkids-print-root"></div>
</body>
</html>`);
  doc.close();

  const container = doc.getElementById('coderkids-print-root');
  if (!container) {
    iframe.remove();
    return false;
  }

  // Strip backdrop/modal shell classes on the root cloned node itself so it sits flat on A4
  clone.style.position = 'static';
  clone.style.inset = 'auto';
  clone.style.maxHeight = 'none';
  clone.style.height = 'auto';
  clone.style.overflow = 'visible';
  clone.style.background = options.preserveColors ? clone.style.background : '#ffffff';
  clone.style.boxShadow = 'none';
  clone.style.margin = '0';

  container.appendChild(doc.importNode(clone, true));
  triggerIframePrintAndCleanup(iframe);
  return true;
}

/**
 * Convenience helper for modals/views that do not hold a dedicated ref:
 * finds the closest modal dialog or marked printable area from the click event (or active dialog)
 * and prints ONLY that container cleanly in a light-mode hidden iframe.
 */
export function printActiveModalOrElement(
  target?: HTMLElement | EventTarget | null,
  options?: Partial<PrintElementOptions>
): void {
  const title = options?.title || document.title || 'รายงานระบบ Coder Kids';
  let el: HTMLElement | null = null;

  if (target instanceof HTMLElement) {
    el =
      (target.closest('[data-print-container="true"]') as HTMLElement | null) ||
      (target.closest('.fixed.inset-0') as HTMLElement | null) ||
      (target.closest('section, article, main') as HTMLElement | null) ||
      target;
  }

  if (!el) {
    el =
      (document.querySelector('[data-print-container="true"]') as HTMLElement | null) ||
      (Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0')).pop() ?? null) ||
      document.querySelector('main');
  }

  if (el) {
    const ok = printElementInIframe(el, {
      title,
      orientation: options?.orientation ?? 'portrait',
      marginMm: options?.marginMm ?? 10,
      preserveColors: options?.preserveColors ?? false,
      replaceInputsWithText: options?.replaceInputsWithText ?? true,
      extraCss: options?.extraCss,
    });
    if (ok) return;
  }

  window.print();
}
