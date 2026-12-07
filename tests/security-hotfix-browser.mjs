import assert from 'node:assert/strict';
import { openTestBrowser, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2] ?? 9264);
const origin = 'http://localhost:5500';
const { page, navigate, close, version } = await openTestBrowser(port);
const errors = [];
page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));

async function until(expression) {
  for (let attempt = 0; attempt < 85; attempt++) {
    if (await page.evaluate(expression)) return;
    await wait(45);
  }
  throw new Error('Tiempo agotado: ' + expression);
}

async function key(key, windowsVirtualKeyCode) {
  const event = { key, code: key, windowsVirtualKeyCode };
  await page.call('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
}

try {
  await page.call('Network.enable');
  await page.call('Network.setBlockedURLs', { urls: ['*orbital-software-mobile.webp'] });
  await page.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await navigate(origin + '/?quality=lite');
  await until('document.querySelectorAll(".hero__indicators button").length === 6');
  await until('document.querySelector(".backdrop.is-current img")?.currentSrc.endsWith("orbital-software-tablet.webp") && document.querySelector(".backdrop.is-current img").naturalWidth > 0');
  await page.call('Network.setBlockedURLs', { urls: [] });
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await navigate(origin + '/admin.html');
  await until('document.querySelectorAll(".banner-card").length === 6');

  const card = await page.evaluate(`(async () => {
    const { createConverterVariantCard } = await import('/js/image-converter.js');
    const name = 'foto <equipo> "edición".webp';
    const card = createConverterVariantCard({ key: 'test', name, url: '/assets/images/fft-orbita.webp',
      formatLabel: 'Formato <demo>', compatLabel: 'Compatible', reductionText: '—' }, false);
    document.body.append(card);
    const result = {
      text: card.querySelector('.converter-variant-card__name').textContent,
      attr: card.querySelector('img').alt,
      format: card.querySelector('.converter-variant-card__format').textContent,
      elements: card.querySelectorAll('equipo, demo').length,
    };
    card.remove();
    return result;
  })()`);
  assert.deepEqual(card, {
    text: 'foto <equipo> "edición".webp',
    attr: 'Miniatura de foto <equipo> "edición".webp',
    format: 'Formato <demo>',
    elements: 0,
  });

  await page.evaluate('document.querySelector("#tab-btn-banners").focus()');
  await key('ArrowRight', 39);
  await until('document.activeElement.id === "tab-btn-wizard"');
  await key('Enter', 13);
  await until('document.querySelector("#tab-btn-wizard").getAttribute("aria-selected") === "true"');
  await page.evaluate('document.querySelector("#tab-btn-banners").click()');
  await until('document.querySelectorAll(".banner-card").length === 6');
  await page.evaluate(`(() => {
    const trigger = document.querySelector('.btn-delete-action');
    trigger.focus();
    trigger.click();
  })()`);
  await until('document.activeElement.id === "btn-cancel-del-banner"');
  await key('Tab', 9);
  await until('document.activeElement.id === "btn-confirm-del-banner"');
  await key('Escape', 27);
  await until('!document.querySelector("#modal-delete-banner").open && document.activeElement.classList.contains("btn-delete-action")');
  await page.evaluate('document.querySelector(".btn-preview-action").click()');
  await until('document.querySelector("#wizard-preview-iframe")?.contentDocument?.querySelector(".slide:not([hidden]):not([inert]) .slide__title")?.textContent.includes("Sistemas web")');
  assert.deepEqual(errors, []);
  console.log(`${version.Browser}: seis banners, respaldo tablet, nombres de archivo literales, pestañas, foco modal y previsualización del primer banner.`);
} finally {
  await close();
}
