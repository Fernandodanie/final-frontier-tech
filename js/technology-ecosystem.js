import { TECHNOLOGY_ECOSYSTEM as services } from './technology-experience-data.js';
import { bindStageButtons, experienceMotion } from './experience-motion.js';

const SVG = 'http://www.w3.org/2000/svg';
const center = [50, 50];

function drawLink(group, from, to) {
  const path = document.createElementNS(SVG, 'path');
  const start = from.point;
  const end = to?.point ?? center;
  const midpoint = (start[0] + end[0]) / 2;
  path.setAttribute('d', `M${start.join(' ')} C${midpoint} ${start[1]} ${midpoint} ${end[1]} ${end.join(' ')}`);
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  if (to) {
    path.dataset.from = from.id;
    path.dataset.to = to.id;
  } else {
    path.dataset.spoke = from.id;
  }
  group.append(path);
  return path;
}

export function initEcosystem(root, signal) {
  const group = root.querySelector('[data-ecosystem-options]');
  const links = root.querySelector('[data-ecosystem-links]');
  const spokes = services.map(service => drawLink(links, service));
  const relatedPaths = services.flatMap(service => service.links.map(id =>
    drawLink(links, service, services.find(item => item.id === id))));
  const info = root.querySelector('[data-ecosystem-info]');
  const category = root.querySelector('[data-ecosystem-category]');
  const title = root.querySelector('[data-ecosystem-title]');
  const description = root.querySelector('[data-ecosystem-description]');
  const upcoming = root.querySelector('[data-ecosystem-upcoming]');
  const detail = root.querySelector('[data-ecosystem-detail]');
  const contact = root.querySelector('[data-ecosystem-contact]');
  const related = root.querySelector('[data-ecosystem-related]');
  const flow = root.querySelector('[data-ecosystem-flow]');
  const status = root.querySelector('[data-ecosystem-status]');
  const motion = experienceMotion(root, { signal });
  let active = -1;

  function select(index) {
    if (active === index) return;
    const before = active;
    active = index;
    const service = services[index];
    const nameList = service.links.map(id => services.find(item => item.id === id).label);
    selection.activate(index);
    for (const [i, button] of selection.buttons.entries()) {
      button.toggleAttribute('data-related', service.links.includes(services[i].id));
    }
    const lit = [];
    for (const path of [...spokes, ...relatedPaths]) {
      const current = (path.dataset.spoke ?? path.dataset.from) === service.id;
      path.toggleAttribute('data-current', current);
      if (current) lit.push(path);
    }
    category.textContent = service.category;
    title.textContent = service.title;
    description.textContent = service.description;
    upcoming.textContent = service.upcoming;
    upcoming.hidden = !service.upcoming;
    detail.href = service.detailHref;
    contact.href = service.contactHref;
    related.textContent = nameList.join(' · ');
    flow.hidden = service.id !== 'ventas';
    if (before < 0) return;
    status.textContent = `${service.label}. Relaciones conceptuales con ${nameList.join(', ')}.`;
    motion.play((timeline, level) => {
      const full = level === 'high';
      timeline.add(info, { x: [full ? 10 : 4, 0], opacity: [.76, 1], duration: full ? 325 : 220, ease: 'outCubic' }, full ? 45 : 0);
      timeline.add(lit, { opacity: [.35, 1], duration: full ? 280 : 195, ease: 'outQuad' }, 0);
      if (full) timeline.add(selection.buttons[index].firstElementChild, { scale: [1.1, 1], duration: 210, ease: 'outQuad' }, 0);
    });
  }

  const selection = bindStageButtons(group, services, select, signal, (button, service) => {
    button.dataset.solution = service.id;
    button.style.setProperty('--node-x', service.point[0] + '%');
    button.style.setProperty('--node-y', service.point[1] + '%');
    const icon = document.createElementNS(SVG, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', '#fft-tech-' + service.icon);
    icon.append(use);
    const label = document.createElement('span');
    label.textContent = service.label;
    button.append(icon, label);
  });
  select(0);
  root.dataset.experienceReady = '';
}
