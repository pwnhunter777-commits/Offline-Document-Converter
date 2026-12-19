import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Copy, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  buildTextDocx,
  buildUnicodeTextPdf,
  runBatchOfflineOcr,
  runOfflineOcr,
  type OcrLanguage,
  type OcrResult,
} from '../../services/converters/ocrService';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

export const OcrTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [ocrLang, setOcrLang] = useState<OcrLanguage>('eng');
  const [progress, setProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState('');
  const [result, setResult] = useState<OcrResult | null>(null);
  const [batchZip, setBatchZip] = useState<Blob | null>(null);
  const [editedText, setEditedText] = useState('');
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setItems(initialFiles.map((file) => ({id: generateId(), file})));
      setResult(null);
      setBatchZip(null);
      setEditedText('');
      setPdfPassword(undefined);
      setPasswordPromptMode('none');
    }
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const activeFile = items[0]?.file ?? null;
  const isBatch = items.length > 1;
  const baseName = isBatch
    ? 'batch_ocr_output'
    : activeFile
      ? `${stripExtension(activeFile.name)}_ocr`
      : 'ocr_output';

  const handleRunOcr = async (passwordOverride?: string) => {
    if (items.length === 0) {
      onNotify('error', t.noFilesSelected);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(5);
    setStatusLabel('');
    setResult(null);
    setBatchZip(null);

    try {
      if (isBatch) {
        const batch = await runBatchOfflineOcr(
          items.map((i) => i.file),
          ocrLang,
          (idx, total, name) => {
            setProgress(Math.round((idx / Math.max(1, total)) * 98));
            if (name) setStatusLabel(`${idx}/${total} · ${name}`);
          },
          controller.signal
        );
        setResult(batch.combined);
        setBatchZip(batch.zipBlob);
        setEditedText(batch.combined.text);
        await onRecordHistory({
          fileName: `${items.length} files`,
          outputFileName: 'batch_ocr.zip',
          toolId: 'ocr-tool',
          conversionType: t.tools['ocr-tool'].name,
          inputSize: items.reduce((s, i) => s + i.file.size, 0),
          outputSize: batch.zipBlob.size,
          status: 'success',
          note: `${ocrLang} · Batch ${items.length} files`,
        });
        onNotify('success', t.readyToDownload, `${items.length} files · ${batch.combined.confidence}%`);
        return;
      }

      const res = await runOfflineOcr(
        activeFile!,
        ocrLang,
        (pct, status) => {
          setProgress(pct);
          if (status) setStatusLabel(status);
        },
        passwordOverride ?? pdfPassword,
        controller.signal
      );

      setResult(res);
      setEditedText(res.text);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);

      await onRecordHistory({
        fileName: activeFile!.name,
        outputFileName: `${baseName}.txt`,
        toolId: 'ocr-tool',
        conversionType: t.tools['ocr-tool'].name,
        inputSize: activeFile!.size,
        outputSize: res.txtBlob.size,
        status: res.text ? 'success' : 'warning',
        note: `${ocrLang} · ${res.confidence}% confidence`,
      });

      onNotify('success', t.readyToDownload, `${res.pageCount} page(s) · ${res.confidence}%`);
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
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    } finally {
      abortRef.current = null;
      setProgress(null);
      setStatusLabel('');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(editedText);
      onNotify('success', t.ocrCopyText);
    } catch {
      onNotify('error', t.clipboardUnavailableError);
    }
  };

  const getActiveDocxBlob = async () => {
    if (!result) return null;
    return editedText === result.text ? result.docxBlob : await buildTextDocx(editedText);
  };

  const getActivePdfBlob = async () => {
    if (!result) return null;
    return editedText === result.text
      ? result.pdfBlob
      : await buildUnicodeTextPdf(editedText || '(No text detected)');
  };

  return (
    <div className="space-y-6">
      <FileUploadZone
        t={t}
        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
        expectedKind={['pdf', 'image']}
        multiple
        files={items}
        toolId="ocr-tool"
        onFilesAdded={(files) => {
          setItems((prev) => [...prev, ...files.map((file) => ({id: generateId(), file}))]);
          setResult(null);
          setBatchZip(null);
          setEditedText('');
          setPdfPassword(undefined);
          setPasswordPromptMode('none');
        }}
        onRemoveFile={(id) => {
          setItems((prev) => prev.filter((item) => item.id !== id));
          setResult(null);
          setBatchZip(null);
        }}
        onClearAll={() => {
          abortRef.current?.abort();
          setItems([]);
          setResult(null);
          setBatchZip(null);
          setEditedText('');
        }}
        supportedLabel="PDF, JPG, PNG, WEBP (Batch OCR enabled)"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {items.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xs w-full">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.ocrLangLabel}
              </label>
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value as OcrLanguage)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="eng">{t.ocrLangEng}</option>
                <option value="tam">{t.ocrLangTam}</option>
                <option value="eng+tam">{t.ocrLangBoth}</option>
              </select>
            </div>
            {statusLabel && (
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {statusLabel}
              </span>
            )}
          </div>

          {!isBatch && activeFile && passwordPromptMode !== 'none' && (
            <PdfPasswordPrompt
              t={t}
              mode={passwordPromptMode}
              incorrectPassword={incorrectPassword}
              fileName={activeFile.name}
              onUnlock={(pw) => {
                setPdfPassword(pw);
                void handleRunOcr(pw);
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void handleRunOcr()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {t.tools['ocr-tool'].actionLabel}
                {isBatch ? ` (${items.length})` : ''}
              </span>
            </button>

            {batchZip && (
              <button
                type="button"
                onClick={() => {
                  if (!downloadBlob(batchZip, 'batch_ocr_txt.zip')) {
                    onNotify('error', t.downloadFailedError);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadZip} ({formatBytes(batchZip.size)})</span>
              </button>
            )}

            {result && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>{t.ocrCopyText}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txtBlob = new Blob([editedText], {type: 'text/plain;charset=utf-8'});
                    if (!downloadBlob(txtBlob, `${baseName}.txt`)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.ocrDownloadTxt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      try {
                        const docxBlob = await getActiveDocxBlob();
                        if (!docxBlob || !downloadBlob(docxBlob, `${baseName}.docx`)) {
                          onNotify('error', t.downloadFailedError);
                        }
                      } catch {
                        onNotify('error', t.downloadFailedError);
                      }
                    })();
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.ocrDownloadDocx} ({formatBytes(result.docxBlob.size)})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      try {
                        const pdfBlob = await getActivePdfBlob();
                        if (!pdfBlob || !downloadBlob(pdfBlob, `${baseName}.pdf`)) {
                          onNotify('error', t.downloadFailedError);
                        }
                      } catch {
                        onNotify('error', t.downloadFailedError);
                      }
                    })();
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.ocrDownloadPdf}</span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => {
                      void (async () => {
                        const pdfBlob = await getActivePdfBlob();
                        if (pdfBlob) {
                          await onSaveToVault(pdfBlob, `${baseName}.pdf`, 'pdf', 'ocr-tool');
                        }
                      })();
                    }}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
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
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.readyToDownload}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {t.ocrConfidenceLabel}: {result.confidence}%
                </span>
              </div>

              <textarea
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                rows={10}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-4 text-sm text-slate-900 dark:text-slate-100 font-mono leading-relaxed focus:outline-none focus:border-blue-500"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
