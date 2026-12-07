export const BRAND_KEY = 'tech-landing-brand-v1';
export const FFT_LOGO = 'assets/images/fft-orbita.webp';
export const IDENTITY_VERSION = 4;

export const defaults = Object.freeze({
  name: 'Final Frontier Tech',
  accent: '#2563eb',
  dark: '#080f19',
  email: '',
  logo: '',
});

const legacy = Object.freeze({
  name: 'Estudio tecnológico',
  accent: '#d2f99c',
  dark: '#090e16',
  logo: '',
});

export function migrateLegacyBrand(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.hasOwn(value, 'identityVersion')) return value;
  const matches = value.name === legacy.name && value.logo === legacy.logo &&
    typeof value.accent === 'string' && value.accent.toLowerCase() === legacy.accent &&
    typeof value.dark === 'string' && value.dark.toLowerCase() === legacy.dark;
  if (!matches) return value;
  return { ...value, name: defaults.name, accent: defaults.accent, dark: defaults.dark, identityVersion: IDENTITY_VERSION };
}
