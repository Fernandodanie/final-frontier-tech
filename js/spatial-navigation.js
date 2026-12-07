const ENTRY_LINKS = Object.freeze({
  'universo-nav': '#portada',
  'universo-menu': '#portada',
  'universo-soluciones': '#soluciones',
  'universo-portafolio': '#portafolio',
  'labs-software': '#servicio-software',
  'labs-infraestructura': '#infraestructura',
  'labs-automatizacion': '#servicio-integracion',
  'labs-diseno': '#servicio-diseno',
  'labs-soluciones': '#soluciones',
  'portfolio-software': '#portafolio',
  'portfolio-flujo': '#portafolio',
  'portfolio-infra': '#portafolio',
  'portfolio-design': '#portafolio',
});
const STORAGE_KEY = 'tech-landing-spatial-return-v1';

function savedEntry() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function landingReturn(hash) {
  return ['#soluciones', '#portafolio'].includes(hash) ? '/' + hash : '/#portada';
}

export function rememberLandingEntry(link) {
  if (!Object.hasOwn(ENTRY_LINKS, link.id)) return null;
  const token = globalThis.crypto?.randomUUID?.();
  if (!token) return null;
  const url = new URL(link.href);
  url.searchParams.set('via', token);
  try {
    const y = window.scrollY;
    const scrollRestoration = history.scrollRestoration;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token }));
    history.replaceState({ ...history.state, spatialReturn: { token, y, link: link.id, scrollRestoration } }, '');
    history.scrollRestoration = 'manual';
    return url;
  } catch {
    return null;
  }
}

export function restoreLandingEntry(event) {
  if (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
  const entry = history.state?.spatialReturn;
  if (!entry || savedEntry()?.token !== entry.token || !Object.hasOwn(ENTRY_LINKS, entry.link)) return;
  if (!Number.isFinite(entry.y) || entry.y < 0) return;
  window.scrollTo({ top: entry.y, behavior: 'instant' });
  const anchor = document.getElementById(entry.link);
  const target = anchor?.closest('dialog') ? document.querySelector('.menu-toggle') : anchor;
  const track = target?.closest('[data-card-carousel-track]');
  const card = target?.closest('.service');
  if (track && card) {
    const viewport = track.getBoundingClientRect();
    const bounds = card.getBoundingClientRect();
    if (bounds.left < viewport.left - 1 || bounds.right > viewport.right + 1) {
      track.scrollBy({ left: bounds.left - viewport.left, behavior: 'instant' });
    }
  }
  target?.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    history.scrollRestoration = entry.scrollRestoration === 'manual' ? 'manual' : 'auto';
  });
}

export function spatialTrail() {
  const token = new URLSearchParams(location.search).get('via');
  if (!token || savedEntry()?.token !== token) return null;
  const state = history.state?.spatialTrail;
  if (state?.token === token && Number.isSafeInteger(state.depth) && state.depth >= 0) return state;
  if (!document.referrer) return null;
  const referrer = new URL(document.referrer);
  if (referrer.origin !== location.origin || !['/', '/index.html'].includes(referrer.pathname)) return null;
  const trail = { token, depth: 0 };
  history.replaceState({ ...history.state, spatialTrail: trail }, '');
  return trail;
}
