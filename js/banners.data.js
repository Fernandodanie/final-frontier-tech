import { applyScenePreset, demoScene } from './scene-config.js';
import { COMMERCIAL_SERVICES, serviceContactHref } from './commercial-services.js';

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

export function isUntouchedDemonstration(items) {
  return items.length === originalBanners.length && items.every((banner, index) =>
    sameSeed(banner, originalBanners[index]) || sameSeed(banner, demonstrationBanners[index])
  );
}
