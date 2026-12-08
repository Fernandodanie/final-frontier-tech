import {
  banners as initialBanners,
  CATALOG_VERSION,
  evaluateCatalogMigration,
  normalizeCatalogMeta,
} from "../banners.data.js";

export const DB_NAME = "tech_landing_studio_v1";
export const DB_VERSION = 2;
export const STORE_BANNERS = "banners";
export const STORE_MEDIA = "media";
export const STORE_SETTINGS = "settings";
export const COMMERCIAL_CATALOG_KEY = "fft_commercial_catalog_v1";

// Serializa inicializaciones concurrentes (p. ej. Promise.all([getActiveBanners(), getSettings()]))
let catalogInitPromise = null;

export function compareBanners(a, b) {
  const order = banner => Number.isFinite(banner.order) && banner.order > 0 ? banner.order : Number.MAX_SAFE_INTEGER;
  return order(a) - order(b) || (a.id < b.id ? -1 : Number(a.id > b.id));
}

export function updateOrders(store, items) {
  items.forEach((item, index) => {
    const order = index + 1;
    if (item.order !== order) store.put({ ...item, order });
  });
}

export function markCatalogCustomized(settingsStore) {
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

function ensureCatalogInitialized(db) {
  if (!catalogInitPromise) {
    catalogInitPromise = initializeCatalog(db).finally(() => {
      catalogInitPromise = null;
    });
  }
  return catalogInitPromise;
}

/**
 * Abre y configura la conexión con IndexedDB con soporte para migración no destructiva.
 * Permite inyectar una fábrica IndexedDB personalizada en pruebas unitarias.
 * @param {IDBFactory} [idbFactory]
 * @returns {Promise<IDBDatabase>}
 */
export function openDB(idbFactory = globalThis.indexedDB) {
  if (!idbFactory) {
    return Promise.reject(new Error("IndexedDB no está disponible en este entorno."));
  }
  return new Promise((resolve, reject) => {
    const request = idbFactory.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_BANNERS)) {
        const store = db.createObjectStore(STORE_BANNERS, { keyPath: "id" });
        store.createIndex("order", "order", { unique: false });
        store.createIndex("active", "active", { unique: false });

        for (const item of initialBanners) {
          store.add({ ...item });
        }
      }

      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        const mediaStore = db.createObjectStore(STORE_MEDIA, { keyPath: "id" });
        mediaStore.createIndex("createdAt", "createdAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };

    request.onsuccess = async () => {
      const db = request.result;
      try {
        await ensureCatalogInitialized(db);
      } catch (error) {
        console.warn("No se pudo inicializar el catálogo comercial:", error);
      }
      resolve(db);
    };

    request.onerror = () => reject(request.error);
  });
}

/**
 * Ejecuta una operación transaccional sobre los almacenes indicados y cierra la conexión al terminar.
 */
export async function withTransaction(storeNames, mode, executor, { dbFactory = openDB, fallbackError = null } = {}) {
  const db = await dbFactory();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    let customError = null;
    let settledResult;

    const resultPromise = Promise.resolve(
      executor(tx, {
        fail(error) {
          customError = error;
          tx.abort();
        },
        setResult(value) {
          settledResult = value;
        },
      })
    );

    tx.oncomplete = async () => {
      db.close();
      try {
        const execResult = await resultPromise;
        resolve(settledResult !== undefined ? settledResult : execResult);
      } catch (error) {
        reject(error);
      }
    };
    const handleAbort = () => {
      db.close();
      reject(customError ?? tx.error ?? (fallbackError ? new Error(fallbackError) : new Error("Transacción cancelada.")));
    };
    tx.onabort = handleAbort;
    tx.onerror = handleAbort;
  });
}
