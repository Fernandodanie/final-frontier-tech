import { EASINGS, sceneTiming } from './scene-config.js';

const VECTORS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const OPEN = 'inset(0% 0% 0% 0%)';
const clamp = value => Math.min(1, Math.max(0, value));

function ease(value, easing) {
  const t = clamp(value);
  if (easing === 'linear') return t;
  if (easing === 'smooth') return t * t * (3 - 2 * t);
  if (easing === 'out') return 1 - (1 - t) ** 3;
  return 1 - (1 - t) ** 4;
}

function mask(direction, closed) {
  const sides = {
    left: [0, closed, 0, 0], right: [0, 0, 0, closed],
    up: [0, 0, closed, 0], down: [closed, 0, 0, 0],
  };
  return 'inset(' + sides[direction].map(value => value + '%').join(' ') + ')';
}

function phasePose(pose, phase, amount, leaving = false) {
  const intensity = phase.intensity / 100;
  const delta = amount * intensity;
  const [x, y] = VECTORS[phase.direction];
  const sign = leaving ? 1 : -1;
  switch (phase.effect) {
    case 'stagger':
    case 'slide':
      pose.x += sign * x * delta * 62;
      pose.y += sign * y * delta * 62;
      pose.alpha *= 1 - amount;
      break;
    case 'scale':
      pose.scale *= 1 - delta * .23;
      pose.alpha *= 1 - amount;
      break;
    case 'rotate':
      pose.angle += sign * delta * 21;
      pose.alpha *= 1 - amount;
      break;
    case 'mask':
      pose.clip = mask(phase.direction, amount * 100);
      pose.alpha *= 1 - amount * .35;
      break;
    case 'blur':
      pose.blur = delta * 9;
      pose.alpha *= 1 - amount;
      break;
    case 'fade':
      pose.alpha *= (1 - amount) ** (.55 + intensity * 1.45);
      break;
  }
}

function ambientPose(pose, phase, time) {
  const t = time / phase.duration;
  const cycle = ease(t % 1, phase.easing) * Math.PI * 2;
  const wave = Math.sin(cycle);
  const rise = (1 - Math.cos(cycle)) / 2;
  const power = phase.intensity / 100;
  const [x, y] = VECTORS[phase.direction];
  switch (phase.effect) {
    case 'float': pose.y -= rise * power * 14; break;
    case 'breathe':
      pose.alpha *= 1 - rise * power * .25;
      pose.scale *= 1 + rise * power * .065;
      break;
    case 'zoom': pose.scale *= 1 + rise * power * .11; break;
    case 'horizontal': pose.x += wave * power * 26; break;
    case 'vertical': pose.y += wave * power * 24; break;
    case 'rotate': pose.angle += wave * power * 7; break;
    case 'oscillate':
      pose.x += wave * power * 18;
      pose.y += rise * power * 12;
      pose.angle += wave * power * 4;
      break;
    case 'parallax':
      pose.x += x * rise * power * 26;
      pose.y += y * rise * power * 26;
      break;
  }
}

export function sampleTrack(track, timing, elapsed, options = {}) {
  const pose = {
    x: 0, y: 0, offsetX: track.offsetX, offsetY: track.offsetY, angle: track.rotation,
    scale: track.scale / 100, alpha: track.opacity / 100, blur: 0, clip: OPEN,
  };
  if (elapsed === null || options.static) return pose;
  const [entryStart, entryEnd] = timing.entry;
  const [holdStart, holdEnd] = timing.hold;
  const [exitStart, exitEnd] = timing.exit;

  if (!options.skipEntry && track.entry.effect !== 'none' && entryEnd > entryStart && elapsed < entryEnd) {
    phasePose(pose, track.entry, 1 - ease((elapsed - entryStart) / (entryEnd - entryStart), track.entry.easing));
  }
  if (options.exit !== false && track.exit.effect !== 'none' && exitEnd > exitStart && elapsed >= exitStart) {
    phasePose(pose, track.exit, ease((elapsed - exitStart) / (exitEnd - exitStart), track.exit.easing), true);
  }
  if (elapsed >= holdStart && elapsed < holdEnd && track.hold.effect !== 'none') {
    ambientPose(pose, track.hold, elapsed - holdStart);
  }

  const depth = track.depth / 100;
  if (track.pointer && options.pointer) {
    pose.x -= options.pointer.x * depth * 28;
    pose.y -= options.pointer.y * depth * 20;
  }
  if (track.drift) {
    pose.x += Math.sin(elapsed / 2100) * depth * 10;
    pose.y += (1 - Math.cos(elapsed / 2150)) * depth * 5;
  }
  if (options.background) {
    const amplitude = Math.max(Math.abs(pose.x) / 280, Math.abs(pose.y) / 220);
    pose.scale = Math.max(1 + amplitude * 2, pose.scale);
  }
  if (options.quality === 'balanced') pose.blur = Math.min(3, pose.blur);
  return pose;
}

