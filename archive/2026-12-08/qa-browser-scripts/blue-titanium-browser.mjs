import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { connect, openTestBrowser, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2] || 9264);
const output = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-52-blue';
const engine = process.argv[4] || '';
const capture = !process.argv.includes('--solo-informe');
const origin = 'http://localhost:5500';
const session = await openTestBrowser(port);
const { page } = session;
const report = { browser: session.version.Browser, matrix: [], checks: [], errors: [], failedRequests: [] };
let other;

async function monitor(target) {
  target.on('Runtime.exceptionThrown', ({ exceptionDetails }) =>
    report.errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
  target.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') report.errors.push(args.map(arg => arg.value ?? arg.description).join(' '));
  });
  target.on('Log.entryAdded', ({ entry }) => { if (entry.level === 'error') report.errors.push(entry.text); });
  target.on('Network.responseReceived', ({ response }) => {
    if (response.status >= 400) report.failedRequests.push({ status: response.status, url: response.url });
  });
  await target.call('Runtime.enable');
  await target.call('Log.enable');
  await target.call('Network.enable');
}

async function until(target, expression) {
  for (let iteration = 0; iteration < 150; iteration++) {
    try {
      if (await target.evaluate(expression)) return;
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context/i.test(error.message)) throw error;
    }
    await wait(35);
  }
  throw Error('Tiempo de espera: ' + expression);
}

async function viewport(width, height) {
  const mobile = width <= 768;
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
}
const open = path => session.navigate(origin + path);
const click = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const position = selector => page.evaluate(`document.querySelector(${JSON.stringify(selector)})
  .scrollIntoView({behavior:'instant',block:'start'})`);
async function shot(name, section) {
  if (!capture) return;
  const options = { format: 'webp', quality: 90 };
  if (section) {
    options.captureBeyondViewport = true;
    options.clip = await page.evaluate(`(() => {
      const bounds=document.querySelector(${JSON.stringify(section)}).getBoundingClientRect();
      return {x:Math.max(0,bounds.x+scrollX),y:bounds.y+scrollY,width:bounds.width,height:bounds.height,scale:1};
    })()`);
  }
  const { data } = await page.call('Page.captureScreenshot', options);
  await writeFile(join(output, name + '.webp'), Buffer.from(data, 'base64'));
}

const audit = `(() => {
  const errors = [];
  const overlap = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const rect = node => node.getBoundingClientRect();
  const checkGroup = nodes => {
    for (const [index, node] of nodes.entries()) {
      const a = rect(node);
      if (a.width && a.height && (a.left < -1 || a.right > innerWidth+1 ||
          nodes.slice(index+1).some(other => overlap(a,rect(other))))) errors.push(node.className || node.textContent);
    }
  };
  for (const group of document.querySelectorAll('.social-links')) {
    const links = [...group.querySelectorAll('a')].filter(link => rect(link).width > 0);
    const minimum = group.classList.contains('masthead__social') ? 32 : 44;
    if (links.some(link => rect(link).width < minimum || rect(link).height < minimum)) errors.push('área social');
    checkGroup(links);
  }
  checkGroup([...document.querySelectorAll('.team-card')]);
  checkGroup([...document.querySelectorAll('.masthead__chapter, .landing-nav a, .masthead__access, .menu-toggle')]);
  const tech = document.querySelector('.technology-track'), bounds = rect(tech);
  const techVisible = [...tech.children].filter(item => {
    const a = rect(item);
    return a.left >= bounds.left-1 && a.right <= bounds.right+1;
  }).length;
  return { errors, techVisible, overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    counter:getComputedStyle(document.querySelector('.hero__counter')).display,
    dark:getComputedStyle(document.documentElement).getPropertyValue('--brand-dark').trim(),
    accent:getComputedStyle(document.documentElement).getPropertyValue('--brand-accent').trim() };
})()`;

