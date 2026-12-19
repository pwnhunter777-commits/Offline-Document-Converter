import {convertImagesToPdf} from './imageToPdf';

export type ScanFilterMode = 'original' | 'color-boost' | 'grayscale' | 'bw-document';

export interface ScanPoint {
  x: number;
  y: number;
}

export interface DetectedDocumentQuad {
  topLeft: ScanPoint;
  topRight: ScanPoint;
  bottomRight: ScanPoint;
  bottomLeft: ScanPoint;
  confidence: number; // 0..1
}

/**
 * Lightweight offline document boundary heuristic on ImageData.
 * Finds bright high-contrast page region corners relative to outer frame.
 */
export function detectDocumentEdges(
  data: Uint8ClampedArray,
  width: number,
  height: number
): DetectedDocumentQuad {
  const step = Math.max(2, Math.floor(Math.min(width, height) / 140));
  let borderSum = 0;
  let borderCount = 0;

  for (let x = 0; x < width; x += step) {
    for (const y of [0, height - 1]) {
      const idx = (y * width + x) * 4;
      borderSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      borderCount++;
    }
  }
  for (let y = 0; y < height; y += step) {
    for (const x of [0, width - 1]) {
      const idx = (y * width + x) * 4;
      borderSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      borderCount++;
    }
  }

  const borderMean = borderCount > 0 ? borderSum / borderCount : 128;
  const threshold = borderMean < 180 ? borderMean + 28 : 165;

  let tl: ScanPoint | null = null;
  let tr: ScanPoint | null = null;
  let br: ScanPoint | null = null;
  let bl: ScanPoint | null = null;
  let minSum = Infinity;
  let maxSum = -Infinity;
  let minDiff = Infinity; // y - x
  let maxDiff = -Infinity;
  let fgCount = 0;
  let totalSampled = 0;

  for (let y = step; y < height - step; y += step) {
    for (let x = step; x < width - step; x += step) {
      totalSampled++;
      const idx = (y * width + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum >= threshold) {
        fgCount++;
        const s = x + y;
        const d = y - x;
        if (s < minSum) {
          minSum = s;
          tl = {x, y};
        }
        if (s > maxSum) {
          maxSum = s;
          br = {x, y};
        }
        if (d < minDiff) {
          minDiff = d;
          tr = {x, y};
        }
        if (d > maxDiff) {
          maxDiff = d;
          bl = {x, y};
        }
      }
    }
  }

  const coverage = fgCount / Math.max(1, totalSampled);
  if (!tl || !tr || !br || !bl || coverage < 0.12 || coverage > 0.96) {
    return {
      topLeft: {x: 0, y: 0},
      topRight: {x: width - 1, y: 0},
      bottomRight: {x: width - 1, y: height - 1},
      bottomLeft: {x: 0, y: height - 1},
      confidence: 0,
    };
  }

  return {
    topLeft: tl,
    topRight: tr,
    bottomRight: br,
    bottomLeft: bl,
    confidence: Math.min(1, Math.round((coverage > 0.2 ? 0.85 : 0.55) * 100) / 100),
  };
}

/**
 * Bilinear perspective crop mapping a detected 4-point quad to a clean flat rectangle.
 */
export function applyPerspectiveCrop(
  srcData: ImageData,
  quad: DetectedDocumentQuad
): ImageData {
  const {topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl} = quad;
  const dist = (a: ScanPoint, b: ScanPoint) => Math.hypot(b.x - a.x, b.y - a.y);
  const outW = Math.max(16, Math.round(Math.max(dist(tl, tr), dist(bl, br))));
  const outH = Math.max(16, Math.round(Math.max(dist(tl, bl), dist(tr, br))));

  const out = new ImageData(outW, outH);
  const sW = srcData.width;
  const sH = srcData.height;
  const s = srcData.data;
  const d = out.data;

  for (let y = 0; y < outH; y++) {
    const v = outH > 1 ? y / (outH - 1) : 0;
    const leftX = tl.x + (bl.x - tl.x) * v;
    const leftY = tl.y + (bl.y - tl.y) * v;
    const rightX = tr.x + (br.x - tr.x) * v;
    const rightY = tr.y + (br.y - tr.y) * v;

    for (let x = 0; x < outW; x++) {
      const u = outW > 1 ? x / (outW - 1) : 0;
      const sx = Math.max(0, Math.min(sW - 1, Math.round(leftX + (rightX - leftX) * u)));
      const sy = Math.max(0, Math.min(sH - 1, Math.round(leftY + (rightY - leftY) * u)));
      const sIdx = (sy * sW + sx) * 4;
      const dIdx = (y * outW + x) * 4;
      d[dIdx] = s[sIdx];
      d[dIdx + 1] = s[sIdx + 1];
      d[dIdx + 2] = s[sIdx + 2];
      d[dIdx + 3] = 255;
    }
  }
  return out;
}

