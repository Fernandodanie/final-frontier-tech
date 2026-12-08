/**
 * Repositorio de Banners, Medios y Configuración con persistencia en IndexedDB.
 * Tech Landing Studio.
 *
 * Características:
 * - Migración no destructiva a versión 2 (almacenes: 'banners', 'media', 'settings').
 * - Preservación absoluta de los banners existentes.
 * - Soporte para optimización automática en el navegador mediante Canvas API (WebP).
 * - Gestión de biblioteca multimedia con comprobación de referencias de uso.
 * - Centralización de configuraciones globales para el carrusel público.
 * - Gestión rigurosa del ciclo de vida de Object URLs.
 */

import {
  banners as initialBanners,
  carouselOptions as initialCarouselOptions,
  ACTION_DESTINATIONS,
  CATALOG_VERSION,
  orbitalMedia,
  resolveOriginalArtwork,
  evaluateCatalogMigration,
  fingerprintBanners,
  normalizeCatalogMeta,
} from "./banners.data.js";
import { decodeImage, encodeCanvas, imageCanvas, isSvg, sanitizeSvg, svgMetricsText } from "./image-media.js";
import { validateCustomActions } from "./banner-actions.js";
import { isSceneVideo, normalizeScene, VIDEO_LIBRARY_LIMIT } from "./scene-config.js";
import { TEAM_KEY, readTeamSetting, sortTeam, teamPhoto, validateTeamMember } from "./team-data.js";
import { normalizeGraphicSource } from "./banner-layers.js";
export { ACTION_DESTINATIONS };

const DB_NAME = "tech_landing_studio_v1";
const DB_VERSION = 2;
const STORE_BANNERS = "banners";
const STORE_MEDIA = "media";
const STORE_SETTINGS = "settings";
const COMMERCIAL_CATALOG_KEY = "fft_commercial_catalog_v1";

// Configuración global predeterminada
export const defaultSettings = {
  autoplay: initialCarouselOptions.autoplay ?? true,
  intervalMs: initialCarouselOptions.intervalMs ?? 10000,
  fadeDurationMs: 1080,
  defaultAnimation: "rise",
  defaultOverlayOpacity: 0.70,
};

// Variantes comerciales y medios de las escenas de demostración.
export const builtinMediaList = [
  ...orbitalMedia,
  ...[1,2,3].map((n)=>({id:`builtin-${n}`,name:["Ingeniería de software","Infraestructura cloud","Automatización"][n-1],desktopImage:`assets/images/scene-${n}.webp`,tabletImage:`assets/images/scene-${n}-tablet.webp`,mobileImage:`assets/images/scene-${n}-mobile.webp`,format:"image/webp",dimensions:"1920 × 1080",sizeText:"Variantes optimizadas",isBuiltin:true})),
];

// Registro en memoria de URLs de objetos creadas para revocación limpia
const activeObjectUrls = new Set();
const urlsByBlob = new WeakMap();
// Serializa inicializaciones concurrentes (p. ej. Promise.all([getActiveBanners(), getSettings()]))
let catalogInitPromise = null;

function markCatalogCustomized(settingsStore) {
  settingsStore.put({
    key: COMMERCIAL_CATALOG_KEY,
    value: {
      version: CATALOG_VERSION,
      customized: true,
      seedSignature: null,
      source: "customized",
      updatedAt: Date.now(),
    },
  });
}

function objectUrl(blob) {
  const cached = urlsByBlob.get(blob);
  if (cached && activeObjectUrls.has(cached)) return cached;
  const url = URL.createObjectURL(blob);
  activeObjectUrls.add(url);
  urlsByBlob.set(blob, url);
  return url;
}

function persistentImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, location.href);
    return url.origin === location.origin && /^https?:$/.test(url.protocol) ? value : "";
  } catch {
    return "";
  }
}

function usableBlob(value) {
  return value instanceof Blob && value.size > 0;
}

function compareBanners(a, b) {
  const order = banner => Number.isFinite(banner.order) && banner.order > 0 ? banner.order : Number.MAX_SAFE_INTEGER;
  return order(a) - order(b) || (a.id < b.id ? -1 : Number(a.id > b.id));
}

