/**
 * Centralized lifecycle tracker for Blob Object URLs and temporary studio buffers.
 * Ensures every created URL is revoked cleanly on tool reset, unmount, or auto-cleanup.
 */

interface TrackedUrl {
  url: string;
  createdAt: number;
  label?: string;
}

const activeUrls = new Map<string, TrackedUrl>();

export function createTrackedObjectUrl(blob: Blob, label?: string): string {
  const url = URL.createObjectURL(blob);
  activeUrls.set(url, {url, createdAt: Date.now(), label});
  return url;
}

export function revokeTrackedObjectUrl(url: string | null | undefined): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke errors on invalid/non-blob URLs
  }
  activeUrls.delete(url);
}

export function revokeExpiredObjectUrls(maxAgeMs: number): number {
  const now = Date.now();
  let count = 0;
  for (const [url, entry] of activeUrls.entries()) {
    if (now - entry.createdAt >= maxAgeMs) {
      revokeTrackedObjectUrl(url);
      count++;
    }
  }
  return count;
}

export function revokeAllTrackedObjectUrls(): number {
  const count = activeUrls.size;
  for (const url of Array.from(activeUrls.keys())) {
    revokeTrackedObjectUrl(url);
  }
  return count;
}

export function getTrackedObjectUrlCount(): number {
  return activeUrls.size;
}
