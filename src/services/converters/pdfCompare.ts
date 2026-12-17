import {
  destroyPdfDocument,
  extractPdfPagesStructuredText,
  loadPdfDocument,
  renderPdfPageToCanvas,
  yieldToMainThread,
} from '../pdfEngine';

export interface PageCompareResult {
  pageNumber: number;
  similarityPercent: number;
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

      let diffDataUrl: string | null = null;
      let visualSim = addedLines.length === 0 && removedLines.length === 0 ? 100 : 50;

      if (p <= docA.numPages && p <= docB.numPages) {
        const cA = await renderPdfPageToCanvas(docA, p, 0.75);
        const cB = await renderPdfPageToCanvas(docB, p, 0.75);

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
        visualSim = 0;
      }

      simSum += visualSim;
      pages.push({
        pageNumber: p,
        similarityPercent: visualSim,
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
