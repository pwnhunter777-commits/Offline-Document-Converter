import React, {useEffect, useRef, useState} from 'react';
import {CheckCircle2, Download, Eraser, FolderPlus, Info, Loader2, PenTool} from 'lucide-react';
import {signPdfWithImage} from '../../services/converters/pdfSign';
import {
  destroyPdfDocument,
  isPdfEncryptedError,
  loadPdfDocument,
  PdfEncryptedUnsupportedError,
  PdfPasswordError,
  renderPdfPageToCanvas,
} from '../../services/pdfEngine';
import {validateFileSecurity} from '../../services/security';
import {downloadBlob, formatBytes, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import {PdfPasswordPrompt} from '../PdfPasswordPrompt';
import type {ToolProps} from './toolProps';

type SignatureMode = 'draw' | 'type' | 'upload';

export const PdfSignTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [items, setItems] = useState<UploadedFileItem[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [targetPage, setTargetPage] = useState(1);
  const [applyAllPages, setApplyAllPages] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [xRatio, setXRatio] = useState(0.58);
  const [yRatio, setYRatio] = useState(0.75);
  const [widthRatio, setWidthRatio] = useState(0.24);
  const [sigMode, setSigMode] = useState<SignatureMode>('draw');
  const [typedName, setTypedName] = useState('');
  const [uploadedSigBytes, setUploadedSigBytes] = useState<{
    bytes: Uint8Array;
    kind: 'png' | 'jpeg';
  } | null>(null);
  const [hasDrawnStroke, setHasDrawnStroke] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [pdfPassword, setPdfPassword] = useState<string | undefined>(undefined);
  const [passwordPromptMode, setPasswordPromptMode] = useState<'none' | 'unlock' | 'unsupported'>('none');
  const [incorrectPassword, setIncorrectPassword] = useState(false);

  const padRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const sigUploadRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const previewTokenRef = useRef(0);
  const unmountedRef = useRef(false);

  const activeFile = items[0]?.file ?? null;
  const outputName = activeFile ? `${stripExtension(activeFile.name)}_signed.pdf` : 'signed.pdf';

  const renderTargetPagePreview = async (file: File, pageNum: number, password?: string) => {
    const token = ++previewTokenRef.current;
    try {
      const doc = await loadPdfDocument(await file.arrayBuffer(), password);
      try {
        if (unmountedRef.current || token !== previewTokenRef.current) return;
        setPageCount(doc.numPages);
        const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
        setTargetPage(safePage);
        const canvas = await renderPdfPageToCanvas(doc, safePage, 1.0);
        try {
          if (unmountedRef.current || token !== previewTokenRef.current) return;
          setPreviewDataUrl(canvas.toDataURL('image/png'));
          setPasswordPromptMode('none');
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        await destroyPdfDocument(doc);
      }
    } catch (err) {
      if (unmountedRef.current || token !== previewTokenRef.current) return;
      if (err instanceof PdfPasswordError) {
        setPasswordPromptMode('unlock');
        setIncorrectPassword(err.incorrect);
      } else if (isPdfEncryptedError(err)) {
        setPasswordPromptMode('unsupported');
      }
    }
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      const f = initialFiles[0];
      setItems([{id: generateId(), file: f}]);
      setResultBlob(null);
      setPdfPassword(undefined);
      void renderTargetPagePreview(f, 1);
    }
  }, [initialFiles]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  const clearPad = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnStroke(false);
    setResultBlob(null);
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / Math.max(1, rect.width);
    const scaleY = e.currentTarget.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onPadPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore on environments without pointer capture
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const {x, y} = getPointerPos(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setHasDrawnStroke(true);
    setResultBlob(null);
  };

  const onPadPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const {x, y} = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const onPadPointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = false;
    if (e && padRef.current) {
      try {
        if (padRef.current.hasPointerCapture(e.pointerId)) {
          padRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  };

  const handleSigImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const check = await validateFileSecurity(file, ['image']);
    if (!check.valid) {
      onNotify('error', t.invalidFileError);
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    if (!isPng && !isJpeg) {
      onNotify('error', t.signUploadPngJpgError);
      return;
    }
    setUploadedSigBytes({bytes, kind: isPng ? 'png' : 'jpeg'});
    setResultBlob(null);
  };

  const exportSignatureBytes = async (): Promise<{bytes: Uint8Array; kind: 'png' | 'jpeg'} | null> => {
    if (sigMode === 'upload') {
      return uploadedSigBytes;
    }
    if (sigMode === 'draw') {
      if (!hasDrawnStroke || !padRef.current) return null;
      const blob = await new Promise<Blob | null>((resolve) =>
        padRef.current!.toBlob(resolve, 'image/png')
      );
      if (!blob) return null;
      return {bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png'};
    }

    // Type signature -> render onto crisp PNG canvas
    const trimmed = typedName.trim();
    if (!trimmed) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 140;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'italic 600 46px Georgia, "Times New Roman", serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(trimmed, 18, 74, canvas.width - 36);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return null;
      return {bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png'};
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  const handleApplySignature = async (passwordOverride?: string) => {
    if (!activeFile) {
      onNotify('error', t.noFilesSelected);
      return;
    }
    const sig = await exportSignatureBytes();
    if (!sig) {
      onNotify('error', t.signMissingSignatureError);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(25);
    setResultBlob(null);

    try {
      const targetPages =
        applyAllPages && pageCount > 0
          ? Array.from({length: pageCount}, (_, i) => i + 1)
          : [targetPage];

      const signed = await signPdfWithImage(
        activeFile,
        sig.bytes,
        sig.kind,
        {
          xRatio,
          yRatio,
          widthRatio,
          pages: targetPages,
        },
        passwordOverride ?? pdfPassword,
        controller.signal
      );

      setResultBlob(signed);
      setPasswordPromptMode('none');
      setIncorrectPassword(false);

      await onRecordHistory({
        fileName: activeFile.name,
        outputFileName: outputName,
        toolId: 'pdf-sign',
        conversionType: t.tools['pdf-sign'].name,
        inputSize: activeFile.size,
        outputSize: signed.size,
        status: 'success',
      });

      onNotify('success', t.readyToDownload, `${outputName} (${formatBytes(signed.size)})`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        onNotify('info', t.processingCancelled);
      } else if (err instanceof PdfEncryptedUnsupportedError || isPdfEncryptedError(err)) {
        if (err instanceof PdfPasswordError) {
          setPasswordPromptMode('unlock');
          setIncorrectPassword(err.incorrect);
          onNotify('error', err.incorrect ? t.passwordIncorrectError : t.passwordProtectedTitle);
        } else {
          setPasswordPromptMode('unsupported');
          onNotify('error', t.passwordProtectedTitle, t.passwordProtectedLibBody);
        }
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
        toolId="pdf-sign"
        onFilesAdded={(files) => {
          const f = files[0];
          setItems([{id: generateId(), file: f}]);
          setResultBlob(null);
          setPdfPassword(undefined);
          void renderTargetPagePreview(f, 1);
        }}
        onRemoveFile={() => {
          abortRef.current?.abort();
          setItems([]);
          setPreviewDataUrl(null);
          setResultBlob(null);
          setPageCount(0);
          setPasswordPromptMode('none');
        }}
        supportedLabel="PDF"
        onValidationError={(msg) => onNotify('error', msg)}
        onInfo={(msg) => onNotify('info', msg)}
        uploadProgress={progress}
        onCancelProcessing={() => abortRef.current?.abort()}
      />

      {activeFile && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs text-slate-700 dark:text-slate-200">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>{t.signVisualOnlyNotice}</span>
          </div>

          {passwordPromptMode !== 'none' && (
            <PdfPasswordPrompt
              t={t}
              mode={passwordPromptMode}
              incorrectPassword={incorrectPassword}
              fileName={activeFile.name}
              onUnlock={(pw) => {
                setPdfPassword(pw);
                void renderTargetPagePreview(activeFile, targetPage, pw);
              }}
            />
          )}

          {/* Signature Creation Controls */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  {id: 'draw', label: t.signDrawTab},
                  {id: 'type', label: t.signTypeTab},
                  {id: 'upload', label: t.signUploadTab},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSigMode(tab.id);
                    setResultBlob(null);
                  }}
                  className={`min-h-[40px] px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer ${
                    sigMode === tab.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {sigMode === 'draw' && (
              <div className="space-y-2">
                <canvas
                  ref={padRef}
                  width={520}
                  height={160}
                  onPointerDown={onPadPointerDown}
                  onPointerMove={onPadPointerMove}
                  onPointerUp={onPadPointerUp}
                  onPointerLeave={onPadPointerUp}
                  className="w-full max-w-lg h-40 rounded-xl border border-slate-300 dark:border-slate-700 bg-white touch-none cursor-crosshair"
                />
                <button
                  type="button"
                  onClick={clearPad}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{t.signClearPad}</span>
                </button>
              </div>
            )}

            {sigMode === 'type' && (
              <div className="max-w-lg space-y-2">
                <input
                  type="text"
                  value={typedName}
                  onChange={(e) => {
                    setTypedName(e.target.value);
                    setResultBlob(null);
                  }}
                  placeholder={t.signTypedPlaceholder}
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
                {typedName.trim() && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 italic font-serif text-3xl">
                    {typedName}
                  </div>
                )}
              </div>
            )}

            {sigMode === 'upload' && (
              <div>
                <input
                  ref={sigUploadRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    void handleSigImageUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => sigUploadRef.current?.click()}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <PenTool className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t.signUploadTab} (PNG/JPG)</span>
                </button>
                {uploadedSigBytes && (
                  <span className="ml-3 text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    Loaded ({uploadedSigBytes.kind.toUpperCase()})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Placement Options & Page Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.signTargetPageLabel}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, pageCount)}
                  disabled={applyAllPages}
                  value={targetPage}
                  onChange={(e) => {
                    const maxP = Math.max(1, pageCount);
                    const p = Math.max(1, Math.min(maxP, Number(e.target.value) || 1));
                    setTargetPage(p);
                    if (activeFile) void renderTargetPagePreview(activeFile, p, pdfPassword);
                  }}
                  className="w-24 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyAllPages}
                    onChange={(e) => setApplyAllPages(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>{t.rotateAllPages}</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.signSizeLabel} ({Math.round(widthRatio * 100)}%)
              </label>
              <input
                type="range"
                min={12}
                max={48}
                value={Math.round(widthRatio * 100)}
                onChange={(e) => {
                  setWidthRatio(Number(e.target.value) / 100);
                  setResultBlob(null);
                }}
                className="w-full"
              />
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center">
              {t.signPlacementHint}
            </div>
          </div>

          {previewDataUrl && (
            <div className="max-w-md mx-auto">
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = (e.clientX - rect.left) / Math.max(1, rect.width);
                  const clickY = (e.clientY - rect.top) / Math.max(1, rect.height);
                  setXRatio(Math.max(0.02, Math.min(0.85, clickX - widthRatio / 2)));
                  setYRatio(Math.max(0.02, Math.min(0.9, clickY - 0.04)));
                  setResultBlob(null);
                }}
                className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-white cursor-crosshair select-none"
              >
                <img src={previewDataUrl} alt={`Page ${targetPage}`} className="w-full h-auto block" />
                <div
                  className="absolute border-2 border-blue-600 bg-blue-500/20 rounded pointer-events-none"
                  style={{
                    left: `${xRatio * 100}%`,
                    top: `${yRatio * 100}%`,
                    width: `${widthRatio * 100}%`,
                    height: '8%',
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={progress !== null || passwordPromptMode === 'unsupported'}
              onClick={() => void handleApplySignature()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['pdf-sign'].actionLabel}</span>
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
                    onClick={() => void onSaveToVault(resultBlob, outputName, 'pdf', 'pdf-sign')}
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
