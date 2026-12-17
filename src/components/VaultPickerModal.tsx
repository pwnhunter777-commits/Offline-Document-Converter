import React, {useEffect, useRef, useState} from 'react';
import {FileText, FolderOpen, Star, X} from 'lucide-react';
import {useAccessibleDialog} from '../hooks/useAccessibleDialog';
import type {TranslationDictionary} from '../i18n/translations';
import {getVaultDocumentFile, listVaultDocuments} from '../services/documentVaultDb';
import type {ValidatedFileKind} from '../services/security';
import type {VaultDocumentMeta} from '../types';
import {formatBytes} from '../utils/format';

interface VaultPickerModalProps {
  open: boolean;
  allowedKinds: ValidatedFileKind[];
  multiple: boolean;
  t: TranslationDictionary;
  onClose: () => void;
  onPickFiles: (files: File[]) => void;
}

export const VaultPickerModal: React.FC<VaultPickerModalProps> = ({
  open,
  allowedKinds,
  multiple,
  t,
  onClose,
  onPickFiles,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [docs, setDocs] = useState<VaultDocumentMeta[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useAccessibleDialog(open, onClose, panelRef);

  useEffect(() => {
    if (!open) {
      setSelectedIds(new Set());
      return;
    }
    setLoading(true);
    void listVaultDocuments()
      .then((all) => {
        const filtered = all.filter(
          (d) => d.deletedAt === null && allowedKinds.includes(d.kind)
        );
        setDocs(filtered);
      })
      .finally(() => setLoading(false));
  }, [open, allowedKinds]);

  if (!open) return null;

  const toggleId = (id: string) => {
    if (!multiple) {
      setSelectedIds(new Set([id]));
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setLoading(true);
    try {
      const loaded: File[] = [];
      for (const id of ids) {
        const res = await getVaultDocumentFile(id, {markOpened: true});
        if (res?.file) loaded.push(res.file);
      }
      if (loaded.length > 0) {
        onPickFiles(loaded);
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-picker-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="vault-picker-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t.vaultPickModalTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {allowedKinds.map((k) => k.toUpperCase()).join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500">{t.loadingPreviews}</div>
          ) : docs.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <FolderOpen className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.vaultEmptyTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.vaultEmptyDesc}</p>
            </div>
          ) : (
            docs.map((doc) => {
              const selected = selectedIds.has(doc.id);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => toggleId(doc.id)}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {doc.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {doc.kind.toUpperCase()} · {formatBytes(doc.size)}
                      </p>
                    </div>
                  </div>
                  {doc.favorite && <Star className="w-4 h-4 text-amber-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.confirmCancel}
          </button>
          <button
            type="button"
            disabled={selectedIds.size === 0 || loading}
            onClick={() => void handleConfirm()}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {t.confirmProceed}
          </button>
        </div>
      </div>
    </div>
  );
};
