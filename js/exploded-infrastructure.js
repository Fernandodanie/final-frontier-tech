const FULL_VIEW = .52;
const OVERVIEW = {
  title: 'Un sistema, distintas responsabilidades',
  copy: 'La aplicación, la red, el cómputo y los datos pueden evolucionar con responsabilidades y recursos definidos.',
};

export function explodedProgress(top, height, stageHeight, scroll, inset) {
  return Math.max(0, Math.min(1, (scroll + inset - top) / Math.max(1, height - stageHeight)));
}

export function explodedPhase(progress, components) {
  if (progress < .08) return { label: 'Sistema ensamblado' };
  if (progress < .19) return { label: 'Acercamiento' };
  if (progress < .34) return { label: 'Separación de capas' };
  if (progress < .42) return { label: 'Conexiones visibles' };
  if (progress < .73) {
    const index = Math.min(components.length - 1, Math.floor((progress - .42) / .31 * components.length));
    return { label: 'Recorrido de componentes', component: components[index] };
  }
  if (progress < .94) return { label: 'Reconstrucción' };
  return { label: 'Sistema reensamblado' };
}

function createExplodedTimeline(createTimeline, stage, profile) {
  const full = profile.id === 'ultra';
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'inOutQuad' } });
  const chassis = stage.querySelector('[data-exploded-chassis]');
  const shadow = stage.querySelector('[data-exploded-shadow]');
  const connectors = stage.querySelector('[data-exploded-connectors]');
  const components = [...stage.querySelectorAll('[data-exploded-module]')].reverse();
  timeline.add(chassis, {
    scale: [
      { from: 1, to: 1, duration: 70 },
      { to: full ? 1.15 : 1.06, duration: 105 },
      { to: 1, duration: 175 },
      { to: 1, duration: 650 },
    ],
  }, 0);
  if (full) {
    if (shadow) {
      timeline.add(shadow, {
        scaleX: [
          { from: 1, to: .88, duration: 175 },
          { to: 1.12, duration: 180 },
          { to: 1.12, duration: 415 },
          { to: 1, duration: 230 },
        ],
        opacity: [
          { from: 1, to: .59, duration: 345 },
          { to: .59, duration: 425 },
          { to: 1, duration: 230 },
        ],
      }, 0);
    }
    timeline.add(chassis, {
      rotate: [
        { from: '0deg', to: '-1.25deg', duration: 170 },
        { to: '0deg', duration: 190 },
        { to: '0deg', duration: 380 },
        { to: '.85deg', duration: 95 },
        { to: '0deg', duration: 165 },
      ],
    }, 0);
  }
  components.forEach((module, index) => {
    const lift = module.style.getPropertyValue('--module-lift');
    const delay = 100 + (full ? index * 15 : index * 8);
    const close = 740 + (full ? (components.length - 1 - index) * 12 : 0);
    timeline.add(module, {
      y: [
        { from: '0px', to: '0px', duration: delay },
        { to: lift, duration: 330 - delay },
        { to: lift, duration: close - 330 },
        { to: '0px', duration: 930 - close },
      ],
    }, 0);
    if (full) {
      const offset = index % 2 ? 6 : -6;
      timeline.add(module, {
        x: [
          { from: 0, to: 0, duration: delay },
          { to: offset, duration: 110 },
          { to: 0, duration: 340 - delay - 110 },
        ],
      }, 0);
    }
  });
  timeline.add(connectors, {
    opacity: [
      { from: 0, to: 0, duration: 330 },
      { to: 1, duration: 80 },
      { to: 1, duration: 310 },
      { to: 0, duration: 85 },
    ],
  }, 0);
  return timeline;
}

