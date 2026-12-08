/**
 * Ejecutar con un Chromium de prueba que exponga DevTools en loopback.
 * node tests/scroll-benchmark.mjs 9243 archive/2026-12-08/qa-fases/qa-fase-3/antes-software.json
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { connect, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2]);
const output = process.argv[3];
const diagnostic = process.argv[4] === 'diagnostico';
const desktopHeroOnly = process.argv[4] === 'portada';
if (!Number.isInteger(port) || port <= 0 || port > 65535 || !output) {
  throw new Error('Uso: node tests/scroll-benchmark.mjs <puerto DevTools> <archivo JSON>');
}
const endpoint = 'http://127.0.0.1:' + port;
const catalog = process.argv.includes('comercial') ? 'comercial' : 'demo';
const landing = 'http://localhost:5500/?cinematic=' + catalog;
const info = await (await fetch(endpoint + '/json/version')).json();

function traceSummary(trace) {
  const groups = {
    UpdateLayoutTree: 'styles', RecalculateStyles: 'styles', Layout: 'layout',
    PrePaint: 'prePaint', Paint: 'paint', Layerize: 'layers',
    CompositeLayers: 'composite', RasterTask: 'raster', Commit: 'commit',
  };
  const totals = Object.fromEntries([...new Set(Object.values(groups))].map(name => [name, { events: 0, ms: 0 }]));
  for (const event of trace.traceEvents) {
    const group = groups[event.name];
    if (!group || event.ph !== 'X') continue;
    totals[group].events++;
    totals[group].ms += event.dur / 1000;
  }
  for (const total of Object.values(totals)) total.ms = Number(total.ms.toFixed(2));
  return totals;
}

const browser = await connect(info.webSocketDebuggerUrl);
const { gpu } = await browser.call('SystemInfo.getInfo');
const { browserContextId } = await browser.call('Target.createBrowserContext');
const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId });
const targets = await (await fetch(endpoint + '/json/list')).json();
const page = await connect(targets.find(target => target.id === targetId).webSocketDebuggerUrl);
const report = {
  browser: info.Browser,
  renderer: gpu.auxAttributes?.glRenderer,
  device: gpu.devices.map(device => device.deviceString),
  features: Object.fromEntries(['gpu_compositing', 'rasterization', 'canvas_oop_rasterization', 'webgl'].map(key => [key, gpu.featureStatus[key]])),
  viewportScale: 1,
  catalog,
  repetitions: 3,
  diagnostic,
  desktopHeroOnly,
  measurements: [],
};

const evaluate = async expression => {
  const result = await page.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const metrics = async () => Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(metric => [metric.name, metric.value]));

try {
  await page.call('Page.enable');
  await page.call('Performance.enable');
  await page.call('Page.bringToFront');
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const original = requestAnimationFrame.bind(window);
    const cancel = cancelAnimationFrame.bind(window);
    const pending = new Set();
    window.benchmarkFrame = original;
    window.requestAnimationFrame = callback => {
      const id = original(time => { pending.delete(id); callback(time); });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = id => { pending.delete(id); cancel(id); };
    window.benchmarkPending = () => pending.size;
  })()` });
  const viewports = [[1440, 900, false], [390, 844, true]];
  const modes = desktopHeroOnly ? ['hero'] : ['static', 'hero', 'scroll'];
  const runs = diagnostic
    ? [1, 2, 3].flatMap(iteration => ['hero', 'hero-sin-atmosfera', 'hero-sin-zoom'].map(mode => [mode, iteration]))
    : modes.flatMap(mode => [1, 2, 3].map(iteration => [mode, iteration]));
  for (const [width, height, mobile] of diagnostic || desktopHeroOnly ? viewports.slice(0, 1) : viewports) {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
    for (const [mode, iteration] of runs) {
        await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: mode === 'static' ? 'reduce' : 'no-preference' }] });
        await page.call('Page.navigate', { url: landing });
        await wait(650);
        await evaluate(`new Promise((resolve, reject) => {
          const start = performance.now();
          const ready = () => {
            const image = document.querySelector('.backdrop.is-current img');
            if (image?.naturalWidth && document.readyState === 'complete') resolve();
            else if (performance.now() - start > 4500) reject(Error('La portada no está lista'));
            else setTimeout(ready, 60);
          };
          ready();
        })`);
        const treatment = {
          'hero-sin-atmosfera': '.scene-atmosphere { visibility: hidden !important; }',
          'hero-sin-zoom': '.landing .backdrop__image img { animation: none !important; }',
        }[mode];
        if (treatment) await evaluate(`(() => {
          const style = document.createElement('style');
          style.textContent = ${JSON.stringify(treatment)};
          document.head.append(style);
        })()`);
        await page.call('HeapProfiler.collectGarbage');
        const before = await metrics();
        await browser.call('Tracing.start', {
          categories: 'devtools.timeline,disabled-by-default-devtools.timeline,cc,gpu',
          transferMode: 'ReturnAsStream',
        });
        const sample = await evaluate(`new Promise(resolve => {
          const mode = ${JSON.stringify(mode)};
          const budget = mode === 'scroll' ? 3200 : 1600;
          const entries = [];
          const observer = new PerformanceObserver(list => entries.push(...list.getEntries().map(item => item.duration)));
          observer.observe({ type: 'longtask' });
          const deltas = [];
          let maxRaf = 0, maxCanvas = 0, maxVisible = 0;
          const start = performance.now();
          let last, final;
          const endScroll = document.documentElement.scrollHeight - innerHeight;
          const image = document.querySelector('.backdrop.is-current img');
          const source = { width: image.naturalWidth, height: image.naturalHeight, src: image.currentSrc.split('/').at(-1) };
          if (mode.startsWith('hero')) document.querySelector('.hero__next').click();
          const tick = now => {
            if (last !== undefined) deltas.push(now - last);
            last = now;
            maxRaf = Math.max(maxRaf, benchmarkPending());
            maxCanvas = Math.max(maxCanvas, document.querySelectorAll('canvas.scene-atmosphere').length);
            maxVisible = Math.max(maxVisible, document.querySelectorAll('.hero__slides > .slide:not([hidden])').length);
            if (mode === 'scroll') scrollTo({ top: endScroll * Math.min(1, (now - start) / budget), behavior: 'instant' });
            if (now - start < budget) benchmarkFrame(tick);
            else {
              final = now;
              setTimeout(() => {
                observer.disconnect();
                const sorted = deltas.slice().sort((a, b) => a - b);
                const p95 = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0;
                resolve({ frames: deltas.length + 1, p95: Number(p95.toFixed(2)), duration: Math.round(final - start),
                  fps: Number(((deltas.length + 1) * 1000 / (final - start)).toFixed(1)), longTasks: entries,
                  maxRaf, maxCanvas, maxVisible, source, finalRaf: benchmarkPending(),
                  sceneQuality: document.querySelector('.backdrop.is-current')?.dataset.sceneQuality,
                  scrollQuality: document.body.dataset.scrollQuality, visibility: document.visibilityState });
              }, 110);
            }
          };
          benchmarkFrame(tick);
        })`);
        const completed = browser.next('Tracing.tracingComplete');
        await browser.call('Tracing.end');
        const { stream } = await completed;
        const chunks = [];
        let eof = false;
        while (!eof) {
          const result = await browser.call('IO.read', { handle: stream, size: 524288 });
          chunks.push(result.base64Encoded ? Buffer.from(result.data, 'base64').toString('utf8') : result.data);
          eof = result.eof;
        }
        await browser.call('IO.close', { handle: stream });
        await page.call('HeapProfiler.collectGarbage');
        const after = await metrics();
        const stats = {
          width, height, mobile, mode, iteration, ...sample,
          performance: Object.fromEntries(['LayoutCount', 'RecalcStyleCount', 'LayoutDuration', 'RecalcStyleDuration', 'ScriptDuration', 'TaskDuration'].map(key => [key, Number((after[key] - before[key]).toFixed(5))])),
          collectedHeap: { before: before.JSHeapUsedSize, after: after.JSHeapUsedSize },
          trace: traceSummary(JSON.parse(chunks.join(''))),
        };
        report.measurements.push(stats);
        console.log(width, mode, iteration, stats.p95, stats.fps, stats.longTasks.length);
    }
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
} finally {
  page.close();
  await browser.call('Target.disposeBrowserContext', { browserContextId });
  browser.close();
}
