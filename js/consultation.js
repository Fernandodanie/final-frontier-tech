import { BRAND_KEY, readBrand } from './brand.js';
import { findCommercialService } from './commercial-services.js';
import {
  CONSULTATION_BUDGETS,
  CONSULTATION_NEEDS,
  CONSULTATION_TIMELINES,
  CONTACT_CHANNELS,
  PROJECT_STAGES,
  buildConsultationSummary,
  createDemoReferenceCode,
  findConsultationNeed,
} from './consultation-data.js';
import { contactEmail } from './contact-channels.js';
import { landingMotionQuality } from './motion-quality.js';
import { findPortfolioProject } from './portfolio-data.js';

let animePromise;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function initSmartConsultation(scrollToElement) {
  const form = document.querySelector('#contact-form');
  if (!form) return null;
  form.classList.add('consult-enhanced');

  const result = document.querySelector('#contact-result');
  const text = document.querySelector('#contact-text');
  const send = document.querySelector('#send-contact');
  const status = document.querySelector('#contact-status');
  const note = document.querySelector('#contact-note');
  const copyBtn = document.querySelector('#copy-contact');
  const simulateBtn = document.querySelector('#simulate-contact');
  const downloadBtn = document.querySelector('#download-contact');
  const serviceField = form.elements.servicio;
  const stageField = form.elements.estado;
  const timelineField = form.elements.plazo;
  const budgetField = form.elements.presupuesto;
  const channelField = form.elements.canal;
  const contextBanner = form.querySelector('[data-consultation-context]');
  const needGrid = form.querySelector('[data-consultation-needs]');
  const stageGrid = form.querySelector('[data-consultation-stages]');
  const stepTabs = [...form.querySelectorAll('[data-consultation-step-tab]')];
  const stepPanels = [...form.querySelectorAll('[data-consultation-step]')];
  const reviewList = form.querySelector('[data-consultation-review]');

  const quality = landingMotionQuality();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let currentStep = 1;
  let referenceLabel = '';
  let stepAnimation = null;
  let demoTimer = 0;
  const simulateDefaultLabel = simulateBtn?.textContent ?? 'Simular envío (Demo)';

  function resetDemoSimulation() {
    if (!demoTimer) return;
    clearTimeout(demoTimer);
    demoTimer = 0;
    if (simulateBtn) {
      simulateBtn.disabled = false;
      simulateBtn.textContent = simulateDefaultLabel;
    }
  }

  const needButtons = new Map();
  if (needGrid) {
    const frag = document.createDocumentFragment();
    for (const need of CONSULTATION_NEEDS) {
      const btn = el('button', 'consult-choice');
      btn.type = 'button';
      btn.dataset.needId = need.id;
      btn.setAttribute('aria-pressed', String(serviceField.value === need.id));
      btn.append(
        el('strong', 'consult-choice__title', need.label),
        el('span', 'consult-choice__hint', need.hint),
      );
      btn.addEventListener('click', () => {
        setService(need.id, { userInitiated: true });
      });
      needButtons.set(need.id, btn);
      frag.append(btn);
    }
    needGrid.replaceChildren(frag);
  }

  const stageButtons = new Map();
  if (stageGrid) {
    const frag = document.createDocumentFragment();
    for (const stage of PROJECT_STAGES) {
      const btn = el('button', 'consult-chip', stage.label);
      btn.type = 'button';
      btn.dataset.stageId = stage.id;
      btn.setAttribute('aria-pressed', String(stageField?.value === stage.id));
      btn.addEventListener('click', () => {
        setStage(stage.id);
      });
      stageButtons.set(stage.id, btn);
      frag.append(btn);
    }
    stageGrid.replaceChildren(frag);
  }

  function populateSelect(select, items) {
    if (!select || select.options.length > 0) return;
    for (const item of items) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.label;
      select.append(option);
    }
  }
  populateSelect(timelineField, CONSULTATION_TIMELINES);
  populateSelect(budgetField, CONSULTATION_BUDGETS);
  populateSelect(channelField, CONTACT_CHANNELS);

  function syncNeedSelection() {
    for (const [id, btn] of needButtons) {
      btn.setAttribute('aria-pressed', String(serviceField.value === id));
    }
  }

  function setService(id, { userInitiated = false, originContext = '' } = {}) {
    if (!findConsultationNeed(id)) return;
    serviceField.value = id;
    if (userInitiated) serviceField.dataset.changed = '';
    syncNeedSelection();
    if (originContext) {
      referenceLabel = originContext;
      renderContextBanner(originContext);
    }
  }

  function setStage(id) {
    if (stageField) stageField.value = id;
    for (const [stageId, btn] of stageButtons) {
      btn.setAttribute('aria-pressed', String(stageId === id));
    }
  }

  function renderContextBanner(label) {
    if (!contextBanner) return;
    if (!label) {
      contextBanner.hidden = true;
      contextBanner.textContent = '';
      return;
    }
    contextBanner.hidden = false;
    contextBanner.textContent = `Preseleccionado desde ${label} · Puedes cambiar el servicio en cualquier momento.`;
  }

  async function animateStep(panel) {
    stepAnimation?.revert?.();
    stepAnimation = null;
    if (!panel || reduced.matches || quality.level === 'reduced') return;
    try {
      animePromise ??= import('../vendor/animejs/anime.esm.min.js');
      const { createTimeline } = await animePromise;
      if (reduced.matches || quality.level === 'reduced') return;
      const timeline = createTimeline({ autoplay: false });
      timeline.add(panel, { y: [8, 0], opacity: [0.78, 1], duration: 190, ease: 'outCubic' }, 0);
      timeline.play();
      stepAnimation = timeline;
    } catch { /* Instant step switch remains active. */ }
  }

  function goToStep(step, { animate = true, focus = false } = {}) {
    resetDemoSimulation();
    const next = Math.max(1, Math.min(3, step));
    currentStep = next;
    form.dataset.consultationStep = String(next);
    let activePanel = null;
    for (const panel of stepPanels) {
      const match = Number(panel.dataset.consultationStep) === next;
      panel.hidden = !match;
      if (match) activePanel = panel;
    }
    for (const tab of stepTabs) {
      const tabStep = Number(tab.dataset.consultationStepTab);
      const active = tabStep === next;
      tab.setAttribute('aria-current', active ? 'step' : 'false');
      tab.toggleAttribute('data-completed', tabStep < next);
    }
    if (next === 3) renderReviewChips();
    if (animate && activePanel) animateStep(activePanel);
    if (focus && activePanel) {
      const firstInteractive = activePanel.querySelector('input, textarea, select, button:not([hidden])');
      firstInteractive?.focus({ preventScroll: true });
    }
  }

  function collectData() {
    const fields = new FormData(form);
    return {
      nombre: String(fields.get('nombre') ?? '').trim(),
      correo: String(fields.get('correo') ?? '').trim(),
      servicio: String(serviceField.value || 'software'),
      estado: String(stageField?.value ?? ''),
      plazo: String(timelineField?.value ?? 'por-definir'),
      presupuesto: String(budgetField?.value ?? 'por-definir'),
      canal: String(channelField?.value ?? 'correo'),
      mensaje: String(fields.get('mensaje') ?? '').trim(),
      referencia: referenceLabel,
    };
  }

  function renderReviewChips() {
    if (!reviewList) return;
    const data = collectData();
    const serviceLabel = findConsultationNeed(data.servicio)?.label ?? serviceField.selectedOptions[0]?.textContent ?? '';
    const stageLabel = PROJECT_STAGES.find(item => item.id === data.estado)?.label ?? 'Por definir';
    const timelineLabel = CONSULTATION_TIMELINES.find(item => item.id === data.plazo)?.label ?? 'Por definir';
    const budgetLabel = CONSULTATION_BUDGETS.find(item => item.id === data.presupuesto)?.label ?? 'Por definir';
    const channelLabel = CONTACT_CHANNELS.find(item => item.id === data.canal)?.label ?? 'Correo electrónico';

    const pairs = [
      ['Necesidad', serviceLabel],
      ['Estado', stageLabel],
      ['Plazo', timelineLabel],
      ['Presupuesto', budgetLabel],
      ['Canal preferido', channelLabel],
    ];
    const frag = document.createDocumentFragment();
    for (const [term, value] of pairs) {
      const row = el('div', 'consult-review__item');
      row.append(el('dt', '', term), el('dd', '', value));
      frag.append(row);
    }
    reviewList.replaceChildren(frag);
  }

  function syncContact() {
    const email = contactEmail(readBrand().email);
    note.textContent = email
      ? 'Prepara tu consulta guiada, revísala y ábrela en tu aplicación de correo.'
      : 'Prepara tu consulta guiada y copia el resumen. El canal de envío directo todavía está por confirmar.';
    send.hidden = result.hidden || !email;
    if (send.hidden) send.removeAttribute('href');
    else {
      const recipient = encodeURIComponent(email).replace('%40', '@');
      send.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent('Consulta de proyecto · FFT') + '&body=' + encodeURIComponent(text.textContent);
    }
  }

  function prepareSummary({ requireDetails = true } = {}) {
    const data = collectData();
    if (requireDetails && (!data.nombre || !data.mensaje)) {
      goToStep(2, { animate: false });
      const field = form.elements[data.nombre ? 'mensaje' : 'nombre'];
      field.setCustomValidity('Completa este campo para preparar tu consulta.');
      field.reportValidity();
      return false;
    }
    if (requireDetails && data.correo && !form.elements.correo.checkValidity()) {
      goToStep(2, { animate: false });
      form.elements.correo.reportValidity();
      return false;
    }
    text.textContent = buildConsultationSummary(data);
    result.hidden = false;
    renderReviewChips();
    goToStep(3, { animate: true });
    status.textContent = 'Consulta preparada. Todavía no se ha enviado; puedes copiar el resumen o editar tus datos.';
    syncContact();
    return true;
  }

  function applyQueryContext(searchParams = new URLSearchParams(location.search)) {
    const requestedService = findCommercialService(searchParams.get('servicio'));
    const requestedLab = searchParams.get('lab');
    const requestedProject = findPortfolioProject(searchParams.get('proyecto'));

    if (requestedService && location.hash === '#contacto') {
      const originLabel = requestedProject
        ? `caso de estudio «${requestedProject.title}»`
        : requestedService.name;
      setService(requestedService.id, { originContext: originLabel });
    } else if (requestedLab && location.hash === '#contacto') {
      import('./lab-catalog.js').then(({ findLab }) => {
        const lab = findLab(requestedLab);
        if (!lab || location.hash !== '#contacto' || new URLSearchParams(location.search).get('lab') !== requestedLab) return;
        if (!serviceField.hasAttribute('data-changed')) {
          setService(lab.service, { originContext: lab.title });
        }
        const message = form.elements.mensaje;
        if (searchParams.get('resumen') === '1' && !message.value) message.value = lab.summary + '\n\n';
      }).catch(() => { /* Standard form remains available. */ });
    }
  }

  serviceField.addEventListener('change', () => {
    serviceField.dataset.changed = '';
    syncNeedSelection();
  });

  for (const tab of stepTabs) {
    tab.addEventListener('click', () => {
      const target = Number(tab.dataset.consultationStepTab);
      if (target === 3) {
        prepareSummary({ requireDetails: true });
      } else {
        goToStep(target, { focus: true });
      }
    });
  }

  form.addEventListener('click', event => {
    const nextBtn = event.target.closest('[data-consultation-next]');
    if (nextBtn) {
      const target = Number(nextBtn.dataset.consultationNext);
      if (target === 3) prepareSummary({ requireDetails: true });
      else goToStep(target, { focus: true });
      return;
    }
    const prevBtn = event.target.closest('[data-consultation-prev]');
    if (prevBtn) {
      goToStep(Number(prevBtn.dataset.consultationPrev), { focus: true });
    }
  });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hash !== '#contacto' || link.target === '_blank' || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const destination = new URL(link.href);
    if (destination.origin !== location.origin || !['/', '/index.html'].includes(destination.pathname)) return;
    const service = findCommercialService(destination.searchParams.get('servicio'));
    if (!service) return;

    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.delete('lab');
    url.searchParams.delete('resumen');
    url.searchParams.delete('proyecto');
    url.searchParams.set('servicio', service.id);
    url.hash = 'contacto';
    if (url.href !== location.href) history.pushState(null, '', url);
    setService(service.id, { originContext: service.name });
    goToStep(1, { animate: false });
    status.textContent = 'Servicio seleccionado. Continúa los pasos para preparar tu consulta.';
    const contact = document.getElementById('contacto');
    scrollToElement(contact);
    if (event.detail === 0) {
      const heading = contact.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  });

  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(location.search);
    const service = findCommercialService(params.get('servicio'));
    if (service && location.hash === '#contacto') setService(service.id);
  });

  form.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    prepareSummary({ requireDetails: true });
  });

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = 'Consulta copiada. Recuerda enviarla por tu canal preferido; todavía no se ha enviado automáticamente.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Selecciona y copia el texto manualmente. La consulta todavía no se ha enviado.';
    }
  });

  // shortcut: demo submission lives only in sessionStorage; replace with POST /api/consultations when backend exists
  simulateBtn?.addEventListener('click', () => {
    if (!text.textContent.trim() || simulateBtn.disabled) return;
    simulateBtn.disabled = true;
    simulateBtn.textContent = 'Simulando envío…';
    status.textContent = 'Registrando solicitud de prueba en el navegador…';
    const complete = () => {
      demoTimer = 0;
      const code = createDemoReferenceCode();
      try {
        const parsed = JSON.parse(sessionStorage.getItem('fft_demo_consultations_v1') || '[]');
        const stored = Array.isArray(parsed) ? parsed : [];
        stored.push({ code, at: new Date().toISOString(), summary: text.textContent });
        sessionStorage.setItem('fft_demo_consultations_v1', JSON.stringify(stored.slice(-10)));
      } catch { /* Private browsing may disable sessionStorage. */ }
      simulateBtn.disabled = false;
      simulateBtn.textContent = simulateDefaultLabel;
      status.textContent = `Envío simulado en modo prototipo · Código ${code}. (No se envió ningún correo real; puedes copiar o descargar el resumen).`;
    };
    resetDemoSimulation();
    if (reduced.matches) complete();
    else {
      simulateBtn.disabled = true;
      simulateBtn.textContent = 'Simulando envío…';
      demoTimer = setTimeout(complete, 420);
    }
  });

  downloadBtn?.addEventListener('click', () => {
    if (!text.textContent.trim()) return;
    const blob = new Blob([text.textContent + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'consulta-fft-demo.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Resumen descargado como consulta-fft-demo.txt (modo prototipo).';
  });

  syncNeedSelection();
  setStage(stageField?.value || PROJECT_STAGES[0].id);
  applyQueryContext();
  goToStep(1, { animate: false });
  syncContact();
  window.addEventListener('storage', event => { if (event.key === BRAND_KEY || event.key === null) syncContact(); });
  window.addEventListener('pageshow', event => { if (event.persisted) syncContact(); });

  return { goToStep, setService };
}
