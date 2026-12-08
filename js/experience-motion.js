import { landingMotionQuality } from './motion-quality.js';

let animeModule;

export function experienceMotion(root, { signal, onSuspend, onEnter } = {}) {
  const quality = landingMotionQuality();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 900px), (pointer: coarse)');
  const level = () => compact.matches ? quality.atMost('balanced') : quality.level;
  let visible = !('IntersectionObserver' in window);
  let firstEntry = onEnter;
  let revision = 0;
  let timeline;
  const allowed = () => visible && !document.hidden && !reduced.matches && level() !== 'reduced' && !signal.aborted;

  function cancel() {
    revision++;
    timeline?.revert();
    timeline = null;
  }

  function suspend() {
    cancel();
    onSuspend?.();
  }

  const check = () => { if (!allowed()) suspend(); };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      check();
      if (visible && firstEntry) {
        const enter = firstEntry;
        firstEntry = null;
        enter();
      }
    });
    observer.observe(root);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }
  for (const target of [quality, reduced, compact]) {
    target.addEventListener('change', check, { signal });
  }
  document.addEventListener('visibilitychange', check, { signal });
  window.addEventListener('pagehide', suspend, { signal });
  signal.addEventListener('abort', suspend, { once: true });

  return {
    cancel,
    async play(build, complete) {
      cancel();
      const ticket = revision;
      if (!allowed()) return false;
      try {
        animeModule ??= import('../vendor/animejs/anime.esm.min.js');
        const { createTimeline } = await animeModule;
        if (ticket !== revision || !allowed()) return false;
        timeline = createTimeline({ autoplay: false, ...(complete && { onComplete: complete }) });
        build(timeline, level());
        timeline.play();
        return true;
      } catch {
        if (ticket === revision) cancel();
        return false;
      }
    },
  };
}

export function bindStageButtons(group, stages, select, signal, styleButton) {
  const buttons = stages.map((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.stageIndex = String(index);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-controls', group.dataset.controls);
    if (styleButton) styleButton(button, item, index);
    else button.textContent = item.label;
    return button;
  });
  group.replaceChildren(...buttons);

  group.addEventListener('click', event => {
    const button = event.target.closest('button[data-stage-index]');
    if (button) select(Number(button.dataset.stageIndex));
  }, { signal });
  group.addEventListener('keydown', event => {
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    let next;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (index + 1) % buttons.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (index - 1 + buttons.length) % buttons.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = buttons.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    buttons[next].focus();
    select(next);
  }, { signal });
  return {
    buttons,
    activate(active) {
      for (const [index, button] of buttons.entries()) {
        button.setAttribute('aria-pressed', String(index === active));
      }
    },
  };
}
