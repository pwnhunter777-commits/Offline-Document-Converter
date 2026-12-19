import html2canvas from 'html2canvas';
import {jsPDF} from 'jspdf';
import {
  destroyPdfDocument,
  extractPdfPagesStructuredText,
  loadPdfDocument,
} from '../pdfEngine';
import {escapeHtml, sanitizeHtmlStrict} from '../security';

export interface PdfToTxtResult {
  text: string;
  pageCount: number;
  blob: Blob;
}

export interface PdfToHtmlResult {
  html: string;
  safePreviewHtml: string;
  pageCount: number;
  blob: Blob;
}

export async function convertPdfToTxt(
  file: File,
  includePageSeparators = true,
  onProgress?: (current: number, total: number) => void,
  password?: string,
  signal?: AbortSignal
): Promise<PdfToTxtResult> {
  const buffer = await file.arrayBuffer();
  const pdfDoc = await loadPdfDocument(buffer, password);
  try {
    const pages = await extractPdfPagesStructuredText(pdfDoc, onProgress, signal);
    const chunks = pages.map((p, idx) => {
      const body = p.lines.map((l) => l.text).join('\n');
      return includePageSeparators ? `--- Page ${idx + 1} ---\n${body}` : body;
    });
    const text = chunks.join('\n\n').trim();
    return {
      text,
      pageCount: pages.length,
      blob: new Blob([text], {type: 'text/plain;charset=utf-8'}),
    };
  } finally {
    await destroyPdfDocument(pdfDoc);
  }
}

