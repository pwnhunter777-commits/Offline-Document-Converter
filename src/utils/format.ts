import {createTrackedObjectUrl, revokeTrackedObjectUrl} from '../services/resourceManager';
import {
  sanitizeFilename,
  validateFileSecurity,
  type ValidatedFileKind,
} from '../services/security';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 100 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

export function formatDateTime(ts: number, locale: 'en' | 'ta'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'ta' ? 'ta-IN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export const formatDate = formatDateTime;

export function downloadBlob(blob: Blob | null | undefined, filename: string): boolean {
  if (!blob || blob.size === 0 || typeof document === 'undefined') {
    return false;
  }
  const safeName = sanitizeFilename(filename, 'download');
  let url = '';
  let anchor: HTMLAnchorElement | null = null;
  try {
    url = createTrackedObjectUrl(blob, safeName);
    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = safeName;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    const cleanupUrl = url;
    const cleanupAnchor = anchor;
    setTimeout(() => {
      revokeTrackedObjectUrl(cleanupUrl);
      cleanupAnchor.remove();
    }, 15000);
    return true;
  } catch {
    if (anchor) anchor.remove();
    if (url) revokeTrackedObjectUrl(url);
    return false;
  }
}

export function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

/**
 * Parse page range strings like "1-5, 6-10, 2, 4, 6"
 * Returns array of page arrays (1-indexed), or null if invalid.
 */
export function parsePageRangeGroups(input: string, maxPage: number): number[][] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  const groups: number[][] = [];
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const page = Number(part);
      if (page < 1 || page > maxPage) return null;
      groups.push([page]);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (start < 1 || end < 1 || start > maxPage || end > maxPage || start > end) {
        return null;
      }
      const range: number[] = [];
      for (let i = start; i <= end; i++) {
        range.push(i);
      }
      groups.push(range);
    } else {
      return null;
    }
  }
  return groups;
}

/**
 * Parse flat unique sorted page list from input string like "1, 3-5, 8"
 */
export function parseFlatPages(input: string, maxPage: number): number[] | null {
  const groups = parsePageRangeGroups(input, maxPage);
  if (!groups) return null;
  const set = new Set<number>();
  for (const group of groups) {
    for (const p of group) set.add(p);
  }
  return Array.from(set).sort((a, b) => a - b);
}

/**
 * Magic-byte + MIME + extension + container verification for local security & validation
 */
export async function verifyFileSignature(
  file: File,
  expected: ValidatedFileKind
): Promise<boolean> {
  const res = await validateFileSecurity(file, [expected]);
  return res.valid;
}

export async function detectValidFileKind(
  file: File
): Promise<ValidatedFileKind | null> {
  if (file.size === 0) return null;
  const res = await validateFileSecurity(file, ['pdf', 'image', 'docx', 'pptx', 'xlsx', 'csv']);
  return res.valid ? (res.kind ?? null) : null;
}
