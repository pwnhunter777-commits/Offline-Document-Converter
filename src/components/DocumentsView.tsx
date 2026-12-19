import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import JSZip from 'jszip';
import {
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  File as FileIcon,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Lock,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Unlock,
  UploadCloud,
  X,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {
  EncryptionUnavailableError,
  isVaultPasswordEnabled,
  isVaultPasswordLocked,
  lockVaultSession,
  unlockVaultWithPassword,
} from '../services/cryptoStore';
import {
  bulkSetVaultFavorite,
  copyVaultDocument,
  createVaultFolder,
  deleteVaultFolder,
  emptyRecycleBin,
  getVaultDocumentFile,
  getVaultStorageSummary,
  listVaultDocuments,
  listVaultFolders,
  moveVaultDocuments,
  permanentlyDeleteVaultDocuments,
  renameVaultDocument,
  renameVaultFolder,
  restoreVaultDocuments,
  saveDocumentToVault,
  softDeleteVaultDocuments,
  toggleVaultFavorite,
  type VaultStorageSummary,
} from '../services/documentVaultDb';
import {destroyPdfDocument, loadPdfDocument, renderPdfPageToDataUrl} from '../services/pdfEngine';
import {getSecurityPolicy, validateFileSecurity, type ValidatedFileKind} from '../services/security';
import {logSecurityEvent} from '../services/securityLog';
import {
  getCompatibleToolsForKind,
  type LanguageCode,
  type ToolId,
  type VaultDocumentMeta,
  type VaultFolder,
} from '../types';
import {downloadBlob, formatBytes, formatDate} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';

interface DocumentsViewProps {
  t: TranslationDictionary;
  language: LanguageCode;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenInTool: (toolId: ToolId, files: File[]) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
  onVaultChanged?: () => void;
}

type VaultSection = 'all' | 'favorites' | 'recent' | 'trash';
type SortKey = 'updated' | 'name' | 'size';

const ALL_ALLOWED_KINDS: ValidatedFileKind[] = [
  'pdf',
  'docx',
  'pptx',
  'xlsx',
  'csv',
  'image',
  'html',
  'txt',
];

async function generateQuickThumbnail(file: File, kind: ValidatedFileKind): Promise<string | null> {
  try {
    if (kind === 'image') {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('thumb decode failed'));
          el.src = url;
        });
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        canvas.width = 0;
        canvas.height = 0;
        return dataUrl;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (kind === 'pdf') {
      const buf = await file.arrayBuffer();
      const doc = await loadPdfDocument(buf);
      try {
        const res = await renderPdfPageToDataUrl(doc, 1, 0.25, 'image/jpeg', 0.7);
        return res.dataUrl;
      } finally {
        await destroyPdfDocument(doc);
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  t,
  language,
  searchQuery,
  onSearchChange,
  onOpenInTool,
  onNotify,
  onVaultChanged,
}) => {
  const [docs, setDocs] = useState<VaultDocumentMeta[]>([]);
  const [folders, setFolders] = useState<VaultFolder[]>([]);
  const [storage, setStorage] = useState<VaultStorageSummary>({
    activeBytes: 0,
    trashBytes: 0,
    activeCount: 0,
    trashCount: 0,
    quotaBytes: null,
    usageBytes: null,
  });
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<VaultSection>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [typeFilter, setTypeFilter] = useState<'all' | ValidatedFileKind>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingDocName, setEditingDocName] = useState('');
  const [openToolDocId, setOpenToolDocId] = useState<string | null>(null);
  const [confirmEmptyBin, setConfirmEmptyBin] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [unlockPw, setUnlockPw] = useState('');
  const [unlockError, setUnlockError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void (async () => {
      const enabled = await isVaultPasswordEnabled();
      setLockEnabled(enabled);
      setLocked(enabled && isVaultPasswordLocked());
    })();
  }, []);

  const refreshVault = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedDocs, loadedFolders, summary] = await Promise.all([
        listVaultDocuments(),
        listVaultFolders(),
        getVaultStorageSummary(),
      ]);
      setDocs(loadedDocs);
      setFolders(loadedFolders);
      setStorage(summary);
      onVaultChanged?.();
    } catch {
      onNotify('error', t.historyActionFailed);
    } finally {
      setLoading(false);
    }
  }, [onNotify, onVaultChanged, t.historyActionFailed]);

  useEffect(() => {
    void refreshVault();
  }, [refreshVault]);

  useEffect(() => {
    if (!openToolDocId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenToolDocId(null);
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-vault-tool-menu]')) {
        setOpenToolDocId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [openToolDocId]);

  const folderNameMap = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const breadcrumbs = useMemo(() => {
    const trail: VaultFolder[] = [];
    let current = activeFolderId ? folders.find((f) => f.id === activeFolderId) ?? null : null;
    let safety = 0;
    while (current && safety < 20) {
      trail.unshift(current);
      current = current.parentId ? folders.find((f) => f.id === current!.parentId) ?? null : null;
      safety++;
    }
    return trail;
  }, [folders, activeFolderId]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = docs.filter((d) => {
      if (section === 'trash') {
        if (d.deletedAt === null) return false;
      } else {
        if (d.deletedAt !== null) return false;
        if (section === 'favorites' && !d.favorite) return false;
        if (section === 'recent' && d.lastOpenedAt === null) return false;
        if (activeFolderId !== null && d.folderId !== activeFolderId) return false;
      }
      if (typeFilter !== 'all' && d.kind !== typeFilter) return false;
      if (!q) return true;
      return d.name.toLowerCase().includes(q) || d.kind.toLowerCase().includes(q);
    });

    list = [...list].sort((a, b) => {
      if (section === 'recent' && sortBy === 'updated') {
        return (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0);
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.size - a.size;
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [docs, section, activeFolderId, searchQuery, sortBy, typeFilter]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const policy = getSecurityPolicy();
    const candidates = Array.from(fileList);
    let savedCount = 0;

    for (const file of candidates) {
      const check = await validateFileSecurity(file, ALL_ALLOWED_KINDS, policy);
      if (!check.valid || !check.kind) {
        void logSecurityEvent({
          category:
            check.reason === 'size_limit_exceeded'
              ? 'size_limit_exceeded'
              : check.reason === 'zip_bomb' || check.reason === 'ooxml_structure_invalid'
                ? 'zip_bomb_blocked'
                : 'validation_blocked',
          severity: 'block',
          toolId: 'vault',
          rule: check.reason ?? 'signature_mismatch',
          detail: check.detail,
        });
        onNotify(
          'error',
          `${file.name}: ${
            check.reason === 'size_limit_exceeded' ? t.secFileTooLargeMsg : t.invalidFileError
          }`
        );
        continue;
      }

      try {
        const thumb = await generateQuickThumbnail(file, check.kind);
        await saveDocumentToVault(file, {
          name: file.name,
          kind: check.kind,
          folderId: activeFolderId,
          thumbnailDataUrl: thumb,
        });
        savedCount++;
      } catch (err) {
        if (err instanceof EncryptionUnavailableError) {
          onNotify('error', `${file.name}: ${t.vaultEncryptionError}`);
        } else {
          onNotify('error', `${file.name}: ${t.vaultSaveFailed}`);
        }
      }
    }

    if (savedCount > 0) {
      onNotify('success', t.vaultSavedSuccess, `${savedCount}`);
      await refreshVault();
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    try {
      await createVaultFolder(clean, activeFolderId);
      setNewFolderName('');
      await refreshVault();
    } catch (err) {
      onNotify(
        'error',
        err instanceof EncryptionUnavailableError ? t.vaultEncryptionError : t.vaultSaveFailed
      );
    }
  };

  const handleSaveRenameFolder = async (id: string) => {
    try {
      if (editingFolderName.trim()) {
        await renameVaultFolder(id, editingFolderName.trim());
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof EncryptionUnavailableError ? t.vaultEncryptionError : t.vaultSaveFailed
      );
    }
    setEditingFolderId(null);
    await refreshVault();
  };

  const handleDeleteFolder = async (id: string) => {
    await deleteVaultFolder(id);
    if (activeFolderId === id) setActiveFolderId(null);
    await refreshVault();
  };

  const handleSaveRenameDoc = async (id: string) => {
    if (editingDocName.trim()) {
      await renameVaultDocument(id, editingDocName.trim());
    }
    setEditingDocId(null);
    await refreshVault();
  };

  const handleDownloadDoc = async (id: string) => {
    try {
      const res = await getVaultDocumentFile(id, {markOpened: true});
      if (!res) {
        onNotify('error', t.corruptedFileError);
        return;
      }
      if (!downloadBlob(res.file, res.meta.name)) {
        onNotify('error', t.downloadFailedError);
        return;
      }
      await refreshVault();
    } catch {
      onNotify('error', t.downloadFailedError);
    }
  };

  const handleLaunchTool = async (docId: string, toolId: ToolId) => {
    const res = await getVaultDocumentFile(docId, {markOpened: true});
    if (!res) {
      onNotify('error', t.corruptedFileError);
      return;
    }
    setOpenToolDocId(null);
    onOpenInTool(toolId, [res.file]);
  };

  const handleBulkZipDownload = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      let added = 0;

      for (const id of ids) {
        const res = await getVaultDocumentFile(id, {markOpened: false});
        if (!res) continue;
        let name = res.meta.name;
        let counter = 1;
        while (usedNames.has(name)) {
          const dot = res.meta.name.lastIndexOf('.');
          const base = dot > 0 ? res.meta.name.slice(0, dot) : res.meta.name;
          const ext = dot > 0 ? res.meta.name.slice(dot) : '';
          name = `${base}_${counter}${ext}`;
          counter++;
        }
        usedNames.add(name);
        zip.file(name, await res.file.arrayBuffer());
        added++;
      }

      if (added > 0) {
        const zipBlob = await zip.generateAsync({type: 'blob', mimeType: 'application/zip'});
        if (!downloadBlob(zipBlob, 'my_documents_bundle.zip')) {
          onNotify('error', t.downloadFailedError);
        }
      }
    } catch {
      onNotify('error', t.downloadFailedError);
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    filteredDocs.length > 0 && filteredDocs.every((d) => selectedIds.has(d.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredDocs.map((d) => d.id)));
    }
  };

  const selectedArray = Array.from(selectedIds);

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(false);
    const ok = await unlockVaultWithPassword(unlockPw);
    if (!ok) {
      setUnlockError(true);
      return;
    }
    setUnlockPw('');
    setLocked(false);
    await refreshVault();
  };

  if (locked) {
    return (
      <section className="max-w-md mx-auto px-4 py-16">
        <form
          onSubmit={(e) => void handleUnlockVault(e)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-5 text-center"
        >
          <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {t.vaultLockedTitle}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.vaultLockedDesc}</p>
          </div>
          <input
            type="password"
            value={unlockPw}
            onChange={(e) => setUnlockPw(e.target.value)}
            placeholder={t.vaultPasswordPlaceholder}
            autoFocus
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
          />
          {unlockError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {t.passwordIncorrectError}
            </p>
          )}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>{t.vaultUnlockBtn}</span>
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.vaultTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.vaultSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lockEnabled && (
            <button
              type="button"
              onClick={() => {
                lockVaultSession();
                setLocked(true);
              }}
              className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-blue-600" />
              <span>{t.vaultLockNowBtn}</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.pptx,.xlsx,.csv,.jpg,.jpeg,.png,.webp,.html,.htm,.txt"
            className="hidden"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t.vaultUploadFiles}</span>
          </button>
        </div>
      </div>

      {/* Vault Layout: Folder Tree + Storage on left, Document List on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 space-y-5">
          {/* Quick Views */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
            {(
              [
                {
                  id: 'all',
                  label: t.vaultAllFiles,
                  icon: FolderOpen,
                  count: storage.activeCount,
                },
                {
                  id: 'favorites',
                  label: t.vaultFavorites,
                  icon: Star,
                  count: docs.filter((d) => d.deletedAt === null && d.favorite).length,
                },
                {
                  id: 'recent',
                  label: t.vaultRecent,
                  icon: Clock,
                  count: docs.filter((d) => d.deletedAt === null && d.lastOpenedAt !== null).length,
                },
                {
                  id: 'trash',
                  label: t.vaultTrash,
                  icon: Trash2,
                  count: storage.trashCount,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id && activeFolderId === null;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSection(tab.id);
                    setActiveFolderId(null);
                    setSelectedIds(new Set());
                  }}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Folders */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t.vaultFolders}
            </h2>

            <form onSubmit={(e) => void handleCreateFolder(e)} className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={t.vaultFolderPlaceholder}
                aria-label={t.vaultNewFolder}
                className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                aria-label={t.vaultNewFolder}
                title={t.vaultNewFolder}
                className="h-9 w-9 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center shrink-0 hover:opacity-90 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-1">
              {folders.map((folder) => {
                const count = docs.filter(
                  (d) => d.deletedAt === null && d.folderId === folder.id
                ).length;
                const active = activeFolderId === folder.id && section !== 'trash';
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {editingFolderId === folder.id ? (
                      <div className="flex items-center gap-1 flex-1 min-w-0">
                        <input
                          type="text"
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveRenameFolder(folder.id);
                            if (e.key === 'Escape') setEditingFolderId(null);
                          }}
                          className="flex-1 min-w-0 h-7 px-2 rounded border border-blue-500 bg-white dark:bg-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveRenameFolder(folder.id)}
                          aria-label={t.confirmProceed}
                          className="p-1 text-emerald-600 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSection('all');
                            setActiveFolderId(active ? null : folder.id);
                            setSelectedIds(new Set());
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2 text-left text-xs font-medium py-1 cursor-pointer"
                        >
                          <Folder className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{folder.name}</span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFolderId(folder.id);
                              setEditingFolderName(folder.name);
                            }}
                            aria-label={t.vaultRename}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteFolder(folder.id)}
                            aria-label={t.removeFile}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Storage Manager */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t.vaultStorageTitle}
              </h2>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>{t.vaultActiveStorage}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatBytes(storage.activeBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>{t.vaultTrashStorage}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatBytes(storage.trashBytes)}
                </span>
              </div>
              {storage.quotaBytes !== null && storage.usageBytes !== null && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>{t.vaultBrowserQuota}</span>
                    <span className="font-mono tabular-nums">
                      {formatBytes(storage.usageBytes)} / {formatBytes(storage.quotaBytes)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(2, Math.round((storage.usageBytes / storage.quotaBytes) * 100))
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {storage.trashCount > 0 && (
              <button
                type="button"
                onClick={() => setConfirmEmptyBin(true)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                {t.vaultEmptyBin} ({storage.trashCount})
              </button>
            )}
          </div>
        </div>

        {/* Main Document List Panel */}
        <div className="lg:col-span-9 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | ValidatedFileKind)}
                aria-label="Filter by file type"
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="all">{t.vaultFilterAllTypes}</option>
                <option value="pdf">PDF</option>
                <option value="image">Image</option>
                <option value="docx">DOCX</option>
                <option value="xlsx">XLSX</option>
                <option value="pptx">PPTX</option>
                <option value="csv">CSV</option>
                <option value="html">HTML</option>
                <option value="txt">TXT</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label={t.vaultSortLabel}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="updated">{t.historyColDate}</option>
                <option value="name">{t.historyColFile}</option>
                <option value="size">{t.historyColSize}</option>
              </select>

              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`p-2 rounded-lg cursor-pointer ${
                    viewMode === 'list' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs' : 'text-slate-400'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`p-2 rounded-lg cursor-pointer ${
                    viewMode === 'grid' ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-xs' : 'text-slate-400'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {breadcrumbs.length > 0 && section !== 'trash' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 px-1">
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className="hover:text-blue-600 cursor-pointer"
              >
                {t.vaultRootFolder}
              </button>
              {breadcrumbs.map((b) => (
                <React.Fragment key={b.id}>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <button
                    type="button"
                    onClick={() => setActiveFolderId(b.id)}
                    className={`hover:text-blue-600 cursor-pointer ${
                      b.id === activeFolderId ? 'font-semibold text-slate-900 dark:text-white' : ''
                    }`}
                  >
                    {b.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Bulk Action Bar */}
          {selectedIds.size > 0 && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-200">
                <span className="font-mono tabular-nums">{selectedIds.size}</span>
                <span>{t.vaultBulkSelected}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {section !== 'trash' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleBulkZipDownload()}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.vaultDownloadSelected}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await bulkSetVaultFavorite(selectedArray, true);
                        await refreshVault();
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      <span>{t.vaultFavoriteAction}</span>
                    </button>

                    {folders.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={async (e) => {
                          const val = e.target.value;
                          if (!val) return;
                          await moveVaultDocuments(selectedArray, val === '__root' ? null : val);
                          setSelectedIds(new Set());
                          await refreshVault();
                        }}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                      >
                        <option value="" disabled>
                          {t.vaultMoveToFolder}
                        </option>
                        <option value="__root">{t.vaultRootFolder}</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await softDeleteVaultDocuments(selectedArray);
                        setSelectedIds(new Set());
                        await refreshVault();
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.vaultMoveToTrash}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await restoreVaultDocuments(selectedArray);
                        setSelectedIds(new Set());
                        await refreshVault();
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.vaultRestore}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(true)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.vaultDeleteForever}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Document List */}
          {!loading && filteredDocs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
              <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                <FolderOpen className="w-6 h-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t.vaultEmptyTitle}
              </h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {t.vaultEmptyDesc}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-visible">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>
                    {allVisibleSelected ? t.deselectAll : t.selectAll} ({filteredDocs.length})
                  </span>
                </label>
                {activeFolderId && folderNameMap.has(activeFolderId) && (
                  <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {folderNameMap.get(activeFolderId)}
                  </span>
                )}
              </div>

              <div
                className={
                  viewMode === 'grid'
                    ? 'p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                    : 'divide-y divide-slate-100 dark:divide-slate-800'
                }
              >
                {filteredDocs.map((doc) => {
                  const compatibleTools = getCompatibleToolsForKind(doc.kind, 1);
                  const folderName = doc.folderId ? folderNameMap.get(doc.folderId) : null;
                  const isSelected = selectedIds.has(doc.id);

                  return (
                    <div
                      key={doc.id}
                      className={
                        viewMode === 'grid'
                          ? `rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col gap-3 transition-colors ${
                              isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400' : 'bg-white dark:bg-slate-900'
                            }`
                          : `px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                            }`
                      }
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelected(doc.id)}
                          aria-label={doc.name}
                          className="mt-1 sm:mt-0 w-4 h-4 rounded border-slate-300 text-blue-600 shrink-0"
                        />

                        {doc.thumbnailDataUrl ? (
                          <img
                            src={doc.thumbnailDataUrl}
                            alt={doc.name}
                            className={`${
                              viewMode === 'grid' ? 'w-14 h-14' : 'w-10 h-10'
                            } rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white`}
                          />
                        ) : (
                          <div
                            className={`${
                              viewMode === 'grid' ? 'w-14 h-14' : 'w-10 h-10'
                            } rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0`}
                          >
                            <FileIcon className="w-5 h-5" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          {editingDocId === doc.id ? (
                            <div className="flex items-center gap-1.5 max-w-sm">
                              <input
                                type="text"
                                value={editingDocName}
                                onChange={(e) => setEditingDocName(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleSaveRenameDoc(doc.id);
                                  if (e.key === 'Escape') setEditingDocId(null);
                                }}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-blue-500 bg-white dark:bg-slate-800 text-sm"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveRenameDoc(doc.id)}
                                className="p-1.5 text-emerald-600 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {doc.name}
                            </p>
                          )}

                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            <span className="uppercase">{doc.kind}</span>
                            <span>·</span>
                            <span>{formatBytes(doc.size)}</span>
                            <span>·</span>
                            <span>{formatDate(doc.updatedAt, language)}</span>
                            {folderName && (
                              <>
                                <span>·</span>
                                <span className="font-sans text-blue-600 dark:text-blue-400">
                                  {folderName}
                                </span>
                              </>
                            )}
                            {doc.encrypted && (
                              <>
                                <span>·</span>
                                <span
                                  className="inline-flex items-center gap-1 font-sans text-emerald-600 dark:text-emerald-400"
                                  title={t.vaultEncryptedBadge}
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>AES-GCM</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Row actions */}
                      <div className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0 relative">
                        {section !== 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await toggleVaultFavorite(doc.id);
                                await refreshVault();
                              }}
                              aria-label={t.vaultFavoriteAction}
                              title={t.vaultFavoriteAction}
                              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                                doc.favorite ? 'text-amber-500' : 'text-slate-400'
                              }`}
                            >
                              <Star className={`w-4 h-4 ${doc.favorite ? 'fill-amber-400' : ''}`} />
                            </button>

                            {compatibleTools.length > 0 && (
                              <div className="relative" data-vault-tool-menu>
                                <button
                                  type="button"
                                  aria-expanded={openToolDocId === doc.id}
                                  onClick={() =>
                                    setOpenToolDocId(openToolDocId === doc.id ? null : doc.id)
                                  }
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-blue-500 cursor-pointer"
                                >
                                  {t.vaultOpenInTool}
                                </button>
                                {openToolDocId === doc.id && (
                                  <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30 max-h-64 overflow-y-auto">
                                    {compatibleTools.map((toolId) => (
                                      <button
                                        key={toolId}
                                        type="button"
                                        onClick={() => void handleLaunchTool(doc.id, toolId)}
                                        className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                                      >
                                        {t.tools[toolId].name}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleDownloadDoc(doc.id)}
                              aria-label={t.downloadResult}
                              title={t.downloadResult}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                await copyVaultDocument(doc.id);
                                onNotify('success', t.vaultCopySuccess);
                                await refreshVault();
                              }}
                              aria-label={t.vaultDuplicate}
                              title={t.vaultDuplicate}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingDocId(doc.id);
                                setEditingDocName(doc.name);
                              }}
                              aria-label={t.vaultRename}
                              title={t.vaultRename}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                await softDeleteVaultDocuments([doc.id]);
                                await refreshVault();
                              }}
                              aria-label={t.vaultMoveToTrash}
                              title={t.vaultMoveToTrash}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await restoreVaultDocuments([doc.id]);
                                await refreshVault();
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{t.vaultRestore}</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await permanentlyDeleteVaultDocuments([doc.id]);
                                await refreshVault();
                              }}
                              aria-label={t.vaultDeleteForever}
                              title={t.vaultDeleteForever}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmEmptyBin}
        message={t.vaultEmptyBinConfirm}
        t={t}
        onCancel={() => setConfirmEmptyBin(false)}
        onConfirm={async () => {
          setConfirmEmptyBin(false);
          await emptyRecycleBin();
          setSelectedIds(new Set());
          await refreshVault();
        }}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        message={t.vaultEmptyBinConfirm}
        t={t}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={async () => {
          setConfirmBulkDelete(false);
          await permanentlyDeleteVaultDocuments(selectedArray);
          setSelectedIds(new Set());
          await refreshVault();
        }}
      />
    </section>
  );
};
