import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { COMMERCIAL_SERVICES, serviceContactHref } from '../js/commercial-services.js';
import { AUTOMATION_STAGES, PRODUCT_STAGES, TECHNOLOGY_ECOSYSTEM } from '../js/technology-experience-data.js';

const landing = readFileSync(new URL('../pages/index.html', import.meta.url), 'utf8');

test('El ecosistema toma sus seis soluciones y destinos del catálogo oficial', () => {
  assert.equal(TECHNOLOGY_ECOSYSTEM.length, 6);
  assert.equal(new Set(TECHNOLOGY_ECOSYSTEM.map(node => node.point.join(','))).size, 6);
  const nodes = new Map(TECHNOLOGY_ECOSYSTEM.map(node => [node.id, node]));
  assert.deepEqual(JSON.parse(JSON.stringify(TECHNOLOGY_ECOSYSTEM)), TECHNOLOGY_ECOSYSTEM);
  for (const service of COMMERCIAL_SERVICES) {
    const node = nodes.get(service.id);
    assert.equal(node.title, service.name);
    assert.equal(node.description, service.description);
    assert.equal(node.detailHref, '#' + service.section);
    assert.equal(node.contactHref, serviceContactHref(service.id));
    assert.ok(landing.includes(`id="fft-tech-${node.icon}"`));
    assert.ok(landing.includes(`id="${service.section}"`));
    assert.ok(node.links.length && !node.links.includes(service.id));
    assert.ok(node.links.every(id => nodes.get(id)?.links.includes(service.id)));
  }
  assert.equal(nodes.get('barrios').upcoming, 'Próximamente: videovigilancia');
});

test('Las siete etapas de producto tienen artefactos únicos y vistas equivalentes', () => {
  const ids = ['necesidad', 'arquitectura', 'codigo', 'interfaz', 'integracion', 'validacion', 'producto'];
  assert.deepEqual(PRODUCT_STAGES.map(stage => stage.id), ids);
  assert.equal(new Set(PRODUCT_STAGES.map(stage => stage.artifact)).size, ids.length);
  assert.ok(PRODUCT_STAGES.every(stage => stage.label && stage.description && stage.title));
  assert.deepEqual([...landing.matchAll(/data-build-view="([^"]+)"/g)].map(match => match[1]), ids);
  assert.deepEqual(JSON.parse(JSON.stringify(PRODUCT_STAGES)), PRODUCT_STAGES);
});

test('El flujo conceptual conserva sus cinco etapas y usa un pedido de ejemplo', () => {
  assert.deepEqual(AUTOMATION_STAGES.map(stage => stage.id), ['entrada', 'procesamiento', 'reglas', 'integracion', 'resultado']);
  assert.ok(AUTOMATION_STAGES.every(stage => stage.state && stage.signal && stage.description));
  assert.equal(AUTOMATION_STAGES[0].signal, 'Pedido FFT-01');
  assert.equal(AUTOMATION_STAGES.at(-1).state, 'Demostración completada');
  assert.deepEqual(JSON.parse(JSON.stringify(AUTOMATION_STAGES)), AUTOMATION_STAGES);
});
