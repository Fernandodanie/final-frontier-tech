import { BRAND_KEY, readBrand } from './brand.js';
import { contactEmail, contactNetworks, profileUrl, whatsappNumber } from './contact-channels.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const glyphs = '/assets/images/social-icons.svg';

export function initSocialChannels() {
  const status = document.querySelector('[data-social-status]');
  const lists = document.querySelectorAll('[data-social-channels]');

  function render() {
    const brand = readBrand();
    const phone = whatsappNumber(brand.whatsapp);
    const email = contactEmail(brand.email);
    const hours = typeof brand.hours === 'string' && brand.hours.trim();
    const hrefs = new Map(contactNetworks.map(channel => [
      channel.id, channel.id === 'whatsapp'
        ? (phone ? 'https://wa.me/' + phone.slice(1) : '')
        : profileUrl(channel, brand.social?.[channel.id]),
    ]));
    document.querySelector('[data-contact-email]').textContent = email || 'contacto@finalfrontier.tech (demo)';
    document.querySelector('[data-contact-whatsapp]').textContent = phone || 'Canal demo interactivo';
    document.querySelector('[data-contact-hours]').textContent = hours || 'Lun.–vie., 09:00–17:00 (referencia)';
    status.textContent = [...hrefs.values()].every(Boolean)
      ? 'Canales de FFT.'
      : 'Canales en modo prototipo · Selecciona cualquiera para ver su vista previa.';

    for (const list of lists) {
      const entries = list.dataset.socialChannels === 'compact' ? contactNetworks.filter(channel => channel.compact) : contactNetworks;
      list.replaceChildren(...entries.map(channel => makeLink(channel, hrefs.get(channel.id))));
    }
  }

  function makeLink(channel, href) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = href || '#canales-sociales';
    const label = href ? channel.name : channel.name + ' · Vista previa (prototipo)';
    link.setAttribute('aria-label', label);
    link.title = label;
    link.dataset.channel = channel.id;
    if (href) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const cta = document.createElement('a');
        cta.href = '#contact-form';
        cta.textContent = 'Probar consulta demo ↗';
        status.replaceChildren(
          document.createTextNode(`${channel.name} (modo prototipo): aquí enlazará el canal oficial de FFT. `),
          cta,
        );
        link.closest('dialog')?.close('selected');
      });
    }
    const icon = document.createElementNS(SVG_NS, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', glyphs + '#' + channel.id);
    icon.append(use);
    link.append(icon);
    item.append(link);
    return item;
  }

  render();
  window.addEventListener('storage', event => { if (event.key === BRAND_KEY || event.key === null) render(); });
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
}
