import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openTestBrowser, wait } from './browser-cdp.mjs';

const output = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-5';
const duration = Number(process.argv[4] || 60) * 1000;
const client = await openTestBrowser(Number(process.argv[2] || 9255));
const { page, navigate, browser } = client;
const evalPage = page.evaluate;
const base = 'http://localhost:5500';
const ids = ['software', 'infraestructura', 'automatizacion', 'diseno'];
const checks = [];
const errors = [];
const report = { browser: client.version.Browser, checks, errors, resolutions: [] };
const open = path => navigate(base + path);
const click = selector => evalPage('document.querySelector(' + JSON.stringify(selector) + ').click()');
const read = selector => evalPage('document.querySelector(' + JSON.stringify(selector) + ').textContent.trim()');
const value = (selector, next, event = 'input') => evalPage(`(() => {
  const control = document.querySelector(${JSON.stringify(selector)});
  control.value = ${JSON.stringify(next)};
  control.dispatchEvent(new Event(${JSON.stringify(event)}, { bubbles: true }));
})()`);
const viewport = async (width, height, mobile) => {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
};
const media = value => page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
async function until(expression) {
  for (let tries = 0; tries < 200; tries++) {
    try { if (await evalPage(expression)) return; } catch (error) {
      if (!/context|undefined|null/i.test(error.message)) throw error;
    }
    await wait(25);
  }
  throw Error('Tiempo de espera: ' + expression);
}
const ready = id => until('document.body.dataset.lab === ' + JSON.stringify(id) + ' && document.querySelector(".work-heading") && document.querySelector(".lab-work").getAttribute("aria-busy") === "false"');
const choose = async id => {
  await click('.labs-nav a[href="#' + id + '"]');
  await ready(id);
};
const metrics = async () => Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(item => [item.name, item.value]));
const memory = async () => ({ ...await page.call('Memory.getDOMCounters'), heap: (await metrics()).JSHeapUsedSize });
const shot = async name => {
  const layout = await page.call('Page.getLayoutMetrics');
  const { width, height } = layout.cssContentSize;
  const image = await page.call('Page.captureScreenshot', {
    format: 'webp', quality: 91, captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });
  await writeFile(join(output, name + '.webp'), Buffer.from(image.data, 'base64'));
};

page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
page.on('Runtime.consoleAPICalled', event => {
  if (event.type === 'error') errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
});
page.on('Log.entryAdded', ({ entry }) => {
  if (entry.level === 'error') errors.push(entry.text);
});

