import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  Crop,
  Download,
  FolderPlus,
  Loader2,
  RotateCw,
  Trash2,
  UploadCloud,
  VideoOff,
} from 'lucide-react';
import {
  exportScansToPdf,
  processScanCanvasFilter,
  type ScanFilterMode,
} from '../../services/converters/docScanner';
import {
  createTrackedObjectUrl,
  revokeTrackedObjectUrl,
} from '../../services/resourceManager';
import {getSecurityPolicy, validateFileSecurity} from '../../services/security';
import {logSecurityEvent} from '../../services/securityLog';
import {downloadBlob, formatBytes, generateId} from '../../utils/format';
import type {ToolProps} from './toolProps';

interface ScanPageItem {
  id: string;
  rawBlob: Blob;
  processedBlob: Blob;
  previewUrl: string;
  filter: ScanFilterMode;
  turns: number;
  autoCrop?: boolean;
}

export const DocScannerTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<ScanFilterMode>('color-boost');
  const [autoCropDefault, setAutoCropDefault] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      stopCamera();
      abortRef.current?.abort();
      for (const u of urls) {
        revokeTrackedObjectUrl(u);
      }
      urls.clear();
    };
  }, []);

  const addRawScanBlob = async (
    rawBlob: Blob,
    filter: ScanFilterMode,
    turns = 0,
    autoCrop = autoCropDefault
  ) => {
    const processed = await processScanCanvasFilter(rawBlob, filter, turns, autoCrop);
    const previewUrl = createTrackedObjectUrl(processed.blob, 'scan-page');
    previewUrlsRef.current.add(previewUrl);
    setPages((prev) => [
      ...prev,
      {
        id: generateId(),
        rawBlob,
        processedBlob: processed.blob,
        previewUrl,
        filter,
        turns,
        autoCrop: processed.autoCropped,
      },
    ]);
    setResultBlob(null);
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      void (async () => {
        try {
          for (const f of initialFiles) {
            await addRawScanBlob(f, activeFilter);
          }
        } catch (err) {
          onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  const startCamera = async () => {
    setCameraError(false);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API unavailable');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}},
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(true);
      setCameraActive(false);
      void logSecurityEvent({
        category: 'scan_camera_denied',
        severity: 'info',
        toolId: 'doc-scanner',
        rule: 'camera_unavailable_or_denied',
      });
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const policy = getSecurityPolicy();
    if (pages.length >= policy.maxBatchFiles) {
      onNotify('error', `${t.secBatchLimitMsg} (${policy.maxBatchFiles})`);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92)
      );
      if (blob) {
        await addRawScanBlob(blob, activeFilter, 0);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList) return;
    const policy = getSecurityPolicy();
    const candidates = Array.from(fileList);
    if (pages.length + candidates.length > policy.maxBatchFiles) {
      onNotify('error', `${t.secBatchLimitMsg} (${policy.maxBatchFiles})`);
      return;
    }
    for (const file of candidates) {
      const check = await validateFileSecurity(file, ['image'], policy);
      if (!check.valid) {
        onNotify(
          'error',
          check.reason === 'size_limit_exceeded'
            ? `${file.name}: ${t.secFileTooLargeMsg} (${policy.maxFileSizeMb} MB)`
            : `${file.name}: ${t.invalidFileError}`
        );
        continue;
      }
      try {
        await addRawScanBlob(file, activeFilter, 0);
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
      }
    }
  };

  const updatePage = async (
    id: string,
    nextFilter: ScanFilterMode,
    nextTurns: number,
    nextAutoCrop?: boolean
  ) => {
    const target = pages.find((p) => p.id === id);
    if (!target) return;
    const useCrop = nextAutoCrop !== undefined ? nextAutoCrop : Boolean(target.autoCrop);
    try {
      const processed = await processScanCanvasFilter(target.rawBlob, nextFilter, nextTurns, useCrop);
      const nextUrl = createTrackedObjectUrl(processed.blob, 'scan-page');
      previewUrlsRef.current.add(nextUrl);
      previewUrlsRef.current.delete(target.previewUrl);
      revokeTrackedObjectUrl(target.previewUrl);
      setPages((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                processedBlob: processed.blob,
                previewUrl: nextUrl,
                filter: nextFilter,
                turns: nextTurns,
                autoCrop: useCrop,
              }
            : p
        )
      );
      if (nextAutoCrop && !processed.autoCropped) {
        onNotify('info', t.scanNoEdgesDetected);
      }
      setResultBlob(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
    }
  };

  const removePage = (id: string) => {
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        previewUrlsRef.current.delete(target.previewUrl);
        revokeTrackedObjectUrl(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
    setResultBlob(null);
  };

  const handleExportPdf = async () => {
    if (pages.length === 0) {
      onNotify('error', t.noFilesSelected);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(10);
    setResultBlob(null);

    try {
      const pdfBlob = await exportScansToPdf(
        pages.map((p) => p.processedBlob),
        (curr, total) => setProgress(Math.round((curr / Math.max(1, total)) * 100)),
        controller.signal
      );
      setResultBlob(pdfBlob);

      await onRecordHistory({
        fileName: `${pages.length} scanned page(s)`,
        outputFileName: 'scanned_document.pdf',
        toolId: 'doc-scanner',
        conversionType: t.tools['doc-scanner'].name,
        inputSize: pages.reduce((s, p) => s + p.rawBlob.size, 0),
        outputSize: pdfBlob.size,
        status: 'success',
      });

      onNotify('success', t.readyToDownload, `scanned_document.pdf (${formatBytes(pdfBlob.size)})`);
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
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{t.scanStartCamera}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void captureFromCamera()}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t.scanCapturePhoto}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <VideoOff className="w-4 h-4" />
                  <span>{t.scanStopCamera}</span>
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                void handlePhotoUpload(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t.browseFiles}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCropDefault}
                onChange={(e) => setAutoCropDefault(e.target.checked)}
              />
              <span>{t.scanAutoCrop}</span>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.scanFilterLabel}:
            </label>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as ScanFilterMode)}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              <option value="original">{t.scanFilterOriginal}</option>
              <option value="color-boost">{t.scanFilterColorBoost}</option>
              <option value="grayscale">{t.scanFilterGrayscale}</option>
              <option value="bw-document">{t.scanFilterBw}</option>
            </select>
          </div>
        </div>

        {cameraError && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200">
            {t.scanCameraUnavailable}
          </div>
        )}

        <div className={cameraActive ? 'block' : 'hidden'}>
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full max-w-lg mx-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-950"
          />
        </div>
      </div>

      {pages.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {t.scanPagesLabel} (<span className="font-mono tabular-nums">{pages.length}</span>)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pages.map((page, idx) => (
              <div
                key={page.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 bg-slate-50 dark:bg-slate-800/50"
              >
                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-white flex items-center justify-center border border-slate-200 dark:border-slate-700">
                  <img src={page.previewUrl} alt={`Scan ${idx + 1}`} className="w-full h-full object-contain" />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <select
                    value={page.filter}
                    onChange={(e) =>
                      void updatePage(page.id, e.target.value as ScanFilterMode, page.turns)
                    }
                    className="flex-1 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="original">{t.scanFilterOriginal}</option>
                    <option value="color-boost">{t.scanFilterColorBoost}</option>
                    <option value="grayscale">{t.scanFilterGrayscale}</option>
                    <option value="bw-document">{t.scanFilterBw}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void updatePage(page.id, page.filter, page.turns, !page.autoCrop)}
                    aria-label={t.scanAutoCrop}
                    title={t.scanAutoCrop}
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      page.autoCrop
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-600'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void updatePage(page.id, page.filter, page.turns + 1)}
                    aria-label={t.rotateAngle90}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => removePage(page.id)}
                    aria-label={t.removeFile}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={progress !== null}
              onClick={() => void handleExportPdf()}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {progress !== null && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.tools['doc-scanner'].actionLabel}</span>
            </button>

            {resultBlob && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!downloadBlob(resultBlob, 'scanned_document.pdf')) {
                      onNotify('error', t.downloadFailedError);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.downloadResult} ({formatBytes(resultBlob.size)})
                  </span>
                </button>
                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveToVault(resultBlob, 'scanned_document.pdf', 'pdf', 'doc-scanner')
                    }
                    className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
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
