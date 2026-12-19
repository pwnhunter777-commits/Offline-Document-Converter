import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, Layers, Loader2, XCircle} from 'lucide-react';
import {
  runBatchConversion,
  type BatchItemResult,
  type BatchJobMode,
} from '../../services/converters/batchConvert';
import {downloadBlob, formatBytes, generateId} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const BatchConvertTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [mode, setMode] = useState<BatchJobMode>('pdf-compress-lossless');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<BatchItemResult[]>([]);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isImageMode = mode === 'images-to-pdf' || mode === 'images-compress';

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      setFiles(initialFiles.map((file) => ({id: generateId(), file})));
    }
  }, [initialFiles, files.length]);

  const handleRun = async () => {
    if (files.length === 0) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setProcessing(true);
    setProgress(2);
    setResults([]);
    setZipBlob(null);
    try {
      const {results: items, zipBlob: archive} = await runBatchConversion(
        files.map((f) => f.file),
        mode,
        (idx, total) => setProgress(Math.round((idx / Math.max(1, total)) * 100)),
        ctrl.signal
      );
      setResults(items);
      setZipBlob(archive);
      const okCount = items.filter((i) => i.ok).length;
      const totalIn = items.reduce((s, i) => s + i.inputSize, 0);
      const totalOut = items.reduce((s, i) => s + i.outputSize, 0);
      await onRecordHistory({
        fileName: `${files.length} files`,
        outputFileName: 'batch_converted.zip',
        toolId: 'batch-convert',
        conversionType: `${t.tools['batch-convert'].name} (${mode})`,
        inputSize: totalIn,
        outputSize: totalOut,
        status: okCount > 0 ? 'success' : 'error',
        note: `${okCount}/${items.length} succeeded`,
      });
      if (okCount > 0) {
        onNotify('success', t.conversionSuccess, `${okCount}/${items.length}`);
      } else {
        onNotify('error', t.conversionFailed);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.operationCancelled);
      } else {
        onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.batchModeLabel}</span>
        <select
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as BatchJobMode);
            setFiles([]);
            setResults([]);
            setZipBlob(null);
          }}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
        >
          <option value="pdf-compress-lossless">PDF Compress (Lossless)</option>
          <option value="pdf-to-txt">PDF → TXT</option>
          <option value="pdf-to-html">PDF → HTML</option>
          <option value="images-to-pdf">Images → PDF (1 per file)</option>
          <option value="images-compress">Images Compress (WEBP)</option>
        </select>
      </div>

      <FileUploadZone
        t={t}
        accept={isImageMode ? 'image/png,image/jpeg,image/webp' : '.pdf,application/pdf'}
        expectedKind={isImageMode ? 'image' : 'pdf'}
        multiple
        files={files}
        supportedLabel={isImageMode ? 'PNG, JPG, WEBP' : 'PDF'}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
        toolId="batch-convert"
        onFilesAdded={(added) =>
          setFiles((prev) => [...prev, ...added.map((file) => ({id: generateId(), file}))])
        }
        onRemoveFile={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
        onClearAll={() => {
          setFiles([]);
          setResults([]);
          setZipBlob(null);
        }}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleRun()}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
            <span>{t.batchRunAction} ({files.length})</span>
          </button>

          {zipBlob && (
            <button
              type="button"
              onClick={() => {
                if (!downloadBlob(zipBlob, 'batch_converted.zip')) onNotify('error', t.downloadFailed);
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t.downloadZip} ({formatBytes(zipBlob.size)})</span>
            </button>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {results.map((item, idx) => (
            <div key={`${item.fileName}-${idx}`} className="px-4 py-3 flex items-center gap-3 text-sm">
              {item.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="truncate font-medium text-slate-900 dark:text-white">{item.fileName}</p>
                <p className="text-xs font-mono tabular-nums text-slate-500">
                  {item.ok
                    ? `${formatBytes(item.inputSize)} → ${formatBytes(item.outputSize)}`
                    : item.error}
                </p>
              </div>
              {item.ok && item.blob && (
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(item.blob!, item.outputName)) {
                      onNotify('error', t.downloadFailed);
                    }
                  }}
                  className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
