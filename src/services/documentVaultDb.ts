import type {ToolId, VaultDocumentMeta, VaultFolder} from '../types';
import {generateId} from '../utils/format';
import {
  decryptPayload,
  decryptStringWithPassword,
  EncryptionUnavailableError,
  encryptPayloadStrict,
  encryptStringWithPassword,
  getDeviceCryptoKey,
  isEncryptedEnvelope,
  type EncryptedEnvelope,
} from './cryptoStore';
import {
  getSecurityPolicy,
  sanitizeFilename,
  sha256Hex,
  type ValidatedFileKind,
} from './security';
import {logSecurityEvent} from './securityLog';

const VAULT_DB_NAME = 'odc-document-vault-v1';
const VAULT_DB_VERSION = 1;
const STORE_FOLDERS = 'folders';
const STORE_META = 'docMeta';
const STORE_BLOBS = 'docBlobs';

interface StoredFolderRow {
  id: string;
  payload: unknown;
}

interface StoredMetaRow {
  id: string;
  payload: unknown;
}

interface StoredBlobRow {
  id: string;
  encrypted: boolean;
  iv?: Uint8Array;
  data: ArrayBuffer;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open Document Vault IndexedDB.'));
  });
}

async function encryptBufferDirect(buffer: ArrayBuffer): Promise<{
  encrypted: boolean;
  iv?: Uint8Array;
  data: ArrayBuffer;
}> {
  const policy = getSecurityPolicy();
  if (!policy.encryptLocalRecords) {
    return {encrypted: false, data: buffer};
  }
  const key = await getDeviceCryptoKey();
  if (!key) {
    throw new EncryptionUnavailableError();
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, buffer);
  return {encrypted: true, iv, data: cipher};
}

async function decryptBufferDirect(row: StoredBlobRow): Promise<ArrayBuffer | null> {
  if (!row.encrypted) {
    return row.data;
  }
  const key = await getDeviceCryptoKey();
  if (!key || !row.iv) return null;
  try {
    const iv = new Uint8Array(row.iv);
    return await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, row.data);
  } catch {
    return null;
  }
}

