import React, {useEffect, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  compressPdfBatch,
  compressPdfFile,
  type CompressionLevel,
  type CompressPdfResult,
} from '../../services/converters/compressPdf';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

const HUNDRED_MB = 100 * 1024 * 1024;

export const CompressPdfTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [level, setLevel] = useState<CompressionLevel>('lossless');
  const [customQuality, setCustomQuality] = useState(65);
  const [customScale, setCustomScale] = useState(1.4);
  const [targetSizeKb, setTargetSizeKb] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<CompressPdfResult | null>(null);
  const [batchZip, setBatchZip] = useState<Blob | null>(null);
  const [batchResults, setBatchResults] = useState<
    Array<{fileName: string; outName: string; result: CompressPdfResult}>
  >([]);
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setItems(initialFiles.map((file) => ({id: generateId(), file})));
      setResult(null);
      setBatchZip(null);
      setBatchResults([]);
      setPdfPassword(undefined);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);
    }
  }, [initialFiles]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}_compressed.pdf` : 'compressed.pdf';
  const isBatch = items.length > 1;

  const parsedTargetBytes = (() => {
    const num = Number(targetSizeKb);
    return Number.isFinite(num) && num > 0 ? Math.round(num * 1024) : null;
  })();

  const runCompress = async (passwordOverride?: string) => {
    if (items.length === 0) {
      onNotify('error', t.noFilesSelected);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(5);
    setResult(null);
    setBatchZip(null);
    setBatchResults([]);

    const options = {
      customQuality: customQuality / 100,
      customScale,
      targetSizeBytes: parsedTargetBytes,
    };

    try {
      if (isBatch) {
        const batch = await compressPdfBatch(
          items.map((i) => i.file),
          level,
          options,
          (idx, total) => setProgress(Math.round((idx / Math.max(1, total)) * 100)),
          controller.signal
        );
        setBatchResults(batch.results);
        setBatchZip(batch.zipBlob);
        const totalIn = batch.results.reduce((s, r) => s + r.result.originalSize, 0);
        const totalOut = batch.results.reduce((s, r) => s + r.result.compressedSize, 0);
        await onRecordHistory({
          fileName: `${items.length} PDF files`,
          outputFileName: 'compressed_pdfs.zip',
          toolId: 'compress-pdf',
          conversionType: t.tools['compress-pdf'].name,
          inputSize: totalIn,
          outputSize: totalOut,
          status: 'success',
          note: `Batch compressed ${items.length} files`,
        });
        onNotify('success', t.readyToDownload, `compressed_pdfs.zip (${formatBytes(batch.zipBlob.size)})`);
        return;
      }

      const res = await compressPdfFile(
        activeFile!,
        level,
        (curr, total) => setProgress(Math.round((curr / total) * 100)),
        passwordOverride ?? pdfPassword,
        controller.signal,
        options
      );
      setResult(res);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);

      await onRecordHistory({
        fileName: activeFile!.name,
        outputFileName: res.reduced ? outputName : activeFile!.name,
        toolId: 'compress-pdf',
        conversionType: t.tools['compress-pdf'].name,
        inputSize: res.originalSize,
        outputSize: res.compressedSize,
        status: res.reduced ? 'success' : 'warning',
        note: res.reduced ? `Saved ${res.savedPercent}%` : 'No size reduction achieved',
      });

      if (res.reduced) {
        onNotify('success', t.readyToDownload, `-${res.savedPercent}% (${formatBytes(res.compressedSize)})`);
      } else {
        onNotify('warning', t.compressNoReductionTitle, t.compressNoReductionBody);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.processingCancelled);
      } else if (err instanceof PdfPasswordError) {
        setPasswordPromptMode('unlock');
        setIncorrectPassword(err.incorrect);
        onNotify('error', err.incorrect ? t.passwordIncorrectError : t.passwordProtectedTitle);
      } else if (isPdfEncryptedError(err)) {
        setPasswordPromptMode('unsupported');
        onNotify('error', t.passwordProtectedTitle, t.passwordProtectedLibBody);
      } else {
        const msg = err instanceof Error ? err.message : t.corruptedFileError;
        onNotify('error', msg);
      }
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  const options: {id: CompressionLevel; label: string; desc: string}[] = [
    {id: 'lossless', label: t.compressModeLossless, desc: t.compressModeDescLossless},
    {id: 'low', label: t.compressModeLow, desc: t.compressModeDescRaster},
    {id: 'medium', label: t.compressModeMedium, desc: t.compressModeDescRaster},
    {id: 'high', label: t.compressModeHigh, desc: t.compressModeDescRaster},
    {id: 'custom', label: t.compressModeCustom, desc: t.compressModeDescCustom},
  ];

  return (
    <div className="space-y-6">
      <FileUploadZone
        t={t}
        accept=".pdf,application/pdf"
        expectedKind="pdf"
        multiple
        files={items}
        onFilesAdded={(files) => {
          setItems((prev) => [...prev, ...files.map((file) => ({id: generateId(), file}))]);
          setResult(null);
          setBatchZip(null);
          setBatchResults([]);
          setPdfPassword(undefined);
          setPasswordPromptMode('none');
          setIncorrectPassword(false);
        }}
        onRemoveFile={(id) => {
          setItems((prev) => prev.filter((item) => item.id !== id));
          setResult(null);
          setBatchZip(null);
          setBatchResults([]);
        }}
        onClearAll={() => {
          abortRef.current?.abort();
          setItems([]);
          setResult(null);
          setBatchZip(null);
          setBatchResults([]);
        }}
        supportedLabel="PDF (single or batch)"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        confirmLargeFileBytes={HUNDRED_MB}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
        toolId="compress-pdf"
      />

      {items.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              {t.compressModeLabel}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLevel(opt.id);
                    setResult(null);
                    setPasswordPromptMode('none');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    level === opt.id
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/60'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      level === opt.id ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {opt.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            {level === 'custom' && (
              <>
                <label className="space-y-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300 flex justify-between">
                    <span>{t.compressQualityLabel}</span>
                    <span className="font-mono tabular-nums">{customQuality}%</span>
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={95}
                    value={customQuality}
                    onChange={(e) => setCustomQuality(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300 flex justify-between">
                    <span>{t.compressScaleLabel}</span>
                    <span className="font-mono tabular-nums">{customScale.toFixed(1)}×</span>
                  </span>
                  <input
                    type="range"
                    min={0.8}
                    max={2.2}
                    step={0.1}
                    value={customScale}
                    onChange={(e) => setCustomScale(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
              </>
            )}
            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {t.compressTargetSizeLabel}
              </span>
              <input
                type="number"
                min={50}
                step={50}
                value={targetSizeKb}
                onChange={(e) => setTargetSizeKb(e.target.value)}
                placeholder="Optional (e.g. 500)"
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </label>
          </div>

          {(level !== 'lossless' || parsedTargetBytes !== null) && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950 dark:text-amber-100 space-y-1">
                <p className="font-semibold">{t.compressRasterWarningTitle}</p>
                <p className="leading-relaxed text-amber-900 dark:text-amber-200">
                  {t.compressRasterWarningBody}
                </p>
              </div>
            </div>
          )}

          {!isBatch && activeFile && passwordPromptMode !== 'none' && (
            <PdfPasswordPrompt
              t={t}
              mode={passwordPromptMode}
              incorrectPassword={incorrectPassword}
              fileName={activeFile.name}
              onUnlock={(pw) => {
                setPdfPassword(pw);
                void runCompress(pw);
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null || passwordPromptMode === 'unsupported'}
              onClick={() => void runCompress()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {t.tools['compress-pdf'].actionLabel}
                {isBatch ? ` (${items.length})` : ''}
              </span>
            </button>

            {batchZip && (
              <button
                type="button"
                onClick={() => {
                  if (!downloadBlob(batchZip, 'compressed_pdfs.zip')) {
                    onNotify('error', t.downloadFailedError);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t.downloadZip} ({formatBytes(batchZip.size)})
                </span>
              </button>
            )}

            {result && result.reduced && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(result.blob, outputName)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.downloadResult} ({formatBytes(result.compressedSize)})
                  </span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => void onSaveToVault(result.blob, outputName, 'pdf', 'compress-pdf')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>{t.vaultSaveToVault}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {batchResults.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {batchResults.map((b) => (
                <div key={b.outName} className="py-2.5 flex items-center justify-between text-xs gap-3">
                  <span className="truncate font-medium text-slate-900 dark:text-white">{b.fileName}</span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {formatBytes(b.result.originalSize)} → {formatBytes(b.result.compressedSize)} (
                    {b.result.reduced ? `-${b.result.savedPercent}%` : '0%'})
                  </span>
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.compressOriginalSize}</p>
                  <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatBytes(result.originalSize)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.compressNewSize}</p>
                  <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatBytes(result.compressedSize)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.compressSavings}</p>
                  <p
                    className={`mt-0.5 text-lg font-bold font-mono tabular-nums ${
                      result.reduced ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {result.reduced ? `-${result.savedPercent}%` : '0%'}
                  </p>
                </div>
              </div>

              {/* Savings bar */}
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.max(4, Math.min(100, (result.compressedSize / Math.max(1, result.originalSize)) * 100))}%`,
                  }}
                />
              </div>

              {/* Before / After Preview */}
              {(result.beforePreviewUrl || result.afterPreviewUrl) && (
                <div className="grid grid-cols-2 gap-4">
                  {result.beforePreviewUrl && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
                      <p className="text-[11px] font-medium text-slate-500">{t.compressBeforeLabel}</p>
                      <img src={result.beforePreviewUrl} alt="Before compression" className="w-full max-h-48 object-contain rounded-lg bg-slate-50" />
                    </div>
                  )}
                  {result.afterPreviewUrl && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
                      <p className="text-[11px] font-medium text-slate-500">{t.compressAfterLabel}</p>
                      <img src={result.afterPreviewUrl} alt="After compression" className="w-full max-h-48 object-contain rounded-lg bg-slate-50" />
                    </div>
                  )}
                </div>
              )}

              {!result.reduced ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">{t.compressNoReductionTitle}</p>
                      <p className="leading-relaxed">{t.compressNoReductionBody}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!downloadBlob(result.blob, outputName)) {
                        onNotify('error', t.downloadFailedError);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-xs font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {t.compressDownloadAnyway} ({formatBytes(result.compressedSize)})
                    </span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.readyToDownload}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
