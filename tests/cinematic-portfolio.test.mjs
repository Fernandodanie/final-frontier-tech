import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { explodedPhase, explodedProgress } from '../js/exploded-infrastructure.js';
import { PORTFOLIO_CATEGORIES, PORTFOLIO_PROJECTS, findPortfolioProject, portfolioCaseHref, portfolioReturnHref } from '../js/portfolio-data.js';
import { initialTeam, readTeamSetting, validateTeamMember } from '../js/team-data.js';

const html = readFileSync(new URL('../pages/index.html', import.meta.url), 'utf8');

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
  const projects = [...html.matchAll(/<article[^>]+data-project="([^"]+)" data-project-status="([^"]+)" data-project-category="([^"]+)"[^>]*>([\s\S]+?)<\/article>/g)];
  assert.equal(projects.length, 6);
  assert.equal(new Set(projects.map(([, id]) => id)).size, 6);
  assert.equal(projects.filter(([, , status]) => status === 'demo').length, 4);
  for (const [, id, , category, content] of projects) {
    assert.ok(category && content.includes('data-project-description'), id);
    assert.ok(content.includes('data-project-technology'), id);
    assert.ok(content.includes('data-project-action') && content.includes(portfolioCaseHref(id)), id);
    const source = content.match(/<img src="([^"]+)"/)?.[1];
    assert.ok(source && existsSync(new URL('../' + source, import.meta.url)), id);
  }
});

test('El catálogo ofrece casos directos para las categorías con contenido y usa rutas públicas', () => {
  assert.equal(PORTFOLIO_PROJECTS.filter(project => project.featured).length, 1);
  assert.deepEqual(new Set(PORTFOLIO_PROJECTS.map(project => project.category)), new Set(Object.keys(PORTFOLIO_CATEGORIES)));
  for (const project of PORTFOLIO_PROJECTS) {
    assert.equal(findPortfolioProject(project.id), project);
    assert.ok(existsSync(new URL('..' + project.image.src, import.meta.url)));
    if (project.video) assert.ok(existsSync(new URL('..' + project.video.src, import.meta.url)));
    const demo = new URL(project.demonstration.href, 'http://localhost:5500');
    assert.ok(['/', '/labs.html', '/experience.html'].includes(demo.pathname));
  }
  assert.equal(findPortfolioProject('inexistente'), undefined);
  assert.equal(portfolioReturnHref('infraestructura'), '/?categoria=infraestructura#portafolio');
  assert.equal(portfolioReturnHref('inexistente'), '/#portafolio');
});

test('El equipo admite la configuración anterior y los nuevos campos opcionales', () => {
  const member = validateTeamMember({
    ...initialTeam[0], name: 'Perfil de prueba', specialties: ' Integración, Integración, Diseño ',
    technologies: 'HTML, Node.js', professionalNote: ' Prueba ',
  });
  const photo = new Blob(['fixture'], { type: 'image/webp' });
  assert.deepEqual(member.specialties, ['Integración', 'Diseño']);
  assert.deepEqual(member.technologies, ['HTML', 'Node.js']);
  assert.equal(member.professionalNote, 'Prueba');
  assert.deepEqual(readTeamSetting(initialTeam), { members: initialTeam, photo: null });
  assert.deepEqual(readTeamSetting({ members: [member], photo }), { members: [member], photo });
  assert.equal(readTeamSetting({ members: [member], photo: new Blob(['fixture'], { type: 'text/html' }) }).photo, null);
});
