function projectSummary(article) {
  const image = article.querySelector('img');
  const action = article.querySelector('.portfolio-card__link');
  return {
    id: article.dataset.project,
    status: article.dataset.projectStatus,
    category: article.dataset.projectCategory,
    title: article.querySelector('h3').textContent,
    description: article.querySelector('[data-project-description]').textContent,
    technologies: [...article.querySelectorAll('[data-project-technology]')].map(item => item.textContent),
    details: article.querySelector('.portfolio-card__details p').textContent,
    image: {
      src: image.getAttribute('src'),
      alt: image.alt,
      width: Number(image.getAttribute('width')),
      height: Number(image.getAttribute('height')),
    },
    action: { href: action.getAttribute('href'), label: action.querySelector('[data-project-action]').textContent },
  };
}

export function readPortfolioCatalog(root) {
  return [...root.querySelectorAll('[data-project]')].map(projectSummary);
}

export function initPortfolio(root) {
  if (!root || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.dataset.projectEntered = '';
      observer.unobserve(entry.target);
    }
  }, { threshold: .16 });
  for (const project of root.querySelectorAll('[data-project]')) observer.observe(project);
  window.addEventListener('pagehide', event => {
    if (!event.persisted) observer.disconnect();
  });
}
