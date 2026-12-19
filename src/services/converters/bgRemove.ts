export type BgRemoveMode = 'flood-fill' | 'global';

export interface BgRemoveOptions {
  mode: BgRemoveMode;
  tolerance: number; // 5..120 RGB Euclidean distance
  feather: number; // 0..40 smooth edge falloff
  targetColorHex?: string; // If omitted, auto-sampled from image corners
  replaceBgHex?: string | null; // null = transparent PNG/WEBP
  outputFormat: 'image/png' | 'image/webp';
}

export interface BgRemoveResult {
  blob: Blob;
  previewDataUrl: string;
  sampledHex: string;
  width: number;
  height: number;
  removedPercent: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function sampleCornerColor(data: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const samples: Array<[number, number]> = [
    [1, 1],
    [Math.max(0, w - 2), 1],
    [1, Math.max(0, h - 2)],
    [Math.max(0, w - 2), Math.max(0, h - 2)],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [x, y] of samples) {
    const idx = (y * w + x) * 4;
    r += data[idx];
    g += data[idx + 1];
    b += data[idx + 2];
  }
  return [
    Math.round(r / samples.length),
    Math.round(g / samples.length),
    Math.round(b / samples.length),
  ];
}

/**
 * Pure offline Canvas background removal using edge-seeded flood fill or global chroma distance
 * with soft edge feathering and optional solid background replacement.
 */
export async function removeImageBackground(
  file: File,
  options: BgRemoveOptions
): Promise<BgRemoveResult> {
  let bitmap: ImageBitmap | null = null;
  let objUrl: string | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    let sourceEl: CanvasImageSource;
    let width = 1;
    let height = 1;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'});
        sourceEl = bitmap;
        width = bitmap.width || 1;
        height = bitmap.height || 1;
      } catch {
        bitmap = null;
      }
    }

    if (!bitmap) {
      objUrl = URL.createObjectURL(file);
      const urlForLoad = objUrl;
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not decode image.'));
        el.src = urlForLoad;
      });
      sourceEl = img;
      width = img.naturalWidth || 1;
      height = img.naturalHeight || 1;
    }

    // Cap working dimensions to keep browser memory safe
    const MAX_DIM = 2400;
    const scale = Math.min(1, MAX_DIM / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(sourceEl!, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const [tr, tg, tb] = options.targetColorHex
      ? hexToRgb(options.targetColorHex)
      : sampleCornerColor(data, w, h);
    const sampledHex = rgbToHex(tr, tg, tb);
    const tol = Math.max(5, Math.min(150, options.tolerance));
    const feather = Math.max(0, Math.min(60, options.feather));
    const maxDist = tol + feather;
    const totalPixels = w * h;
    const alphaMask = new Uint8Array(totalPixels);
    alphaMask.fill(255);

    if (options.mode === 'global') {
      for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        const d = colorDist(data[idx], data[idx + 1], data[idx + 2], tr, tg, tb);
        if (d <= tol) {
          alphaMask[i] = 0;
        } else if (feather > 0 && d < maxDist) {
          alphaMask[i] = Math.round(((d - tol) / feather) * 255);
        }
      }
    } else {
      // Edge-seeded BFS flood fill preserves interior pixels matching background color
      const visited = new Uint8Array(totalPixels);
      const queue = new Int32Array(totalPixels);
      let qHead = 0;
      let qTail = 0;

      const pushIfBg = (x: number, y: number) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        const idx = p * 4;
        const d = colorDist(data[idx], data[idx + 1], data[idx + 2], tr, tg, tb);
        if (d <= maxDist) {
          visited[p] = 1;
          queue[qTail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        pushIfBg(0, y);
        pushIfBg(w - 1, y);
      }

      while (qHead < qTail) {
        const p = queue[qHead++];
        const idx = p * 4;
        const d = colorDist(data[idx], data[idx + 1], data[idx + 2], tr, tg, tb);
        if (d <= tol) {
          alphaMask[p] = 0;
        } else if (feather > 0) {
          alphaMask[p] = Math.round(((d - tol) / feather) * 255);
        } else {
          alphaMask[p] = 0;
        }

        const x = p % w;
        const y = (p - x) / w;
        pushIfBg(x - 1, y);
        pushIfBg(x + 1, y);
        pushIfBg(x, y - 1);
        pushIfBg(x, y + 1);
      }
    }

    let removedCount = 0;
    const replaceRgb = options.replaceBgHex ? hexToRgb(options.replaceBgHex) : null;

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const a = alphaMask[i];
      if (a < 128) removedCount++;

      if (replaceRgb) {
        const t = a / 255;
        data[idx] = Math.round(data[idx] * t + replaceRgb[0] * (1 - t));
        data[idx + 1] = Math.round(data[idx + 1] * t + replaceRgb[1] * (1 - t));
        data[idx + 2] = Math.round(data[idx + 2] * t + replaceRgb[2] * (1 - t));
        data[idx + 3] = 255;
      } else {
        data[idx + 3] = Math.min(data[idx + 3], a);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const previewDataUrl = canvas.toDataURL('image/png');
    const finalCanvas = canvas;
    const blob = await new Promise<Blob>((resolve, reject) => {
      finalCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode processed image.'))),
        options.outputFormat,
        0.92
      );
    });

    return {
      blob,
      previewDataUrl,
      sampledHex,
      width: w,
      height: h,
      removedPercent: Math.round((removedCount / Math.max(1, totalPixels)) * 1000) / 10,
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    bitmap?.close();
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}
