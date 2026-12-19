// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {PDFDocument, PDFName} from 'pdf-lib';
import {TRANSLATIONS} from '../i18n/translations';
import {
  decryptStringWithPassword,
  encryptStringWithPassword,
  evaluatePasswordStrength,
} from '../services/cryptoStore';
import {detectDocumentEdges} from '../services/converters/docScanner';
import {buildCompareHtmlReport} from '../services/converters/pdfCompare';
import {exportEditedPdf} from '../services/converters/pdfEditor';
import {
  convertPdfToHtml,
  convertPdfToTxt,
  convertTxtToPdf,
} from '../services/converters/textHtmlConverters';
import {
  DEFAULT_SECURITY_POLICY,
  escapeHtml,
  validateFileSecurity,
} from '../services/security';
import {TOOL_DEFINITIONS} from '../types';

async function makeSamplePdf(lines: string[] = ['Hello Offline Studio']): Promise<File> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 600]);
  lines.forEach((line, idx) => {
    page.drawText(line, {x: 40, y: 540 - idx * 24, size: 12});
  });
  const second = doc.addPage([420, 600]);
  second.drawText('Second Page', {x: 40, y: 540, size: 12});
  const bytes = await doc.save();
  return new File([bytes as unknown as BlobPart], 'sample.pdf', {type: 'application/pdf'});
}

