import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MotionQuality, QUALITY_PROFILES, qualityProfile } from '../js/motion-quality.js';
import { activeChapter, chapterAppearance, chapterExit, chapterProgress, CHAPTERS, CHAPTER_MAP, CHAPTER_TRANSITIONS, infraPlaneForProgress } from '../js/scroll-chapters.js';

test('The ten public chapter IDs and nine named transition presets are connected', () => {
  const html = readFileSync(new URL('../pages/index.html', import.meta.url), 'utf8');
  assert.equal(new Set(CHAPTERS.map(chapter => chapter.id)).size, 10);
  assert.equal(Object.keys(CHAPTER_TRANSITIONS).length, 9);
  for (const chapter of CHAPTERS) {
    assert.ok(html.includes('id="' + chapter.id + '"'), chapter.id);
    assert.ok(CHAPTER_TRANSITIONS[chapter.entry], chapter.entry);
    assert.ok(CHAPTER_TRANSITIONS[chapter.exit], chapter.exit);
  }
  assert.equal(new Set(CHAPTERS.map(chapter => chapter.entry)).size, 9);
});

test('Scroll positions are bounded, reversible and independent of elapsed time', () => {
  const record = { top: 1100, height: 760 };
  const values = [0, 800, 1040, 1400, 2200].map(y => chapterProgress(record, y, 840));
  assert.equal(values[0], 0);
  assert.equal(values.at(-1), 1);
  assert.deepEqual(values, [...values].sort((a, b) => a - b));
  assert.equal(chapterProgress(record, 1040, 840), values[2]);
  assert.equal(chapterExit(record, 0, 840), 0);
  assert.equal(chapterExit(record, 2200, 840), 1);
  assert.equal(activeChapter([{ id: 'a', top: 400 }, { id: 'b', top: 900 }], 745, 170), 'b');
});

test('Compact and reduced chapter treatments retain a stable fallback', () => {
  const infrastructure = CHAPTERS.find(chapter => chapter.id === 'infraestructura');
  const desktop = chapterAppearance(infrastructure, { quality: 'high' });
  const portable = chapterAppearance(infrastructure, { quality: 'balanced', compact: true });
  assert.equal(desktop.sticky, true);
  assert.equal(portable.sticky, false);
  assert.ok(portable.duration < desktop.duration);
  assert.ok(portable.intensity < desktop.intensity);
  for (const settings of [{ quality: 'reduced' }, { quality: 'high', reduced: true }]) {
    const staticView = chapterAppearance(infrastructure, settings);
    assert.equal(staticView.duration, 0);
    assert.equal(staticView.intensity, 0);
    assert.equal(staticView.sticky, false);
  }
});

test('Adaptive quality demotes only with sustained slow frames and never oscillates', () => {
  const quality = new MotionQuality({ now: 0 });
  const levels = [];
  quality.addEventListener('change', () => levels.push(quality.level));
  let time = 0;
  function samples(count, interval) {
    for (let i = 0; i < count; i++) {
      time += interval;
      quality.sample(interval, time);
    }
  }
  samples(26, 16);
  samples(3, 100);
  samples(35, 16);
  assert.equal(quality.level, 'high');
  samples(28, 47);
  assert.equal(quality.level, 'balanced');
  samples(35, 78);
  assert.equal(quality.level, 'reduced');
  samples(150, 16);
  assert.deepEqual(levels, ['balanced', 'reduced']);
  assert.equal(quality.atMost('high'), 'reduced');
});

test('Interrupted logging does not accumulate isolated slow frames', () => {
  const quality = new MotionQuality({ compact: true });
  for (let i = 1; i <= 60; i++) quality.sample(95, i * 500);
  assert.equal(quality.level, 'balanced');
  assert.equal(quality.atMost('reduced'), 'reduced');
});

test('Three coherent adaptive quality profiles map cleanly and honor forced presets', () => {
  assert.equal(QUALITY_PROFILES.high.label, 'Cinematic Ultra');
  assert.equal(QUALITY_PROFILES.balanced.label, 'Cinematic Balanced');
  assert.equal(QUALITY_PROFILES.reduced.label, 'Cinematic Lite');
  assert.equal(qualityProfile('high').id, 'ultra');
  assert.equal(qualityProfile('balanced').id, 'balanced');
  assert.equal(qualityProfile('reduced').id, 'lite');

  const ultra = new MotionQuality({ forced: 'ultra' });
  const balanced = new MotionQuality({ forced: 'balanced' });
  const lite = new MotionQuality({ forced: 'lite' });
  assert.equal(ultra.profile.id, 'ultra');
  assert.equal(balanced.profile.id, 'balanced');
  assert.equal(lite.profile.id, 'lite');
  assert.equal(ultra.profile.pointerParallax, true);
  assert.equal(balanced.profile.pointerParallax, false);
  assert.equal(lite.profile.magneticCta, false);

  for (let i = 1; i <= 40; i++) ultra.sample(90, i * 100);
  assert.equal(ultra.level, 'high');
});

test('VPS scroll progress maps monotonically across the three infrastructure planes', () => {
  assert.equal(infraPlaneForProgress(0), 'app');
  assert.equal(infraPlaneForProgress(.25), 'app');
  assert.equal(infraPlaneForProgress(.5), 'network');
  assert.equal(infraPlaneForProgress(.85), 'operations');
  assert.equal(infraPlaneForProgress(1), 'operations');
});

test('Chapter index metadata, lateral rail, magnetic CTAs and editorial footer are wired', () => {
  const html = readFileSync(new URL('../pages/index.html', import.meta.url), 'utf8');
  for (const chapter of CHAPTERS) {
    assert.ok(chapter.code && chapter.label, chapter.id);
    assert.equal(CHAPTER_MAP[chapter.id], chapter);
  }
  assert.ok(html.includes('class="chapter-rail"'));
  assert.ok(html.includes('data-chapter-readout'));
  assert.ok(html.includes('data-infra-plane="app"'));
  assert.ok(html.includes('data-infra-plane="network"'));
  assert.ok(html.includes('data-infra-plane="operations"'));
  assert.ok(html.includes('data-magnetic'));
  assert.ok(html.includes('class="land-wrap footer-grid"'));
});
