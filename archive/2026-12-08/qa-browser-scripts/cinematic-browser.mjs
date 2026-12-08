import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { connect, openTestBrowser, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2] ?? 9264);
const output = process.argv[3];
const origin = 'http://localhost:5500';
const { browser, page, version, navigate, close } = await openTestBrowser(port);
const errors = [];
const failed = [];
const report = { browser: version.Browser, profiles: [], checks: [], errors, failed };
const read = expression => page.evaluate(expression);

async function until(expression) {
  for (let attempt = 0; attempt < 55; attempt++) {
    if (await read(expression)) return;
    await wait(80);
  }
  throw new Error('Tiempo agotado: ' + expression);
}

async function setViewport(width, height, mobile = false, reduced = false) {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await page.call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }],
  });
}

async function move(progress) {
  return read(`(async () => {
    const stage = document.querySelector('[data-exploded-stage]');
    const journey = stage.parentElement;
    const inset = parseFloat(getComputedStyle(stage).top);
    const start = journey.getBoundingClientRect().top + scrollY - inset;
    const travel = journey.offsetHeight - stage.offsetHeight;
    scrollTo({ top: start + travel * ${progress}, behavior: 'instant' });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return {
      label: document.querySelector('[data-exploded-status]').textContent,
      sticky: Math.abs(stage.getBoundingClientRect().top - inset) < 2,
      fits: stage.getBoundingClientRect().bottom < innerHeight,
      layers: [...stage.querySelectorAll('[data-exploded-module]')].map(g => g.style.transform),
      connectors: Number(getComputedStyle(stage.querySelector('[data-exploded-connectors]')).opacity),
    };
  })()`);
}