const fixed = value => Math.round(value * 1000) / 1000;

export function paintPose(node, pose) {
  const transform = 'translate(' + fixed(pose.offsetX) + '%, ' + fixed(pose.offsetY) + '%) ' +
    'translate(' + fixed(pose.x) + 'px, ' + fixed(pose.y) + 'px) rotate(' + fixed(pose.angle) + 'deg) scale(' + fixed(pose.scale) + ')';
  const values = { transform, '--scene-opacity': String(fixed(pose.alpha)), filter: pose.blur ? 'blur(' + fixed(pose.blur) + 'px)' : '', 'clip-path': pose.clip === OPEN ? '' : pose.clip };
  for (const [key, value] of Object.entries(values)) {
    if (node.style.getPropertyValue(key) !== value) node.style.setProperty(key, value);
  }
}

export function sceneTracks(entry) {
  const { slide, backdrop, cinematic, duration } = entry;
  const nodes = new Map([
    ['background', backdrop.querySelector('.backdrop__scene')],
    ['category', slide.querySelector('.slide__subtitle')],
    ['titleLine1', slide.querySelector('.slide__title-line1')],
    ['titleLine2', slide.querySelector('.slide__accent')],
    ['description', slide.querySelector('.slide__description')],
    ['primaryButton', slide.querySelector('[data-action-layer="primaryButton"]')],
    ['secondaryButton', slide.querySelector('[data-action-layer="secondaryButton"]')],
  ]);
  slide.querySelectorAll('.banner-graphic-layer[data-layer-id]').forEach(layer => {
    nodes.set(layer.dataset.layerId, layer.querySelector('.banner-graphic-layer__img'));
  });
  const tracks = [];
  for (const [id, track] of Object.entries(cinematic.layers)) {
    const node = nodes.get(id);
    if (!node) continue;
    node.dataset.sceneLayer = id;
    const words = track.entry.effect === 'stagger' && ['category', 'titleLine1', 'titleLine2', 'description'].includes(id)
      ? prepareWords(node)
      : [];
    tracks.push({ id, node, track, timing: sceneTiming(track, duration), words });
  }
  slide.toggleAttribute('data-directed', tracks.some(({ id }) => id !== 'background'));
  return tracks;
}

