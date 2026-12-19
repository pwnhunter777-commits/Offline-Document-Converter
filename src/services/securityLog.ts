import {decryptPayload, encryptPayload, isEncryptedEnvelope} from './cryptoStore';
import {generateId} from '../utils/format';

export type SecurityEventCategory =
  | 'validation_blocked'
  | 'size_limit_exceeded'
  | 'zip_bomb_blocked'
  | 'xss_sanitized'
  | 'pdf_password_prompt'
  | 'vault_cleanup'
  | 'policy_updated'
  | 'key_shredded'
  | 'scan_camera_denied';

export type SecurityEventSeverity = 'info' | 'warn' | 'block';

export interface SecurityEventRecord {
  id: string;
  timestamp: number;
  category: SecurityEventCategory;
  severity: SecurityEventSeverity;
  toolId?: string;
  rule: string;
  /** Strictly non-content technical metadata (never document text, filenames, or passwords) */
  detail?: string;
}

const LOG_DB_NAME = 'odc-security-events-v1';
const LOG_STORE = 'events';
const MAX_LOG_RECORDS = 200;

interface StoredSecurityRow {
  id: string;
  timestamp: number;
  payload: unknown;
}

function openLogDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(LOG_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOG_STORE)) {
        const store = db.createObjectStore(LOG_STORE, {keyPath: 'id'});
        store.createIndex('timestamp', 'timestamp', {unique: false});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open security log DB'));
  });
}

export async function logSecurityEvent(
  event: Omit<SecurityEventRecord, 'id' | 'timestamp'>
): Promise<SecurityEventRecord | null> {
  const full: SecurityEventRecord = {
    id: generateId(),
    timestamp: Date.now(),
    category: event.category,
    severity: event.severity,
    toolId: event.toolId,
    rule: event.rule,
    detail: event.detail,
  };

  let db: IDBDatabase | null = null;
  try {
    db = await openLogDb();
    const payload = await encryptPayload(full);
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(LOG_STORE, 'readwrite');
      const store = tx.objectStore(LOG_STORE);
      store.put({id: full.id, timestamp: full.timestamp, payload} satisfies StoredSecurityRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Enforce bounded rolling log size
    const allRows = await new Promise<StoredSecurityRow[]>((resolve, reject) => {
      const tx = db!.transaction(LOG_STORE, 'readonly');
      const req = tx.objectStore(LOG_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredSecurityRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    if (allRows.length > MAX_LOG_RECORDS) {
      allRows.sort((a, b) => a.timestamp - b.timestamp);
      const toDelete = allRows.slice(0, allRows.length - MAX_LOG_RECORDS);
      await new Promise<void>((resolve, reject) => {
        const tx = db!.transaction(LOG_STORE, 'readwrite');
        const store = tx.objectStore(LOG_STORE);
        for (const row of toDelete) store.delete(row.id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    return full;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function getSecurityEvents(): Promise<SecurityEventRecord[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openLogDb();
    const rows = await new Promise<StoredSecurityRow[]>((resolve, reject) => {
      const tx = db!.transaction(LOG_STORE, 'readonly');
      const req = tx.objectStore(LOG_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredSecurityRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    db = null;

    const decrypted: SecurityEventRecord[] = [];
    for (const row of rows) {
      const data = row.payload ?? row;
      if (isEncryptedEnvelope(data)) {
        const plain = await decryptPayload<SecurityEventRecord>(data);
        if (plain) decrypted.push(plain);
      } else if (data && typeof data === 'object' && 'category' in data) {
        decrypted.push(data as SecurityEventRecord);
      }
    }
    return decrypted.sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function clearSecurityEvents(): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openLogDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(LOG_STORE, 'readwrite');
      tx.objectStore(LOG_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore when IDB is unavailable
  } finally {
    db?.close();
  }
}