function updateOrders(store, items) {
  items.forEach((item, index) => {
    const order = index + 1;
    if (item.order !== order) store.put({ ...item, order });
  });
}

/**
 * Abre y configura la conexión con IndexedDB con soporte para migración no destructiva.
 * @returns {Promise<IDBDatabase>}
 */
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // 1. Almacén de Banners (versión 1)
      if (!db.objectStoreNames.contains(STORE_BANNERS)) {
        const store = db.createObjectStore(STORE_BANNERS, { keyPath: "id" });
        store.createIndex("order", "order", { unique: false });
        store.createIndex("active", "active", { unique: false });

        for (const item of initialBanners) {
          store.add({ ...item });
        }
      }

      // 2. Almacén de Biblioteca Multimedia (versión 2)
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        const mediaStore = db.createObjectStore(STORE_MEDIA, { keyPath: "id" });
        mediaStore.createIndex("createdAt", "createdAt", { unique: false });
      }

      // 3. Almacén de Configuraciones Globales (versión 2)
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };

    request.onsuccess = async () => {
      const db = request.result;
      try {
        await ensureCatalogInitialized(db);
      } catch (error) {
        // Una transacción abortada conserva los datos disponibles para lectura.
        console.warn("No se pudo inicializar el catálogo comercial:", error);
      }
      resolve(db);
    };

    request.onerror = () => reject(request.error);
  });
}

function ensureCatalogInitialized(db) {
  if (!catalogInitPromise) {
    catalogInitPromise = initializeCatalog(db).finally(() => {
      catalogInitPromise = null;
    });
  }
  return catalogInitPromise;
}

function isCatalogCurrent(db) {
  return new Promise((resolve) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readonly");
    const catalog = tx.objectStore(STORE_SETTINGS).get(COMMERCIAL_CATALOG_KEY);
    const total = tx.objectStore(STORE_BANNERS).count();
    tx.oncomplete = () => {
      const meta = normalizeCatalogMeta(catalog.result?.value);
      resolve(meta.version >= CATALOG_VERSION && total.result > 0);
    };
    tx.onabort = () => resolve(false);
    tx.onerror = () => resolve(false);
  });
}

async function initializeCatalog(db) {
  if (await isCatalogCurrent(db)) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settings = tx.objectStore(STORE_SETTINGS);
    const catalog = settings.get(COMMERCIAL_CATALOG_KEY);
    catalog.onsuccess = () => {
      const records = store.getAll();
      records.onsuccess = () => {
        const items = records.result.sort(compareBanners);
        const plan = evaluateCatalogMigration(items, catalog.result?.value);
        if (plan.action === "seed" || plan.action === "migrate") {
          for (const item of items) store.delete(item.id);
          for (const item of initialBanners) store.put({ ...item });
        } else if (plan.action === "preserve" || plan.action === "mark") {
          updateOrders(store, items);
        }
        if (plan.nextMeta) {
          settings.put({
            key: COMMERCIAL_CATALOG_KEY,
            value: { ...plan.nextMeta, updatedAt: Date.now() },
          });
        }
      };
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("No se pudo inicializar el catálogo de banners."));
  });
}

/**
 * Revoca todas las URLs de Blob activas creadas previamente para liberar memoria.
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

/**
 * Resuelve las URLs de imágenes para un banner. Si tiene Blobs, genera Object URLs controladas.
 * @param {object} banner
 * @returns {object} Copia del banner con URLs listas para consumo
 */
