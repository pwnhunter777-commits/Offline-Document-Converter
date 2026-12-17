import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, FolderPlus, Loader2} from 'lucide-react';
import {
  convertSlidesToPdf,
  extractPptxPreview,
  type PptxPreviewResult,
} from '../../services/converters/pptxToPdf';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const PptxToPdfTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [preview, setPreview] = useState<PptxPreviewResult | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadTokenRef = useRef(0);

  const loadDeck = async (file: File) => {
    const token = ++loadTokenRef.current;
    setItems([{id: generateId(), file}]);
    setPreview(null);
    setResultBlob(null);
    try {
      const res = await extractPptxPreview(file);
      if (token !== loadTokenRef.current) return;
      setPreview(res);
    } catch (err) {
      if (token !== loadTokenRef.current) return;
      setItems([]);
      onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
    }
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      void loadDeck(initialFiles[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}_slides.pdf` : 'slides.pdf';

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
      const blob = await convertSlidesToPdf(
        preview.slides,
        (pct) => setProgress(pct),
        controller.signal
      );
      setResultBlob(blob);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: outputName,
        toolId: 'pptx-to-pdf',
        conversionType: t.tools['pptx-to-pdf'].name,
        inputSize: activeFile.size,
        outputSize: blob.size,
        status: 'success',
        note: `${preview.slides.length} slide(s)`,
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
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        expectedKind="pptx"
        multiple={false}
        files={items}
        toolId="pptx-to-pdf"
        onFilesAdded={(files) => void loadDeck(files[0])}
        onRemoveFile={() => {
          loadTokenRef.current += 1;
          abortRef.current?.abort();
          setItems([]);
          setPreview(null);
          setResultBlob(null);
        }}
        supportedLabel="PPTX"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {activeFile && preview && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void handleConvert()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['pptx-to-pdf'].actionLabel}</span>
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
                    onClick={() => void onSaveToVault(resultBlob, outputName, 'pdf', 'pptx-to-pdf')}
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
              {t.pptxPreviewTitle} ({preview.slides.length})
            </p>
            <div
              className="max-h-96 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-4 text-sm [&_.slide-card]:rounded-xl [&_.slide-card]:border [&_.slide-card]:border-slate-200 [&_.slide-card]:dark:border-slate-800 [&_.slide-card]:bg-white [&_.slide-card]:dark:bg-slate-900 [&_.slide-card]:p-4 [&_h3]:font-semibold [&_h3]:text-slate-900 [&_h3]:dark:text-white [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:text-xs [&_li]:text-slate-600 [&_li]:dark:text-slate-300 [&_img]:mt-3 [&_img]:max-h-40 [&_img]:rounded-lg"
              dangerouslySetInnerHTML={{__html: preview.previewHtml}}
            />
          </div>
        </div>
      )}
    </div>
  );
};
