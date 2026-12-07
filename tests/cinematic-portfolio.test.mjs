import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { explodedPhase, explodedProgress } from '../js/exploded-infrastructure.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('La geometría del recorrido es acotada y reversible bajo la cabecera', () => {
  const progress = y => explodedProgress(1300, 1400, 500, y, 100);
  assert.deepEqual([1000, 1200, 1380, 1650, 2100, 2300, 1650, 1200].map(progress), [
    0, 0, .2, .5, 1, 1, .5, 0,
  ]);
  assert.equal(explodedProgress(1300, 500, 500, 1200, 100), 0);
});

test('Las siete etapas y sus cinco componentes conservan el orden en ambos sentidos', () => {
  const components = ['aplicaciones', 'seguridad', 'red', 'computo', 'datos'];
  const samples = [0, .12, .27, .37, .44, .52, .59, .65, .71, .82, 1];
  const phases = samples.map(p => explodedPhase(p, components));
  assert.deepEqual([...new Set(phases.map(phase => phase.label))], [
    'Sistema ensamblado', 'Acercamiento', 'Separación de capas', 'Conexiones visibles',
    'Recorrido de componentes', 'Reconstrucción', 'Sistema reensamblado',
  ]);
  assert.deepEqual(phases.flatMap(phase => phase.component ?? []), components);
  assert.deepEqual(samples.toReversed().map(p => explodedPhase(p, components)), phases.toReversed());
  for (const id of components) {
    for (const attribute of ['module', 'select', 'spec', 'callout']) {
      assert.equal(html.split(`data-exploded-${attribute}="${id}"`).length, 2);
    }
  }
});

test('Las seis piezas mantienen una ficha semántica, tecnología y acción visibles sin JavaScript', () => {
  const projects = [...html.matchAll(/<article[^>]+data-project="([^"]+)" data-project-status="([^"]+)" data-project-category="([^"]+)">([\s\S]+?)<\/article>/g)];
  assert.equal(projects.length, 6);
  assert.equal(new Set(projects.map(([, id]) => id)).size, 6);
  assert.equal(projects.filter(([, , status]) => status === 'demo').length, 4);
  for (const [, id, , category, content] of projects) {
    assert.ok(category && content.includes('data-project-description'), id);
    assert.ok(content.includes('data-project-technology') && content.includes('<summary>'), id);
    assert.ok(content.includes('data-project-action'), id);
    const source = content.match(/<img src="([^"]+)"/)?.[1];
    assert.ok(source && existsSync(new URL('../' + source, import.meta.url)), id);
  }
});
