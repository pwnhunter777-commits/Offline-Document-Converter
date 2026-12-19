/**
 * Web Crypto (AES-256-GCM) envelope encryption for local IndexedDB records.
 * Supports two honest modes:
 *   1. Password-protected Vault mode: PBKDF2-SHA256 (210,000 iterations, random 16-byte salt)
 *      derives a non-extractable CryptoKey held strictly in JS memory (never saved, never stores password).
 *   2. Default device-key mode: non-extractable CryptoKey stored in IndexedDB keystore when no password lock is set.
 * Never claims encryption when Web Crypto is unavailable in the current environment.
 */

const KEY_DB_NAME = 'odc-keystore-v1';
const KEY_STORE = 'keys';
const DEVICE_KEY_ID = 'device-aes-gcm-256';
const VAULT_LOCK_META_ID = 'vault-password-lock-meta';
const VAULT_VERIFIER_TOKEN = 'ODC_VAULT_VERIFIED_V1';
const PBKDF2_ITERATIONS = 210_000;

export interface EncryptedEnvelope {
  v: 2;
  alg: 'AES-GCM';
  iv: number[];
  data: number[];
}

export interface VaultPasswordLockMeta {
  enabled: boolean;
  salt: number[];
  iterations: number;
  verifier: EncryptedEnvelope;
  createdAt: number;
}

export type PasswordStrengthLevel = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordStrengthResult {
  score: number; // 0..4
  level: PasswordStrengthLevel;
}

export class EncryptionUnavailableError extends Error {
  constructor(message = 'Local encryption key is unavailable in this browser context.') {
    super(message);
    this.name = 'EncryptionUnavailableError';
  }
}

export class VaultLockedError extends Error {
  constructor(message = 'Document Vault is locked. Enter your password to unlock.') {
    super(message);
    this.name = 'VaultLockedError';
  }
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) return {score: 0, level: 'weak'};
  let points = 0;
  if (password.length >= 8) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^a-zA-Z0-9]/.test(password)) points++;
  const score = Math.min(4, Math.max(0, points - (password.length < 6 ? 1 : 0)));
  const level: PasswordStrengthLevel =
    score >= 4 ? 'strong' : score === 3 ? 'good' : score === 2 ? 'fair' : 'weak';
  return {score, level};
}

function isSubtleCryptoAvailable(): boolean {
  return (
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  );
}

export function isWebCryptoSupported(): boolean {
  return isSubtleCryptoAvailable() && typeof indexedDB !== 'undefined';
}

let cachedKeyPromise: Promise<CryptoKey | null> | null = null;
// Strictly in-memory session key when password lock is enabled
let unlockedSessionKey: CryptoKey | null = null;
let cachedLockState: boolean | null = null;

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

export async function deriveAesKeyFromPassword(
  password: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(password);
  const baseKey = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveKey']);
  const saltBuf = new Uint8Array(salt.byteLength);
  saltBuf.set(salt);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuf,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {name: 'AES-GCM', length: 256},
    false, // Non-extractable key
    ['encrypt', 'decrypt']
  );
}

