import { PRODUCT_STAGES as stages } from './technology-experience-data.js';
import { bindStageButtons, experienceMotion } from './experience-motion.js';

export function initCodeToProduct(root, signal) {
  const label = root.querySelector('[data-build-artifact]');
  const title = root.querySelector('[data-build-title]');
  const copy = root.querySelector('[data-build-description]');
  const status = root.querySelector('[data-build-status]');
  const views = [...root.querySelectorAll('[data-build-view]')];
  const groups = new Map(views.map(view => [view.dataset.buildView, view]));
  const motion = experienceMotion(root, { signal });
  let active = -1;

  function select(index) {
    if (active === index) return;
    const previous = active;
    active = index;
    const stage = stages[index];
    const view = groups.get(stage.id);
    motion.cancel();
    root.dataset.buildStage = stage.id;
    for (const item of views) item.hidden = item !== view;
    selection.activate(index);
    label.textContent = stage.artifact;
    title.textContent = stage.title;
    copy.textContent = stage.description;
    if (previous < 0) return;
    status.textContent = `${stage.label}. ${stage.title}.`;
    motion.play((timeline, level) => {
      const full = level === 'high';
      const direction = index > previous ? 1 : -1;
      timeline.add(view, {
        x: [(full ? 16 : 6) * direction, 0],
        scale: [full ? .97 : .99, 1],
        opacity: [.62, 1],
        duration: full ? 335 : 210,
        ease: 'outCubic',
      }, 0);
      if (full) {
        [...view.querySelectorAll('[data-build-piece]')].forEach((piece, order) => {
          timeline.add(piece, {
            y: [9, 0], opacity: [.7, 1], duration: 245, ease: 'outQuad',
          }, 55 + order * 40);
        });
      }
    });
  }

  const selection = bindStageButtons(root.querySelector('[data-build-options]'), stages, select, signal);
  select(0);
  root.dataset.experienceReady = '';
}
