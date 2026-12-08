import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync,existsSync}from'node:fs';import{banners,ACTION_DESTINATIONS}from'../js/banners.data.js';import{bannerAction,validateActionUrl}from'../js/banner-actions.js';import{builtinMediaList}from'../js/banners.repository.js';
globalThis.document={baseURI:'http://localhost:5500/'};
const html=readFileSync(new URL('../pages/index.html',import.meta.url),'utf8');
test('Six active commercial seeds, distinct IDs and order',()=>{assert.equal(banners.length,6);assert.equal(new Set(banners.map(x=>x.id)).size,6);assert.deepEqual(banners.map(x=>x.order),[1,2,3,4,5,6]);assert.ok(banners.every(x=>x.active))});
test('All desktop, tablet and mobile media exist',()=>{for(const b of [...banners,...builtinMediaList])for(const k of ['desktopImage','tabletImage','mobileImage'])assert.ok(existsSync(new URL('../'+b[k],import.meta.url)),b[k])});
test('Banner actions are safe, actual links to existing sections', () => {
  for (const banner of banners) {
    const actions = [bannerAction(banner), bannerAction(banner, true)];
    for (const action of actions.filter(item => item.destination !== 'none')) {
      assert.ok(action.href);
      const url = new URL(action.href);
      assert.equal(url.origin, 'http://localhost:5500');
      assert.equal(url.pathname, '/');
      assert.ok(html.includes(`id="${url.hash.slice(1)}"`));
      assert.equal(action.locked, false);
    }
  }
  for (const action of Object.values(ACTION_DESTINATIONS)) {
    if (action.url) assert.ok(html.includes(`id="${action.url.slice(1)}"`));
  }
});
test('Reject unsafe action schemes and credential URLs',()=>{for(const v of ['javascript:alert(1)','data:text/html,x','//evil.example','https://user:pass@example.com','%0a','https://example.com\\bad'])assert.equal(validateActionUrl(v),null,v);assert.ok(validateActionUrl('#contacto'));assert.ok(validateActionUrl('https://example.com/'))});
test('Required landing sections, modal and form are present',()=>{for(const id of ['portada','problema','soluciones','infraestructura','beneficios','proceso','confianza','preguntas','contacto','tour','contact-form'])assert.ok(html.includes(`id="${id}"`),id)});
test('Original administration and preview hooks remain present',()=>{const admin=readFileSync(new URL('../pages/admin.html',import.meta.url),'utf8');const prev=readFileSync(new URL('../pages/preview.html',import.meta.url),'utf8');for(const id of ['panel-banners','panel-wizard','panel-media','panel-settings','panel-converter','wizard-preview-iframe'])assert.ok(admin.includes(`id="${id}"`),id);assert.ok(prev.includes('id="slide-template"'))});
