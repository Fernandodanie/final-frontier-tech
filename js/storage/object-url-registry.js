/**
 * Registro centralizado del ciclo de vida de Object URLs y validación básica de Blobs/URLs persistentes.
 */

const activeObjectUrls = new Set();
const urlsByBlob = new WeakMap();

export function objectUrl(blob) {
  const cached = urlsByBlob.get(blob);
  if (cached && activeObjectUrls.has(cached)) return cached;
  const url = URL.createObjectURL(blob);
  activeObjectUrls.add(url);
  urlsByBlob.set(blob, url);
  return url;
}

export function persistentImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const base = globalThis.location?.href ?? "http://localhost/";
    const url = new URL(value, base);
    return url.origin === new URL(base).origin && /^https?:$/.test(url.protocol) ? value : "";
  } catch {
    return "";
  }
}

export function usableBlob(value) {
  return value instanceof Blob && value.size > 0;
}

/**
 * Revoca las URLs de Blob activas que ya no están en uso para liberar memoria.
 */
export function revokeUnusedMediaUrls(inUse) {
  for (const url of activeObjectUrls) {
    if (inUse.has(url)) continue;
    URL.revokeObjectURL(url);
    activeObjectUrls.delete(url);
  }
}

export function revokeAllMediaUrls() {
  revokeUnusedMediaUrls(new Set());
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", event => {
    if (!event.persisted) revokeAllMediaUrls();
  });
}