export function resolveBannerMedia(banner, libraryItem, libraryMap) {
  if (!banner) return banner;
  const copy = { ...resolveOriginalArtwork(banner) };
  const rawDesktopBlob = usableBlob(copy.desktopBlob) ? copy.desktopBlob : libraryItem?.desktopBlob;
  const rawTabletBlob = usableBlob(copy.tabletBlob) ? copy.tabletBlob : libraryItem?.tabletBlob;
  const rawMobileBlob = usableBlob(copy.mobileBlob) ? copy.mobileBlob : libraryItem?.mobileBlob;
  const rawSvgBlob = usableBlob(copy.svgBlob) ? copy.svgBlob : libraryItem?.svgBlob;
  const hasSvgVariant = usableBlob(rawSvgBlob);
  const svgPublishable = hasSvgVariant && (copy.svgPublishable ?? libraryItem?.svgPublishable) !== false;

  copy.hasSvgVariant = hasSvgVariant;
  copy.svgPublishable = svgPublishable;
  copy.svgBlob = rawSvgBlob ?? null;
  copy.svgImage = hasSvgVariant ? objectUrl(rawSvgBlob) : persistentImage(libraryItem?.svgImage || copy.svgImage);
  copy.isResponsivePackage = Boolean(
    copy.isResponsivePackage ||
      libraryItem?.isResponsivePackage ||
      (rawDesktopBlob && rawMobileBlob && (rawTabletBlob || hasSvgVariant))
  );

  const pref = copy.preferredVariant || "auto";
  const wantsSvg = pref === "svg";
  if (wantsSvg && svgPublishable) {
    copy.activeVariant = "svg";
    copy.svgFallbackActive = false;
    copy.desktopBlob = rawSvgBlob;
    copy.tabletBlob = null;
    copy.mobileBlob = null;
    copy.desktopImage = copy.svgImage;
    copy.tabletImage = copy.svgImage;
    copy.mobileImage = copy.svgImage;
  } else {
    copy.activeVariant = wantsSvg && hasSvgVariant && !svgPublishable ? "webp-fallback" : pref;
    copy.svgFallbackActive = Boolean(wantsSvg && !svgPublishable);

    const deskUrl = usableBlob(rawDesktopBlob)
      ? objectUrl(rawDesktopBlob)
      : persistentImage(libraryItem?.desktopImage) || persistentImage(copy.desktopImage);
    const tabUrl = usableBlob(rawTabletBlob)
      ? objectUrl(rawTabletBlob)
      : persistentImage(libraryItem?.tabletImage) || persistentImage(copy.tabletImage);
    const mobUrl = usableBlob(rawMobileBlob)
      ? objectUrl(rawMobileBlob)
      : persistentImage(libraryItem?.mobileImage) || persistentImage(copy.mobileImage);

    if (pref === "desktop") {
      copy.desktopBlob = rawDesktopBlob ?? null;
      copy.tabletBlob = null;
      copy.mobileBlob = null;
      copy.desktopImage = deskUrl;
      copy.tabletImage = deskUrl;
      copy.mobileImage = deskUrl;
    } else if (pref === "tablet" && (tabUrl || rawTabletBlob)) {
      copy.desktopBlob = rawTabletBlob ?? rawDesktopBlob ?? null;
      copy.tabletBlob = rawTabletBlob ?? null;
      copy.mobileBlob = null;
      copy.desktopImage = tabUrl || deskUrl;
      copy.tabletImage = tabUrl || deskUrl;
      copy.mobileImage = tabUrl || deskUrl;
    } else if (pref === "mobile" && (mobUrl || rawMobileBlob)) {
      copy.desktopBlob = rawMobileBlob ?? rawDesktopBlob ?? null;
      copy.tabletBlob = null;
      copy.mobileBlob = rawMobileBlob ?? null;
      copy.desktopImage = mobUrl || deskUrl;
      copy.tabletImage = mobUrl || deskUrl;
      copy.mobileImage = mobUrl || deskUrl;
    } else {
      copy.desktopBlob = rawDesktopBlob ?? null;
      copy.tabletBlob = rawTabletBlob ?? null;
      copy.mobileBlob = rawMobileBlob ?? null;
      copy.desktopImage = deskUrl;
      copy.tabletImage = tabUrl;
      copy.mobileImage = mobUrl;
    }
  }

  if (libraryItem) {
    copy.desktopWidth = copy.desktopWidth || libraryItem.desktopWidth;
    copy.desktopHeight = copy.desktopHeight || libraryItem.desktopHeight;
    copy.desktopSize = copy.desktopSize || libraryItem.desktopSize;
    copy.tabletWidth = copy.tabletWidth || libraryItem.tabletWidth;
    copy.tabletHeight = copy.tabletHeight || libraryItem.tabletHeight;
    copy.tabletSize = copy.tabletSize || libraryItem.tabletSize;
    copy.mobileWidth = copy.mobileWidth || libraryItem.mobileWidth;
    copy.mobileHeight = copy.mobileHeight || libraryItem.mobileHeight;
    copy.mobileSize = copy.mobileSize || libraryItem.mobileSize;
    copy.svgWidth = copy.svgWidth || libraryItem.svgWidth;
    copy.svgHeight = copy.svgHeight || libraryItem.svgHeight;
    copy.svgSize = copy.svgSize || libraryItem.svgSize;
  }

  // Resolver elementos gráficos adicionales (capas) si existen
  if (Array.isArray(copy.graphicLayers) && copy.graphicLayers.length > 0) {
    copy.graphicLayers = copy.graphicLayers.map(layer => {
      const layerCopy = { ...layer };
      const libLayerItem = layerCopy.mediaId && libraryMap ? libraryMap.get(layerCopy.mediaId) : null;
      const layerBlob = usableBlob(layerCopy.blob)
        ? layerCopy.blob
        : usableBlob(libLayerItem?.desktopBlob)
          ? libLayerItem.desktopBlob
          : null;
      layerCopy.blob = layerBlob;
      layerCopy.src = usableBlob(layerBlob)
        ? objectUrl(layerBlob)
        : normalizeGraphicSource(persistentImage(libLayerItem?.desktopImage)) || normalizeGraphicSource(persistentImage(layerCopy.src));
      return layerCopy;
    });
  }

  if (!copy.mediaType) {
    const hasImageReference =
      copy.desktopImage || copy.mobileImage || copy.mediaId || banner.desktopImage || banner.mobileImage;
    copy.mediaType = hasImageReference ? "image" : "placeholder";
  }

  return copy;
}

