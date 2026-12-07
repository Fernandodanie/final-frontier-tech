import { getTeam } from './banners.repository.js';
import { initialTeam, professionalLinks, professionalUrl, TEAM_KEY } from './team-data.js';

const grid = document.querySelector('[data-team]');
let urls = new Set();
let refreshVersion = 0;
let channel;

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

function renderTeam(members) {
  const nextUrls = new Set();
  const visible = members.filter(profile => profile.visible);
  if (!visible.length) {
    grid.replaceChildren(element('p', 'team-empty', 'Los perfiles del equipo se anunciarán próximamente.'));
  } else {
    try {
      const cards = visible.map((profile, index) => renderProfile(profile, nextUrls, index));
      grid.replaceChildren(...cards);
    } catch (error) {
      revokePhotos(nextUrls);
      throw error;
    }
  }
  revokePhotos(urls);
  urls = nextUrls;
}

function renderProfile(profile, photos, index) {
  const card = element('article', 'team-card');
  card.style.setProperty('--team-order', Math.min(index, 5));
  const portrait = element('div', 'team-card__portrait');
  if (profile.photo instanceof Blob) {
    const image = document.createElement('img');
    const url = URL.createObjectURL(profile.photo);
    photos.add(url);
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    portrait.append(image);
  } else {
    const initials = profile.provisional ? 'FFT' : profile.name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('');
    portrait.setAttribute('aria-hidden', 'true');
    portrait.append(element('span', 'team-card__initials', initials));
  }
  const body = element('div', 'team-card__body');
  if (profile.provisional) body.append(element('p', 'team-card__status', 'Ficha provisional'));
  body.append(element('h4', 'team-card__name', profile.name));
  if (profile.role) body.append(element('p', 'team-card__role', profile.role));
  if (profile.bio) body.append(element('p', 'team-card__bio', profile.bio));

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
  const members = await getTeam().catch(() => initialTeam);
  if (version === refreshVersion) renderTeam(members);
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
  if (!event.persisted) revokePhotos(urls);
});
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  watchTeam();
  refreshTeam();
});
