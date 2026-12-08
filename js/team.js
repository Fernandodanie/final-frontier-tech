import { getTeamPresentation } from './banners.repository.js';
import { initialTeam, professionalLinks, professionalUrl, teamPhoto, teamTerms, TEAM_KEY } from './team-data.js';
import { experienceMotion } from './experience-motion.js';

const grid = document.querySelector('[data-team]');
const groupPhoto = document.querySelector('[data-team-photo]');
const groupArt = document.querySelector('[data-team-art]');
const groupCaption = document.querySelector('[data-team-caption]');
const controller = new AbortController();
const motion = experienceMotion(grid, {
  signal: controller.signal,
  onEnter: () => {
    entered = true;
    revealProfiles();
  },
});
let urls = new Set();
let refreshVersion = 0;
let channel;
let entered = false;
let animated = false;

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function revokePhotos(photos) {
  for (const url of photos) URL.revokeObjectURL(url);
  photos.clear();
}

function portraitUrl(blob, photos) {
  if (!teamPhoto(blob)) return '';
  const url = URL.createObjectURL(blob);
  photos.add(url);
  return url;
}

function renderTeam({ members, photo }) {
  const nextUrls = new Set();
  const visible = members.filter(profile => profile.visible);
  if (!visible.length) {
    grid.replaceChildren(element('p', 'team-empty', 'Los perfiles del equipo se anunciarán próximamente.'));
  } else {
    try {
      const cards = visible.map(profile => renderProfile(profile, nextUrls));
      grid.replaceChildren(...cards);
    } catch (error) {
      revokePhotos(nextUrls);
      throw error;
    }
  }
  const group = portraitUrl(photo, nextUrls);
  if (group) groupPhoto.src = group;
  else groupPhoto.removeAttribute('src');
  groupPhoto.hidden = !group;
  groupArt.hidden = Boolean(group);
  groupCaption.textContent = group ? 'Equipo de Final Frontier Tech' : 'Identidad institucional de Final Frontier Tech';
  revokePhotos(urls);
  urls = nextUrls;
  if (entered) revealProfiles();
}

function revealProfiles() {
  const cards = [...grid.querySelectorAll('.team-card')];
  if (!cards.length || animated) return;
  animated = true;
  motion.play((timeline, level) => {
    const full = level === 'high';
    for (const [index, card] of cards.entries()) {
      if (index >= 6) break;
      const offset = index * (full ? 65 : 24);
      timeline.add(card, { y: [full ? 14 : 6, 0], opacity: [.75, 1], duration: full ? 410 : 260, ease: 'outCubic' }, offset);
      const specialties = card.querySelector('.team-card__specialties');
      if (full && specialties) timeline.add(specialties, { opacity: [.5, 1], duration: 275 }, offset + 105);
    }
  });
}

function renderProfile(profile, photos) {
  const card = element('article', 'team-card');
  const portrait = element('div', 'team-card__portrait');
  const primary = portraitUrl(profile.photo, photos);
  const secondary = portraitUrl(profile.secondaryPhoto, photos);
  if (primary || secondary) {
    const image = document.createElement('img');
    image.src = primary || secondary;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    portrait.append(image);
    if (primary && secondary) {
      const toggle = element('button', 'team-card__alternate', 'Foto alternativa');
      toggle.type = 'button';
      toggle.setAttribute('aria-pressed', 'false');
      toggle.addEventListener('click', () => {
        const selected = toggle.getAttribute('aria-pressed') !== 'true';
        toggle.setAttribute('aria-pressed', String(selected));
        image.src = selected ? secondary : primary;
        motion.play(timeline => timeline.add(image, { opacity: [.76, 1], duration: 220, ease: 'outQuad' }));
      });
      portrait.append(toggle);
    }
  } else {
    const initials = profile.provisional ? 'FFT' : profile.name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('');
    portrait.setAttribute('aria-hidden', 'true');
    portrait.append(element('span', 'team-card__initials', initials));
  }
  const body = element('div', 'team-card__body');
  if (profile.provisional) body.append(element('p', 'team-card__status', 'Ficha provisional'));
  body.append(element('h4', 'team-card__name', profile.name));
  if (profile.role) body.append(element('p', 'team-card__role', profile.role));
  const specialties = teamTerms(profile.specialties);
  if (specialties.length) body.append(element('p', 'team-card__specialties', specialties.join(' · ')));
  if (profile.bio) {
    const excerpt = element('p', 'team-card__bio', profile.bio);
    body.append(excerpt);
    if (!profile.provisional || profile.bio.length > 52) {
      excerpt.setAttribute('aria-hidden', 'true');
      const details = element('details', 'team-card__description');
      details.append(element('summary', '', 'Leer descripción'), element('p', '', profile.bio));
      body.append(details);
    }
  }
  if (typeof profile.professionalNote === 'string' && profile.professionalNote) body.append(element('p', 'team-card__note', profile.professionalNote));
  const technologies = teamTerms(profile.technologies);
  if (technologies.length) {
    const tags = element('ul', 'team-card__technologies');
    tags.setAttribute('aria-label', 'Tecnologías');
    for (const technology of technologies) tags.append(element('li', '', technology));
    body.append(tags);
  }

  const links = element('ul', 'team-card__links');
  for (const { id, name } of professionalLinks) {
    const href = professionalUrl(profile.links[id] ?? '');
    if (!href) continue;
    const item = document.createElement('li');
    const link = element('a', '', name);
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    links.append(item);
  }
  if (links.children.length) body.append(links);
  card.append(portrait, body);
  return card;
}

async function refreshTeam() {
  const version = ++refreshVersion;
  const team = await getTeamPresentation().catch(() => ({ members: initialTeam, photo: null }));
  if (version === refreshVersion) renderTeam(team);
}

function watchTeam() {
  if (typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel(TEAM_KEY);
    channel.addEventListener('message', refreshTeam);
  }
}

refreshTeam();
watchTeam();
addEventListener('pagehide', event => {
  refreshVersion++;
  channel?.close();
  if (!event.persisted) {
    controller.abort();
    revokePhotos(urls);
  }
});
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  watchTeam();
  refreshTeam();
});
