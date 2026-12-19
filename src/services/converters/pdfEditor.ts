import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';

export type AnnotationKind =
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'freehand'
  | 'image';

export interface EditorAnnotation {
  id: string;
  pageId: string;
  kind: AnnotationKind;
  /** Normalized coordinates (0..1 relative to displayed page width/height, origin top-left) */
  x: number;
  y: number;
  width?: number;
  height?: number;
  x2?: number;
  y2?: number;
  points?: Array<{x: number; y: number}>;
  text?: string;
  color: string;
  fontSize?: number;
  strokeWidth?: number;
  opacity?: number;
  imageDataUrl?: string;
}

export interface EditorPageItem {
  id: string;
  sourcePageIndex: number; // 0-based index in original PDF
  rotationOffset: number; // additional clockwise degrees: 0, 90, 180, 270
}

export interface EditorBookmark {
  id: string;
  title: string;
  pageNumber: number; // 1-based page number in exported PDF
}

export interface EditorPageNumberOptions {
  enabled: boolean;
  position: 'bottom-center' | 'bottom-right' | 'top-right';
  fontSize: number;
  prefix: string;
}

function hexToRgbTuple(hex: string): {r: number; g: number; b: number} {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return {r: 0.14, g: 0.39, b: 0.92};
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function dataUrlToBytes(dataUrl: string): {bytes: Uint8Array; isPng: boolean} {
  const isPng = dataUrl.startsWith('data:image/png');
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {bytes, isPng};
}

function sanitizePdfText(input: string): string {
  // Standard PDF Helvetica encodes WinAnsi; replace unsupported control chars safely
  return input.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
}

/**
 * Attach a real PDF Outlines (bookmarks) tree to a pdf-lib PDFDocument.
 */
function attachBookmarks(pdfDoc: PDFDocument, bookmarks: EditorBookmark[]): void {
  const valid = bookmarks.filter(
    (b) => b.title.trim().length > 0 && b.pageNumber >= 1 && b.pageNumber <= pdfDoc.getPageCount()
  );
  if (valid.length === 0) return;

  const ctx = pdfDoc.context;
  const outlineRootRef = ctx.nextRef();
  const itemRefs = valid.map(() => ctx.nextRef());
  const pages = pdfDoc.getPages();

  valid.forEach((bm, idx) => {
    const pageRef = pages[bm.pageNumber - 1].ref;
    const dest = PDFArray.withContext(ctx);
    dest.push(pageRef);
    dest.push(PDFName.of('Fit'));

    const itemDict = PDFDict.withContext(ctx);
    itemDict.set(PDFName.of('Title'), PDFString.of(bm.title.trim()));
    itemDict.set(PDFName.of('Parent'), outlineRootRef);
    itemDict.set(PDFName.of('Dest'), dest);
    if (idx > 0) itemDict.set(PDFName.of('Prev'), itemRefs[idx - 1]);
    if (idx < itemRefs.length - 1) itemDict.set(PDFName.of('Next'), itemRefs[idx + 1]);
    ctx.assign(itemRefs[idx], itemDict);
  });

  const outlineRoot = PDFDict.withContext(ctx);
  outlineRoot.set(PDFName.of('Type'), PDFName.of('Outlines'));
  outlineRoot.set(PDFName.of('First'), itemRefs[0]);
  outlineRoot.set(PDFName.of('Last'), itemRefs[itemRefs.length - 1]);
  outlineRoot.set(PDFName.of('Count'), PDFNumber.of(valid.length));
  ctx.assign(outlineRootRef, outlineRoot);
  pdfDoc.catalog.set(PDFName.of('Outlines'), outlineRootRef);
}

export async function exportEditedPdf(
  sourceFile: File,
  pages: EditorPageItem[],
  annotations: EditorAnnotation[],
  bookmarks: EditorBookmark[],
  pageNumbers: EditorPageNumberOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  if (pages.length === 0) {
    throw new Error('Cannot export a PDF with zero pages.');
  }

  onProgress?.(10);
  const srcBytes = await sourceFile.arrayBuffer();
  const srcDoc = await PDFDocument.load(srcBytes, {ignoreEncryption: false});
  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);
  const total = pages.length;

  const copiedPages = await outDoc.copyPages(
    srcDoc,
    pages.map((p) => p.sourcePageIndex)
  );

  for (let i = 0; i < total; i++) {
    const item = pages[i];
    const page = copiedPages[i];
    const currentRot = page.getRotation().angle;
    if (item.rotationOffset !== 0) {
      page.setRotation(degrees((currentRot + item.rotationOffset) % 360));
    }
    outDoc.addPage(page);

    const {width: pW, height: pH} = page.getSize();
    const pageAnns = annotations.filter((a) => a.pageId === item.id);

    for (const ann of pageAnns) {
      const col = hexToRgbTuple(ann.color);
      const pdfColor = rgb(col.r, col.g, col.b);
      const opacity = Math.max(0.05, Math.min(1, ann.opacity ?? 1));
      const stroke = Math.max(1, ann.strokeWidth ?? 2);

      const x = ann.x * pW;
      const yTop = ann.y * pH;
      const w = (ann.width ?? 0.15) * pW;
      const h = (ann.height ?? 0.04) * pH;

      if (ann.kind === 'text' && ann.text?.trim()) {
        const size = Math.max(8, Math.min(72, ann.fontSize ?? 16));
        const lines = sanitizePdfText(ann.text).split(/\r?\n/);
        lines.forEach((line, li) => {
          page.drawText(line, {
            x,
            y: Math.max(4, pH - yTop - size - li * (size * 1.25)),
            size,
            font,
            color: pdfColor,
            opacity,
          });
        });
      } else if (ann.kind === 'highlight') {
        page.drawRectangle({
          x,
          y: pH - yTop - h,
          width: w,
          height: h,
          color: pdfColor,
          opacity: Math.min(0.45, opacity),
        });
      } else if (ann.kind === 'underline') {
        const lineY = pH - yTop - h;
        page.drawLine({
          start: {x, y: lineY},
          end: {x: x + w, y: lineY},
          thickness: stroke,
          color: pdfColor,
          opacity,
        });
      } else if (ann.kind === 'strikethrough') {
        const lineY = pH - yTop - h / 2;
        page.drawLine({
          start: {x, y: lineY},
          end: {x: x + w, y: lineY},
          thickness: stroke,
          color: pdfColor,
          opacity,
        });
      } else if (ann.kind === 'rect') {
        page.drawRectangle({
          x,
          y: pH - yTop - h,
          width: w,
          height: h,
          borderColor: pdfColor,
          borderWidth: stroke,
          borderOpacity: opacity,
        });
      } else if (ann.kind === 'ellipse') {
        page.drawEllipse({
          x: x + w / 2,
          y: pH - yTop - h / 2,
          xScale: Math.max(2, w / 2),
          yScale: Math.max(2, h / 2),
          borderColor: pdfColor,
          borderWidth: stroke,
          borderOpacity: opacity,
        });
      } else if (ann.kind === 'line' || ann.kind === 'arrow') {
        const x2 = (ann.x2 ?? ann.x + 0.15) * pW;
        const y2Top = (ann.y2 ?? ann.y) * pH;
        const y1 = pH - yTop;
        const y2 = pH - y2Top;
        page.drawLine({
          start: {x, y: y1},
          end: {x: x2, y: y2},
          thickness: stroke,
          color: pdfColor,
          opacity,
        });
        if (ann.kind === 'arrow') {
          const angle = Math.atan2(y2 - y1, x2 - x);
          const headLen = Math.max(8, stroke * 4);
          page.drawLine({
            start: {x: x2, y: y2},
            end: {
              x: x2 - headLen * Math.cos(angle - Math.PI / 6),
              y: y2 - headLen * Math.sin(angle - Math.PI / 6),
            },
            thickness: stroke,
            color: pdfColor,
            opacity,
          });
          page.drawLine({
            start: {x: x2, y: y2},
            end: {
              x: x2 - headLen * Math.cos(angle + Math.PI / 6),
              y: y2 - headLen * Math.sin(angle + Math.PI / 6),
            },
            thickness: stroke,
            color: pdfColor,
            opacity,
          });
        }
      } else if (ann.kind === 'freehand' && ann.points && ann.points.length >= 2) {
        for (let pi = 1; pi < ann.points.length; pi++) {
          const p0 = ann.points[pi - 1];
          const p1 = ann.points[pi];
          page.drawLine({
            start: {x: p0.x * pW, y: pH - p0.y * pH},
            end: {x: p1.x * pW, y: pH - p1.y * pH},
            thickness: stroke,
            color: pdfColor,
            opacity,
          });
        }
      } else if (ann.kind === 'image' && ann.imageDataUrl) {
        try {
          const {bytes, isPng} = dataUrlToBytes(ann.imageDataUrl);
          const img = isPng ? await outDoc.embedPng(bytes) : await outDoc.embedJpg(bytes);
          page.drawImage(img, {
            x,
            y: pH - yTop - h,
            width: w,
            height: h,
            opacity,
          });
        } catch {
          // Skip invalid embedded image bytes without breaking export
        }
      }
    }

    if (pageNumbers.enabled) {
      const label = sanitizePdfText(`${pageNumbers.prefix}${i + 1} / ${total}`);
      const size = Math.max(8, Math.min(24, pageNumbers.fontSize));
      const textWidth = font.widthOfTextAtSize(label, size);
      let nx = (pW - textWidth) / 2;
      let ny = 18;
      if (pageNumbers.position === 'bottom-right') {
        nx = Math.max(12, pW - textWidth - 24);
        ny = 18;
      } else if (pageNumbers.position === 'top-right') {
        nx = Math.max(12, pW - textWidth - 24);
        ny = Math.max(18, pH - size - 18);
      }
      page.drawText(label, {x: nx, y: ny, size, font, color: rgb(0.28, 0.33, 0.41)});
    }

    onProgress?.(15 + Math.round(((i + 1) / total) * 75));
  }

  attachBookmarks(outDoc, bookmarks);
  onProgress?.(95);
  const bytes = await outDoc.save({useObjectStreams: true});
  onProgress?.(100);
  return new Blob([bytes as unknown as BlobPart], {type: 'application/pdf'});
}
