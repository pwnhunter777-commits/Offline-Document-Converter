import {
  destroyPdfDocument,
  extractPdfPagesStructuredText,
  loadPdfDocument,
  renderPdfPageToCanvas,
  yieldToMainThread,
} from '../pdfEngine';
import {escapeHtml} from '../security';

export interface PageCompareResult {
  pageNumber: number;
  similarityPercent: number;
  changed: boolean;
  pageADataUrl: string | null;
  pageBDataUrl: string | null;
  diffDataUrl: string | null;
  addedLines: string[];
  removedLines: string[];
  unchangedCount: number;
}

export interface PdfCompareReport {
  fileAName: string;
  fileBName: string;
  pagesA: number;
  pagesB: number;
  overallSimilarityPercent: number;
  pages: PageCompareResult[];
}

export function buildCompareHtmlReport(report: PdfCompareReport): string {
  const safeA = escapeHtml(report.fileAName);
  const safeB = escapeHtml(report.fileBName);

  const pageSections = report.pages
    .map((p) => {
      const added = p.addedLines
        .map((l) => `<div class="line add">+ ${escapeHtml(l)}</div>`)
        .join('');
      const removed = p.removedLines
        .map((l) => `<div class="line rem">- ${escapeHtml(l)}</div>`)
        .join('');
      const badge = p.changed
        ? '<span class="tag changed">Changed</span>'
        : '<span class="tag same">Identical</span>';

      return `<section class="page">
        <div class="page-head">
          <h2>Page ${p.pageNumber} ${badge}</h2>
          <span class="sim">${p.similarityPercent}% match</span>
        </div>
        <div class="stats">+${p.addedLines.length} added · -${p.removedLines.length} removed · ${p.unchangedCount} unchanged</div>
        ${removed}${added}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>PDF Comparison Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; }
  .wrap { max-width: 920px; margin: 0 auto; }
  header { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 18px; }
  .page { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 14px; }
  .page-head { display: flex; justify-content: space-between; align-items: center; }
  h1 { margin: 0 0 8px; font-size: 22px; }
  h2 { margin: 0; font-size: 16px; }
  .meta, .stats, .sim { font-size: 13px; color: #475569; font-family: ui-monospace, monospace; }
  .tag { font-size: 11px; padding: 2px 8px; border-radius: 6px; margin-left: 8px; }
  .tag.changed { background: #fef2f2; color: #b91c1c; }
  .tag.same { background: #ecfdf5; color: #047857; }
  .line { font-family: ui-monospace, monospace; font-size: 12px; padding: 4px 8px; border-radius: 6px; margin-top: 4px; white-space: pre-wrap; word-break: break-word; }
  .line.add { background: #ecfdf5; color: #065f46; }
  .line.rem { background: #fef2f2; color: #991b1b; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>PDF Comparison Report</h1>
    <div class="meta">${safeA} (${report.pagesA}p) vs ${safeB} (${report.pagesB}p) — Overall Similarity: ${report.overallSimilarityPercent}%</div>
  </header>
  ${pageSections}
</div>
</body>
</html>`;
}

export async function comparePdfDocuments(
  fileA: File,
  fileB: File,
  onProgress?: (current: number, total: number) => void,
  passwordA?: string,
  passwordB?: string,
  signal?: AbortSignal
): Promise<PdfCompareReport> {
  const [bufA, bufB] = await Promise.all([fileA.arrayBuffer(), fileB.arrayBuffer()]);
  const docA = await loadPdfDocument(bufA, passwordA);
  const docB = await loadPdfDocument(bufB, passwordB);

  try {
    const [textA, textB] = await Promise.all([
      extractPdfPagesStructuredText(docA, undefined, signal),
      extractPdfPagesStructuredText(docB, undefined, signal),
    ]);

    const maxPages = Math.max(docA.numPages, docB.numPages);
    const pages: PageCompareResult[] = [];
    let simSum = 0;

    for (let p = 1; p <= maxPages; p++) {
      if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');

      const linesA = (textA[p - 1]?.lines ?? []).map((l) => l.text);
      const linesB = (textB[p - 1]?.lines ?? []).map((l) => l.text);
      const setA = new Set(linesA);
      const setB = new Set(linesB);

      const addedLines = linesB.filter((line) => !setA.has(line));
      const removedLines = linesA.filter((line) => !setB.has(line));
      const unchangedCount = linesB.filter((line) => setA.has(line)).length;

      let pageADataUrl: string | null = null;
      let pageBDataUrl: string | null = null;
      let diffDataUrl: string | null = null;
      let visualSim = addedLines.length === 0 && removedLines.length === 0 ? 100 : 50;

      if (p <= docA.numPages && p <= docB.numPages) {
        const cA = await renderPdfPageToCanvas(docA, p, 0.75);
        const cB = await renderPdfPageToCanvas(docB, p, 0.75);
        pageADataUrl = cA.toDataURL('image/jpeg', 0.8);
        pageBDataUrl = cB.toDataURL('image/jpeg', 0.8);

        const w = Math.max(cA.width, cB.width);
        const h = Math.max(cA.height, cB.height);
        const ctxA = cA.getContext('2d');
        const ctxB = cB.getContext('2d');

        if (ctxA && ctxB && w > 0 && h > 0) {
          const outCanvas = document.createElement('canvas');
          outCanvas.width = w;
          outCanvas.height = h;
          const outCtx = outCanvas.getContext('2d');

          if (outCtx) {
            const imgA = ctxA.getImageData(0, 0, cA.width, cA.height);
            const imgB = ctxB.getImageData(0, 0, cB.width, cB.height);
            const outImg = outCtx.createImageData(w, h);
            let diffPixels = 0;
            const totalPixels = w * h;

            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const outIdx = (y * w + x) * 4;
                const hasA = x < cA.width && y < cA.height;
                const hasB = x < cB.width && y < cB.height;
                const idxA = hasA ? (y * cA.width + x) * 4 : -1;
                const idxB = hasB ? (y * cB.width + x) * 4 : -1;

                const rA = idxA >= 0 ? imgA.data[idxA] : 255;
                const gA = idxA >= 0 ? imgA.data[idxA + 1] : 255;
                const bA = idxA >= 0 ? imgA.data[idxA + 2] : 255;

                const rB = idxB >= 0 ? imgB.data[idxB] : 255;
                const gB = idxB >= 0 ? imgB.data[idxB + 1] : 255;
                const bB = idxB >= 0 ? imgB.data[idxB + 2] : 255;

                const delta = Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB);
                if (delta > 36) {
                  diffPixels++;
                  outImg.data[outIdx] = 225;
                  outImg.data[outIdx + 1] = 29;
                  outImg.data[outIdx + 2] = 72;
                  outImg.data[outIdx + 3] = 220;
                } else {
                  const gray = Math.round((rB + gB + bB) / 3);
                  outImg.data[outIdx] = gray;
                  outImg.data[outIdx + 1] = gray;
                  outImg.data[outIdx + 2] = gray;
                  outImg.data[outIdx + 3] = 140;
                }
              }
            }

            outCtx.putImageData(outImg, 0, 0);
            diffDataUrl = outCanvas.toDataURL('image/png');
            visualSim = Math.max(0, Math.round((1 - diffPixels / Math.max(1, totalPixels)) * 100));
            outCanvas.width = 0;
            outCanvas.height = 0;
          }
        }
        cA.width = 0;
        cA.height = 0;
        cB.width = 0;
        cB.height = 0;
      } else {
        if (p <= docA.numPages) {
          const cA = await renderPdfPageToCanvas(docA, p, 0.75);
          pageADataUrl = cA.toDataURL('image/jpeg', 0.8);
          cA.width = 0;
          cA.height = 0;
        }
        if (p <= docB.numPages) {
          const cB = await renderPdfPageToCanvas(docB, p, 0.75);
          pageBDataUrl = cB.toDataURL('image/jpeg', 0.8);
          cB.width = 0;
          cB.height = 0;
        }
        visualSim = 0;
      }

      const changed = addedLines.length > 0 || removedLines.length > 0 || visualSim < 100;
      simSum += visualSim;
      pages.push({
        pageNumber: p,
        similarityPercent: visualSim,
        changed,
        pageADataUrl,
        pageBDataUrl,
        diffDataUrl,
        addedLines,
        removedLines,
        unchangedCount,
      });

      onProgress?.(p, maxPages);
      await yieldToMainThread();
    }

    return {
      fileAName: fileA.name,
      fileBName: fileB.name,
      pagesA: docA.numPages,
      pagesB: docB.numPages,
      overallSimilarityPercent: Math.round(simSum / Math.max(1, pages.length)),
      pages,
    };
  } finally {
    await Promise.all([destroyPdfDocument(docA), destroyPdfDocument(docB)]);
  }
}
