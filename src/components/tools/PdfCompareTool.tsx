import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Download, FileCode2, GitCompare, Loader2, UploadCloud} from 'lucide-react';
import {
  buildCompareHtmlReport,
  comparePdfDocuments,
  type PdfCompareReport,
} from '../../services/converters/pdfCompare';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {validateFileSecurity} from '../../services/security';
import {logSecurityEvent} from '../../services/securityLog';
import {downloadBlob, formatBytes} from '../../utils/format';
import type {ToolProps} from './toolProps';

export const PdfCompareTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
}) => {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [report, setReport] = useState<PdfCompareReport | null>(null);
  const [pageFilter, setPageFilter] = useState<'all' | 'changed'>('all');
  const [viewMode, setViewMode] = useState<'diff' | 'side-by-side'>('side-by-side');
  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles[0]) setFileA(initialFiles[0]);
    if (initialFiles[1]) setFileB(initialFiles[1]);
    setReport(null);
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const visiblePages = useMemo(() => {
    if (!report) return [];
    return pageFilter === 'changed' ? report.pages.filter((p) => p.changed) : report.pages;
  }, [report, pageFilter]);

  const pickPdf = async (fileList: FileList | null, slot: 'A' | 'B') => {
    if (!fileList || fileList.length === 0) return;
    const candidate = fileList[0];
    const check = await validateFileSecurity(candidate, ['pdf']);
    if (!check.valid) {
      void logSecurityEvent({
        category: check.reason === 'size_limit_exceeded' ? 'size_limit_exceeded' : 'validation_blocked',
        severity: 'block',
        toolId: 'pdf-compare',
        rule: check.reason ?? 'signature_mismatch',
      });
      onNotify(
        'error',
        check.reason === 'size_limit_exceeded'
          ? `${candidate.name}: ${t.secFileTooLargeMsg}`
          : `${candidate.name}: ${t.invalidFileError}`
      );
      return;
    }
    if (slot === 'A') setFileA(candidate);
    else setFileB(candidate);
    setReport(null);
  };

  const handleCompare = async () => {
    if (!fileA || !fileB) {
      onNotify('error', t.mergeNeedTwo);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(5);
    setReport(null);

    try {
      const res = await comparePdfDocuments(
        fileA,
        fileB,
        (curr, total) => setProgress(Math.round((curr / Math.max(1, total)) * 100)),
        undefined,
        undefined,
        controller.signal
      );
      setReport(res);

      await onRecordHistory({
        fileName: `${fileA.name} vs ${fileB.name}`,
        outputFileName: 'pdf_compare_report.json',
        toolId: 'pdf-compare',
        conversionType: t.tools['pdf-compare'].name,
        inputSize: fileA.size + fileB.size,
        outputSize: JSON.stringify(res.pages.map((p) => p.addedLines.length)).length,
        status: 'success',
        note: `${res.overallSimilarityPercent}% similarity`,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.processingCancelled);
      } else if (err instanceof PdfPasswordError || isPdfEncryptedError(err)) {
        onNotify('error', t.passwordProtectedTitle, t.pdfCompareEncryptedBody);
      } else {
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  const exportJsonReport = () => {
    if (!report) return;
    const lite = {
      ...report,
      pages: report.pages.map((p) => ({
        pageNumber: p.pageNumber,
        changed: p.changed,
        similarityPercent: p.similarityPercent,
        addedLines: p.addedLines,
        removedLines: p.removedLines,
        unchangedCount: p.unchangedCount,
      })),
    };
    if (
      !downloadBlob(
        new Blob([JSON.stringify(lite, null, 2)], {type: 'application/json'}),
        'pdf_comparison_report.json'
      )
    ) {
      onNotify('error', t.downloadFailedError);
    }
  };

  const exportHtmlReport = () => {
    if (!report) return;
    const html = buildCompareHtmlReport(report);
    if (
      !downloadBlob(
        new Blob([html], {type: 'text/html;charset=utf-8'}),
        'pdf_comparison_report.html'
      )
    ) {
      onNotify('error', t.downloadFailedError);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {slot: 'A' as const, label: t.compareFileALabel, file: fileA, ref: inputARef},
          {slot: 'B' as const, label: t.compareFileBLabel, file: fileB, ref: inputBRef},
        ].map((item) => (
          <div
            key={item.slot}
            onClick={() => item.ref.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                item.ref.current?.click();
              }
            }}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-center hover:border-blue-500 transition-colors cursor-pointer"
          >
            <input
              ref={item.ref}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                void pickPdf(e.target.files, item.slot);
                e.target.value = '';
              }}
            />
            <UploadCloud className="w-7 h-7 mx-auto text-blue-600 dark:text-blue-400" />
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
              {item.file ? `${item.file.name} (${formatBytes(item.file.size)})` : t.browseFiles}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!fileA || !fileB || progress !== null}
          onClick={() => void handleCompare()}
          className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {progress !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
          <span>{t.tools['pdf-compare'].actionLabel}</span>
        </button>

        {progress !== null && (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.cancelProcessing} ({progress}%)
          </button>
        )}

        {report && (
          <>
            <button
              type="button"
              onClick={exportJsonReport}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={exportHtmlReport}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 text-blue-600" />
              <span>Export HTML</span>
            </button>
          </>
        )}
      </div>

      {report && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.compareSimilarityLabel}</p>
              <p className="font-display text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {report.overallSimilarityPercent}%
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setPageFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    pageFilter === 'all' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {t.compareAllPages} ({report.pages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPageFilter('changed')}
                  className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    pageFilter === 'changed' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {t.compareChangedOnly} ({report.pages.filter((p) => p.changed).length})
                </button>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    viewMode === 'side-by-side' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {t.compareSideBySide}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('diff')}
                  className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                    viewMode === 'diff' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {t.compareDiffOnly}
                </button>
              </div>
            </div>
          </div>

          {visiblePages.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              {t.compareNoChangedPages}
            </div>
          ) : (
            visiblePages.map((page) => (
              <div
                key={page.pageNumber}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t.pageNumber} {page.pageNumber}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        page.changed ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {page.changed ? t.compareChangedLabel : t.compareIdenticalLabel}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    {page.similarityPercent}% match
                  </span>
                </div>

                {viewMode === 'side-by-side' ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      {label: report.fileAName, url: page.pageADataUrl},
                      {label: report.fileBName, url: page.pageBDataUrl},
                      {label: t.compareDiffOnly, url: page.diffDataUrl},
                    ].map((pane) => (
                      <div key={pane.label} className="space-y-1">
                        <p className="text-[11px] font-medium text-slate-500 truncate">{pane.label}</p>
                        {pane.url ? (
                          <img
                            src={pane.url}
                            alt={pane.label}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                          />
                        ) : (
                          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center">
                            —
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  page.diffDataUrl && (
                    <img
                      src={page.diffDataUrl}
                      alt={`Page ${page.pageNumber} visual diff`}
                      className="max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                    />
                  )
                )}

                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-4 font-mono tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{page.addedLines.length} {t.compareAddedLabel}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      -{page.removedLines.length} {t.compareRemovedLabel}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {page.unchangedCount} {t.compareUnchangedLabel}
                    </span>
                  </div>

                  {page.addedLines.length > 0 && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-3 space-y-1 max-h-40 overflow-y-auto">
                      {page.addedLines.slice(0, 20).map((line, i) => (
                        <p key={i} className="font-mono text-emerald-900 dark:text-emerald-200">
                          + {line}
                        </p>
                      ))}
                    </div>
                  )}

                  {page.removedLines.length > 0 && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 p-3 space-y-1 max-h-40 overflow-y-auto">
                      {page.removedLines.slice(0, 20).map((line, i) => (
                        <p key={i} className="font-mono text-rose-900 dark:text-rose-200">
                          - {line}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