// ===========================================================================
// OPERACIONES DE BANNERS
// ===========================================================================

export async function getAllBanners({ resolveMedia = true, activeOnly = false } = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(resolveMedia ? [STORE_BANNERS, STORE_MEDIA] : [STORE_BANNERS], "readonly");
    const request = tx.objectStore(STORE_BANNERS).getAll();
    const media = resolveMedia ? tx.objectStore(STORE_MEDIA).getAll() : null;
    tx.oncomplete = () => {
      db.close();
      let list = (request.result || []).sort(compareBanners);
      if (activeOnly) list = list.filter(b => b.active === true);
      if (resolveMedia) {
        const library = new Map([...builtinMediaList, ...media.result].map(item => [item.id, item]));
        list = list.map(banner => resolveBannerMedia(banner, library.get(banner.mediaId), library));
      }
      resolve(list);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("No se pudieron recuperar los banners."));
    };
  });
}

export async function getActiveBanners() {
  return getAllBanners({ resolveMedia: true, activeOnly: true });
}

export async function getBannerById(id, resolveMedia = true) {
  return (await getAllBanners({ resolveMedia })).find(banner => banner.id === id) ?? null;
}

export async function saveBanner(banner, { createOnly = false } = {}) {
  validateCustomActions(banner);
  const dataToSave = { ...banner };
  if (dataToSave.cinematic) dataToSave.cinematic = normalizeScene(dataToSave.cinematic);
  if (dataToSave.videoBlob != null && !isSceneVideo(dataToSave.videoBlob)) {
    throw new Error("El video debe ser MP4 o WebM y pesar hasta 18 MiB.");
  }
  for (const key of ["desktopBlob", "tabletBlob", "mobileBlob"]) {
    if (usableBlob(dataToSave[key]) && isSvg(dataToSave[key])) {
      dataToSave[key] = (await publishableSvg(dataToSave[key])).blob;
    }
  }
  dataToSave.desktopImage = persistentImage(dataToSave.desktopImage);
  dataToSave.tabletImage = persistentImage(dataToSave.tabletImage);
  dataToSave.mobileImage = persistentImage(dataToSave.mobileImage);
  if (Array.isArray(dataToSave.graphicLayers)) {
    const cleanedLayers = [];
    for (const layer of dataToSave.graphicLayers) {
      const l = { ...layer };
      if (usableBlob(l.blob) && isSvg(l.blob)) {
        l.blob = (await publishableSvg(l.blob)).blob;
      }
      l.src = normalizeGraphicSource(persistentImage(l.src));
      cleanedLayers.push(l);
    }
    dataToSave.graphicLayers = cleanedLayers;
  }
  if (!dataToSave.mediaType && (dataToSave.mediaId || dataToSave.desktopImage || dataToSave.mobileImage ||
      usableBlob(dataToSave.desktopBlob) || usableBlob(dataToSave.mobileBlob))) dataToSave.mediaType = "image";

  if (typeof dataToSave.title === "string" && dataToSave.titleAccent) {
    dataToSave.title = [dataToSave.title, dataToSave.titleAccent];
  }

  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_MEDIA, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settingsStore = tx.objectStore(STORE_SETTINGS);
    const request = store.getAll();
    const media = dataToSave.mediaId ? tx.objectStore(STORE_MEDIA).get(dataToSave.mediaId) : null;
    let saveError;
    const write = () => {
      if (request.readyState !== "done" || (media && media.readyState !== "done")) return;
      const existing = request.result.find(item => item.id === dataToSave.id);
      if (createOnly && existing) {
        saveError = new Error("Ya existe un banner con ese identificador.");
        tx.abort();
        return;
      }
      const oldMedia = existing?.mediaId === dataToSave.mediaId ? existing : null;
      if (usableBlob(media?.result?.desktopBlob) && !usableBlob(oldMedia?.desktopBlob)) delete dataToSave.desktopBlob;
      if (usableBlob(media?.result?.tabletBlob) && !usableBlob(oldMedia?.tabletBlob)) delete dataToSave.tabletBlob;
      if (usableBlob(media?.result?.mobileBlob) && !usableBlob(oldMedia?.mobileBlob)) delete dataToSave.mobileBlob;
      if (usableBlob(media?.result?.svgBlob) && !usableBlob(oldMedia?.svgBlob)) delete dataToSave.svgBlob;
      delete dataToSave.svgImage;
      const list = request.result.filter(item => item.id !== dataToSave.id).sort(compareBanners);
      if (dataToSave.videoBlob && list.reduce((bytes, item) => bytes + (item.videoBlob?.size ?? 0), dataToSave.videoBlob.size) > VIDEO_LIBRARY_LIMIT) {
        saveError = new Error("Los videos de las escenas alcanzaron el límite de 96 MiB.");
        tx.abort();
        return;
      }
      const requested = Math.trunc(dataToSave.order);
      const position = requested > 0 ? Math.min(requested - 1, list.length) : list.length;
      dataToSave.order = position + 1;
      list.splice(position, 0, dataToSave);
      updateOrders(store, list);
      store.put(dataToSave);
      markCatalogCustomized(settingsStore);
    };
    request.onsuccess = write;
    if (media) media.onsuccess = write;

    tx.oncomplete = () => {
      db.close();
      resolve(dataToSave);
    };
    tx.onabort = () => {
      db.close();
      reject(saveError ?? tx.error ?? new Error("No se pudo guardar el banner."));
    };
  });
}

