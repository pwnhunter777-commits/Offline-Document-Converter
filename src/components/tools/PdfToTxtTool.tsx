import React, {useEffect, useRef, useState} from 'react';
import {Copy, Download, FileText, FolderPlus, Loader2} from 'lucide-react';
import {convertPdfToTxt, type PdfToTxtResult} from '../../services/converters/textHtmlConverters';
import {isPdfEncryptedError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const PdfToTxtTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [includeSeparators, setIncludeSeparators] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<PdfToTxtResult | null>(null);
  const [editableText, setEditableText] = useState('');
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
      const res = await convertPdfToTxt(
        file,
        includeSeparators,
        (cur, tot) => setProgress(Math.round((cur / Math.max(1, tot)) * 100)),
        undefined,
        ctrl.signal
      );
      const name = `${stripExtension(file.name)}.txt`;
      setResult(res);
      setEditableText(res.text);
      setOutName(name);
      await onRecordHistory({
        fileName: file.name,
        outputFileName: name,
        toolId: 'pdf-to-txt',
        conversionType: t.tools['pdf-to-txt'].name,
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

  const makeCurrentBlob = () => new Blob([editableText], {type: 'text/plain;charset=utf-8'});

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
        toolId="pdf-to-txt"
        onFilesAdded={(added) => {
          setFiles([{id: generateId(), file: added[0]}]);
          setResult(null);
        }}
        onRemoveFile={() => {
          setFiles([]);
          setResult(null);
          setEditableText('');
        }}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      {files.length > 0 && (
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSeparators}
              onChange={(e) => setIncludeSeparators(e.target.checked)}
            />
            <span>{t.includePageSeparators}</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleConvert()}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              <span>{t.convertAction}</span>
            </button>

            {result && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const blob = makeCurrentBlob();
                    if (!downloadBlob(blob, outName)) onNotify('error', t.downloadFailed);
                  }}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadFile} ({formatBytes(makeCurrentBlob().size)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(editableText);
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
                    onClick={() => void onSaveToVault(makeCurrentBlob(), outName, 'txt', 'pdf-to-txt')}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-blue-600" />
                    <span>{t.saveToVault}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t.extractedTextLabel}</span>
            <span className="font-mono tabular-nums">
              {editableText.length} chars · {result.pageCount} pages
            </span>
          </div>
          <textarea
            value={editableText}
            onChange={(e) => setEditableText(e.target.value)}
            rows={12}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 font-mono"
          />
        </div>
      )}
    </div>
  );
};
