import test from 'node:test';
import assert from 'node:assert/strict';
import { demonstrationBanners } from '../js/banners.data.js';
import { LayerHistoryManager, normalizeGraphicLayer } from '../js/banner-layers.js';
import {
  ATMOSPHERES, SCENE_PRESETS, TRANSITIONS, VIDEO_MAX_BYTES, applyScenePreset, isSceneVideo,
  normalizeScene, normalizeTrack, resolveQuality, sceneTiming,
} from '../js/scene-config.js';
import { sampleTrack, transitionFrames } from '../js/scene-motion.js';

test('Scene settings are optional for legacy records and normalize untrusted values', () => {
  const legacy = { title: 'Anterior', mobileCrop: { x: 74, zoom: 1.35 }, graphicLayers: [{ widthPct: 19 }] };
  const copy = structuredClone(legacy);
  assert.equal(normalizeScene(legacy.cinematic).atmosphere.type, 'none');
  assert.deepEqual(legacy, copy);
  const raw = JSON.parse('{"transition":{"enter":"constructor","duration":80000},"atmosphere":{"color":"red","count":-6},"layers":{"__proto__":{},"background":{"depth":-123}}}');
  const scene = normalizeScene(raw);
  assert.equal(scene.transition.enter, 'fade');
  assert.equal(scene.transition.duration, 2600);
  assert.equal(scene.atmosphere.count, 0);
  assert.equal(scene.atmosphere.color, '#a2d6ed');
  assert.equal(scene.layers.background.depth, -100);
  assert.deepEqual(Object.keys(scene.layers), ['background']);
});

test('All transition and atmosphere presets are available and finite', () => {
  assert.equal(Object.keys(ATMOSPHERES).length, 9);
  assert.equal(Object.keys(TRANSITIONS).length, 10);
  const config = normalizeScene().transition;
  for (const preset of Object.keys(TRANSITIONS)) {
    const incoming = transitionFrames(preset, config, false, true);
    const outgoing = transitionFrames(preset, config, true);
    assert.equal(incoming.at(-1).opacity, 1, preset);
    assert.equal(outgoing[0].opacity, 1, preset);
    assert.doesNotMatch(JSON.stringify(incoming), /NaN|Infinity/);
    assert.notDeepEqual(incoming, outgoing);
  }
});

test('Timeline clips phase intervals to the scene and reserves exit time', () => {
  const track = normalizeTrack({
    entry: { effect: 'fade', delay: 300, duration: 600 },
    hold: { effect: 'float', delay: 250, duration: 840, repeat: 0 },
    exit: { effect: 'mask', delay: 200, duration: 600 },
  });
  const timing = sceneTiming(track, 4000);
  assert.deepEqual(timing, { entry: [300, 900], hold: [1150, 3200], exit: [3200, 3800] });
  const overlapped = sceneTiming(normalizeTrack({ entry: { effect: 'fade', delay: 3000 }, exit: { effect: 'fade', duration: 1500 } }), 4000);
  assert.deepEqual(overlapped.entry, [2500, 2500]);
});

test('Sampling reproduces seeks and honors authoring pose and reduced motion', () => {
  const track = normalizeTrack({
    depth: 68, pointer: true, offsetX: 4, scale: 104, rotation: -7,
    entry: { effect: 'slide', duration: 800 },
    hold: { effect: 'zoom', duration: 1600 },
    exit: { effect: 'fade', duration: 650 },
  });
  const timing = sceneTiming(track, 4000);
  const initial = sampleTrack(track, timing, 0);
  assert.equal(initial.alpha, 0);
  const pointer = { x: .5, y: -.5 };
  const midway = sampleTrack(track, timing, 1500, { pointer });
  assert.notEqual(midway.x, 0);
  assert.deepEqual(sampleTrack(track, timing, 1500, { pointer }), midway);
  assert.equal(sampleTrack(track, timing, 4000).alpha, 0);
  assert.equal(sampleTrack(track, timing, 4000, { exit: false }).alpha, 1);
  const reduced = sampleTrack(track, timing, 150, { static: true, pointer });
  assert.equal(reduced.x, 0);
  assert.equal(reduced.scale, 1.04);
  assert.equal(reduced.offsetX, 4);
  assert.equal(reduced.angle, -7);
  assert.equal(resolveQuality('high', { reduced: true }), 'reduced');
  assert.equal(resolveQuality('auto', { compact: true }), 'balanced');
});

test('Applying the eight presets preserves existing visual assets and track geometry', () => {
  assert.equal(Object.keys(SCENE_PRESETS).length, 8);
  const existing = normalizeScene({ video: { enabled: true, fit: 'contain' }, layers: {
    titleLine1: { offsetX: 6, rotation: 3 }, 'graphic-1': { depth: -45 },
  } });
  for (const preset of Object.keys(SCENE_PRESETS)) {
    const applied = applyScenePreset(existing, preset);
    assert.equal(applied.layers.titleLine1.offsetX, 6);
    assert.equal(applied.layers.titleLine1.rotation, 3);
    assert.deepEqual(applied.layers['graphic-1'], existing.layers['graphic-1']);
    assert.deepEqual(applied.video, existing.video);
  }
  assert.equal(new Set(demonstrationBanners.map(banner => banner.cinematic.transition.enter)).size, 3);
});

test('Layer history restores motion and local video alongside geometry', () => {
  const history = new LayerHistoryManager();
  const layers = [normalizeGraphicLayer({ id: 'g1', kind: 'glow', tint: '#ab12ff' })];
  const before = { cinematic: null, videoBlob: null, videoRevision: null };
  const clip = new Blob(['clip'], { type: 'video/webm' });
  const after = { cinematic: applyScenePreset(null, 'blueprint'), videoBlob: clip, videoRevision: 'test' };
  history.reset(layers, 'g1', null, before);
  history.record(layers, 'g1', null, after);
  assert.equal(history.undo().scene.cinematic, null);
  const redo = history.redo();
  assert.equal(redo.scene.videoBlob, clip);
  assert.equal(redo.scene.cinematic.transition.enter, 'curtain');
  assert.equal(redo[0].kind, 'glow');
  assert.equal(redo[0].tint, '#ab12ff');
});

test('Video validation rejects empty, unsupported and oversized assets', () => {
  assert.equal(isSceneVideo(new Blob(['webm'], { type: 'video/webm' })), true);
  assert.equal(isSceneVideo(new Blob([], { type: 'video/mp4' })), false);
  assert.equal(isSceneVideo(new Blob(['text'], { type: 'text/plain' })), false);
  assert.equal(isSceneVideo({ type: 'video/webm', size: 7 }), false);
  assert.equal(isSceneVideo(new Blob([new Uint8Array(VIDEO_MAX_BYTES + 1)], { type: 'video/webm' })), false);
});