await mkdir(output, { recursive: true });
try {
  await monitor(page);
  await page.call('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion',value:'reduce'}] });
  for (const [width,height] of [[1440,900],[1024,768],[768,1024],[430,932],[390,844],[360,800],[320,568]]) {
    await viewport(width,height);
    await open('/');
    await until(page, 'document.querySelectorAll(".team-card").length===2 && document.querySelectorAll(".hero__indicators button").length===6');
    assert.equal(await page.evaluate('document.querySelectorAll(".contact-social [data-channel]").length'), 6);
    assert.equal(await page.evaluate('document.querySelectorAll(".footer-brand [data-channel]").length'), 6);
    assert.equal(await page.evaluate('document.querySelectorAll(".mobile-menu__social [data-channel]").length'), 3);
    if ([1440,390].includes(width)) await shot('portada-blue-' + width);
    await position('#capacidades');
    const initial = await page.evaluate(audit);
    assert.deepEqual(initial, { errors: [], techVisible: width > 640 ? 2 : 1, overflow: 0, counter: 'none',
      dark:'#080f19',accent:'#2563eb' }, `${width}×${height}`);
    if ([1440,390].includes(width)) await shot('tecnologia-' + width);
    await click('.technology-controls button:last-child');
    await until(page, 'document.querySelector(".technology-track").scrollLeft>50 && !document.querySelector(".technology-controls button").disabled');
    await click('.technology-controls button:first-child');
    await until(page, 'document.querySelector(".technology-track").scrollLeft<2');
    if (width === 390) {
      await position('.technology-track');
      await wait(180);
      const center = await page.evaluate(`(() => {
        const track=document.querySelector('.technology-track').getBoundingClientRect();
        return Math.round(track.top+track.height/2);
      })()`);
      await page.call('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x:334,y:center}]});
      await wait(45);
      for (const x of [304, 270, 230, 188, 144, 100, 57]) {
        await page.call('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{x,y:center}]});
        await wait(40);
      }
      await page.call('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
      await until(page, 'document.querySelector(".technology-track").scrollLeft>100');
    }
    await position('#quienes-somos');
    assert.deepEqual((await page.evaluate(audit)).errors, []);
    assert.ok(await page.evaluate('[...document.querySelectorAll(".team-card")].every(el=>getComputedStyle(el).animationName==="none")'));
    if ([1440,390].includes(width)) await shot('quienes-somos-' + width);
    await click('.footer-brand [data-channel="instagram"]');
    await until(page, 'location.hash==="#canales-sociales" && document.querySelector("[data-social-status]").textContent.includes("Instagram")');
    if (width === 1440) {
      await shot('redes-contacto-1440');
      await position('.land-footer');
      await shot('pie-1440', '.land-footer');
    }
    if (width === 390) {
      await click('.menu-toggle');
      await until(page, 'document.getElementById("mobile-menu").open');
      assert.deepEqual((await page.evaluate(audit)).errors, []);
      await shot('menu-social-390');
      await click('.mobile-menu__social [data-channel="whatsapp"]');
      await until(page, '!document.getElementById("mobile-menu").open && document.querySelector("[data-social-status]").textContent.includes("WhatsApp")');
    }
    report.matrix.push({width,height,capabilities:initial.techVisible, profiles:2, overlaps:0});
  }
  report.checks.push('Blue Titanium, seis controles del hero, carrusel nativo, perfiles y zonas sociales en siete tamaños');
  report.checks.push('Enlaces sociales locales, aviso por canal y cierre del menú móvil');

  await viewport(1440,900);
  await open('/brand.html#equipo');
  await until(page, '!document.querySelector("#team-form fieldset").disabled');
  await position('#equipo');
  await shot('editor-equipo-1440', '#equipo');

  const before = await page.evaluate(`(async()=>{
    const repo=await import('/js/banners.repository.js');
    const brand={name:'FFT QA',accent:'#54b8ba',dark:'#10171a',email:'equipo@example.test',identityVersion:2};
    localStorage.setItem('tech-landing-brand-v1',JSON.stringify(brand));
    return {brand,banners:await repo.getAllBanners({resolveMedia:false}),settings:await repo.getSettings()};
  })()`);
  const { targetId } = await session.browser.call('Target.createTarget', {url:origin+'/#quienes-somos',browserContextId:session.browserContextId});
  const targets = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  other = await connect(targets.find(item => item.id===targetId).webSocketDebuggerUrl);
  await monitor(other);
  await until(other, 'document.querySelectorAll(".team-card").length===2');
  await click('#team-add');
  await page.evaluate(`(async()=>{
    const fields=document.getElementById('team-form').elements;
    fields.name.value='Perfil provisional de QA';
    fields.role.value='Especialidad de prueba';
    fields.bio.value='Texto de prueba para validar la persistencia local.';
    fields.linkedin.value='https://example.test/perfil';
    fields.github.value='https://example.test/proyectos';
    fields.order.value='1';
    fields.visible.checked=true;
    fields.provisional.checked=true;
    const canvas=document.createElement('canvas');
    canvas.width=960;
    canvas.height=600;
    const context=canvas.getContext('2d');
    context.fillStyle='#2b5c91';
    context.fillRect(0,0,960,600);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    const transfer=new DataTransfer();
    transfer.items.add(new File([blob],'perfil-qa.png',{type:'image/png'}));
    fields.photo.files=transfer.files;
    fields.photo.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('#team-form').requestSubmit();
  })()`);
  await until(page, 'document.getElementById("team-message").textContent==="Ficha guardada."');
  await until(other, '[...document.querySelectorAll(".team-card__name")].some(node=>node.textContent==="Perfil provisional de QA")');
  const shared = await other.evaluate(`(async()=>{
    const profile=[...document.querySelectorAll('.team-card')].find(card=>card.textContent.includes('Perfil provisional de QA'));
    const photo=profile.querySelector('img');
    await photo.decode();
    return {photo:[photo.naturalWidth,photo.naturalHeight],role:profile.querySelector('.team-card__role').textContent,
      links:[...profile.querySelectorAll('a')].map(a=>a.href)};
  })()`);
  assert.deepEqual(shared, {photo:[720,450],role:'Especialidad de prueba',
    links:['https://example.test/perfil','https://example.test/proyectos']});
  await page.evaluate(`(() => {
    const selector=document.getElementById('team-member');
    selector.value='provisional-a';
    selector.dispatchEvent(new Event('change'));
    const form=document.getElementById('team-form');
    form.elements.visible.checked=false;
    form.requestSubmit();
  })()`);
  await until(other, '!document.querySelector(".team-grid").textContent.includes("Perfil provisional A")');
  assert.equal(await other.evaluate('document.querySelector(".team-card__name").textContent'),'Perfil provisional de QA');

  await open('/brand.html#equipo');
  await until(page, '!document.querySelector("#team-form fieldset").disabled');
  assert.equal(await page.evaluate('document.querySelector("#team-member option[value=provisional-a]").text'), 'Perfil provisional A · Oculto');
  const after = await page.evaluate(`(async()=>{
    const repo=await import('/js/banners.repository.js');
    const profiles=await repo.getTeam();
    return { brand:JSON.parse(localStorage.getItem('tech-landing-brand-v1')),
      banners:await repo.getAllBanners({resolveMedia:false}),settings:await repo.getSettings(),
      photo:profiles.find(profile=>profile.name==='Perfil provisional de QA').photo.type };
  })()`);
  assert.deepEqual(after, {...before,photo:'image/webp'});
  report.checks.push('Creación y visibilidad de ficha, orden, foto WebP, enlaces y actualización de otra pestaña');
  report.checks.push('Recarga de Identidad con ficha guardada y los ajustes de marca y banners intactos');
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.failedRequests,[]);
} finally {
  const filename = 'blue-titanium' + (engine ? '-' + engine : '') + '.json';
  await writeFile(join(output,filename), JSON.stringify(report, null, 2)+'\n');
  other?.close();
  await session.close();
}
console.log(JSON.stringify(report));
