import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, realpath, rmdir, symlink, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { requestSegments, resolvePublicRequest } from '../server.mjs';
import { normalizeGraphicLayer, normalizeGraphicSource } from '../js/banner-layers.js';

test('La política de rutas valida la decodificación y los segmentos antes de consultar archivos', () => {
  assert.deepEqual(requestSegments('/'), ['index.html']);
  assert.deepEqual(requestSegments('/assets/foto%20local.webp?v=2'), ['assets', 'foto local.webp']);
  for (const segment of ['.', '..', '', 'muestra.', 'muestra ', 'NUL.txt', '%', '\\']) {
    assert.throws(() => requestSegments('/assets/' + encodeURIComponent(segment)), URIError);
  }
});

test('La resolución canónica mantiene los recursos públicos dentro de su raíz', async () => {
  const fixture = await realpath(await mkdtemp(path.join(os.tmpdir(), 'fft-routes-')));
  const root = path.join(fixture, 'site');
  const assets = path.join(root, 'assets');
  const outside = path.join(fixture, 'fixture');
  const link = path.join(assets, 'alias');
  const sample = path.join(outside, 'sample.webp');
  const local = path.join(assets, 'local.webp');
  const types = { mp4: 'video/mp4', webm: 'video/webm', ico: 'image/x-icon' };
  try {
    await mkdir(assets, { recursive: true });
    await mkdir(outside);
    await writeFile(sample, 'fixture');
    await writeFile(local, 'fixture');
    await symlink(outside, link, process.platform === 'win32' ? 'junction' : 'dir');
    const result = await resolvePublicRequest(root, ['assets', 'local.webp']);
    assert.equal(result.type, 'image/webp');
    for (const [extension, mime] of Object.entries(types)) {
      await writeFile(path.join(assets, 'local.' + extension), 'fixture');
      assert.equal((await resolvePublicRequest(root, ['assets', 'local.' + extension])).type, mime);
    }
    assert.equal(await resolvePublicRequest(root, ['assets', 'alias', 'sample.webp']), null);
    for (const resource of [
      ['.git', 'HEAD'], ['assets', '.env'], ['assets', 'credentials.json'], ['assets', 'private', 'example.json'],
    ]) {
      assert.equal(await resolvePublicRequest(root, resource), null);
    }
  } finally {
    await (process.platform === 'win32' ? rmdir(link) : unlink(link)).catch(() => {});
    await Promise.all([unlink(sample).catch(() => {}), unlink(local).catch(() => {})]);
    for (const extension of Object.keys(types)) await unlink(path.join(assets, 'local.' + extension)).catch(() => {});
    for (const directory of [assets, root, outside, fixture]) await rmdir(directory).catch(() => {});
  }
});

test('Una capa gráfica admite imágenes locales y blobs del mismo origen', () => {
  const base = 'http://localhost:5500/admin.html';
  assert.equal(normalizeGraphicSource('assets/images/insignia.svg', base), 'assets/images/insignia.svg');
  const blob = 'blob:http://localhost:5500/12345678-1234-1234-1234-123456789abc';
  assert.equal(normalizeGraphicSource(blob, base), blob);
  for (const url of [
    'javascript:', 'data:', 'file:', 'https://example.test/logo.svg', '//example.test/logo.webp',
    'blob:https://example.test/12345678-1234-1234-1234-123456789abc', '/assets/conf.html', '/preview.html',
  ]) {
    assert.equal(normalizeGraphicSource(url, base), '');
    assert.equal(normalizeGraphicLayer({ src: url }).src, '');
  }
});

test('Ninguna página HTML contiene scripts inline bloqueados por la CSP estricta', () => {
  const pagesDir = new URL('../pages/', import.meta.url);
  for (const file of readdirSync(pagesDir).filter(name => name.endsWith('.html'))) {
    const html = readFileSync(new URL(file, pagesDir), 'utf8');
    assert.equal(/<script\b(?![^>]*\bsrc=)/i.test(html), false, `${file} contiene un <script> inline incompatible con la CSP`);
  }
  const previewHtml = readFileSync(new URL('preview.html', pagesDir), 'utf8');
  assert.ok(previewHtml.includes('src="js/preview.js"'));
  assert.ok(previewHtml.includes('href="css/preview.css"'));
  assert.equal(/<style\b/i.test(previewHtml), false);
});
