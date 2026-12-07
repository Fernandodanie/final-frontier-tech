import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openTestBrowser, wait } from './browser-cdp.mjs';
import { COMMERCIAL_SERVICES } from '../js/commercial-services.js';

const port = Number(process.argv[2] || 9264);
const output = process.argv[3] || 'docs/qa-fase-52';
const engine = process.argv[4] || 'chromium';
const captureScreenshots = !process.argv.includes('--solo-informe');
const origin = 'http://localhost:5500';
const dimensions = [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [768, 1024],
  [430, 932], [390, 844], [360, 800], [320, 740], [320, 568]];
const report = { matrix: [], checks: [], errors: [], failedRequests: [] };

function monitor(page) {
  page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
    report.errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
  });
  page.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') report.errors.push(args.map(arg => arg.value ?? arg.description).join(' '));
  });
  page.on('Log.entryAdded', ({ entry }) => {
    if (entry.level === 'error') report.errors.push(entry.text);
  });
  page.on('Network.responseReceived', ({ response }) => {
    if (response.status >= 400) report.failedRequests.push({ url: response.url, code: response.status });
  });
  page.on('Network.loadingFailed', ({ canceled, errorText }) => {
    if (!canceled) report.failedRequests.push({ error: errorText });
  });
  return page.call('Network.enable');
}

async function until(page, expression) {
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      if (await page.evaluate(expression)) return;
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context/i.test(error.message)) throw error;
    }
    await wait(32);
  }
  throw new Error('Tiempo de espera: ' + expression);
}

function click(page, selector) {
  return page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}

function reduced(page, matches = true) {
  return page.call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: matches ? 'reduce' : 'no-preference' }],
  });
}

async function setViewport(page, width, height, mobile = width <= 768) {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
}

async function screenshot(page, name) {
  if (!captureScreenshots) return;
  const { data } = await page.call('Page.captureScreenshot', { format: 'webp', quality: 90 });
  await writeFile(join(output, name + '.webp'), Buffer.from(data, 'base64'));
}

const activeTitle = 'document.querySelector(".hero__slides .slide:not([hidden]):not([inert]) .slide__title")?.textContent';
const currentPhoto = 'document.querySelector(".backdrop.is-current img")';
const indicators = '.hero__indicators button';
const position = (page, selector) => page.evaluate(`
  document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ behavior: 'instant', block: 'start' })
`);

async function showBanner(page, service, index) {
  await click(page, `${indicators}:nth-child(${index + 1})`);
  await until(page, `${currentPhoto}?.currentSrc.includes("orbital-${service.artwork}") &&
    ${currentPhoto}?.naturalWidth > 0 && document.querySelectorAll(".hero__slides .slide:not([hidden])").length === 1`);
  assert.equal(await page.evaluate(activeTitle), service.title.join(' '));
  assert.equal(await page.evaluate(`document.querySelector('${indicators}[aria-current]').getAttribute('aria-label')`),
    `Mostrar banner ${index + 1}: ${service.title.join(' ')}`);
}

