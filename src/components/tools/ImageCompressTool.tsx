import React, {useEffect, useRef, useState} from 'react';
import {Archive, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  bundleCompressedImagesZip,
  compressImagesBatch,
  type CompressedImageItem,
  type ImageCompressFormat,
} from '../../services/converters/imageCompress';
import {downloadBlob, formatBytes, generateId} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const ImageCompressTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [format, setFormat] = useState<ImageCompressFormat>('image/jpeg');
  const [quality, setQuality] = useState(78);
  const [maxDim, setMaxDim] = useState(1920);
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<CompressedImageItem[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setItems(initialFiles.map((file) => ({id: generateId(), file})));
      setResults([]);
    }
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleCompress = async () => {
    if (items.length === 0) {
      onNotify('error', t.noFilesSelected);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(5);
    setResults([]);

    const files = items.map((i) => i.file);
    const totalInput = files.reduce((sum, f) => sum + f.size, 0);

    try {
      const compressed = await compressImagesBatch(
        files,
        {
          format,
          quality: quality / 100,
          maxWidthOrHeight: maxDim,
        },
        (curr, total) => setProgress(Math.round((curr / Math.max(1, total)) * 100)),
        controller.signal
      );

      setResults(compressed);
      const totalOut = compressed.reduce((sum, c) => sum + c.compressedSize, 0);
      const savedPct = totalInput > 0 ? Math.max(0, Math.round((1 - totalOut / totalInput) * 100)) : 0;

      await onRecordHistory({
        fileName: files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1})`,
        outputFileName: compressed.length === 1 ? compressed[0].outputName : 'compressed_images.zip',
        toolId: 'image-compress',
        conversionType: t.tools['image-compress'].name,
        inputSize: totalInput,
        outputSize: totalOut,
        status: 'success',
        note: `-${savedPct}% (EXIF stripped)`,
      });

      onNotify('success', t.readyToDownload, `-${savedPct}% (${formatBytes(totalOut)})`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.processingCancelled);
      } else {
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  const handleDownloadZip = async () => {
    if (results.length === 0) return;
    try {
      const zipBlob = await bundleCompressedImagesZip(results);
      if (!downloadBlob(zipBlob, 'compressed_images.zip')) {
        onNotify('error', t.downloadFailedError);
      }
    } catch {
      onNotify('error', t.downloadFailedError);
    }
  };

  const totalOrig = results.reduce((s, r) => s + r.originalSize, 0);
  const totalComp = results.reduce((s, r) => s + r.compressedSize, 0);

  return (
    <div className="space-y-6">
      <FileUploadZone
        t={t}
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        expectedKind="image"
        multiple
        files={items}
        toolId="image-compress"
        onFilesAdded={(files) => {
          setItems((prev) => [...prev, ...files.map((file) => ({id: generateId(), file}))]);
          setResults([]);
        }}
        onRemoveFile={(id) => {
          setItems((prev) => prev.filter((i) => i.id !== id));
          setResults([]);
        }}
        onClearAll={() => {
          setItems([]);
          setResults([]);
        }}
        supportedLabel="JPG, PNG, WEBP"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {items.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.imgCompressFormatLabel}
              </label>
              <select
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value as ImageCompressFormat);
                  setResults([]);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="image/jpeg">JPEG (.jpg)</option>
                <option value="image/webp">WEBP (.webp)</option>
                <option value="image/png">PNG (.png)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.imgCompressQualityLabel}: {quality}%
              </label>
              <input
                type="range"
                min={20}
                max={98}
                disabled={format === 'image/png'}
                value={quality}
                onChange={(e) => {
                  setQuality(Number(e.target.value));
                  setResults([]);
                }}
                className="w-full mt-2 disabled:opacity-40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.imgCompressMaxDimLabel}
              </label>
              <select
                value={maxDim}
                onChange={(e) => {
                  setMaxDim(Number(e.target.value));
                  setResults([]);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value={0}>{t.imgCompressOriginalDim}</option>
                <option value={1920}>1920 px</option>
                <option value={1280}>1280 px</option>
                <option value={800}>800 px</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void handleCompress()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['image-compress'].actionLabel}</span>
            </button>

            {results.length === 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(results[0].blob, results[0].outputName)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.downloadResult} ({formatBytes(results[0].compressedSize)})
                  </span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveToVault(results[0].blob, results[0].outputName, 'image', 'image-compress')
                    }
                    className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>{t.vaultSaveToVault}</span>
                  </button>
                )}
              </>
            )}

            {results.length > 1 && (
              <button
                type="button"
                onClick={() => void handleDownloadZip()}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span>
                  {t.downloadZip} ({formatBytes(totalComp)})
                </span>
              </button>
            )}
          </div>

          {results.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {formatBytes(totalOrig)} → {formatBytes(totalComp)}
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {results.map((r, i) => (
                  <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">{r.outputName}</p>
                      <p className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {r.width}×{r.height} · {formatBytes(r.originalSize)} → {formatBytes(r.compressedSize)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!downloadBlob(r.blob, r.outputName)) {
                          onNotify('error', t.downloadFailedError);
                        }
                      }}
                      className="text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer shrink-0"
                    >
                      {t.imgDownloadSingle}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
