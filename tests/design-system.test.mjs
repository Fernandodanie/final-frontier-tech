import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolvePublicRequest } from '../server.mjs';

const root = path.dirname(fileURLToPath(new URL('../server.mjs', import.meta.url)));
const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('Blue Titanium Design System 1.0 package contains all official tokens and shareable files', () => {
  for (const file of [
    'design-system/fft-tokens.css',
    'design-system/fft-components.css',
    'design-system/fft-components.js',
    'design-system/fft-design-tokens.json',
    'design-system/README.md',
    'design-system/rule.md',
    'pages/design-system.html',
  ]) {
    assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }

  const tokensJson = JSON.parse(read('design-system/fft-design-tokens.json'));
  const tokensCss = read('design-system/fft-tokens.css').toLowerCase();
  const approvedHex = ['#080f19', '#142d49', '#2563eb', '#12575c', '#359b9f', '#9bc4c6', '#f2f5f4'];
  const jsonHex = Object.values(tokensJson.color.brand).map(entry => entry.value.toLowerCase());
  assert.deepEqual(jsonHex, approvedHex);
  for (const hex of approvedHex) {
    assert.ok(tokensCss.includes(hex), `Missing ${hex} in fft-tokens.css`);
  }
  for (const group of ['typography', 'spacing', 'radius', 'elevation', 'zIndex', 'motion', 'breakpoints']) {
    assert.ok(tokensJson[group], `Missing token group: ${group}`);
  }
});

test('Design System components stay fft-* prefixed, accessible and non-invasive', () => {
  const css = read('design-system/fft-components.css');
  assert.ok(css.includes('.fft-btn--primary'));
  assert.ok(css.includes('.fft-kanban'));
  assert.ok(css.includes('.fft-app-shell'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes(':disabled'));
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  // Ensure no global invasive element resets leak into host apps
  assert.equal(/^(?:body|html|button|input|table)\s*\{/m.test(css), false);

  const landing = read('pages/index.html');
  assert.equal(landing.includes('design-system.html'), false, 'Design system must stay out of public commercial nav');
});

test('Server allowlists /design-system.html and shareable DS assets while preserving security filters', async () => {
  const canonicalRoot = await realpath(root);
  assert.equal((await resolvePublicRequest(canonicalRoot, ['design-system.html']))?.type, 'text/html; charset=utf-8');
  assert.equal((await resolvePublicRequest(canonicalRoot, ['design-system', 'fft-tokens.css']))?.type, 'text/css; charset=utf-8');
  assert.equal((await resolvePublicRequest(canonicalRoot, ['design-system', 'fft-components.css']))?.type, 'text/css; charset=utf-8');
  assert.equal((await resolvePublicRequest(canonicalRoot, ['design-system', 'fft-components.js']))?.type, 'text/javascript; charset=utf-8');
  assert.equal((await resolvePublicRequest(canonicalRoot, ['design-system', 'fft-design-tokens.json']))?.type, 'application/json');

  // Markdown docs and sensitive filenames stay blocked over HTTP
  assert.equal(await resolvePublicRequest(canonicalRoot, ['design-system', 'rule.md']), null);
  assert.equal(await resolvePublicRequest(canonicalRoot, ['design-system', 'README.md']), null);
  assert.equal(await resolvePublicRequest(canonicalRoot, ['design-system', '.env']), null);
  assert.equal(await resolvePublicRequest(canonicalRoot, ['assets', 'tokens.json']), null);
});
