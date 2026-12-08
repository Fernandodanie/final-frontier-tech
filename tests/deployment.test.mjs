import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  createAppServer,
  parseServerConfig,
  sanitizePublicLandingHtml,
} from '../server.mjs';

const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('parseServerConfig preserves local defaults, accepts Docker public mode and rejects invalid values', () => {
  assert.deepEqual(parseServerConfig({}), { mode: 'development', host: '127.0.0.1', port: 5500 });
  assert.deepEqual(
    parseServerConfig({ APP_MODE: 'public', HOST: '0.0.0.0', PORT: '5500' }),
    { mode: 'public', host: '0.0.0.0', port: 5500 },
  );
  assert.throws(() => parseServerConfig({ APP_MODE: 'prod' }), /APP_MODE/);
  assert.throws(() => parseServerConfig({ HOST: '127.0.0.1;rm' }), /HOST/);
  assert.throws(() => parseServerConfig({ PORT: '70000' }), /PORT/);
  assert.throws(() => parseServerConfig({ PORT: 'abc' }), /PORT/);
});

test('Public server mode serves /healthz and public routes while blocking admin/internal routes and stripping admin links', async () => {
  const landingHtml = read('pages/index.html');
  const sanitized = sanitizePublicLandingHtml(landingHtml);
  assert.equal(sanitized.includes('admin.html'), false);
  assert.equal(sanitized.includes('brand.html'), false);
  assert.ok(sanitized.includes('id="portada"'));

  const server = createAppServer({ mode: 'public' });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const health = await fetch(base + '/healthz');
    assert.equal(health.status, 200);
    assert.equal(await health.text(), 'ok\n');
    assert.equal(health.headers.get('cache-control'), 'no-store');

    for (const publicRoute of ['/', '/experience.html', '/labs.html', '/caso.html?proyecto=universo']) {
      const res = await fetch(base + publicRoute);
      assert.equal(res.status, 200, publicRoute);
      if (publicRoute === '/') {
        const body = await res.text();
        assert.equal(body.includes('admin.html'), false);
        assert.equal(body.includes('brand.html'), false);
        assert.equal(body.includes('Vista de presentación local'), false);
        assert.ok(body.includes('Prototipo comercial'));
      }
      assert.ok(res.headers.get('content-security-policy')?.includes("script-src 'self'"));
      assert.equal(res.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('cache-control'), 'no-cache');
      assert.ok(res.headers.get('etag'));
    }

    for (const blockedRoute of [
      '/admin.html',
      '/brand.html',
      '/preview.html',
      '/design-system.html',
      '/design-system/fft-tokens.css',
      '/%61dmin.html',
      '/ADMIN.HTML',
      '/admin.html?bypass=1',
      '/pages/admin.html',
      '/pages/index.html',
      '/js/image-converter.js',
      '/js/image-comparison.js',
      '/js/preview.js',
      '/css/preview.css',
      '/js/svg-publication.js',
      '/js/admin/admin-state.js',
      '/js/media/vtracer-runner.js',
      '/vendor/vtracer/dist/vtracer_bg.wasm',
      '/archive/INDEX.md',
      '/package.json',
      '/.env',
      '/assets/.env',
    ]) {
      const res = await fetch(base + blockedRoute, { headers: { 'X-Admin-Bypass': '1' } });
      assert.equal(res.status, 404, `Expected 404 for ${blockedRoute}, got ${res.status}`);
    }

    const traversal = await fetch(base + '/assets/..%2fpackage.json');
    assert.ok([400, 404].includes(traversal.status));

    const mimeChecks = [
      ['/assets/media/recorrido-universo.webm', 'video/webm'],
      ['/vendor/animejs/anime.esm.min.js', 'text/javascript; charset=utf-8'],
      ['/assets/images/fft-orbita.webp', 'image/webp'],
      ['/assets/images/social-icons.svg', 'image/svg+xml'],
    ];
    for (const [assetPath, expectedType] of mimeChecks) {
      const res = await fetch(base + assetPath, { method: 'HEAD' });
      assert.equal(res.status, 200, assetPath);
      assert.equal(res.headers.get('content-type'), expectedType, assetPath);
      assert.equal(res.headers.get('cache-control'), 'public, max-age=3600', assetPath);
      assert.ok(res.headers.get('etag'), assetPath);
    }

    // ETag conditional 304 check (including comma-separated list)
    const logoHead = await fetch(base + '/assets/images/fft-orbita.webp', { method: 'HEAD' });
    const logoNotModified = await fetch(base + '/assets/images/fft-orbita.webp', {
      headers: { 'If-None-Match': `"other", ${logoHead.headers.get('etag')}` },
    });
    assert.equal(logoNotModified.status, 304);

    // Byte-range 206 support (normal, oversized suffix clamp, malformed fallback, 416)
    const partial = await fetch(base + '/assets/media/recorrido-universo.webm', {
      headers: { Range: 'bytes=0-1023' },
    });
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get('accept-ranges'), 'bytes');
    assert.match(partial.headers.get('content-range') || '', /^bytes 0-1023\/\d+$/);
    assert.equal((await partial.arrayBuffer()).byteLength, 1024);

    const suffixClamp = await fetch(base + '/assets/media/recorrido-universo.webm', {
      headers: { Range: 'bytes=-99999999' },
    });
    assert.equal(suffixClamp.status, 206);
    assert.match(suffixClamp.headers.get('content-range') || '', /^bytes 0-\d+\/\d+$/);
    await suffixClamp.body?.cancel();

    const malformedRange = await fetch(base + '/assets/media/recorrido-universo.webm', {
      method: 'HEAD',
      headers: { Range: 'bytes=abc' },
    });
    assert.equal(malformedRange.status, 200);

    const badRange = await fetch(base + '/assets/media/recorrido-universo.webm', {
      headers: { Range: 'bytes=99999999-100000000' },
    });
    assert.equal(badRange.status, 416);
    await badRange.body?.cancel();
  } finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }

  // Verify WASM MIME remains available in development mode for Banner Studio
  const devServer = createAppServer({ mode: 'development' });
  await new Promise(resolve => devServer.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${devServer.address().port}/vendor/vtracer/dist/vtracer_bg.wasm`, { method: 'HEAD' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/wasm');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  } finally {
    await new Promise(resolve => devServer.close(resolve));
  }
});

test('Docker deployment artifacts enforce FFT isolation, pinned LTS Node and container hardening', () => {
  for (const file of ['Dockerfile', 'docker-compose.yml', '.dockerignore', '.env.example']) {
    assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }
  const dockerfile = read('Dockerfile');
  const compose = read('docker-compose.yml');
  const envExample = read('.env.example');

  assert.match(dockerfile, /^FROM node:22\.\d+\.\d+-bookworm-slim$/m);
  assert.equal(dockerfile.includes(':latest'), false);
  assert.ok(dockerfile.includes('USER node'));
  assert.ok(dockerfile.includes('CMD ["node", "server.mjs"]'));

  assert.ok(compose.includes('name: fft-landing'));
  assert.ok(compose.includes('read_only: true'));
  assert.ok(compose.includes('no-new-privileges:true'));
  assert.ok(compose.includes('${BIND_IP:-127.0.0.1}:${HOST_PORT:-8301}:5500'));
  assert.equal(compose.includes('8300'), false);
  assert.equal(compose.includes('seguimientos'), false);
  assert.equal(compose.includes('privileged: true'), false);

  assert.ok(envExample.includes('BIND_IP=127.0.0.1'));
  assert.ok(envExample.includes('HOST_PORT=8301'));
  assert.ok(envExample.includes('APP_MODE=public'));

  const dockerignore = read('.dockerignore');
  for (const excluded of ['archive', 'js/image-converter.js', 'js/image-comparison.js', 'js/preview.js', 'css/preview.css', 'js/svg-publication.js', 'vendor/vtracer']) {
    assert.ok(dockerignore.includes(excluded), excluded);
  }
  assert.ok(existsSync(new URL('../archive/INDEX.md', import.meta.url)));
});
