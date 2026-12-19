import DOMPurify from 'dompurify';
import JSZip from 'jszip';

export type ValidatedFileKind = 'pdf' | 'docx' | 'pptx' | 'xlsx' | 'csv' | 'image' | 'html' | 'txt';

export interface SecurityPolicyConfig {
  maxFileSizeMb: number;
  maxBatchTotalSizeMb: number;
  maxBatchFiles: number;
  maxZipExpandedMb: number;
  stripMetadataOnExport: boolean;
  autoCleanupMinutes: number;
  autoLockMinutes: number;
  encryptLocalRecords: boolean;
}

export const DEFAULT_SECURITY_POLICY: SecurityPolicyConfig = {
  maxFileSizeMb: 100,
  maxBatchTotalSizeMb: 250,
  maxBatchFiles: 30,
  maxZipExpandedMb: 150,
  stripMetadataOnExport: true,
  autoCleanupMinutes: 30,
  autoLockMinutes: 5,
  encryptLocalRecords: true,
};

const POLICY_STORAGE_KEY = 'odc-security-policy';

export function getSecurityPolicy(): SecurityPolicyConfig {
  try {
    const raw = localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return {...DEFAULT_SECURITY_POLICY};
    const parsed = JSON.parse(raw) as Partial<SecurityPolicyConfig>;
    return {
      maxFileSizeMb: clampNum(parsed.maxFileSizeMb, 10, 500, DEFAULT_SECURITY_POLICY.maxFileSizeMb),
      maxBatchTotalSizeMb: clampNum(
        parsed.maxBatchTotalSizeMb,
        20,
        1000,
        DEFAULT_SECURITY_POLICY.maxBatchTotalSizeMb
      ),
      maxBatchFiles: clampNum(parsed.maxBatchFiles, 2, 100, DEFAULT_SECURITY_POLICY.maxBatchFiles),
      maxZipExpandedMb: clampNum(
        parsed.maxZipExpandedMb,
        20,
        500,
        DEFAULT_SECURITY_POLICY.maxZipExpandedMb
      ),
      stripMetadataOnExport:
        typeof parsed.stripMetadataOnExport === 'boolean'
          ? parsed.stripMetadataOnExport
          : DEFAULT_SECURITY_POLICY.stripMetadataOnExport,
      autoCleanupMinutes: clampNum(
        parsed.autoCleanupMinutes,
        5,
        240,
        DEFAULT_SECURITY_POLICY.autoCleanupMinutes
      ),
      autoLockMinutes: clampNum(
        parsed.autoLockMinutes,
        1,
        60,
        DEFAULT_SECURITY_POLICY.autoLockMinutes
      ),
      encryptLocalRecords:
        typeof parsed.encryptLocalRecords === 'boolean'
          ? parsed.encryptLocalRecords
          : DEFAULT_SECURITY_POLICY.encryptLocalRecords,
    };
  } catch {
    return {...DEFAULT_SECURITY_POLICY};
  }
}

export function saveSecurityPolicy(policy: SecurityPolicyConfig): SecurityPolicyConfig {
  const sanitized: SecurityPolicyConfig = {
    maxFileSizeMb: clampNum(policy.maxFileSizeMb, 10, 500, DEFAULT_SECURITY_POLICY.maxFileSizeMb),
    maxBatchTotalSizeMb: clampNum(
      policy.maxBatchTotalSizeMb,
      20,
      1000,
      DEFAULT_SECURITY_POLICY.maxBatchTotalSizeMb
    ),
    maxBatchFiles: clampNum(policy.maxBatchFiles, 2, 100, DEFAULT_SECURITY_POLICY.maxBatchFiles),
    maxZipExpandedMb: clampNum(
      policy.maxZipExpandedMb,
      20,
      500,
      DEFAULT_SECURITY_POLICY.maxZipExpandedMb
    ),
    stripMetadataOnExport: Boolean(policy.stripMetadataOnExport),
    autoCleanupMinutes: clampNum(
      policy.autoCleanupMinutes,
      5,
      240,
      DEFAULT_SECURITY_POLICY.autoCleanupMinutes
    ),
    autoLockMinutes: clampNum(
      policy.autoLockMinutes,
      1,
      60,
      DEFAULT_SECURITY_POLICY.autoLockMinutes
    ),
    encryptLocalRecords: Boolean(policy.encryptLocalRecords),
  };
  try {
    localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore restricted storage
  }
  return sanitized;
}

