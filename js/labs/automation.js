import { SCENARIOS, STEPS, createWorkflow, startStep, finishStep, recoverWorkflow } from './workflow-data.js';

const labels = { pending: 'Pendiente', running: 'Ejecutando', done: 'Completado', error: 'Error', skipped: 'Omitido' };
const phases = { ready: 'Listo para avanzar', running: 'En ejecución', approval: 'Revisión requerida', error: 'Requiere recuperación', complete: 'Flujo finalizado' };

export function mount(root, { signal, announce, quality }) {
  root.innerHTML = `
    <header class="work-heading"><div><p class="work-label">Orquestación local</p><h2>Recorrido de una solicitud</h2></div><span class="lab-tag" data-phase></span></header>
    <div class="workflow-toolbar">
      <label class="lab-field">Escenario<select data-scenario>${Object.entries(SCENARIOS).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select></label>
      <div><button class="lab-button lab-primary" type="button" data-action="run">Ejecutar flujo</button>
        <button class="lab-button" type="button" data-action="step">Paso a paso</button>
        <button class="lab-button" type="button" data-action="pause">Pausar</button></div>
    </div>
    <ol class="workflow-steps">${STEPS.map((step, index) =>
      `<li><span class="workflow-index" aria-hidden="true">0${index + 1}</span><div><strong>${step.name}</strong><small>${step.detail}</small></div><span class="workflow-status"></span></li>`).join('')}</ol>
    <div class="workflow-recovery" hidden><p></p><button class="lab-button lab-primary" type="button" data-action="recover"></button></div>
    <div class="workflow-evidence">
      <section><h3>Datos ficticios</h3><dl data-payload></dl></section>
      <section><h3>Registro de eventos</h3><ol class="workflow-log"></ol><p data-log-empty>El flujo aún no se ha iniciado.</p></section>
    </div>`;
  const $ = selector => root.querySelector(selector);
  const scenario = $('[data-scenario]');
  const run = $('[data-action="run"]');
  const step = $('[data-action="step"]');
  const pause = $('[data-action="pause"]');
  const recovery = $('.workflow-recovery');
  const nodes = [...root.querySelectorAll('.workflow-steps li')];
  let state = createWorkflow();
  let timer = 0;
  let continuous = false;
  let paused = false;

  function render() {
    const phase = paused ? 'En pausa' : phases[state.phase];
    $('[data-phase]').textContent = phase;
    run.textContent = paused ? 'Reanudar' : 'Ejecutar flujo';
    run.disabled = continuous || ['approval','error','complete'].includes(state.phase);
    pause.disabled = !continuous;
    step.disabled = continuous || ['approval','error','complete'].includes(state.phase);
    for (const [index, node] of nodes.entries()) {
      node.dataset.state = state.states[index];
      node.querySelector('.workflow-status').textContent = labels[state.states[index]];
    }
    const needsAction = state.phase === 'error' || state.phase === 'approval';
    recovery.hidden = !needsAction;
    if (needsAction) {
      recovery.querySelector('p').textContent = state.events.at(-1);
      recovery.querySelector('button').textContent = state.phase === 'approval' ? 'Aprobar revisión' : 'Recuperar y reintentar';
    }
    const log = $('.workflow-log');
    log.replaceChildren(...state.events.map(message => {
      const item = document.createElement('li');
      item.textContent = message;
      return item;
    }));
    log.scrollTop = log.scrollHeight;
    $('[data-log-empty]').hidden = state.events.length > 0;
    const data = {
      Código: state.data.codigo, Tipo: state.data.tipo, Prioridad: state.data.prioridad || 'Vacía',
      Registro: state.stored ? 'Guardado en memoria' : 'Pendiente',
      Notificación: state.notified ? 'Generada localmente' : state.states[4] === 'skipped' ? 'Omitida' : 'Pendiente',
    };
    $('[data-payload]').replaceChildren(...Object.entries(data).map(([key, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = key;
      description.textContent = value;
      row.append(term, description);
      return row;
    }));
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    continuous = false;
  }

  function execute() {
    if (state.phase === 'ready') state = startStep(state);
    if (state.phase !== 'running') {
      stop();
      render();
      announce(state.events.at(-1));
      return;
    }
    render();
    if (!continuous) {
      complete();
      return;
    }
    const delay = { high: 460, balanced: 380, reduced: 300 }[quality().tier];
    timer = setTimeout(complete, delay);
  }

  function complete() {
    timer = 0;
    state = finishStep(state);
    if (continuous && state.phase === 'ready') execute();
    else {
      stop();
      render();
      announce(state.events.at(-1));
    }
  }

  function suspend() {
    if (!continuous) return;
    stop();
    paused = true;
    render();
    announce('Flujo pausado.');
  }

  function reset() {
    stop();
    paused = false;
    state = createWorkflow(scenario.value);
    render();
  }

  scenario.addEventListener('change', reset, { signal });
  root.addEventListener('click', event => {
    switch (event.target.closest('button')?.dataset.action) {
      case 'run':
        paused = false;
        continuous = true;
        execute();
        break;
      case 'pause': suspend(); break;
      case 'step':
        paused = false;
        execute();
        break;
      case 'recover':
        state = recoverWorkflow(state);
        execute();
        run.focus();
        break;
    }
  }, { signal });
  signal.addEventListener('abort', stop, { once: true });
  render();
  return { reset, suspend };
}
