import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { connect, openTestBrowser, wait } from './browser-cdp.mjs';

const port = Number(process.argv[2] || 9261);
const dir = process.argv[3] || 'archive/2026-12-08/qa-fases/qa-fase-51';
const browserName = process.argv[4] || 'chromium';
const base = 'http://localhost:5500';
const chapters = ['capacidades','problema','soluciones','infraestructura','beneficios','proceso','confianza','quienes-somos','preguntas','contacto'];
const sizes = [[1920,1080],[1920,900],[1600,900],[1440,900],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,800],[320,568]];
const zooms = [80,90,100,110,125,150,200];
const legacy = { name:'Estudio tecnológico', accent:'#d2f99c', dark:'#090e16', email:'qa@example.test', logo:'' };
const customLogo = 'data:image/webp;base64,' + (await readFile(new URL('../assets/images/fft-orbita.webp', import.meta.url))).toString('base64');
const custom = { name:'Laboratorio de Ingeniería Amazónica e Infraestructura de Sistemas Distribuidos', accent:'#82dffc', dark:'#273e45', email:'qa@example.test', logo:customLogo };
const key = 'tech-landing-brand-v1';
const session = await openTestBrowser(port);
const { page, browser, navigate } = session;
const errors = [];
const report = { browser:session.version, matrix:[], zoom:[], identity:[], errors, checks:[] };
const open = path => navigate(base + path);
const value = expr => page.evaluate(expr);
const click = selector => value('document.querySelector(' + JSON.stringify(selector) + ').click()');
const styleWidth = (width, height, dpr = 1) => page.call('Emulation.setDeviceMetricsOverride', { width,height,deviceScaleFactor:dpr,mobile:width <= 600 });

async function until(expr) {
  for (let n=0;n<150;n++) {
    try { if (await value(expr)) return; } catch (error) {
      if (!/context|null|undefined/i.test(error.message)) throw error;
    }
    await wait(30);
  }
  throw Error('Tempo de espera: ' + expr);
}