async function pointer(selector, touch) {
  const { x, y } = await read(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const rect = el.getBoundingClientRect();
    if (rect.top < 110 || rect.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const next = el.getBoundingClientRect();
    return { x: next.left + next.width / 2, y: next.top + next.height / 2 };
  })()`);
  if (touch) {
    await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x, y });
    await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
  }
}

async function enter(selector) {
  await read(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
}

await page.call('Network.enable');
page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
page.on('Runtime.consoleAPICalled', event => {
  if (event.type === 'error') errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
});
page.on('Network.responseReceived', ({ response }) => {
  if (response.status >= 400) failed.push(`${response.status} ${response.url}`);
});
page.on('Network.loadingFailed', event => {
  if (!event.canceled) failed.push(event.errorText);
});

try {
  for (const [width, height, mobile, requested, reduced, profile, animated] of [
    [1440, 900, false, 'ultra', false, 'ultra', true],
    [820, 1180, true, 'balanced', false, 'balanced', true],
    [390, 844, true, 'ultra', false, 'balanced', false],
    [320, 740, true, 'lite', false, 'lite', false],
    [1440, 900, false, 'lite', false, 'lite', false],
    [1440, 900, false, 'ultra', true, 'lite', false],
  ]) {
    await setViewport(width, height, mobile, reduced);
    await navigate(`${origin}/?quality=${requested}#infraestructura-modular`);
    await until('document.querySelector("#infraestructura-modular").hasAttribute("data-exploded-ready")');
    if (animated) await until('!document.querySelector("[data-exploded-follow]").hidden');
    const state = await read(`({
      profile: document.body.dataset.qualityProfile,
      animated: document.querySelector('#infraestructura-modular').hasAttribute('data-exploded-motion'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      animeRequested: performance.getEntriesByType('resource').some(entry => entry.name.includes('/vendor/animejs/')),
      cards: document.querySelectorAll('[data-project]').length,
    })`);
    assert.deepEqual(state, { profile, animated, overflow: 0, animeRequested: animated, cards: 6 });
    report.profiles.push({ width, height, mobile, reduced, ...state });

    if (animated) {
      const phases = [];
      for (const progress of [0, .14, .26, .38, .53, .82, 1]) phases.push(await move(progress));
      assert.deepEqual(phases.map(item => item.label), [
        'Sistema ensamblado', 'Acercamiento', 'Separación de capas', 'Conexiones visibles',
        'Recorrido de componentes', 'Reconstrucción', 'Sistema reensamblado',
      ]);
      assert.ok(phases.every(phase => phase.sticky && phase.fits));
      assert.deepEqual(phases[0].layers, phases.at(-1).layers);
      assert.notDeepEqual(phases[0].layers, phases[4].layers);
      assert.equal(phases[0].connectors, 0);
      assert.equal(phases[4].connectors, 1);
      for (const [index, progress] of [[5, .82], [4, .53], [3, .38], [2, .26], [1, .14], [0, 0]]) {
        assert.deepEqual(await move(progress), phases[index]);
      }
    }
    if (width === 1440 && animated) {
      await move(.26);
      const scroll = await read('scrollY');
      for (const [deltaY, phase] of [[245, 'Recorrido de componentes'], [-245, 'Separación de capas']]) {
        await page.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 500, y: 400, deltaX: 0, deltaY });
        await until(`document.querySelector('[data-exploded-status]').textContent === ${JSON.stringify(phase)}`);
      }
      await until(`Math.abs(scrollY - ${scroll}) < 2`);
      await move(.55);
      await pointer('[data-exploded-select="datos"]', false);
      assert.equal(await read('document.querySelector("[data-exploded-title]").textContent'), 'Datos y operación');
      assert.equal(await read('document.querySelector("[data-exploded-select=datos]").getAttribute("aria-pressed")'), 'true');
      assert.equal((await move(.82)).label, 'Vista de componentes');
      await enter('[data-exploded-follow]');
      assert.equal((await move(.82)).label, 'Reconstrucción');
      await move(.53);
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await until('!document.querySelector("#infraestructura-modular").hasAttribute("data-exploded-motion")');
      assert.equal(await read('document.querySelector("[data-exploded-module=datos]").style.transform'), '');
      report.checks.push('Disposición de escritorio, recorrido inverso, selección con ratón, retorno con teclado y reducción en vivo');
    }
    if (width === 390) {
      await pointer('[data-exploded-select="red"]', true);
      assert.equal(await read('document.querySelector("[data-exploded-title]").textContent'), 'Conectividad');
      await pointer('#proyecto-interfaz .portfolio-card__link', true);
      await until('location.pathname === "/caso.html" && document.querySelector("#introduccion h1")?.textContent === "De boceto a interfaz"');
      assert.equal(await read('document.querySelector(".case-navigation details").open'), false);
      report.checks.push('Selector modular y detalle del portafolio mediante toque simulado');
    }
  }

  await setViewport(1440, 900);
  await navigate(origin + '/#portafolio');
  await read('document.querySelector("#proyecto-banner-studio").scrollIntoView({ behavior: "instant" })');
  const catalog = await read(`import('/js/portfolio.js').then(({ readPortfolioCatalog }) => readPortfolioCatalog(document.querySelector('#portafolio')))`);
  assert.equal(catalog.length, 6);
  assert.equal(catalog.filter(project => project.status === 'demo').length, 4);
  assert.ok(catalog.every(project => project.image.width === 800 && project.solution && project.technologies.length && project.demonstration.href));
  await enter('#proyecto-banner-studio .portfolio-card__link');
  await until('location.pathname === "/caso.html" && document.querySelector("#introduccion h1")?.textContent === "Banner Studio"');
  assert.ok(await read('document.querySelector(".case-navigation details").open'));
  report.checks.push('Catálogo serializable y navegación a un caso con teclado');

  for (const route of ['/', '/admin.html', '/brand.html', '/experience.html', '/labs.html', '/preview.html']) {
    await navigate(origin + route);
    assert.equal(await read('location.pathname'), route);
    assert.ok(await read('document.title'));
  }
  report.checks.push('Seis rutas abiertas en Chromium');

  const activeIds = `import('/js/banners.repository.js').then(repo => repo.getActiveBanners()).then(items => items.map(item => item.id))`;
  await navigate(origin + '/');
  const isolatedIds = await read(activeIds);
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank' });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const normal = await connect(tabs.find(tab => tab.id === targetId).webSocketDebuggerUrl);
  try {
    await normal.call('Page.enable');
    const loaded = normal.next('Page.loadEventFired');
    await normal.call('Page.navigate', { url: origin + '/' });
    await loaded;
    const normalIds = await normal.evaluate(activeIds);
    assert.equal(normalIds.length, 6);
    assert.deepEqual(normalIds, isolatedIds);
  } finally {
    normal.close();
    await browser.call('Target.closeTarget', { targetId });
    await page.call('Page.bringToFront');
  }
  report.checks.push('Mismo orden de seis banners en el perfil temporal normal y en el contexto privado');

  await page.call('Emulation.setScriptExecutionDisabled', { value: true });
  await navigate(origin + '/?fallback=1#infraestructura-modular');
  assert.equal(await read('document.querySelectorAll("[data-exploded-spec]").length'), 5);
  assert.equal(await read('getComputedStyle(document.querySelector(".exploded__specs")).display'), 'grid');
  assert.equal(await read('document.querySelectorAll(".portfolio-card .portfolio-card__link[href^=\x27/caso.html\x27]").length'), 6);
  report.checks.push('Texto de las cinco capas y enlaces del portafolio con JavaScript deshabilitado');

  assert.deepEqual(errors, []);
  assert.deepEqual(failed, []);
} finally {
  if (output) {
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  }
  await close();
}
console.log(JSON.stringify(report, null, 2));
