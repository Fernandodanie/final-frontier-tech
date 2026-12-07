const experiences = {
  ecosystem: () => import('./technology-ecosystem.js').then(module => module.initEcosystem),
  product: () => import('./code-to-product.js').then(module => module.initCodeToProduct),
  flow: () => import('./automation-flow.js').then(module => module.initAutomationFlow),
};

export function initTechnologyExperiences(scrollToElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const roots = [...document.querySelectorAll('[data-technology-experience]')];
  const started = new WeakSet();

  function mount(root) {
    if (started.has(root) || signal.aborted) return;
    started.add(root);
    experiences[root.dataset.technologyExperience]().then(init => {
      if (!signal.aborted) init(root, signal);
    }).catch(error => console.error('No se pudo preparar la experiencia tecnológica.', error));
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        mount(entry.target);
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '260px 0px' });
    roots.forEach(root => observer.observe(root));
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  } else {
    roots.forEach(mount);
  }

  const flow = roots.find(root => root.dataset.technologyExperience === 'flow');
  if (flow) {
    const showFromHash = () => {
      if (location.hash !== '#' + flow.id) return;
      flow.open = true;
      mount(flow);
    };
    showFromHash();
    window.addEventListener('hashchange', showFromHash, { signal });
    window.addEventListener('popstate', showFromHash, { signal });
    flow.addEventListener('toggle', () => { if (flow.open) mount(flow); }, { signal });
  }

  const alignFragment = () => {
    const target = location.hash === '#infraestructura-modular'
      ? document.getElementById('infraestructura-modular')
      : roots.find(root => location.hash === '#' + root.id);
    if (target) scrollToElement(target, { instant: true });
  };
  window.addEventListener('hashchange', alignFragment, { signal });
  if (location.hash && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
    const initialHash = location.hash;
    window.addEventListener('pageshow', event => {
      if (!event.persisted && location.hash === initialHash) alignFragment();
    }, { once: true, signal });
  }
  window.addEventListener('pagehide', event => { if (!event.persisted) controller.abort(); }, { signal });
}
