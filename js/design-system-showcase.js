import { initFftDesignSystem, showFftToast } from '../design-system/fft-components.js';

initFftDesignSystem(document);

const liveStatus = document.querySelector('[data-ds-live]');

function announce(message) {
  if (liveStatus) liveStatus.textContent = message;
}

async function copyText(value, label) {
  try {
    await navigator.clipboard.writeText(value);
    announce(`Copiado: ${label}`);
    showFftToast({ title: 'Copiado al portapapeles', message: label, variant: 'success', durationMs: 2600 });
  } catch {
    announce(`Valor listo para copiar manualmente: ${label}`);
    showFftToast({ title: 'Copia manual requerida', message: label, variant: 'info', durationMs: 3200 });
  }
}

document.addEventListener('click', event => {
  const hexBtn = event.target.closest('[data-copy-hex]');
  if (hexBtn) {
    copyText(hexBtn.dataset.copyHex, hexBtn.dataset.copyHex);
    return;
  }

  const snippetBtn = event.target.closest('[data-copy-snippet]');
  if (snippetBtn) {
    const code = document.getElementById(snippetBtn.dataset.copySnippet);
    if (code) copyText(code.textContent.trim(), snippetBtn.dataset.snippetLabel || 'Fragmento de código');
    return;
  }

  const toastBtn = event.target.closest('[data-demo-toast]');
  if (toastBtn) {
    const variant = toastBtn.dataset.demoToast;
    const copy = {
      info: ['Sincronización', 'Los tokens Blue Titanium 1.0 están activos.'],
      success: ['Cambios guardados', 'El registro se actualizó correctamente (demo local).'],
      warning: ['Revisión pendiente', 'Hay dos tareas bloqueadas esperando validación.'],
      error: ['Validación requerida', 'Revisa los campos obligatorios antes de continuar.'],
    }[variant] ?? ['Notificación', 'Ejemplo interactivo del sistema de diseño.'];
    showFftToast({ title: copy[0], message: copy[1], variant, durationMs: 3500 });
    return;
  }

  const loadingBtn = event.target.closest('[data-demo-loading]');
  if (loadingBtn) {
    const isLoading = loadingBtn.classList.toggle('fft-btn--loading');
    loadingBtn.setAttribute('aria-busy', String(isLoading));
    loadingBtn.textContent = isLoading ? 'Procesando…' : 'Simular carga';
    if (isLoading) {
      setTimeout(() => {
        loadingBtn.classList.remove('fft-btn--loading');
        loadingBtn.setAttribute('aria-busy', 'false');
        loadingBtn.textContent = 'Simular carga';
        announce('Simulación de carga finalizada.');
      }, 1500);
    }
    return;
  }

  const progressBtn = event.target.closest('[data-demo-progress]');
  if (progressBtn) {
    const bar = document.querySelector('[data-demo-progress-bar]');
    const readout = document.querySelector('[data-demo-progress-value]');
    if (!bar || !readout) return;
    const next = Number(progressBtn.dataset.demoProgress);
    bar.style.width = next + '%';
    bar.parentElement?.setAttribute('aria-valuenow', String(next));
    readout.textContent = next + '%';
    announce(`Progreso actualizado a ${next}%.`);
    return;
  }

  const motionBtn = event.target.closest('[data-demo-motion]');
  if (motionBtn) {
    const track = document.querySelector('[data-motion-track]');
    if (!track) return;
    const moved = track.dataset.moved === 'true';
    track.dataset.moved = String(!moved);
    announce(moved ? 'Animación reiniciada.' : 'Transición estándar aplicada.');
  }
});

// Active TOC highlight
const tocLinks = new Map([...document.querySelectorAll('.ds-toc a[href^="#"]')].map(a => [a.getAttribute('href').slice(1), a]));
if (tocLinks.size && 'IntersectionObserver' in window) {
  const setCurrent = id => {
    for (const [key, link] of tocLinks) {
      if (key === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible[0]?.target?.id) setCurrent(visible[0].target.id);
  }, { rootMargin: '-12% 0px -70% 0px', threshold: 0 });
  for (const id of tocLinks.keys()) {
    const sec = document.getElementById(id);
    if (sec) observer.observe(sec);
  }
}
