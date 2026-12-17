// @vitest-environment jsdom
import {beforeAll, describe, expect, it, vi} from 'vitest';
import JSZip from 'jszip';
import {Document, HeadingLevel, Packer, Paragraph, TextRun} from 'docx';
import {PDFDocument} from 'pdf-lib';
import {TRANSLATIONS} from '../i18n/translations';
import {compressPdfFile} from '../services/converters/compressPdf';
import {extractPdfPages} from '../services/converters/extractPdfPages';
import {convertImagesToPdf} from '../services/converters/imageToPdf';
import {mergePdfFiles} from '../services/converters/mergePdf';
import {bundleImagesAsZip, convertPdfPagesToImages} from '../services/converters/pdfToImage';
import {convertPdfToWord} from '../services/converters/pdfToWord';
import {removePdfPages} from '../services/converters/removePdfPages';
import {rotatePdfPages} from '../services/converters/rotatePdf';
import {bundleSplitOutputsAsZip, splitPdfByGroups} from '../services/converters/splitPdf';
import {
  convertWordHtmlToPdf,
  extractWordPreview,
  sanitizeWordHtml,
} from '../services/converters/wordToPdf';
import {isPdfEncryptedError, PdfPasswordError} from '../services/pdfEngine';
import {TOOL_DEFINITIONS} from '../types';
import {
  detectValidFileKind,
  formatBytes,
  formatDateTime,
  generateId,
  parseFlatPages,
  parsePageRangeGroups,
  stripExtension,
  verifyFileSignature,
} from '../utils/format';

// 1x1 transparent PNG
const SAMPLE_PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='),
  (c) => c.charCodeAt(0)
);

// Minimal valid 1x1 JPEG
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
  // Lightweight Canvas 2D & createImageBitmap mocks for jsdom where Cairo/native canvas is absent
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
      getImageData: vi.fn(() => ({data: new Uint8ClampedArray(4), width: 1, height: 1})),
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
        data: new Uint8ClampedArray(w * h * 4),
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
      width: 100,
      height: 80,
      close: vi.fn(),
    })) as unknown as typeof createImageBitmap;
  }
});

async function createSamplePdfFile(
  name: string,
  pageCount: number,
  options?: {
    title?: string;
    author?: string;
    subject?: string;
    linesPerPage?: string[];
  }
): Promise<File> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([400, 600]);
    const lines = options?.linesPerPage ?? [`Sample page ${i + 1}`, `• Bullet item on page ${i + 1}`];
    lines.forEach((line, idx) => {
      page.drawText(line, {
        x: 40,
        y: 540 - idx * 24,
        size: idx === 0 ? 18 : 11,
      });
    });
  }
  if (options?.title) doc.setTitle(options.title);
  if (options?.author) doc.setAuthor(options.author);
  if (options?.subject) doc.setSubject(options.subject);

  const bytes = await doc.save();
  return new File([bytes as unknown as BlobPart], name, {type: 'application/pdf'});
}

describe('formatting and range utilities', () => {
  it('formats bytes, strips extensions, generates IDs, and formats timestamps', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024 * 2)).toBe('2.0 MB');

    expect(stripExtension('report.final.pdf')).toBe('report.final');
    expect(stripExtension('noext')).toBe('noext');
    expect(generateId().length).toBeGreaterThan(5);
    expect(formatDateTime(Date.UTC(2025, 0, 15, 10, 30), 'en').length).toBeGreaterThan(0);
    expect(formatDateTime(Date.UTC(2025, 0, 15, 10, 30), 'ta').length).toBeGreaterThan(0);
  });

  it('parses comma-separated groups and single pages', () => {
    expect(parsePageRangeGroups('1-3, 5, 6-7', 10)).toEqual([[1, 2, 3], [5], [6, 7]]);
  });

  it('rejects empty, reversed, out-of-range, and malformed expressions', () => {
    expect(parsePageRangeGroups('', 10)).toBeNull();
    expect(parsePageRangeGroups('5-2', 10)).toBeNull();
    expect(parsePageRangeGroups('0, 2', 10)).toBeNull();
    expect(parsePageRangeGroups('1-11', 10)).toBeNull();
    expect(parsePageRangeGroups('abc', 10)).toBeNull();
  });

  it('flattens, deduplicates, and sorts pages in parseFlatPages', () => {
    expect(parseFlatPages('5, 2-4, 3, 1', 8)).toEqual([1, 2, 3, 4, 5]);
    expect(parseFlatPages('1-9', 8)).toBeNull();
  });
});