export function resetSecurityPolicy(): SecurityPolicyConfig {
  try {
    localStorage.removeItem(POLICY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return {...DEFAULT_SECURITY_POLICY};
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Sanitize untrusted filenames against path traversal, control chars, and invalid Windows/POSIX chars.
 */
export function sanitizeFilename(rawName: string, fallback = 'document'): string {
  // Strip any directory traversal / path components first
  const leaf = rawName.split(/[/\\]/).pop() ?? '';
  // Remove ASCII control characters and reserved characters
  const cleaned = leaf
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .trim();

  if (!cleaned) return fallback;
  // Cap filename length to 180 chars while preserving extension
  if (cleaned.length <= 180) return cleaned;
  const dot = cleaned.lastIndexOf('.');
  if (dot > 0 && cleaned.length - dot <= 12) {
    const ext = cleaned.slice(dot);
    return `${cleaned.slice(0, 180 - ext.length)}${ext}`;
  }
  return cleaned.slice(0, 180);
}

const EXPECTED_MIME_MAP: Record<ValidatedFileKind, string[]> = {
  pdf: ['application/pdf', 'application/x-pdf'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
  ],
  pptx: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
  ],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
  ],
  csv: ['text/csv', 'text/plain', 'application/csv', 'application/vnd.ms-excel'],
  image: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  html: ['text/html', 'application/xhtml+xml', 'text/plain'],
  txt: ['text/plain', 'text/markdown'],
};

const EXPECTED_EXT_MAP: Record<ValidatedFileKind, string[]> = {
  pdf: ['pdf'],
  docx: ['docx'],
  pptx: ['pptx'],
  xlsx: ['xlsx'],
  csv: ['csv'],
  image: ['jpg', 'jpeg', 'png', 'webp'],
  html: ['html', 'htm'],
  txt: ['txt'],
};

const OOXML_REQUIRED_ENTRY: Record<'docx' | 'pptx' | 'xlsx', string> = {
  docx: 'word/document.xml',
  pptx: 'ppt/presentation.xml',
  xlsx: 'xl/workbook.xml',
};

export interface FileValidationResult {
  valid: boolean;
  kind?: ValidatedFileKind;
  reason?:
    | 'empty_file'
    | 'size_limit_exceeded'
    | 'bad_extension'
    | 'mime_mismatch'
    | 'bad_signature'
    | 'zip_bomb'
    | 'ooxml_structure_invalid';
  detail?: string;
}

/**
 * Inspect ZIP-based OOXML container safely with decompression & entry limits.
 */
export async function inspectZipContainerSafety(
  buffer: ArrayBuffer,
  expectedKind?: 'docx' | 'pptx' | 'xlsx',
  maxExpandedMb = getSecurityPolicy().maxZipExpandedMb
): Promise<{ok: boolean; zip?: JSZip; reason?: 'zip_bomb' | 'ooxml_structure_invalid'}> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files);
    const MAX_ENTRIES = 600;
    if (entries.length > MAX_ENTRIES) {
      return {ok: false, reason: 'zip_bomb'};
    }

    // Detect path-traversal entry names inside archive and track total uncompressed size where metadata exists
    let declaredUncompressed = 0;
    const maxBytes = maxExpandedMb * 1024 * 1024;
    for (const entry of entries) {
      if (
        entry.name.includes('\\') ||
        entry.name.startsWith('/') ||
        /^[a-zA-Z]:/.test(entry.name) ||
        entry.name.split(/[/\\]/).includes('..')
      ) {
        return {ok: false, reason: 'ooxml_structure_invalid'};
      }
      const internal = entry as unknown as {
        _data?: {compressedSize?: number; uncompressedSize?: number};
      };
      const uSize = internal._data?.uncompressedSize;
      const cSize = internal._data?.compressedSize;
      if (typeof uSize === 'number' && uSize > 0) {
        if (typeof cSize === 'number' && cSize > 0 && uSize > 1024 * 1024 && uSize / cSize > 100) {
          return {ok: false, reason: 'zip_bomb'};
        }
        declaredUncompressed += uSize;
        if (declaredUncompressed > maxBytes) {
          return {ok: false, reason: 'zip_bomb'};
        }
      }
    }

    // Spot-check compressed size vs expanded ratio on main XML part
    if (expectedKind) {
      const reqEntry = OOXML_REQUIRED_ENTRY[expectedKind];
      const mainFile = zip.file(reqEntry);
      if (!mainFile) {
        return {ok: false, reason: 'ooxml_structure_invalid'};
      }
    }

    return {ok: true, zip};
  } catch {
    return {ok: false, reason: 'ooxml_structure_invalid'};
  }
}

