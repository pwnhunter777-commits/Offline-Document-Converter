import React, {Suspense, lazy} from 'react';
import {ArrowLeft, Loader2} from 'lucide-react';
import type {TranslationDictionary} from '../../i18n/translations';
import type {HistoryStatus, ToolId} from '../../types';
import {ToolIcon} from '../ToolIcon';
import {CompressPdfTool} from './CompressPdfTool';
import {ExtractPagesTool} from './ExtractPagesTool';
import {ImageToPdfTool} from './ImageToPdfTool';
import {MergePdfTool} from './MergePdfTool';
import {PdfToImageTool} from './PdfToImageTool';
import {PdfToWordTool} from './PdfToWordTool';
import {RemovePagesTool} from './RemovePagesTool';
import {RotatePdfTool} from './RotatePdfTool';
import {SplitPdfTool} from './SplitPdfTool';
import {WordToPdfTool} from './WordToPdfTool';
import type {ToolProps} from './toolProps';

const PdfToExcelTool = lazy(() =>
  import('./PdfToExcelTool').then((m) => ({default: m.PdfToExcelTool}))
);
const ExcelToPdfTool = lazy(() =>
  import('./ExcelToPdfTool').then((m) => ({default: m.ExcelToPdfTool}))
);
const PptxToPdfTool = lazy(() =>
  import('./PptxToPdfTool').then((m) => ({default: m.PptxToPdfTool}))
);
const OcrTool = lazy(() => import('./OcrTool').then((m) => ({default: m.OcrTool})));
const PdfSignTool = lazy(() => import('./PdfSignTool').then((m) => ({default: m.PdfSignTool})));
const PdfWatermarkTool = lazy(() =>
  import('./PdfWatermarkTool').then((m) => ({default: m.PdfWatermarkTool}))
);
const PdfMetadataTool = lazy(() =>
  import('./PdfMetadataTool').then((m) => ({default: m.PdfMetadataTool}))
);
const PdfCompareTool = lazy(() =>
  import('./PdfCompareTool').then((m) => ({default: m.PdfCompareTool}))
);
const ImageCompressTool = lazy(() =>
  import('./ImageCompressTool').then((m) => ({default: m.ImageCompressTool}))
);
const DocScannerTool = lazy(() =>
  import('./DocScannerTool').then((m) => ({default: m.DocScannerTool}))
);
const QrBarcodeTool = lazy(() =>
  import('./QrBarcodeTool').then((m) => ({default: m.QrBarcodeTool}))
);
const PdfEditorTool = lazy(() =>
  import('./PdfEditorTool').then((m) => ({default: m.PdfEditorTool}))
);
const BgRemoveTool = lazy(() =>
  import('./BgRemoveTool').then((m) => ({default: m.BgRemoveTool}))
);
const PdfToHtmlTool = lazy(() =>
  import('./PdfToHtmlTool').then((m) => ({default: m.PdfToHtmlTool}))
);
const HtmlToPdfTool = lazy(() =>
  import('./HtmlToPdfTool').then((m) => ({default: m.HtmlToPdfTool}))
);
const PdfToTxtTool = lazy(() =>
  import('./PdfToTxtTool').then((m) => ({default: m.PdfToTxtTool}))
);
const TxtToPdfTool = lazy(() =>
  import('./TxtToPdfTool').then((m) => ({default: m.TxtToPdfTool}))
);
const BatchConvertTool = lazy(() =>
  import('./BatchConvertTool').then((m) => ({default: m.BatchConvertTool}))
);
const DocTemplatesTool = lazy(() =>
  import('./DocTemplatesTool').then((m) => ({default: m.DocTemplatesTool}))
);

interface ToolWorkspaceProps {
  toolId: ToolId;
  initialFiles?: File[];
  t: TranslationDictionary;
  onBack: () => void;
  onRecordHistory: (entry: {
    fileName: string;
    outputFileName: string;
    toolId: ToolId;
    conversionType: string;
    inputSize: number;
    outputSize: number;
    status: HistoryStatus;
    note?: string;
  }) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
  onSaveToVault?: ToolProps['onSaveToVault'];
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({
  toolId,
  initialFiles = [],
  t,
  onBack,
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const meta = t.tools[toolId];

  const renderTool = () => {
    const props: ToolProps = {t, initialFiles, onRecordHistory, onNotify, onSaveToVault};
    switch (toolId) {
      case 'image-to-pdf':
        return <ImageToPdfTool {...props} />;
      case 'pdf-to-word':
        return <PdfToWordTool {...props} />;
      case 'word-to-pdf':
        return <WordToPdfTool {...props} />;
      case 'merge-pdf':
        return <MergePdfTool {...props} />;
      case 'split-pdf':
        return <SplitPdfTool {...props} />;
      case 'compress-pdf':
        return <CompressPdfTool {...props} />;
      case 'pdf-to-image':
        return <PdfToImageTool {...props} />;
      case 'rotate-pdf':
        return <RotatePdfTool {...props} />;
      case 'remove-pages':
        return <RemovePagesTool {...props} />;
      case 'extract-pages':
        return <ExtractPagesTool {...props} />;
      case 'pdf-to-excel':
        return <PdfToExcelTool {...props} />;
      case 'excel-to-pdf':
        return <ExcelToPdfTool {...props} />;
      case 'pptx-to-pdf':
        return <PptxToPdfTool {...props} />;
      case 'ocr-tool':
        return <OcrTool {...props} />;
      case 'pdf-sign':
        return <PdfSignTool {...props} />;
      case 'pdf-watermark':
        return <PdfWatermarkTool {...props} />;
      case 'pdf-metadata':
        return <PdfMetadataTool {...props} />;
      case 'pdf-compare':
        return <PdfCompareTool {...props} />;
      case 'image-compress':
        return <ImageCompressTool {...props} />;
      case 'doc-scanner':
        return <DocScannerTool {...props} />;
      case 'qr-barcode':
        return <QrBarcodeTool {...props} />;
      case 'pdf-editor':
        return <PdfEditorTool {...props} />;
      case 'bg-remove':
        return <BgRemoveTool {...props} />;
      case 'pdf-to-html':
        return <PdfToHtmlTool {...props} />;
      case 'html-to-pdf':
        return <HtmlToPdfTool {...props} />;
      case 'pdf-to-txt':
        return <PdfToTxtTool {...props} />;
      case 'txt-to-pdf':
        return <TxtToPdfTool {...props} />;
      case 'batch-convert':
        return <BatchConvertTool {...props} />;
      case 'doc-templates':
        return <DocTemplatesTool {...props} />;
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 min-h-[40px] px-3 -ml-3 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.backToTools}</span>
      </button>

      <div className="mt-4 flex items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          <ToolIcon toolId={toolId} className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {meta.name}
          </h1>
        </div>
      </div>

      <div className="mt-6">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          }
        >
          {renderTool()}
        </Suspense>
      </div>
    </section>
  );
};
