import { getTeam, saveTeamMember } from './banners.repository.js';
import { decodeImage, encodeCanvas, imageCanvas } from './image-media.js';
import { professionalLinks, TEAM_KEY } from './team-data.js';

const form = document.getElementById('team-form');
const editor = form.querySelector('fieldset');
const selector = document.getElementById('team-member');
const add = document.getElementById('team-add');
const removePhoto = document.getElementById('team-remove-photo');
const preview = document.getElementById('team-preview');
const message = document.getElementById('team-message');
const photoInput = form.elements.photo;
let team = [];
let profile;
let photo;
let previewUrl;

function previewPhoto(blob) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  preview.hidden = !blob;
  removePhoto.disabled = !blob;
  if (blob) {
    previewUrl = URL.createObjectURL(blob);
    preview.src = previewUrl;
  } else {
    previewUrl = '';
    preview.removeAttribute('src');
  }
}

function edit(member) {
  profile = member;
  photo = member.photo;
  for (const key of ['name', 'role', 'bio', 'order']) form.elements[key].value = member[key];
  for (const key of ['visible', 'provisional']) form.elements[key].checked = member[key];
  for (const { id } of professionalLinks) form.elements[id].value = member.links[id] ?? '';
  photoInput.value = '';
  previewPhoto(photo);
  editor.disabled = false;
}

function renderSelector(id) {
  const options = team.map(member => new Option(member.name + (member.visible ? '' : ' · Oculto'), member.id));
  selector.replaceChildren(...options);
  selector.value = id;
}

selector.addEventListener('change', () => {
  edit(team.find(member => member.id === selector.value));
  message.textContent = '';
});
add.addEventListener('click', () => {
  const id = crypto.randomUUID();
  renderSelector('');
  selector.add(new Option('Nueva ficha', id));
  selector.value = id;
  edit({ id, name: '', role: '', bio: '', links: {}, photo: null, order: Math.min(999, (team.at(-1)?.order ?? 0) + 1), visible: true, provisional: false });
  message.textContent = '';
  form.elements.name.focus();
});

photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  if (file && (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 ** 2)) {
    photoInput.value = '';
    message.textContent = 'Selecciona una fotografía PNG, JPEG o WebP de hasta 8 MB.';
    previewPhoto(photo);
    return;
  }
  message.textContent = '';
  previewPhoto(file ?? photo);
});
removePhoto.addEventListener('click', () => {
  photo = null;
  photoInput.value = '';
  previewPhoto(null);
  message.textContent = 'Guarda la ficha para aplicar el cambio de fotografía.';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = form.elements;
  const file = photoInput.files[0];
  const next = {
    id: profile.id, name: fields.name.value, role: fields.role.value, bio: fields.bio.value,
    links: Object.fromEntries(professionalLinks.map(({ id }) => [id, fields[id].value])),
    order: fields.order.valueAsNumber, visible: fields.visible.checked, provisional: fields.provisional.checked,
  };
  editor.disabled = selector.disabled = add.disabled = true;
  try {
    next.photo = file ? await encodeCanvas(imageCanvas(await decodeImage(file), 720), 'image/webp', .84) : photo;
    team = await saveTeamMember(next);
    renderSelector(next.id);
    edit(team.find(member => member.id === next.id));
    message.textContent = 'Ficha guardada.';
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(TEAM_KEY);
      channel.postMessage('updated');
      channel.close();
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    editor.disabled = selector.disabled = add.disabled = false;
  }
});

getTeam().then(members => {
  team = members;
  renderSelector(team[0].id);
  edit(team[0]);
  add.disabled = false;
}).catch(() => { message.textContent = 'No se pudieron recuperar los perfiles locales.'; });