const heroGeometry = `(() => {
  const errors = [];
  const q = selector => document.querySelector(selector).getBoundingClientRect();
  const intersects = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const current = '.hero__slides .slide:not([hidden]):not([inert]) ';
  const parts = ['.slide__subtitle', '.slide__title', '.slide__description', '[data-action-layer="primaryButton"] a'];
  if (document.querySelector(current + '[data-action-layer="secondaryButton"] a')) {
    parts.push('[data-action-layer="secondaryButton"] a');
  }
  const controls = q('.hero-navigation'), header = q('.masthead');
  const arrows = [...document.querySelectorAll('.hero__arrows button')].map(node => node.getBoundingClientRect());
  const buttons = [...document.querySelectorAll('.hero-navigation button, .hero-scroll')]
    .map(node => node.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0);
  for (const [index, button] of buttons.entries()) {
    if (button.width < 24 || button.height < 24 || button.left < controls.left - 1 ||
        button.right > controls.right + 1 || buttons.slice(index + 1).some(other => intersects(button, other))) {
      errors.push('controles del carrusel');
    }
  }
  for (const [index, part] of parts.entries()) {
    const a = q(current + part);
    if (a.left < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) errors.push(part + ' fuera de la vista');
    if (intersects(a, header) || intersects(a, controls) || arrows.some(arrow => intersects(a, arrow))) {
      errors.push(part + ' invade cabecera o controles');
    }
    if (part.includes('Button') && (a.height < 44 || a.width < 44)) errors.push(part + ' área táctil');
    for (const other of parts.slice(index + 1)) {
      if (intersects(a, q(current + other))) errors.push(part + ' cruza ' + other);
    }
  }
  if (arrows.length !== 2 || arrows.some(arrow => arrow.width < 44 || arrow.height < 44 ||
      arrow.top < header.bottom || intersects(arrow, controls)) ||
      arrows[0].left > innerWidth * .12 || arrows[1].right < innerWidth * .88 ||
      document.querySelector('#portada [data-scene-pause]') ||
      document.querySelector('.hero-scroll').textContent.trim()) errors.push('flechas laterales y acceso inferior');
  for (const arrow of arrows) {
    const target = document.elementFromPoint(arrow.left + arrow.width/2, arrow.top + arrow.height/2);
    if (!target?.closest('.hero__arrows button')) errors.push('flecha cubierta');
  }
  return { errors, asset: ${currentPhoto}.currentSrc.split('/').pop() };
})()`;

const sectionGeometry = `(() => {
  const errors = [];
  const within = (x, y) => x.left >= y.left - 1 && x.right <= y.right + 1 && x.top >= y.top - 1 && x.bottom <= y.bottom + 1;
  const intersects = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const header = document.querySelector('.masthead').getBoundingClientRect();
  const rects = selector => [...document.querySelectorAll(selector)]
    .map(node => node.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0);
  const nav = rects('.landing-nav a, .masthead__access, .menu-toggle');
  const brand = rects('.masthead .identity__mark, .masthead .identity [data-brand-name], .masthead__chapter');
  for (const [index, rect] of nav.entries()) {
    if (!within(rect, header) || [...nav.slice(index + 1), ...brand].some(other => intersects(rect, other))) {
      errors.push('colisión de navegación');
    }
  }
  for (const [selector, media, copy] of [
    ['.service-list .service', '.service-visual', '.service-copy'],
    ['.portfolio-grid .portfolio-card', '.portfolio-card__preview', '.portfolio-card__body'],
  ]) {
    const cards = [...document.querySelectorAll(selector)];
    for (const [index, card] of cards.entries()) {
      const bounds = card.getBoundingClientRect();
      const art = card.querySelector(media).getBoundingClientRect();
      const body = card.querySelector(copy).getBoundingClientRect();
      const links = [...card.querySelectorAll('a')].map(link => link.getBoundingClientRect());
      const horizontal = card.closest('[data-card-carousel-track]');
      if ((!horizontal && (bounds.left < 0 || bounds.right > innerWidth + 1)) || intersects(art, body) || !within(body, bounds) ||
          links.some((link, i) => !within(link, bounds) || link.height < 44 ||
            links.slice(i + 1).some(other => intersects(link, other))) ||
          cards.slice(index + 1).some(other => intersects(bounds, other.getBoundingClientRect()))) {
        errors.push(selector + ' ' + (index + 1));
      }
    }
  }
  return { errors, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
})()`;

async function visibleCards(page, area) {
  return page.evaluate(`(() => {
    const track = document.querySelector('#${area} [data-card-carousel-track]');
    const {left, right} = track.getBoundingClientRect();
    return [...track.children].filter(card => {
      const rect = card.getBoundingClientRect();
      return rect.left >= left - 1 && rect.right <= right + 1;
    }).map(card => card.querySelector('h3').textContent);
  })()`);
}

