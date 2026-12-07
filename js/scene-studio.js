import {
  ATMOSPHERES, DIRECTIONS, EASINGS, PHASES, SCENE_PRESETS, TRANSITIONS, applyScenePreset,
  isSceneVideo, normalizeScene, normalizeTrack, sceneTiming,
} from './scene-config.js';

const EASE_OPTIONS = Object.fromEntries(Object.entries(EASINGS).map(([key, ease]) => [key, ease.label]));
const QUALITY = { auto: 'Adaptativa', high: 'Alta', balanced: 'Equilibrada', reduced: 'Reducida' };
const SHAPES = { shape: 'Forma geométrica', glow: 'Iluminación', gradient: 'Gradiente', particles: 'Partículas' };
const displayTime = value => (Math.max(0, value) / 1000).toFixed(2).replace('.', ',') + ' s';

function button(text, action, className = 'btn-outline-sm') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.dataset.sceneAction = action;
  return element;
}

function selector(choices) {
  const select = document.createElement('select');
  for (const [value, name] of Object.entries(choices)) select.add(new Option(name, value));
  return select;
}

function setting(container, group, key, label, options) {
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  const field = options.choices ? selector(options.choices) : document.createElement('input');
  if (!options.choices) {
    field.type = options.type ?? 'number';
    for (const key of ['min', 'max', 'step']) {
      if (options[key] !== undefined) field[key] = options[key];
    }
  }
  field.dataset.sceneGroup = group;
  field.dataset.sceneField = key;
  field.className = field.type === 'checkbox' ? 'scene-check' : 'scene-field';
  wrapper.append(field);
  container.append(wrapper);
  return field;
}

function panel(title, { open = false } = {}) {
  const details = document.createElement('details');
  details.className = 'scene-studio__panel';
  details.open = open;
  const summary = document.createElement('summary');
  summary.textContent = title;
  const body = document.createElement('div');
  body.className = 'scene-studio__settings';
  details.append(summary, body);
  return { details, body };
}

const number = (min, max, step = 1) => ({ min, max, step });
const color = { type: 'color' };
const checkbox = { type: 'checkbox' };
const options = choices => ({ choices });

