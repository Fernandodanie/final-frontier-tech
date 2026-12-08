import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CENTER, DESTINATIONS, DESTINATION_BY_ID, MAP, cameraFor, destinationRoute, interpolateCamera } from '../js/spatial-destinations.js';
import { PROCESS_STAGES } from '../js/process-stages.js';
import { landingReturn } from '../js/spatial-navigation.js';
import { createProjector } from '../js/spatial-renderer.js';
import { createWorld } from '../js/spatial-world.js';

test('Six destinations have distinct connected architecture and deep links', () => {
  const html = readFileSync(new URL('../pages/experience.html', import.meta.url), 'utf8');
  const { models, routes } = createWorld();
  assert.equal(DESTINATIONS.length, 6);
  assert.equal(new Set(DESTINATIONS.map(destination => destination.resource)).size, 6);
  assert.equal(DESTINATION_BY_ID[CENTER].connections.length, 5);
  assert.ok(routes.length >= 5);
  for (const [index, destination] of DESTINATIONS.entries()) {
    assert.ok(models[index].faces.length >= 17);
    assert.ok(models[index].lines.length >= 10);
    assert.match(html, new RegExp('id="' + destination.id + '"'));
    assert.match(html, new RegExp('href="#' + destination.id + '"'));
    assert.equal(destinationRoute('#' + destination.id), destination.id);
    assert.ok(destination.connections.every(id => Object.hasOwn(DESTINATION_BY_ID, id)));
  }
  assert.equal(DESTINATION_BY_ID.proceso.stages, PROCESS_STAGES);
  assert.equal(PROCESS_STAGES.length, 4);
});

test('Camera interpolates from the current intermediate pose when interrupted', () => {
  const from = cameraFor(MAP);
  const to = cameraFor('software');
  assert.deepEqual(interpolateCamera(from, to, -1, 2), from);
  assert.deepEqual(interpolateCamera(from, to, 1, 2), to);
  const intermediate = interpolateCamera(from, to, .45, 2);
  assert.ok(intermediate.x < from.x && intermediate.x > to.x);
  const newTarget = cameraFor('diseno');
  assert.deepEqual(interpolateCamera(intermediate, newTarget, 0, 2), intermediate);
  assert.deepEqual(interpolateCamera(intermediate, newTarget, 1, 2), newTarget);
});

test('Overview marker projections remain in bounds on mobile and desktop', () => {
  for (const [width, height] of [[286, 302], [358, 302], [940, 560]]) {
    const project = createProjector(cameraFor(MAP, width < 900), width, height);
    for (const destination of DESTINATIONS) {
      const [x, z] = destination.position;
      const [dx, dy, dz] = destination.marker;
      const [left, top] = project([x + dx, dy, z + dz]);
      assert.ok(left > 0 && left < width, destination.id);
      assert.ok(top > 0 && top < height, destination.id);
    }
  }
});

test('Unknown fragments and external return values fall back to safe local routes', () => {
  for (const value of ['', '#bogus', '#constructor', '#__proto__', '#%3cscript%3e']) {
    assert.equal(destinationRoute(value), MAP);
  }
  assert.equal(landingReturn('#soluciones'), '/#soluciones');
  for (const value of [null, '#portada', 'https://example.com/', '//example.com/']) {
    assert.equal(landingReturn(value), '/#portada');
  }
});