async function verifyAnchor(page, id) {
  const visible = await page.evaluate(`(() => {
    const bounds = document.querySelector('${id}').getBoundingClientRect();
    const header = document.querySelector('.masthead').getBoundingClientRect();
    return bounds.top >= header.bottom + 5 && bounds.top < innerHeight;
  })()`);
  assert.ok(visible, 'Ancla bajo la cabecera: ' + id);
}

async function verifyMigration(kind) {
  const client = await openTestBrowser(port);
  const { page } = client;
  try {
    await monitor(page);
    await client.navigate(origin + '/experience.html');
    const original = await page.evaluate(`(async () => {
      const { demonstrationBanners } = await import('/js/banners.data.js');
      const records = structuredClone(demonstrationBanners);
      const mode = ${JSON.stringify(kind)};
      const custom = mode === 'personalizado';
      if (mode === 'legacy') {
        for (const [index, record] of records.entries()) {
          record.desktopImage = 'assets/images/scene-' + (index + 1) + '.webp';
          record.tabletImage = 'assets/images/scene-' + (index + 1) + '-tablet.webp';
          record.mobileImage = 'assets/images/scene-' + (index + 1) + '-mobile.webp';
        }
      }
      if (custom) {
        records[0].title = ['Portada QA', 'Personalizada'];
        records[0].mobileFocalPosition = '74% 28%';
        records[0].mediaId = 'medio-qa';
        records[0].active = false;
        records[0].order = 2;
        records[1].order = 1;
        records.pop();
      }
      const brand = {name:'FFT · Perfil QA', accent:'#62d6d6', dark:'#102024', email:'perfil@example.test', identityVersion:2};
      localStorage.setItem('tech-landing-brand-v1', JSON.stringify(brand));
      const settings = { autoplay:false, intervalMs:7000, fadeDurationMs:890, customPreference:'conservar' };
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('tech_landing_studio_v1', 2);
        request.onupgradeneeded = () => {
          const db = request.result;
          const banners = db.createObjectStore('banners', {keyPath:'id'});
          banners.createIndex('order','order');
          banners.createIndex('active','active');
          records.forEach(record => banners.add(record));
          const media = db.createObjectStore('media', {keyPath:'id'});
          media.createIndex('createdAt','createdAt');
          media.add({id:'medio-qa', name:'Medio QA', desktopImage:'assets/images/scene-1.webp', createdAt:1});
          db.createObjectStore('settings', {keyPath:'key'}).add({key:'global_config',value:settings});
        };
        request.onsuccess = () => { request.result.close(); resolve(); };
        request.onerror = () => reject(request.error);
      });
      return { brand, settings, records:records.sort((a,b)=>a.order-b.order) };
    })()`);
    await client.navigate(origin + '/');
    const read = () => page.evaluate(`(async () => {
      const repo = await import('/js/banners.repository.js');
      const [banners, settings, media] = await Promise.all([repo.getAllBanners({resolveMedia:false}), repo.getSettings(), repo.getMediaList()]);
      return { banners, settings, media:media.some(item => item.id === 'medio-qa'),
        brand:JSON.parse(localStorage.getItem('tech-landing-brand-v1')) };
    })()`);
    let stored = await read();
    if (kind === 'personalizado') {
      assert.deepEqual(stored.banners, original.records);
      await client.navigate(origin + '/admin.html');
      await until(page, 'document.querySelectorAll(".banner-card").length === 2');
      await click(page, '#btn-add-commercial');
      await until(page, 'document.querySelectorAll(".banner-card").length === 8');
      const added = await page.evaluate(`(async () => {
        const repo = await import('/js/banners.repository.js');
        return Promise.all([repo.addCommercialBanners(), repo.addCommercialBanners()]);
      })()`);
      assert.deepEqual(added, [0, 0]);
      stored = await read();
      assert.deepEqual(stored.banners.slice(0, 2), original.records);
    }
    assert.deepEqual(stored.banners.slice(-6).map(banner => banner.id), COMMERCIAL_SERVICES.map(service => 'fft-' + service.id));
    assert.deepEqual(stored.brand, original.brand);
    assert.ok(stored.media);
    for (const [key, value] of Object.entries(original.settings)) assert.equal(stored.settings[key], value);
    await client.navigate(origin + '/admin.html');
    assert.deepEqual((await read()).banners, stored.banners);
    report.checks.push('Almacenamiento ' + kind + ', relectura, multimedia, identidad y ajustes preservados');
  } finally {
    await client.close();
  }
}

