import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { banners, demonstrationBanners, isUntouchedDemonstration } from '../js/banners.data.js';
import { COMMERCIAL_SERVICES, findCommercialService, serviceContactHref } from '../js/commercial-services.js';
import { findLab, sourceHref } from '../js/lab-catalog.js';
import { landingReturn } from '../js/spatial-navigation.js';

const landing = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Every official service has the same contact ID in solutions, form and commercial preset', () => {
  assert.equal(COMMERCIAL_SERVICES.length, banners.length);
  for (const [index, service] of COMMERCIAL_SERVICES.entries()) {
    const banner = banners[index];
    assert.equal(findCommercialService(service.id), service);
    assert.equal(banner.id, 'fft-' + service.id);
    assert.deepEqual(banner.title, service.title);
    assert.equal(banner.buttonUrl, serviceContactHref(service.id));
    assert.ok(landing.includes(`id="${service.section}"`));
    assert.ok(landing.includes(`<h3>${service.name}</h3>`));
    assert.ok(landing.includes(`href="${banner.buttonUrl}"`));
    assert.ok(landing.includes(`<option value="${service.id}">`));
  }
  assert.equal(findCommercialService('__proto__'), undefined);
});

test('Videovigilance is announced for the neighborhood service and the action remains consultation', () => {
  const notices = COMMERCIAL_SERVICES.filter(service => service.upcoming);
  assert.deepEqual(notices.map(service => service.id), ['barrios']);
  assert.equal(notices[0].upcoming, 'Próximamente: videovigilancia');
  const neighborhood = banners.find(banner => banner.id === 'fft-barrios');
  assert.ok(neighborhood.description.endsWith(notices[0].upcoming));
  assert.equal(neighborhood.buttonText, 'Consultar para mi barrio');
  assert.equal(neighborhood.secondaryButton, null);
  assert.ok(landing.includes(`class="service-upcoming">${notices[0].upcoming}</p>`));
});

test('Only the exact previous default catalog is eligible for automatic adoption', () => {
  const previous = structuredClone(demonstrationBanners);
  const legacy = previous.map((banner, index) => ({
    ...banner,
    desktopImage: `assets/images/scene-${index + 1}.webp`,
    tabletImage: `assets/images/scene-${index + 1}-tablet.webp`,
    mobileImage: `assets/images/scene-${index + 1}-mobile.webp`,
  }));
  assert.ok(isUntouchedDemonstration(previous));
  assert.ok(isUntouchedDemonstration(legacy));
  assert.ok(!isUntouchedDemonstration(previous.slice(1)));
  assert.ok(!isUntouchedDemonstration([...previous].reverse()));
  assert.ok(!isUntouchedDemonstration([{ ...previous[0], active: false }, ...previous.slice(1)]));
  assert.ok(!isUntouchedDemonstration([{ ...previous[0], mediaId: 'custom' }, ...previous.slice(1)]));
  assert.ok(!isUntouchedDemonstration(banners));
});

test('Portfolio uses local previews and has explicit lab and spatial return paths', () => {
  for (const name of ['studio', 'universo', 'solicitudes', 'flujo', 'infraestructura', 'diseno']) {
    const image = 'assets/images/portfolio/' + name + '.webp';
    assert.ok(landing.includes(`src="${image}"`));
    assert.ok(existsSync(new URL('../' + image, import.meta.url)));
  }
  assert.equal(landingReturn('#portafolio'), '/#portafolio');
  assert.equal(sourceHref(new URLSearchParams({ origen: 'portafolio', desde: 'software' })), '/#portafolio');
  assert.equal(sourceHref(new URLSearchParams({ origen: 'portafolio', desde: 'unknown' })), '/#soluciones');
  assert.ok(findCommercialService(findLab('automatizacion').service));
});