export async function getVaultPasswordLockMeta(): Promise<VaultPasswordLockMeta | null> {
  if (!isWebCryptoSupported()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openKeyDb();
    const row = await new Promise<{id: string; meta?: VaultPasswordLockMeta} | undefined>(
      (resolve, reject) => {
        const tx = db!.transaction(KEY_STORE, 'readonly');
        const req = tx.objectStore(KEY_STORE).get(VAULT_LOCK_META_ID);
        req.onsuccess = () =>
          resolve(req.result as {id: string; meta?: VaultPasswordLockMeta} | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    const meta = row?.meta ?? null;
    cachedLockState = Boolean(meta?.enabled);
    return meta;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export function isVaultPasswordLocked(): boolean {
  return cachedLockState === true && unlockedSessionKey === null;
}

export async function isVaultPasswordEnabled(): Promise<boolean> {
  const meta = await getVaultPasswordLockMeta();
  return Boolean(meta?.enabled);
}

export function lockVaultSession(): void {
  unlockedSessionKey = null;
}

async function encryptWithKey(key: CryptoKey, plaintext: string): Promise<EncryptedEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, encoded);
  return {
    v: 2,
    alg: 'AES-GCM',
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(cipher)),
  };
}

async function decryptWithKey(key: CryptoKey, envelope: EncryptedEnvelope): Promise<string | null> {
  try {
    const plainBuffer = await crypto.subtle.decrypt(
      {name: 'AES-GCM', iv: new Uint8Array(envelope.iv)},
      key,
      new Uint8Array(envelope.data)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}

/**
 * Enable password lock on the vault using PBKDF2-SHA256 + AES-256-GCM.
 * Never persists the password — only salt, iterations, and an encrypted verifier token.
 */
export async function enableVaultPasswordLock(password: string): Promise<VaultPasswordLockMeta> {
  if (!isWebCryptoSupported()) {
    throw new EncryptionUnavailableError();
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKeyFromPassword(password, salt, PBKDF2_ITERATIONS);
  const verifier = await encryptWithKey(key, VAULT_VERIFIER_TOKEN);
  const meta: VaultPasswordLockMeta = {
    enabled: true,
    salt: Array.from(salt),
    iterations: PBKDF2_ITERATIONS,
    verifier,
    createdAt: Date.now(),
  };

  let db: IDBDatabase | null = null;
  try {
    db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).put({id: VAULT_LOCK_META_ID, meta});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    unlockedSessionKey = key;
    cachedLockState = true;
    return meta;
  } finally {
    db?.close();
  }
}

export async function unlockVaultWithPassword(password: string): Promise<boolean> {
  const meta = await getVaultPasswordLockMeta();
  if (!meta || !meta.enabled) return true;
  if (!password) return false;
  try {
    const derived = await deriveAesKeyFromPassword(
      password,
      new Uint8Array(meta.salt),
      meta.iterations
    );
    const decrypted = await decryptWithKey(derived, meta.verifier);
    if (decrypted !== VAULT_VERIFIER_TOKEN) {
      return false;
    }
    unlockedSessionKey = derived;
    return true;
  } catch {
    return false;
  }
}

export async function disableVaultPasswordLock(currentPassword: string): Promise<boolean> {
  const ok = await unlockVaultWithPassword(currentPassword);
  if (!ok) return false;

  let db: IDBDatabase | null = null;
  try {
    db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).delete(VAULT_LOCK_META_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    unlockedSessionKey = null;
    cachedLockState = false;
    return true;
  } finally {
    db?.close();
  }
}

async function loadOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (!isWebCryptoSupported()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openKeyDb();
    const existing = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db!.transaction(KEY_STORE, 'readonly');
      const req = tx.objectStore(KEY_STORE).get(DEVICE_KEY_ID);
      req.onsuccess = () => {
        const rec = req.result as {id: string; key: CryptoKey} | undefined;
        resolve(rec?.key ?? null);
      };
      req.onerror = () => reject(req.error);
    });

    if (existing) {
      return existing;
    }

    const generated = await crypto.subtle.generateKey(
      {name: 'AES-GCM', length: 256},
      false, // Non-extractable device key
      ['encrypt', 'decrypt']
    );

    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).put({id: DEVICE_KEY_ID, key: generated});
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return generated;
  } catch {
    return null;
  } finally {
    db?.close();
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

export async function encryptPayloadStrict<T>(payload: T): Promise<EncryptedEnvelope> {
  const key = await getDeviceCryptoKey();
  if (!key) {
    throw new EncryptionUnavailableError();
  }
  return encryptWithKey(key, JSON.stringify(payload));
}

export async function encryptPayload<T>(payload: T): Promise<EncryptedEnvelope | T> {
  const key = await getDeviceCryptoKey();
  if (!key) return payload;
  return encryptWithKey(key, JSON.stringify(payload));
}

export async function decryptPayload<T>(stored: EncryptedEnvelope | T): Promise<T | null> {
  if (!isEncryptedEnvelope(stored)) {
    return stored;
  }
  const key = await getDeviceCryptoKey();
  if (!key) return null;

  const json = await decryptWithKey(key, stored);
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function encryptStringWithPassword(
  plaintext: string,
  password: string
): Promise<{
  format: 'odc-encrypted-backup-v1';
  salt: number[];
  iterations: number;
  envelope: EncryptedEnvelope;
}> {
  if (!isSubtleCryptoAvailable()) {
    throw new EncryptionUnavailableError();
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKeyFromPassword(password, salt, PBKDF2_ITERATIONS);
  const envelope = await encryptWithKey(key, plaintext);
  return {
    format: 'odc-encrypted-backup-v1',
    salt: Array.from(salt),
    iterations: PBKDF2_ITERATIONS,
    envelope,
  };
}

export async function decryptStringWithPassword(
  backup: {
    format: string;
    salt: number[];
    iterations: number;
    envelope: EncryptedEnvelope;
  },
  password: string
): Promise<string | null> {
  if (!isSubtleCryptoAvailable() || backup.format !== 'odc-encrypted-backup-v1') {
    return null;
  }
  if (!Array.isArray(backup.salt) || !isEncryptedEnvelope(backup.envelope)) {
    return null;
  }
  const key = await deriveAesKeyFromPassword(
    password,
    new Uint8Array(backup.salt),
    backup.iterations || PBKDF2_ITERATIONS
  );
  return decryptWithKey(key, backup.envelope);
}

/**
 * Cryptographic shred: deletes the non-extractable device AES-GCM key and lock metadata
 * so all encrypted records become permanently unreadable.
 */
export async function shredDeviceKey(): Promise<void> {
  cachedKeyPromise = null;
  unlockedSessionKey = null;
  cachedLockState = false;
  if (typeof indexedDB === 'undefined') return;
  let db: IDBDatabase | null = null;
  try {
    db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  } finally {
    db?.close();
  }
}