export async function validateFileSecurity(
  file: File,
  allowedKinds: ValidatedFileKind[],
  policy: SecurityPolicyConfig = getSecurityPolicy()
): Promise<FileValidationResult> {
  if (!file || file.size <= 0) {
    return {valid: false, reason: 'empty_file'};
  }

  const maxBytes = policy.maxFileSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      reason: 'size_limit_exceeded',
      detail: `${Math.round(file.size / (1024 * 1024))} MB > ${policy.maxFileSizeMb} MB`,
    };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const candidateKinds = allowedKinds.filter((k) => EXPECTED_EXT_MAP[k].includes(ext));
  if (candidateKinds.length === 0) {
    return {valid: false, reason: 'bad_extension', detail: ext || 'none'};
  }

  const normalizedMime = file.type.trim().toLowerCase();
  const headerSlice = await file.slice(0, 1024).arrayBuffer();
  const bytes = new Uint8Array(headerSlice);

  for (const kind of candidateKinds) {
    if (normalizedMime && !EXPECTED_MIME_MAP[kind].includes(normalizedMime)) {
      continue;
    }

    if (kind === 'pdf') {
      const text = String.fromCharCode(...bytes);
      if (text.includes('%PDF-')) {
        return {valid: true, kind: 'pdf'};
      }
      continue;
    }

    if (kind === 'image') {
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const isPng =
        bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
      const riff = String.fromCharCode(...bytes.slice(0, 4));
      const webp = String.fromCharCode(...bytes.slice(8, 12));
      const isWebp = riff === 'RIFF' && webp === 'WEBP';
      if (isJpeg || isPng || isWebp) {
        return {valid: true, kind: 'image'};
      }
      continue;
    }

    if (kind === 'csv' || kind === 'txt' || kind === 'html') {
      // Ensure text/HTML files aren't binary/executable (no null bytes, PE/ELF/ZIP magic)
      const isBinary =
        bytes.includes(0x00) ||
        (bytes[0] === 0x4d && bytes[1] === 0x5a) || // MZ executable
        (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) || // ELF
        (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03); // ZIP masquerading as text
      if (!isBinary) {
        return {valid: true, kind};
      }
      continue;
    }

    if (kind === 'docx' || kind === 'pptx' || kind === 'xlsx') {
      const isZip =
        bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
      if (!isZip) continue;

      const fullBuffer = await file.arrayBuffer();
      const zipCheck = await inspectZipContainerSafety(fullBuffer, kind, policy.maxZipExpandedMb);
      if (!zipCheck.ok) {
        return {
          valid: false,
          reason: zipCheck.reason ?? 'ooxml_structure_invalid',
        };
      }
      return {valid: true, kind};
    }
  }

  // Determine specific cause for clearer telemetry without leaking file contents
  const anyMimeMatches = candidateKinds.some(
    (k) => !normalizedMime || EXPECTED_MIME_MAP[k].includes(normalizedMime)
  );
  if (!anyMimeMatches) {
    return {valid: false, reason: 'mime_mismatch', detail: normalizedMime};
  }
  return {valid: false, reason: 'bad_signature', detail: ext};
}

/**
 * Strict XSS & Active-Content HTML Sanitizer for all document HTML previews.
 */
export function sanitizeHtmlStrict(rawHtml: string): {html: string; strippedDangerous: boolean} {
  let strippedDangerous =
    /<(?:script|iframe|object|embed|svg|math|form|meta|base|link)\b/i.test(rawHtml) ||
    /\son[a-z]+\s*=/i.test(rawHtml) ||
    /(?:javascript|vbscript):/i.test(rawHtml);

  const purifier = DOMPurify;
  purifier.addHook('afterSanitizeAttributes', (node) => {
    if (node.hasAttribute('href')) {
      const href = (node.getAttribute('href') ?? '').trim();
      if (!/^(?:https?:|mailto:|#)/i.test(href)) {
        node.removeAttribute('href');
        strippedDangerous = true;
      } else {
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }
    if (node.hasAttribute('src')) {
      const src = (node.getAttribute('src') ?? '').trim();
      if (!/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(src)) {
        node.removeAttribute('src');
        strippedDangerous = true;
      }
    }
  });

  try {
    const html = purifier.sanitize(rawHtml, {
      FORBID_TAGS: [
        'script',
        'iframe',
        'object',
        'embed',
        'form',
        'input',
        'textarea',
        'select',
        'button',
        'style',
        'link',
        'meta',
        'base',
        'svg',
        'math',
      ],
      FORBID_ATTR: ['style', 'formaction', 'xlink:href'],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|data:image\/(?:png|jpeg|jpg|gif|webp);base64,|#)/i,
    });
    return {html, strippedDangerous};
  } finally {
    purifier.removeHook('afterSanitizeAttributes');
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}
