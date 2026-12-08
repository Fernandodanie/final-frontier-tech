import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DESTINATIONS } from '../../../js/spatial-destinations.js';
import { openTestBrowser, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2] || 9243);
const output = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-4';
const minutes = Number(process.argv[4] || 1);
const reportName = process.argv[5] || 'qa-navegador.json';
const base = 'http://localhost:5500';
const labels = DESTINATIONS.map(item => item.id);
const client = await openTestBrowser(port);
const { browser, page, navigate } = client;
const evaluate = page.evaluate;
const errors = [];
const report = { browser: client.version.Browser, resolutions: [], checks: [], errors };
const resolved = async code => {
  const deadline = Date.now() + 5500;
  while (Date.now() < deadline) {
    try {
      if (await evaluate(code)) return;
    } catch (error) {
      if (!/context|target|undefined|null/i.test(error.message)) throw error;
    }
    await wait(30);
  }
  throw new Error('Tiempo de espera: ' + code);
};
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const metrics = async () => Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(item => [item.name, item.value]));
const counts = () => page.call('Memory.getDOMCounters');
const profile = () => evaluate('document.body.dataset.qualityProfile');
const renderers = async () => (await browser.call('SystemInfo.getInfo')).gpu;
const open = path => navigate(base + path);
const key = async (name, code) => {
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
};
const viewport = async (width, height, mobile) => {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
};
const ready = () => resolved(`document.body.hasAttribute('data-spatial-ready') &&
  document.querySelector('canvas').width > 1 && window.pendingFrames() === 0`);
const current = () => evaluate('document.querySelector(".destination:not([hidden])")?.id');
const choose = id => click('.spatial-destinations [href="#' + id + '"]');
const shot = async name => {
  const image = await page.call('Page.captureScreenshot', { format: 'webp', quality: 90, fromSurface: true });
  await writeFile(join(output, name + '.webp'), Buffer.from(image.data, 'base64'));
};
const setReducedMotion = value => page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });

page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
page.on('Runtime.consoleAPICalled', event => {
  if (event.type === 'error') errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
});
page.on('Log.entryAdded', ({ entry }) => {
  if (entry.level === 'error') errors.push(entry.text);
});

