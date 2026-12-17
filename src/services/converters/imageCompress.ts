import JSZip from 'jszip';
import {yieldToMainThread} from '../pdfEngine';
import {stripExtension} from '../../utils/format';

export type ImageCompressFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export interface ImageCompressOptions {
  format: ImageCompressFormat;
  quality: number; // 0.1..1.0
  maxWidthOrHeight: number; // 0 = keep original dimensions
}

export interface CompressedImageItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  blob: Blob;
}

async function decodeImageForCanvas(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'});
      return {
        source: bitmap,
        width: bitmap.width || 1,
        height: bitmap.height || 1,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback below
    }
  }

  const url = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode image ${file.name}`));
      el.src = url;
    });
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  return {
    source: img,
    width: img.naturalWidth || 1,
    height: img.naturalHeight || 1,
    cleanup: () => URL.revokeObjectURL(url),
  };
}

export async function compressImagesBatch(
  files: File[],
  options: ImageCompressOptions,
  onProgress?: (current: number, total: number) => void,
  signal?: AbortSignal
): Promise<CompressedImageItem[]> {
  const results: CompressedImageItem[] = [];
  const ext = options.format === 'image/png' ? 'png' : options.format === 'image/webp' ? 'webp' : 'jpg';
  const quality = Math.max(0.1, Math.min(1, options.quality));

  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
    const file = files[i];
    const decoded = await decodeImageForCanvas(file);

    let canvas: HTMLCanvasElement | null = null;
    try {
      let targetW = decoded.width;
      let targetH = decoded.height;
      if (options.maxWidthOrHeight > 0 && Math.max(targetW, targetH) > options.maxWidthOrHeight) {
        const scale = options.maxWidthOrHeight / Math.max(targetW, targetH);
        targetW = Math.max(1, Math.round(targetW * scale));
        targetH = Math.max(1, Math.round(targetH * scale));
      }

      canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      if (options.format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      // Canvas re-encoding inherently strips EXIF/GPS metadata for privacy
      ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

      const encodeCanvas = canvas;
      const blob = await new Promise<Blob>((resolve, reject) => {
        encodeCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${file.name}`))),
          options.format,
          quality
        );
      });

      results.push({
        originalName: file.name,
        outputName: `${stripExtension(file.name)}_compressed.${ext}`,
        originalSize: file.size,
        compressedSize: blob.size,
        width: targetW,
        height: targetH,
        blob,
      });
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      decoded.cleanup();
    }

    onProgress?.(i + 1, files.length);
    await yieldToMainThread();
  }

  return results;
}

export async function bundleCompressedImagesZip(items: CompressedImageItem[]): Promise<Blob> {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const item of items) {
    let name = item.outputName;
    let counter = 1;
    while (used.has(name)) {
      const dot = item.outputName.lastIndexOf('.');
      const base = dot > 0 ? item.outputName.slice(0, dot) : item.outputName;
      const ext = dot > 0 ? item.outputName.slice(dot) : '';
      name = `${base}_${counter}${ext}`;
      counter++;
    }
    used.add(name);
    zip.file(name, await item.blob.arrayBuffer());
  }
  return zip.generateAsync({type: 'blob', mimeType: 'application/zip'});
}
