export const TRANSITIONS = Object.freeze({
  fade: 'Cinematic Fade',
  dissolve: 'Cross Dissolve',
  zoom: 'Slow Zoom',
  reveal: 'Directional Reveal',
  focus: 'Focus Shift',
  depth: 'Depth Transition',
  light: 'Light Sweep',
  slide: 'Editorial Slide',
  curtain: 'Curtain Reveal',
  cut: 'Minimal Cut',
});

export const ATMOSPHERES = Object.freeze({
  none: 'Sin efectos',
  particles: 'Partículas flotantes',
  dust: 'Polvo luminoso',
  stars: 'Campo estelar',
  energy: 'Líneas de energía',
  waves: 'Ondas digitales',
  grid: 'Cuadrícula tecnológica',
  orbs: 'Orbes de iluminación',
  geometry: 'Formas geométricas',
});

export const PHASES = Object.freeze({
  entry: { label: 'Entrada', effects: {
    none: 'Sin animación', fade: 'Fundido', slide: 'Desplazamiento', scale: 'Escala',
    mask: 'Máscara', rotate: 'Rotación', blur: 'Desenfoque', stagger: 'Tipografía escalonada',
  } },
  hold: { label: 'Permanencia', effects: {
    none: 'Sin movimiento', float: 'Flotación', breathe: 'Respiración', zoom: 'Zoom lento',
    horizontal: 'Movimiento horizontal', vertical: 'Movimiento vertical', rotate: 'Rotación',
    oscillate: 'Oscilación', parallax: 'Parallax',
  } },
  exit: { label: 'Salida', effects: {
    none: 'Sin animación', fade: 'Fundido', slide: 'Desplazamiento', scale: 'Escala',
    mask: 'Cierre con máscara', blur: 'Desenfoque',
  } },
});

export const DIRECTIONS = Object.freeze({ left: 'Izquierda', right: 'Derecha', up: 'Arriba', down: 'Abajo' });
export const EASINGS = Object.freeze({
  cinema: { label: 'Cinematográfica', css: 'cubic-bezier(.22,.61,.25,1)' },
  smooth: { label: 'Suave', css: 'ease-in-out' },
  out: { label: 'Salida suave', css: 'ease-out' },
  linear: { label: 'Lineal', css: 'linear' },
});

export const VIDEO_MAX_BYTES = 18 * 1024 * 1024;
export const VIDEO_LIBRARY_LIMIT = 96 * 1024 * 1024;
export function isSceneVideo(value) {
  if (!value || !/^video\/(mp4|webm)$/i.test(value.type)) return false;
  try {
    // The studio passes File objects to a same-origin iframe in another realm.
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, 'size').get.call(value);
    return size > 0 && size <= VIDEO_MAX_BYTES;
  } catch {
    return false;
  }
}

const clamp = (value, fallback, min, max) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const choice = (map, key, fallback) => typeof key === 'string' && Object.hasOwn(map, key) ? key : fallback;
const color = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const time = (value, fallback, min = 0, max = 45000) => Math.round(clamp(value, fallback, min, max));

export const DEFAULT_SCENE = {
  transition: { enter: 'fade', exit: 'fade', duration: 900, intensity: 42, direction: 'left', easing: 'cinema' },
  atmosphere: { type: 'none', color: '#a2d6ed', opacity: 28, count: 45, size: 45, speed: 38, intensity: 54, depth: 36 },
  video: { enabled: false, loop: true, fit: 'cover', x: 50, y: 50 },
  quality: 'auto',
};

export function normalizePhase(raw, name) {
  const phase = raw ?? {};
  return {
    effect: choice(PHASES[name].effects, phase.effect, 'none'),
    delay: time(phase.delay, 0),
    duration: time(phase.duration, name === 'hold' ? 2400 : 650, 60),
    intensity: clamp(phase.intensity, 42, 0, 100),
    direction: choice(DIRECTIONS, phase.direction, 'up'),
    repeat: name === 'hold' ? time(phase.repeat, 0, 0, 20) : 1,
    easing: choice(EASINGS, phase.easing, name === 'hold' ? 'smooth' : 'cinema'),
  };
}

export function normalizeTrack(raw) {
  const track = raw ?? {};
  return {
    depth: clamp(track.depth, 0, -100, 100),
    offsetX: clamp(track.offsetX, 0, -25, 25),
    offsetY: clamp(track.offsetY, 0, -25, 25),
    opacity: clamp(track.opacity, 100, 0, 100),
    scale: clamp(track.scale, 100, 50, 175),
    rotation: clamp(track.rotation, 0, -180, 180),
    pointer: track.pointer === true,
    drift: track.drift === true,
    entry: normalizePhase(track.entry, 'entry'),
    hold: normalizePhase(track.hold, 'hold'),
    exit: normalizePhase(track.exit, 'exit'),
  };
}

