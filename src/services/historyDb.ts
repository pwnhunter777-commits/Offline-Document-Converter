import type {HistoryRecord} from '../types';
import {decryptPayload, encryptPayloadStrict, isEncryptedEnvelope} from './cryptoStore';
import {getSecurityPolicy} from './security';

const DB_NAME = 'offline-doc-converter-db';
const DB_VERSION = 1;
const STORE_NAME = 'history';

interface StoredHistoryRow {
  id: string;
  timestamp: number;
  payload?: unknown;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('timestamp', 'timestamp', {unique: false});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function addHistoryRecord(record: HistoryRecord): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    const policy = getSecurityPolicy();
    // Fail closed if encryption is enabled but key is unavailable — never persist plaintext silently
    const storedRow: StoredHistoryRow | HistoryRecord = policy.encryptLocalRecords
      ? {
          id: record.id,
          timestamp: record.timestamp,
          payload: await encryptPayloadStrict(record),
        }
      : record;

    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(storedRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Gracefully skip persistence without storing plaintext or blocking user download
  } finally {
    db?.close();
  }
}

export async function getHistoryRecords(): Promise<HistoryRecord[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const rawRows = await new Promise<Array<StoredHistoryRow | HistoryRecord>>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Array<StoredHistoryRow | HistoryRecord>) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    db = null;

    const out: HistoryRecord[] = [];
    for (const row of rawRows) {
      if ('payload' in row && row.payload !== undefined) {
        const decoded = isEncryptedEnvelope(row.payload)
          ? await decryptPayload<HistoryRecord>(row.payload)
          : (row.payload as HistoryRecord);
        if (decoded) out.push(decoded);
      } else if ('toolId' in row && 'fileName' in row) {
        out.push(row as HistoryRecord);
      }
    }
    return out.sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function deleteHistoryRecord(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function clearHistoryRecords(): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
