import {Document, Packer, Paragraph, TextRun} from 'docx';
import {jsPDF} from 'jspdf';
import JSZip from 'jszip';
import {createWorker, OEM} from 'tesseract.js';
import {stripExtension} from '../../utils/format';
import {
  destroyPdfDocument,
  loadPdfDocument,
  renderPdfPageToCanvas,
  yieldToMainThread,
} from '../pdfEngine';
import {convertTxtToPdf} from './textHtmlConverters';

export type OcrLanguage = 'eng' | 'tam' | 'eng+tam';

export interface OcrResult {
  text: string;
  pageCount: number;
  confidence: number;
  txtBlob: Blob;
  docxBlob: Blob;
  pdfBlob: Blob;
}

export interface BatchOcrItemResult {
  fileName: string;
  result: OcrResult;
}

/**
 * Legacy synchronous ASCII-safe PDF builder (kept for compatibility).
 * Prefer buildUnicodeTextPdf for Tamil + English output.
 */
export function buildTextPdf(text: string): Blob {
  const pdf = new jsPDF({unit: 'mm', format: 'a4', orientation: 'portrait', compress: true});
  const margin = 15;
  const maxWidth = pdf.internal.pageSize.getWidth() - margin * 2;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const paragraphs = text.split(/\r?\n/);

  let y = margin + 4;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);

  for (const para of paragraphs) {
    const clean = para.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
    if (!clean.trim()) {
      y += 4;
      continue;
    }
    const lines = pdf.splitTextToSize(clean, maxWidth) as string[];
    for (const line of lines) {
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin + 4;
      }
      pdf.text(line, margin, y);
      y += 5.2;
    }
  }
  return pdf.output('blob');
}

export async function buildUnicodeTextPdf(text: string): Promise<Blob> {
  return convertTxtToPdf(text || '(No text detected)', {
    pageSize: 'a4',
    fontSize: 11,
    marginMm: 15,
  });
}

export async function buildTextDocx(text: string): Promise<Blob> {
  const children = text
    .split(/\r?\n/)
    .map(
      (line) =>
        new Paragraph({
          children: [new TextRun(line)],
          spacing: {after: 120},
        })
    );
  const doc = new Document({
    sections: [{children: children.length > 0 ? children : [new Paragraph('')]}],
  });
  return Packer.toBlob(doc);
}

export async function runOfflineOcr(
  file: File,
  language: OcrLanguage,
  onProgress?: (pct: number, statusText?: string) => void,
  password?: string,
  signal?: AbortSignal
): Promise<OcrResult> {
  if (signal?.aborted) {
    throw new DOMException('Operation cancelled', 'AbortError');
  }

  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  const langCode = language;

  // Strictly local asset paths so zero network requests leave the device
  const worker = await createWorker(langCode, OEM.LSTM_ONLY, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    langPath: '/ocr/lang',
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (m) => {
      if (typeof m.progress === 'number') {
        onProgress?.(Math.min(95, Math.round(m.progress * 100)), m.status);
      }
    },
  });

  const abortListener = () => {
    void worker.terminate();
  };
  signal?.addEventListener('abort', abortListener, {once: true});

  try {
    if (!isPdf) {
      const url = URL.createObjectURL(file);
      try {
        const res = await worker.recognize(url);
        if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
        const text = res.data.text.trim();
        const confidence = Math.round(res.data.confidence ?? 0);
        return {
          text,
          pageCount: 1,
          confidence,
          txtBlob: new Blob([text], {type: 'text/plain;charset=utf-8'}),
          docxBlob: await buildTextDocx(text),
          pdfBlob: await buildUnicodeTextPdf(text || '(No text detected)'),
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    const buffer = await file.arrayBuffer();
    const pdfDoc = await loadPdfDocument(buffer, password);
    const total = pdfDoc.numPages;
    const pageTexts: string[] = [];
    let confSum = 0;

    try {
      for (let p = 1; p <= total; p++) {
        if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
        const canvas = await renderPdfPageToCanvas(pdfDoc, p, 1.8);
        try {
          const res = await worker.recognize(canvas);
          if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
          pageTexts.push(`--- Page ${p} ---\n${res.data.text.trim()}`);
          confSum += res.data.confidence ?? 0;
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
        onProgress?.(Math.round((p / total) * 95), `Page ${p}/${total}`);
        await yieldToMainThread();
      }
    } finally {
      await destroyPdfDocument(pdfDoc);
    }

    const combined = pageTexts.join('\n\n').trim();
    return {
      text: combined,
      pageCount: total,
      confidence: Math.round(confSum / Math.max(1, total)),
      txtBlob: new Blob([combined], {type: 'text/plain;charset=utf-8'}),
      docxBlob: await buildTextDocx(combined),
      pdfBlob: await buildUnicodeTextPdf(combined || '(No text detected)'),
    };
  } catch (err) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    throw err;
  } finally {
    signal?.removeEventListener('abort', abortListener);
    await worker.terminate().catch(() => undefined);
  }
}

export async function runBatchOfflineOcr(
  files: File[],
  language: OcrLanguage,
  onProgress?: (fileIndex: number, totalFiles: number, statusText?: string) => void,
  signal?: AbortSignal
): Promise<{
  items: BatchOcrItemResult[];
  combined: OcrResult;
  zipBlob: Blob;
}> {
  const items: BatchOcrItemResult[] = [];
  const zip = new JSZip();
  const combinedParts: string[] = [];
  let confSum = 0;
  let totalPages = 0;

  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
    const file = files[i];
    onProgress?.(i + 1, files.length, file.name);
    const res = await runOfflineOcr(file, language, undefined, undefined, signal);
    items.push({fileName: file.name, result: res});
    combinedParts.push(`=== ${file.name} ===\n${res.text}`);
    confSum += res.confidence;
    totalPages += res.pageCount;
    zip.file(`${stripExtension(file.name)}_ocr.txt`, await res.txtBlob.arrayBuffer());
  }

  const combinedText = combinedParts.join('\n\n').trim();
  const combined: OcrResult = {
    text: combinedText,
    pageCount: totalPages,
    confidence: Math.round(confSum / Math.max(1, items.length)),
    txtBlob: new Blob([combinedText], {type: 'text/plain;charset=utf-8'}),
    docxBlob: await buildTextDocx(combinedText),
    pdfBlob: await buildUnicodeTextPdf(combinedText || '(No text detected)'),
  };
  const zipBlob = await zip.generateAsync({type: 'blob', mimeType: 'application/zip'});

  return {items, combined, zipBlob};
}
