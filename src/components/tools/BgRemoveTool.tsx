import React, {useEffect, useRef, useState} from 'react';
import JSZip from 'jszip';
import {Download, FolderPlus, Loader2, Pipette, Scissors} from 'lucide-react';
import {
  removeImageBackground,
  type BgRemoveMode,
  type BgRemoveResult,
} from '../../services/converters/bgRemove';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

interface BatchBgItem {
  fileName: string;
  outName: string;
  result: BgRemoveResult;
}

export const BgRemoveTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [mode, setMode] = useState<BgRemoveMode>('flood-fill');
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(12);
  const [targetHex, setTargetHex] = useState<string>('');
  const [replaceBg, setReplaceBg] = useState(false);
  const [replaceHex, setReplaceHex] = useState('#ffffff');
  const [outputFormat, setOutputFormat] = useState<'image/png' | 'image/webp'>('image/png');
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<BatchBgItem[]>([]);
  const [origPreviewUrl, setOrigPreviewUrl] = useState<string | null>(null);
  const previewImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      setFiles(initialFiles.map((file) => ({id: generateId(), file})));
    }
  }, [initialFiles, files.length]);

  useEffect(() => {
    if (files.length === 0) {
      setOrigPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(files[0].file);
    setOrigPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [files]);

  const pickColorFromPreview = (e: React.MouseEvent<HTMLImageElement>) => {
    const img = previewImgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / Math.max(1, rect.width);
    const yRatio = (e.clientY - rect.top) / Math.max(1, rect.height);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1;
    canvas.height = img.naturalHeight || 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(xRatio * canvas.width)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(yRatio * canvas.height)));
    const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    setTargetHex(hex);
    onNotify('info', t.bgColorPicked, hex);
    canvas.width = 0;
    canvas.height = 0;
  };

  const handleRun = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    setResults([]);
    const outItems: BatchBgItem[] = [];
    const ext = outputFormat === 'image/webp' ? 'webp' : 'png';
    try {
      for (const item of files) {
        const res = await removeImageBackground(item.file, {
          mode,
          tolerance,
          feather,
          targetColorHex: targetHex || undefined,
          replaceBgHex: replaceBg ? replaceHex : null,
          outputFormat,
        });
        outItems.push({
          fileName: item.file.name,
          outName: `${stripExtension(item.file.name)}_nobg.${ext}`,
          result: res,
        });
      }
      setResults(outItems);
      const totalIn = files.reduce((s, f) => s + f.file.size, 0);
      const totalOut = outItems.reduce((s, i) => s + i.result.blob.size, 0);
      await onRecordHistory({
        fileName: files.length === 1 ? files[0].file.name : `${files.length} images`,
        outputFileName: outItems.length === 1 ? outItems[0].outName : 'background_removed.zip',
        toolId: 'bg-remove',
        conversionType: t.tools['bg-remove'].name,
        inputSize: totalIn,
        outputSize: totalOut,
        status: 'success',
      });
      onNotify('success', t.conversionSuccess);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (results.length === 0) return;
    const zip = new JSZip();
    for (const item of results) {
      zip.file(item.outName, await item.result.blob.arrayBuffer());
    }
    const zipBlob = await zip.generateAsync({type: 'blob', mimeType: 'application/zip'});
    if (!downloadBlob(zipBlob, 'background_removed.zip')) {
      onNotify('error', t.downloadFailed);
    }
  };

  const firstResult = results[0];

  return (
    <div className="space-y-5">
      <FileUploadZone
        t={t}
        accept="image/png,image/jpeg,image/webp"
        expectedKind="image"
        multiple
        files={files}
        supportedLabel="PNG, JPG, WEBP"
        toolId="bg-remove"
        onFilesAdded={(added) =>
          setFiles((prev) => [...prev, ...added.map((file) => ({id: generateId(), file}))])
        }
        onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
        onClearAll={() => {
          setFiles([]);
          setResults([]);
        }}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      {files.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">{t.bgMode}</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as BgRemoveMode)}
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="flood-fill">{t.bgFloodFill}</option>
                <option value="global">{t.bgGlobal}</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex justify-between">
                <span>{t.bgTolerance}</span>
                <span className="font-mono tabular-nums">{tolerance}</span>
              </span>
              <input
                type="range"
                min={5}
                max={120}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full mt-2"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex justify-between">
                <span>{t.bgFeather}</span>
                <span className="font-mono tabular-nums">{feather}</span>
              </span>
              <input
                type="range"
                min={0}
                max={40}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="w-full mt-2"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">{t.outputFormat}</span>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as 'image/png' | 'image/webp')}
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="image/png">PNG (Transparent)</option>
                <option value="image/webp">WEBP</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Pipette className="w-3.5 h-3.5 text-blue-600" />
              <span>{t.bgTargetColor}</span>
              <input
                type="color"
                value={targetHex || '#ffffff'}
                onChange={(e) => setTargetHex(e.target.value)}
                className="w-7 h-7 rounded cursor-pointer border-0"
              />
              {targetHex && (
                <button
                  type="button"
                  onClick={() => setTargetHex('')}
                  className="text-blue-600 hover:underline cursor-pointer"
                >
                  Auto
                </button>
              )}
            </label>

            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceBg}
                onChange={(e) => setReplaceBg(e.target.checked)}
              />
              <span>{t.bgReplaceSolid}</span>
              {replaceBg && (
                <input
                  type="color"
                  value={replaceHex}
                  onChange={(e) => setReplaceHex(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border-0"
                />
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {origPreviewUrl && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <p className="text-xs font-medium text-slate-500">{t.bgClickToPick}</p>
                <img
                  ref={previewImgRef}
                  src={origPreviewUrl}
                  alt="Original preview"
                  onClick={pickColorFromPreview}
                  className="w-full max-h-64 object-contain rounded-lg bg-slate-100 dark:bg-slate-800 cursor-crosshair"
                />
              </div>
            )}

            {firstResult && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{t.bgResultPreview}</span>
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    -{firstResult.result.removedPercent}% bg · {formatBytes(firstResult.result.blob.size)}
                  </span>
                </div>
                <div
                  className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  }}
                >
                  <img
                    src={firstResult.result.previewDataUrl}
                    alt="Background removed"
                    className="w-full max-h-64 object-contain"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleRun()}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
              <span>{t.bgRemoveAction}</span>
            </button>

            {results.length === 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(results[0].result.blob, results[0].outName)) {
                      onNotify('error', t.downloadFailed);
                    }
                  }}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadFile}</span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveToVault(results[0].result.blob, results[0].outName, 'image', 'bg-remove')
                    }
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-blue-600" />
                    <span>{t.saveToVault}</span>
                  </button>
                )}
              </>
            )}

            {results.length > 1 && (
              <button
                type="button"
                onClick={() => void handleDownloadAllZip()}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadZip} ({results.length})</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
