import { BRAND_KEY, FFT_LOGO, IDENTITY_VERSION, defaults, migrateLegacyBrand } from './brand-settings.js';

export { BRAND_KEY, FFT_LOGO, defaults };

const isHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const toRgb = hex => [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));

function luminance(rgb) {
  const [red, green, blue] = rgb.map(component => {
    const channel = component / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * red + .7152 * green + .0722 * blue;
}

function legibleColor(rgb, minimumLuminance) {
  let color = rgb;
  for (let step = 1; luminance(color) < minimumLuminance && step <= 20; step++) {
    color = rgb.map(value => Math.round(value + (255 - value) * step / 20));
  }
  return 'rgb(' + color.join(' ') + ')';
}

const defaultStorage = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function readBrand(storage = defaultStorage()) {
  try {
    const previous = JSON.parse(storage?.getItem(BRAND_KEY) || 'null');
    const current = migrateLegacyBrand(previous);
    if (current !== previous && storage) {
      try { storage.setItem(BRAND_KEY, JSON.stringify(current)); } catch { /* The visual preset still applies in memory. */ }
    }
    return current && typeof current === 'object' && !Array.isArray(current) ? { ...defaults, ...current } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

export function saveBrand(brand, storage = defaultStorage()) {
  storage?.setItem(BRAND_KEY, JSON.stringify({ ...brand, identityVersion: IDENTITY_VERSION }));
}

export function applyBrand() {
  const root = document.documentElement;
  const brand = readBrand();
  const name = typeof brand.name === 'string' && brand.name.trim() ? brand.name : defaults.name;
  const accent = isHex(brand.accent) ? brand.accent : defaults.accent;
  const dark = isHex(brand.dark) ? brand.dark : defaults.dark;
  const rgb = toRgb(accent);
  const titanium = toRgb(defaults.dark);

  // The canvas always mixes the selected base with graphite. Derive a legible
  // text accent independently of the exact color used for buttons.
  const canvas = toRgb(dark).map((value, index) => Math.round(value * .34 + titanium[index] * .66));
  const structuralBlue = toRgb('#142d49');
  const brightest = canvas.map((channel, index) => Math.max(structuralBlue[index], Math.min(255, channel + 13)));
  const target = 4.5 * (luminance(brightest) + .05) - .05;
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-on-accent', luminance(rgb) > .179 ? '#000' : '#fff');
  root.style.setProperty('--brand-highlight', legibleColor(rgb, target));
  root.style.setProperty('--land-muted', legibleColor(toRgb('#c2dadb'), target));
  root.style.setProperty('--brand-dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark);

  for (const element of document.querySelectorAll('[data-brand-name]')) {
    element.textContent = name;
  }
  const title = document.querySelector('title[data-brand-title]');
  if (title) title.textContent = name + ' · ' + title.dataset.brandTitle;
  const customLogo = /^data:image\/(png|jpeg|webp);base64,/.test(brand.logo) ? brand.logo : '';
  for (const mark of document.querySelectorAll('[data-brand-mark]')) {
    const logo = customLogo || FFT_LOGO;
    const image = mark.querySelector('img');
    if (image && image.getAttribute('src') !== logo) image.src = logo;
  }
  return brand;
}

if (typeof document !== 'undefined') {
  applyBrand();
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === BRAND_KEY) applyBrand();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) applyBrand();
  });
}
