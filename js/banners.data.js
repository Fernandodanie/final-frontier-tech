import { applyScenePreset, demoScene, normalizeScene } from './scene-config.js';
import { COMMERCIAL_SERVICES, serviceContactHref } from './commercial-services.js';

export const CATALOG_VERSION = 2;
export const carouselOptions = { autoplay: true, intervalMs: 9000 };
export const ACTION_DESTINATIONS = {
 none:{id:'none',label:'Sin botón',defaultText:'',url:'',upcoming:false,locked:false,description:'Sin llamada a la acción.'},
 contacto:{id:'contacto',label:'Contacto',defaultText:'Hablemos de tu proyecto',url:'#contacto',upcoming:false,locked:false,description:'Ir al formulario de contacto.'},
 soluciones:{id:'soluciones',label:'Soluciones',defaultText:'Explorar soluciones',url:'#soluciones',upcoming:false,locked:false,description:'Ir a los servicios de software.'},
 infraestructura:{id:'infraestructura',label:'Infraestructura',defaultText:'Conocer infraestructura',url:'#infraestructura',upcoming:false,locked:false,description:'Ir a los servicios de infraestructura.'},
 proceso:{id:'proceso',label:'Proceso',defaultText:'Cómo trabajamos',url:'#proceso',upcoming:false,locked:false,description:'Ir al proceso de trabajo.'}
};
const seeds = [
 ['software','01 / Ingeniería de software',['De la idea','al sistema real.'],'Creamos software a medida que convierte procesos complejos en experiencias digitales claras, útiles y preparadas para crecer.','contacto','Hablemos de tu proyecto'],
 ['infraestructura','02 / Infraestructura digital',['Tu plataforma.','Lista para crecer.'],'Diseñamos y desplegamos aplicaciones sobre infraestructura VPS, con una estrategia de operación, seguridad y evolución adaptada a cada proyecto.','infraestructura','Explorar infraestructura'],
 ['automatizacion','03 / Automatización',['Menos tareas.','Más posibilidades.'],'Conectamos tus herramientas, automatizamos flujos de trabajo y transformamos datos en decisiones que aportan valor.','soluciones','Descubrir soluciones']
];
const originalBanners = seeds.map(([id,category,title,description,buttonDestination,buttonText],i)=>({id,category,title,description,buttonDestination,buttonText,buttonUrl:ACTION_DESTINATIONS[buttonDestination].url,buttonUpcoming:false,buttonLocked:false,secondaryButton:null,mediaType:'image',desktopImage:`assets/images/scene-${i+1}.webp`,tabletImage:`assets/images/scene-${i+1}-tablet.webp`,mobileImage:`assets/images/scene-${i+1}-mobile.webp`,videoUrl:'',alignment:'left',contentPosition:'center',focalPosition:'50% 50%',mobileFocalPosition:'50% 50%',overlayDirection:'to right',overlayOpacity:.58,overlaySpread:.52,photoMotion:'zoom-in',animation:'rise',order:i+1,active:true,placeholderTheme:'identity',cinematic:demoScene(id)}));

const availableArtwork = [
  ...seeds.map(([id, category]) => [id, category.slice(5)]),
  ['colegios', 'Incidencias para colegios'],
  ['barrios', 'Incidencias para barrios'],
  ['ventas', 'Venta automatizada por redes sociales'],
  ['capacitacion', 'Capacitación empresarial en IA'],
];

export const orbitalMedia = availableArtwork.map(([id, name]) => {
  const path = 'assets/images/orbital-' + id;
  return {
    id: 'builtin-orbital-' + id, name: 'Orbital · ' + name,
    desktopImage: path + '.webp', tabletImage: path + '-tablet.webp', mobileImage: path + '-mobile.webp',
    format: 'image/webp', dimensions: '1600 × 900', sizeText: 'Variantes optimizadas', isBuiltin: true,
  };
});

function withOrbitalImages(banner, { desktopImage, tabletImage, mobileImage }) {
  return { ...banner, desktopImage, tabletImage, mobileImage };
}

function sameSeed(value, expected) {
  if (value === expected) return true;
  if (!value || !expected || typeof value !== 'object' || typeof expected !== 'object' ||
      Object.getPrototypeOf(value) !== Object.getPrototypeOf(expected)) return false;
  const keys = Object.keys(expected);
  return Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key) && sameSeed(value[key], expected[key]));
}

export function resolveOriginalArtwork(banner) {
  const index = originalBanners.findIndex(seed => seed.id === banner?.id);
  if (index < 0 || !sameSeed(banner, originalBanners[index])) return banner;
  return withOrbitalImages(banner, orbitalMedia[index]);
}

