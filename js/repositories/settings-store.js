import { carouselOptions as initialCarouselOptions } from "../banners.data.js";
import { openDB, STORE_SETTINGS, withTransaction } from "../storage/idb-client.js";
import { TEAM_KEY, readTeamSetting, sortTeam, teamPhoto, validateTeamMember } from "../team-data.js";

export const defaultSettings = {
  autoplay: initialCarouselOptions.autoplay ?? true,
  intervalMs: initialCarouselOptions.intervalMs ?? 10000,
  fadeDurationMs: 1080,
  defaultAnimation: "rise",
  defaultOverlayOpacity: 0.70,
};

async function readSetting(key, { dbFactory = openDB } = {}) {
  const db = await dbFactory();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SETTINGS, "readonly");
    const store = tx.objectStore(STORE_SETTINGS);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result?.value);
    request.onerror = () => resolve(undefined);
    tx.oncomplete = () => db.close();
    tx.onabort = () => {
      db.close();
      resolve(undefined);
    };
  });
}

export async function getSettings(options) {
  return { ...defaultSettings, ...(await readSetting("global_config", options)) };
}

export async function saveSettings(settings, { dbFactory = openDB } = {}) {
  return withTransaction(
    STORE_SETTINGS,
    "readwrite",
    (tx, { setResult }) => {
      tx.objectStore(STORE_SETTINGS).put({ key: "global_config", value: settings, updatedAt: Date.now() });
      setResult(settings);
    },
    { dbFactory }
  );
}

export async function getTeam(options) {
  return (await getTeamPresentation(options)).members;
}

export async function getTeamPresentation(options) {
  return readTeamSetting(await readSetting(TEAM_KEY, options));
}

async function saveTeamSetting(update, { dbFactory = openDB } = {}) {
  return withTransaction(
    STORE_SETTINGS,
    "readwrite",
    (tx, { setResult }) => {
      const store = tx.objectStore(STORE_SETTINGS);
      const request = store.get(TEAM_KEY);
      request.onsuccess = () => {
        const current = readTeamSetting(request.result?.value);
        update(current);
        current.members = sortTeam(current.members);
        store.put({ key: TEAM_KEY, value: current.photo ? current : current.members });
        setResult(current);
      };
    },
    { dbFactory, fallbackError: "No se pudo guardar la ficha del equipo." }
  );
}

export async function saveTeamMember(member, options) {
  const profile = validateTeamMember(member);
  const saved = await saveTeamSetting(({ members }) => {
    const index = members.findIndex((item) => item.id === profile.id);
    if (index < 0) members.push(profile);
    else members[index] = profile;
  }, options);
  return saved.members;
}

export async function saveTeamPhoto(photo, options) {
  if (photo && !teamPhoto(photo)) throw new Error("La fotografía de equipo no es válida.");
  return (await saveTeamSetting((setting) => { setting.photo = photo ?? null; }, options)).photo;
}
