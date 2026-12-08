import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaults, FFT_LOGO, migrateLegacyBrand } from '../js/brand-settings.js';
import { demonstrationBanners, resolveOriginalArtwork } from '../js/banners.data.js';
import { builtinMediaList } from '../js/banners.repository.js';

const legacy = { name: 'Estudio tecnológico', accent: '#D2F99C', dark: '#090e16', logo: '', email: 'contacto@example.test' };
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('Only the complete legacy visual signature migrates, idempotently and without losing contact data', () => {
  const input = { ...legacy, optionFromPreviousVersion: 'keep' };
  const fixed = migrateLegacyBrand(input);
  assert.equal(fixed.name, defaults.name);
  assert.equal(fixed.accent, '#2563eb');
  assert.equal(fixed.dark, '#080f19');
  assert.equal(fixed.email, input.email);
  assert.equal(fixed.optionFromPreviousVersion, input.optionFromPreviousVersion);
  assert.equal(input.name, legacy.name);
  assert.equal(migrateLegacyBrand(fixed), fixed);
});

test('Partial, custom and explicitly saved identities are left untouched', () => {
  const records = [
    { name: legacy.name, accent: legacy.accent },
    { ...legacy, accent: '#192a35' },
    { ...legacy, logo: 'data:image/png;base64,eA==' },
    { ...legacy, name: 'Otra identidad' },
    { ...legacy, identityVersion: 2 },
    { ...defaults, identityVersion: 2, accent: '#54b8ba', dark: '#10171a' },
    { ...defaults, logo: 'data:image/webp;base64,eA==' },
  ];
  for (const record of records) assert.equal(migrateLegacyBrand(record), record);
});

test('Every branded public or administrative route embeds the same image with reserved dimensions', () => {
  for (const file of ['index.html','experience.html','labs.html','admin.html','brand.html','preview.html']) {
    const html = read('pages/' + file);
    const marks = [...html.matchAll(/data-brand-mark[^>]*>\s*<img[^>]*>/g)];
    assert.ok(marks.length, file);
    for (const [tag] of marks) {
      assert.ok(tag.includes('src="' + FFT_LOGO + '"'), file);
      assert.ok(tag.includes('width="264" height="132"'), file);
    }
    assert.ok(html.includes('data-brand-title'), file);
    assert.ok(html.includes('Final Frontier Tech'), file);
    assert.equal(html.includes('[ T ]'), false, file);
  }
});

test('Orbital art is resolved only for exact untouched seeds and is selectable in the media library', () => {
  for (const [index, banner] of demonstrationBanners.entries()) {
    const old = {
      ...structuredClone(banner),
      desktopImage: 'assets/images/scene-' + (index + 1) + '.webp',
      tabletImage: 'assets/images/scene-' + (index + 1) + '-tablet.webp',
      mobileImage: 'assets/images/scene-' + (index + 1) + '-mobile.webp',
    };
    assert.deepEqual(resolveOriginalArtwork(old), banner);
    assert.ok(old.desktopImage.includes('/scene-'));
    assert.ok(builtinMediaList.some(item => item.id === 'builtin-orbital-' + banner.id && item.desktopImage === banner.desktopImage));
    for (const customization of [{ alignment: 'right' }, { mobileFocalPosition: '80% 30%' }, { mediaId: 'builtin-' + (index + 1) }, { graphicLayers: [] }]) {
      const changed = { ...old, ...customization };
      assert.equal(resolveOriginalArtwork(changed), changed);
    }
  }
});