await mkdir(output, { recursive: true });
const client = await openTestBrowser(port);
const { page } = client;
const open = path => client.navigate(origin + path);
report.browser = client.version.Browser;
try {
  await monitor(page);
  await reduced(page);
  for (const [width, height] of dimensions) {
    await setViewport(page, width, height);
    await open('/');
    await until(page, `document.querySelectorAll('${indicators}').length === 6`);
    const row = { width, height, banners: [] };
    for (const [index, service] of COMMERCIAL_SERVICES.entries()) {
      await showBanner(page, service, index);
      const result = await page.evaluate(heroGeometry);
      assert.deepEqual(result.errors, [], `${width}×${height} ${service.id}`);
      row.banners.push(result.asset);
      if ([1440, 390].includes(width)) await screenshot(page, `banner-${index + 1}-${width}`);
    }
    for (const area of ['capacidades', 'soluciones']) {
      await position(page, '#' + area);
      const visible = await visibleCards(page, area);
      assert.equal(visible.length, width > 640 ? 2 : 1, area + ' ' + width);
      await click(page, `#${area} .technology-controls button:last-child`);
      await until(page, `!document.querySelector('#${area} .technology-controls button').disabled`);
      const next = await visibleCards(page, area);
      assert.equal(next.length, visible.length, area + ' segundo grupo');
      assert.ok(next.every(title => !visible.includes(title)), area);
      await click(page, `#${area} .technology-controls button:first-child`);
      await until(page, `document.querySelector('#${area} .technology-controls button').disabled`);
      assert.deepEqual(await visibleCards(page, area), visible);
    }
    await position(page, '#soluciones');
    await verifyAnchor(page, '#soluciones');
    if (width === 1440) {
      await screenshot(page, 'soluciones-1440');
      await position(page, '#servicio-barrios');
      await screenshot(page, 'soluciones-barrios-1440');
    }
    await position(page, '#portafolio');
    await verifyAnchor(page, '#portafolio');
    assert.equal(await page.evaluate('document.querySelectorAll(".service-list .service").length'), 6);
    assert.equal(await page.evaluate('document.querySelectorAll(".portfolio-card img").length'), 6);
    await page.evaluate(`Promise.all([...document.querySelectorAll('.portfolio-card img, .service-visual img')].map(async img => {
      img.loading = 'eager';
      await img.decode();
    }))`);
    const geometry = await page.evaluate(sectionGeometry);
    assert.deepEqual(geometry, { errors: [], overflow: 0 }, `${width}×${height} tarjetas y navegación`);
    row.cards = [6, 6];
    if ([1440, 390].includes(width)) await screenshot(page, 'portafolio-' + width);
    if (width === 1440) {
      await position(page, '.portfolio-card:nth-child(3)');
      await screenshot(page, 'portafolio-demos-1440');
    }
    report.matrix.push(row);
  }
  report.checks.push('Seis banners, flechas laterales libres, CTA y carruseles de capacidades y servicios en diez tamaños');

  await setViewport(page, 390, 844);
  await open('/');
  await until(page, `${currentPhoto}?.naturalWidth > 0`);
  await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 322, y: 230 }] });
  await page.call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 201, y: 228 }] });
  await page.call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 76, y: 228 }] });
  await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await until(page, `${activeTitle} === "Dominio y hosting"`);
  await click(page, '.menu-toggle');
  await until(page, 'document.querySelector("#mobile-menu").open');
  await screenshot(page, 'menu-390');
  await click(page, '#mobile-menu a[href="#portafolio"]');
  await until(page, 'location.hash === "#portafolio" && !document.querySelector("#mobile-menu").open');
  await verifyAnchor(page, '#portafolio');
  assert.equal(await page.evaluate('document.activeElement.id'), 'portfolio-title');
  report.checks.push('Deslizamiento táctil del carrusel y acceso móvil a Portafolio con foco');

  await setViewport(page, 1440, 900, false);
  await open('/?cinematic=comercial');
  await until(page, `${currentPhoto}?.naturalWidth > 0`);
  await click(page, '.hero__previous');
  await until(page, `${activeTitle} === "Capacitación empresarial en IA"`);
  await click(page, '.hero__next');
  await until(page, `${activeTitle} === "Sistemas web a medida"`);
  await page.evaluate('document.querySelector("#portada").focus()');
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 });
  await until(page, `${activeTitle} === "Capacitación empresarial en IA"`);
  const field = 'document.querySelector("#contact-form").elements.servicio.value';
  const draft = 'document.querySelector("#contact-form").elements.mensaje.value';
  await page.evaluate(draft + ' = "Borrador QA"');
  for (const [index, service] of COMMERCIAL_SERVICES.entries()) {
    await position(page, '.cover');
    await showBanner(page, service, index);
    await click(page, '.slide:not([inert]) [data-action-layer="primaryButton"] a');
    assert.equal(await page.evaluate(field), service.id);
    assert.equal(await page.evaluate(draft), 'Borrador QA');
    assert.ok(await page.evaluate(`location.hash === "#contacto" && location.search.includes("servicio=${service.id}")`));
    if (!service.secondary) continue;
    await click(page, '.slide:not([inert]) [data-action-layer="secondaryButton"] a');
    assert.equal(await page.evaluate('location.hash'), service.secondary.url);
  }
  await open('/?lab=diseno&resumen=1#contacto');
  await until(page, `${draft}.includes("Exploré la comparación")`);
  assert.equal(await page.evaluate(field), 'software');
  await open('/?lab=automatizacion&resumen=1&servicio=colegios#contacto');
  assert.equal(await page.evaluate(field), 'colegios');
  assert.equal(await page.evaluate(draft), '');
  await open('/?servicio=barrios#contacto');
  assert.equal(await page.evaluate(field), 'barrios');
  const valid = await page.evaluate(`(() => {
    const form = document.querySelector('#contact-form');
    const empty = form.checkValidity();
    form.elements.nombre.value = 'Prueba local';
    form.elements.correo.value = 'qa@example.test';
    form.elements.mensaje.value = 'Consulta de prueba.';
    form.requestSubmit();
    return { empty, message:document.querySelector('#contact-text').textContent, send:document.querySelector('#send-contact').hidden };
  })()`);
  assert.equal(valid.empty, false);
  assert.match(valid.message, /Servicio: Sistema web de incidencias para barrios/);
  assert.equal(valid.send, true);
  await screenshot(page, 'contacto-1440');
  report.checks.push('Flechas con vuelta circular, teclado, CTA de seis banners, borrador preservado y consulta con nombre oficial');

  await open('/#servicio-integracion');
  await position(page, '#labs-automatizacion');
  const servicePosition = await page.evaluate('scrollY');
  await click(page, '#labs-automatizacion');
  await until(page, 'location.pathname === "/labs.html" && document.querySelector(".work-heading")');
  await click(page, '.labs-exit');
  await until(page, 'location.pathname === "/" && document.activeElement?.id === "labs-automatizacion"');
  assert.ok(Math.abs(await page.evaluate('scrollY') - servicePosition) <= 1);
  assert.ok((await visibleCards(page, 'soluciones')).some(title => title.includes('Venta automatizada')));
  report.checks.push('Regreso desde el laboratorio al servicio visible, con posición y foco');

  for (const [selector, path, ready, exit] of [
    ['#portfolio-software', '/labs.html', '.work-heading', '.labs-exit'],
    ['#portfolio-flujo', '/labs.html', '.work-heading', '.labs-exit'],
    ['#portfolio-infra', '/labs.html', '.work-heading', '.labs-exit'],
    ['#portfolio-design', '/labs.html', '.work-heading', '.labs-exit'],
    ['#universo-portafolio', '/experience.html', '.spatial-stage canvas', '.spatial-exit'],
  ]) {
    await open('/#portafolio');
    await position(page, selector);
    const before = await page.evaluate('scrollY');
    await click(page, selector);
    await until(page, `location.pathname === '${path}' && document.querySelector('${ready}') &&
      new URL(document.querySelector('${exit}').href).hash === '#portafolio'`);
    assert.equal(await page.evaluate(`new URL(document.querySelector('${exit}').href).hash`), '#portafolio');
    await click(page, exit);
    await until(page, `location.pathname === '/' && document.activeElement?.id === '${selector.slice(1)}'`);
    assert.ok(Math.abs(await page.evaluate('scrollY') - before) <= 1, selector);
  }
  report.checks.push('Enlaces del portafolio y regreso a la misma posición y foco desde el universo y cuatro laboratorios');

  await open('/admin.html');
  await until(page, 'document.querySelectorAll(".banner-card").length === 6');
  await screenshot(page, 'studio-1440');
  await click(page, '.banner-card[data-id="fft-colegios"] .btn-edit-action');
  await page.evaluate(`(() => {
    const title = document.querySelector('#step-title-1');
    title.value = 'Incidencias de prueba';
    title.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  await click(page, '.step-indicator[data-step="5"]');
  await click(page, '#scene-studio summary');
  await until(page, 'document.querySelectorAll(".scene-track:not(.scene-track--ruler)").length === 7');
  await position(page, '#scene-studio');
  await screenshot(page, 'studio-timeline-1440');
  await click(page, '#btn-save-and-publish');
  await until(page, 'document.querySelector(".banner-card[data-id=fft-colegios]")?.textContent.includes("Incidencias de prueba")');
  await open('/');
  await until(page, `${currentPhoto}?.naturalWidth > 0`);
  await click(page, `${indicators}:nth-child(3)`);
  await until(page, `${activeTitle} === "Incidencias de prueba para colegios"`);
  await open('/?cinematic=comercial');
  await until(page, 'document.querySelectorAll(".hero__indicators button").length === 6');
  await showBanner(page, COMMERCIAL_SERVICES[2], 2);
  await open('/?cinematic=demo');
  await until(page, 'document.querySelectorAll(".hero__indicators button").length === 3');
  report.checks.push('Edición y publicación local desde Studio, siete pistas, lectura tras recarga y ambas demostraciones');

  await page.evaluate(`(async () => {
    const repo = await import('/js/banners.repository.js');
    await repo.saveSettings({ ...await repo.getSettings(), intervalMs: 1200 });
  })()`);
  await reduced(page, false);
  await open('/');
  await until(page, `${activeTitle} === "Dominio y hosting"`);
  assert.equal(await page.evaluate('document.querySelector("#portada [data-scene-pause]")'), null);
  await page.evaluate(`(() => {
    const hero = document.querySelector('#portada');
    hero.focus({preventScroll:true});
    hero.dispatchEvent(new KeyboardEvent('keydown', {key:' ',bubbles:true}));
    hero.blur();
  })()`);
  await until(page, 'document.querySelector("[data-carousel-status]").textContent.includes("en pausa")');
  const pausedTitle = await page.evaluate(activeTitle);
  await wait(1700);
  assert.equal(await page.evaluate(activeTitle), pausedTitle);
  report.checks.push('Avance automático sin botón de pausa y pausa accesible con Espacio');

  for (const kind of ['orbital', 'legacy', 'personalizado']) await verifyMigration(kind);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.failedRequests, []);
} finally {
  await writeFile(join(output, 'comercial-' + engine + '.json'), JSON.stringify(report, null, 2) + '\n');
  await client.close();
}
console.log(JSON.stringify({ browser: report.browser, matrix: report.matrix.length, checks: report.checks,
  errors: report.errors, failedRequests: report.failedRequests }));
