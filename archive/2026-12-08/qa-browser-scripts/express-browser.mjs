import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openTestBrowser, wait } from './browser-cdp.mjs';
import { COMMERCIAL_SERVICES } from '../../../js/commercial-services.js';

const port = Number(process.argv[2] || 9264);
const output = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-53';
const origin = 'http://localhost:5500';
const client = await openTestBrowser(port);
const { page } = client;
const errors = [];
const failed = [];
const sizes = [];
const scenes = [];
const open = path => client.navigate(origin + path);
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const place = id => page.evaluate(`document.getElementById(${JSON.stringify(id)}).scrollIntoView({behavior:'instant'})`);
const motion = value => page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
const photo = 'document.querySelector(".backdrop.is-current img")';
async function until(expression) {
  for (let n = 0; n < 140; n++) {
    if (await page.evaluate(expression)) return;
    await wait(35);
  }
  throw Error(expression);
}
async function screenshot(name) {
  const { data } = await page.call('Page.captureScreenshot', { format: 'webp', quality: 89 });
  await writeFile(join(output, name + '.webp'), Buffer.from(data, 'base64'));
}
const auditNavigation = `(() => {
  const bounds = document.querySelector('.masthead__inner').getBoundingClientRect();
  const elements = [...document.querySelectorAll('.masthead .identity, .landing-nav a, .masthead__access, .masthead__social a, .menu-toggle')]
    .map(el => el.getBoundingClientRect()).filter(rect => rect.width && rect.height);
  const clashes = elements.some((a, i) => a.left < bounds.left-1 || a.right > bounds.right+1 ||
    elements.slice(i+1).some(b => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
  const social = [...document.querySelectorAll('.masthead__social a')].filter(a=>a.getBoundingClientRect().width).length;
  return { clashes, social, overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth };
})()`;