export async function deleteBanner(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    store.delete(id);
    markCatalogCustomized(tx.objectStore(STORE_SETTINGS));

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function duplicateBanner(id) {
  const original = await getBannerById(id, false);
  if (!original) throw new Error(`Banner con ID ${id} no encontrado.`);

  const all = await getAllBanners({ resolveMedia: false });
  const maxOrder = all.reduce((max, b) => Math.max(max, b.order || 0), 0);

  const timestamp = Date.now().toString(36).slice(-4);
  const newId = `${original.id}-copia-${timestamp}`;

  const duplicate = {
    ...original,
    id: newId,
    order: maxOrder + 1,
    active: false,
  };

  if (Array.isArray(original.title)) {
    duplicate.title = [original.title[0] + " (Copia)", original.title[1] || ""];
  } else if (typeof original.title === "string") {
    duplicate.title = original.title + " (Copia)";
  }

  await saveBanner(duplicate);
  return duplicate;
}

export async function reorderBanners(orderedIds) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settingsStore = tx.objectStore(STORE_SETTINGS);
    const request = store.getAll();

    request.onsuccess = () => {
      const items = request.result || [];
      const itemMap = new Map(items.map((i) => [i.id, i]));

      const ids = new Set([...orderedIds, ...items.sort(compareBanners).map(item => item.id)]);
      updateOrders(store, [...ids].map(id => itemMap.get(id)).filter(Boolean));
      markCatalogCustomized(settingsStore);
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function toggleBannerActive(id, activeState) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settingsStore = tx.objectStore(STORE_SETTINGS);
    const request = store.get(id);

    request.onsuccess = () => {
      const item = request.result;
      if (item) {
        item.active = Boolean(activeState);
        store.put(item);
        markCatalogCustomized(settingsStore);
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function addCommercialBanners() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settingsStore = tx.objectStore(STORE_SETTINGS);
    const records = store.getAll();
    let added = 0;
    records.onsuccess = () => {
      const existingIds = new Set(records.result.map(banner => banner.id));
      let order = records.result.reduce((last, banner) =>
        Number.isFinite(banner.order) ? Math.max(last, banner.order) : last, 0);
      for (const banner of initialBanners) {
        if (existingIds.has(banner.id)) continue;
        store.add({ ...banner, order: ++order });
        added++;
      }
      if (added > 0) markCatalogCustomized(settingsStore);
    };
    tx.oncomplete = () => {
      db.close();
      resolve(added);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("No se pudieron añadir los banners comerciales."));
    };
  });
}