export function initExplodedInfrastructure(root) {
  if (!root) return null;
  const node = root.querySelector('[data-exploded-journey]');
  const stage = root.querySelector('[data-exploded-stage]');
  const controls = root.querySelector('[data-exploded-controls]');
  const buttons = [...controls.querySelectorAll('[data-exploded-select]')];
  const follow = root.querySelector('[data-exploded-follow]');
  const status = root.querySelector('[data-exploded-status]');
  const title = root.querySelector('[data-exploded-title]');
  const copy = root.querySelector('[data-exploded-copy]');
  const announce = root.querySelector('[data-exploded-announce]');
  const modules = [...stage.querySelectorAll('[data-exploded-module]')];
  const callouts = [...stage.querySelectorAll('[data-exploded-callout]')];
  const components = new Map([...root.querySelectorAll('[data-exploded-spec]')].map(spec => [
    spec.dataset.explodedSpec,
    { title: spec.querySelector('dt').textContent, copy: spec.querySelector('dd').textContent },
  ]));
  const keys = [...components.keys()];
  const desktopStage = matchMedia('(min-width: 700px) and (min-height: 620px)');
  const controller = new AbortController();
  const { signal } = controller;
  let refresh;
  let activeProfile;
  let timelineProfile;
  let createTimeline;
  let loading;
  let unavailable = false;
  let timeline;
  let approached = false;
  let manual = '';
  let previousSelection;
  let progress = 0;
  let previousTime = -1;

  function show(label, component = '') {
    if (status.textContent !== label) status.textContent = label;
    if (previousSelection === component) return;
    previousSelection = component;
    const detail = components.get(component) ?? OVERVIEW;
    title.textContent = detail.title;
    copy.textContent = detail.copy;
    for (const element of [...modules, ...callouts]) {
      element.toggleAttribute('data-current', (element.dataset.explodedModule ?? element.dataset.explodedCallout) === component);
    }
    for (const button of buttons) {
      button.toggleAttribute('data-current', button.dataset.explodedSelect === component);
    }
  }

  function paint() {
    const timedProgress = manual ? FULL_VIEW : progress;
    const time = Math.round(timedProgress * (timeline?.duration ?? 0));
    if (timeline && time !== previousTime) {
      timeline.seek(time, true);
      previousTime = time;
    }
    if (manual || !timeline) show('Vista de componentes', manual);
    else {
      const phase = explodedPhase(progress, keys);
      show(phase.label, phase.component);
    }
  }

  function setManual(key, notify = false) {
    manual = key;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.explodedSelect === key));
    follow.textContent = key ? 'Seguir desplazamiento' : 'Abrir el conjunto';
    paint();
    if (notify) announce.textContent = key ? `${title.textContent}. ${copy.textContent}` : 'Recorrido vinculado al desplazamiento.';
  }

  function setTimeline() {
    const profile = !unavailable && desktopStage.matches && activeProfile?.sticky ? activeProfile : null;
    if (root.hasAttribute('data-exploded-motion') !== Boolean(profile)) {
      root.toggleAttribute('data-exploded-motion', Boolean(profile));
      refresh?.();
    }
    if (profile && approached && !createTimeline && !loading) {
      loading = import('../vendor/animejs/anime.esm.min.js').then(vendor => {
        if (signal.aborted) return;
        createTimeline = vendor.createTimeline;
        setTimeline();
      }).catch(() => {
        if (signal.aborted) return;
        unavailable = true;
        setTimeline();
      });
    }
    const nextProfile = createTimeline ? profile : null;
    if (nextProfile?.id === timelineProfile?.id) return;
    timeline?.revert();
    timeline = nextProfile ? createExplodedTimeline(createTimeline, stage, nextProfile) : null;
    timelineProfile = nextProfile;
    previousTime = -1;
    if (!timeline && document.activeElement === follow) {
      (buttons.find(button => button.dataset.explodedSelect === manual) ?? buttons[0]).focus({ preventScroll: true });
    }
    follow.hidden = !timeline;
    setManual(manual);
    refresh?.();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => setManual(button.dataset.explodedSelect, true), { signal });
  }
  follow.addEventListener('click', () => setManual(manual ? '' : 'all', true), { signal });
  desktopStage.addEventListener('change', setTimeline, { signal });
  controls.hidden = false;
  root.dataset.explodedReady = '';
  setManual('');

  return {
    node,
    stage,
    connect(requestRefresh) { refresh = requestRefresh; },
    configure(profile) {
      activeProfile = profile;
      setTimeline();
    },
    render(top, height, stageHeight, scroll, inset, steps) {
      approached = true;
      if (!timeline) setTimeline();
      if (!timeline) return;
      const next = explodedProgress(top, height, stageHeight, scroll, inset);
      progress = Math.round(next * steps) / steps;
      if (!manual) paint();
    },
    destroy() {
      controller.abort();
      timeline?.revert();
      delete root.dataset.explodedMotion;
      delete root.dataset.explodedReady;
      controls.hidden = true;
    },
  };
}