describe('file signature verification & encryption detection', () => {
  it('accepts %PDF- at offset 0 and within the first 1024 bytes', async () => {
    const standard = new File(['%PDF-1.7\n...'], 'doc.pdf', {type: 'application/pdf'});
    expect(await verifyFileSignature(standard, 'pdf')).toBe(true);

    const prefix = new Uint8Array(128).fill(0x20);
    const header = new TextEncoder().encode('%PDF-1.4\n');
    const combined = new Uint8Array(prefix.length + header.length);
    combined.set(prefix, 0);
    combined.set(header, prefix.length);
    const offsetPdf = new File([combined], 'offset.pdf', {type: 'application/pdf'});
    expect(await verifyFileSignature(offsetPdf, 'pdf')).toBe(true);
  });

  it('rejects PDF headers beyond 1024 bytes or non-PDF files', async () => {
    const prefix = new Uint8Array(1100).fill(0x20);
    const header = new TextEncoder().encode('%PDF-1.7');
    const tooFar = new Uint8Array(prefix.length + header.length);
    tooFar.set(prefix, 0);
    tooFar.set(header, prefix.length);
    expect(
      await verifyFileSignature(new File([tooFar], 'late.pdf', {type: 'application/pdf'}), 'pdf')
    ).toBe(false);

    const fakePdf = new File(['not a pdf'], 'fake.pdf', {type: 'application/pdf'});
    expect(await verifyFileSignature(fakePdf, 'pdf')).toBe(false);
  });

  it('detects PNG, JPEG, WEBP, and DOCX signatures accurately', async () => {
    const png = new File([SAMPLE_PNG_BYTES], 'photo.png', {type: 'image/png'});
    const jpg = new File([SAMPLE_JPEG_BYTES], 'photo.jpg', {type: 'image/jpeg'});
    const webp = new File(
      [new TextEncoder().encode('RIFF\x00\x00\x00\x00WEBP')],
      'photo.webp',
      {type: 'image/webp'}
    );
    const docxZip = new JSZip();
    docxZip.file('word/document.xml', '<w:document/>');
    const docxBytes = await docxZip.generateAsync({type: 'uint8array'});
    const docx = new File([docxBytes as unknown as BlobPart], 'doc.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const fakePkStub = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14])], 'stub.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const empty = new File([], 'empty.pdf', {type: 'application/pdf'});

    expect(await detectValidFileKind(png)).toBe('image');
    expect(await detectValidFileKind(jpg)).toBe('image');
    expect(await detectValidFileKind(webp)).toBe('image');
    expect(await detectValidFileKind(docx)).toBe('docx');
    expect(await detectValidFileKind(fakePkStub)).toBeNull();
    expect(await detectValidFileKind(empty)).toBeNull();
  });

  it('identifies password/encryption errors accurately', () => {
    expect(isPdfEncryptedError(new PdfPasswordError(false))).toBe(true);
    expect(isPdfEncryptedError(new PdfPasswordError(true))).toBe(true);
    const pwEx = new Error('Need password');
    pwEx.name = 'PasswordException';
    expect(isPdfEncryptedError(pwEx)).toBe(true);
    expect(isPdfEncryptedError(new Error('Normal IO failure'))).toBe(false);
  });
});

describe('HTML sanitization & Word-to-PDF conversion', () => {
  it('sanitizes dangerous tags, event handlers, and unsafe hrefs while keeping safe links', () => {
    const dirty = `
      <h1 onclick="alert(1)" style="color:red">Report</h1>
      <script>window.hacked = true;</script>
      <iframe src="https://evil.example"></iframe>
      <p>
        <a href="javascript:alert(2)">Bad Link</a>
        <a href="https://example.org/docs">Good HTTPS</a>
        <a href="mailto:user@example.org">Mail</a>
        <a href="#section">Anchor</a>
      </p>
      <img src="data:image/png;base64,${btoa('abc')}" onerror="alert(3)" />
    `;
    const clean = sanitizeWordHtml(dirty);

    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('style=');
    expect(clean).toContain('href="https://example.org/docs"');
    expect(clean).toContain('href="mailto:user@example.org"');
    expect(clean).toContain('href="#section"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it('converts sanitized HTML with headings, lists, tables, Tamil script, and links into a valid PDF', async () => {
    const html = `
      <h1>Project Overview</h1>
      <p>Summary with <strong>bold</strong>, <em>italic</em>, and <a href="https://example.org">link</a>.</p>
      <p>தமிழ் ஆவண சோதனை</p>
      <ul><li>First point</li><li>Second point</li></ul>
      <ol><li>Step one</li><li>Step two</li></ol>
      <blockquote>Important quote</blockquote>
      <table>
        <thead><tr><th>Column A</th><th>Column B</th></tr></thead>
        <tbody><tr><td>Value 1</td><td>Value 2</td></tr></tbody>
      </table>
    `;

    const blob = await convertWordHtmlToPdf(html);
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(500);

    const loaded = await PDFDocument.load(await blob.arrayBuffer());
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('extracts and sanitizes HTML preview from a real DOCX file', async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              heading: HeadingLevel.HEADING_1,
              children: [new TextRun('Annual Summary')],
            }),
            new Paragraph({
              children: [new TextRun('Offline conversion verified.')],
            }),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(doc);
    const docxFile = new File([blob], 'summary.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const preview = await extractWordPreview(docxFile);
    expect(preview.html).toContain('Annual Summary');
    expect(preview.html).toContain('Offline conversion verified.');
  });

  it('aborts Word-to-PDF conversion cleanly when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      convertWordHtmlToPdf('<p>Hello</p>', undefined, controller.signal)
    ).rejects.toThrow(/cancelled/i);
  });
});