export async function resetToDefaultBanners() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BANNERS, STORE_SETTINGS], "readwrite");
    const store = tx.objectStore(STORE_BANNERS);
    const settingsStore = tx.objectStore(STORE_SETTINGS);
    store.clear();

    for (const item of initialBanners) {
      store.put({ ...item });
    }
    settingsStore.put({
      key: COMMERCIAL_CATALOG_KEY,
      value: {
        version: CATALOG_VERSION,
        customized: false,
        seedSignature: fingerprintBanners(initialBanners),
        source: "reset",
        updatedAt: Date.now(),
      },
    });

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// ===========================================================================
// CONFIGURACIÓN GENERAL
// ===========================================================================

export async function getSettings() {
  return { ...defaultSettings, ...await readSetting("global_config") };
}

async function readSetting(key) {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SETTINGS, "readonly");
    const store = tx.objectStore(STORE_SETTINGS);
    const request = store.get(key);

    request.onsuccess = () => {
      resolve(request.result?.value);
    };
    request.onerror = () => resolve(undefined);
    tx.oncomplete = () => db.close();
    tx.onabort = () => {
      db.close();
      resolve(undefined);
    };
  });
}

export async function getTeam() {
  return (await getTeamPresentation()).members;
}

export async function getTeamPresentation() {
  return readTeamSetting(await readSetting(TEAM_KEY));
}

async function saveTeamSetting(update) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, "readwrite");
    const store = tx.objectStore(STORE_SETTINGS);
    const request = store.get(TEAM_KEY);
    let current;
    request.onsuccess = () => {
      current = readTeamSetting(request.result?.value);
      update(current);
      current.members = sortTeam(current.members);
      store.put({ key: TEAM_KEY, value: current.photo ? current : current.members });
    };
    tx.oncomplete = () => {
      db.close();
      resolve(current);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("No se pudo guardar la ficha del equipo."));
    };
  });
}

export async function saveTeamMember(member) {
  const profile = validateTeamMember(member);
  const saved = await saveTeamSetting(({ members }) => {
    const index = members.findIndex(item => item.id === profile.id);
    if (index < 0) members.push(profile);
    else members[index] = profile;
  });
  return saved.members;
}

export async function saveTeamPhoto(photo) {
  if (photo && !teamPhoto(photo)) throw new Error("La fotografía de equipo no es válida.");
  return (await saveTeamSetting(setting => { setting.photo = photo ?? null; })).photo;
}

