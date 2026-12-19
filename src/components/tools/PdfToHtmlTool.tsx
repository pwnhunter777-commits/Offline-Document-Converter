import React, {useEffect, useRef, useState} from 'react';
import {Copy, Download, FileCode2, FolderPlus, Loader2} from 'lucide-react';
import {convertPdfToHtml, type PdfToHtmlResult} from '../../services/converters/textHtmlConverters';
import {isPdfEncryptedError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const PdfToHtmlTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<PdfToHtmlResult | null>(null);
  const [outName, setOutName] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      setFiles([{id: generateId(), file: initialFiles[0]}]);
    }
  }, [initialFiles, files.length]);

  const handleConvert = async () => {
    const file = files[0]?.file;
    if (!file) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setProcessing(true);
    setProgress(5);
    setResult(null);
    try {
      const res = await convertPdfToHtml(
        file,
        (cur, tot) => setProgress(Math.round((cur / Math.max(1, tot)) * 100)),
        undefined,
        ctrl.signal
      );
      const name = `${stripExtension(file.name)}.html`;
      setResult(res);
      setOutName(name);
      await onRecordHistory({
        fileName: file.name,
        outputFileName: name,
        toolId: 'pdf-to-html',
        conversionType: t.tools['pdf-to-html'].name,
        inputSize: file.size,
        outputSize: res.blob.size,
        status: 'success',
      });
      onNotify('success', t.conversionSuccess, name);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.operationCancelled);
      } else {
        onNotify('error', isPdfEncryptedError(err) ? t.encryptedPdfError : t.conversionFailed);
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-5">
      <FileUploadZone
        t={t}
        accept=".pdf,application/pdf"
        expectedKind="pdf"
        files={files}
        supportedLabel="PDF"
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
        toolId="pdf-to-html"
        onFilesAdded={(added) => {
          setFiles([{id: generateId(), file: added[0]}]);
          setResult(null);
        }}
        onRemoveFile={() => {
          setFiles([]);
          setResult(null);
        }}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleConvert()}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode2 className="w-4 h-4" />}
            <span>{t.convertAction}</span>
          </button>

          {result && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!downloadBlob(result.blob, outName)) onNotify('error', t.downloadFailed);
                }}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadFile} ({formatBytes(result.blob.size)})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(result.html);
                  onNotify('success', t.copiedToClipboard);
                }}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>{t.copyText}</span>
              </button>
              {onSaveToVault && (
                <button
                  type="button"
                  onClick={() => void onSaveToVault(result.blob, outName, 'html', 'pdf-to-html')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-blue-600" />
                  <span>{t.saveToVault}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t.sanitizedPreviewLabel} ({result.pageCount})
          </p>
          <div
            className="prose prose-sm dark:prose-invert max-w-none max-h-96 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-950"
            dangerouslySetInnerHTML={{__html: result.safePreviewHtml}}
          />
        </div>
      )}
    </div>
  );
};
