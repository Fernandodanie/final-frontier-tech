import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaults } from '../js/brand-settings.js';
import { initialTeam, professionalUrl, sortTeam, validateTeamMember } from '../js/team-data.js';
import { CHAPTER_MAP } from '../js/scroll-chapters.js';
import { carouselNextIndex, carouselPageCount } from '../js/technology-carousel.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Blue Titanium CSS fallbacks and the identity preset use the same colors', () => {
  const styles = read('css/variables.css');
  assert.ok(styles.includes('--fft-obsidian: ' + defaults.dark));
  assert.ok(styles.includes('--fft-blue: ' + defaults.accent));
  assert.ok(read('pages/brand.html').includes('Cargar preset Blue Titanium'));
});

test('Provisional cards expose no credentials and editable profiles honor order and professional URLs', () => {
  assert.ok(initialTeam.every(profile => profile.provisional && profile.visible &&
    !profile.role && !profile.photo && Object.keys(profile.links).length === 0));
  assert.deepEqual(sortTeam([...initialTeam].reverse()), initialTeam);
  const base = { ...initialTeam[0], order: 2, name: ' Ficha QA ', links: { linkedin: ' https://example.test/qa ' }, visible: false };
  assert.deepEqual(validateTeamMember(base), { ...base, name: 'Ficha QA', links: { linkedin: 'https://example.test/qa' } });
  assert.throws(() => validateTeamMember({ ...base, order: -1 }));
  assert.throws(() => validateTeamMember({ ...base, name: '  ' }));
  assert.throws(() => validateTeamMember({ ...base, links: { linkedin: 'javascript:alert(1)' } }));
  assert.equal(professionalUrl('https://user:password@example.test'), '');
});

test('Landing declares the about chapter and local social mounts', () => {
  const index = read('pages/index.html');
  const sprite = read('assets/images/social-icons.svg');
  for (const social of ['facebook','instagram','tiktok','linkedin','youtube','whatsapp']) {
    assert.ok(sprite.includes(`<symbol id="${social}"`), social);
  }
  assert.equal([...index.matchAll(/data-social-channels/g)].length, 4);
  assert.ok(index.includes('id="quienes-somos"'));
  assert.ok(index.includes('data-team'));
  assert.equal(CHAPTER_MAP['quienes-somos'].label, 'Quiénes somos');
  assert.equal([...index.matchAll(/data-card-carousel-dots/g)].length, 2);
});

test('Card carousel circular index and page counts wrap cleanly in both directions', () => {
  assert.equal(carouselPageCount(4, 2), 2);
  assert.equal(carouselPageCount(6, 2), 3);
  assert.equal(carouselPageCount(6, 1), 6);
  assert.equal(carouselNextIndex(0, 1, 6, 2), 2);
  assert.equal(carouselNextIndex(4, 1, 6, 2), 0);
  assert.equal(carouselNextIndex(0, -1, 6, 2), 4);
  assert.equal(carouselNextIndex(0, -1, 4, 1), 3);
});
