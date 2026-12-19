import React, {useEffect, useMemo, useState} from 'react';
import {Download, FileText, FolderPlus, Loader2} from 'lucide-react';
import {convertHtmlToPdf} from '../../services/converters/textHtmlConverters';
import {sanitizeHtmlStrict} from '../../services/security';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

export const HtmlToPdfTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [htmlInput, setHtmlInput] = useState(
    '<h1>Sample Document</h1>\n<p>Paste or upload HTML content to export a clean offline PDF.</p>\n<ul><li>Safe XSS-sanitized preview</li><li>English &amp; Tamil support (தமிழ்)</li></ul>'
  );
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [processing, setProcessing] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outName, setOutName] = useState('document.pdf');

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      const f = initialFiles[0];
      setFiles([{id: generateId(), file: f}]);
      void f.text().then(setHtmlInput).catch(() => undefined);
    }
  }, [initialFiles, files.length]);

  const sanitizedPreview = useMemo(() => sanitizeHtmlStrict(htmlInput).html, [htmlInput]);

  const handleConvert = async () => {
    if (!htmlInput.trim()) return;
    setProcessing(true);
    setOutBlob(null);
    try {
      const blob = await convertHtmlToPdf(htmlInput, {pageSize, orientation});
      const base = files[0]?.file ? stripExtension(files[0].file.name) : 'html_document';
      const name = `${base}.pdf`;
      setOutBlob(blob);
      setOutName(name);
      if (!downloadBlob(blob, name)) {
        onNotify('error', t.downloadFailed);
      } else {
        onNotify('success', t.conversionSuccess, name);
      }
      await onRecordHistory({
        fileName: files[0]?.file.name ?? 'pasted-html.html',
        outputFileName: name,
        toolId: 'html-to-pdf',
        conversionType: t.tools['html-to-pdf'].name,
        inputSize: new Blob([htmlInput]).size,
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
        accept=".html,.htm,text/html"
        expectedKind="html"
        files={files}
        supportedLabel="HTML, HTM"
        toolId="html-to-pdf"
        onFilesAdded={(added) => {
          const f = added[0];
          if (!f) return;
          setFiles([{id: generateId(), file: f}]);
          void f.text().then(setHtmlInput).catch(() => onNotify('error', t.corruptedFileError));
        }}
        onRemoveFile={() => setFiles([])}
        onValidationError={(msg) => onNotify('error', msg)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t.htmlEditorLabel}
          </label>
          <textarea
            value={htmlInput}
            onChange={(e) => setHtmlInput(e.target.value)}
            rows={12}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t.sanitizedPreviewLabel}
          </p>
          <div
            className="min-h-[260px] max-h-[300px] overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-white p-4 text-slate-900 text-sm"
            dangerouslySetInnerHTML={{__html: sanitizedPreview}}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={pageSize}
          onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="a4">A4</option>
          <option value="letter">Letter</option>
        </select>
        <select
          value={orientation}
          onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="portrait">{t.portrait}</option>
          <option value="landscape">{t.landscape}</option>
        </select>
        <button
          type="button"
          disabled={processing || !htmlInput.trim()}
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
                onClick={() => void onSaveToVault(outBlob, outName, 'pdf', 'html-to-pdf')}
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