export async function processScanCanvasFilter(
  sourceBlob: Blob,
  filter: ScanFilterMode,
  rotateQuarterTurns = 0,
  autoCrop = false
): Promise<{blob: Blob; width: number; height: number; autoCropped: boolean}> {
  let bitmap: ImageBitmap | null = null;
  let objUrl: string | null = null;
  let sourceEl: CanvasImageSource;
  let srcW = 1;
  let srcH = 1;

  let canvas: HTMLCanvasElement | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(sourceBlob, {imageOrientation: 'from-image'});
        sourceEl = bitmap;
        srcW = bitmap.width || 1;
        srcH = bitmap.height || 1;
      } catch {
        bitmap = null;
      }
    }

    if (!bitmap) {
      objUrl = URL.createObjectURL(sourceBlob);
      const urlForLoad = objUrl;
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to decode scan image.'));
        el.src = urlForLoad;
      });
      sourceEl = img;
      srcW = img.naturalWidth || 1;
      srcH = img.naturalHeight || 1;
    }

    const turns = ((rotateQuarterTurns % 4) + 4) % 4;
    const swap = turns % 2 === 1;
    let outW = swap ? srcH : srcW;
    let outH = swap ? srcW : srcH;

    canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.drawImage(sourceEl!, -srcW / 2, -srcH / 2, srcW, srcH);
    ctx.restore();

    let imgData = ctx.getImageData(0, 0, outW, outH);
    let autoCropped = false;

    if (autoCrop) {
      const quad = detectDocumentEdges(imgData.data, outW, outH);
      if (quad.confidence >= 0.5) {
        const warped = applyPerspectiveCrop(imgData, quad);
        outW = warped.width;
        outH = warped.height;
        canvas.width = outW;
        canvas.height = outH;
        imgData = warped;
        autoCropped = true;
      }
    }

    if (filter !== 'original') {
      const data = imgData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (filter === 'grayscale') {
          const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
          const contrasted = Math.min(255, Math.max(0, Math.round((lum - 128) * 1.18 + 132)));
          data[i] = contrasted;
          data[i + 1] = contrasted;
          data[i + 2] = contrasted;
        } else if (filter === 'bw-document') {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const bw = lum > 142 ? 255 : 18;
          data[i] = bw;
          data[i + 1] = bw;
          data[i + 2] = bw;
        } else if (filter === 'color-boost') {
          data[i] = Math.min(255, Math.max(0, Math.round((r - 128) * 1.25 + 136)));
          data[i + 1] = Math.min(255, Math.max(0, Math.round((g - 128) * 1.25 + 136)));
          data[i + 2] = Math.min(255, Math.max(0, Math.round((b - 128) * 1.25 + 136)));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const encodeCanvas = canvas;
    const blob = await new Promise<Blob>((resolve, reject) => {
      encodeCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode enhanced scan.'))),
        'image/jpeg',
        0.92
      );
    });
    return {blob, width: outW, height: outH, autoCropped};
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    bitmap?.close();
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

export async function exportScansToPdf(
  scanBlobs: Blob[],
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const files = scanBlobs.map(
    (b, idx) => new File([b], `scan_page_${idx + 1}.jpg`, {type: 'image/jpeg'})
  );
  return convertImagesToPdf(
    files,
    {
      pageSize: 'a4',
      orientation: 'auto',
      margin: 'small',
      imageFit: 'contain',
    },
    onProgress,
    signal
  );
}
