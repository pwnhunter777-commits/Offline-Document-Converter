import type {ToolId, VaultDocumentMeta, VaultFolder} from '../types';
import {generateId} from '../utils/format';
import {
  decryptPayload,
  encryptPayload,
  getDeviceCryptoKey,
  isEncryptedEnvelope,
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
    return {encrypted: false, data: buffer};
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
  try {
    const db = await openVaultDb();
    const rows = await new Promise<StoredFolderRow[]>((resolve, reject) => {
      const tx = db.transaction(STORE_FOLDERS, 'readonly');
      const req = tx.objectStore(STORE_FOLDERS).getAll();
      req.onsuccess = () => resolve((req.result as StoredFolderRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    const folders: VaultFolder[] = [];
    for (const row of rows) {
      const payload = row.payload ?? row;
      const decoded = isEncryptedEnvelope(payload)
        ? await decryptPayload<VaultFolder>(payload)
        : (payload as VaultFolder);
      if (decoded && decoded.id && decoded.name) {
        folders.push(decoded);
      }
    }
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function createVaultFolder(name: string): Promise<VaultFolder> {
  const cleanName = sanitizeFilename(name, 'Folder').slice(0, 64);
  const folder: VaultFolder = {
    id: generateId(),
    name: cleanName,
    createdAt: Date.now(),
  };
  const db = await openVaultDb();
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayload(folder) : folder;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    tx.objectStore(STORE_FOLDERS).put({id: folder.id, payload});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return folder;
}

export async function renameVaultFolder(id: string, name: string): Promise<void> {
  const cleanName = sanitizeFilename(name, 'Folder').slice(0, 64);
  const folders = await listVaultFolders();
  const existing = folders.find((f) => f.id === id);
  if (!existing) return;
  const updated: VaultFolder = {...existing, name: cleanName};
  const db = await openVaultDb();
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayload(updated) : updated;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    tx.objectStore(STORE_FOLDERS).put({id, payload});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteVaultFolder(id: string): Promise<void> {
  // Move documents in this folder back to root cleanly before deleting folder
  const docs = await listVaultDocuments();
  const affected = docs.filter((d) => d.folderId === id).map((d) => d.id);
  if (affected.length > 0) {
    await moveVaultDocuments(affected, null);
  }
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    tx.objectStore(STORE_FOLDERS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function listVaultDocuments(): Promise<VaultDocumentMeta[]> {
  try {
    const db = await openVaultDb();
    const rows = await new Promise<StoredMetaRow[]>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve((req.result as StoredMetaRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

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
  }
}

async function putMetaRow(db: IDBDatabase, meta: VaultDocumentMeta): Promise<void> {
  const policy = getSecurityPolicy();
  const payload = policy.encryptLocalRecords ? await encryptPayload(meta) : meta;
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
  };

  const db = await openVaultDb();
  const policy = getSecurityPolicy();
  const metaPayload = policy.encryptLocalRecords ? await encryptPayload(meta) : meta;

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
  db.close();
  return meta;
}

export async function getVaultDocumentFile(
  id: string,
  options?: {markOpened?: boolean}
): Promise<{meta: VaultDocumentMeta; file: File} | null> {
  const docs = await listVaultDocuments();
  const meta = docs.find((d) => d.id === id);
  if (!meta) return null;

  const db = await openVaultDb();
  const blobRow = await new Promise<StoredBlobRow | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(id);
    req.onsuccess = () => resolve(req.result as StoredBlobRow | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!blobRow) {
    db.close();
    return null;
  }

  const decryptedBuffer = await decryptBufferDirect(blobRow);
  if (!decryptedBuffer) {
    db.close();
    return null;
  }

  let latestMeta = meta;
  if (options?.markOpened !== false) {
    latestMeta = {...meta, lastOpenedAt: Date.now()};
    await putMetaRow(db, latestMeta);
  }
  db.close();

  const file = new File([decryptedBuffer], latestMeta.name, {
    type: latestMeta.mimeType,
    lastModified: latestMeta.updatedAt,
  });
  return {meta: latestMeta, file};
}

export async function renameVaultDocument(id: string, newName: string): Promise<void> {
  const cleanName = sanitizeFilename(newName, 'document');
  const docs = await listVaultDocuments();
  const existing = docs.find((d) => d.id === id);
  if (!existing) return;
  const db = await openVaultDb();
  await putMetaRow(db, {...existing, name: cleanName, updatedAt: Date.now()});
  db.close();
}

export async function toggleVaultFavorite(id: string): Promise<void> {
  const docs = await listVaultDocuments();
  const existing = docs.find((d) => d.id === id);
  if (!existing) return;
  const db = await openVaultDb();
  await putMetaRow(db, {...existing, favorite: !existing.favorite});
  db.close();
}

export async function bulkSetVaultFavorite(ids: string[], favorite: boolean): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  for (const doc of docs) {
    if (idSet.has(doc.id)) {
      await putMetaRow(db, {...doc, favorite});
    }
  }
  db.close();
}

export async function moveVaultDocuments(ids: string[], folderId: string | null): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  for (const doc of docs) {
    if (idSet.has(doc.id)) {
      await putMetaRow(db, {...doc, folderId, updatedAt: Date.now()});
    }
  }
  db.close();
}

export async function softDeleteVaultDocuments(ids: string[]): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const now = Date.now();
  const db = await openVaultDb();
  for (const doc of docs) {
    if (idSet.has(doc.id)) {
      await putMetaRow(db, {...doc, deletedAt: now});
    }
  }
  db.close();
}

export async function restoreVaultDocuments(ids: string[]): Promise<void> {
  const idSet = new Set(ids);
  const docs = await listVaultDocuments();
  const db = await openVaultDb();
  for (const doc of docs) {
    if (idSet.has(doc.id)) {
      await putMetaRow(db, {...doc, deletedAt: null, updatedAt: Date.now()});
    }
  }
  db.close();
}

export async function permanentlyDeleteVaultDocuments(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
    const metaStore = tx.objectStore(STORE_META);
    const blobStore = tx.objectStore(STORE_BLOBS);
    for (const id of ids) {
      metaStore.delete(id);
      blobStore.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  void logSecurityEvent({
    category: 'vault_cleanup',
    severity: 'info',
    rule: 'permanent_delete',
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
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_FOLDERS, STORE_META, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_FOLDERS).clear();
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    void logSecurityEvent({
      category: 'vault_cleanup',
      severity: 'warn',
      rule: 'vault_wiped',
    });
  } catch {
    // Ignore when IDB is unavailable
  }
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
