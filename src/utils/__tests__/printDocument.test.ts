import { describe, it, expect } from 'vitest';
import {
  buildOfficialSignatureHtml,
  escapePrintHtml,
  formatThaiPrintDate,
  formatThaiPrintDateTime,
  printElementInIframe,
  printHtmlDocument,
} from '../printDocument.ts';

describe('printDocument utilities', () => {
  it('escapes HTML special characters to prevent XSS in printed reports', () => {
    const raw = `<script>alert("xss")</script> & 'single'`;
    const escaped = escapePrintHtml(raw);
    expect(escaped).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;single&#39;');
    expect(escapePrintHtml(null)).toBe('');
    expect(escapePrintHtml(undefined)).toBe('');
    expect(escapePrintHtml(123)).toBe('123');
  });

  it('builds a 3-column Thai school official signature block with escaped values', () => {
    const html = buildOfficialSignatureHtml({
      teacherName: 'นายนุสรณ์ <อ่อนทอง>',
      schoolName: 'โรงเรียนอนุบาลนราธิวาส',
    });
    expect(html).toContain('signature-grid');
    expect(html).toContain('นายนุสรณ์ &lt;อ่อนทอง&gt;');
    expect(html).toContain('ผู้อำนวยการโรงเรียนอนุบาลนราธิวาส');
    expect(html).toContain('หัวหน้ากลุ่มสาระการเรียนรู้วิทยาศาสตร์และเทคโนโลยี');
  });

  it('uses dotted placeholder lines when teacher or school name is omitted', () => {
    const html = buildOfficialSignatureHtml();
    expect(html).toContain('(.......................................................)');
    expect(html).toContain('ผู้อำนวยการสถานศึกษา');
  });

  it('formats Thai print dates and timestamps safely', () => {
    const fixedDate = new Date('2026-06-15T03:30:00Z');
    const dateStr = formatThaiPrintDate(fixedDate);
    const dateTimeStr = formatThaiPrintDateTime(fixedDate);
    expect(dateStr.length).toBeGreaterThan(4);
    expect(dateTimeStr.length).toBeGreaterThan(6);
  });

  it('handles non-DOM environments gracefully without throwing', () => {
    expect(
      printElementInIframe(null, {
        title: 'Test Null Element',
      })
    ).toBe(false);

    expect(() =>
      printHtmlDocument({
        title: 'Test Document',
        html: '<p>Hello</p>',
      })
    ).not.toThrow();
  });
});
