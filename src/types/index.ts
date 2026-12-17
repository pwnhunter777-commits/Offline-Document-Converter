import type {ValidatedFileKind} from '../services/security';

export type ToolId =
  | 'image-to-pdf'
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'merge-pdf'
  | 'split-pdf'
  | 'compress-pdf'
  | 'pdf-to-image'
  | 'rotate-pdf'
  | 'remove-pages'
  | 'extract-pages'
  | 'pdf-to-excel'
  | 'pptx-to-pdf'
  | 'excel-to-pdf'
  | 'ocr-tool'
  | 'pdf-sign'
  | 'pdf-watermark'
  | 'pdf-metadata'
  | 'pdf-compare'
  | 'image-compress'
  | 'doc-scanner'
  | 'qr-barcode';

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
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {id: 'image-to-pdf', category: 'convert', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'pdf-to-word', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'word-to-pdf', category: 'convert', accepts: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', multiple: false},
  {id: 'pdf-to-excel', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'excel-to-pdf', category: 'convert', accepts: '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv', multiple: false},
  {id: 'pptx-to-pdf', category: 'convert', accepts: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation', multiple: false},
  {id: 'pdf-to-image', category: 'convert', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'ocr-tool', category: 'convert', accepts: '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp', multiple: false},
  {id: 'merge-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: true},
  {id: 'split-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'rotate-pdf', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'remove-pages', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'extract-pages', category: 'organize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'compress-pdf', category: 'optimize', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'image-compress', category: 'optimize', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'pdf-sign', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-watermark', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-metadata', category: 'security', accepts: '.pdf,application/pdf', multiple: false},
  {id: 'pdf-compare', category: 'security', accepts: '.pdf,application/pdf', multiple: true},
  {id: 'doc-scanner', category: 'utilities', accepts: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', multiple: true},
  {id: 'qr-barcode', category: 'utilities', accepts: '', multiple: false},
];

export function getCompatibleToolsForKind(kind: ValidatedFileKind, count: number): ToolId[] {
  if (kind === 'image') {
    return count > 1 ? ['image-to-pdf', 'image-compress', 'doc-scanner'] : ['image-to-pdf', 'image-compress', 'ocr-tool', 'doc-scanner'];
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
  if (kind === 'pdf') {
    if (count === 2) {
      return ['merge-pdf', 'pdf-compare'];
    }
    if (count > 2) {
      return ['merge-pdf'];
    }
    return [
      'pdf-to-word',
      'pdf-to-excel',
      'pdf-to-image',
      'ocr-tool',
      'compress-pdf',
      'pdf-sign',
      'pdf-watermark',
      'pdf-metadata',
      'split-pdf',
      'rotate-pdf',
      'remove-pages',
      'extract-pages',
    ];
  }
  return [];
}
