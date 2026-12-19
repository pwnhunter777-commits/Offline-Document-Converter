// @vitest-environment jsdom
import {beforeAll, describe, expect, it, vi} from 'vitest';
import JSZip from 'jszip';
import {PDFDocument} from 'pdf-lib';
import {TRANSLATIONS} from '../i18n/translations';
import {exportScansToPdf, processScanCanvasFilter} from '../services/converters/docScanner';
import {
  convertSheetsToPdf,
  parseCsvRows,
  parseSpreadsheetFile,
} from '../services/converters/excelToPdf';
import {bundleCompressedImagesZip, compressImagesBatch} from '../services/converters/imageCompress';
import {comparePdfDocuments} from '../services/converters/pdfCompare';
import {
  readPdfMetadata,
  scrubAllPdfMetadata,
  writePdfMetadata,
} from '../services/converters/pdfMetadata';
import {signPdfWithImage} from '../services/converters/pdfSign';
import {buildXlsxFromSheets, convertPdfToExcel} from '../services/converters/pdfToExcel';
import {addPdfWatermark} from '../services/converters/pdfWatermark';
import {convertSlidesToPdf, extractPptxPreview} from '../services/converters/pptxToPdf';
import {exportGraphicToPdf, generateQrAssets} from '../services/converters/qrBarcode';
import {
  createTrackedObjectUrl,
  getTrackedObjectUrlCount,
  revokeAllTrackedObjectUrls,
  revokeExpiredObjectUrls,
  revokeTrackedObjectUrl,
} from '../services/resourceManager';
import {
  DEFAULT_SECURITY_POLICY,
  inspectZipContainerSafety,
  resetSecurityPolicy,
  sanitizeFilename,
  sanitizeHtmlStrict,
  saveSecurityPolicy,
  validateFileSecurity,
} from '../services/security';
import {getSecurityEvents, logSecurityEvent} from '../services/securityLog';
import {clearEntireVault, getVaultStorageSummary, listVaultDocuments} from '../services/documentVaultDb';
import {getCompatibleToolsForKind, TOOL_DEFINITIONS} from '../types';

const SAMPLE_PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='),
  (c) => c.charCodeAt(0)
);

const SAMPLE_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03,
  0x03, 0x03, 0x03, 0x04, 0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
  0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d, 0x0e, 0x12, 0x10, 0x0d,
  0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10, 0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f,
  0x17, 0x18, 0x16, 0x14, 0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x09, 0xff, 0xc4, 0x00, 0x14,
  0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xd2, 0xcf, 0x20, 0xff,
  0xd9,
]);

beforeAll(() => {
  const createStubCtx = (canvas: HTMLCanvasElement): CanvasRenderingContext2D =>
    ({
      canvas,
      fillStyle: '#ffffff',
      strokeStyle: '#000000',
      font: '12px sans-serif',
      textBaseline: 'alphabetic',
      textAlign: 'left',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      miterLimit: 10,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      putImageData: vi.fn(),
      getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      })),
      save: vi.fn(),
      restore: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      translate: vi.fn(),
      transform: vi.fn(),
      setTransform: vi.fn(),
      resetTransform: vi.fn(),
      getTransform: vi.fn(() => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0})),
      createImageData: vi.fn((w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      })),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      arc: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: vi.fn(() => []),
      createLinearGradient: vi.fn(() => ({addColorStop: vi.fn()})),
      createPattern: vi.fn(() => null),
      measureText: (t: string) => ({width: t.length * 6}),
    }) as unknown as CanvasRenderingContext2D;

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement
  ) {
    return createStubCtx(this);
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    () => `data:image/png;base64,${btoa(String.fromCharCode(...SAMPLE_PNG_BYTES))}`
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    cb,
    type
  ) {
    const isPng = type === 'image/png';
    cb(new Blob([isPng ? SAMPLE_PNG_BYTES : SAMPLE_JPEG_BYTES], {type: type ?? 'image/png'}));
  });

  if (typeof globalThis.createImageBitmap !== 'function') {
    globalThis.createImageBitmap = vi.fn(async () => ({
      width: 64,
      height: 64,
      close: vi.fn(),
    })) as unknown as typeof createImageBitmap;
  }

  if (typeof URL.createObjectURL !== 'function') {
    URL.createObjectURL = vi.fn(() => `blob:test/${Math.random().toString(36).slice(2)}`);
  }
  if (typeof URL.revokeObjectURL !== 'function') {
    URL.revokeObjectURL = vi.fn();
  }
});

