import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, FolderPlus, Loader2} from 'lucide-react';
import {addPdfWatermark} from '../../services/converters/pdfWatermark';
import {isPdfEncryptedError, PdfPasswordError} from '../../services/pdfEngine';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

export const PdfWatermarkTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(44);
  const [opacity, setOpacity] = useState(0.28);
  const [rotation, setRotation] = useState(35);
  const [colorHex, setColorHex] = useState('#2563eb');
  const [layout, setLayout] = useState<'diagonal' | 'tiled'>('diagonal');
  const [progress, setProgress] = useState<number | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setItems([{id: generateId(), file: initialFiles[0]}]);
      setResultBlob(null);
      setPdfPassword(undefined);
      setPasswordPromptMode('none');
    }
  }, [initialFiles]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}_watermarked.pdf` : 'watermarked.pdf';

  const handleApply = async (passwordOverride?: string) => {
    if (!activeFile) {
      onNotify('error', t.noFilesSelected);
      return;
    }
    if (!text.trim()) {
      onNotify('error', t.watermarkEmptyError);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(25);
    setResultBlob(null);

    try {
      const blob = await addPdfWatermark(
        activeFile,
        {
          text,
          fontSize,
          opacity,
          rotation,
          colorHex,
          layout,
          pages: 'all',
        },
        passwordOverride ?? pdfPassword,
        controller.signal
      );

      setResultBlob(blob);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: outputName,
        toolId: 'pdf-watermark',
        conversionType: t.tools['pdf-watermark'].name,
        inputSize: activeFile.size,
        outputSize: blob.size,
        status: 'success',
      });

      onNotify('success', t.readyToDownload, `${outputName} (${formatBytes(blob.size)})`);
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
        toolId="pdf-watermark"
        onFilesAdded={(files) => {
          setItems([{id: generateId(), file: files[0]}]);
          setResultBlob(null);
          setPdfPassword(undefined);
          setPasswordPromptMode('none');
        }}
        onRemoveFile={() => {
          abortRef.current?.abort();
          setItems([]);
          setResultBlob(null);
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkTextLabel}
              </label>
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setResultBlob(null);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkLayoutLabel}
              </label>
              <select
                value={layout}
                onChange={(e) => {
                  setLayout(e.target.value as 'diagonal' | 'tiled');
                  setResultBlob(null);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="diagonal">{t.watermarkLayoutDiagonal}</option>
                <option value="tiled">{t.watermarkLayoutTiled}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkColorLabel}
              </label>
              <input
                type="color"
                value={colorHex}
                onChange={(e) => {
                  setColorHex(e.target.value);
                  setResultBlob(null);
                }}
                className="w-full h-11 p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkFontSizeLabel} ({fontSize}px)
              </label>
              <input
                type="range"
                min={14}
                max={96}
                value={fontSize}
                onChange={(e) => {
                  setFontSize(Number(e.target.value));
                  setResultBlob(null);
                }}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkOpacityLabel} ({Math.round(opacity * 100)}%)
              </label>
              <input
                type="range"
                min={10}
                max={90}
                value={Math.round(opacity * 100)}
                onChange={(e) => {
                  setOpacity(Number(e.target.value) / 100);
                  setResultBlob(null);
                }}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.watermarkRotationLabel} ({rotation}°)
              </label>
              <input
                type="range"
                min={-60}
                max={60}
                value={rotation}
                onChange={(e) => {
                  setRotation(Number(e.target.value));
                  setResultBlob(null);
                }}
                className="w-full"
              />
            </div>
          </div>

          {passwordPromptMode !== 'none' && (
            <PdfPasswordPrompt
              t={t}
              mode={passwordPromptMode}
              incorrectPassword={incorrectPassword}
              fileName={activeFile.name}
              onUnlock={(pw) => {
                setPdfPassword(pw);
                void handleApply(pw);
              }}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null || passwordPromptMode === 'unsupported'}
              onClick={() => void handleApply()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['pdf-watermark'].actionLabel}</span>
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
                    onClick={() => void onSaveToVault(resultBlob, outputName, 'pdf', 'pdf-watermark')}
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
