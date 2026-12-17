import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  convertSheetsToPdf,
  parseSpreadsheetFile,
  type ExcelPreviewResult,
} from '../../services/converters/excelToPdf';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const ExcelToPdfTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [preview, setPreview] = useState<ExcelPreviewResult | null>(null);
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [progress, setProgress] = useState<number | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadTokenRef = useRef(0);

  const loadPreview = async (file: File) => {
    const token = ++loadTokenRef.current;
    setItems([{id: generateId(), file}]);
    setResultBlob(null);
    setPreview(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (token !== loadTokenRef.current) return;
      setPreview(parsed);
    } catch (err) {
      if (token !== loadTokenRef.current) return;
      setItems([]);
      onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
    }
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      void loadPreview(initialFiles[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}.pdf` : 'spreadsheet.pdf';

  const handleConvert = async () => {
    if (!activeFile || !preview) {
      onNotify('error', t.noFilesSelected);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(10);
    setResultBlob(null);

    try {
      const blob = await convertSheetsToPdf(
        preview.sheets,
        orientation,
        (pct) => setProgress(pct),
        controller.signal
      );
      setResultBlob(blob);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: outputName,
        toolId: 'excel-to-pdf',
        conversionType: t.tools['excel-to-pdf'].name,
        inputSize: activeFile.size,
        outputSize: blob.size,
        status: 'success',
      });

      onNotify('success', t.readyToDownload, `${outputName} (${formatBytes(blob.size)})`);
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

  return (
    <div className="space-y-6">
      <FileUploadZone
        t={t}
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        expectedKind={['xlsx', 'csv']}
        multiple={false}
        files={items}
        toolId="excel-to-pdf"
        onFilesAdded={(files) => void loadPreview(files[0])}
        onRemoveFile={() => {
          loadTokenRef.current += 1;
          abortRef.current?.abort();
          setItems([]);
          setPreview(null);
          setResultBlob(null);
        }}
        supportedLabel="XLSX, CSV"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {activeFile && preview && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="max-w-xs">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.excelOrientationLabel}
            </label>
            <select
              value={orientation}
              onChange={(e) => {
                setOrientation(e.target.value as 'landscape' | 'portrait');
                setResultBlob(null);
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            >
              <option value="landscape">{t.imgLandscape}</option>
              <option value="portrait">{t.imgPortrait}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void handleConvert()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['excel-to-pdf'].actionLabel}</span>
            </button>

            {resultBlob && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(resultBlob, outputName)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.downloadResult} ({formatBytes(resultBlob.size)})
                  </span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => void onSaveToVault(resultBlob, outputName, 'pdf', 'excel-to-pdf')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>{t.vaultSaveToVault}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {resultBlob && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.readyToDownload}</span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.excelPreviewTitle} ({preview.sheets.length})
            </p>
            <div
              className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 text-xs [&_h3]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 first:[&_h3]:mt-0 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-300 [&_th]:dark:border-slate-700 [&_th]:bg-slate-200/70 [&_th]:dark:bg-slate-800 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_td]:border [&_td]:border-slate-200 [&_td]:dark:border-slate-800 [&_td]:px-2 [&_td]:py-1"
              dangerouslySetInnerHTML={{__html: preview.previewHtml}}
            />
          </div>
        </div>
      )}
    </div>
  );
};
