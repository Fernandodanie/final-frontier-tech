export const CHAPTER_TRANSITIONS = Object.freeze({
  editorial: { name: 'Editorial Reveal', duration: 620, intensity: .82, direction: 'up', easing: 'cubic-bezier(.22,.75,.28,1)' },
  depth: { name: 'Depth Shift', duration: 730, intensity: .88, direction: 'left', easing: 'cubic-bezier(.18,.69,.23,1)' },
  surface: { name: 'Surface Morph', duration: 680, intensity: .7, direction: 'up', easing: 'cubic-bezier(.24,.61,.28,1)' },
  light: { name: 'Light Passage', duration: 700, intensity: .9, direction: 'right', easing: 'cubic-bezier(.2,.7,.24,1)' },
  mask: { name: 'Cinematic Mask', duration: 560, intensity: .7, direction: 'up', easing: 'cubic-bezier(.2,.75,.3,1)' },
  layered: { name: 'Layered Parallax', duration: 730, intensity: .86, direction: 'right', easing: 'cubic-bezier(.19,.68,.22,1)' },
  focus: { name: 'Focus Reveal', duration: 480, intensity: .5, direction: 'up', easing: 'ease-out' },
  horizon: { name: 'Horizon Transition', duration: 780, intensity: .92, direction: 'up', easing: 'cubic-bezier(.16,.6,.23,1)' },
  minimal: { name: 'Minimal Fade', duration: 330, intensity: .3, direction: 'up', easing: 'ease-out' },
});

export const CHAPTERS = [
  { id: 'capacidades', code: '01', label: 'Capacidades', surface: 'ink', light: 'edge', entry: 'horizon', motion: 'band', exit: 'surface', minQuality: 'balanced' },
  { id: 'problema', code: '02', label: 'El desafío', surface: 'graphite', light: 'grid', entry: 'editorial', motion: 'order', exit: 'depth', minQuality: 'balanced' },
  { id: 'soluciones', code: '03', label: 'Soluciones', surface: 'deep', light: 'side', entry: 'mask', motion: 'exhibits', exit: 'surface', minQuality: 'balanced' },
  { id: 'infraestructura', code: '04', label: 'Infraestructura', surface: 'ink', light: 'stack', entry: 'layered', motion: 'stack', exit: 'light', minQuality: 'balanced', desktop: { sticky: true } },
  { id: 'beneficios', code: '05', label: 'Beneficios', surface: 'paper', light: 'orbital', entry: 'surface', motion: 'orbits', exit: 'horizon', minQuality: 'balanced', desktop: { sticky: true }, compact: { intensity: .52 } },
  { id: 'proceso', code: '06', label: 'Proceso', surface: 'deep', light: 'path', entry: 'depth', motion: 'timeline', exit: 'minimal', minQuality: 'balanced' },
  { id: 'confianza', code: '07', label: 'Portafolio', surface: 'graphite', light: 'edge', entry: 'focus', motion: 'still', exit: 'minimal', minQuality: 'balanced' },
  { id: 'quienes-somos', code: '08', label: 'Quiénes somos', surface: 'deep', light: 'edge', entry: 'focus', motion: 'still', exit: 'minimal', minQuality: 'balanced' },
  { id: 'preguntas', code: '09', label: 'Preguntas', surface: 'deep', light: 'edge', entry: 'minimal', motion: 'still', exit: 'minimal', minQuality: 'balanced' },
  { id: 'contacto', code: '10', label: 'Contacto', surface: 'ink', light: 'side', entry: 'light', motion: 'conclusion', exit: 'minimal', minQuality: 'balanced' },
];

export const CHAPTER_MAP = Object.freeze(Object.fromEntries(CHAPTERS.map(chapter => [chapter.id, chapter])));

const clamp = value => Math.max(0, Math.min(1, value));

export function chapterProgress({ top, height }, scroll, viewport) {
  const start = top - viewport * .88;
  const travel = Math.max(viewport * .48, Math.min(viewport * 1.42, height * .54 + viewport * .43));
  return clamp((scroll - start) / travel);
}

export function chapterExit({ top, height }, scroll, viewport) {
  const start = top + height - viewport * .36;
  return clamp((scroll - start) / (viewport * .46));
}

export function activeChapter(records, scroll, activationLine) {
  return records.findLast(record => record.top <= scroll + activationLine)?.id ?? null;
}

export function infraPlaneForProgress(progress) {
  if (progress < .44) return 'app';
  if (progress < .74) return 'network';
  return 'operations';
}

export function chapterAppearance(chapter, { quality = 'high', compact = false, reduced = false } = {}) {
  const settled = { entry: 'minimal', exit: 'minimal', duration: 0, intensity: 0, direction: 'up', easing: 'linear', sticky: false };
  if (reduced || (quality === 'reduced' && chapter.minQuality !== 'reduced')) return settled;
  const entry = CHAPTER_TRANSITIONS[chapter.entry] ?? CHAPTER_TRANSITIONS.minimal;
  const style = compact ? chapter.compact : chapter.desktop;
  const factor = quality === 'balanced' ? .72 : 1;
  return {
    ...entry,
    entry: chapter.entry,
    exit: chapter.exit,
    duration: Math.round((style?.duration ?? entry.duration) * (compact ? .83 : 1)),
    intensity: (style?.intensity ?? entry.intensity) * factor,
    sticky: !compact && Boolean(style?.sticky),
  };
}
