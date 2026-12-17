import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, Eraser, FolderPlus, Loader2} from 'lucide-react';
import {
  readPdfMetadata,
  scrubAllPdfMetadata,
  writePdfMetadata,
} from '../../services/converters/pdfMetadata';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

export const PdfMetadataTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);
  const loadTokenRef = useRef(0);

  const resetMetadataFields = () => {
    setTitle('');
    setAuthor('');
    setSubject('');
    setKeywords('');
    setCreator('');
    setProducer('');
    setPageCount(0);
  };

  const loadMetadata = async (file: File, password?: string) => {
    const token = ++loadTokenRef.current;
    setBusy(true);
    try {
      const meta = await readPdfMetadata(file, password);
      if (token !== loadTokenRef.current) return;
      setTitle(meta.title);
      setAuthor(meta.author);
      setSubject(meta.subject);
      setKeywords(meta.keywords);
      setCreator(meta.creator);
      setProducer(meta.producer);
      setPageCount(meta.pageCount);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);
    } catch (err) {
      if (token !== loadTokenRef.current) return;
      if (err instanceof PdfPasswordError) {
        setPasswordPromptMode('unlock');
        setIncorrectPassword(err.incorrect);
      } else if (isPdfEncryptedError(err)) {
        resetMetadataFields();
        setPasswordPromptMode('unsupported');
        onNotify('error', t.passwordProtectedTitle, t.passwordProtectedLibBody);
      } else {
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    } finally {
      if (token === loadTokenRef.current) {
        setBusy(false);
      }
    }
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      const f = initialFiles[0];
      setItems([{id: generateId(), file: f}]);
      setResultBlob(null);
      setPdfPassword(undefined);
      void loadMetadata(f);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}_metadata.pdf` : 'metadata.pdf';

  const handleSave = async (scrub = false) => {
    if (!activeFile) {
      onNotify('error', t.noFilesSelected);
      return;
    }
    setBusy(true);
    setResultBlob(null);
    try {
      const blob = scrub
        ? await scrubAllPdfMetadata(activeFile, pdfPassword)
        : await writePdfMetadata(
            activeFile,
            {title, author, subject, keywords, creator, producer},
            pdfPassword
          );
      if (scrub) {
        setTitle('');
        setAuthor('');
        setSubject('');
        setKeywords('');
        setCreator('');
        setProducer('');
      }
      setResultBlob(blob);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: outputName,
        toolId: 'pdf-metadata',
        conversionType: t.tools['pdf-metadata'].name,
        inputSize: activeFile.size,
        outputSize: blob.size,
        status: 'success',
        note: scrub ? 'All metadata scrubbed' : 'Metadata updated',
      });

      onNotify('success', t.readyToDownload, `${outputName} (${formatBytes(blob.size)})`);
    } catch (err) {
      if (err instanceof PdfPasswordError) {
        setPasswordPromptMode('unlock');
        setIncorrectPassword(err.incorrect);
      } else if (isPdfEncryptedError(err)) {
        setPasswordPromptMode('unsupported');
      } else {
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    } finally {
      setBusy(false);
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
        toolId="pdf-metadata"
        onFilesAdded={(files) => {
          const f = files[0];
          setItems([{id: generateId(), file: f}]);
          setResultBlob(null);
          setPdfPassword(undefined);
          resetMetadataFields();
          void loadMetadata(f);
        }}
        onRemoveFile={() => {
          loadTokenRef.current += 1;
          setItems([]);
          setResultBlob(null);
          resetMetadataFields();
          setPasswordPromptMode('none');
        }}
        supportedLabel="PDF"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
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
                void loadMetadata(activeFile, pw);
              }}
            />
          )}

          {pageCount > 0 && (
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {t.totalPages}: {pageCount}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                {label: t.metaTitleLabel, val: title, set: setTitle},
                {label: t.metaAuthorLabel, val: author, set: setAuthor},
                {label: t.metaSubjectLabel, val: subject, set: setSubject},
                {label: t.metaKeywordsLabel, val: keywords, set: setKeywords},
                {label: t.metaCreatorLabel, val: creator, set: setCreator},
                {label: t.metaProducerLabel, val: producer, set: setProducer},
              ] as const
            ).map((field) => (
              <div key={field.label}>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={field.val}
                  onChange={(e) => {
                    field.set(e.target.value);
                    setResultBlob(null);
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || passwordPromptMode === 'unsupported'}
              onClick={() => void handleSave(false)}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['pdf-metadata'].actionLabel}</span>
            </button>

            <button
              type="button"
              disabled={busy || passwordPromptMode === 'unsupported'}
              onClick={() => void handleSave(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60 cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
              <span>{t.metaScrubBtn}</span>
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
                    onClick={() => void onSaveToVault(resultBlob, outputName, 'pdf', 'pdf-metadata')}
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
        </div>
      )}
    </div>
  );
};
