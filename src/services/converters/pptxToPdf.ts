import {jsPDF} from 'jspdf';
import {yieldToMainThread} from '../pdfEngine';
import {inspectZipContainerSafety, sanitizeHtmlStrict} from '../security';

export interface ParsedSlide {
  slideNumber: number;
  title: string;
  bullets: string[];
  images: Array<{dataUrl: string; format: 'PNG' | 'JPEG'}>;
}

export interface PptxPreviewResult {
  slides: ParsedSlide[];
  previewHtml: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function extractPptxPreview(file: File): Promise<PptxPreviewResult> {
  const buffer = await file.arrayBuffer();
  const safeZip = await inspectZipContainerSafety(buffer, 'pptx');
  if (!safeZip.ok || !safeZip.zip) {
    throw new Error('Invalid or unsafe PowerPoint (.pptx) archive.');
  }
  const zip = safeZip.zip;
  const parser = new DOMParser();

  // Discover slide paths cleanly
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides were found inside this PowerPoint presentation.');
  }

  const slides: ParsedSlide[] = [];

  for (let i = 0; i < slideFiles.length; i++) {
    const slidePath = slideFiles[i];
    const slideXml = await zip.file(slidePath)?.async('text');
    if (!slideXml) continue;

    const doc = parser.parseFromString(slideXml, 'application/xml');
    const paragraphs = doc.getElementsByTagName('a:p');
    const lines: string[] = [];

    for (let p = 0; p < paragraphs.length; p++) {
      const runs = paragraphs[p].getElementsByTagName('a:t');
      let line = '';
      for (let r = 0; r < runs.length; r++) {
        line += runs[r].textContent ?? '';
      }
      const cleaned = line.trim();
      if (cleaned) lines.push(cleaned);
    }

    const title = lines[0] ?? `Slide ${i + 1}`;
    const bullets = lines.slice(1);

    // Resolve embedded slide images if referenced in slide rels
    const slideNumMatch = slidePath.match(/slide(\d+)\.xml$/i)?.[1];
    const relPath = `ppt/slides/_rels/slide${slideNumMatch}.xml.rels`;
    const relXml = await zip.file(relPath)?.async('text');
    const images: Array<{dataUrl: string; format: 'PNG' | 'JPEG'}> = [];

    if (relXml) {
      const relDoc = parser.parseFromString(relXml, 'application/xml');
      const rels = relDoc.getElementsByTagName('Relationship');
      for (let r = 0; r < rels.length; r++) {
        const target = rels[r].getAttribute('Target') ?? '';
        const normalized = target.startsWith('../')
          ? `ppt/${target.slice(3)}`
          : target.replace(/^\/+/, '');
        if (/^ppt\/media\/.+\.(png|jpe?g)$/i.test(normalized)) {
          const mediaFile = zip.file(normalized);
          if (mediaFile) {
            const b64 = await mediaFile.async('base64');
            const isPng = normalized.toLowerCase().endsWith('.png');
            const mime = isPng ? 'image/png' : 'image/jpeg';
            images.push({
              dataUrl: `data:${mime};base64,${b64}`,
              format: isPng ? 'PNG' : 'JPEG',
            });
          }
        }
      }
    }

    slides.push({
      slideNumber: i + 1,
      title,
      bullets,
      images: images.slice(0, 3),
    });
  }

  const rawHtml = slides
    .map(
      (s) => `
      <div class="slide-card">
        <h3>Slide ${s.slideNumber}: ${escapeHtml(s.title)}</h3>
        ${
          s.bullets.length > 0
            ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
            : ''
        }
        ${s.images.map((img) => `<img src="${img.dataUrl}" alt="Slide ${s.slideNumber}" />`).join('')}
      </div>
    `
    )
    .join('');

  return {
    slides,
    previewHtml: sanitizeHtmlStrict(rawHtml).html,
  };
}

function isWinAnsi(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 9 || c === 10 || c === 13) continue;
    if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff)) continue;
    return false;
  }
  return true;
}

export async function convertSlidesToPdf(
  slides: ParsedSlide[],
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  // Widescreen 16:9 presentation format (297 x 167 mm)
  const pdf = new jsPDF({unit: 'mm', format: [297, 167], orientation: 'landscape', compress: true});
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;

  for (let i = 0; i < slides.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    if (i > 0) pdf.addPage();
    const slide = slides[i];

    // Subtle crisp slide header band
    pdf.setFillColor(248, 250, 252);
    pdf.rect(0, 0, pageWidth, pageHeight, 'F');
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(8, 8, pageWidth - 16, pageHeight - 16, 'D');

    let y = margin + 8;
    const textMaxWidth = slide.images.length > 0 ? pageWidth * 0.56 : pageWidth - margin * 2;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(15, 23, 42);
    const safeTitle = isWinAnsi(slide.title)
      ? slide.title
      : slide.title.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
    const titleLines = pdf.splitTextToSize(safeTitle, textMaxWidth) as string[];
    titleLines.forEach((line) => {
      pdf.text(line, margin, y);
      y += 9;
    });

    y += 4;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    pdf.setTextColor(51, 65, 85);

    for (const bullet of slide.bullets) {
      if (y > pageHeight - 18) break;
      const safeBullet = isWinAnsi(bullet)
        ? bullet
        : bullet.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
      const wrapped = pdf.splitTextToSize(`• ${safeBullet}`, textMaxWidth - 4) as string[];
      for (const wl of wrapped) {
        if (y > pageHeight - 18) break;
        pdf.text(wl, margin + 2, y);
        y += 6.2;
      }
      y += 1.5;
    }

    if (slide.images.length > 0) {
      const img = slide.images[0];
      try {
        pdf.addImage(img.dataUrl, img.format, pageWidth * 0.64, margin + 10, pageWidth * 0.3, 85);
      } catch {
        // Ignore unsupported image sub-encodings cleanly
      }
    }

    pdf.setFontSize(9);
    pdf.setTextColor(148, 163, 184);
    pdf.text(`${slide.slideNumber} / ${slides.length}`, pageWidth - margin, pageHeight - 11, {
      align: 'right',
    });

    onProgress?.(Math.round(((i + 1) / slides.length) * 100));
    await yieldToMainThread();
  }

  return pdf.output('blob');
}
