/**
 * Real Web Crypto (AES-GCM-256) envelope encryption for local IndexedDB records.
 * Stores a non-extractable CryptoKey inside IndexedDB keystore when SubtleCrypto is available.
 * Never claims encryption when Web Crypto is unavailable in the current environment.
 */

const KEY_DB_NAME = 'odc-keystore-v1';
const KEY_STORE = 'keys';
const DEVICE_KEY_ID = 'device-aes-gcm-256';

export interface EncryptedEnvelope {
  v: 2;
  alg: 'AES-GCM';
  iv: number[];
  data: number[];
}

export function isWebCryptoSupported(): boolean {
  return (
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof crypto.getRandomValues === 'function' &&
    typeof indexedDB !== 'undefined'
  );
}

let cachedKeyPromise: Promise<CryptoKey | null> | null = null;

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KEY_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KEY_STORE)) {
        db.createObjectStore(KEY_STORE, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Keystore open error'));
  });
}

async function loadOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (!isWebCryptoSupported()) return null;
  try {
    const db = await openKeyDb();
    const existing = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, 'readonly');
      const req = tx.objectStore(KEY_STORE).get(DEVICE_KEY_ID);
      req.onsuccess = () => {
        const rec = req.result as {id: string; key: CryptoKey} | undefined;
        resolve(rec?.key ?? null);
      };
      req.onerror = () => reject(req.error);
    });

    if (existing) {
      db.close();
      return existing;
    }

    const generated = await crypto.subtle.generateKey(
      {name: 'AES-GCM', length: 256},
      false, // Non-extractable device key
      ['encrypt', 'decrypt']
    );

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).put({id: DEVICE_KEY_ID, key: generated});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return generated;
  } catch {
    return null;
  }
}

export async function getDeviceCryptoKey(): Promise<CryptoKey | null> {
  if (!cachedKeyPromise) {
    cachedKeyPromise = loadOrCreateDeviceKey();
  }
  const key = await cachedKeyPromise;
  if (!key) cachedKeyPromise = null;
  return key;
}

export function isEncryptedEnvelope(val: unknown): val is EncryptedEnvelope {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Partial<EncryptedEnvelope>;
  return obj.v === 2 && obj.alg === 'AES-GCM' && Array.isArray(obj.iv) && Array.isArray(obj.data);
}

export async function encryptPayload<T>(payload: T): Promise<EncryptedEnvelope | T> {
  const key = await getDeviceCryptoKey();
  if (!key) return payload;

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, encoded);

  return {
    v: 2,
    alg: 'AES-GCM',
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(cipher)),
  };
}

export async function decryptPayload<T>(stored: EncryptedEnvelope | T): Promise<T | null> {
  if (!isEncryptedEnvelope(stored)) {
    return stored;
  }
  const key = await getDeviceCryptoKey();
  if (!key) return null;

  try {
    const iv = new Uint8Array(stored.iv);
    const cipherBytes = new Uint8Array(stored.data);
    const plainBuffer = await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, cipherBytes);
    const json = new TextDecoder().decode(plainBuffer);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function encryptBinaryBytes(bytes: Uint8Array): Promise<EncryptedEnvelope | null> {
  const key = await getDeviceCryptoKey();
  if (!key) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const cipher = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, copy);
  return {
    v: 2,
    alg: 'AES-GCM',
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(cipher)),
  };
}

export async function decryptBinaryBytes(envelope: EncryptedEnvelope): Promise<Uint8Array | null> {
  const key = await getDeviceCryptoKey();
  if (!key) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      {name: 'AES-GCM', iv: new Uint8Array(envelope.iv)},
      key,
      new Uint8Array(envelope.data)
    );
    return new Uint8Array(plain);
  } catch {
    return null;
  }
}

/**
 * Cryptographic shred: deletes the non-extractable device AES-GCM key so all encrypted records become permanently unreadable.
 */
export async function shredDeviceKey(): Promise<void> {
  cachedKeyPromise = null;
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
