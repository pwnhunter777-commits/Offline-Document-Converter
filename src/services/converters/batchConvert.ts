import JSZip from 'jszip';
import {stripExtension} from '../../utils/format';
import {compressPdfFile} from './compressPdf';
import {compressImagesBatch} from './imageCompress';
import {convertImagesToPdf} from './imageToPdf';
import {convertPdfToHtml, convertPdfToTxt} from './textHtmlConverters';

export type BatchJobMode =
  | 'images-to-pdf'
  | 'images-compress'
  | 'pdf-compress-lossless'
  | 'pdf-to-txt'
  | 'pdf-to-html';

export interface BatchItemResult {
  fileName: string;
  outputName: string;
  inputSize: number;
  outputSize: number;
  ok: boolean;
  error?: string;
  blob?: Blob;
}

export async function runBatchConversion(
  files: File[],
  mode: BatchJobMode,
  onProgress?: (index: number, total: number, currentName: string) => void,
  signal?: AbortSignal
): Promise<{results: BatchItemResult[]; zipBlob: Blob | null}> {
  const results: BatchItemResult[] = [];
  const zip = new JSZip();
  const usedNames = new Set<string>();

  const uniqueName = (raw: string): string => {
    let candidate = raw;
    let count = 1;
    while (usedNames.has(candidate)) {
      const dot = raw.lastIndexOf('.');
      const base = dot > 0 ? raw.slice(0, dot) : raw;
      const ext = dot > 0 ? raw.slice(dot) : '';
      candidate = `${base}_${count}${ext}`;
      count++;
    }
    usedNames.add(candidate);
    return candidate;
  };

  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    const file = files[i];
    onProgress?.(i + 1, files.length, file.name);

    try {
      let blob: Blob;
      let outName: string;

      if (mode === 'images-to-pdf') {
        blob = await convertImagesToPdf(
          [file],
          {pageSize: 'a4', orientation: 'auto', margin: 'small', imageFit: 'contain'},
          undefined,
          signal
        );
        outName = uniqueName(`${stripExtension(file.name)}.pdf`);
      } else if (mode === 'images-compress') {
        const [res] = await compressImagesBatch(
          [file],
          {
            format: 'image/webp',
            quality: 0.78,
            maxWidthOrHeight: 1920,
          },
          undefined,
          signal
        );
        blob = res.blob;
        outName = uniqueName(`${stripExtension(file.name)}_compressed.webp`);
      } else if (mode === 'pdf-compress-lossless') {
        const res = await compressPdfFile(file, 'lossless', undefined, undefined, signal);
        blob = res.blob;
        outName = uniqueName(`${stripExtension(file.name)}_compressed.pdf`);
      } else if (mode === 'pdf-to-txt') {
        const res = await convertPdfToTxt(file, true, undefined, undefined, signal);
        blob = res.blob;
        outName = uniqueName(`${stripExtension(file.name)}.txt`);
      } else {
        const res = await convertPdfToHtml(file, undefined, undefined, signal);
        blob = res.blob;
        outName = uniqueName(`${stripExtension(file.name)}.html`);
      }

      zip.file(outName, await blob.arrayBuffer());
      results.push({
        fileName: file.name,
        outputName: outName,
        inputSize: file.size,
        outputSize: blob.size,
        ok: true,
        blob,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      results.push({
        fileName: file.name,
        outputName: '',
        inputSize: file.size,
        outputSize: 0,
        ok: false,
        error: err instanceof Error ? err.message : 'Conversion failed',
      });
    }
  }

  const succeeded = results.some((r) => r.ok);
  const zipBlob = succeeded
    ? await zip.generateAsync({type: 'blob', mimeType: 'application/zip'})
    : null;

  return {results, zipBlob};
}
