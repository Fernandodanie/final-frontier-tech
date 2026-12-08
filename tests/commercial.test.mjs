import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  CATALOG_VERSION,
  banners,
  demonstrationBanners,
  evaluateCatalogMigration,
  fingerprintBanners,
  isUntouchedDemonstration,
} from '../js/banners.data.js';
import { COMMERCIAL_SERVICES, findCommercialService, serviceContactHref } from '../js/commercial-services.js';
import { findLab, sourceHref } from '../js/lab-catalog.js';
import { landingReturn } from '../js/spatial-navigation.js';

const landing = readFileSync(new URL('../pages/index.html', import.meta.url), 'utf8');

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

test('Historical untouched 3-banner factory seeds migrate safely even after legacy boolean flag, while custom profiles stay intact', () => {
  const phase1 = demonstrationBanners.map((banner, index) => ({
    id: banner.id,
    category: banner.category,
    title: [...banner.title],
    description: banner.description,
    buttonDestination: banner.buttonDestination,
    buttonText: banner.buttonText,
    buttonUrl: banner.buttonUrl,
    desktopImage: `assets/images/scene-${index + 1}.webp`,
    mobileImage: `assets/images/scene-${index + 1}-mobile.webp`,
    alignment: 'left',
    contentPosition: 'center',
    focalPosition: '50% 50%',
    overlayDirection: 'to right',
    overlayOpacity: .58,
    animation: 'rise',
    order: index + 1,
    active: true,
  }));
  const phase0 = phase1.map((banner) => ({
    id: banner.id,
    subtitle: banner.category,
    title: banner.title[0],
    titleAccent: banner.title[1],
    description: banner.description,
    buttonText: banner.buttonText,
    buttonUrl: banner.buttonUrl,
    desktopImage: './' + banner.desktopImage,
    order: banner.order,
    active: true,
  }));
  const phase2PartialCinematic = demonstrationBanners.map((banner, index) => {
    const partial = structuredClone(banner.cinematic);
    delete partial.video;
    return {
      ...banner,
      desktopImage: `assets/images/scene-${index + 1}.webp`,
      tabletImage: `assets/images/scene-${index + 1}-tablet.webp`,
      mobileImage: `assets/images/scene-${index + 1}-mobile.webp`,
      cinematic: partial,
    };
  });

  assert.ok(isUntouchedDemonstration(phase1));
  assert.ok(isUntouchedDemonstration(phase0));
  assert.ok(isUntouchedDemonstration(phase2PartialCinematic));

  // Even when the old unversioned boolean flag was persisted, untouched legacy seeds upgrade to CATALOG_VERSION.
  const migrated = evaluateCatalogMigration(phase1, true);
  assert.equal(migrated.action, 'migrate');
  assert.equal(migrated.nextMeta.version, CATALOG_VERSION);
  assert.equal(migrated.nextMeta.customized, false);
  assert.equal(migrated.nextMeta.migratedFrom, 1);
  assert.equal(migrated.nextMeta.seedSignature, fingerprintBanners(banners));

  // Any real customization must never be treated as an untouched factory seed.
  const customVariants = [
    [{ ...phase1[0], title: ['Portada propia', 'Editada'] }, ...phase1.slice(1)],
    [{ ...phase1[0], description: 'Descripción personalizada' }, ...phase1.slice(1)],
    [{ ...phase1[0], buttonText: 'Solicitar demo' }, ...phase1.slice(1)],
    [{ ...phase1[0], alignment: 'right' }, ...phase1.slice(1)],
    [{ ...phase1[0], mobileFocalPosition: '70% 25%' }, ...phase1.slice(1)],
    [{ ...phase1[0], graphicLayers: [{ id: 'layer-1', src: 'assets/images/fft-orbita.webp' }] }, ...phase1.slice(1)],
    [{ ...phase1[0], desktopImage: 'assets/images/custom-hero.webp' }, ...phase1.slice(1)],
    [{ ...phase1[0], customTag: 'cliente' }, ...phase1.slice(1)],
    [{ ...demonstrationBanners[0], cinematic: { transition: { enter: 'curtain' } } }, ...demonstrationBanners.slice(1)],
  ];
  for (const variant of customVariants) {
    assert.ok(!isUntouchedDemonstration(variant));
    const plan = evaluateCatalogMigration(variant, true);
    assert.equal(plan.action, 'preserve');
    assert.equal(plan.nextMeta.customized, true);
    assert.equal(plan.nextMeta.version, CATALOG_VERSION);
  }
});

test('Versioned catalog upgrades untouched defaults to future releases without overwriting customized profiles', () => {
  const seeded = evaluateCatalogMigration(banners, undefined, CATALOG_VERSION, banners);
  assert.equal(seeded.action, 'mark');
  assert.equal(seeded.nextMeta.version, CATALOG_VERSION);
  assert.equal(seeded.nextMeta.customized, false);

  const futureBanners = [...banners, { ...banners[0], id: 'fft-nuevo', order: banners.length + 1 }];

  // Untouched v2 profile automatically adopts v3 defaults.
  const autoUpgrade = evaluateCatalogMigration(banners, seeded.nextMeta, CATALOG_VERSION + 1, futureBanners);
  assert.equal(autoUpgrade.action, 'migrate');
  assert.equal(autoUpgrade.nextMeta.version, CATALOG_VERSION + 1);
  assert.equal(autoUpgrade.nextMeta.migratedFrom, CATALOG_VERSION);

  // Profile marked customized or edited directly in IndexedDB is preserved across v2 -> v3.
  const editedDirectly = [{ ...banners[0], title: ['Editado', 'por cliente'] }, ...banners.slice(1)];
  const preservedDirect = evaluateCatalogMigration(editedDirectly, seeded.nextMeta, CATALOG_VERSION + 1, futureBanners);
  assert.equal(preservedDirect.action, 'preserve');
  assert.equal(preservedDirect.nextMeta.customized, true);

  const preservedFlag = evaluateCatalogMigration(banners, { ...seeded.nextMeta, customized: true }, CATALOG_VERSION + 1, futureBanners);
  assert.equal(preservedFlag.action, 'preserve');
  assert.equal(preservedFlag.nextMeta.customized, true);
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
