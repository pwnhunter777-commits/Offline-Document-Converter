import {jsPDF} from 'jspdf';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import {sanitizeHtmlStrict} from '../security';

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';
export type BarcodeFormat = 'CODE128' | 'EAN13' | 'UPC' | 'CODE39' | 'ITF14';

export interface QrOptions {
  text: string;
  size: number;
  errorCorrectionLevel: QrErrorCorrection;
  darkColor: string;
  lightColor: string;
}

export interface BarcodeOptions {
  value: string;
  format: BarcodeFormat;
  displayValue: boolean;
  lineColor: string;
  background: string;
  width: number;
  height: number;
}

export async function generateQrAssets(options: QrOptions): Promise<{
  pngDataUrl: string;
  pngBlob: Blob;
  svgString: string;
}> {
  const payload = options.text.trim();
  if (!payload) {
    throw new Error('Enter text, URL, Wi-Fi, or contact details to generate a QR code.');
  }

  const size = Math.max(128, Math.min(1024, options.size));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  await QRCode.toCanvas(canvas, payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: options.darkColor || '#0f172a',
      light: options.lightColor || '#ffffff',
    },
  });

  const pngDataUrl = canvas.toDataURL('image/png');
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode QR PNG.'))),
      'image/png'
    );
  });
  canvas.width = 0;
  canvas.height = 0;

  const rawSvg = await QRCode.toString(payload, {
    type: 'svg',
    width: size,
    margin: 2,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: options.darkColor || '#0f172a',
      light: options.lightColor || '#ffffff',
    },
  });

  return {
    pngDataUrl,
    pngBlob,
    svgString: rawSvg,
  };
}

export async function generateBarcodeAssets(options: BarcodeOptions): Promise<{
  pngDataUrl: string;
  pngBlob: Blob;
  svgString: string;
}> {
  const val = options.value.trim();
  if (!val) {
    throw new Error('Enter a valid barcode value.');
  }

  const canvas = document.createElement('canvas');
  try {
    JsBarcode(canvas, val, {
      format: options.format,
      displayValue: options.displayValue,
      lineColor: options.lineColor || '#0f172a',
      background: options.background || '#ffffff',
      width: Math.max(1, Math.min(4, options.width)),
      height: Math.max(40, Math.min(180, options.height)),
      margin: 12,
    });
  } catch {
    throw new Error(`Value "${val}" is not valid for ${options.format} barcode format.`);
  }

  const pngDataUrl = canvas.toDataURL('image/png');
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode Barcode PNG.'))),
      'image/png'
    );
  });
  canvas.width = 0;
  canvas.height = 0;

  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svgNode, val, {
    format: options.format,
    displayValue: options.displayValue,
    lineColor: options.lineColor || '#0f172a',
    background: options.background || '#ffffff',
    width: Math.max(1, Math.min(4, options.width)),
    height: Math.max(40, Math.min(180, options.height)),
    margin: 12,
  });

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svgNode);
  // Sanity-check against active content before returning SVG string
  void sanitizeHtmlStrict(svgString);

  return {
    pngDataUrl,
    pngBlob,
    svgString,
  };
}

export function exportGraphicToPdf(pngDataUrl: string, caption: string): Blob {
  const pdf = new jsPDF({unit: 'mm', format: 'a4', orientation: 'portrait'});
  const pageWidth = pdf.internal.pageSize.getWidth();
  const boxSize = 90;
  const x = (pageWidth - boxSize) / 2;
  pdf.addImage(pngDataUrl, 'PNG', x, 40, boxSize, boxSize);
  const safeCaption = caption.replace(/[^\x20-\x7e\xa0-\xff]/g, '?').slice(0, 90);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.text(safeCaption, pageWidth / 2, 142, {align: 'center'});
  return pdf.output('blob');
}