describe('Image-to-PDF conversion', () => {
  it('combines PNG and JPEG images into a multi-page PDF with configurable layout', async () => {
    const pngFile = new File([SAMPLE_PNG_BYTES], 'one.png', {type: 'image/png'});
    const jpgFile = new File([SAMPLE_JPEG_BYTES], 'two.jpg', {type: 'image/jpeg'});

    const pdfBlob = await convertImagesToPdf([pngFile, jpgFile], {
      pageSize: 'a4',
      orientation: 'portrait',
      margin: 'small',
      imageFit: 'contain',
    });

    const loaded = await PDFDocument.load(await pdfBlob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(2);

    const fitBlob = await convertImagesToPdf([pngFile], {
      pageSize: 'fit',
      orientation: 'auto',
      margin: 'none',
      imageFit: 'cover',
    });
    const fitDoc = await PDFDocument.load(await fitBlob.arrayBuffer());
    expect(fitDoc.getPageCount()).toBe(1);
  });
});

describe('PDF converter services', () => {
  it('merges multiple PDFs and preserves total page count', async () => {
    const a = await createSamplePdfFile('a.pdf', 2);
    const b = await createSamplePdfFile('b.pdf', 3);

    const merged = await mergePdfFiles([a, b]);
    expect(merged.totalPages).toBe(5);

    const loaded = await PDFDocument.load(await merged.blob.arrayBuffer());
    expect(loaded.getPageCount()).toBe(5);
  });

  it('throws when merging fewer than two PDFs', async () => {
    const a = await createSamplePdfFile('only.pdf', 2);
    await expect(mergePdfFiles([a])).rejects.toThrow();
  });

  it('splits a PDF into expected groups and bundles ZIP with unique names', async () => {
    const src = await createSamplePdfFile('book.pdf', 4);
    const outputs = await splitPdfByGroups(src, [[1, 2], [3, 4], [1, 2]]);
    expect(outputs).toHaveLength(3);
    expect(outputs[0].pageCount).toBe(2);
    expect(outputs[1].fileName).toBe('book_p3-4.pdf');

    const second = await PDFDocument.load(await outputs[1].blob.arrayBuffer());
    expect(second.getPageCount()).toBe(2);

    const zipBlob = await bundleSplitOutputsAsZip(outputs);
    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    expect(Object.keys(zip.files)).toHaveLength(3);
  });

  it('removes specified pages and guards against removing all pages', async () => {
    const src = await createSamplePdfFile('notes.pdf', 3);
    const cleanedBlob = await removePdfPages(src, [2]);
    const cleaned = await PDFDocument.load(await cleanedBlob.arrayBuffer());
    expect(cleaned.getPageCount()).toBe(2);

    await expect(removePdfPages(src, [1, 2, 3])).rejects.toThrow();
  });

  it('extracts specified pages in order and validates selection', async () => {
    const src = await createSamplePdfFile('slides.pdf', 4);
    const extractedBlob = await extractPdfPages(src, [3, 1]);
    const extracted = await PDFDocument.load(await extractedBlob.arrayBuffer());
    expect(extracted.getPageCount()).toBe(2);

    await expect(extractPdfPages(src, [])).rejects.toThrow();
    await expect(extractPdfPages(src, [99])).rejects.toThrow();
  });

  it('rotates only targeted pages and all pages accurately', async () => {
    const src = await createSamplePdfFile('scan.pdf', 3);
    const rotatedBlob = await rotatePdfPages(src, 90, [2]);
    const rotated = await PDFDocument.load(await rotatedBlob.arrayBuffer());
    const pages = rotated.getPages();

    expect(pages[0].getRotation().angle).toBe(0);
    expect(pages[1].getRotation().angle).toBe(90);
    expect(pages[2].getRotation().angle).toBe(0);

    const allRotatedBlob = await rotatePdfPages(src, 180, 'all');
    const allRotated = await PDFDocument.load(await allRotatedBlob.arrayBuffer());
    expect(allRotated.getPages().every((p) => p.getRotation().angle === 180)).toBe(true);
  });

  it('strips metadata on the output PDF during lossless compression', async () => {
    const src = await createSamplePdfFile('meta.pdf', 2, {
      title: 'Confidential Report',
      author: 'Jane Doe',
      subject: 'Finance',
    });

    const res = await compressPdfFile(src, 'lossless');
    const compressed = await PDFDocument.load(await res.blob.arrayBuffer());

    expect(compressed.getPageCount()).toBe(2);
    expect(compressed.getTitle() ?? '').toBe('');
    expect(compressed.getAuthor() ?? '').toBe('');
    expect(compressed.getSubject() ?? '').toBe('');
  });

  it('rasterizes PDF pages in high compression mode and preserves page count', async () => {
    const src = await createSamplePdfFile('raster.pdf', 2);
    const res = await compressPdfFile(src, 'high');
    const compressed = await PDFDocument.load(await res.blob.arrayBuffer());
    expect(compressed.getPageCount()).toBe(2);
    expect(res.compressedSize).toBeGreaterThan(0);
  });

  it('extracts text/bullets from PDF into a valid DOCX in convertPdfToWord', async () => {
    const src = await createSamplePdfFile('article.pdf', 1, {
      linesPerPage: [
        'Quarterly Report',
        'This is a regular body paragraph extracted from the PDF.',
        '• Bullet item one',
        '– Bullet item two',
      ],
    });

    const result = await convertPdfToWord(src);
    expect(result.pageCount).toBe(1);
    expect(result.previewText).toContain('Quarterly Report');
    expect(result.totalCharacters).toBeGreaterThan(20);
    expect(result.blob.size).toBeGreaterThan(1000);

    const docxZip = await JSZip.loadAsync(await result.blob.arrayBuffer());
    const docXml = await docxZip.file('word/document.xml')?.async('text');
    expect(docXml).toContain('Quarterly Report');
    expect(docXml).toContain('Bullet item one');
  });

  it('exports PDF pages to PNG/JPEG images and bundles ZIP archive', async () => {
    const src = await createSamplePdfFile('export.pdf', 2);
    const images = await convertPdfPagesToImages(src, [1, 2], {
      format: 'png',
      quality: 0.9,
      scale: 1,
    });
    expect(images).toHaveLength(2);
    expect(images[0].fileName).toBe('export_page_1.png');
    expect(images[1].fileName).toBe('export_page_2.png');

    const zipBlob = await bundleImagesAsZip(images);
    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['export_page_1.png', 'export_page_2.png']);
  });
});

