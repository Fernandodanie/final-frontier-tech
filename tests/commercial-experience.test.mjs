import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMERCIAL_SERVICES } from '../js/commercial-services.js';
import {
  CONSULTATION_BUDGETS,
  CONSULTATION_NEEDS,
  CONTACT_CHANNELS,
  PROJECT_STAGES,
  buildConsultationSummary,
  createDemoReferenceCode,
  findMissingConsultationField,
} from '../js/consultation-data.js';
import { LABS } from '../js/lab-catalog.js';
import {
  PORTFOLIO_PROJECTS,
  portfolioAdjacentProjects,
  portfolioCaseContactHref,
} from '../js/portfolio-data.js';
import {
  buildExplorerCatalog,
  isSafeExplorerHref,
  searchExplorerCatalog,
} from '../js/quick-explorer-data.js';

test('Quick Explorer reuses official catalogs, excludes admin routes and validates safe links', () => {
  const catalog = buildExplorerCatalog({ onLanding: true });
  for (const service of COMMERCIAL_SERVICES) {
    assert.ok(catalog.some(item => item.href === '#' + service.section), service.id);
  }
  for (const project of PORTFOLIO_PROJECTS) {
    assert.ok(catalog.some(item => item.href === `/caso.html?proyecto=${project.id}`), project.id);
  }
  for (const lab of LABS) {
    assert.ok(catalog.some(item => item.href === `/labs.html#${lab.id}`), lab.id);
  }
  assert.ok(catalog.some(item => item.href === '/experience.html'));
  assert.ok(catalog.some(item => item.href === '#quienes-somos'));
  assert.ok(catalog.some(item => item.href === '#contacto'));

  // No administrative routes exposed publicly
  assert.equal(catalog.some(item => /admin|brand|preview/i.test(item.href)), false);
  for (const unsafe of ['/admin.html', '/brand.html', '/preview.html', 'javascript:alert(1)', '//evil.test/x', 'https://evil.test']) {
    assert.equal(isSafeExplorerHref(unsafe), false, unsafe);
  }
  assert.equal(isSafeExplorerHref('#contacto'), true);
  assert.equal(isSafeExplorerHref('/caso.html?proyecto=universo'), true);
});

test('Quick Explorer search ignores accents, groups results and handles empty queries cleanly', () => {
  const catalog = buildExplorerCatalog({ onLanding: true });
  const initial = searchExplorerCatalog('', catalog);
  assert.equal(initial.total, catalog.length);
  assert.equal(initial.groups.length, 5);

  const byAccent = searchExplorerCatalog('capacitacion ia', catalog);
  assert.ok(byAccent.total >= 1);
  assert.ok(byAccent.groups.some(group => group.items.some(item => item.id === 'solucion-capacitacion-ia')));

  const byTech = searchExplorerCatalog('indexeddb', catalog);
  assert.ok(byTech.groups.some(group => group.items.some(item => item.id === 'caso-banner-studio')));

  const none = searchExplorerCatalog('<script>alert(1)</script> inexistente', catalog);
  assert.equal(none.total, 0);
  assert.deepEqual(none.groups, []);
});

test('Smart Consultation defines required options and formats honest summaries without inventing prices', () => {
  assert.equal(CONSULTATION_NEEDS.length, COMMERCIAL_SERVICES.length + 1);
  assert.equal(PROJECT_STAGES.length, 4);
  assert.ok(CONSULTATION_BUDGETS.some(item => item.id === 'por-definir' && item.label === 'Por definir'));
  assert.ok(CONTACT_CHANNELS.length >= 3);

  const summary = buildConsultationSummary({
    nombre: 'Ana Pérez',
    correo: 'ana@example.test',
    servicio: 'barrios',
    estado: 'desde-cero',
    plazo: 'trimestre',
    presupuesto: 'por-definir',
    canal: 'whatsapp',
    referencia: 'caso de estudio «Universo FFT»',
    mensaje: 'Necesitamos coordinar reportes vecinales.',
  });
  assert.match(summary, /Nombre: Ana Pérez/);
  assert.match(summary, /Servicio: Sistema web de incidencias para barrios/);
  assert.match(summary, /Estado del proyecto: Necesito desarrollar un sistema desde cero/);
  assert.match(summary, /Presupuesto orientativo: Por definir/);
  assert.match(summary, /Canal de contacto preferido: WhatsApp/);
  assert.match(summary, /Referencia: caso de estudio «Universo FFT»/);
  assert.match(createDemoReferenceCode(1700000000000), /^FFT-DEMO-\d{4}$/);

  assert.equal(findMissingConsultationField({ nombre: '', correo: 'a@b.com', mensaje: 'Hola' }), 'nombre');
  assert.equal(findMissingConsultationField({ nombre: 'Ana', correo: '   ', mensaje: 'Hola' }), 'correo');
  assert.equal(findMissingConsultationField({ nombre: 'Ana', correo: 'a@b.com', mensaje: '' }), 'mensaje');
  assert.equal(findMissingConsultationField({ nombre: 'Ana', correo: 'a@b.com', mensaje: 'Hola' }), null);
});

test('Case study navigation wraps cleanly, preserves category filters and builds contextual commercial links', () => {
  const allAdj = portfolioAdjacentProjects('banner-studio');
  assert.equal(allAdj.total, PORTFOLIO_PROJECTS.length);
  assert.equal(allAdj.index, 0);
  assert.equal(allAdj.previous.id, 'interfaz');
  assert.equal(allAdj.next.id, 'universo');

  const filteredAdj = portfolioAdjacentProjects('universo', 'experiencias-digitales');
  assert.equal(filteredAdj.total, 2);
  assert.equal(filteredAdj.next.id, 'interfaz');
  assert.equal(filteredAdj.previous.id, 'interfaz');

  const cta = portfolioCaseContactHref(PORTFOLIO_PROJECTS.find(p => p.id === 'flujo'));
  assert.equal(cta, '/?servicio=ventas&proyecto=flujo#contacto');
});
