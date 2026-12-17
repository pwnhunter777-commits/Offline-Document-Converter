import React, {useEffect, useState} from 'react';
import {Download, FolderPlus, QrCode} from 'lucide-react';
import {
  exportGraphicToPdf,
  generateBarcodeAssets,
  generateQrAssets,
  type BarcodeFormat,
  type QrErrorCorrection,
} from '../../services/converters/qrBarcode';
import {downloadBlob, formatBytes} from '../../utils/format';
import type {ToolProps} from './toolProps';

export const QrBarcodeTool: React.FC<ToolProps> = ({
  t,
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [mode, setMode] = useState<'qr' | 'barcode'>('qr');
  const [qrText, setQrText] = useState('https://example.org');
  const [qrEcc, setQrEcc] = useState<QrErrorCorrection>('M');
  const [barcodeVal, setBarcodeVal] = useState('DOC-2026-001');
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>('CODE128');
  const [asset, setAsset] = useState<{
    pngDataUrl: string;
    pngBlob: Blob;
    svgString: string;
  } | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  const generateCode = async (silent = false) => {
    try {
      const next =
        mode === 'qr'
          ? await generateQrAssets({
              text: qrText,
              size: 360,
              errorCorrectionLevel: qrEcc,
              darkColor: '#0f172a',
              lightColor: '#ffffff',
            })
          : await generateBarcodeAssets({
              value: barcodeVal,
              format: barcodeFormat,
              displayValue: true,
              lineColor: '#0f172a',
              background: '#ffffff',
              width: 2,
              height: 90,
            });
      setAsset(next);
      setGenError(null);
      if (!silent) {
        await onRecordHistory({
          fileName: mode === 'qr' ? 'QR Code' : barcodeFormat,
          outputFileName: mode === 'qr' ? 'qr_code.png' : 'barcode.png',
          toolId: 'qr-barcode',
          conversionType: t.tools['qr-barcode'].name,
          inputSize: 0,
          outputSize: next.pngBlob.size,
          status: 'success',
        });
      }
    } catch (err) {
      setAsset(null);
      const msg = err instanceof Error ? err.message : t.corruptedFileError;
      setGenError(msg);
      if (!silent) {
        onNotify('error', msg);
      }
    }
  };

  useEffect(() => {
    void generateCode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, qrText, qrEcc, barcodeVal, barcodeFormat]);

  const baseName = mode === 'qr' ? 'qr_code' : `barcode_${barcodeFormat.toLowerCase()}`;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex gap-2">
          {(
            [
              {id: 'qr', label: t.qrTabLabel},
              {id: 'barcode', label: t.barcodeTabLabel},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer ${
                mode === tab.id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'qr' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.qrContentLabel}
              </label>
              <input
                type="text"
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                placeholder={t.qrContentPlaceholder}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.qrEccLabel}
              </label>
              <select
                value={qrEcc}
                onChange={(e) => setQrEcc(e.target.value as QrErrorCorrection)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="L">L (7%)</option>
                <option value="M">M (15%)</option>
                <option value="Q">Q (25%)</option>
                <option value="H">H (30%)</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.barcodeValueLabel}
              </label>
              <input
                type="text"
                value={barcodeVal}
                onChange={(e) => setBarcodeVal(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.barcodeFormatLabel}
              </label>
              <select
                value={barcodeFormat}
                onChange={(e) => setBarcodeFormat(e.target.value as BarcodeFormat)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="CODE128">CODE128 (Alphanumeric)</option>
                <option value="CODE39">CODE39</option>
                <option value="EAN13">EAN-13 (12/13 digits)</option>
                <option value="UPC">UPC-A (11/12 digits)</option>
                <option value="ITF14">ITF-14 (13/14 digits)</option>
              </select>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void generateCode(false)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>{t.tools['qr-barcode'].actionLabel}</span>
          </button>

          {asset && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!downloadBlob(asset.pngBlob, `${baseName}.png`)) {
                    onNotify('error', t.downloadFailedError);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t.qrDownloadPng} ({formatBytes(asset.pngBlob.size)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const svgBlob = new Blob([asset.svgString], {type: 'image/svg+xml'});
                  if (!downloadBlob(svgBlob, `${baseName}.svg`)) {
                    onNotify('error', t.downloadFailedError);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.qrDownloadSvg}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  try {
                    const pdfBlob = exportGraphicToPdf(
                      asset.pngDataUrl,
                      mode === 'qr' ? qrText : barcodeVal
                    );
                    if (!downloadBlob(pdfBlob, `${baseName}.pdf`)) {
                      onNotify('error', t.downloadFailedError);
                    }
                  } catch (err) {
                    onNotify('error', err instanceof Error ? err.message : t.downloadFailedError);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.qrDownloadPdf}</span>
              </button>

              {onSaveToVault && (
                <button
                  type="button"
                  onClick={() =>
                    void onSaveToVault(asset.pngBlob, `${baseName}.png`, 'image', 'qr-barcode')
                  }
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>{t.vaultSaveToVault}</span>
                </button>
              )}
            </>
          )}
        </div>

        {asset ? (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-center">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white">
              <img src={asset.pngDataUrl} alt={baseName} className="max-h-72 w-auto" />
            </div>
          </div>
        ) : (
          <p className="text-xs text-rose-600 dark:text-rose-400">{genError ?? t.corruptedFileError}</p>
        )}
      </div>
    </div>
  );
};