export async function convertPdfToHtml(
  file: File,
  onProgress?: (current: number, total: number) => void,
  password?: string,
  signal?: AbortSignal
): Promise<PdfToHtmlResult> {
  const buffer = await file.arrayBuffer();
  const pdfDoc = await loadPdfDocument(buffer, password);
  try {
    const pages = await extractPdfPagesStructuredText(pdfDoc, onProgress, signal);
    const safeTitle = escapeHtml(file.name);

    const bodySections = pages
      .map((p, idx) => {
        const lineHtml = p.lines
          .map((l) => {
            const escaped = escapeHtml(l.text);
            if (!escaped.trim()) return '';
            const isHeading = l.fontSize >= 15 || (l.isBold && l.text.length < 100);
            const isBullet = /^[-•*]\s+/.test(l.text.trim());
            if (isHeading) {
              return `<h2>${escaped}</h2>`;
            }
            if (isBullet) {
              return `<li>${escaped.replace(/^[-•*]\s*/, '')}</li>`;
            }
            return `<p>${escaped}</p>`;
          })
          .filter(Boolean)
          .join('\n');

        return `<section class="pdf-page" data-page="${idx + 1}">\n<div class="page-label">Page ${idx + 1}</div>\n${lineHtml}\n</section>`;
      })
      .join('\n');

    const fullHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<style>
  body { font-family: 'DM Sans', 'Noto Sans Tamil', system-ui, sans-serif; line-height: 1.6; color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; }
  .pdf-page { max-width: 820px; margin: 0 auto 24px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
  .page-label { font-size: 12px; color: #64748b; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; margin-bottom: 16px; }
  h2 { font-size: 1.2rem; margin: 16px 0 8px; }
  p { margin: 6px 0; }
  li { margin: 4px 0 4px 20px; }
</style>
</head>
<body>
${bodySections}
</body>
</html>`;

    const safePreviewHtml = sanitizeHtmlStrict(bodySections).html;
    return {
      html: fullHtml,
      safePreviewHtml,
      pageCount: pages.length,
      blob: new Blob([fullHtml], {type: 'text/html;charset=utf-8'}),
    };
  } finally {
    await destroyPdfDocument(pdfDoc);
  }
}

export interface HtmlToPdfOptions {
  pageSize: 'a4' | 'letter';
  orientation: 'portrait' | 'landscape';
}

export async function convertHtmlToPdf(
  rawHtml: string,
  options: HtmlToPdfOptions = {pageSize: 'a4', orientation: 'portrait'}
): Promise<Blob> {
  const {html: sanitized} = sanitizeHtmlStrict(rawHtml);

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = options.orientation === 'landscape' ? '1040px' : '760px';
  host.style.background = '#ffffff';
  host.style.color = '#0f172a';
  host.style.padding = '36px';
  host.style.fontFamily = "'DM Sans', 'Noto Sans Tamil', system-ui, sans-serif";
  host.style.fontSize = '14px';
  host.style.lineHeight = '1.65';
  host.innerHTML = sanitized || '<p>(Empty document)</p>';
  document.body.appendChild(host);

  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = await html2canvas(host, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: false,
      allowTaint: false,
      logging: false,
    });

    const pdf = new jsPDF({
      unit: 'mm',
      format: options.pageSize,
      orientation: options.orientation,
      compress: true,
    });

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const printableW = pageW - margin * 2;
    const printableH = pageH - margin * 2;
    const slicePxH = Math.max(1, Math.floor((printableH / printableW) * canvas.width));

    let yOffset = 0;
    let pageIdx = 0;
    while (yOffset < canvas.height) {
      const currH = Math.min(slicePxH, canvas.height - yOffset);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = currH;
      const sCtx = sliceCanvas.getContext('2d');
      if (!sCtx) break;
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      sCtx.drawImage(canvas, 0, yOffset, canvas.width, currH, 0, 0, canvas.width, currH);

      if (pageIdx > 0) pdf.addPage();
      const renderH = (currH / canvas.width) * printableW;
      const imgData = sliceCanvas.toDataURL('image/jpeg', 0.92);
      pdf.addImage(imgData, 'JPEG', margin, margin, printableW, renderH);

      sliceCanvas.width = 0;
      sliceCanvas.height = 0;
      yOffset += currH;
      pageIdx++;
    }

    return pdf.output('blob');
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    host.remove();
  }
}

export interface TxtToPdfOptions {
  pageSize: 'a4' | 'letter';
  fontSize: number; // pt
  marginMm: number;
}

/**
 * Converts plain text (English, Tamil, or mixed Unicode) into a clean paginated PDF.
 * Uses html2canvas rasterization automatically when non-Latin glyphs (e.g. Tamil) are present
 * so Unicode text always renders accurately instead of turning into '?'.
 */
export async function convertTxtToPdf(
  text: string,
  options: TxtToPdfOptions = {pageSize: 'a4', fontSize: 11, marginMm: 15}
): Promise<Blob> {
  const hasNonLatin = /[^\x00-\xff]/.test(text);
  if (hasNonLatin && typeof document !== 'undefined' && typeof html2canvas === 'function') {
    const escaped = escapeHtml(text)
      .split(/\r?\n/)
      .map((line) => (line.trim() ? `<p style="margin:0 0 8px 0;">${line}</p>` : '<p style="margin:0 0 8px 0;">&nbsp;</p>'))
      .join('\n');
    return convertHtmlToPdf(escaped, {pageSize: options.pageSize, orientation: 'portrait'});
  }

  const pdf = new jsPDF({
    unit: 'mm',
    format: options.pageSize,
    orientation: 'portrait',
    compress: true,
  });
  const margin = Math.max(8, Math.min(35, options.marginMm));
  const maxWidth = pdf.internal.pageSize.getWidth() - margin * 2;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const fontSize = Math.max(8, Math.min(24, options.fontSize));
  const lineHeight = fontSize * 0.48;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(fontSize);

  let y = margin + fontSize * 0.35;
  const paragraphs = (text || ' ').split(/\r?\n/);

  for (const para of paragraphs) {
    if (!para.trim()) {
      y += lineHeight;
      continue;
    }
    const clean = para.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
    const lines = pdf.splitTextToSize(clean, maxWidth) as string[];
    for (const line of lines) {
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin + fontSize * 0.35;
      }
      pdf.text(line, margin, y);
      y += lineHeight;
    }
  }

  return pdf.output('blob');
}
