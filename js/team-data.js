export const TEAM_KEY = 'fft_team_v1';

export const professionalLinks = [
  { id: 'linkedin', name: 'LinkedIn' },
  { id: 'github', name: 'GitHub' },
  { id: 'website', name: 'Sitio profesional' },
];

export const initialTeam = ['A', 'B'].map((letter, index) => ({
  id: 'provisional-' + letter.toLowerCase(),
  name: 'Perfil provisional ' + letter,
  role: '',
  bio: 'Nombre, especialidad y fotografía por confirmar.',
  links: {},
  photo: null,
  order: index + 1,
  visible: true,
  provisional: true,
}));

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
  return { ...member, name, role, bio, links };
}