try {
  await mkdir(output, { recursive: true });
  const { gpu } = await browser.call('SystemInfo.getInfo');
  report.renderer = gpu.auxAttributes?.glRenderer;
  report.compositing = gpu.featureStatus.gpu_compositing;
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const timers = new Set(), frames = new Set();
    const timeout = setTimeout.bind(window), cancelTimeout = clearTimeout.bind(window);
    const frame = requestAnimationFrame.bind(window), cancelFrame = cancelAnimationFrame.bind(window);
    window.rawTimeout = timeout;
    window.rawFrame = frame;
    window.pendingLabWork = () => ({ timers: timers.size, frames: frames.size });
    window.setTimeout = (callback, delay, ...args) => {
      const id = timeout(() => { timers.delete(id); callback(...args); }, delay);
      timers.add(id);
      return id;
    };
    window.clearTimeout = id => { timers.delete(id); cancelTimeout(id); };
    window.requestAnimationFrame = callback => {
      const id = frame(now => { frames.delete(id); callback(now); });
      frames.add(id);
      return id;
    };
    window.cancelAnimationFrame = id => { frames.delete(id); cancelFrame(id); };
  })()` });
  await media('no-preference');
  for (const [width,height] of [[1920,1080],[1440,900],[1280,900],[1024,768],[768,1024],[430,932],[390,844],[360,800],[320,740]]) {
    await viewport(width, height, width <= 900);
    await open('/labs.html?resolution=' + width);
    await ready('software');
    const views = {};
    for (const id of ids) {
      await choose(id);
      views[id] = await evalPage('document.documentElement.scrollWidth - document.documentElement.clientWidth');
      assert.equal(views[id], 0, width + ' px ' + id);
    }
    report.resolutions.push({ width, height, views });
  }
  checks.push('Los cuatro laboratorios en nueve resoluciones y sin desbordamiento horizontal');

  await viewport(1440, 900, false);
  await open('/labs.html?quality=ultra#software');
  await ready('software');
  const resourceNames = () => evalPage(`performance.getEntriesByType('resource').map(item => new URL(item.name).pathname)`);
  assert.ok((await resourceNames()).includes('/js/labs/software.js'));
  assert.equal((await resourceNames()).some(path => /^\/js\/labs\/(infrastructure|automation|design)\.js$/.test(path)), false);
  assert.equal(await read('[data-total]'), '6');
  await click('[data-action="new"]');
  await value('[data-editor] [name="title"]', '   ');
  await evalPage('document.querySelector("[data-editor] form").requestSubmit()');
  assert.match(await read('.lab-inline-error'), /entre 3 y 80/);
  await value('[data-editor] [name="title"]', 'Cierre de solicitud QA');
  await value('[data-editor] [name="status"]', 'Resuelta');
  await evalPage('document.querySelector("[data-editor] form").requestSubmit()');
  assert.equal(await read('[data-total]'), '7');
  assert.equal(await read('[data-rate]'), '43 %');
  await click('[data-action="edit"][data-record="S-007"]');
  await value('[data-editor] [name="status"]', 'En curso');
  await evalPage('document.querySelector("[data-editor] form").requestSubmit()');
  assert.equal(await read('[data-rate]'), '29 %');
  await value('[data-search]', 'inexistente');
  assert.equal(await evalPage('document.querySelector("[data-empty]").hidden'), false);
  await value('[data-search]', 'solicitud qa');
  await value('[data-status]', 'En curso', 'change');
  assert.equal(await evalPage('document.querySelectorAll("tbody tr").length'), 1);
  await click('[data-action="remove"][data-record="S-007"]');
  await click('[data-remove-dialog] [data-action="cancel"]');
  assert.equal(await read('[data-total]'), '7');
  await click('[data-action="remove"][data-record="S-007"]');
  await click('[data-action="confirm-remove"]');
  assert.equal(await read('[data-total]'), '6');
  await click('[data-reset]');
  await click('[data-sort="title"]');
  const sorted = await read('tbody [data-field="title"]');
  await click('[data-sort="title"]');
  assert.notEqual(await read('tbody [data-field="title"]'), sorted);
  checks.push('Software con validación, alta, edición, indicadores, consulta vacía, filtros, orden, cancelación y borrado');

  await choose('infraestructura');
  assert.equal(await read('[data-processed]'), '156');
  await click('[data-fail]');
  assert.equal(await read('[data-processed]'), '120');
  assert.equal(await read('[data-pending]'), '36');
  await click('[data-restore]');
  assert.equal(await read('[data-free]'), '24');
  await value('[data-field="strategy"]', 'prioridad');
  assert.deepEqual(await evalPage('[...document.querySelectorAll(".rack-value")].map(node=>node.textContent)'), ['60','60','36']);
  await value('[data-field="nodes"]', '2');
  await value('[data-field="capacity"]', '45');
  assert.equal(await read('[data-processed]'), '90');
  await value('[data-field="requests"]', '71');
  assert.equal(await read('[data-free]'), '19');
  await click('[data-node="0"]');
  await click('[data-node="1"]');
  assert.equal(await read('[data-pending]'), '71');
  await click('[data-reset]');
  assert.equal(await read('[data-processed]'), '156');
  checks.push('Infraestructura con ajustes de las cuatro entradas, reparto, caída, recuperación y todos los nodos fuera');

  await choose('automatizacion');
  const run = () => click('[data-action="run"]');
  const phase = expected => until('document.querySelector("[data-phase]")?.textContent === ' + JSON.stringify(expected));
  await run();
  await click('[data-action="pause"]');
  await phase('En pausa');
  assert.deepEqual(await evalPage('pendingLabWork()'), { timers: 0, frames: 0 });
  await click('[data-action="step"]');
  assert.equal(await read('.workflow-steps li:first-child .workflow-status'), 'Completado');
  await run();
  await phase('Flujo finalizado');
  await value('[data-scenario]', 'manual', 'change');
  await run();
  await phase('Revisión requerida');
  await click('[data-action="recover"]');
  assert.equal(await read('.workflow-steps li:nth-child(2) .workflow-status'), 'Completado');
  for (const mode of ['invalid','failure']) {
    await value('[data-scenario]', mode, 'change');
    await run();
    await phase('Requiere recuperación');
    await click('[data-action="recover"]');
    await run();
    await phase('Flujo finalizado');
  }
  await value('[data-scenario]', 'silent', 'change');
  await run();
  await phase('Flujo finalizado');
  assert.equal(await read('.workflow-steps li:nth-child(5) .workflow-status'), 'Omitido');
  await click('[data-reset]');
  assert.equal(await read('.workflow-steps li:nth-child(5) .workflow-status'), 'Pendiente');
  await run();
  await choose('diseno');
  assert.deepEqual(await evalPage('pendingLabWork()'), { timers: 0, frames: 0 });
  checks.push('Automatización con ejecución completa y por pasos, pausa, aprobación, dos fallos, recuperación, omisión y cancelación al cambiar de módulo');

  const desktopPreview = await evalPage('document.querySelector(".design-preview").clientWidth');
  await click('[data-device="tablet"]');
  const tabletPreview = await evalPage('document.querySelector(".design-preview").clientWidth');
  await click('[data-device="mobile"]');
  assert.ok(desktopPreview > tabletPreview && tabletPreview > await evalPage('document.querySelector(".design-preview").clientWidth'));
  await value('[data-split]', '69');
  assert.equal(await evalPage('document.querySelector(".design-preview").style.getPropertyValue("--design-split")'), '69%');
  await click('[data-mode="wire"]');
  assert.equal(await evalPage('document.querySelector("[data-split]").disabled'), true);
  await click('[data-mode="final"]');
  const initialPaper = await evalPage('getComputedStyle(document.querySelector(".sample-live")).backgroundColor');
  await value('select[data-palette]', 'terracotta');
  await value('select[data-type]', 'mono');
  await value('select[data-layout]', 'mirror');
  assert.deepEqual(await evalPage('[...["palette","type","layout"].map(key=>document.querySelector(".design-preview").dataset[key])]'), ['terracotta','mono','mirror']);
  assert.notEqual(await evalPage('getComputedStyle(document.querySelector(".sample-live")).backgroundColor'), initialPaper);
  await click('[data-material="1"]');
  assert.match(await read('.sample-live [data-material-detail]'), /metálica/);
  await click('input[data-animate]');
  assert.equal(await evalPage('document.querySelector(".design-preview").dataset.animate'), 'false');
  await click('input[data-animate]');
  await click('[data-reduce]');
  assert.equal(await evalPage('document.querySelector(".design-preview").dataset.animate'), 'false');
  await click('[data-reset]');
  assert.equal(await evalPage('document.querySelector(".design-preview").dataset.palette'), 'mineral');
  assert.equal(await evalPage('localStorage.length'), 0);
  await choose('software');
  assert.equal(await read('[data-total]'), '6');
  await evalPage('history.back()');
  await ready('diseno');
  await evalPage('history.forward()');
  await ready('software');
  checks.push('Diseño con cambios reales de tamaño, comparación, aspecto, selección interactiva, movimiento y restauración; historial y aislamiento');

  for (const tier of ['ultra','balanced','lite']) {
    await open('/labs.html?quality=' + tier + '#diseno');
    await ready('diseno');
    assert.equal(await evalPage('document.body.dataset.qualityProfile'), tier);
  }
  await media('reduce');
  await open('/labs.html?quality=ultra&reduced=1#diseno');
  await ready('diseno');
  assert.equal(await evalPage('document.body.dataset.qualityProfile'), 'lite');
  assert.equal(await evalPage('getComputedStyle(document.querySelector(".sample-art")).transitionDuration'), '0s');
  await media('no-preference');
  report.contrast = await evalPage(`(() => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const linear = n => n / 255 <= .04045 ? n / 255 / 12.92 : ((n / 255 + .055) / 1.055) ** 2.4;
    const lum = color => {
      c.fillStyle = color;
      c.fillRect(0,0,1,1);
      const a = c.getImageData(0,0,1,1).data;
      return .2126 * linear(a[0]) + .7152 * linear(a[1]) + .0722 * linear(a[2]);
    };
    const ratio = (ink,paper) => {
      const l = [lum(ink),lum(paper)].sort((x,y)=>y-x);
      return +((l[0]+.05)/(l[1]+.05)).toFixed(2);
    };
    const result = {};
    const shell = getComputedStyle(document.body);
    const prop = (style,name) => style.getPropertyValue(name).trim();
    const panel = getComputedStyle(document.querySelector('.lab-workspace')).backgroundColor;
    result.text = ratio(shell.color,panel);
    result.muted = ratio(getComputedStyle(document.querySelector('.lab-description')).color,panel);
    result.primary = ratio(getComputedStyle(document.querySelector('[data-contact]')).color,getComputedStyle(document.querySelector('[data-contact]')).backgroundColor);
    for (const palette of ['mineral','terracotta','deep']) {
      const preview = document.querySelector('.design-preview');
      preview.dataset.palette = palette;
      const style = getComputedStyle(preview);
      result[palette] = ratio(prop(style,'--sample-ink'),prop(style,'--sample-paper'));
    }
    return result;
  })()`);
  assert.ok(Object.values(report.contrast).every(ratio => ratio >= 4.5), JSON.stringify(report.contrast));
  checks.push('Tres perfiles, prioridad al movimiento reducido y contrastes de texto en identidad provisional y las tres paletas de muestra');

  await open('/?cinematic=demo');
  assert.equal((await resourceNames()).some(path => /\/js\/(?:labs|lab-catalog)/.test(path)), false);
  await evalPage("document.querySelector('#servicio-software a[href^=\"/labs.html\"]').scrollIntoView({ behavior:'instant', block:'center' })");
  await wait(160);
  const originY = await evalPage(`(() => {
    const y = scrollY;
    document.querySelector('#servicio-software a[href^="/labs.html"]').click();
    return y;
  })()`);
  await until('location.pathname === "/labs.html"');
  await ready('software');
  await choose('infraestructura');
  await click('[data-exit]');
  await until('location.pathname === "/"');
  await wait(160);
  const landingY = await evalPage('scrollY');
  assert.ok(Math.abs(originY - landingY) < 5, JSON.stringify({ originY, landingY }));
  await open('/experience.html?quality=lite#vps');
  await until('document.body.hasAttribute("data-spatial-ready")');
  assert.equal((await resourceNames()).some(path => /\/js\/(?:labs|lab-catalog)/.test(path)), false);
  await click('#vps .spatial-lab-link');
  await until('location.pathname === "/labs.html"');
  await ready('infraestructura');
  await choose('automatizacion');
  await click('[data-exit]');
  await until('location.pathname === "/experience.html" && location.hash === "#vps" && document.body.hasAttribute("data-spatial-ready")');
  assert.equal(await evalPage('document.querySelector(".destination:not([hidden])").id'), 'vps');
  report.origin = { landing: [originY, landingY], spatial: 'vps' };
  checks.push('Entrada desde Soluciones y el universo, retorno por historial al píxel y al destino, gráficos aislados');

  await open('/labs.html#automatizacion');
  await ready('automatizacion');
  await click('[data-contact]');
  await until('document.querySelector("#contact-form")?.elements.servicio?.value === "ventas"');
  assert.equal(await evalPage('document.querySelector("#contact-form").elements.mensaje.value'), '');
  await open('/labs.html#diseno');
  await ready('diseno');
  await click('[data-summary]');
  await click('[data-contact]');
  await until('document.querySelector("#contact-form")?.elements.mensaje?.value.includes("Exploré la comparación")');
  assert.equal(await evalPage('document.querySelector("#contact-form").elements.servicio.value'), 'software');
  await evalPage(`(() => {
    const form = document.querySelector('#contact-form');
    form.elements.nombre.value = 'Prueba local';
    form.elements.correo.value = 'prueba@example.test';
    form.requestSubmit();
  })()`);
  assert.match(await read('#contact-text'), /Servicio: Sistemas web a medida/);
  assert.equal(await evalPage('document.querySelector("#send-contact").hidden'), true);
  const faq = await evalPage("document.querySelector('#preguntas details summary').click(); document.querySelector('#preguntas details').open");
  assert.equal(faq, true);
  checks.push('Contacto existente preseleccionado, resumen voluntario, consulta local y FAQ');

  await open('/brand.html');
  await evalPage(`(() => {
    const form = document.querySelector('#brand-form');
    form.elements.name.value = 'FFT QA Fase 5';
    form.elements.accent.value = '#7dd5fc';
    form.elements.dark.value = '#273641';
    form.requestSubmit();
  })()`);
  await open('/labs.html');
  await ready('software');
  assert.equal(await read('[data-brand-name]'), 'FFT QA Fase 5');
  assert.equal(await evalPage('getComputedStyle(document.documentElement).getPropertyValue("--brand-accent").trim()'), '#7dd5fc');
  await evalPage('localStorage.removeItem("tech-landing-brand-v1")');
  await viewport(390, 844, true);
  await open('/labs.html?touch=1');
  await ready('software');
  const point = await evalPage(`(() => {
    const link = document.querySelector('.labs-nav [href="#infraestructura"]');
    const rect = link.getBoundingClientRect();
    return { x:rect.x + rect.width / 2, y:rect.y + rect.height / 2 };
  })()`);
  await page.call('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[point] });
  await page.call('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await ready('infraestructura');
  await evalPage('document.querySelector("[data-reset]").focus()');
  await page.call('Input.dispatchKeyEvent', { type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, text:'\r', unmodifiedText:'\r' });
  await page.call('Input.dispatchKeyEvent', { type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
  assert.match(await read('.lab-notice'), /reiniciada/);
  checks.push('Persistencia de nombre y acento dinámicos, toque emulado y activación por teclado');

  await page.call('Emulation.setScriptExecutionDisabled', { value:true });
  await open('/labs.html?nojs=1#diseno');
  const { root } = await page.call('DOM.getDocument');
  const { nodeIds } = await page.call('DOM.querySelectorAll', { nodeId:root.nodeId, selector:'.lab-static article' });
  assert.equal(nodeIds.length, 4);
  await page.call('Emulation.setScriptExecutionDisabled', { value:false });
  checks.push('Contenido informativo de los cuatro laboratorios con JavaScript deshabilitado');

  for (const [width, height, mobile] of [[1440,900,false],[390,844,true]]) {
    await viewport(width, height, mobile);
    for (const id of ids) {
      await open('/labs.html?capture=' + id + '#' + id);
      await ready(id);
      if (id === 'automatizacion') {
        await run();
        await phase('Flujo finalizado');
      }
      if (id === 'infraestructura') await click('[data-fail]');
      if (id === 'diseno') await value('[data-split]', '55');
      await wait(180);
      await shot(id + '-' + width);
    }
  }

  await viewport(1440,900,false);
  await open('/labs.html?performance=1&quality=ultra#software');
  await ready('software');
  await page.call('HeapProfiler.collectGarbage');
  const before = await memory();
  report.session = await evalPage(`(async () => {
    const actions = {
      software: ['[data-sort="title"]', '[data-sort="priority"]'],
      infraestructura: ['[data-fail]', '[data-restore]'],
      automatizacion: ['[data-action="run"]'],
      diseno: ['[data-device="tablet"]', '[data-material="2"]'],
    };
    const links = [...document.querySelectorAll('.labs-nav a')];
    const gaps = [], longTasks = [];
    const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry=>Math.round(entry.duration))));
    observer.observe({type:'longtask'});
    let visits = 0, interactions = 0, maxTimers = 0, maxFrames = 0, last, finish;
    const start = performance.now();
    let deadline = start;
    let performActions = true;
    await new Promise(resolve => {
      const tick = now => {
        if (last !== undefined) gaps.push(now-last);
        last = now;
        const active = document.body.dataset.lab;
        const pending = pendingLabWork();
        maxTimers = Math.max(maxTimers,pending.timers);
        maxFrames = Math.max(maxFrames,pending.frames);
        if (now >= deadline) {
          if (performActions) {
            if (document.querySelector('.lab-work').getAttribute('aria-busy') === 'false') {
              for (const selector of actions[active]) {
                const button = document.querySelector(selector);
                if (button && !button.disabled) { button.click(); interactions++; }
              }
            }
            deadline = now + (active === 'automatizacion' ? 980 : 460);
          } else {
            links[++visits % links.length].click();
            deadline = now + 120;
          }
          performActions = !performActions;
        }
        if (now-start < ${duration}) rawFrame(tick);
        else { finish = now; resolve(); }
      };
      rawFrame(tick);
    });
    document.querySelector('.labs-nav a[href="#software"]').click();
    await new Promise(resolve=>rawTimeout(resolve,550));
    observer.disconnect();
    const sorted = gaps.slice().sort((a,b)=>a-b);
    return { visits, interactions, duration:Math.round(finish-start), fps:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(1),
      p95:+sorted[Math.floor((sorted.length-1)*.95)].toFixed(2), max:+sorted.at(-1).toFixed(2),
      longTasks, maxTimers, maxFrames, idle:pendingLabWork() };
  })()`, duration + 11000);
  await page.call('HeapProfiler.collectGarbage');
  report.session.memory = { before, after: await memory() };
  assert.equal(report.session.maxTimers, 1);
  assert.equal(report.session.maxFrames, 0);
  assert.deepEqual(report.session.idle, { timers:0, frames:0 });
  await choose('automatizacion');
  await run();
  assert.deepEqual(await evalPage('pendingLabWork()'), { timers:1, frames:0 });
  await evalPage(`(() => {
    Object.defineProperty(document,'hidden',{ configurable:true, value:true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  })()`);
  await phase('En pausa');
  assert.deepEqual(await evalPage('pendingLabWork()'), { timers:0, frames:0 });
  await run();
  await evalPage(`window.addEventListener('pagehide', () => {
    sessionStorage.setItem('fft-lab-qa-release', JSON.stringify(pendingLabWork()));
  }, { once: true })`);
  await click('[data-exit]');
  await until('location.pathname === "/"');
  assert.deepEqual(await evalPage('JSON.parse(sessionStorage.getItem("fft-lab-qa-release"))'), { timers:0, frames:0 });
  checks.push('Sesión prolongada con alternancia, un temporizador activo, pausa al simular ocultamiento y limpieza durante la salida real');
  assert.deepEqual(errors, []);
} finally {
  await writeFile(join(output,'laboratorios.json'), JSON.stringify(report,null,2) + '\n');
  await client.close();
}
console.log(JSON.stringify(report,null,2));
