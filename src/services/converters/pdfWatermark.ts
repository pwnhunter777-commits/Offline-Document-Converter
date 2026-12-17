import {PDFDocument, StandardFonts, degrees, rgb} from 'pdf-lib';
import {PdfEncryptedUnsupportedError, isPdfEncryptedError, yieldToMainThread} from '../pdfEngine';

export interface WatermarkOptions {
  text: string;
  fontSize: number;
  opacity: number;
  rotation: number;
  colorHex: string;
  layout: 'diagonal' | 'tiled';
  pages: number[] | 'all';
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0.15, 0.39, 0.92];
}

export async function addPdfWatermark(
  file: File,
  options: WatermarkOptions,
  _password?: string,
  signal?: AbortSignal
): Promise<Blob> {
  if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
  const trimmedText = options.text.trim();
  if (!trimmedText) {
    throw new Error('Watermark text cannot be empty.');
  }

  const rawBytes = await file.arrayBuffer();
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(rawBytes, {
      ignoreEncryption: false,
    });
  } catch (err) {
    if (isPdfEncryptedError(err)) throw new PdfEncryptedUnsupportedError();
    throw err;
  }

  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const [r, g, b] = hexToRgbTuple(options.colorHex);
  const color = rgb(r, g, b);
  const opacity = Math.max(0.05, Math.min(1, options.opacity));
  const safeText = trimmedText.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  const fontSize = Math.max(10, Math.min(120, options.fontSize));
  const pageCount = doc.getPageCount();
  const targets =
    options.pages === 'all'
      ? Array.from({length: pageCount}, (_, i) => i + 1)
      : options.pages.filter((p) => p >= 1 && p <= pageCount);

  for (const p of targets) {
    if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
    const page = doc.getPage(p - 1);
    const {width, height} = page.getSize();
    const textWidth = font.widthOfTextAtSize(safeText, fontSize);

    if (options.layout === 'tiled') {
      const stepX = Math.max(140, textWidth + 70);
      const stepY = Math.max(120, fontSize * 3.2);
      for (let x = 24; x < width; x += stepX) {
        for (let y = 32; y < height; y += stepY) {
          page.drawText(safeText, {
            x,
            y,
            size: fontSize * 0.65,
            font,
            color,
            opacity,
            rotate: degrees(options.rotation),
          });
        }
      }
    } else {
      page.drawText(safeText, {
        x: Math.max(20, (width - textWidth * Math.cos((options.rotation * Math.PI) / 180)) / 2),
        y: height / 2,
        size: fontSize,
        font,
        color,
        opacity,
        rotate: degrees(options.rotation),
      });
    }
    await yieldToMainThread();
  }

  const saved = await doc.save();
  return new Blob([saved as unknown as BlobPart], {type: 'application/pdf'});
}