async function makePdf(name: string, lines: string[] = ['Studio Test Page']): Promise<File> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 600]);
  lines.forEach((line, idx) => {
    page.drawText(line, {x: 40, y: 540 - idx * 24, size: 12});
  });
  const bytes = await doc.save();
  return new File([bytes as unknown as BlobPart], name, {type: 'application/pdf'});
}

async function makeMinimalPptxFile(): Promise<File> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'
  );
  zip.file('ppt/presentation.xml', '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
    <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld><p:spTree><p:sp><p:txBody>
        <a:p><a:r><a:t>Security Architecture Review</a:t></a:r></a:p>
        <a:p><a:r><a:t>All processing remains local</a:t></a:r></a:p>
      </p:txBody></p:sp></p:spTree></p:cSld>
    </p:sld>`
  );
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  return new File([blob], 'deck.pptx', {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

describe('security hardening & validation suite', () => {
  it('sanitizes malicious HTML payloads, SVG vectors, scripts, and unsafe URIs strictly', () => {
    const attack = `
      <div onclick="steal()">Hello</div>
      <script>alert("xss")</script>
      <svg onload="alert(1)"><circle /></svg>
      <iframe src="https://evil.invalid"></iframe>
      <a href="javascript:alert(9)">JS Link</a>
      <a href="vbscript:msgbox(1)">VBS</a>
      <a href="https://trusted.example/report">Trusted</a>
      <a href="mailto:security@example.com">Mail</a>
      <img src="data:text/html,<script>alert(1)</script>" />
      <img src="data:image/png;base64,${btoa('png')}" onerror="evil()" />
    `;
    const result = sanitizeHtmlStrict(attack);
    expect(result.strippedDangerous).toBe(true);
    expect(result.html).not.toContain('<script');
    expect(result.html).not.toContain('<svg');
    expect(result.html).not.toContain('<iframe');
    expect(result.html).not.toContain('onclick');
    expect(result.html).not.toContain('onload');
    expect(result.html).not.toContain('onerror');
    expect(result.html).not.toContain('javascript:');
    expect(result.html).not.toContain('vbscript:');
    expect(result.html).not.toContain('data:text/html');
    expect(result.html).toContain('https://trusted.example/report');
    expect(result.html).toContain('mailto:security@example.com');
    expect(result.html).toContain('rel="noopener noreferrer"');
  });

  it('neutralizes path traversal, control characters, and reserved chars in filenames', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('C:\\Windows\\System32\\..\\secret<1>.pdf')).toBe('secret_1_.pdf');
    expect(sanitizeFilename('...hidden\x00file?.docx')).toBe('hiddenfile_.docx');
    expect(sanitizeFilename('   ', 'fallback.pdf')).toBe('fallback.pdf');
  });

  it('blocks spoofed magic bytes, executable payloads masquerading as CSV, wrong MIME, and oversized files', async () => {
    const spoofedPdf = new File([SAMPLE_PNG_BYTES], 'fake.pdf', {type: 'application/pdf'});
    const res1 = await validateFileSecurity(spoofedPdf, ['pdf']);
    expect(res1.valid).toBe(false);
    expect(res1.reason).toBe('bad_signature');

    const exeAsCsv = new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], 'payload.csv', {
      type: 'text/csv',
    });
    const res2 = await validateFileSecurity(exeAsCsv, ['csv']);
    expect(res2.valid).toBe(false);
    expect(res2.reason).toBe('bad_signature');

    const wrongMime = new File(['%PDF-1.7\n'], 'doc.pdf', {type: 'text/html'});
    const res3 = await validateFileSecurity(wrongMime, ['pdf']);
    expect(res3.valid).toBe(false);
    expect(res3.reason).toBe('mime_mismatch');

    const oversized = {
      name: 'huge.pdf',
      type: 'application/pdf',
      size: (DEFAULT_SECURITY_POLICY.maxFileSizeMb + 5) * 1024 * 1024,
      slice: () => new Blob(['%PDF-1.7']),
    } as unknown as File;
    const res4 = await validateFileSecurity(oversized, ['pdf'], DEFAULT_SECURITY_POLICY);
    expect(res4.valid).toBe(false);
    expect(res4.reason).toBe('size_limit_exceeded');
  });

  it('rejects ZIP archives with path-traversal entries or excessive entry counts', async () => {
    const zipTraversal = new JSZip();
    zipTraversal.file('../evil.txt', 'bad');
    const bufTraversal = await zipTraversal.generateAsync({type: 'arraybuffer'});
    const check1 = await inspectZipContainerSafety(bufTraversal);
    expect(check1.ok).toBe(false);
    expect(check1.reason).toBe('ooxml_structure_invalid');

    const zipMany = new JSZip();
    for (let i = 0; i < 605; i++) {
      zipMany.file(`entry_${i}.txt`, 'x');
    }
    const bufMany = await zipMany.generateAsync({type: 'arraybuffer'});
    const check2 = await inspectZipContainerSafety(bufMany);
    expect(check2.ok).toBe(false);
    expect(check2.reason).toBe('zip_bomb');
  });

  it('enforces configurable security policy clamping and tracked Object URL cleanup', async () => {
    const saved = saveSecurityPolicy({
      maxFileSizeMb: 9999,
      maxBatchTotalSizeMb: 1,
      maxBatchFiles: 1,
      maxZipExpandedMb: 1,
      stripMetadataOnExport: false,
      autoCleanupMinutes: 999,
      autoLockMinutes: 999,
      encryptLocalRecords: true,
    });
    expect(saved.maxFileSizeMb).toBe(500);
    expect(saved.maxBatchTotalSizeMb).toBe(20);
    expect(saved.maxBatchFiles).toBe(2);
    expect(saved.autoCleanupMinutes).toBe(240);
    expect(saved.autoLockMinutes).toBe(60);
    resetSecurityPolicy();

    revokeAllTrackedObjectUrls();
    const u1 = createTrackedObjectUrl(new Blob(['a']), 'test1');
    const u2 = createTrackedObjectUrl(new Blob(['b']), 'test2');
    expect(getTrackedObjectUrlCount()).toBe(2);
    revokeTrackedObjectUrl(u1);
    expect(getTrackedObjectUrlCount()).toBe(1);
    revokeExpiredObjectUrls(0);
    expect(getTrackedObjectUrlCount()).toBe(0);
    revokeTrackedObjectUrl(u2);
  });

  it('degrades gracefully without throwing when IndexedDB is absent', async () => {
    await expect(listVaultDocuments()).resolves.toEqual([]);
    await expect(clearEntireVault()).resolves.toBeUndefined();
    const summary = await getVaultStorageSummary();
    expect(summary.activeCount).toBe(0);
    await expect(
      logSecurityEvent({category: 'policy_updated', severity: 'info', rule: 'test'})
    ).resolves.toBeNull();
    await expect(getSecurityEvents()).resolves.toEqual([]);
  });
});

describe('new Studio converter services & i18n coverage', () => {
  it('converts PDF text into XLSX + formula-safe CSV and parses spreadsheets back into PDF', async () => {
    const pdf = await makePdf('ledger.pdf', ['=CMD|calc  120  240', 'Revenue  500']);
    const excelRes = await convertPdfToExcel(pdf);
    expect(excelRes.pageCount).toBe(1);
    expect(excelRes.xlsxBlob.size).toBeGreaterThan(500);

    const csvText = await excelRes.csvBlob.text();
    // Formula prefix must be neutralized with leading single quote
    expect(csvText).toContain("'=CMD");

    const rebuiltBlob = await buildXlsxFromSheets([
      {sheetName: 'Summary', rows: [['Item', 'Amount'], ['Server', '420']]},
    ]);
    const xlsxFile = new File([rebuiltBlob], 'summary.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    expect((await validateFileSecurity(xlsxFile, ['xlsx'])).valid).toBe(true);

    const parsed = await parseSpreadsheetFile(xlsxFile);
    expect(parsed.sheets).toHaveLength(1);
    expect(parsed.sheets[0].rows[1]).toEqual(['Server', '420']);

    const pdfFromSheet = await convertSheetsToPdf(parsed.sheets, 'landscape');
    const loaded = await PDFDocument.load(await pdfFromSheet.arrayBuffer());
    expect(loaded.getPageCount()).toBe(1);

    expect(parseCsvRows('"A,B",C\n1,2')).toEqual([['A,B', 'C'], ['1', '2']]);
  });

  it('extracts PPTX slide preview safely and exports widescreen PDF', async () => {
    const pptx = await makeMinimalPptxFile();
    expect((await validateFileSecurity(pptx, ['pptx'])).valid).toBe(true);

    const preview = await extractPptxPreview(pptx);
    expect(preview.slides).toHaveLength(1);
    expect(preview.slides[0].title).toBe('Security Architecture Review');
    expect(preview.previewHtml).toContain('All processing remains local');

    const pdfBlob = await convertSlidesToPdf(preview.slides);
    const loaded = await PDFDocument.load(await pdfBlob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(1);
  });

  it('stamps PDF watermarks, edits & scrubs PDF metadata, and embeds PDF signatures', async () => {
    const pdf = await makePdf('contract.pdf');

    const watermarked = await addPdfWatermark(pdf, {
      text: 'CONFIDENTIAL',
      fontSize: 36,
      opacity: 0.25,
      rotation: -45,
      colorHex: '#2563eb',
      layout: 'diagonal',
      pages: 'all',
    });
    expect((await PDFDocument.load(await watermarked.arrayBuffer())).getPageCount()).toBe(1);

    const updatedMetaBlob = await writePdfMetadata(pdf, {
      title: 'Signed NDA',
      author: 'Studio User',
      subject: 'Legal',
      keywords: 'nda,offline',
      creator: 'Studio',
      producer: 'Studio',
    });
    const metaFile = new File([updatedMetaBlob], 'nda.pdf', {type: 'application/pdf'});
    const readBack = await readPdfMetadata(metaFile);
    expect(readBack.title).toBe('Signed NDA');
    expect(readBack.author).toBe('Studio User');

    const scrubbedBlob = await scrubAllPdfMetadata(metaFile);
    const scrubbedMeta = await readPdfMetadata(
      new File([scrubbedBlob], 'clean.pdf', {type: 'application/pdf'})
    );
    expect(scrubbedMeta.title).toBe('');
    expect(scrubbedMeta.author).toBe('');

    const signedBlob = await signPdfWithImage(pdf, SAMPLE_PNG_BYTES, 'png', {
      xRatio: 0.6,
      yRatio: 0.7,
      widthRatio: 0.25,
      pages: [1],
    });
    expect((await PDFDocument.load(await signedBlob.arrayBuffer())).getPageCount()).toBe(1);
  });

  it('compresses images, scans documents to PDF, compares PDFs, and generates QR graphics', async () => {
    const imgFile = new File([SAMPLE_JPEG_BYTES], 'photo.jpg', {type: 'image/jpeg'});
    const compressed = await compressImagesBatch([imgFile], {
      format: 'image/jpeg',
      quality: 0.8,
      maxWidthOrHeight: 1200,
    });
    expect(compressed).toHaveLength(1);
    const zipBlob = await bundleCompressedImagesZip(compressed);
    expect(zipBlob.size).toBeGreaterThan(50);

    const filteredScan = await processScanCanvasFilter(imgFile, 'bw-document', 1);
    const scanPdf = await exportScansToPdf([filteredScan.blob]);
    expect((await PDFDocument.load(await scanPdf.arrayBuffer())).getPageCount()).toBe(1);

    const pdfA = await makePdf('v1.pdf', ['Line One', 'Removed Line']);
    const pdfB = await makePdf('v2.pdf', ['Line One', 'Added Line']);
    const compare = await comparePdfDocuments(pdfA, pdfB);
    expect(compare.pages).toHaveLength(1);
    expect(compare.pages[0].addedLines).toContain('Added Line');
    expect(compare.pages[0].removedLines).toContain('Removed Line');

    const qr = await generateQrAssets({
      text: 'https://offline-studio.local',
      size: 256,
      errorCorrectionLevel: 'M',
      darkColor: '#0f172a',
      lightColor: '#ffffff',
    });
    expect(qr.svgString).toContain('<svg');
    const qrPdf = exportGraphicToPdf(qr.pngDataUrl, 'Offline QR');
    expect(qrPdf.size).toBeGreaterThan(300);
  });

  it('maintains complete EN/TA dictionary parity and compatible tool routing for all 29 tools', () => {
    expect(TOOL_DEFINITIONS).toHaveLength(29);
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const taKeys = Object.keys(TRANSLATIONS.ta).sort();
    expect(taKeys).toEqual(enKeys);
    expect(Object.keys(TRANSLATIONS.en.tools).sort()).toEqual(
      TOOL_DEFINITIONS.map((d) => d.id).sort()
    );
    expect(getCompatibleToolsForKind('xlsx', 1)).toEqual(['excel-to-pdf']);
    expect(getCompatibleToolsForKind('pptx', 1)).toEqual(['pptx-to-pdf']);
    expect(getCompatibleToolsForKind('pdf', 2)).toEqual([
      'merge-pdf',
      'pdf-compare',
      'compress-pdf',
      'ocr-tool',
      'batch-convert',
    ]);
  });
});
