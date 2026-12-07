import { AUTOMATION_STAGES as stages } from './technology-experience-data.js';
import { bindStageButtons, experienceMotion } from './experience-motion.js';

export function initAutomationFlow(root, signal) {
  const title = root.querySelector('[data-flow-title]');
  const description = root.querySelector('[data-flow-description]');
  const record = root.querySelector('[data-flow-record]');
  const status = root.querySelector('[data-flow-status]');
  const indicator = root.querySelector('[data-flow-indicator]');
  const rail = root.querySelector('[data-flow-signal]');
  const packet = root.querySelector('[data-flow-packet]');
  const run = root.querySelector('[data-flow-run]');
  let ticket = 0;
  let running = false;
  const motion = experienceMotion(root, { signal, onSuspend: () => { if (running) stop(); } });

  function setRunning(next) {
    running = next;
    root.toggleAttribute('data-flow-running', next);
    run.textContent = next ? 'Detener recorrido' : 'Ejecutar demostración';
  }

  function stop() {
    ticket++;
    motion.cancel();
    setRunning(false);
  }

  function show(index, announce = false) {
    const stage = stages[index];
    root.dataset.flowStage = stage.id;
    selection.activate(index);
    for (const [position, button] of selection.buttons.entries()) {
      button.toggleAttribute('data-passed', position < index);
    }
    indicator.style.setProperty('--flow-progress', index / (stages.length - 1));
    title.textContent = stage.title;
    description.textContent = stage.description;
    record.textContent = stage.signal;
    if (announce) status.textContent = stage.state;
  }

  function choose(index) {
    stop();
    show(index, true);
    motion.play(timeline => timeline.add(record, { y: [6, 0], opacity: [.65, 1], duration: 240, ease: 'outQuad' }));
  }

  function execute() {
    if (running) {
      stop();
      status.textContent = 'Recorrido detenido.';
      return;
    }
    const version = ++ticket;
    const last = stages.length - 1;
    show(0);
    setRunning(true);
    status.textContent = 'Demostración iniciada.';
    const finish = () => {
      if (ticket !== version) return;
      setRunning(false);
      show(last, true);
    };
    motion.play((timeline, level) => {
      const interval = level === 'high' ? 625 : 480;
      timeline.add(rail, { scaleX: [0, 1], ease: 'linear', duration: interval * last }, 0);
      timeline.add(packet, { x: ['0%', '100%'], ease: 'linear', duration: interval * last }, 0);
      for (let i = 1; i <= last; i++) timeline.call(() => show(i), interval * i);
    }, finish).then(started => { if (!started && running) finish(); });
  }

  const selection = bindStageButtons(root.querySelector('[data-flow-options]'), stages, choose, signal);
  root.addEventListener('toggle', () => { if (!root.open) stop(); }, { signal });
  run.addEventListener('click', execute, { signal });
  show(0);
  root.dataset.experienceReady = '';
}
