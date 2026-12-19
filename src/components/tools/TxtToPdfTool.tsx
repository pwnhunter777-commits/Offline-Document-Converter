import React, {useEffect, useState} from 'react';
import {Download, FileText, FolderPlus, Loader2} from 'lucide-react';
import {convertTxtToPdf} from '../../services/converters/textHtmlConverters';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const TxtToPdfTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [textInput, setTextInput] = useState('');
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [fontSize, setFontSize] = useState(11);
  const [marginMm, setMarginMm] = useState(15);
  const [processing, setProcessing] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outName, setOutName] = useState('text_document.pdf');

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      const f = initialFiles[0];
      setFiles([{id: generateId(), file: f}]);
      void f.text().then(setTextInput).catch(() => undefined);
    }
  }, [initialFiles, files.length]);

  const handleConvert = async () => {
    if (!textInput.trim()) return;
    setProcessing(true);
    setOutBlob(null);
    try {
      const blob = await convertTxtToPdf(textInput, {pageSize, fontSize, marginMm});
      const base = files[0]?.file ? stripExtension(files[0].file.name) : 'text_document';
      const name = `${base}.pdf`;
      setOutBlob(blob);
      setOutName(name);
      if (!downloadBlob(blob, name)) {
        onNotify('error', t.downloadFailed);
      } else {
        onNotify('success', t.conversionSuccess, name);
      }
      await onRecordHistory({
        fileName: files[0]?.file.name ?? 'text-input.txt',
        outputFileName: name,
        toolId: 'txt-to-pdf',
        conversionType: t.tools['txt-to-pdf'].name,
        inputSize: new Blob([textInput]).size,
        outputSize: blob.size,
        status: 'success',
      });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileUploadZone
        t={t}
        accept=".txt,.csv,text/plain,text/csv"
        expectedKind={['txt', 'csv']}
        files={files}
        supportedLabel="TXT, CSV"
        toolId="txt-to-pdf"
        onFilesAdded={(added) => {
          const f = added[0];
          if (!f) return;
          setFiles([{id: generateId(), file: f}]);
          void f.text().then(setTextInput).catch(() => onNotify('error', t.corruptedFileError));
        }}
        onRemoveFile={() => setFiles([])}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t.txtEditorLabel}
        </label>
        <textarea
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          rows={10}
          placeholder={t.txtEditorPlaceholder}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-300">{t.pageSize}</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')}
              className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-300 flex justify-between">
              <span>{t.fontSizeLabel}</span>
              <span className="font-mono tabular-nums">{fontSize}pt</span>
            </span>
            <input
              type="range"
              min={8}
              max={20}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full mt-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-300 flex justify-between">
              <span>{t.marginLabel}</span>
              <span className="font-mono tabular-nums">{marginMm}mm</span>
            </span>
            <input
              type="range"
              min={10}
              max={30}
              value={marginMm}
              onChange={(e) => setMarginMm(Number(e.target.value))}
              className="w-full mt-2"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={processing || !textInput.trim()}
          onClick={() => void handleConvert()}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
        >
          {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          <span>{t.convertAction}</span>
        </button>

        {outBlob && (
          <>
            <button
              type="button"
              onClick={() => {
                if (!downloadBlob(outBlob, outName)) onNotify('error', t.downloadFailed);
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t.downloadFile} ({formatBytes(outBlob.size)})</span>
            </button>
            {onSaveToVault && (
              <button
                type="button"
                onClick={() => void onSaveToVault(outBlob, outName, 'pdf', 'txt-to-pdf')}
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
  );
};
