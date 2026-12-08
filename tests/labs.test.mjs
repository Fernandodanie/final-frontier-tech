import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LABS, contactHref, findLab, sourceHref } from '../js/lab-catalog.js';
import { initialRecords, selectRecords, summarizeRecords, validateRecord } from '../js/labs/software-data.js';
import { simulateInfrastructure, INFRA_DEFAULTS } from '../js/labs/infrastructure-data.js';
import { createWorkflow, startStep, finishStep, recoverWorkflow } from '../js/labs/workflow-data.js';

test('The four lab routes match the landing, universe and default contact options', () => {
  const html = file => readFileSync(new URL('../pages/' + file, import.meta.url), 'utf8');
  assert.equal(LABS.length, 4);
  for (const lab of LABS) {
    assert.ok(html('index.html').includes('id="' + lab.section + '"'));
    assert.ok(html('experience.html').includes('desde=' + lab.id + '#' + lab.id));
    assert.ok(html('labs.html').includes('href="#' + lab.id + '"'));
    assert.ok(html('index.html').includes('<option value="' + lab.service + '">'));
    assert.equal(contactHref(lab), '/?lab=' + lab.id + '#contacto');
    assert.equal(contactHref(lab, true), '/?lab=' + lab.id + '&resumen=1#contacto');
    assert.equal(sourceHref(new URLSearchParams({ origen: 'universo', desde: lab.id })), '/experience.html#' + lab.destination);
  }
  assert.equal(findLab('__proto__'), undefined);
  assert.equal(sourceHref(new URLSearchParams({ origen: 'https://example.com', desde: 'software' })), '/#soluciones');
});

test('Software metrics follow additions, edits, deletions and empty records', () => {
  const initial = initialRecords();
  const item = { id: 'S-007', ...validateRecord({ title: '  Solicitud de QA  ', status: 'Resuelta', priority: 'Alta' }) };
  assert.equal(item.title, 'Solicitud de QA');
  assert.equal(summarizeRecords(initial).resolvedPercent, 33);
  assert.equal(summarizeRecords([...initial, item]).resolvedPercent, 43);
  const edited = [...initial, { ...item, status: 'En curso' }];
  assert.equal(summarizeRecords(edited).resolvedPercent, 29);
  assert.deepEqual(summarizeRecords(edited.filter(record => record.id !== item.id)), summarizeRecords(initialRecords()));
  assert.equal(summarizeRecords([]).resolvedPercent, 0);
  for (const title of [' ', 'ab', 'x'.repeat(81)]) assert.throws(() => validateRecord({ ...item, title }));
  assert.throws(() => validateRecord({ ...item, status: 'obsoleto' }));
});

test('Software search ignores accents, filters intersect and sorting preserves seed order', () => {
  const records = initialRecords();
  assert.equal(selectRecords(records, { search: 'exportacion' })[0].id, 'S-003');
  assert.deepEqual(selectRecords(records, { priority: 'Alta', status: 'Recibida' }).map(item => item.id), ['S-006']);
  assert.equal(selectRecords(records, { sort: 'priority', descending: true })[0].priority, 'Alta');
  assert.equal(selectRecords(records, { search: 'ningún registro' }).length, 0);
  assert.deepEqual(records, initialRecords());
});

test('Infrastructure conserves demand, respects capacity and handles offline servers', () => {
  for (const strategy of ['uniforme', 'prioridad']) {
    for (let nodes = 1; nodes <= 6; nodes++) {
      for (let failures = 0; failures <= nodes; failures++) {
        const offline = Array.from({ length: failures }, (_, i) => i);
        for (let requests = 0; requests <= 360; requests += 9) {
          const result = simulateInfrastructure({ ...INFRA_DEFAULTS, strategy, nodes, requests, offline });
          assert.equal(result.processed + result.pending, requests);
          assert.equal(result.totalCapacity, (nodes - failures) * INFRA_DEFAULTS.capacity);
          assert.equal(result.free + result.processed, result.totalCapacity);
          assert.equal(result.fleet.reduce((sum, node) => sum + node.load, 0), result.processed);
          for (const node of result.fleet) assert.ok(node.online ? node.load <= INFRA_DEFAULTS.capacity : node.load === 0);
        }
      }
    }
  }
  assert.deepEqual(simulateInfrastructure({ ...INFRA_DEFAULTS, requests: 158 }).fleet.map(node => node.load), [53, 53, 52]);
  assert.deepEqual(simulateInfrastructure({ ...INFRA_DEFAULTS, strategy: 'prioridad' }).fleet.map(node => node.load), [60, 60, 36]);
  assert.equal(simulateInfrastructure({ ...INFRA_DEFAULTS, offline: [0] }).pending, 36);
});

const next = state => finishStep(startStep(state));
const run = state => {
  while (state.phase === 'ready') state = next(state);
  return state;
};

test('Workflow gates manual review and omits notifications according to its scenario', () => {
  const automatic = run(createWorkflow());
  assert.equal(automatic.phase, 'complete');
  assert.ok(automatic.stored && automatic.notified);
  const manual = run(createWorkflow('manual'));
  assert.equal(manual.phase, 'approval');
  const approved = run(recoverWorkflow(manual));
  assert.equal(approved.phase, 'complete');
  assert.equal(approved.approved, true);
  const silent = run(createWorkflow('silent'));
  assert.equal(silent.states[4], 'skipped');
  assert.equal(silent.notified, false);
});

test('Workflow retries only the failing step and leaves previous work intact', () => {
  for (const [scenario, step] of [['invalid',1],['failure',3]]) {
    const failure = run(createWorkflow(scenario));
    assert.equal(failure.cursor, step);
    assert.equal(failure.states[step], 'error');
    assert.equal(failure.stored, false);
    assert.equal(startStep(failure), failure);
    const recovered = recoverWorkflow(failure);
    assert.deepEqual(recovered.states.slice(0, step), failure.states.slice(0, step));
    const finished = run(recovered);
    assert.equal(finished.phase, 'complete');
    assert.ok(finished.stored && finished.notified);
  }
});
