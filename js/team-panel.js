import { getTeamPresentation, saveTeamMember, saveTeamPhoto } from './repositories/settings-store.js';
import { decodeImage, encodeCanvas, imageCanvas } from './image-media.js';
import { professionalLinks, teamPhoto, teamTerms, TEAM_KEY } from './team-data.js';

const form = document.getElementById('team-form');
const editor = form.querySelector('fieldset');
const selector = document.getElementById('team-member');
const add = document.getElementById('team-add');
const message = document.getElementById('team-message');
let team = [];
let profile;
const presentation = document.querySelector('#team-presentation-form');
const presentationMessage = document.querySelector('#team-presentation-message');

function photoField(input, previewId, removeId, status, size = 720) {
  const preview = document.getElementById(previewId);
  const remove = document.getElementById(removeId);
  let saved;
  let previewUrl;

  function show(blob) {
    const previous = previewUrl;
    previewUrl = blob ? URL.createObjectURL(blob) : '';
    if (previewUrl) preview.src = previewUrl;
    else preview.removeAttribute('src');
    preview.hidden = remove.disabled = !previewUrl;
    if (previous) URL.revokeObjectURL(previous);
  }

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (file && !teamPhoto(file)) {
      input.value = '';
      status.textContent = 'Selecciona una fotografía PNG, JPEG o WebP de hasta 8 MB.';
      show(saved);
      return;
    }
    show(file ?? saved);
    status.textContent = '';
  });
  remove.addEventListener('click', () => {
    saved = null;
    input.value = '';
    show(null);
    status.textContent = 'Guarda para aplicar el cambio de fotografía.';
  });
  return {
    reset(photo) {
      saved = teamPhoto(photo);
      input.value = '';
      show(saved);
    },
    async read() {
      const file = input.files[0];
      return file ? encodeCanvas(imageCanvas(await decodeImage(file), size), 'image/webp', .84) : saved;
    },
  };
}

const primary = photoField(form.elements.photo, 'team-preview', 'team-remove-photo', message);
const secondary = photoField(form.elements.secondaryPhoto, 'team-secondary-preview', 'team-remove-secondary', message);
const institution = photoField(presentation.elements.photo, 'team-presentation-preview', 'team-remove-presentation', presentationMessage, 1280);

function notify() {
  if (typeof BroadcastChannel !== 'function') return;
  const channel = new BroadcastChannel(TEAM_KEY);
  channel.postMessage('updated');
  channel.close();
}

function edit(member) {
  profile = member;
  for (const key of ['name', 'role', 'bio', 'order', 'professionalNote']) form.elements[key].value = member[key] ?? '';
  for (const key of ['specialties', 'technologies']) form.elements[key].value = teamTerms(member[key]).join(', ');
  for (const key of ['visible', 'provisional']) form.elements[key].checked = member[key];
  for (const { id } of professionalLinks) form.elements[id].value = member.links[id] ?? '';
  primary.reset(member.photo);
  secondary.reset(member.secondaryPhoto);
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

form.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = form.elements;
  const next = {
    id: profile.id, name: fields.name.value, role: fields.role.value, bio: fields.bio.value,
    specialties: fields.specialties.value, technologies: fields.technologies.value, professionalNote: fields.professionalNote.value,
    links: Object.fromEntries(professionalLinks.map(({ id }) => [id, fields[id].value])),
    order: fields.order.valueAsNumber, visible: fields.visible.checked, provisional: fields.provisional.checked,
  };
  editor.disabled = selector.disabled = add.disabled = true;
  try {
    [next.photo, next.secondaryPhoto] = await Promise.all([primary.read(), secondary.read()]);
    team = await saveTeamMember(next);
    renderSelector(next.id);
    edit(team.find(member => member.id === next.id));
    message.textContent = 'Ficha guardada.';
    notify();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    editor.disabled = selector.disabled = add.disabled = false;
  }
});

presentation.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = presentation.querySelector('fieldset');
  fields.disabled = true;
  try {
    institution.reset(await saveTeamPhoto(await institution.read()));
    presentationMessage.textContent = 'Fotografía del equipo guardada.';
    notify();
  } catch (error) {
    presentationMessage.textContent = error.message;
  } finally {
    fields.disabled = false;
  }
});

getTeamPresentation().then(({ members, photo }) => {
  team = members;
  if (team.length) {
    renderSelector(team[0].id);
    edit(team[0]);
  }
  institution.reset(photo);
  presentation.querySelector('fieldset').disabled = false;
  add.disabled = false;
}).catch(() => { message.textContent = 'No se pudieron recuperar los perfiles locales.'; });