export const demonstrationBanners = originalBanners.map((banner, index) => withOrbitalImages(banner, orbitalMedia[index]));

const scenePresets = { colegios: 'blueprint', barrios: 'aurora', 'capacitacion-ia': 'pure' };

export const banners = COMMERCIAL_SERVICES.map((service, index) => {
  const artwork = orbitalMedia.find(item => item.id === 'builtin-orbital-' + service.artwork);
  const preset = scenePresets[service.id];
  return withOrbitalImages({
    ...demonstrationBanners[0],
    id: 'fft-' + service.id,
    order: index + 1,
    category: service.category,
    title: service.title,
    description: [service.description, service.upcoming].filter(Boolean).join('\n'),
    buttonDestination: 'custom',
    buttonText: service.action,
    buttonUrl: serviceContactHref(service.id),
    secondaryButton: service.secondary ? { destination: 'custom', ...service.secondary, style: 'outline' } : null,
    overlayOpacity: .68,
    cinematic: preset ? applyScenePreset(null, preset) : demoScene(service.demonstration ?? service.artwork),
  }, artwork);
});

const LEGACY_SEED_KEYS = new Set([
  ...Object.keys(originalBanners[0]),
  'subtitle', 'titleAccent', 'tabletFocalPosition', 'graphicLayers',
  'mediaId', 'desktopBlob', 'tabletBlob', 'mobileBlob', 'svgBlob', 'videoBlob', 'videoName',
  'preferredVariant', 'svgPublishable', 'isResponsivePackage', 'hasSvgVariant', 'activeVariant', 'svgFallbackActive',
]);
const LEGACY_OVERLAY_OPACITIES = new Set([.58, .68, .7]);
const BLOB_KEYS = ['desktopBlob', 'tabletBlob', 'mobileBlob', 'svgBlob', 'videoBlob'];

const stripDotSlash = value => typeof value === 'string' ? value.trim().replace(/^(?:\.\/|\/)/, '') : '';

function matchesFactoryImage(actual, originalPath, orbitalPath, required) {
  if (actual === undefined || actual === null || actual === '') return !required;
  const normalized = stripDotSlash(actual);
  return normalized === originalPath || normalized === orbitalPath;
}

function matchesLegacyFactorySeed(banner, index) {
  if (!banner || typeof banner !== 'object' || Array.isArray(banner)) return false;
  if (!Object.keys(banner).every(key => LEGACY_SEED_KEYS.has(key))) return false;
  const orig = originalBanners[index];
  const demo = demonstrationBanners[index];

  if (banner.id !== orig.id || banner.order !== index + 1 || banner.active !== true) return false;
  if ((banner.category ?? banner.subtitle) !== orig.category) return false;
  if (banner.category !== undefined && banner.category !== orig.category) return false;

  const titleMatches = Array.isArray(banner.title)
    ? sameSeed(banner.title, orig.title) && !banner.titleAccent
    : typeof banner.title === 'string' && banner.title === orig.title[0] && banner.titleAccent === orig.title[1];
  if (!titleMatches || banner.description !== orig.description) return false;

  if (banner.buttonText !== orig.buttonText) return false;
  if (banner.buttonDestination !== undefined && banner.buttonDestination !== orig.buttonDestination) return false;
  if (banner.buttonUrl !== undefined && banner.buttonUrl !== orig.buttonUrl) return false;
  if (banner.buttonDestination === undefined && banner.buttonUrl === undefined) return false;
  if (banner.buttonUpcoming !== undefined && banner.buttonUpcoming !== false) return false;
  if (banner.buttonLocked !== undefined && banner.buttonLocked !== false) return false;
  if (banner.secondaryButton !== undefined && banner.secondaryButton !== null) return false;

  if (banner.mediaId || banner.videoUrl || banner.videoName) return false;
  if (BLOB_KEYS.some(key => Boolean(banner[key]))) return false;
  if (banner.graphicLayers !== undefined && (!Array.isArray(banner.graphicLayers) || banner.graphicLayers.length > 0)) return false;
  if (banner.mediaType !== undefined && banner.mediaType !== 'image') return false;
  if (banner.preferredVariant !== undefined && banner.preferredVariant !== '' && banner.preferredVariant !== 'auto') return false;

  if (!matchesFactoryImage(banner.desktopImage, orig.desktopImage, demo.desktopImage, true)) return false;
  if (!matchesFactoryImage(banner.tabletImage, orig.tabletImage, demo.tabletImage, false)) return false;
  if (!matchesFactoryImage(banner.mobileImage, orig.mobileImage, demo.mobileImage, false)) return false;

  if (banner.alignment !== undefined && banner.alignment !== orig.alignment) return false;
  if (banner.contentPosition !== undefined && banner.contentPosition !== orig.contentPosition) return false;
  if (banner.focalPosition !== undefined && banner.focalPosition !== orig.focalPosition) return false;
  if (banner.tabletFocalPosition !== undefined && banner.tabletFocalPosition !== '50% 50%') return false;
  if (banner.mobileFocalPosition !== undefined && banner.mobileFocalPosition !== orig.mobileFocalPosition) return false;
  if (banner.overlayDirection !== undefined && banner.overlayDirection !== orig.overlayDirection) return false;
  if (banner.overlayOpacity !== undefined && !LEGACY_OVERLAY_OPACITIES.has(banner.overlayOpacity)) return false;
  if (banner.overlaySpread !== undefined && banner.overlaySpread !== orig.overlaySpread) return false;
  if (banner.photoMotion !== undefined && banner.photoMotion !== orig.photoMotion) return false;
  if (banner.animation !== undefined && banner.animation !== orig.animation) return false;
  if (banner.placeholderTheme !== undefined && banner.placeholderTheme !== orig.placeholderTheme) return false;

  if (banner.cinematic !== undefined && banner.cinematic !== null) {
    if (typeof banner.cinematic !== 'object' || Array.isArray(banner.cinematic)) return false;
    if (!sameSeed(banner.cinematic, orig.cinematic) && !sameSeed(normalizeScene(banner.cinematic), orig.cinematic)) {
      return false;
    }
  }
  return true;
}

