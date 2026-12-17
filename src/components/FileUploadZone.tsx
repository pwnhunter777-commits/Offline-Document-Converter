import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  File as FileIcon,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {
  getSecurityPolicy,
  validateFileSecurity,
  type ValidatedFileKind,
} from '../services/security';
import {logSecurityEvent} from '../services/securityLog';
import {formatBytes} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';
import {VaultPickerModal} from './VaultPickerModal';

export interface UploadedFileItem {
  id: string;
  file: File;
}

interface FileUploadZoneProps {
  t: TranslationDictionary;
  accept: string;
  expectedKind: ValidatedFileKind | ValidatedFileKind[];
  multiple?: boolean;
  files: UploadedFileItem[];
  onFilesAdded: (newFiles: File[]) => void;
  onRemoveFile: (id: string) => void;
  onMoveFile?: (index: number, direction: -1 | 1) => void;
  onClearAll?: () => void;
  supportedLabel: string;
  reorderHint?: string;
  onValidationError: (message: string) => void;
  onInfo?: (message: string) => void;
  confirmLargeFileBytes?: number;
  uploadProgress?: number | null;
  onCancelProcessing?: () => void;
  toolId?: string;
}

const LARGE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  t,
  accept,
  expectedKind,
  multiple = false,
  files,
  onFilesAdded,
  onRemoveFile,
  onMoveFile,
  onClearAll,
  supportedLabel,
  reorderHint,
  onValidationError,
  onInfo,
  confirmLargeFileBytes,
  uploadProgress = null,
  onCancelProcessing,
  toolId,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingLargeFiles, setPendingLargeFiles] = useState<File[] | null>(null);
  const [vaultPickerOpen, setVaultPickerOpen] = useState(false);

  const allowedKinds: ValidatedFileKind[] = Array.isArray(expectedKind)
    ? expectedKind
    : [expectedKind];

  const validateCandidateFiles = async (candidates: File[]) => {
    if (candidates.length === 0) return;
    const policy = getSecurityPolicy();

    if (!multiple && candidates.length > 1) {
      onInfo?.(t.singleFileOnlyUsed);
    }

    const rawSelected = multiple ? candidates : [candidates[0]];

    let selected = rawSelected;
    if (multiple) {
      const seenKeys = new Set(
        files.map((item) => `${item.file.name}::${item.file.size}::${item.file.lastModified}`)
      );
      const deduped: File[] = [];
      let skippedDuplicates = 0;
      for (const file of rawSelected) {
        const key = `${file.name}::${file.size}::${file.lastModified}`;
        if (seenKeys.has(key)) {
          skippedDuplicates += 1;
          continue;
        }
        seenKeys.add(key);
        deduped.push(file);
      }
      if (skippedDuplicates > 0) {
        onInfo?.(t.duplicateFileSkipped);
      }
      selected = deduped;
      if (selected.length === 0) {
        if (inputRef.current) inputRef.current.value = '';
        return;
      }
    }

    if (multiple && files.length + selected.length > policy.maxBatchFiles) {
      void logSecurityEvent({
        category: 'size_limit_exceeded',
        severity: 'block',
        toolId,
        rule: 'max_batch_files',
        detail: `${files.length + selected.length}>${policy.maxBatchFiles}`,
      });
      onValidationError(`${t.secBatchLimitMsg} (${policy.maxBatchFiles})`);
      return;
    }

    const valid: File[] = [];
    for (const file of selected) {
      const check = await validateFileSecurity(file, allowedKinds, policy);
      if (!check.valid) {
        if (check.reason === 'size_limit_exceeded') {
          void logSecurityEvent({
            category: 'size_limit_exceeded',
            severity: 'block',
            toolId,
            rule: 'max_file_size_mb',
            detail: check.detail,
          });
          onValidationError(`${file.name}: ${t.secFileTooLargeMsg} (${policy.maxFileSizeMb} MB)`);
        } else if (check.reason === 'zip_bomb' || check.reason === 'ooxml_structure_invalid') {
          void logSecurityEvent({
            category: 'zip_bomb_blocked',
            severity: 'block',
            toolId,
            rule: check.reason,
          });
          onValidationError(`${file.name}: ${t.secZipBombMsg}`);
        } else if (check.reason === 'empty_file') {
          void logSecurityEvent({
            category: 'validation_blocked',
            severity: 'block',
            toolId,
            rule: 'empty_file',
          });
          onValidationError(`${file.name}: ${t.corruptedFileError}`);
        } else {
          void logSecurityEvent({
            category: 'validation_blocked',
            severity: 'block',
            toolId,
            rule: check.reason ?? 'signature_mismatch',
            detail: check.detail,
          });
          onValidationError(`${file.name}: ${t.invalidFileError}`);
        }
        continue;
      }
      valid.push(file);
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }

    if (valid.length === 0) return;

    const totalBatchMb =
      (files.reduce((acc, item) => acc + item.file.size, 0) +
        valid.reduce((acc, f) => acc + f.size, 0)) /
      (1024 * 1024);
    if (totalBatchMb > policy.maxBatchTotalSizeMb) {
      void logSecurityEvent({
        category: 'size_limit_exceeded',
        severity: 'block',
        toolId,
        rule: 'max_batch_total_mb',
        detail: `${Math.round(totalBatchMb)}>${policy.maxBatchTotalSizeMb}`,
      });
      onValidationError(`${t.secFileTooLargeMsg} (${policy.maxBatchTotalSizeMb} MB batch max)`);
      return;
    }

    if (
      confirmLargeFileBytes !== undefined &&
      valid.some((f) => f.size > confirmLargeFileBytes)
    ) {
      setPendingLargeFiles(valid);
      return;
    }

    onFilesAdded(valid);
  };

  const hasLargeFile = files.some((item) => item.file.size > LARGE_FILE_BYTES);
  const primaryKind = allowedKinds[0];

  return (
    <div className="space-y-4">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          dragCounterRef.current += 1;
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDragLeave={() => {
          dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
          if (dragCounterRef.current === 0) {
            setIsDragging(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragCounterRef.current = 0;
          setIsDragging(false);
          void validateCandidateFiles(Array.from(e.dataTransfer.files));
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer select-none ${
          isDragging
            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 dark:hover:border-blue-500'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => void validateCandidateFiles(Array.from(e.target.files ?? []))}
        />

        <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <UploadCloud className="w-6 h-6" />
        </div>

        <p className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
          {multiple ? t.dropzoneTitleMulti : t.dropzoneTitle}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors">
            {t.browseFiles}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setVaultPickerOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t.pickFromVault}</span>
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {t.supportedFormatsLabel}: <span className="font-mono text-slate-700 dark:text-slate-300">{supportedLabel}</span>
        </p>
      </div>

      {/* Large file warning */}
      {hasLargeFile && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>{t.largeFileWarning}</span>
        </div>
      )}

      {/* Progress bar when active */}
      {uploadProgress !== null && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-700 dark:text-slate-200 mb-2">
            <span>{t.processing}</span>
            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums">{Math.round(uploadProgress)}%</span>
              {onCancelProcessing && (
                <button
                  type="button"
                  onClick={onCancelProcessing}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.cancelProcessing}</span>
                </button>
              )}
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-150"
              style={{width: `${Math.max(4, Math.min(100, uploadProgress))}%`}}
            />
          </div>
        </div>
      )}

      {/* Uploaded file list */}
      {files.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {onClearAll && files.length > 1 && (
            <div className="px-4 py-3 flex items-center justify-end">
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                {t.clearAll}
              </button>
            </div>
          )}

          {files.map((item, idx) => (
            <div key={item.id} className="px-4 py-3 flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                {primaryKind === 'image' ? (
                  <ImageIcon className="w-5 h-5" />
                ) : primaryKind === 'pdf' ? (
                  <FileText className="w-5 h-5" />
                ) : (
                  <FileIcon className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {item.file.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {formatBytes(item.file.size)}
                  {multiple ? ` · #${idx + 1}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onMoveFile && files.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveFile(idx, -1)}
                      aria-label={t.moveUp}
                      title={t.moveUp}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === files.length - 1}
                      onClick={() => onMoveFile(idx, 1)}
                      aria-label={t.moveDown}
                      title={t.moveDown}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onRemoveFile(item.id)}
                  aria-label={t.removeFile}
                  title={t.removeFile}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingLargeFiles !== null}
        danger={false}
        message={t.confirmLargeFileMessage}
        t={t}
        onCancel={() => setPendingLargeFiles(null)}
        onConfirm={() => {
          const confirmed = pendingLargeFiles;
          setPendingLargeFiles(null);
          if (confirmed && confirmed.length > 0) {
            onFilesAdded(confirmed);
          }
        }}
      />

      <VaultPickerModal
        open={vaultPickerOpen}
        allowedKinds={allowedKinds}
        multiple={multiple}
        t={t}
        onClose={() => setVaultPickerOpen(false)}
        onPickFiles={(picked) => void validateCandidateFiles(picked)}
      />
    </div>
  );
};