describe('upgraded Offline Document Studio features', () => {
  it('exports edited PDF with reordered, rotated, duplicated pages, annotations, page numbers, and bookmarks', async () => {
    const src = await makeSamplePdf(['Editable Heading', 'Body line']);
    const pages = [
      {id: 'p2', sourcePageIndex: 1, rotationOffset: 90},
      {id: 'p1', sourcePageIndex: 0, rotationOffset: 0},
      {id: 'p1-dup', sourcePageIndex: 0, rotationOffset: 180},
    ];
    const annotations = [
      {
        id: 'a1',
        pageId: 'p1',
        kind: 'text' as const,
        x: 0.1,
        y: 0.1,
        text: 'Reviewed OK',
        color: '#2563eb',
        fontSize: 14,
      },
      {
        id: 'a2',
        pageId: 'p1',
        kind: 'highlight' as const,
        x: 0.1,
        y: 0.2,
        width: 0.3,
        height: 0.05,
        color: '#facc15',
        opacity: 0.4,
      },
      {
        id: 'a3',
        pageId: 'p2',
        kind: 'rect' as const,
        x: 0.2,
        y: 0.2,
        width: 0.2,
        height: 0.15,
        color: '#ef4444',
        strokeWidth: 2,
      },
    ];
    const bookmarks = [
      {id: 'b1', title: 'Intro', pageNumber: 1},
      {id: 'b2', title: 'Summary', pageNumber: 2},
    ];

    const outBlob = await exportEditedPdf(src, pages, annotations, bookmarks, {
      enabled: true,
      position: 'bottom-center',
      fontSize: 10,
      prefix: 'Page ',
    });

    const loaded = await PDFDocument.load(await outBlob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(3);
    expect(loaded.getPage(0).getRotation().angle).toBe(90);
    expect(loaded.getPage(2).getRotation().angle).toBe(180);
    expect(loaded.catalog.has(PDFName.of('Outlines'))).toBe(true);
  });

  it('neutralizes XSS in escapeHtml, converts PDF to sanitized HTML/TXT, and converts TXT to PDF', async () => {
    const raw = `<script>alert(1)</script><img src=x onerror="evil()">`;
    const escaped = escapeHtml(raw);
    expect(escaped).not.toContain('<script');
    expect(escaped).not.toContain('<img');
    expect(escaped).toContain('&lt;script&gt;');

    const pdf = await makeSamplePdf(['Quarterly Report', '- Item one']);
    const htmlRes = await convertPdfToHtml(pdf);
    expect(htmlRes.blob.size).toBeGreaterThan(50);
    expect(htmlRes.html).toContain('Quarterly Report');
    expect(htmlRes.html).not.toContain('<script');

    const txtRes = await convertPdfToTxt(pdf, true);
    expect(txtRes.blob.size).toBeGreaterThan(10);
    expect(txtRes.text).toContain('Quarterly Report');

    const txtPdfBlob = await convertTxtToPdf('Line A\nLine B\nLine C', {
      pageSize: 'a4',
      fontSize: 11,
      marginMm: 15,
    });
    const loaded = await PDFDocument.load(await txtPdfBlob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(1);
  });

  it('scores password strength and round-trips PBKDF2-SHA256 encrypted backup payloads', async () => {
    expect(evaluatePasswordStrength('abc').level).toBe('weak');
    expect(evaluatePasswordStrength('Studio#2026!SafeVault').level).toBe('strong');

    const secret = JSON.stringify({docs: [{name: 'tax.pdf', size: 1024}]});
    const encrypted = await encryptStringWithPassword(secret, 'StrongPass!2026');
    expect(encrypted.format).toBe('odc-encrypted-backup-v1');
    expect(JSON.stringify(encrypted)).not.toContain('tax.pdf');

    const decrypted = await decryptStringWithPassword(encrypted, 'StrongPass!2026');
    expect(decrypted).toBe(secret);

    const wrong = await decryptStringWithPassword(encrypted, 'WrongPass!9999');
    expect(wrong).toBeNull();
  });

  it('validates TXT/HTML files strictly and rejects disguised binaries', async () => {
    const validTxt = new File(['Hello offline notes'], 'notes.txt', {type: 'text/plain'});
    const validHtml = new File(['<h1>Report</h1><p>Content</p>'], 'page.html', {
      type: 'text/html',
    });
    expect((await validateFileSecurity(validTxt, ['txt'], DEFAULT_SECURITY_POLICY)).valid).toBe(true);
    expect((await validateFileSecurity(validHtml, ['html'], DEFAULT_SECURITY_POLICY)).valid).toBe(true);

    const mzAsHtml = new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03])], 'evil.html', {
      type: 'text/html',
    });
    expect((await validateFileSecurity(mzAsHtml, ['html'], DEFAULT_SECURITY_POLICY)).valid).toBe(false);

    const zipAsTxt = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'fake.txt', {
      type: 'text/plain',
    });
    expect((await validateFileSecurity(zipAsTxt, ['txt'], DEFAULT_SECURITY_POLICY)).valid).toBe(false);
  });

  it('escapes malicious script payloads inside PDF comparison HTML reports', () => {
    const html = buildCompareHtmlReport({
      fileAName: '<script>alert("a")</script>.pdf',
      fileBName: 'v2<img src=x onerror=alert(1)>.pdf',
      pagesA: 1,
      pagesB: 1,
      overallSimilarityPercent: 80,
      pages: [
        {
          pageNumber: 1,
          similarityPercent: 80,
          changed: true,
          pageADataUrl: null,
          pageBDataUrl: null,
          diffDataUrl: null,
          addedLines: ['<script>steal()</script>'],
          removedLines: ['<svg onload=xss()>'],
          unchangedCount: 3,
        },
      ],
    });
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<script>steal');
    expect(html).not.toContain('<svg onload');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });

  it('detects a bright page quad on a dark frame and reports zero confidence on a uniform image', () => {
    const width = 100;
    const height = 100;
    const uniform = new Uint8ClampedArray(width * height * 4).fill(128);
    expect(detectDocumentEdges(uniform, width, height).confidence).toBe(0);

    const framed = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const inside = x >= 20 && x <= 80 && y >= 15 && y <= 85;
        const v = inside ? 245 : 20;
        framed[idx] = v;
        framed[idx + 1] = v;
        framed[idx + 2] = v;
        framed[idx + 3] = 255;
      }
    }
    const quad = detectDocumentEdges(framed, width, height);
    expect(quad.confidence).toBeGreaterThan(0.2);
    expect(quad.topLeft.x).toBeLessThan(35);
    expect(quad.bottomRight.x).toBeGreaterThan(65);
  });

  it('keeps EN and TA translation keys in full parity across all 29 tools', () => {
    expect(TOOL_DEFINITIONS).toHaveLength(29);
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const taKeys = Object.keys(TRANSLATIONS.ta).sort();
    expect(taKeys).toEqual(enKeys);

    const toolIds = TOOL_DEFINITIONS.map((d) => d.id).sort();
    expect(Object.keys(TRANSLATIONS.en.tools).sort()).toEqual(toolIds);
    expect(Object.keys(TRANSLATIONS.ta.tools).sort()).toEqual(toolIds);
  });
});
