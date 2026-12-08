export const TEAM_KEY = 'fft_team_v1';

export const professionalLinks = [
  { id: 'linkedin', name: 'LinkedIn' },
  { id: 'github', name: 'GitHub' },
  { id: 'website', name: 'Sitio profesional' },
];

export const initialTeam = [
  {
    id: 'provisional-a',
    name: 'Arquitectura y Desarrollo Web (Demo)',
    role: '',
    specialties: ['Sistemas web a medida', 'Arquitectura modular'],
    technologies: ['JavaScript', 'Node.js', 'Docker'],
    bio: 'Ficha de demostración del prototipo para previsualizar cómo se presentan especialidad, tecnologías y descripción desplegable antes de publicar los perfiles confirmados.',
    links: {},
    photo: null,
    order: 1,
    visible: true,
    provisional: true,
  },
  {
    id: 'provisional-b',
    name: 'Infraestructura y Automatización (Demo)',
    role: '',
    specialties: ['Despliegue VPS', 'Flujos automatizados'],
    technologies: ['Linux', 'Docker Compose', 'Nginx'],
    bio: 'Ficha de demostración del prototipo para mostrar la estructura de equipo y el detalle interactivo sin publicar datos personales todavía.',
    links: {},
    photo: null,
    order: 2,
    visible: true,
    provisional: true,
  },
];

export function professionalUrl(value) {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function sortTeam(members) {
  return [...members].sort((a, b) => a.order - b.order);
}

export function teamTerms(value) {
  const terms = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return [...new Set(terms.filter(term => typeof term === 'string').map(term => term.trim()).filter(Boolean))]
    .slice(0, 8).map(term => term.slice(0, 42));
}

export function teamPhoto(value) {
  return value instanceof Blob && value.size > 0 && value.size <= 8 * 1024 ** 2 &&
    ['image/png', 'image/jpeg', 'image/webp'].includes(value.type) ? value : null;
}

export function readTeamSetting(value) {
  if (Array.isArray(value)) return { members: sortTeam(value), photo: null };
  return { members: sortTeam(Array.isArray(value?.members) ? value.members : initialTeam), photo: teamPhoto(value?.photo) };
}

export function validateTeamMember(member) {
  const name = member.name.trim();
  const role = member.role.trim();
  const bio = member.bio.trim();
  if (!name || name.length > 100 || role.length > 90 || bio.length > 360) {
    throw new Error('Revisa el nombre y la longitud de los textos de la ficha.');
  }
  if (!Number.isInteger(member.order) || member.order < 1 || member.order > 999) {
    throw new Error('Escribe un orden entre 1 y 999.');
  }
  const links = {};
  for (const { id, name: label } of professionalLinks) {
    const value = member.links[id]?.trim();
    if (!value) continue;
    const url = professionalUrl(value);
    if (!url) throw new Error(label + ' requiere un enlace HTTPS válido.');
    links[id] = url;
  }
  const { specialties, technologies, professionalNote, secondaryPhoto, ...core } = member;
  const profile = { ...core, name, role, bio, links, photo: teamPhoto(member.photo) };
  const specialtiesList = teamTerms(specialties);
  const technologyList = teamTerms(technologies);
  const note = typeof professionalNote === 'string' ? professionalNote.trim().slice(0, 110) : '';
  const alternate = teamPhoto(secondaryPhoto);
  if (specialtiesList.length) profile.specialties = specialtiesList;
  if (technologyList.length) profile.technologies = technologyList;
  if (note) profile.professionalNote = note;
  if (alternate) profile.secondaryPhoto = alternate;
  return profile;
}