describe('i18n translation parity', () => {
  it('keeps identical non-empty keys across English and Tamil dictionaries', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const taKeys = Object.keys(TRANSLATIONS.ta).sort();
    expect(taKeys).toEqual(enKeys);

    for (const tool of TOOL_DEFINITIONS) {
      expect(TRANSLATIONS.en.tools[tool.id].name.trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.ta.tools[tool.id].name.trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.en.tools[tool.id].shortDesc.trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.ta.tools[tool.id].shortDesc.trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.en.tools[tool.id].actionLabel.trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.ta.tools[tool.id].actionLabel.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('historyDb graceful degradation', () => {
  it('handles missing indexedDB gracefully on reads and writes', async () => {
    const {
      addHistoryRecord,
      clearHistoryRecords,
      deleteHistoryRecord,
      getHistoryRecords,
    } = await import('../services/historyDb');
    await expect(
      addHistoryRecord({
        id: 'test-1',
        fileName: 'a.pdf + b.pdf',
        outputFileName: 'merged.pdf',
        toolId: 'merge-pdf',
        conversionType: 'Merge PDF',
        inputSize: 2048,
        outputSize: 1800,
        timestamp: Date.now(),
        status: 'success',
      })
    ).resolves.toBeUndefined();

    const records = await getHistoryRecords();
    expect(records).toEqual([]);
    await expect(deleteHistoryRecord('test-1')).rejects.toThrow(/IndexedDB/i);
    await expect(clearHistoryRecords()).rejects.toThrow(/IndexedDB/i);
  });
});

