import { applyBrand, defaults, FFT_LOGO, readBrand, saveBrand } from './brand.js';
import { contactNetworks, profileUrl, whatsappNumber } from './contact-channels.js';

const form = document.querySelector('#brand-form');
const message = document.querySelector('#message');
const preview = document.querySelector('#logo-preview');
const upload = document.querySelector('#logo');
const fields = ['name', 'accent', 'dark', 'email', 'hours', 'whatsapp'];
const brand = readBrand();
const networks = contactNetworks.filter(channel => channel.domains);
const profileFields = document.querySelector('[data-profile-fields]');
let selection = 0;

function renderFields() {
  for (const key of fields) form.elements[key].value = brand[key] ?? '';
  for (const channel of networks) form.elements[channel.id].value = brand.social?.[channel.id] ?? '';
  preview.src = brand.logo || FFT_LOGO;
}

function useDefaultLogo() {
  selection++;
  upload.value = '';
  brand.logo = '';
  preview.src = FFT_LOGO;
}

upload.addEventListener('change', async () => {
  const request = ++selection;
  const file = upload.files[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1048576) {
    message.textContent = 'Selecciona una imagen válida de hasta 1 MB.';
    return;
  }
  try {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    if (request !== selection) return;
    brand.logo = data;
    preview.src = data;
    message.textContent = 'Logo listo para guardar.';
  } catch {
    if (request === selection) message.textContent = 'No se pudo leer la imagen elegida.';
  }
});

document.querySelector('#remove-logo').addEventListener('click', () => {
  useDefaultLogo();
  message.textContent = 'Logo FFT seleccionado. Guarda para aplicar el cambio.';
});

document.querySelector('#brand-preset').addEventListener('click', () => {
  form.elements.accent.value = defaults.accent;
  form.elements.dark.value = defaults.dark;
  message.textContent = 'Preset cargado en el formulario. Guarda para aplicarlo.';
});

for (const channel of networks) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'url';
  input.name = channel.id;
  input.maxLength = 400;
  input.placeholder = 'https://' + channel.domains[0] + '/…';
  label.append(channel.name, input);
  profileFields.append(label);
}

form.addEventListener('input', event => event.target.setCustomValidity?.(''));
form.addEventListener('submit', event => {
  event.preventDefault();
  const whatsapp = form.elements.whatsapp;
  if (whatsapp.value.trim() && !whatsappNumber(whatsapp.value)) {
    whatsapp.setCustomValidity('Incluye el signo + y el código del país.');
    whatsapp.reportValidity();
    return;
  }
  const social = { ...readBrand().social };
  for (const channel of networks) {
    const input = form.elements[channel.id];
    const value = input.value.trim();
    const url = profileUrl(channel, value);
    if (value && !url) {
      input.setCustomValidity('Introduce una URL HTTPS de ' + channel.name + '.');
      input.reportValidity();
      return;
    }
    social[channel.id] = url;
  }
  try {
    for (const key of fields) brand[key] = form.elements[key].value.trim();
    brand.whatsapp = whatsappNumber(brand.whatsapp);
    saveBrand({ ...readBrand(), ...brand, social });
    applyBrand();
    message.textContent = 'Identidad guardada.';
  } catch {
    message.textContent = 'No se pudo guardar la configuración.';
  }
});

renderFields();