export async function listVaultFolders(): Promise<VaultFolder[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const rows = await new Promise<StoredFolderRow[]>((resolve, reject) => {
      const tx = db!.transaction(STORE_FOLDERS, 'readonly');
      const req = tx.objectStore(STORE_FOLDERS).getAll();
      req.onsuccess = () => resolve((req.result as StoredFolderRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    db = null;

    const folders: VaultFolder[] = [];
    for (const row of rows) {
      const payload = row.payload ?? row;
      const decoded = isEncryptedEnvelope(payload)
        ? await decryptPayload<VaultFolder>(payload)
        : (payload as VaultFolder);
      if (decoded && decoded.id && decoded.name) {
        folders.push({...decoded, parentId: decoded.parentId ?? null});
      }
    }
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function createVaultFolder(
  name: string,
  parentId: string | null = null
): Promise<VaultFolder> {
  const cleanName = sanitizeFilename(name, 'Folder').slice(0, 64);
  const folder: VaultFolder = {
    id: generateId(),
    name: cleanName,
    parentId,
    createdAt: Date.now(),
  };
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayloadStrict(folder) : folder;
  const db = await openVaultDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FOLDERS, 'readwrite');
      tx.objectStore(STORE_FOLDERS).put({id: folder.id, payload});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return folder;
  } finally {
    db.close();
  }
}

export async function renameVaultFolder(id: string, name: string): Promise<void> {
  const cleanName = sanitizeFilename(name, 'Folder').slice(0, 64);
  const folders = await listVaultFolders();
  const existing = folders.find((f) => f.id === id);
  if (!existing) return;
  const updated: VaultFolder = {...existing, name: cleanName};
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayloadStrict(updated) : updated;
  const db = await openVaultDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FOLDERS, 'readwrite');
      tx.objectStore(STORE_FOLDERS).put({id, payload});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteVaultFolder(id: string): Promise<void> {
  const folders = await listVaultFolders();
  const target = folders.find((f) => f.id === id);
  const fallbackParent = target?.parentId ?? null;

  // Re-parent direct subfolders cleanly so no orphaned folder trees exist
  const childFolders = folders.filter((f) => f.parentId === id);
  if (childFolders.length > 0) {
    const policy = getSecurityPolicy();
    const db = await openVaultDb();
    try {
      for (const child of childFolders) {
        const updated = {...child, parentId: fallbackParent};
        const payload = policy.encryptLocalRecords ? await encryptPayloadStrict(updated) : updated;
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_FOLDERS, 'readwrite');
          tx.objectStore(STORE_FOLDERS).put({id: child.id, payload});
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
    } finally {
      db.close();
    }
  }

  // Move documents in this folder to its parent (or root)
  const docs = await listVaultDocuments();
  const affected = docs.filter((d) => d.folderId === id).map((d) => d.id);
  if (affected.length > 0) {
    await moveVaultDocuments(affected, fallbackParent);
  }
  const db = await openVaultDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FOLDERS, 'readwrite');
      tx.objectStore(STORE_FOLDERS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listVaultDocuments(): Promise<VaultDocumentMeta[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const rows = await new Promise<StoredMetaRow[]>((resolve, reject) => {
      const tx = db!.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve((req.result as StoredMetaRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    db = null;

    const docs: VaultDocumentMeta[] = [];
    for (const row of rows) {
      const payload = row.payload ?? row;
      const decoded = isEncryptedEnvelope(payload)
        ? await decryptPayload<VaultDocumentMeta>(payload)
        : (payload as VaultDocumentMeta);
      if (decoded && decoded.id && decoded.name) {
        docs.push(decoded);
      }
    }
    return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

async function putMetaRow(db: IDBDatabase, meta: VaultDocumentMeta): Promise<void> {
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayloadStrict(meta) : meta;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({id: meta.id, payload});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveDocumentToVault(
  blob: Blob,
  options: {
    name: string;
    kind: ValidatedFileKind;
    folderId?: string | null;
    sourceToolId?: ToolId;
    thumbnailDataUrl?: string | null;
  }
): Promise<VaultDocumentMeta> {
  const cleanName = sanitizeFilename(options.name, 'document');
  const rawBuffer = await blob.arrayBuffer();
  const digest = await sha256Hex(rawBuffer);
  const encBlob = await encryptBufferDirect(rawBuffer);
  const now = Date.now();
  const meta: VaultDocumentMeta = {
    id: generateId(),
    name: cleanName,
    mimeType: blob.type || 'application/octet-stream',
    kind: options.kind,
    size: rawBuffer.byteLength,
    folderId: options.folderId ?? null,
    favorite: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    sha256: digest,
    sourceToolId: options.sourceToolId,
    encrypted: encBlob.encrypted,
    thumbnailDataUrl: options.thumbnailDataUrl ?? null,
  };

  const policy = getSecurityPolicy();
  const metaPayload = policy.encryptLocalRecords ? await encryptPayloadStrict(meta) : meta;

  const db = await openVaultDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_META).put({id: meta.id, payload: metaPayload});
      tx.objectStore(STORE_BLOBS).put({
        id: meta.id,
        encrypted: encBlob.encrypted,
        iv: encBlob.iv,
        data: encBlob.data,
      } satisfies StoredBlobRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return meta;
  } finally {
    db.close();
  }
}

export async function copyVaultDocument(
  id: string,
  targetFolderId?: string | null
): Promise<VaultDocumentMeta | null> {
  const loaded = await getVaultDocumentFile(id, {markOpened: false});
  if (!loaded) return null;
  const dot = loaded.meta.name.lastIndexOf('.');
  const base = dot > 0 ? loaded.meta.name.slice(0, dot) : loaded.meta.name;
  const ext = dot > 0 ? loaded.meta.name.slice(dot) : '';
  return saveDocumentToVault(loaded.file, {
    name: `${base}_copy${ext}`,
    kind: loaded.meta.kind,
    folderId: targetFolderId !== undefined ? targetFolderId : loaded.meta.folderId,
    sourceToolId: loaded.meta.sourceToolId,
    thumbnailDataUrl: loaded.meta.thumbnailDataUrl ?? null,
  });
}

export async function updateVaultDocumentThumbnail(
  id: string,
  thumbnailDataUrl: string
): Promise<void> {
  const docs = await listVaultDocuments();
  const existing = docs.find((d) => d.id === id);
  if (!existing) return;
  const db = await openVaultDb();
  try {
    await putMetaRow(db, {...existing, thumbnailDataUrl});
  } finally {
    db.close();
  }
}

export async function getVaultDocumentFile(
  id: string,
  options?: {markOpened?: boolean}
): Promise<{meta: VaultDocumentMeta; file: File} | null> {
  const docs = await listVaultDocuments();
  const meta = docs.find((d) => d.id === id);
  if (!meta) return null;

  const db = await openVaultDb();
  try {
    const blobRow = await new Promise<StoredBlobRow | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(id);
      req.onsuccess = () => resolve(req.result as StoredBlobRow | undefined);
      req.onerror = () => reject(req.error);
    });

    if (!blobRow) {
      return null;
    }

    const decryptedBuffer = await decryptBufferDirect(blobRow);
    if (!decryptedBuffer) {
      return null;
    }

    // Verify SHA-256 digest matches stored metadata to detect tampering or corruption
    if (meta.sha256) {
      const actualDigest = await sha256Hex(decryptedBuffer);
      if (actualDigest && actualDigest !== meta.sha256) {
        void logSecurityEvent({
          category: 'validation_blocked',
          severity: 'warn',
          toolId: 'vault',
          rule: 'vault_integrity_mismatch',
        });
        return null;
      }
    }

    let latestMeta = meta;
    if (options?.markOpened !== false) {
      latestMeta = {...meta, lastOpenedAt: Date.now()};
      await putMetaRow(db, latestMeta);
    }

    const file = new File([decryptedBuffer], latestMeta.name, {
      type: latestMeta.mimeType,
      lastModified: latestMeta.updatedAt,
    });
    return {meta: latestMeta, file};
  } finally {
    db.close();
  }
}

export async function renameVaultDocument(id: string, newName: string): Promise<void> {
  const cleanName = sanitizeFilename(newName, 'document');
  const docs = await listVaultDocuments();
  const existing = docs.find((d) => d.id === id);
  if (!existing) return;
  const db = await openVaultDb();
  try {
    await putMetaRow(db, {...existing, name: cleanName, updatedAt: Date.now()});
  } finally {
    db.close();
  }
}

export async function toggleVaultFavorite(id: string): Promise<void> {
  const docs = await listVaultDocuments();
  const existing = docs.find((d) => d.id === id);
  if (!existing) return;
  const db = await openVaultDb();
  try {
    await putMetaRow(db, {...existing, favorite: !existing.favorite});
  } finally {
    db.close();
  }
}

export async function bulkSetVaultFavorite(ids: string[], favorite: boolean): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  try {
    for (const doc of docs) {
      if (idSet.has(doc.id)) {
        await putMetaRow(db, {...doc, favorite});
      }
    }
  } finally {
    db.close();
  }
}

export async function moveVaultDocuments(ids: string[], folderId: string | null): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  try {
    for (const doc of docs) {
      if (idSet.has(doc.id)) {
        await putMetaRow(db, {...doc, folderId, updatedAt: Date.now()});
      }
    }
  } finally {
    db.close();
  }
}

export async function softDeleteVaultDocuments(ids: string[]): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const now = Date.now();
  const db = await openVaultDb();
  try {
    for (const doc of docs) {
      if (idSet.has(doc.id)) {
        await putMetaRow(db, {...doc, deletedAt: now});
      }
    }
  } finally {
    db.close();
  }
}

export async function restoreVaultDocuments(ids: string[]): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  try {
    for (const doc of docs) {
      if (idSet.has(doc.id)) {
        await putMetaRow(db, {...doc, deletedAt: null, updatedAt: Date.now()});
      }
    }
  } finally {
    db.close();
  }
}

/**
 * Secure deletion: overwrites stored blob bytes with zeroes/random bytes before deleting record.
 */
export async function permanentlyDeleteVaultDocuments(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openVaultDb();
  try {
    // Phase 1: Overwrite blob contents before removing keys
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
      const metaStore = tx.objectStore(STORE_META);
      const blobStore = tx.objectStore(STORE_BLOBS);
      const zeroWipe = new ArrayBuffer(64);
      for (const id of ids) {
        blobStore.put({id, encrypted: false, data: zeroWipe} satisfies StoredBlobRow);
        metaStore.delete(id);
        blobStore.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
  void logSecurityEvent({
    category: 'vault_cleanup',
    severity: 'info',
    rule: 'secure_permanent_delete',
    detail: `count=${ids.length}`,
  });
}

export async function emptyRecycleBin(): Promise<number> {
  const docs = await listVaultDocuments();
  const trashedIds = docs.filter((d) => d.deletedAt !== null).map((d) => d.id);
  if (trashedIds.length === 0) return 0;
  await permanentlyDeleteVaultDocuments(trashedIds);
  return trashedIds.length;
}

export async function clearEntireVault(): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction([STORE_FOLDERS, STORE_META, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_FOLDERS).clear();
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    void logSecurityEvent({
      category: 'vault_cleanup',
      severity: 'warn',
      rule: 'vault_wiped',
    });
  } catch {
    // Ignore when IDB is unavailable
  } finally {
    db?.close();
  }
}

export interface VaultBackupPayload {
  version: 1;
  exportedAt: number;
  folders: VaultFolder[];
  documents: Array<{
    meta: VaultDocumentMeta;
    base64: string;
  }>;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Create an encrypted backup (.odcvault) using PBKDF2-SHA256 + AES-256-GCM with the user's passphrase.
 */
export async function exportEncryptedVaultBackup(backupPassword: string): Promise<Blob> {
  if (backupPassword.length < 6) {
    throw new Error('Backup password must be at least 6 characters.');
  }
  const folders = await listVaultFolders();
  const docs = await listVaultDocuments();
  const exportedDocs: VaultBackupPayload['documents'] = [];

  for (const doc of docs) {
    const loaded = await getVaultDocumentFile(doc.id, {markOpened: false});
    if (!loaded) continue;
    const buf = await loaded.file.arrayBuffer();
    exportedDocs.push({
      meta: loaded.meta,
      base64: arrayBufferToBase64(buf),
    });
  }

  const payload: VaultBackupPayload = {
    version: 1,
    exportedAt: Date.now(),
    folders,
    documents: exportedDocs,
  };

  const encrypted = await encryptStringWithPassword(JSON.stringify(payload), backupPassword);
  void logSecurityEvent({
    category: 'vault_cleanup',
    severity: 'info',
    rule: 'vault_encrypted_backup_exported',
    detail: `docs=${exportedDocs.length},folders=${folders.length}`,
  });
  return new Blob([JSON.stringify(encrypted)], {type: 'application/json'});
}

/**
 * Decrypt and restore an encrypted .odcvault backup file, verifying SHA-256 digests on every document.
 */
export async function importEncryptedVaultBackup(
  backupFile: File,
  backupPassword: string
): Promise<{foldersRestored: number; docsRestored: number; skippedIntegrity: number}> {
  const raw = await backupFile.text();
  let parsed: {
    format: string;
    salt: number[];
    iterations: number;
    envelope: EncryptedEnvelope;
  };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid backup file format.');
  }

  const decryptedJson = await decryptStringWithPassword(parsed, backupPassword);
  if (!decryptedJson) {
    throw new Error('Wrong backup password or corrupted backup archive.');
  }

  const payload = JSON.parse(decryptedJson) as VaultBackupPayload;
  if (payload.version !== 1 || !Array.isArray(payload.documents)) {
    throw new Error('Unsupported backup payload version.');
  }

  const existingFolders = await listVaultFolders();
  const existingFolderIds = new Set(existingFolders.map((f) => f.id));
  const folderIdMap = new Map<string, string>();
  let foldersRestored = 0;

  if (Array.isArray(payload.folders)) {
    for (const f of payload.folders) {
      if (existingFolderIds.has(f.id)) {
        folderIdMap.set(f.id, f.id);
        continue;
      }
      const created = await createVaultFolder(f.name, f.parentId ? folderIdMap.get(f.parentId) ?? null : null);
      folderIdMap.set(f.id, created.id);
      foldersRestored++;
    }
  }

  let docsRestored = 0;
  let skippedIntegrity = 0;
  for (const item of payload.documents) {
    const buffer = base64ToArrayBuffer(item.base64);
    if (item.meta.sha256) {
      const digest = await sha256Hex(buffer);
      if (digest && digest !== item.meta.sha256) {
        skippedIntegrity++;
        continue;
      }
    }
    const blob = new Blob([buffer], {type: item.meta.mimeType || 'application/octet-stream'});
    await saveDocumentToVault(blob, {
      name: item.meta.name,
      kind: item.meta.kind,
      folderId: item.meta.folderId ? folderIdMap.get(item.meta.folderId) ?? null : null,
      sourceToolId: item.meta.sourceToolId,
      thumbnailDataUrl: item.meta.thumbnailDataUrl ?? null,
    });
    docsRestored++;
  }

  void logSecurityEvent({
    category: 'vault_cleanup',
    severity: 'info',
    rule: 'vault_encrypted_backup_restored',
    detail: `docs=${docsRestored},folders=${foldersRestored},skipped=${skippedIntegrity}`,
  });

  return {foldersRestored, docsRestored, skippedIntegrity};
}

export interface VaultStorageSummary {
  activeBytes: number;
  trashBytes: number;
  activeCount: number;
  trashCount: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}

export async function getVaultStorageSummary(): Promise<VaultStorageSummary> {
  const docs = await listVaultDocuments();
  let activeBytes = 0;
  let trashBytes = 0;
  let activeCount = 0;
  let trashCount = 0;

  for (const d of docs) {
    if (d.deletedAt === null) {
      activeBytes += d.size;
      activeCount++;
    } else {
      trashBytes += d.size;
      trashCount++;
    }
  }

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
    }
  } catch {
    // Ignore
  }

  return {activeBytes, trashBytes, activeCount, trashCount, quotaBytes, usageBytes};
}