export function isUntouchedDemonstration(items) {
  return Array.isArray(items) && items.length === originalBanners.length && items.every((banner, index) =>
    sameSeed(banner, originalBanners[index]) ||
    sameSeed(banner, demonstrationBanners[index]) ||
    matchesLegacyFactorySeed(banner, index)
  );
}

function canonicalValue(value) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return { $blob: true, size: value.size, type: value.type };
  }
  if (Array.isArray(value)) return value.map(canonicalValue);
  const sorted = {};
  for (const key of Object.keys(value).sort()) {
    if (value[key] !== undefined) sorted[key] = canonicalValue(value[key]);
  }
  return sorted;
}

export function fingerprintBanners(items) {
  const input = JSON.stringify(Array.isArray(items) ? items.map(canonicalValue) : []);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ code, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
}

export function normalizeCatalogMeta(raw) {
  if (raw === true) return { version: 1, customized: false, seedSignature: null };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { version: 0, customized: false, seedSignature: null };
  }
  return {
    version: Number.isFinite(raw.version) ? raw.version : 0,
    customized: raw.customized === true,
    seedSignature: typeof raw.seedSignature === 'string' && raw.seedSignature ? raw.seedSignature : null,
  };
}

export function evaluateCatalogMigration(items, catalogValue, targetVersion = CATALOG_VERSION, targetBanners = banners) {
  const list = Array.isArray(items) ? items : [];
  const meta = normalizeCatalogMeta(catalogValue);
  const targetSignature = fingerprintBanners(targetBanners);

  if (!list.length) {
    return {
      action: 'seed',
      nextMeta: { version: targetVersion, customized: false, seedSignature: targetSignature, source: 'seeded' },
    };
  }

  if (meta.version >= targetVersion) {
    return { action: 'noop', nextMeta: null };
  }

  const currentSignature = fingerprintBanners(list);
  if (list.length === targetBanners.length && currentSignature === targetSignature) {
    return {
      action: 'mark',
      nextMeta: { version: targetVersion, customized: false, seedSignature: targetSignature, source: 'seeded' },
    };
  }

  const isLegacyFactory = !meta.customized && isUntouchedDemonstration(list);
  const isUntouchedPreviousFactory = !meta.customized && Boolean(meta.seedSignature) && currentSignature === meta.seedSignature;

  if (isLegacyFactory || isUntouchedPreviousFactory) {
    return {
      action: 'migrate',
      nextMeta: {
        version: targetVersion,
        customized: false,
        seedSignature: targetSignature,
        source: 'migrated',
        migratedFrom: meta.version,
      },
    };
  }

  return {
    action: 'preserve',
    nextMeta: { version: targetVersion, customized: true, seedSignature: null, source: 'preserved' },
  };
}
