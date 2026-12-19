import JSZip from 'jszip';
import {PDFDocument} from 'pdf-lib';
import {stripExtension} from '../../utils/format';
import {destroyPdfDocument, loadPdfDocument, renderPdfPageToDataUrl, yieldToMainThread} from '../pdfEngine';

export type CompressionLevel = 'lossless' | 'low' | 'medium' | 'high' | 'custom';

export interface CompressPdfOptions {
  customQuality?: number; // 0.2..0.95
  customScale?: number; // 0.8..2.2
  targetSizeBytes?: number | null;
}

export interface CompressPdfResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  savedPercent: number;
  reduced: boolean;
  beforePreviewUrl?: string | null;
  afterPreviewUrl?: string | null;
  appliedQuality?: number;
  appliedScale?: number;
}

const RASTER_PRESETS: Record<Exclude<CompressionLevel, 'lossless' | 'custom'>, {scale: number; quality: number}> = {
  low: {scale: 1.8, quality: 0.82},
  medium: {scale: 1.5, quality: 0.65},
  high: {scale: 1.25, quality: 0.45},
};

async function renderCompressedRaster(
  originalBuffer: ArrayBuffer,
  scale: number,
  quality: number,
  onProgress?: (current: number, total: number) => void,
  password?: string,
  signal?: AbortSignal
): Promise<Blob> {
  const pdfDoc = await loadPdfDocument(originalBuffer, password);
  const totalPages = pdfDoc.numPages;

  try {
    const outPdf = await PDFDocument.create();

    for (let p = 1; p <= totalPages; p++) {
      if (signal?.aborted) {
        throw new DOMException('Operation cancelled', 'AbortError');
      }

      const page = await pdfDoc.getPage(p);
      const baseViewport = page.getViewport({scale: 1});
      const renderViewport = page.getViewport({scale});

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderViewport.width));
      canvas.height = Math.max(1, Math.floor(renderViewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context unavailable.');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport: renderViewport,
        canvas,
      }).promise;

      const jpgBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode compressed page image.'))),
          'image/jpeg',
          quality
        );
      });

      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await outPdf.embedJpg(jpgBytes);
      const newPage = outPdf.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(p, totalPages);
      await yieldToMainThread();
    }

    const bytes = await outPdf.save({useObjectStreams: true});
    return new Blob([bytes as unknown as BlobPart], {type: 'application/pdf'});
  } finally {
    await destroyPdfDocument(pdfDoc);
  }
}

async function generateFirstPagePreview(buffer: ArrayBuffer, password?: string): Promise<string | null> {
  try {
    const doc = await loadPdfDocument(buffer, password);
    try {
      const res = await renderPdfPageToDataUrl(doc, 1, 0.55, 'image/jpeg', 0.78);
      return res.dataUrl;
    } finally {
      await destroyPdfDocument(doc);
    }
  } catch {
    return null;
  }
}

export async function compressPdfFile(
  file: File,
  level: CompressionLevel,
  onProgress?: (current: number, total: number) => void,
  password?: string,
  signal?: AbortSignal,
  options?: CompressPdfOptions
): Promise<CompressPdfResult> {
  const originalBuffer = await file.arrayBuffer();
  const originalSize = file.size;

  const beforePreviewUrl =
    typeof document !== 'undefined' ? await generateFirstPagePreview(originalBuffer, password) : null;

  if (level === 'lossless' && !options?.targetSizeBytes) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    onProgress?.(1, 2);
    const srcPdf = await PDFDocument.load(originalBuffer, {ignoreEncryption: false});

    const cleanPdf = await PDFDocument.create();
    const copied = await cleanPdf.copyPages(srcPdf, srcPdf.getPageIndices());
    for (const page of copied) {
      cleanPdf.addPage(page);
    }

    cleanPdf.setTitle('');
    cleanPdf.setAuthor('');
    cleanPdf.setSubject('');
    cleanPdf.setKeywords([]);
    cleanPdf.setProducer('');
    cleanPdf.setCreator('');

    const bytes = await cleanPdf.save({useObjectStreams: true, addDefaultPage: false});
    onProgress?.(2, 2);

    const outBlob = new Blob([bytes as unknown as BlobPart], {type: 'application/pdf'});
    const compressedSize = outBlob.size;
    const savedBytes = originalSize - compressedSize;
    const savedPercent = originalSize > 0 ? Math.round((savedBytes / originalSize) * 1000) / 10 : 0;

    return {
      blob: outBlob,
      originalSize,
      compressedSize,
      savedBytes,
      savedPercent,
      reduced: compressedSize < originalSize,
      beforePreviewUrl,
      afterPreviewUrl: beforePreviewUrl,
    };
  }

  let scale =
    level === 'custom'
      ? Math.max(0.8, Math.min(2.2, options?.customScale ?? 1.4))
      : level === 'lossless'
        ? 1.5
        : RASTER_PRESETS[level].scale;
  let quality =
    level === 'custom'
      ? Math.max(0.2, Math.min(0.95, options?.customQuality ?? 0.65))
      : level === 'lossless'
        ? 0.72
        : RASTER_PRESETS[level].quality;

  let outBlob = await renderCompressedRaster(originalBuffer, scale, quality, onProgress, password, signal);

  // Iterative target-size optimization (up to 3 gentle step-downs)
  if (options?.targetSizeBytes && options.targetSizeBytes > 0) {
    let attempts = 0;
    while (outBlob.size > options.targetSizeBytes && attempts < 3) {
      attempts++;
      quality = Math.max(0.22, Math.round((quality - 0.16) * 100) / 100);
      scale = Math.max(0.85, Math.round((scale - 0.22) * 100) / 100);
      outBlob = await renderCompressedRaster(originalBuffer, scale, quality, onProgress, password, signal);
    }
  }

  const afterPreviewUrl =
    typeof document !== 'undefined'
      ? await generateFirstPagePreview(await outBlob.arrayBuffer())
      : null;

  const compressedSize = outBlob.size;
  const savedBytes = originalSize - compressedSize;
  const savedPercent = originalSize > 0 ? Math.round((savedBytes / originalSize) * 1000) / 10 : 0;

  return {
    blob: outBlob,
    originalSize,
    compressedSize,
    savedBytes,
    savedPercent,
    reduced: compressedSize < originalSize,
    beforePreviewUrl,
    afterPreviewUrl,
    appliedQuality: quality,
    appliedScale: scale,
  };
}

export async function compressPdfBatch(
  files: File[],
  level: CompressionLevel,
  options?: CompressPdfOptions,
  onProgress?: (index: number, total: number) => void,
  signal?: AbortSignal
): Promise<{
  results: Array<{fileName: string; outName: string; result: CompressPdfResult}>;
  zipBlob: Blob;
}> {
  const zip = new JSZip();
  const results: Array<{fileName: string; outName: string; result: CompressPdfResult}> = [];
  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) throw new DOMException('Operation cancelled', 'AbortError');
    const file = files[i];
    onProgress?.(i + 1, files.length);
    const res = await compressPdfFile(file, level, undefined, undefined, signal, options);
    const outName = `${stripExtension(file.name)}_compressed.pdf`;
    zip.file(outName, await res.blob.arrayBuffer());
    results.push({fileName: file.name, outName, result: res});
  }
  const zipBlob = await zip.generateAsync({type: 'blob', mimeType: 'application/zip'});
  return {results, zipBlob};
}