function prepareWords(node) {
  if (node.querySelector('.scene-words')) return [...node.querySelectorAll('.scene-word')];
  const source = [...node.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
  if (!source) return [];
  const group = document.createElement('span');
  group.className = 'scene-words';
  for (const token of source.textContent.split(/(\s+)/)) {
    if (!token.trim()) {
      group.append(token);
      continue;
    }
    const word = document.createElement('span');
    word.className = 'scene-word';
    word.textContent = token;
    group.append(word);
  }
  source.replaceWith(group);
  return [...group.querySelectorAll('.scene-word')];
}

export function paintWords(words, timing, phase, elapsed) {
  const [start, end] = timing.entry;
  const span = end - start;
  const step = Math.min(95, span * .45 / Math.max(1, words.length - 1));
  const length = Math.max(1, span - step * (words.length - 1));
  for (const [index, word] of words.entries()) {
    const progress = elapsed === null || !span ? 1 : ease((elapsed - start - index * step) / length, phase.easing);
    const distance = (1 - progress) * phase.intensity / 100 * 32;
    const [x, y] = VECTORS[phase.direction];
    word.style.transform = 'translate(' + -x * fixed(distance) + 'px,' + -y * fixed(distance) + 'px)';
    word.style.setProperty('--scene-opacity', String(fixed(progress)));
  }
}

const directionTransform = (direction, distance, z = 1) => {
  const [x, y] = VECTORS[direction];
  return 'translate3d(' + x * distance + 'px,' + y * distance + 'px,0) scale(' + z + ')';
};

const finalFrame = { opacity: 1, transform: 'none' };

export function transitionFrames(preset, config, outgoing, backdrop = false) {
  const power = config.intensity / 100;
  const sign = outgoing ? -1 : 1;
  const displaced = (travel, scale) => directionTransform(config.direction, sign * travel * power, scale);
  const rest = { ...finalFrame };
  const edge = { ...rest, opacity: 0 };
  switch (preset) {
    case 'dissolve':
      return outgoing ? [finalFrame, { ...finalFrame, opacity: .7, offset: .28 }, edge] :
        [edge, { ...finalFrame, opacity: .56, offset: .37 }, finalFrame];
    case 'fade':
      edge.transform = displaced(backdrop ? 10 : 22, 1 + power * .018);
      break;
    case 'zoom':
      edge.transform = displaced(0, outgoing ? 1 + power * .15 : 1 + power * .12);
      break;
    case 'reveal':
      rest.clipPath = OPEN;
      edge.clipPath = mask(config.direction, 100);
      edge.opacity = 1;
      break;
    case 'focus':
      if (!backdrop) {
        rest.filter = 'none';
        edge.filter = 'blur(' + power * 11 + 'px)';
      }
      edge.transform = displaced(0, 1 + power * .045);
      break;
    case 'depth':
      edge.transform = displaced(backdrop ? 58 : 140, 1 + power * (backdrop ? .08 : .025));
      break;
    case 'light':
      edge.transform = displaced(backdrop ? 8 : 23, 1 + power * .02);
      break;
    case 'slide':
      edge.transform = displaced(backdrop ? 45 : 138, backdrop ? 1 + power * .045 : 1);
      break;
    case 'curtain':
      rest.clipPath = OPEN;
      edge.clipPath = ['left', 'right'].includes(config.direction) ? 'inset(0% 50% 0% 50%)' : 'inset(50% 0% 50% 0%)';
      edge.opacity = 1;
      break;
  }
  return outgoing ? [rest, edge] : [edge, rest];
}

function compatiblePreset(preset, quality) {
  if (quality === 'reduced') return 'cut';
  if (['reveal', 'curtain'].includes(preset) && !CSS.supports('clip-path', OPEN)) return 'fade';
  if (preset === 'focus' && (quality === 'balanced' || !CSS.supports('filter', 'blur(1px)'))) return 'fade';
  return preset;
}

export function animateSceneChange(previous, current, fallback, quality) {
  const options = current.cinematic?.transition ?? fallback;
  const leave = previous.cinematic?.transition ?? fallback;
  const enterPreset = compatiblePreset(options.enter, quality);
  const exitPreset = compatiblePreset(leave.exit, quality);
  if (typeof current.slide.animate !== 'function' || quality === 'reduced') return [];
  const run = (node, preset, settings, outgoing, backdrop = false) => node.animate(
    transitionFrames(preset, settings, outgoing, backdrop),
    { duration: preset === 'cut' ? Math.min(195, settings.duration) : settings.duration,
      easing: EASINGS[settings.easing]?.css ?? EASINGS.cinema.css, fill: 'both' },
  );
  // The outgoing backdrop stays covered by the incoming frame. Its full opacity
  // protects against empty pixels during direction changes and masks.
  const animations = [
    run(current.backdrop, quality === 'balanced' && ['focus', 'depth', 'slide'].includes(enterPreset)
      ? 'dissolve' : enterPreset, options, false, true),
    run(current.slide, enterPreset, options, false),
    run(previous.slide, exitPreset, leave, true),
  ];
  if (enterPreset === 'light' || exitPreset === 'light') {
    const glow = document.createElement('div');
    glow.className = 'scene-light-sweep';
    current.backdrop.append(glow);
    const [x, y] = VECTORS[options.direction];
    const light = glow.animate([
      { transform: 'translate(' + x * 65 + '%,' + y * 65 + '%)', opacity: 0 },
      { opacity: options.intensity / 100 * .48, offset: .44 },
      { transform: 'translate(' + -x * 65 + '%,' + -y * 65 + '%)', opacity: 0 },
    ], { duration: options.duration, easing: EASINGS[options.easing].css });
    light.finished.finally(() => glow.remove()).catch(() => {});
    animations.push(light);
  }
  return animations;
}
