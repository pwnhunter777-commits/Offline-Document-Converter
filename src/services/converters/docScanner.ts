import {convertImagesToPdf} from './imageToPdf';

export type ScanFilterMode = 'original' | 'color-boost' | 'grayscale' | 'bw-document';

export async function processScanCanvasFilter(
  sourceBlob: Blob,
  filter: ScanFilterMode,
  rotateQuarterTurns = 0
): Promise<{blob: Blob; width: number; height: number}> {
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
    const outW = swap ? srcH : srcW;
    const outH = swap ? srcW : srcH;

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

    if (filter !== 'original') {
      const imgData = ctx.getImageData(0, 0, outW, outH);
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
      ctx.putImageData(imgData, 0, 0);
    }

    const encodeCanvas = canvas;
    const blob = await new Promise<Blob>((resolve, reject) => {
      encodeCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode enhanced scan.'))),
        'image/jpeg',
        0.92
      );
    });
    return {blob, width: outW, height: outH};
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
