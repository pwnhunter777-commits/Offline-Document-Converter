import {PDFDocument} from 'pdf-lib';
import {PdfEncryptedUnsupportedError, isPdfEncryptedError, yieldToMainThread} from '../pdfEngine';

export interface SignaturePlacement {
  /** Normalized 0..1 horizontal center or left offset from page left */
  xRatio: number;
  /** Normalized 0..1 distance from page TOP */
  yRatio: number;
  /** Width relative to page width (e.g. 0.25 = 25% of page width) */
  widthRatio: number;
  /** 1-indexed page numbers to stamp */
  pages: number[];
}

export async function signPdfWithImage(
  pdfFile: File,
  signaturePngOrJpgBytes: Uint8Array,
  imageType: 'png' | 'jpeg',
  placement: SignaturePlacement,
  _password?: string,
  signal?: AbortSignal
): Promise<Blob> {
  if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
  const rawBytes = await pdfFile.arrayBuffer();

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(rawBytes, {
      ignoreEncryption: false,
    });
  } catch (err) {
    if (isPdfEncryptedError(err)) throw new PdfEncryptedUnsupportedError();
    throw err;
  }

  const embedded =
    imageType === 'png'
      ? await doc.embedPng(signaturePngOrJpgBytes)
      : await doc.embedJpg(signaturePngOrJpgBytes);

  const pageCount = doc.getPageCount();
  const targetPages =
    placement.pages.length > 0
      ? placement.pages.filter((p) => p >= 1 && p <= pageCount)
      : [pageCount];

  const aspectRatio = embedded.height / Math.max(1, embedded.width);

  for (const pageNum of targetPages) {
    if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
    const page = doc.getPage(pageNum - 1);
    const {width: pageW, height: pageH} = page.getSize();
    const drawW = Math.max(24, Math.min(pageW * 0.85, pageW * placement.widthRatio));
    const drawH = drawW * aspectRatio;

    const x = Math.max(0, Math.min(pageW - drawW, pageW * placement.xRatio));
    // Convert top-down UI yRatio into PDF bottom-left coordinate system
    const yFromTop = pageH * placement.yRatio;
    const y = Math.max(0, Math.min(pageH - drawH, pageH - yFromTop - drawH));

    page.drawImage(embedded, {x, y, width: drawW, height: drawH});
    await yieldToMainThread();
  }

  const saved = await doc.save();
  return new Blob([saved as unknown as BlobPart], {type: 'application/pdf'});
}