export function setupSceneStudio(host, hooks) {
  const wrapper = host.querySelector('.scene-studio__body');
  wrapper.innerHTML = `
    <div class="scene-board">
      <div class="scene-monitor">
        <div class="scene-monitor__head"><strong>Vista previa</strong><div class="scene-monitor__devices" role="group" aria-label="Dispositivo de vista previa"></div></div>
        <div id="scene-preview-dock"></div>
      </div>
      <div class="scene-sequence">
        <div class="scene-transport">
          <div class="scene-transport__commands"></div>
          <output class="scene-time" aria-label="Tiempo actual"></output>
        </div>
        <input class="scene-seek" type="range" min="0" max="9000" step="10" value="0" aria-label="Desplazar el tiempo">
        <div class="scene-timeline" role="group" aria-label="Pistas de animación"></div>
        <div class="scene-legend"><span data-phase="entry">Entrada</span><span data-phase="hold">Permanencia</span><span data-phase="exit">Salida</span></div>
      </div>
    </div>
    <div class="scene-inspectors"></div>
    <p class="scene-feedback" role="status"></p>`;
  const find = selector => wrapper.querySelector(selector);
  const commands = find('.scene-transport__commands');
  const seek = find('.scene-seek');
  const timeline = find('.scene-timeline');
  const inspect = find('.scene-inspectors');
  const status = find('.scene-feedback');
  const timeOutput = find('.scene-time');
  const play = button('Reproducir', 'play', 'btn-primary');
  const pause = button('Pausar', 'pause');
  const compose = button('Editar composición', 'compose');
  const reset = button('Reiniciar', 'reset');
  commands.append(play, pause, reset, compose);
  const devices = find('.scene-monitor__devices');
  for (const [device, label] of Object.entries({ desktop: 'Escritorio', tablet: 'Tablet', mobile: 'Móvil' })) {
    const control = button(label, 'device');
    control.dataset.device = device;
    devices.append(control);
  }

  const transitionPanel = panel('Escena y transiciones');
  const transition = transitionPanel.body;
  const preset = selector({ '': 'Elegir preset…', ...Object.fromEntries(Object.entries(SCENE_PRESETS).map(([key, p]) => [key, p.label])) });
  preset.setAttribute('aria-label', 'Preset cinematográfico');
  preset.className = 'scene-field';
  const presetGroup = document.createElement('div');
  presetGroup.className = 'scene-inline';
  const apply = button('Aplicar al borrador', 'apply');
  const legacy = button('Restaurar motor clásico', 'legacy');
  presetGroup.append(preset, apply, button('Previsualizar transición', 'compare'), legacy);
  transition.append(presetGroup);
  setting(transition, 'scene', 'quality', 'Calidad', options(QUALITY));
  setting(transition, 'transition', 'enter', 'Transición de entrada', options(TRANSITIONS));
  setting(transition, 'transition', 'exit', 'Transición de salida', options(TRANSITIONS));
  setting(transition, 'transition', 'duration', 'Duración (ms)', number(120, 2600, 10));
  setting(transition, 'transition', 'intensity', 'Intensidad (%)', number(0, 100));
  setting(transition, 'transition', 'direction', 'Dirección', options(DIRECTIONS));
  setting(transition, 'transition', 'easing', 'Curva', options(EASE_OPTIONS));

  const atmospherePanel = panel('Atmósfera');
  const atmosphere = atmospherePanel.body;
  setting(atmosphere, 'atmosphere', 'type', 'Efecto ambiental', options(ATMOSPHERES));
  setting(atmosphere, 'atmosphere', 'color', 'Color', color);
  for (const [field, label] of Object.entries({
    opacity: 'Opacidad (%)', count: 'Cantidad (%)', size: 'Tamaño (%)',
    speed: 'Velocidad (%)', intensity: 'Intensidad (%)', depth: 'Profundidad (%)',
  })) setting(atmosphere, 'atmosphere', field, label, number(0, 100));

  const videoPanel = panel('Video de fondo');
  const video = videoPanel.body;
  const upload = document.createElement('input');
  upload.type = 'file';
  upload.accept = 'video/mp4,video/webm,.mp4,.webm';
  upload.className = 'scene-field';
  const uploadLabel = document.createElement('label');
  uploadLabel.textContent = 'Archivo MP4 o WebM (hasta 18 MiB)';
  uploadLabel.append(upload);
  const videoName = document.createElement('span');
  videoName.className = 'scene-video-name';
  video.append(uploadLabel, videoName, button('Quitar video', 'remove-video'));
  setting(video, 'video', 'enabled', 'Usar video', checkbox);
  setting(video, 'video', 'loop', 'Repetir', checkbox);
  setting(video, 'video', 'fit', 'Encuadre', options({ cover: 'Cubrir', contain: 'Contener' }));
  setting(video, 'video', 'x', 'Punto focal X (%)', number(0, 100));
  setting(video, 'video', 'y', 'Punto focal Y (%)', number(0, 100));

  const layerPanel = panel('Inspector de capa', { open: true });
  const layer = layerPanel.body;
  const selected = document.createElement('strong');
  selected.className = 'scene-selected';
  const shape = selector(SHAPES);
  shape.className = 'scene-field';
  shape.setAttribute('aria-label', 'Tipo de elemento gráfico');
  const shapeGroup = document.createElement('div');
  shapeGroup.className = 'scene-inline';
  shapeGroup.append(shape, button('Añadir elemento', 'add-shape'));
  layer.append(selected, shapeGroup);
  const tint = setting(layer, 'graphic', 'tint', 'Color del elemento', color);
  setting(layer, 'layer', 'depth', 'Profundidad (−100 a 100)', number(-100, 100));
  setting(layer, 'layer', 'offsetX', 'Desfase X (%)', number(-25, 25, .5));
  setting(layer, 'layer', 'offsetY', 'Desfase Y (%)', number(-25, 25, .5));
  setting(layer, 'layer', 'opacity', 'Opacidad (%)', number(0, 100));
  setting(layer, 'layer', 'scale', 'Escala (%)', number(50, 175));
  setting(layer, 'layer', 'rotation', 'Rotación (°)', number(-180, 180));
  setting(layer, 'layer', 'pointer', 'Responder al puntero', checkbox);
  setting(layer, 'layer', 'drift', 'Deriva ambiental', checkbox);
  for (const [name, phase] of Object.entries(PHASES)) {
    const { details, body } = panel(phase.label, { open: name === 'entry' });
    details.classList.add('scene-phase-settings');
    details.dataset.phase = name;
    setting(body, name, 'effect', 'Animación', options(phase.effects));
    setting(body, name, 'delay', name === 'exit' ? 'Antelación al final (ms)' : 'Retraso (ms)', number(0, 45000, 10));
    setting(body, name, 'duration', 'Duración (ms)', number(60, 45000, 10));
    setting(body, name, 'intensity', 'Intensidad (%)', number(0, 100));
    setting(body, name, 'direction', 'Dirección', options(DIRECTIONS));
    setting(body, name, 'easing', 'Curva', options(EASE_OPTIONS));
    if (name === 'hold') setting(body, name, 'repeat', 'Repetición (0 · continua)', number(0, 20));
    layer.append(details);
  }
  inspect.append(layerPanel.details, transitionPanel.details, atmospherePanel.details, videoPanel.details);

  let trackId = 'titleLine1';
  let previousSelection;
  let transport = { mode: 'compose', time: 0 };
  let duration = 9000;
  let drag = null;
  let ignoreClick = false;
  let snapshot;
  let scene;

  function updateTime(elapsed, playing) {
    transport.time = Math.min(duration, elapsed);
    timeline.style.setProperty('--scene-head', transport.time / duration * 100 + '%');
    timeOutput.textContent = displayTime(transport.time) + ' / ' + displayTime(duration);
    seek.value = transport.time;
    play.disabled = playing;
    pause.disabled = !playing;
    compose.disabled = transport.mode === 'compose';
  }

  function send(mode, time = transport.time) {
    const needsCanvasUpdate = (transport.mode === 'compose') !== (mode === 'compose');
    transport = {
      mode: mode === 'play' || mode === 'compose' ? mode : 'pause',
      time: mode === 'reset' || mode === 'compose' ? 0 : time,
    };
    updateTime(transport.time, transport.mode === 'play');
    if (needsCanvasUpdate) hooks.refreshPreview();
    else hooks.control(mode, time);
  }

  function drawTimeline() {
    const ruler = document.createElement('div');
    ruler.className = 'scene-track scene-track--ruler';
    const title = document.createElement('span');
    title.textContent = 'Capas';
    const ticks = document.createElement('div');
    ticks.className = 'scene-ticks';
    for (let mark = 0; mark <= 4; mark++) {
      const tick = document.createElement('span');
      tick.textContent = displayTime(duration * mark / 4);
      ticks.append(tick);
    }
    ruler.append(title, ticks);
    const rows = [ruler];
    for (const track of snapshot.tracks) {
      const row = document.createElement('div');
      row.className = 'scene-track';
      row.dataset.track = track.id;
      row.toggleAttribute('data-current', track.id === trackId);
      const pick = button(track.name, 'select-track', 'scene-track__name');
      pick.setAttribute('aria-pressed', String(track.id === trackId));
      const lane = document.createElement('div');
      lane.className = 'scene-track__lane';
      const config = normalizeTrack(scene.layers[track.id]);
      const timing = sceneTiming(config, duration);
      for (const [phase, [start, end]] of Object.entries(timing)) {
        if (config[phase].effect === 'none' || end <= start) continue;
        const segment = button(PHASES[phase].label, 'segment', 'scene-segment');
        segment.dataset.phase = phase;
        segment.dataset.start = start;
        segment.dataset.end = end;
        segment.style.setProperty('--scene-start', start / duration * 100 + '%');
        segment.style.setProperty('--scene-length', (end - start) / duration * 100 + '%');
        segment.title = PHASES[phase].label + ' · ' + displayTime(start) + ' – ' + displayTime(end);
        segment.setAttribute('aria-label', track.name + ' · ' + segment.title);
        lane.append(segment);
      }
      row.append(pick, lane);
      rows.push(row);
    }
    timeline.replaceChildren(...rows);
  }

  function refresh() {
    snapshot = hooks.read();
    duration = snapshot.duration;
    scene = normalizeScene(snapshot.cinematic);
    const visible = snapshot.tracks.some(track => track.id === snapshot.selection);
    if (visible && snapshot.selection !== previousSelection) trackId = snapshot.selection;
    if (!snapshot.tracks.some(track => track.id === trackId)) trackId = snapshot.tracks[0].id;
    previousSelection = snapshot.selection;
    selected.textContent = snapshot.tracks.find(track => track.id === trackId).name;
    const track = normalizeTrack(scene.layers[trackId]);
    const graphic = snapshot.graphics.find(item => item.id === trackId);
    tint.closest('label').hidden = !graphic || graphic.kind === 'graphic';
    const values = { scene, layer: track, graphic: graphic ?? {}, ...scene, ...track };
    for (const field of wrapper.querySelectorAll('[data-scene-field]')) {
      const value = values[field.dataset.sceneGroup][field.dataset.sceneField];
      if (field.type === 'checkbox') field.checked = Boolean(value);
      else field.value = value ?? '';
    }
    videoName.textContent = snapshot.videoName || 'La imagen del banner se usa como respaldo.';
    for (const control of devices.children) control.setAttribute('aria-pressed', String(control.dataset.device === snapshot.device));
    find('[data-scene-action="remove-video"]').disabled = !snapshot.videoBlob;
    legacy.disabled = !snapshot.cinematic;
    seek.max = duration;
    drawTimeline();
    updateTime(transport.time, transport.mode === 'play');
  }

  function selectTrack(id) {
    trackId = id;
    hooks.select(id);
    refresh();
  }

  function setField(field) {
    const { sceneGroup: group, sceneField: key } = field.dataset;
    if (!group) return;
    const value = field.type === 'checkbox' ? field.checked : field.type === 'number' ? field.valueAsNumber : field.value;
    if (group === 'graphic') {
      hooks.tint(trackId, value);
      return;
    }
    const updated = normalizeScene(snapshot.cinematic);
    if (group === 'scene') updated[key] = value;
    else if (['transition', 'atmosphere', 'video'].includes(group)) updated[group][key] = value;
    else {
      const track = normalizeTrack(updated.layers[trackId]);
      if (group === 'layer') track[key] = value;
      else track[group][key] = value;
      updated.layers[trackId] = track;
    }
    hooks.change(normalizeScene(updated));
  }

  wrapper.addEventListener('change', event => setField(event.target));
  wrapper.addEventListener('click', event => {
    const target = event.target.closest('[data-scene-action]');
    const action = target?.dataset.sceneAction;
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    if (['play', 'pause', 'reset', 'compose'].includes(action)) return send(action);
    if (action === 'device') {
      hooks.device(target.dataset.device);
    } else if (action === 'apply' && preset.value) {
      const label = SCENE_PRESETS[preset.value].label;
      hooks.change(applyScenePreset(snapshot.cinematic, preset.value));
      status.textContent = label + ' aplicado. Puedes previsualizarlo o deshacerlo.';
    } else if (action === 'compare') {
      transport = { mode: 'play', time: 0 };
      updateTime(0, true);
      hooks.compare();
    } else if (action === 'legacy') {
      hooks.change(null);
      status.textContent = 'Motor clásico restaurado en el borrador.';
    } else if (action === 'add-shape') {
      hooks.addShape(shape.value, SHAPES[shape.value]);
    } else if (action === 'remove-video') {
      hooks.change({ ...scene, video: { ...scene.video, enabled: false } }, null);
    } else if (action === 'select-track' || action === 'segment') {
      const id = target.closest('[data-track]').dataset.track;
      const phase = target.dataset.phase;
      const start = Number(target.dataset.start);
      selectTrack(id);
      if (phase) {
        layerPanel.details.open = true;
        layer.querySelector('[data-phase="' + phase + '"]').open = true;
        send('seek', start);
      }
    } else if (event.target.matches('.scene-track__lane')) {
      const bounds = event.target.getBoundingClientRect();
      send('seek', (event.clientX - bounds.left) / bounds.width * duration);
    }
  });
  seek.addEventListener('input', () => send('seek', Number(seek.value)));
  upload.addEventListener('change', () => {
    const file = upload.files[0];
    if (!file) return;
    if (isSceneVideo(file)) {
      status.textContent = 'Video cargado en el borrador.';
      hooks.change({ ...scene, video: { ...scene.video, enabled: true } }, file);
    } else status.textContent = 'Selecciona un MP4 o WebM de hasta 18 MiB.';
    upload.value = '';
  });

  timeline.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const segment = event.target.closest('.scene-segment');
    if (!segment) return;
    drag = {
      id: segment.closest('[data-track]').dataset.track, phase: segment.dataset.phase,
      start: Number(segment.dataset.start), end: Number(segment.dataset.end),
      width: segment.parentElement.clientWidth, x: event.clientX, pointerId: event.pointerId, segment,
    };
  });
  timeline.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId || Math.abs(event.clientX - drag.x) < 4 && !drag.moved) return;
    if (!drag.moved) {
      drag.segment.setPointerCapture(event.pointerId);
      drag.moved = true;
    }
    const delta = (event.clientX - drag.x) / drag.width * duration;
    drag.offset = Math.max(-drag.start, Math.min(duration - drag.end, Math.round(delta / 20) * 20));
    drag.segment.style.setProperty('--scene-start', (drag.start + drag.offset) / duration * 100 + '%');
  });
  function drop(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const block = drag;
    drag = null;
    if (!block.moved) return;
    if (event.type === 'pointercancel') return drawTimeline();
    ignoreClick = true;
    setTimeout(() => { ignoreClick = false; }, 0);
    trackId = block.id;
    const track = normalizeTrack(scene.layers[trackId]);
    const phase = track[block.phase];
    const direction = block.phase === 'exit' ? -1 : 1;
    phase.delay = Math.max(0, Math.round((phase.delay + direction * block.offset) / 20) * 20);
    hooks.change(normalizeScene({ ...scene, layers: { ...scene.layers, [trackId]: track } }));
    send('seek', block.start + block.offset);
  }
  timeline.addEventListener('pointerup', drop);
  timeline.addEventListener('pointercancel', drop);
  host.addEventListener('toggle', () => {
    hooks.dock(host.open);
    if (host.open) refresh();
  });

  return {
    refresh,
    getTransport: () => ({ ...transport }),
    receive({ elapsed, playing }) {
      if (transport.mode === 'play' && !playing) transport.mode = 'pause';
      updateTime(elapsed, playing);
    },
    reset() {
      transport = { mode: 'compose', time: 0 };
      previousSelection = undefined;
    },
    suspend() {
      if (transport.mode === 'play') send('pause');
    },
  };
}