await mkdir(output, { recursive: true });
try {
  page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
  page.on('Log.entryAdded', ({ entry }) => { if (entry.level === 'error') errors.push(entry.text); });
  page.on('Runtime.consoleAPICalled', ({ type, args }) => { if (type === 'error') errors.push(args.map(arg => arg.value).join(' ')); });
  page.on('Network.responseReceived', ({ response }) => { if (response.status >= 400) failed.push(response.url); });
  await page.call('Network.enable');
  await motion('reduce');
  for (const width of [1440, 1280, 1024, 981, 980, 768, 390, 320]) {
    const height = width < 641 ? 740 : 900;
    await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 641, deviceScaleFactor: 1 });
    await open('/');
    await until('document.querySelectorAll(".masthead__social a").length===3 && document.querySelectorAll(".team-card").length===2');
    const expected = { clashes: false, social: width > 980 ? 3 : 0, overflow: 0 };
    assert.deepEqual(await page.evaluate(auditNavigation), expected, 'portada ' + width);
    if (width === 1440) {
      await until(`${photo}?.naturalWidth > 0`);
      await screenshot('portada-1440');
    }
    await place('beneficios');
    await page.evaluate('scrollBy({top:120,behavior:"instant"})');
    await until('document.querySelector(".masthead").dataset.mastheadSurface==="paper"');
    assert.deepEqual(await page.evaluate(auditNavigation), expected, 'beneficios ' + width);
    await place('quienes-somos');
    if ([1440,390].includes(width)) await screenshot('equipo-' + width);
    assert.equal(await page.evaluate('document.querySelectorAll(".team-card__status").length'), 2);
    sizes.push({ width, ...expected });
  }

  await page.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await open('/');
  await until('document.querySelectorAll(".masthead__social a").length===3');
  await click('.masthead__social a[data-channel=instagram]');
  await until('location.hash==="#canales-sociales"');
  assert.match(await page.evaluate('document.querySelector("[data-social-status]").textContent'), /Instagram/);
  assert.equal(await page.evaluate('document.querySelectorAll("[data-channel][target=_blank]").length'), 0);
  assert.equal(await page.evaluate('document.querySelector("[data-contact-email]").textContent'), 'contacto@ejemplo.invalid · Ejemplo');
  await page.evaluate(`(() => {
    const form=document.getElementById('contact-form');
    form.elements.nombre.value='Prueba local';
    form.elements.correo.value='consulta@example.test';
    form.elements.mensaje.value='Prueba del formulario';
    form.requestSubmit();
  })()`);
  assert.equal(await page.evaluate('document.querySelector("#send-contact").hasAttribute("href")'), false);
  const state = await page.evaluate(`(async () => {
    localStorage.setItem('tech-landing-brand-v1',JSON.stringify({
      name:'FFT QA',accent:'#65c6c0',dark:'#0e1b2c',identityVersion:3,email:'',extra:'conservar'
    }));
    const repo=await import('/js/banners.repository.js');
    return {banners:await repo.getAllBanners({resolveMedia:false}), team:await repo.getTeam()};
  })()`);
  await open('/brand.html#canales-config');
  assert.equal(await page.evaluate('document.querySelector("#brand-form").elements.accent.value'), '#65c6c0');
  await click('#brand-preset');
  await page.evaluate(`(() => {
    const form=document.getElementById('brand-form');
    Object.assign(form.elements.email,{value:'contacto@example.test'});
    Object.assign(form.elements.whatsapp,{value:'+999 1234567'});
    Object.assign(form.elements.hours,{value:'Horario de prueba'});
    Object.assign(form.elements.instagram,{value:'https://www.instagram.com/fft-qa-fixture/'});
    form.requestSubmit();
  })()`);
  await until('document.getElementById("message").textContent==="Identidad guardada."');
  await open('/?servicio=software#contacto');
  await until('document.querySelector("[data-contact-hours]").textContent==="Horario de prueba"');
  const stored = await page.evaluate(`(async () => {
    const repo=await import('/js/banners.repository.js');
    return {banners:await repo.getAllBanners({resolveMedia:false}), team:await repo.getTeam()};
  })()`);
  assert.deepEqual(stored, state);
  assert.equal(await page.evaluate('document.querySelector(".masthead__social a[data-channel=whatsapp]").href'), 'https://wa.me/9991234567');
  assert.equal(await page.evaluate('document.querySelector(".masthead__social a[data-channel=instagram]").href'), 'https://www.instagram.com/fft-qa-fixture/');
  assert.equal(await page.evaluate('document.querySelector("[data-contact-email]").textContent'), 'contacto@example.test');
  assert.equal(await page.evaluate('JSON.parse(localStorage.getItem("tech-landing-brand-v1")).extra'), 'conservar');
  assert.equal(await page.evaluate('document.querySelector("#brand-form") === null && document.querySelector("[data-brand-name]").textContent==="FFT QA"'), true);

  await motion('no-preference');
  await open('/?quality=ultra&cinematic=comercial');
  for (const [index, service] of COMMERCIAL_SERVICES.entries()) {
    await page.evaluate('scrollTo({top:0,behavior:"instant"})');
    await click(`.hero__indicators button:nth-child(${index + 1})`);
    await until(`${photo}?.naturalWidth && ${photo}.currentSrc.includes("orbital-${service.artwork}")`);
    await page.evaluate('scrollTo({top:280,behavior:"instant"})');
    await until('Number(document.querySelector(".cover").style.getPropertyValue("--cover-progress"))>.2');
    const style = await page.evaluate(`({
      stage:getComputedStyle(document.querySelector('.hero__stage')).transform,
      backdrop:Number(getComputedStyle(document.querySelector('.hero__backdrops')).opacity)
    })`);
    assert.notEqual(style.stage, 'none');
    assert.ok(style.backdrop < 1);
    scenes.push(service.id);
  }
  await motion('reduce');
  await until('document.body.dataset.scrollQuality==="reduced"');
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".hero__stage")).transform'), 'none');

  const clean = await openTestBrowser(port);
  try {
    await clean.navigate('http://127.0.0.1:5500/');
    for (let n = 0; n < 70 && !await clean.page.evaluate('document.querySelectorAll(".hero__indicators button").length===6'); n++) await wait(40);
    assert.equal(await clean.page.evaluate('document.querySelectorAll(".hero__indicators button").length'), 6);
    assert.equal(await clean.page.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--brand-dark").trim()'), '#080f19');
    assert.equal(await clean.page.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--brand-accent").trim()'), '#2563eb');
    assert.equal(await clean.page.evaluate('localStorage.getItem("tech-landing-brand-v1")'), null);
  } finally { await clean.close(); }
  assert.deepEqual(errors, []);
  assert.deepEqual(failed, []);
} finally {
  await writeFile(join(output, 'express.json'), JSON.stringify({ browser: client.version.Browser, sizes, scenes, errors, failed }, null, 2) + '\n');
  await client.close();
}
console.log(JSON.stringify({ sizes, scenes, errors, failed }));