export async function saveSettings(settings) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, "readwrite");
    const store = tx.objectStore(STORE_SETTINGS);
    store.put({ key: "global_config", value: settings, updatedAt: Date.now() });

    tx.oncomplete = () => {
      db.close();
      resolve(settings);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// ===========================================================================
// BIBLIOTECA MULTIMEDIA
// ===========================================================================

export async function getMediaList() {
  const db = await openDB();
  const storedItems = await new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readonly");
    const store = tx.objectStore(STORE_MEDIA);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
    tx.oncomplete = () => db.close();
  });

  // Resolver Blobs a Object URLs para los ítems almacenados
  const dynamicItems = storedItems.map((item) => {
    const copy = { ...item };
    copy.desktopImage = usableBlob(copy.desktopBlob) ? objectUrl(copy.desktopBlob) : persistentImage(copy.desktopImage);
    copy.tabletImage = usableBlob(copy.tabletBlob) ? objectUrl(copy.tabletBlob) : persistentImage(copy.tabletImage);
    copy.mobileImage = usableBlob(copy.mobileBlob) ? objectUrl(copy.mobileBlob) : persistentImage(copy.mobileImage);
    copy.svgImage = usableBlob(copy.svgBlob) ? objectUrl(copy.svgBlob) : persistentImage(copy.svgImage);
    return copy;
  });

  // Retornar los predeterminados de fábrica más los personalizados
  return [...builtinMediaList, ...dynamicItems];
}

export async function saveMediaItem(mediaItem) {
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
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    const store = tx.objectStore(STORE_MEDIA);
    store.put(stored);

    tx.oncomplete = () => {
      db.close();
      resolve(stored);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("No se pudo guardar el archivo multimedia."));
    };
  });
}

/**
 * Comprueba si un recurso multimedia está siendo utilizado por algún banner.
 * @param {string} mediaId
 * @returns {Promise<Array<string>>} Nombres de banners que usan este recurso
 */
export async function checkMediaUsage(mediaId) {
  const allBanners = await getAllBanners({ resolveMedia: false });
  const usedBy = [];

  for (const b of allBanners) {
    const usedInMain = b.mediaId === mediaId;
    const usedInLayer = Array.isArray(b.graphicLayers) && b.graphicLayers.some(l => l.mediaId === mediaId);
    if (usedInMain || usedInLayer) {
      usedBy.push(Array.isArray(b.title) ? b.title.join(" ") : (b.title || b.id));
    }
  }
  return usedBy;
}

export async function deleteMediaItem(mediaId) {
  if (mediaId.startsWith("builtin-")) {
    throw new Error("No se pueden eliminar las fotografías predeterminadas del sistema.");
  }

  const usage = await checkMediaUsage(mediaId);
  if (usage.length > 0) {
    throw new Error(`Esta imagen está siendo utilizada por ${usage.length} banner(s): «${usage.join("», «")}». No se puede eliminar mientras esté asignada.`);
  }

  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    const store = tx.objectStore(STORE_MEDIA);
    store.delete(mediaId);

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// ===========================================================================
// OPTIMIZACIÓN DE IMÁGENES EN EL NAVEGADOR (CANVAS API + WEBP)
// ===========================================================================

async function publishableSvg(file, options) {
  const svg = await sanitizeSvg(file, options);
  if (!svg.publishable) {
    throw Object.assign(new Error("El SVG es seguro, pero supera el presupuesto de rendimiento del carrusel. " +
      svgMetricsText(svg.metrics)), { code: "svg-publication", svg });
  }
  return svg;
}

export async function prepareLibraryImage(file, strategy) {
  if (!isSvg(file)) return optimizeImageInBrowser(file);
  const svg = strategy === "webp" ? await sanitizeSvg(file) : await publishableSvg(file, { optimize: strategy === "optimize" });
  const image = await decodeImage(svg.blob);
  const baseName = (file.name || "imagen.svg").replace(/\.svg$/i, "");
  const original = strategy ? { originalSvg: file, originalSvgName: file.name || baseName + ".svg" } : {};
  if (strategy === "webp") {
    const desktop = imageCanvas(image, 1920);
    const desktopBlob = await encodeCanvas(desktop, "image/webp", .94);
    const mobile = imageCanvas(image, 1280);
    const mobileBlob = await encodeCanvas(mobile, "image/webp", .9);
    return {
      ...original,
      name: baseName + ".webp",
      format: desktopBlob.type,
      desktopBlob,
      desktopWidth: desktop.width,
      desktopHeight: desktop.height,
      desktopSize: desktopBlob.size,
      mobileBlob,
      mobileWidth: mobile.width,
      mobileHeight: mobile.height,
      mobileSize: mobileBlob.size,
    };
  }
  return {
    ...original,
    name: strategy === "optimize" ? baseName + "-optimizado.svg" : file.name,
    format: svg.blob.type,
    desktopBlob: svg.blob,
    desktopWidth: image.naturalWidth,
    desktopHeight: image.naturalHeight,
    desktopSize: svg.blob.size,
    complexityWarning: svg.warning,
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar o decodificar la imagen."));
    img.src = src;
  });
}

