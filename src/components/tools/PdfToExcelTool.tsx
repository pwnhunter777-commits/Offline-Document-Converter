import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  convertPdfToExcel,
  type PdfToExcelResult,
} from '../../services/converters/pdfToExcel';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

export const PdfToExcelTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<PdfToExcelResult | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setItems([{id: generateId(), file: initialFiles[0]}]);
      setResult(null);
      setPdfPassword(undefined);
      setPasswordPromptMode('none');
    }
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const activeFile = items[0]?.file ?? null;
  const baseName = activeFile ? stripExtension(activeFile.name) : 'extracted_tables';
  const xlsxName = `${baseName}.xlsx`;
  const csvName = `${baseName}.csv`;

  const runConvert = async (passwordOverride?: string) => {
    if (!activeFile) {
      onNotify('error', t.noFilesSelected);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(5);
    setResult(null);

    try {
      const res = await convertPdfToExcel(
        activeFile,
        (curr, total) => setProgress(Math.round((curr / Math.max(1, total)) * 100)),
        passwordOverride ?? pdfPassword,
        controller.signal
      );
      setResult(res);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: xlsxName,
        toolId: 'pdf-to-excel',
        conversionType: t.tools['pdf-to-excel'].name,
        inputSize: activeFile.size,
        outputSize: res.xlsxBlob.size,
        status: res.totalRows > 0 ? 'success' : 'warning',
        note: `${res.totalRows} rows extracted across ${res.pageCount} page(s)`,
      });

      onNotify('success', t.readyToDownload, `${xlsxName} (${formatBytes(res.xlsxBlob.size)})`);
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

  return (
    <div className="space-y-6">
      <FileUploadZone
        t={t}
        accept=".pdf,application/pdf"
        expectedKind="pdf"
        multiple={false}
        files={items}
        toolId="pdf-to-excel"
        onFilesAdded={(files) => {
          setItems([{id: generateId(), file: files[0]}]);
          setResult(null);
          setPdfPassword(undefined);
          setPasswordPromptMode('none');
        }}
        onRemoveFile={() => {
          abortRef.current?.abort();
          setItems([]);
          setResult(null);
          setPdfPassword(undefined);
          setPasswordPromptMode('none');
        }}
        supportedLabel="PDF"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {activeFile && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          {passwordPromptMode !== 'none' && (
            <PdfPasswordPrompt
              t={t}
              mode={passwordPromptMode}
              incorrectPassword={incorrectPassword}
              fileName={activeFile.name}
              onUnlock={(pw) => {
                setPdfPassword(pw);
                void runConvert(pw);
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void runConvert()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['pdf-to-excel'].actionLabel}</span>
            </button>

            {result && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(result.xlsxBlob, xlsxName)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.pdfToExcelDownloadXlsx} ({formatBytes(result.xlsxBlob.size)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(result.csvBlob, csvName)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.pdfToExcelDownloadCsv}</span>
                </button>

                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => void onSaveToVault(result.xlsxBlob, xlsxName, 'xlsx', 'pdf-to-excel')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>{t.vaultSaveToVault}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {result && (
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t.readyToDownload} · {result.sheets.length} sheet(s),{' '}
                  <span className="font-mono tabular-nums">{result.totalRows}</span> rows
                </span>
              </div>

              {result.sheets[0] && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-72">
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.sheets[0].rows.slice(0, 20).map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50 dark:bg-slate-800/70 font-semibold' : ''}>
                          {row.slice(0, 8).map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 border-r last:border-r-0 border-slate-100 dark:border-slate-800 whitespace-nowrap max-w-[200px] truncate">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