try {
  await mkdir(output, { recursive: true });
  const gpu = await renderers();
  report.renderer = gpu.auxAttributes?.glRenderer ?? '';
  report.features = gpu.featureStatus;
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const pending = new Set();
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    window.maxFrames = 0;
    window.rawFrame = request;
    window.pendingFrames = () => pending.size;
    window.requestAnimationFrame = callback => {
      const id = request(now => { pending.delete(id); callback(now); });
      pending.add(id);
      window.maxFrames = Math.max(window.maxFrames, pending.size);
      return id;
    };
    window.cancelAnimationFrame = id => { pending.delete(id); cancel(id); };
  })()` });
  await setReducedMotion('no-preference');

  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 900], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 800], [320, 740]]) {
    const mobile = width <= 900;
    await viewport(width, height, mobile);
    await open('/?cinematic=demo');
    await resolved('Boolean(document.querySelector(".backdrop.is-current img")?.naturalWidth)');
    const landing = await evaluate(`(() => {
      const anchor = document.querySelector('#universo-nav').getBoundingClientRect();
      const access = document.querySelector('.masthead__access').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        overlap: anchor.width && access.width ? anchor.right > access.left : false,
        mobile: !document.querySelector('.menu-toggle').hidden };
    })()`);
    assert.equal(landing.overflow, 0, 'landing: ' + width);
    assert.equal(landing.overlap, false, 'cabecera: ' + width);
    await open('/experience.html?quality=lite#mapa');
    await ready();
    assert.equal(await evaluate('scrollY'), 0, 'entrada a mapa: ' + width);
    let maxOverflow = 0;
    for (const id of labels) {
      await choose(id);
      await ready();
      assert.equal(await current(), id);
      const overflow = await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
      maxOverflow = Math.max(maxOverflow, overflow);
    }
    assert.equal(maxOverflow, 0, 'universo: ' + width);
    report.resolutions.push({ width, height, mobile, spatialOverflow: maxOverflow, landing });
  }
  report.checks.push('Nueve resoluciones con los seis destinos y la cabecera de la landing');

  await viewport(1440, 900, false);
  await open('/experience.html?quality=ultra#software');
  await ready();
  assert.equal(await current(), 'software');
  assert.equal(await evaluate('scrollY'), 0);
  await click('#software [data-inspect="0"]');
  assert.equal(await evaluate('document.querySelector("#software-detalle-0").hidden'), false);
  await click('#software [data-inspect="0"]');
  assert.equal(await evaluate('document.querySelector("#software-detalle-0").hidden'), true);
  await click('[data-orbit]');
  await ready();
  await click('[data-step="next"]');
  assert.equal(await current(), 'vps');
  await click('[data-step="previous"]');
  assert.equal(await current(), 'software');
  await key('ArrowRight', 39);
  assert.equal(await current(), 'vps');
  await ready();
  await key('Escape', 27);
  await ready();
  assert.equal(await current(), 'centro');
  assert.equal(await evaluate('location.hash'), '#mapa');
  assert.equal(await evaluate('document.querySelectorAll(".spatial-pin:not([hidden])").length'), 6);
  assert.equal(await evaluate('document.querySelector(".spatial-pins").hidden'), false);
  await click('.spatial-pin[href="#diseno"]');
  await ready();
  assert.equal(await current(), 'diseno');
  await evaluate('history.back()');
  await resolved('location.hash === "#mapa"');
  await ready();
  assert.equal(await current(), 'centro');
  await evaluate('history.forward()');
  await resolved('location.hash === "#diseno"');
  await ready();
  assert.equal(await current(), 'diseno');
  report.checks.push('Enlaces directos, inspección, giro, anterior/siguiente, flechas, Escape, mapa e historial');

  for (const quality of ['ultra', 'balanced', 'lite']) {
    await open('/experience.html?quality=' + quality);
    await ready();
    assert.equal(await profile(), quality);
  }
  await setReducedMotion('reduce');
  await open('/experience.html?quality=ultra#proceso');
  await ready();
  assert.equal(await profile(), 'lite');
  await choose('diseno');
  await ready();
  assert.equal(await current(), 'diseno');
  await click('[data-linear]');
  assert.equal(await evaluate('document.querySelectorAll(".destination:not([hidden])").length'), 6);
  assert.equal(await evaluate('document.querySelector("canvas").width'), 1);
  assert.equal(await evaluate('window.pendingFrames()'), 0);
  await choose('proceso');
  assert.equal(await evaluate('document.activeElement.id'), 'proceso-titulo');
  await click('[data-linear]');
  await ready();
  await evaluate('document.querySelector("canvas").dispatchEvent(new Event("contextlost", { cancelable: true }))');
  assert.equal(await evaluate('document.querySelectorAll(".destination:not([hidden])").length'), 6);
  assert.equal(await evaluate('document.querySelector("[data-linear]").disabled'), true);
  await evaluate('document.querySelector("canvas").dispatchEvent(new Event("contextrestored"))');
  await click('[data-linear]');
  await ready();
  report.checks.push('Tres perfiles, prioridad de movimiento reducido, lectura lineal y eventos simulados de pérdida/restauración de Canvas');

  await setReducedMotion('no-preference');
  await open('/?cinematic=demo#soluciones');
  await resolved('document.body.classList.contains("nav-ready")');
  await evaluate(`document.querySelector('#universo-soluciones').scrollIntoView({ behavior: 'instant', block: 'center' })`);
  await wait(180);
  const beforeReturn = await evaluate(`(() => {
    const y = scrollY;
    document.querySelector('#universo-soluciones').click();
    return y;
  })()`);
  assert.ok(beforeReturn > 900);
  await resolved('location.pathname === "/experience.html" && document.body.hasAttribute("data-spatial-ready")');
  await ready();
  await choose('vps');
  await choose('diseno');
  await ready();
  await click('.spatial-exit');
  await resolved('location.pathname === "/" && document.body.classList.contains("nav-ready")');
  await wait(260);
  const afterReturn = await evaluate('({ y:scrollY, focus:document.activeElement.id })');
  assert.ok(Math.abs(afterReturn.y - beforeReturn) <= 2, JSON.stringify({ beforeReturn, afterReturn }));
  assert.equal(afterReturn.focus, 'universo-soluciones');
  assert.equal(await evaluate(`performance.getEntriesByType('resource').some(item => /spatial-(?:experience|world|renderer)/.test(item.name))`), false);
  report.return = { start: beforeReturn, end: afterReturn.y, focus: afterReturn.focus };
  report.checks.push('Entrada desde soluciones, salida después de navegar y restauración de píxel y foco. Recursos gráficos aislados de la landing');

  await viewport(390, 844, true);
  await open('/?cinematic=demo');
  await resolved('!document.querySelector(".menu-toggle").hidden');
  await click('.menu-toggle');
  assert.equal(await evaluate('document.querySelector("#mobile-menu").open'), true);
  await click('#universo-menu');
  await resolved('location.pathname === "/experience.html" && document.body.hasAttribute("data-spatial-ready")');
  await ready();
  const point = await evaluate(`(() => {
    const link = document.querySelector('.spatial-destinations [href="#vps"]');
    link.scrollIntoView({ behavior: 'instant', block: 'nearest' });
    const rect = link.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  })()`);
  await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await resolved('location.hash === "#vps"');
  await ready();
  await click('.spatial-exit');
  await resolved('location.pathname === "/" && document.body.classList.contains("nav-ready")');
  await wait(220);
  assert.equal(await evaluate('document.activeElement.className'), 'menu-toggle');
  assert.equal(await evaluate('document.querySelector("#mobile-menu").open'), false);
  report.checks.push('Entrada desde menú móvil, toque emulado en VPS y retorno al foco de menú');

  await viewport(1440, 900, false);
  await open('/?cinematic=demo#proceso');
  await resolved('document.body.classList.contains("nav-ready")');
  await click('#open-tour');
  assert.equal(await evaluate('document.querySelector("#tour").open'), true);
  await key('ArrowRight', 39);
  assert.match(await evaluate('document.querySelector("#tour-status").textContent'), /Entender el problema/);
  await key('Escape', 27);
  await resolved('!document.querySelector("#tour").open');
  await open('/admin.html');
  await resolved('document.querySelectorAll(".banner-card").length === 6');
  await click('.banner-card .btn-edit-action');
  await click('.step-indicator[data-step="5"]');
  await click('#scene-studio summary');
  await resolved('document.querySelector("#scene-studio").open && document.querySelector(".scene-timeline").children.length > 0');
  const tracks = await evaluate('document.querySelectorAll(".scene-track:not(.scene-track--ruler)").length');
  await evaluate(`(() => {
    const seek = document.querySelector('.scene-seek');
    seek.value = Math.floor(Number(seek.max) * .55);
    seek.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await wait(180);
  assert.ok(await evaluate('parseFloat(document.querySelector(".scene-time").textContent) > 0'));
  const stored = await evaluate(`(async () => {
    const repo = await import('/js/banners.repository.js');
    const banners = await repo.getAllBanners({ resolveMedia: false });
    const settings = await repo.getSettings();
    await repo.saveSettings({ ...settings, autoplay: !settings.autoplay });
    return { banners: banners.length, changed: !settings.autoplay };
  })()`);
  assert.equal(stored.banners, 6);
  await open('/brand.html');
  const persisted = await evaluate(`import('/js/banners.repository.js').then(repo => repo.getSettings()).then(settings => settings.autoplay)`);
  assert.equal(persisted, stored.changed);
  report.checks.push('Mapa original, Banner Studio, ' + tracks + ' pistas de timeline, búsqueda temporal y persistencia IndexedDB');

  await evaluate(`(() => {
    const form = document.querySelector('#brand-form');
    form.elements.name.value = 'Identidad QA Fase 4';
    form.elements.accent.value = '#62e4ff';
    form.elements.dark.value = '#203540';
    form.requestSubmit();
  })()`);
  await open('/experience.html?quality=balanced');
  await ready();
  assert.deepEqual(await evaluate(`[
    document.querySelector('[data-brand-name]').textContent,
    getComputedStyle(document.documentElement).getPropertyValue('--brand-accent').trim(),
    getComputedStyle(document.documentElement).getPropertyValue('--brand-dark').trim(),
  ]`), ['Identidad QA Fase 4', '#62e4ff', '#203540']);
  await open('/');
  assert.equal(await evaluate('document.querySelector("[data-brand-name]").textContent'), 'Identidad QA Fase 4');
  await evaluate('localStorage.removeItem("tech-landing-brand-v1")');
  report.checks.push('Identidad guardada desde su formulario y compartida por ambas modalidades');

  await page.call('Emulation.setScriptExecutionDisabled', { value: true });
  await open('/experience.html?nojs=1#proceso');
  const { root } = await page.call('DOM.getDocument');
  const { nodeIds } = await page.call('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.destination:not([hidden])' });
  assert.equal(nodeIds.length, 6);
  const { nodeId } = await page.call('DOM.querySelector', { nodeId: root.nodeId, selector: '.spatial-stage[hidden]' });
  assert.ok(nodeId);
  await page.call('Emulation.setScriptExecutionDisabled', { value: false });
  report.checks.push('Seis destinos con navegación por anclas y contenido lineal con JavaScript deshabilitado');

  if (!process.argv[5]) {
    for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
      await viewport(width, height, mobile);
      await open('/experience.html?quality=' + (mobile ? 'balanced' : 'ultra'));
      await ready();
      await shot('mapa-' + width);
      for (const id of labels) {
        await choose(id);
        await ready();
        await evaluate('scrollTo({ top: 0, behavior: "instant" })');
        await shot(id + '-' + width);
      }
    }
  }

  await viewport(1440, 900, false);
  await open('/experience.html?quality=ultra');
  await ready();
  await page.call('HeapProfiler.collectGarbage');
  const pre = { ...(await counts()), heap: (await metrics()).JSHeapUsedSize };
  report.prolonged = await evaluate(`(async () => {
    const links = [...document.querySelectorAll('.spatial-destinations a'), document.querySelector('.spatial-map-link')];
    const longTasks = [];
    const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry => Math.round(entry.duration))));
    observer.observe({type: 'longtask'});
    const intervals = [];
    const flightIntervals = [];
    let previous, previousActive = false, visits = 0;
    const start = performance.now();
    let nextAt = start;
    await new Promise(resolve => {
      const tick = now => {
        const active = window.pendingFrames() > 0;
        if (previous !== undefined) {
          intervals.push(now - previous);
          if (active && previousActive) flightIntervals.push(now - previous);
        }
        previous = now;
        previousActive = active;
        if (now >= nextAt) {
          links[visits++ % links.length].click();
          nextAt = now + (visits % 5 === 0 ? 1000 : 295);
        }
        if (now - start < ${minutes * 60000}) window.rawFrame(tick);
        else resolve();
      };
      window.rawFrame(tick);
    });
    await new Promise(resolve => setTimeout(resolve, 1000));
    observer.disconnect();
    const stats = data => {
      const sorted = data.slice().sort((a, b) => a - b);
      return {
        frames: sorted.length, fps: +(1000 * sorted.length / data.reduce((sum, value) => sum + value, 0)).toFixed(1),
        median: +sorted[Math.floor(sorted.length / 2)].toFixed(2),
        p95: +sorted[Math.floor((sorted.length - 1) * .95)].toFixed(2), max: +sorted.at(-1).toFixed(2),
      };
    };
    return { visits, duration: Math.round(previous - start), overall: stats(intervals), moving: stats(flightIntervals),
      longTasks, maxFrames: window.maxFrames, idleFrames: window.pendingFrames(),
      canvas: document.querySelectorAll('canvas').length };
  })()`, minutes * 60000 + 10000);
  await page.call('HeapProfiler.collectGarbage');
  report.prolonged.memory = { before: pre, after: { ...(await counts()), heap: (await metrics()).JSHeapUsedSize } };
  assert.equal(report.prolonged.maxFrames, 1);
  assert.equal(report.prolonged.idleFrames, 0);
  assert.equal(report.prolonged.canvas, 1);

  const blocked = await evaluate(`(() => {
    document.querySelector('.spatial-destinations [href="#vps"]').click();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    const hiddenFrames = window.pendingFrames();
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    return hiddenFrames;
  })()`);
  assert.equal(blocked, 0);
  await ready();
  await evaluate(`window.addEventListener('pagehide', () => sessionStorage.setItem('fase4-release-qa', JSON.stringify({
    width:document.querySelector('canvas').width, pending:window.pendingFrames(),
  })), { once:true })`);
  await click('.spatial-exit');
  await resolved('location.pathname === "/" && document.body.classList.contains("nav-ready")');
  const release = await evaluate('JSON.parse(sessionStorage.getItem("fase4-release-qa"))');
  assert.deepEqual(release, { width: 1, pending: 0 });
  report.checks.push('Sesión prolongada, cancelación al ocultar documento (evento simulado) y liberación real en pagehide');
  assert.deepEqual(errors, []);
} finally {
  await writeFile(join(output, reportName), JSON.stringify(report, null, 2) + '\n');
  await client.close();
}
console.log(JSON.stringify({ checks: report.checks, return: report.return, session: report.prolonged }, null, 2));