function renderCanvasToWebp(img, width, height, quality) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: false });
    if (!ctx) return reject(new Error("No se pudo inicializar el contexto 2D de Canvas."));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Fallo al exportar Canvas a formato WebP."));
      resolve(blob);
    }, "image/webp", quality);
  });
}

/**
 * Optimiza una imagen directamente en el navegador generando versiones de escritorio y móvil en WebP.
 * @param {File|Blob} file
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function optimizeImageInBrowser(
  file,
  { desktopQuality = 0.88, tabletQuality = 0.86, mobileQuality = 0.85 } = {}
) {
  const validTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!validTypes.includes(file.type)) {
    throw new Error("Formato no compatible. Por favor suba una imagen PNG, JPG o WebP.");
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error("El archivo excede el tamaño máximo permitido de 20 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  let img;
  try {
    img = await loadImage(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  if (!origW || !origH) {
    throw new Error("Dimensiones de imagen no válidas.");
  }

  const longest = Math.max(origW, origH);

  // 1. Escritorio (lado mayor máximo 1920 px sin ampliar)
  const deskScale = Math.min(1.0, 1920 / longest);
  const deskW = Math.max(1, Math.round(origW * deskScale));
  const deskH = Math.max(1, Math.round(origH * deskScale));
  const desktopBlob = await renderCanvasToWebp(img, deskW, deskH, desktopQuality);

  // 2. Tablet (lado mayor máximo 1280 px sin ampliar)
  const tabScale = Math.min(1.0, 1280 / longest);
  const tabW = Math.max(1, Math.round(origW * tabScale));
  const tabH = Math.max(1, Math.round(origH * tabScale));
  const tabletBlob = await renderCanvasToWebp(img, tabW, tabH, tabletQuality);

  // 3. Móvil (lado mayor máximo 1080 px sin ampliar)
  const mobScale = Math.min(1.0, 1080 / longest);
  const mobW = Math.max(1, Math.round(origW * mobScale));
  const mobH = Math.max(1, Math.round(origH * mobScale));
  const mobileBlob = await renderCanvasToWebp(img, mobW, mobH, mobileQuality);

  const baseStem = (file.name || "imagen").replace(/\.[^/.]+$/, "");
  const cleanName = baseStem + ".webp";

  return {
    name: cleanName,
    packageTitle: baseStem,
    isResponsivePackage: true,
    format: "image/webp",
    origWidth: origW,
    origHeight: origH,
    origSize: file.size,
    desktopBlob,
    desktopName: `${baseStem}.webp`,
    desktopWidth: deskW,
    desktopHeight: deskH,
    desktopSize: desktopBlob.size,
    tabletBlob,
    tabletName: `${baseStem}-tablet.webp`,
    tabletWidth: tabW,
    tabletHeight: tabH,
    tabletSize: tabletBlob.size,
    mobileBlob,
    mobileName: `${baseStem}-mobile.webp`,
    mobileWidth: mobW,
    mobileHeight: mobH,
    mobileSize: mobileBlob.size,
  };
}