export function normalizeScene(raw = {}) {
  raw = raw ?? {};
  const { transition = {}, atmosphere = {}, video = {} } = raw;
  const t = transition ?? {};
  const a = atmosphere ?? {};
  const v = video ?? {};
  const tracks = Object.entries(raw.layers ?? {}).filter(([id, track]) => (
    /^[a-zA-Z0-9_-]{1,90}$/.test(id) && !['__proto__', 'prototype', 'constructor'].includes(id) && track && typeof track === 'object'
  ));
  return {
    transition: {
      enter: choice(TRANSITIONS, t.enter, 'fade'),
      exit: choice(TRANSITIONS, t.exit, 'fade'),
      duration: time(t.duration, DEFAULT_SCENE.transition.duration, 120, 2600),
      intensity: clamp(t.intensity, 42, 0, 100),
      direction: choice(DIRECTIONS, t.direction, 'left'),
      easing: choice(EASINGS, t.easing, 'cinema'),
    },
    atmosphere: {
      type: choice(ATMOSPHERES, a.type, 'none'),
      color: color(a.color) ? a.color : DEFAULT_SCENE.atmosphere.color,
      ...Object.fromEntries(['opacity', 'count', 'size', 'speed', 'intensity', 'depth'].map(key => [
        key, clamp(a[key], DEFAULT_SCENE.atmosphere[key], 0, 100),
      ])),
    },
    video: {
      enabled: v.enabled === true,
      loop: v.loop !== false,
      fit: v.fit === 'contain' ? 'contain' : 'cover',
      x: clamp(v.x, 50, 0, 100),
      y: clamp(v.y, 50, 0, 100),
    },
    quality: ['high', 'balanced', 'reduced'].includes(raw.quality) ? raw.quality : 'auto',
    layers: Object.fromEntries(tracks.map(([id, track]) => [id, normalizeTrack(track)])),
  };
}

export function sceneTiming(track, duration) {
  const { entry, hold, exit } = track;
  const entryStart = Math.min(entry.delay, duration);
  const entryEnd = entry.effect === 'none' ? 0 : Math.min(duration, entryStart + entry.duration);
  const exitEnd = Math.max(0, duration - exit.delay);
  const exitStart = exit.effect === 'none' ? duration : Math.max(0, exitEnd - exit.duration);
  const holdStart = Math.min(exitStart, entryEnd + hold.delay);
  const holdEnd = hold.repeat === 0 ? exitStart : Math.min(exitStart, holdStart + hold.duration * hold.repeat);
  return {
    entry: [Math.min(entryStart, exitStart), Math.min(entryEnd, exitStart)],
    hold: [holdStart, holdEnd],
    exit: [exitStart, exitEnd],
  };
}

export function resolveQuality(requested, { reduced = false, compact = false, constrained = false } = {}) {
  if (reduced || requested === 'reduced') return 'reduced';
  if (requested !== 'auto') return requested;
  return compact || constrained ? 'balanced' : 'high';
}

const track = (entry, delay, hold = 'none', extra = {}) => ({
  entry: { effect: entry, delay, duration: 850, intensity: 38 },
  hold: { effect: hold, duration: 3900, intensity: 35 },
  ...extra,
});
const titles = (effect, hold = 'none') => ({
  category: track('fade', 70),
  titleLine1: track(effect, 130, hold),
  titleLine2: track(effect, 240, hold),
  description: track('slide', 390),
  primaryButton: track('fade', 540),
  secondaryButton: track('fade', 620),
});

export const SCENE_PRESETS = {
  nebula: { label: 'Nebula', atmosphere: { type: 'dust', color: '#c8b4ff', count: 65, opacity: 36 }, transition: { enter: 'depth', exit: 'zoom', duration: 1100 }, layers: titles('blur', 'float') },
  obsidian: { label: 'Obsidian', atmosphere: { type: 'orbs', color: '#d5ebbb', count: 18, opacity: 24 }, transition: { enter: 'light', exit: 'fade', duration: 1050 }, layers: titles('mask') },
  aurora: { label: 'Aurora', atmosphere: { type: 'waves', color: '#91e7dd', count: 42, opacity: 26 }, transition: { enter: 'dissolve', exit: 'dissolve' }, layers: titles('fade', 'breathe') },
  quantum: { label: 'Quantum', atmosphere: { type: 'geometry', color: '#8adbef', count: 54, opacity: 31 }, transition: { enter: 'reveal', exit: 'depth' }, layers: titles('scale', 'parallax') },
  editorial: { label: 'Editorial', atmosphere: { type: 'none' }, transition: { enter: 'slide', exit: 'slide', duration: 820, direction: 'up' }, layers: titles('stagger') },
  blueprint: { label: 'Blueprint', atmosphere: { type: 'grid', color: '#86bdf0', count: 48, opacity: 35 }, transition: { enter: 'curtain', exit: 'reveal' }, layers: titles('mask') },
  horizon: { label: 'Horizon', atmosphere: { type: 'energy', color: '#f0c08e', count: 30, opacity: 26 }, transition: { enter: 'zoom', exit: 'focus', duration: 1250 }, layers: titles('fade', 'float') },
  pure: { label: 'Pure', atmosphere: { type: 'none' }, transition: { enter: 'cut', exit: 'fade', duration: 340 }, layers: titles('fade') },
};

export function applyScenePreset(scene, presetName) {
  const current = normalizeScene(scene);
  const preset = Object.hasOwn(SCENE_PRESETS, presetName) ? SCENE_PRESETS[presetName] : null;
  if (!preset) return current;
  const layers = { ...current.layers };
  for (const [id, phases] of Object.entries(preset.layers)) {
    layers[id] = { ...layers[id], ...phases, exit: { effect: 'none' } };
  }
  return normalizeScene({ ...current, transition: preset.transition, atmosphere: preset.atmosphere, layers });
}

export function demoScene(id) {
  if (id === 'software') {
    const scene = applyScenePreset(null, 'obsidian');
    scene.atmosphere = { ...scene.atmosphere, type: 'energy', color: '#9edccd', count: 49, opacity: 38 };
    return scene;
  }
  if (id === 'automatizacion') return applyScenePreset(null, 'editorial');
  const scene = applyScenePreset(null, 'nebula');
  scene.transition.enter = 'depth';
  scene.atmosphere.color = '#97baff';
  scene.layers.background = normalizeTrack({ depth: -62, pointer: true, drift: true });
  scene.layers.titleLine2.depth = 65;
  scene.layers.titleLine2.pointer = true;
  return scene;
}