function watch(target) {
  target.on('Runtime.exceptionThrown', ({exceptionDetails}) => errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
  target.on('Runtime.consoleAPICalled', event => {
    if (event.type === 'error') errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
  });
  target.on('Log.entryAdded', ({entry}) => { if (entry.level === 'error') errors.push(entry.text); });
}

async function screenshot(name) {
  if (browserName !== 'chromium' && name !== 'cabecera-04') return;
  await wait(115);
  const result = await page.call('Page.captureScreenshot', { format:'webp', quality:90 });
  await writeFile(join(dir, (browserName === 'chromium' ? '' : browserName + '-') + name + '.webp'), Buffer.from(result.data,'base64'));
}

const audit = `(() => {
  const visible = selector => [...document.querySelectorAll(selector)].filter(el => {
    const rect=el.getBoundingClientRect();
    const style=getComputedStyle(el);
    return rect.width>0 && rect.height>0 && style.visibility!=='hidden' && Number(style.opacity)>.1;
  });
  const touches = (a,b) => {
    const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();
    return Math.min(p.right,q.right)-Math.max(p.left,q.left)>1 && Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1;
  };
  const pairs=[];
  const group = (left,right,label) => {
    for (const a of visible(left)) for (const b of visible(right)) {
      if (a!==b && !a.contains(b) && !b.contains(a) && touches(a,b)) pairs.push(label);
    }
  };
  group('.masthead .identity__mark, .masthead .identity [data-brand-name], .masthead__chapter','.landing-nav a, .masthead__access, .menu-toggle','marca/capítulo y navegación');
  group('.landing-nav a','.masthead__access','navegación y CTA');
  group('.landing-nav a','.landing-nav a','enlaces principales');
  group('.slide:not([hidden]) .slide__title,.slide:not([hidden]) .slide__description,.slide:not([hidden]) .slide__action','.hero__controls','texto de portada y controles');
  group('.mobile-menu__identity','.mobile-menu__head [data-menu-close]','marca y cierre móvil');
  group('.mobile-menu nav a','.mobile-menu nav a','enlaces táctiles');
  for(const card of document.querySelectorAll('.service')) {
    const art=card.querySelector('.service-visual'),copy=card.querySelector('.service-copy');
    if(touches(art,copy)) pairs.push('arte y contenido de servicios');
  }
  const header=document.querySelector('.masthead')?.getBoundingClientRect().bottom || 0;
  const overflow=document.documentElement.scrollWidth-document.documentElement.clientWidth;
  return {header, overflow, collisions:[...new Set(pairs)], chapter:document.querySelector('[data-chapter-readout]')?.textContent};
})()`;

function verify(result, context) {
  assert.equal(result.overflow,0, JSON.stringify({context,...result}));
  assert.deepEqual(result.collisions,[],JSON.stringify({context,...result}));
}

const place = (chapter, offset = 0) => value(`(() => {
  const element=document.getElementById(${JSON.stringify(chapter)});
  if (!element) return false;
  const head=document.querySelector('.masthead').getBoundingClientRect().bottom;
  scrollTo({top:scrollY+element.getBoundingClientRect().top-head-16+${offset},behavior:'instant'});
  return true;
})()`);

async function sectionCheck(id) {
  assert.ok(await place(id));
  await wait(65);
  const state = await value(audit);
  verify(state,id);
  const anchored = await value(`(() => {
    const block=document.getElementById(${JSON.stringify(id)});
    const nav=document.querySelector('.masthead');
    return block.getBoundingClientRect().top >= nav.getBoundingClientRect().bottom + 8;
  })()`);
  assert.ok(anchored, 'Ancla cubierta por cabecera: ' + id);
  return state;
}

async function visibleBrand(name, cssColor, mark) {
  await until('document.querySelector("[data-brand-name]")?.textContent === ' + JSON.stringify(name) +
    ' && document.documentElement.style.getPropertyValue("--brand-accent").toLowerCase() === ' + JSON.stringify(cssColor));
  assert.equal(await value('document.documentElement.style.getPropertyValue("--brand-accent").toLowerCase()'), cssColor);
  assert.equal(await value('document.querySelector("[data-brand-mark] img")?.getAttribute("src")'), mark);
  assert.match(await value('document.title'), new RegExp('^' + name));
}

watch(page);
try {
  await mkdir(dir,{recursive:true});
  await page.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const sizesForBrowser = browserName === 'chromium' ? sizes : [[1366,768],[1280,720],[1024,768],[390,844]];
  for(const [width,height] of sizesForBrowser) {
    await styleWidth(width,height);
    await open('/?cinematic=demo&vista='+width+'x'+height);
    await until('Boolean(document.querySelector(".backdrop.is-current img")?.naturalWidth)');
    verify(await value(audit),width+' portada');
    const rows = [];
    for(const id of chapters) rows.push({id,...await sectionCheck(id)});
    if (width <= 980) {
      await click('.menu-toggle');
      assert.equal(await value('document.querySelector("#mobile-menu").open'),true);
      verify(await value(audit),width+' menú');
      if(width === 390) await screenshot('menu-390');
      await click('[data-menu-close]');
    }
    report.matrix.push({width,height,chapters:rows});
  }

  for (const zoom of zooms) {
    const width = Math.floor(1366*100/zoom),height = Math.floor(768*100/zoom);
    await styleWidth(width,height,zoom/100);
    await open('/?cinematic=demo&zoom='+zoom);
    await until('document.body.classList.contains("nav-ready")');
    const views=[];
    for (const id of ['problema','soluciones','infraestructura','beneficios','contacto']) views.push({id,...await sectionCheck(id)});
    report.zoom.push({zoom,width,height,views});
  }
  report.checks.push('Rectángulos de cabecera, navegación, áreas táctiles, portada y exhibiciones en resoluciones y escalas de zoom CSS');

  await styleWidth(1366,768);
  await open('/');
  await visibleBrand('Final Frontier Tech','#2563eb','assets/images/fft-orbita.webp');
  assert.equal(await value('localStorage.getItem(' + JSON.stringify(key) + ')'),null);
  report.identity.push('Inicio nuevo FFT sin escritura de configuración');
  await value('localStorage.setItem(' + JSON.stringify(key) + ',' + JSON.stringify(JSON.stringify(legacy)) + ')');
  await page.call('Page.reload');
  await visibleBrand('Final Frontier Tech','#2563eb','assets/images/fft-orbita.webp');
  const persisted = await value('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + '))');
  assert.equal(persisted.email,legacy.email);
  assert.equal(persisted.identityVersion,4);
  await page.call('Page.reload',{ignoreCache:true});
  await visibleBrand('Final Frontier Tech','#2563eb','assets/images/fft-orbita.webp');
  assert.deepEqual(await value('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + '))'),persisted);
  report.identity.push('Migración de registro previo, correo conservado, recarga habitual y completa');

  await value('localStorage.setItem(' + JSON.stringify(key) + ',' + JSON.stringify(JSON.stringify(custom)) + ')');
  await open('/?marca=personalizada#infraestructura');
  await visibleBrand(custom.name,custom.accent,custom.logo);
  verify(await sectionCheck('infraestructura'),'identidad extensa');
  const {targetId} = await browser.call('Target.createTarget',{url:base+'/labs.html',browserContextId:session.browserContextId});
  const http = new URL(new URL(session.version.webSocketDebuggerUrl).origin.replace(/^ws/,'http'));
  const targets=await (await fetch(http.origin + '/json/list')).json();
  const other=await connect(targets.find(item=>item.id===targetId).webSocketDebuggerUrl);
  try {
    await wait(200);
    assert.equal(await other.evaluate('document.querySelector("[data-brand-name]").textContent'),custom.name);
    assert.equal(await other.evaluate('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + ')).email'),custom.email);
  } finally {
    other.close();
    await browser.call('Target.closeTarget',{targetId});
    await page.call('Page.bringToFront');
  }
  assert.deepEqual(await value('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + '))'),custom);
  await open('/brand.html');
  await until('document.querySelector("#brand-form").elements.name.value.length>0');
  await click('#brand-preset');
  assert.equal(await value('document.querySelector("#brand-form").elements.name.value'),custom.name);
  assert.deepEqual(await value('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + '))'),custom);
  await value('document.querySelector("#brand-form").requestSubmit()');
  await visibleBrand(custom.name,'#2563eb',custom.logo);
  assert.equal(await value('JSON.parse(localStorage.getItem(' + JSON.stringify(key) + ')).email'),custom.email);
  report.identity.push('Perfil personalizado y logo conservados, segunda pestaña y aplicación explícita del preset con contacto intacto');
  await screenshot('identidad');

  // This key belongs to the isolated QA fixture, so the public screenshots use a fresh default identity.
  await value('localStorage.removeItem(' + JSON.stringify(key) + ')');
  await open('/?cinematic=demo&capturas=1');
  await until('Boolean(document.querySelector(".backdrop.is-current img")?.naturalWidth)');
  for(const [index,id] of ['software','infraestructura','automatizacion'].entries()) {
    if(index) await click('.hero__next');
    await until('document.querySelector(".backdrop.is-current img")?.currentSrc.includes("orbital-' + id + '")');
    await screenshot('portada-'+id);
  }
  for(const [index,id] of chapters.entries()) {
    const code=String(index+1).padStart(2,'0');
    if (index === 0) {
      await value(`(() => {
        const intro=document.querySelector('#capacidades');
        const header=document.querySelector('.masthead').offsetHeight;
        scrollTo({top:scrollY+intro.getBoundingClientRect().top-Math.max(header+30,innerHeight*.23)+10,behavior:'instant'});
      })()`);
    } else await place(id,90);
    await until('document.querySelector("[data-chapter-readout]").textContent.startsWith("' + code + ' ·")');
    await screenshot('cabecera-'+code);
  }
  await value('document.querySelector("#servicio-integracion").scrollIntoView({behavior:"instant",block:"center"})');
  await screenshot('servicios-automatizacion-diseno');
  await value('scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"})');
  await screenshot('footer');
  await place('infraestructura',120);
  if(browserName === 'chromium') await screenshot('infraestructura-arquitectura');

  await styleWidth(390,844,1);
  await open('/?cinematic=demo&captura=movil');
  await until('Boolean(document.querySelector(".backdrop.is-current img")?.naturalWidth)');
  verify(await value(audit),'portada móvil');
  await screenshot('portada-390');
  await place('contacto');
  await screenshot('contacto-390');

  await styleWidth(1440,900,1);
  for (const [name,path] of [['universo','/experience.html#mapa'],['software','/labs.html#software'],['vps','/labs.html#infraestructura'],['flujo','/labs.html#automatizacion'],['diseno','/labs.html#diseno'],['studio','/admin.html'],['visor','/preview.html']]) {
    await open(path);
    await visibleBrand('Final Frontier Tech','#2563eb','assets/images/fft-orbita.webp');
    if(path.includes('labs')) await until('document.querySelector(".work-heading")');
    if(path.includes('experience')) await until('document.querySelector("canvas").width>1');
    if(path.includes('admin')) await until('document.querySelectorAll(".banner-card").length===6');
    if(path.includes('preview')) {
      const overlap = await value(`(() => {
        const title=document.querySelector('.slide__title').getBoundingClientRect();
        return [...document.querySelectorAll('.hero__arrows button')].some(button => {
          const b=button.getBoundingClientRect();
          return Math.min(b.right,title.right)>Math.max(b.left,title.left) && Math.min(b.bottom,title.bottom)>Math.max(b.top,title.top);
        });
      })()`);
      assert.equal(overlap,false,'Flecha sobre el título del visor');
    }
    await screenshot(name);
    assert.equal(await value('document.documentElement.scrollWidth-document.documentElement.clientWidth'),0,path);
  }
  report.checks.push('Marca común y recursos de portada verificados en landing, universo, cuatro laboratorios, Studio y visor');
  assert.deepEqual(errors,[]);
} finally {
  await writeFile(join(dir,'visual-'+browserName+'.json'),JSON.stringify(report,null,2)+'\n');
  await session.close();
}
console.log(JSON.stringify({matrix:report.matrix.length,zoom:report.zoom.length,identity:report.identity,checks:report.checks,errors}));
