import './brand.js';
import { LABS, findLab, contactHref, sourceHref } from './lab-catalog.js';
import { landingMotionQuality, qualityProfile } from './motion-quality.js';

const q = selector => document.querySelector(selector);
const layout = q('.labs-layout');
const workspace = q('.lab-work');
const reset = q('[data-reset]');
const summary = q('[data-summary]');
const contact = q('[data-contact]');
const status = q('.lab-notice');
const nav = q('.labs-nav');
const exitLink = q('[data-exit]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = landingMotionQuality();
const quality = () => reduced.matches ? qualityProfile('reduced') : motion.profile;
const query = new URLSearchParams(location.search);
const origin = sourceHref(query);
const visibleLabs = LABS.filter(lab => lab.visible).sort((a, b) => a.order - b.order);
let controller;
let mounted;
let active;
let leaving = false;
let observer;

function returnTrail() {
  if (Number.isSafeInteger(history.state?.labDepth) && history.state.labDepth >= 0) return history.state.labDepth;
  if (!query.get('origen') || !document.referrer || history.length < 2) return null;
  const from = new URL(document.referrer);
  const target = new URL(origin, location.origin);
  if (from.origin !== target.origin || ![target.pathname, ...(target.pathname === '/' ? ['/index.html'] : [])].includes(from.pathname)) return null;
  history.replaceState({ ...history.state, labDepth: 0 }, '');
  return 0;
}

function refreshQuality() {
  const profile = quality();
  document.body.dataset.qualityProfile = profile.id;
  q('[data-profile]').textContent = profile.label;
}

function updateContact() {
  contact.href = contactHref(active, summary.checked);
}

async function show(lab, focus = false, retry = false) {
  if (lab === active && !retry) return;
  controller?.abort();
  const session = new AbortController();
  controller = session;
  mounted = null;
  active = lab;
  document.body.dataset.lab = lab.id;
  document.body.dataset.labQuality = lab.quality;
  q('.lab-name').textContent = lab.title;
  q('#lab-headline span').textContent = lab.headline[0];
  q('#lab-headline em').textContent = lab.headline[1];
  q('.lab-description').textContent = lab.description;
  q('.lab-help').textContent = lab.help;
  q('[data-service]').href = '/#' + lab.section;
  contact.firstChild.textContent = lab.cta + ' ';
  workspace.setAttribute('aria-description', lab.alternative);
  summary.checked = false;
  updateContact();
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === '#' + lab.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus) q('#lab-headline').focus({ preventScroll: true });
  status.textContent = '';
  workspace.textContent = 'Cargando la demostración…';
  workspace.setAttribute('aria-busy', 'true');
  reset.disabled = true;
  try {
    const module = await lab.load();
    if (session.signal.aborted) return;
    mounted = module.mount(workspace, {
      signal: session.signal, quality,
      announce: message => { if (!session.signal.aborted) status.textContent = message || ''; },
    });
    reset.disabled = false;
  } catch {
    if (session.signal.aborted) return;
    session.abort();
    workspace.textContent = 'La demostración no se pudo cargar. ';
    const retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'lab-button';
    retryButton.textContent = 'Reintentar';
    retryButton.addEventListener('click', () => show(lab, true, true), { once: true });
    workspace.append(retryButton);
  } finally {
    if (session === controller) workspace.setAttribute('aria-busy', 'false');
  }
}

const selected = () => findLab(location.hash.slice(1)) ?? visibleLabs[0];
const unmodified = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
nav.replaceChildren(...visibleLabs.map(lab => {
  const link = document.createElement('a');
  const number = document.createElement('span');
  number.textContent = String(lab.order).padStart(2, '0');
  number.setAttribute('aria-hidden', 'true');
  link.href = '#' + lab.id;
  link.append(number, ' ' + lab.label);
  return link;
}));
returnTrail();
exitLink.href = origin;
if (query.get('origen') === 'universo' && origin.startsWith('/experience.html')) exitLink.lastElementChild.textContent = 'Volver al universo';
if (origin === '/#portafolio') exitLink.lastElementChild.textContent = 'Volver al portafolio';
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  const lab = link && findLab(link.hash.slice(1));
  if (!lab || !unmodified(event)) return;
  event.preventDefault();
  if (lab === active) return;
  const depth = history.state?.labDepth;
  history.pushState(Number.isSafeInteger(depth) ? { labDepth: depth + 1 } : null, '', link.hash);
  show(lab, true);
});
exitLink.addEventListener('click', event => {
  if (!unmodified(event)) return;
  const depth = history.state?.labDepth;
  if (!Number.isSafeInteger(depth) || depth < 0 || depth + 1 >= history.length) return;
  event.preventDefault();
  if (leaving) return;
  leaving = true;
  history.go(-1 - depth);
});
window.addEventListener('popstate', () => show(selected(), true));
window.addEventListener('hashchange', () => show(selected(), true));
window.addEventListener('pageshow', () => { leaving = false; });
window.addEventListener('pagehide', event => {
  mounted?.suspend?.();
  if (!event.persisted) {
    observer?.disconnect();
    controller?.abort();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) mounted?.suspend?.();
});
if ('IntersectionObserver' in window) {
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) mounted?.suspend?.();
  });
  observer.observe(workspace);
}
motion.addEventListener('change', refreshQuality);
reduced.addEventListener('change', refreshQuality);
reset.addEventListener('click', () => {
  mounted?.reset();
  status.textContent = 'Demostración reiniciada.';
});
summary.addEventListener('change', updateContact);

refreshQuality();
q('.lab-workspace').id = 'demostracion';
layout.hidden = false;
q('.labs-footer').hidden = false;
show(selected());
