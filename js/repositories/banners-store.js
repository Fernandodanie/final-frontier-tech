import { validateCustomActions } from "../banner-actions.js";
import { normalizeGraphicSource } from "../banner-layers.js";
import {
  ACTION_DESTINATIONS,
  CATALOG_VERSION,
  banners as initialBanners,
  fingerprintBanners,
  resolveOriginalArtwork,
} from "../banners.data.js";
import { isSvg } from "../image-media.js";
import { publishableSvg } from "../media/image-optimizer.js";
import { isSceneVideo, normalizeScene, VIDEO_LIBRARY_LIMIT } from "../scene-config.js";
import {
  COMMERCIAL_CATALOG_KEY,
  STORE_BANNERS,
  STORE_MEDIA,
  STORE_SETTINGS,
  compareBanners,
  markCatalogCustomized,
  openDB,
  updateOrders,
  withTransaction,
} from "../storage/idb-client.js";
import { objectUrl, persistentImage, usableBlob } from "../storage/object-url-registry.js";
import { builtinMediaList } from "./media-store.js";

export { ACTION_DESTINATIONS };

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

  if (Array.isArray(copy.graphicLayers) && copy.graphicLayers.length > 0) {
    copy.graphicLayers = copy.graphicLayers.map((layer) => {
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

export async function getAllBanners({ resolveMedia = true, activeOnly = false, dbFactory = openDB } = {}) {
  return withTransaction(
    resolveMedia ? [STORE_BANNERS, STORE_MEDIA] : [STORE_BANNERS],
    "readonly",
    (tx, { setResult }) => {
      const request = tx.objectStore(STORE_BANNERS).getAll();
      const media = resolveMedia ? tx.objectStore(STORE_MEDIA).getAll() : null;
      const resolveWhenReady = () => {
        if (request.readyState !== "done" || (media && media.readyState !== "done")) return;
        let list = (request.result || []).sort(compareBanners);
        if (activeOnly) list = list.filter((b) => b.active === true);
        if (resolveMedia) {
          const library = new Map([...builtinMediaList, ...(media.result || [])].map((item) => [item.id, item]));
          list = list.map((banner) => resolveBannerMedia(banner, library.get(banner.mediaId), library));
        }
        setResult(list);
      };
      request.onsuccess = resolveWhenReady;
      if (media) media.onsuccess = resolveWhenReady;
    },
    { dbFactory, fallbackError: "No se pudieron recuperar los banners." }
  );
}

export async function getActiveBanners(options) {
  return getAllBanners({ ...options, resolveMedia: true, activeOnly: true });
}

export async function getBannerById(id, resolveMedia = true, options = {}) {
  return (await getAllBanners({ ...options, resolveMedia })).find((banner) => banner.id === id) ?? null;
}

export async function saveBanner(banner, { createOnly = false, dbFactory = openDB } = {}) {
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
  if (
    !dataToSave.mediaType &&
    (dataToSave.mediaId ||
      dataToSave.desktopImage ||
      dataToSave.mobileImage ||
      usableBlob(dataToSave.desktopBlob) ||
      usableBlob(dataToSave.mobileBlob))
  ) {
    dataToSave.mediaType = "image";
  }

  if (typeof dataToSave.title === "string" && dataToSave.titleAccent) {
    dataToSave.title = [dataToSave.title, dataToSave.titleAccent];
  }

  return withTransaction(
    [STORE_BANNERS, STORE_MEDIA, STORE_SETTINGS],
    "readwrite",
    (tx, { fail, setResult }) => {
      const store = tx.objectStore(STORE_BANNERS);
      const settingsStore = tx.objectStore(STORE_SETTINGS);
      const request = store.getAll();
      const media = dataToSave.mediaId ? tx.objectStore(STORE_MEDIA).get(dataToSave.mediaId) : null;
      const write = () => {
        if (request.readyState !== "done" || (media && media.readyState !== "done")) return;
        const existing = request.result.find((item) => item.id === dataToSave.id);
        if (createOnly && existing) {
          fail(new Error("Ya existe un banner con ese identificador."));
          return;
        }
        const oldMedia = existing?.mediaId === dataToSave.mediaId ? existing : null;
        if (usableBlob(media?.result?.desktopBlob) && !usableBlob(oldMedia?.desktopBlob)) delete dataToSave.desktopBlob;
        if (usableBlob(media?.result?.tabletBlob) && !usableBlob(oldMedia?.tabletBlob)) delete dataToSave.tabletBlob;
        if (usableBlob(media?.result?.mobileBlob) && !usableBlob(oldMedia?.mobileBlob)) delete dataToSave.mobileBlob;
        if (usableBlob(media?.result?.svgBlob) && !usableBlob(oldMedia?.svgBlob)) delete dataToSave.svgBlob;
        delete dataToSave.svgImage;
        const list = request.result.filter((item) => item.id !== dataToSave.id).sort(compareBanners);
        if (
          dataToSave.videoBlob &&
          list.reduce((bytes, item) => bytes + (item.videoBlob?.size ?? 0), dataToSave.videoBlob.size) > VIDEO_LIBRARY_LIMIT
        ) {
          fail(new Error("Los videos de las escenas alcanzaron el límite de 96 MiB."));
          return;
        }
        const requested = Math.trunc(dataToSave.order);
        const position = requested > 0 ? Math.min(requested - 1, list.length) : list.length;
        dataToSave.order = position + 1;
        list.splice(position, 0, dataToSave);
        updateOrders(store, list);
        store.put(dataToSave);
        markCatalogCustomized(settingsStore);
        setResult(dataToSave);
      };
      request.onsuccess = write;
      if (media) media.onsuccess = write;
    },
    { dbFactory, fallbackError: "No se pudo guardar el banner." }
  );
}

export async function deleteBanner(id, { dbFactory = openDB } = {}) {
  return withTransaction(
    [STORE_BANNERS, STORE_SETTINGS],
    "readwrite",
    (tx) => {
      tx.objectStore(STORE_BANNERS).delete(id);
      markCatalogCustomized(tx.objectStore(STORE_SETTINGS));
    },
    { dbFactory }
  );
}

export async function duplicateBanner(id, options = {}) {
  const original = await getBannerById(id, false, options);
  if (!original) throw new Error(`Banner con ID ${id} no encontrado.`);

  const all = await getAllBanners({ ...options, resolveMedia: false });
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

  await saveBanner(duplicate, options);
  return duplicate;
}

export async function reorderBanners(orderedIds, { dbFactory = openDB } = {}) {
  return withTransaction(
    [STORE_BANNERS, STORE_SETTINGS],
    "readwrite",
    (tx) => {
      const store = tx.objectStore(STORE_BANNERS);
      const settingsStore = tx.objectStore(STORE_SETTINGS);
      const request = store.getAll();
      request.onsuccess = () => {
        const items = request.result || [];
        const itemMap = new Map(items.map((i) => [i.id, i]));
        const ids = new Set([...orderedIds, ...items.sort(compareBanners).map((item) => item.id)]);
        updateOrders(store, [...ids].map((id) => itemMap.get(id)).filter(Boolean));
        markCatalogCustomized(settingsStore);
      };
    },
    { dbFactory }
  );
}

export async function toggleBannerActive(id, activeState, { dbFactory = openDB } = {}) {
  return withTransaction(
    [STORE_BANNERS, STORE_SETTINGS],
    "readwrite",
    (tx) => {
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
    },
    { dbFactory }
  );
}

export async function addCommercialBanners({ dbFactory = openDB } = {}) {
  return withTransaction(
    [STORE_BANNERS, STORE_SETTINGS],
    "readwrite",
    (tx, { setResult }) => {
      const store = tx.objectStore(STORE_BANNERS);
      const settingsStore = tx.objectStore(STORE_SETTINGS);
      const records = store.getAll();
      records.onsuccess = () => {
        const existingIds = new Set(records.result.map((banner) => banner.id));
        let order = records.result.reduce(
          (last, banner) => (Number.isFinite(banner.order) ? Math.max(last, banner.order) : last),
          0
        );
        let added = 0;
        for (const banner of initialBanners) {
          if (existingIds.has(banner.id)) continue;
          store.add({ ...banner, order: ++order });
          added++;
        }
        if (added > 0) markCatalogCustomized(settingsStore);
        setResult(added);
      };
    },
    { dbFactory, fallbackError: "No se pudieron añadir los banners comerciales." }
  );
}

export async function resetToDefaultBanners({ dbFactory = openDB } = {}) {
  return withTransaction(
    [STORE_BANNERS, STORE_SETTINGS],
    "readwrite",
    (tx) => {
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
    },
    { dbFactory }
  );
}
