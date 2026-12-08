import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { openTestBrowser, wait } from './browser-cdp.mjs';
import { AUTOMATION_STAGES, PRODUCT_STAGES, TECHNOLOGY_ECOSYSTEM } from '../../../js/technology-experience-data.js';

const port = Number(process.argv[2] ?? 9264);
const output = process.argv[3];
const origin = 'http://localhost:5500';
const { page, version, navigate, close } = await openTestBrowser(port);
const report = { browser: version.Browser, layouts: [], checks: [], errors: [], failed: [] };
const evaluate = code => page.evaluate(code);
const open = (id, query = 'quality=ultra') => navigate(`${origin}/?${query}${id ? '#' + id : ''}`);
const ready = id => until(`document.getElementById('${id}').hasAttribute('data-experience-ready')`);

async function until(code) {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (await evaluate(code)) return;
    await wait(36);
  }
  throw new Error('Tiempo agotado: ' + code);
}

async function viewport(width, height, mobile = false, reduced = false) {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await page.call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }],
  });
}

async function click(selector, touch = false) {
  const { x, y } = await evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    const bounds = node.getBoundingClientRect();
    if (bounds.top < 90 || bounds.bottom > innerHeight) node.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = node.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  if (touch) {
    await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x, y });
    await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
  }
}

async function key(name, number) {
  const value = { key: name, code: name, windowsVirtualKeyCode: number };
  await page.call('Input.dispatchKeyEvent', { ...value, type: name === 'Enter' ? 'keyDown' : 'rawKeyDown', ...(name === 'Enter' && { text: '\r' }) });
  await page.call('Input.dispatchKeyEvent', { ...value, type: 'keyUp' });
}

const board = 'ecosistema-tecnologico';
const product = 'del-codigo-al-producto';
const flow = 'flujo-automatizacion';
const productState = `document.getElementById('${product}').dataset.buildStage`;
const flowState = `document.getElementById('${flow}').dataset.flowStage`;
const runButton = '[data-flow-run]';
const overflow = 'document.documentElement.scrollWidth - document.documentElement.clientWidth';
const vendorRequested = `performance.getEntriesByType('resource').some(item => item.name.includes('/vendor/animejs/'))`;

await page.call('Network.enable');
page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => report.errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
page.on('Runtime.consoleAPICalled', event => {
  if (event.type === 'error') report.errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
});
page.on('Log.entryAdded', ({ entry }) => { if (entry.level === 'error') report.errors.push(entry.text); });
page.on('Network.responseReceived', ({ response }) => {
  if (response.status >= 400) report.failed.push(`${response.status} ${response.url}`);
});
page.on('Network.loadingFailed', event => { if (!event.canceled) report.failed.push(event.errorText); });

