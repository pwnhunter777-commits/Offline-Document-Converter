import React from 'react';
import {
  Camera,
  Code2,
  Droplets,
  Eraser,
  FileCheck2,
  FileCode2,
  FileEdit,
  FileImage,
  FileMinus2,
  FileOutput,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  ImageDown,
  Images,
  Layers,
  LayoutTemplate,
  Minimize2,
  PenTool,
  Presentation,
  QrCode,
  RotateCw,
  ScanText,
  Scissors,
  Tags,
  Type,
} from 'lucide-react';
import type {ToolId} from '../types';

export const ToolIcon: React.FC<{toolId: ToolId; className?: string}> = ({
  toolId,
  className = 'w-5 h-5',
}) => {
  switch (toolId) {
    case 'pdf-editor':
      return <FileEdit className={className} />;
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
    case 'pdf-to-html':
      return <FileCode2 className={className} />;
    case 'html-to-pdf':
      return <Code2 className={className} />;
    case 'pdf-to-txt':
      return <FileText className={className} />;
    case 'txt-to-pdf':
      return <Type className={className} />;
    case 'ocr-tool':
      return <ScanText className={className} />;
    case 'batch-convert':
      return <Layers className={className} />;
    case 'merge-pdf':
      return <FilePlus2 className={className} />;
    case 'split-pdf':
      return <Scissors className={className} />;
    case 'compress-pdf':
      return <Minimize2 className={className} />;
    case 'image-compress':
      return <ImageDown className={className} />;
    case 'bg-remove':
      return <Eraser className={className} />;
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
    case 'doc-templates':
      return <LayoutTemplate className={className} />;
    default:
      return <FileText className={className} />;
  }
};
