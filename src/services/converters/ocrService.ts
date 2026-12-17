import {Document, Packer, Paragraph, TextRun} from 'docx';
import {jsPDF} from 'jspdf';
import {createWorker, OEM} from 'tesseract.js';
import {
  destroyPdfDocument,
  loadPdfDocument,
  renderPdfPageToCanvas,
  yieldToMainThread,
} from '../pdfEngine';

export type OcrLanguage = 'eng' | 'tam' | 'eng+tam';

export interface OcrResult {
  text: string;
  pageCount: number;
  confidence: number;
  txtBlob: Blob;
  docxBlob: Blob;
  pdfBlob: Blob;
}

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
          pdfBlob: buildTextPdf(text || '(No text detected)'),
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    // PDF OCR: render each page at 1.8x to canvas and recognize locally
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
      pdfBlob: buildTextPdf(combined || '(No text detected)'),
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
