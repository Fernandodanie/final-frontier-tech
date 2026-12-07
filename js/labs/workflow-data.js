export const STEPS = Object.freeze([
  { name: 'Recepción', detail: 'Solicitud interna recibida' },
  { name: 'Validación', detail: 'Campos y reglas de entrada' },
  { name: 'Procesamiento', detail: 'Clasificación de la solicitud' },
  { name: 'Almacenamiento', detail: 'Registro en memoria de la demo' },
  { name: 'Notificación', detail: 'Aviso local de resultado' },
  { name: 'Finalización', detail: 'Cierre del flujo' },
].map(Object.freeze));

export const SCENARIOS = Object.freeze({
  auto: 'Automatizado',
  manual: 'Revisión manual',
  invalid: 'Dato incompleto',
  failure: 'Fallo de almacenamiento',
  silent: 'Sin notificación',
});

export function createWorkflow(scenario = 'auto') {
  return {
    scenario, phase: 'ready', cursor: 0, states: STEPS.map(() => 'pending'), events: [],
    data: { codigo: 'FFT-017', tipo: 'Inventario', prioridad: scenario === 'invalid' ? '' : 'Normal' },
    stored: false, notified: false, recovered: false, approved: false,
  };
}

function update(state, phase, stepStatus, event, changes = {}) {
  const states = state.states.map((value, index) => index === state.cursor ? stepStatus : value);
  return { ...state, phase, states, events: [...state.events, event], ...changes };
}

export function startStep(state) {
  if (state.phase !== 'ready') return state;
  if (state.cursor === 1 && state.scenario === 'manual' && !state.approved) {
    return update(state, 'approval', 'pending', 'Validación pendiente de aprobación manual.');
  }
  return update(state, 'running', 'running', STEPS[state.cursor].name + ' en ejecución.');
}

export function finishStep(state) {
  if (state.phase !== 'running') return state;
  if (state.cursor === 1 && !state.data.prioridad) {
    return update(state, 'error', 'error', 'La validación detectó una prioridad vacía.');
  }
  if (state.cursor === 3 && state.scenario === 'failure' && !state.recovered) {
    return update(state, 'error', 'error', 'El almacenamiento simulado falló. El registro sigue pendiente.');
  }
  const skipped = state.cursor === 4 && state.scenario === 'silent';
  const next = state.cursor + 1;
  return update(state, next === STEPS.length ? 'complete' : 'ready', skipped ? 'skipped' : 'done',
    skipped ? 'Notificación omitida por la regla del escenario.' : STEPS[state.cursor].name + ' completada.',
    { cursor: next, stored: state.stored || state.cursor === 3, notified: state.notified || state.cursor === 4 && !skipped });
}

export function recoverWorkflow(state) {
  if (state.phase === 'approval') {
    return update(state, 'ready', 'pending', 'Solicitud aprobada manualmente.', { approved: true });
  }
  if (state.phase !== 'error') return state;
  if (state.cursor === 1) {
    return update(state, 'ready', 'pending', 'Se añadió una prioridad de prueba para revalidar.',
      { data: { ...state.data, prioridad: 'Normal' } });
  }
  return update(state, 'ready', 'pending', 'Almacenamiento simulado disponible para un reintento.', { recovered: true });
}