try {
  await viewport(1440, 900);
  await open('', 'quality=ultra&qa=inicio');
  await until('document.querySelectorAll(".hero__indicators button").length === 6');
  assert.equal(await evaluate(`performance.getEntriesByType('resource').some(item =>
    ['technology-ecosystem', 'code-to-product', 'automation-flow'].some(name => item.name.endsWith('/js/' + name + '.js')))`), false);

  await open(board);
  await ready(board);
  assert.equal(await evaluate(vendorRequested), false);
  for (const node of TECHNOLOGY_ECOSYSTEM) {
    await click(`[data-solution="${node.id}"]`);
    const state = await evaluate(`(() => {
      const r = document.getElementById('${board}');
      return {
        title: r.querySelector('[data-ecosystem-title]').textContent,
        href: r.querySelector('[data-ecosystem-detail]').getAttribute('href'),
        contact: r.querySelector('[data-ecosystem-contact]').getAttribute('href'),
        linked: [...r.querySelectorAll('path[data-from][data-current]')].map(path => path.dataset.to),
        upcoming: r.querySelector('[data-ecosystem-upcoming]').textContent,
      };
    })()`);
    assert.deepEqual(state, { title: node.title, href: node.detailHref, contact: node.contactHref, linked: node.links, upcoming: node.upcoming });
  }
  await until(vendorRequested);
  assert.equal(await evaluate(overflow), 0);
  await evaluate('document.querySelector("[data-solution=software]").focus()');
  await key('ArrowRight', 39);
  assert.equal(await evaluate('document.activeElement.dataset.solution'), 'hosting');
  assert.equal(await evaluate('document.activeElement.getAttribute("aria-pressed")'), 'true');
  await click('[data-solution=ventas]');
  await click('[data-ecosystem-flow]');
  await ready(flow);
  await until(`location.hash === '#${flow}' && document.getElementById('${flow}').open`);
  await until(`Math.abs(document.getElementById('${flow}').getBoundingClientRect().top - (document.querySelector('.masthead').offsetHeight + 16)) < 2`);
  report.checks.push('Seis soluciones, relaciones conceptuales, navegación con teclado, destinos y carga diferida');

  for (const [index, stage] of AUTOMATION_STAGES.entries()) {
    await click(`[data-flow-options] button:nth-child(${index + 1})`);
    assert.equal(await evaluate(flowState), stage.id);
  }
  await click(runButton);
  const runState = await evaluate(`(() => {
    const root = document.getElementById('${flow}');
    const run = root.querySelector('[data-flow-run]');
    const bounds = run.getBoundingClientRect();
    return { running: root.hasAttribute('data-flow-running'), stage: root.dataset.flowStage,
      motion: document.body.dataset.qualityProfile, status: root.querySelector('[data-flow-status]').textContent,
      hit: document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)?.outerHTML.slice(0, 160) };
  })()`);
  assert.ok(runState.running, 'El botón inicia el recorrido animado. ' + JSON.stringify(runState));
  await until(`${flowState} === 'procesamiento' && !!document.querySelector('[data-flow-packet]').style.transform`);
  for (const stage of AUTOMATION_STAGES.slice(2)) await until(`${flowState} === '${stage.id}'`);
  await until(`!document.getElementById('${flow}').hasAttribute('data-flow-running')`);
  await click(runButton);
  await until(`${flowState} === 'procesamiento'`);
  await click(runButton);
  await wait(720);
  assert.equal(await evaluate(flowState), 'procesamiento');
  await click(runButton);
  await until(`${flowState} === 'procesamiento'`);
  await evaluate('scrollTo({top:0, behavior:"instant"})');
  await until(`!document.getElementById('${flow}').hasAttribute('data-flow-running')`);
  await wait(700);
  assert.equal(await evaluate(flowState), 'procesamiento');
  assert.equal(await evaluate('document.querySelector("[data-flow-packet]").style.transform'), '');
  report.checks.push('Cinco estados, transmisión animada, repetición, detención y cancelación fuera del viewport');

  await open(product);
  await ready(product);
  await until(`Math.abs(document.getElementById('${product}').getBoundingClientRect().top - (document.querySelector('.masthead').offsetHeight + 16)) < 2`);
  for (const [index, stage] of PRODUCT_STAGES.entries()) {
    await click(`[data-build-options] button:nth-child(${index + 1})`);
    assert.equal(await evaluate(productState), stage.id);
    assert.equal(await evaluate('document.querySelector("[data-build-view]:not([hidden])").dataset.buildView'), stage.id);
    assert.equal(await evaluate('document.querySelector("[data-build-artifact]").textContent'), stage.artifact);
  }
  for (const stage of PRODUCT_STAGES.toReversed().slice(1)) {
    await key('ArrowLeft', 37);
    assert.equal(await evaluate(productState), stage.id);
  }
  report.checks.push('Siete artefactos accesibles y navegación de construcción en ambos sentidos');

  for (const [width, height, reduced, quality] of [[820, 1180, false, 'balanced'], [390, 844, false, 'ultra'],
    [320, 740, false, 'lite'], [1440, 900, true, 'ultra']]) {
    const mobile = width < 1000;
    await viewport(width, height, mobile, reduced);
    for (const id of [board, flow, product]) {
      await open(id, `quality=${quality}&qa=${width}-${reduced}`);
      await ready(id);
      const metrics = await evaluate(`(() => {
        const root = document.getElementById('${id}');
        const smallTargets = [...root.querySelectorAll('button')].filter(button => {
          const rect = button.getBoundingClientRect();
          return rect.width && (rect.height < 43.5 || rect.left < 0 || rect.right > document.documentElement.clientWidth + 1);
        }).length;
        return { profile:document.body.dataset.qualityProfile, overflow:${overflow}, smallTargets };
      })()`);
      assert.equal(metrics.overflow, 0);
      assert.equal(metrics.smallTargets, 0);
      report.layouts.push({ width, height, reduced, id, ...metrics });
      const selector = { [board]: '[data-solution=barrios]', [flow]: '[data-flow-options] button:nth-child(3)', [product]: '[data-build-options] button:nth-child(5)' }[id];
      await click(selector, mobile);
      assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).getAttribute('aria-pressed')`), 'true');
      if (quality === 'lite' || reduced) {
        if (id === flow) {
          await click(runButton, mobile);
          assert.equal(await evaluate(flowState), 'resultado');
        }
        assert.equal(await evaluate(vendorRequested), false);
      }
    }
  }
  report.checks.push('Tablet, móvil, toque emulado, Cinematic Lite, movimiento reducido y áreas de toque');
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.failed, []);
} finally {
  if (output) {
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  }
  await close();
}
console.log(JSON.stringify(report, null, 2));
