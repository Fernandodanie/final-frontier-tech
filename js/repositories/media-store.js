import { orbitalMedia } from "../banners.data.js";
import { isSvg, sanitizeSvg } from "../image-media.js";
import { publishableSvg } from "../media/image-optimizer.js";
import { compareBanners, openDB, STORE_BANNERS, STORE_MEDIA, withTransaction } from "../storage/idb-client.js";
import { objectUrl, persistentImage, usableBlob } from "../storage/object-url-registry.js";

/**
 * Variantes comerciales y medios de las escenas de demostración integradas.
 */
export const builtinMediaList = [
  ...orbitalMedia,
  ...[1, 2, 3].map((n) => ({
    id: `builtin-${n}`,
    name: ["Ingeniería de software", "Infraestructura cloud", "Automatización"][n - 1],
    desktopImage: `assets/images/scene-${n}.webp`,
    tabletImage: `assets/images/scene-${n}-tablet.webp`,
    mobileImage: `assets/images/scene-${n}-mobile.webp`,
    format: "image/webp",
    dimensions: "1920 × 1080",
    sizeText: "Variantes optimizadas",
    isBuiltin: true,
  })),
];

export async function getMediaList({ dbFactory = openDB } = {}) {
  const db = await dbFactory();
  const storedItems = await new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readonly");
    const store = tx.objectStore(STORE_MEDIA);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
    tx.oncomplete = () => db.close();
  });

  const dynamicItems = storedItems.map((item) => {
    const copy = { ...item };
    copy.desktopImage = usableBlob(copy.desktopBlob) ? objectUrl(copy.desktopBlob) : persistentImage(copy.desktopImage);
    copy.tabletImage = usableBlob(copy.tabletBlob) ? objectUrl(copy.tabletBlob) : persistentImage(copy.tabletImage);
    copy.mobileImage = usableBlob(copy.mobileBlob) ? objectUrl(copy.mobileBlob) : persistentImage(copy.mobileImage);
    copy.svgImage = usableBlob(copy.svgBlob) ? objectUrl(copy.svgBlob) : persistentImage(copy.svgImage);
    return copy;
  });

  return [...builtinMediaList, ...dynamicItems];
}

export async function saveMediaItem(mediaItem, { dbFactory = openDB } = {}) {
  const stored = {
    ...mediaItem,
    desktopImage: persistentImage(mediaItem.desktopImage),
    tabletImage: persistentImage(mediaItem.tabletImage),
    mobileImage: persistentImage(mediaItem.mobileImage),
    svgImage: persistentImage(mediaItem.svgImage),
  };
  for (const key of ["desktopBlob", "tabletBlob", "mobileBlob"]) {
    if (usableBlob(stored[key]) && isSvg(stored[key])) {
      const svg = await publishableSvg(stored[key]);
      stored[key] = svg.blob;
      stored.complexityWarning ||= svg.warning;
    }
  }
  if (usableBlob(stored.svgBlob)) {
    const svg = await sanitizeSvg(stored.svgBlob);
    stored.svgBlob = svg.blob;
    stored.svgPublishable = svg.publishable;
    stored.svgWarning = svg.warning;
    stored.svgMetrics = svg.metrics;
    stored.complexityWarning ||= svg.warning || !svg.publishable;
  }
  if (usableBlob(stored.originalSvg)) await sanitizeSvg(stored.originalSvg);

  return withTransaction(
    STORE_MEDIA,
    "readwrite",
    (tx, { setResult }) => {
      tx.objectStore(STORE_MEDIA).put(stored);
      setResult(stored);
    },
    { dbFactory, fallbackError: "No se pudo guardar el archivo multimedia." }
  );
}

/**
 * Comprueba si un recurso multimedia está siendo utilizado por algún banner.
 * @param {string} mediaId
 * @returns {Promise<Array<string>>} Nombres de banners que usan este recurso
 */
export async function checkMediaUsage(mediaId, { dbFactory = openDB } = {}) {
  const allBanners = await withTransaction(
    [STORE_BANNERS],
    "readonly",
    (tx, { setResult }) => {
      const request = tx.objectStore(STORE_BANNERS).getAll();
      request.onsuccess = () => {
        setResult((request.result || []).sort(compareBanners));
      };
    },
    { dbFactory, fallbackError: "No se pudieron comprobar las referencias del recurso." }
  );

  const usedBy = [];
  for (const b of allBanners) {
    const usedInMain = b.mediaId === mediaId;
    const usedInLayer = Array.isArray(b.graphicLayers) && b.graphicLayers.some((l) => l.mediaId === mediaId);
    if (usedInMain || usedInLayer) {
      usedBy.push(Array.isArray(b.title) ? b.title.join(" ") : (b.title || b.id));
    }
  }
  return usedBy;
}

export async function deleteMediaItem(mediaId, { dbFactory = openDB } = {}) {
  if (mediaId.startsWith("builtin-")) {
    throw new Error("No se pueden eliminar las fotografías predeterminadas del sistema.");
  }

  const usage = await checkMediaUsage(mediaId, { dbFactory });
  if (usage.length > 0) {
    throw new Error(
      `Esta imagen está siendo utilizada por ${usage.length} banner(s): «${usage.join("», «")}». No se puede eliminar mientras esté asignada.`
    );
  }

  return withTransaction(
    STORE_MEDIA,
    "readwrite",
    (tx) => {
      tx.objectStore(STORE_MEDIA).delete(mediaId);
    },
    { dbFactory }
  );
}
