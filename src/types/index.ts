import type {ValidatedFileKind} from '../services/security';

export type ToolId =
  | 'pdf-editor'
  | 'image-to-pdf'
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'pdf-to-excel'
  | 'excel-to-pdf'
  | 'pptx-to-pdf'
  | 'pdf-to-image'
  | 'pdf-to-html'
  | 'html-to-pdf'
  | 'pdf-to-txt'
  | 'txt-to-pdf'
  | 'ocr-tool'
  | 'batch-convert'
  | 'merge-pdf'
  | 'split-pdf'
  | 'rotate-pdf'
  | 'remove-pages'
  | 'extract-pages'
  | 'compress-pdf'
  | 'image-compress'
  | 'bg-remove'
  | 'pdf-sign'
  | 'pdf-watermark'
  | 'pdf-metadata'
  | 'pdf-compare'
  | 'doc-scanner'
  | 'qr-barcode'
  | 'doc-templates';

export type ActiveView = 'dashboard' | 'tool' | 'documents' | 'history' | 'security' | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system';

export type LanguageCode = 'en' | 'ta';

export type HistoryStatus = 'success' | 'warning' | 'error';

export type ToolCategory = 'convert' | 'organize' | 'optimize' | 'security' | 'utilities';

export interface HistoryRecord {
  id: string;
  fileName: string;
  outputFileName: string;
  toolId: ToolId;
  conversionType: string;
  inputSize: number;
  outputSize: number;
  timestamp: number;
  status: HistoryStatus;
  note?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ToolDefinition {
  id: ToolId;
  category: ToolCategory;
  accepts: string;
  multiple: boolean;
}

export interface VaultFolder {
  id: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
}

export interface VaultDocumentMeta {
  id: string;
  name: string;
  mimeType: string;
  kind: ValidatedFileKind;
  size: number;
  folderId: string | null;
  favorite: boolean;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  sha256: string | null;
  sourceToolId?: ToolId;
  encrypted: boolean;
  thumbnailDataUrl?: string | null;
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {id: 'pdf-editor', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'image-to-pdf', category: 'convert', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'pdf-to-word', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'word-to-pdf', category: 'convert', accepts: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', multiple: false},
  {id: 'pdf-to-excel', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'excel-to-pdf', category: 'convert', accepts: '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv', multiple: false},
  {id: 'pptx-to-pdf', category: 'convert', accepts: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation', multiple: false},
  {id: 'pdf-to-image', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-to-html', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'html-to-pdf', category: 'convert', accepts: '.html,.htm,text/html', multiple: false},
  {id: 'pdf-to-txt', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'txt-to-pdf', category: 'convert', accepts: '.txt,text/plain', multiple: false},
  {id: 'ocr-tool', category: 'convert', accepts: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'batch-convert', category: 'convert', accepts: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'merge-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: true},
  {id: 'split-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'rotate-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'remove-pages', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'extract-pages', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'compress-pdf', category: 'optimize', accepts: '.pdf,application/pdf', multiple: true},
  {id: 'image-compress', category: 'optimize', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'bg-remove', category: 'optimize', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'pdf-sign', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-watermark', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-metadata', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-compare', category: 'security', accepts: '.pdf,application/pdf', multiple: true},
  {id: 'doc-scanner', category: 'utilities', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'qr-barcode', category: 'utilities', accepts: '', multiple: false},
  {id: 'doc-templates', category: 'utilities', accepts: '', multiple: false},
];

export function getCompatibleToolsForKind(kind: ValidatedFileKind, count: number): ToolId[] {
  if (kind === 'image') {
    return count > 1
      ? ['image-to-pdf', 'image-compress', 'bg-remove', 'ocr-tool', 'batch-convert', 'doc-scanner']
      : ['image-to-pdf', 'image-compress', 'bg-remove', 'ocr-tool', 'doc-scanner', 'batch-convert'];
  }
  if (kind === 'docx') {
    return count === 1 ? ['word-to-pdf'] : [];
  }
  if (kind === 'pptx') {
    return count === 1 ? ['pptx-to-pdf'] : [];
  }
  if (kind === 'xlsx' || kind === 'csv') {
    return count === 1 ? ['excel-to-pdf'] : [];
  }
  if (kind === 'html') {
    return count === 1 ? ['html-to-pdf'] : [];
  }
  if (kind === 'txt') {
    return count === 1 ? ['txt-to-pdf'] : [];
  }
  if (kind === 'pdf') {
    if (count === 2) {
      return ['merge-pdf', 'pdf-compare', 'compress-pdf', 'ocr-tool', 'batch-convert'];
    }
    if (count > 2) {
      return ['merge-pdf', 'compress-pdf', 'ocr-tool', 'batch-convert'];
    }
    return [
      'pdf-editor',
      'pdf-to-word',
      'pdf-to-excel',
      'pdf-to-image',
      'pdf-to-html',
      'pdf-to-txt',
      'ocr-tool',
      'compress-pdf',
      'pdf-sign',
      'pdf-watermark',
      'pdf-metadata',
      'split-pdf',
      'rotate-pdf',
      'remove-pages',
      'extract-pages',
      'batch-convert',
    ];
  }
  return [];
}
