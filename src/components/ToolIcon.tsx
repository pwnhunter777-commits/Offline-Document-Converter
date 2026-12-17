import React from 'react';
import {
  Camera,
  Droplets,
  FileCheck2,
  FileImage,
  FileMinus2,
  FileOutput,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  ImageDown,
  Images,
  Minimize2,
  PenTool,
  Presentation,
  QrCode,
  RotateCw,
  ScanText,
  Scissors,
  Tags,
} from 'lucide-react';
import type {ToolId} from '../types';

export const ToolIcon: React.FC<{toolId: ToolId; className?: string}> = ({
  toolId,
  className = 'w-5 h-5',
}) => {
  switch (toolId) {
    case 'image-to-pdf':
      return <Images className={className} />;
    case 'pdf-to-word':
      return <FileText className={className} />;
    case 'word-to-pdf':
      return <FileCheck2 className={className} />;
    case 'pdf-to-excel':
    case 'excel-to-pdf':
      return <FileSpreadsheet className={className} />;
    case 'pptx-to-pdf':
      return <Presentation className={className} />;
    case 'ocr-tool':
      return <ScanText className={className} />;
    case 'merge-pdf':
      return <FilePlus2 className={className} />;
    case 'split-pdf':
      return <Scissors className={className} />;
    case 'compress-pdf':
      return <Minimize2 className={className} />;
    case 'image-compress':
      return <ImageDown className={className} />;
    case 'pdf-to-image':
      return <FileImage className={className} />;
    case 'rotate-pdf':
      return <RotateCw className={className} />;
    case 'remove-pages':
      return <FileMinus2 className={className} />;
    case 'extract-pages':
      return <FileOutput className={className} />;
    case 'pdf-sign':
      return <PenTool className={className} />;
    case 'pdf-watermark':
      return <Droplets className={className} />;
    case 'pdf-metadata':
      return <Tags className={className} />;
    case 'pdf-compare':
      return <GitCompare className={className} />;
    case 'doc-scanner':
      return <Camera className={className} />;
    case 'qr-barcode':
      return <QrCode className={className} />;
    default:
      return <FileText className={className} />;
  }
};
