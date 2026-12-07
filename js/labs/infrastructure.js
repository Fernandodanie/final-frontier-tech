import { INFRA_DEFAULTS, simulateInfrastructure } from './infrastructure-data.js';

function diagram(nodes) {
  const servers = Array.from({ length: nodes }, (_, index) => {
    const x = 355 + (index % 3) * 82;
    const y = nodes <= 3 ? 101 : 62 + Math.floor(index / 3) * 84;
    return { x, y, index };
  });
  const paths = servers.map(({ x, y, index }) =>
    `<path data-route="${index}" d="M302 132h${18 + (index % 3) * 5}V${y + 26}H${x}m74 0H600v${132 - y - 26}h18"/>`).join('');
  const racks = servers.map(({ x, y, index }) =>
    `<g data-rack="${index}" transform="translate(${x} ${y})"><rect width="74" height="52"/><path d="M10 17h54M10 34h54"/>
      <circle cx="14" cy="10" r="2.5"/><text x="9" y="47">N${index + 1}</text><text class="rack-value" x="64" y="29" text-anchor="end"></text></g>`).join('');
  return `<svg viewBox="0 0 735 260" aria-hidden="true">
    <defs><pattern id="infra-grid-lab" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0v18" fill="none" stroke="#6da8ac" stroke-opacity=".13"/></pattern></defs>
    <rect width="735" height="260" fill="url(#infra-grid-lab)"/>
    <g class="infra-bus"><path d="M95 132h39m115 0h53"/>${paths}</g>
    <g class="infra-edge" transform="translate(20 104)"><rect width="75" height="55"/><path d="M24 24h28m-28 9h28m-28 9h18"/><text x="37" y="-10" text-anchor="middle">Usuarios</text></g>
    <g class="infra-edge" transform="translate(134 104)"><rect width="115" height="55"/><path d="M52 16l10 4v8q0 10-10 13-10-3-10-13v-8z"/><text x="57" y="-10" text-anchor="middle">Seguridad</text></g>
    <g class="infra-distributor" transform="translate(257 112)"><path d="M22 0 44 20 22 40 0 20z"/><text x="22" y="59" text-anchor="middle">Reparto</text></g>
    <g class="infra-edge" transform="translate(618 104)"><rect width="91" height="55"/><path d="M26 21q20-12 39 0v20q-19 13-39 0Zm0 0q20 13 39 0m-39 10q20 13 39 0"/><text x="45" y="-10" text-anchor="middle">Datos</text></g>
    ${racks}<text x="468" y="236" text-anchor="middle">Nodos de aplicación</text>
  </svg>`;
}

export function mount(root, { signal, announce }) {
  root.innerHTML = `
    <header class="work-heading"><div><p class="work-label">Red conceptual</p><h2>Distribución de carga</h2></div>
      <span class="lab-tag">Por intervalo</span></header>
    <div class="infra-metrics">
      <div class="metric"><output data-processed></output><span>Procesadas</span></div>
      <div class="metric"><output data-pending></output><span>En cola</span></div>
      <div class="metric"><output data-free></output><span>Capacidad libre</span></div>
    </div>
    <figure class="infra-diagram"><div data-topology></div><figcaption>Usuarios → seguridad → distribuidor → nodos de aplicación → datos</figcaption></figure>
    <div class="infra-controls">
      <label class="lab-field">Solicitudes <output data-value="requests"></output><input data-field="requests" type="range" min="0" max="360" step="1"></label>
      <label class="lab-field">Servidores <output data-value="nodes"></output><input data-field="nodes" type="range" min="1" max="6"></label>
      <label class="lab-field">Capacidad por nodo <output data-value="capacity"></output><input data-field="capacity" type="range" min="10" max="100" step="5"></label>
      <label class="lab-field">Estrategia<select data-field="strategy"><option value="uniforme">Uniforme</option><option value="prioridad">Por prioridad de nodo</option></select></label>
    </div>
    <div class="infra-node-head"><h3>Nodos de aplicación</h3><div><button class="lab-button" type="button" data-fail>Simular fallo</button><button class="lab-button" type="button" data-restore>Recuperar nodos</button></div></div>
    <ul class="infra-node-list"></ul>
    <p class="work-foot">Modelo hipotético de un intervalo, sin cifras de rendimiento real.</p>`;
  const $ = selector => root.querySelector(selector);
  const controls = [...root.querySelectorAll('[data-field]')];
  let parameters = { ...INFRA_DEFAULTS };
  const offline = new Set();
  let count = 0;
  let result;
  let nodeButtons = [];
  let diagramNodes = [];
  let paths = [];

  function rebuild() {
    $('[data-topology]').innerHTML = diagram(parameters.nodes);
    diagramNodes = [...root.querySelectorAll('[data-rack]')];
    paths = [...root.querySelectorAll('[data-route]')];
    const list = $('.infra-node-list');
    list.replaceChildren();
    nodeButtons = Array.from({ length: parameters.nodes }, (_, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.node = index;
      button.innerHTML = `<strong>Nodo ${index + 1}</strong><span></span><meter min="0"></meter>`;
      const meter = button.querySelector('meter');
      meter.setAttribute('aria-hidden', 'true');
      item.append(button);
      list.append(item);
      return button;
    });
    count = parameters.nodes;
  }

  function render() {
    for (const control of controls) {
      const value = parameters[control.dataset.field];
      control.value = value;
      const output = $('[data-value="' + control.dataset.field + '"]');
      if (output) output.textContent = value;
    }
    result = simulateInfrastructure({ ...parameters, offline });
    if (parameters.nodes !== count) rebuild();
    for (const key of ['processed','pending','free']) $('[data-' + key + ']').textContent = result[key];
    for (const node of result.fleet) {
      const button = nodeButtons[node.index];
      const label = node.online ? 'Activo · ' + node.load + ' de ' + parameters.capacity : 'Fuera de servicio · 0';
      button.querySelector('span').textContent = label;
      button.setAttribute('aria-label', 'Nodo ' + (node.index + 1) + ', ' + label + '. Cambiar disponibilidad.');
      button.setAttribute('aria-pressed', String(node.online));
      const meter = button.querySelector('meter');
      meter.max = parameters.capacity;
      meter.value = node.load;
      diagramNodes[node.index].dataset.online = String(node.online);
      diagramNodes[node.index].querySelector('.rack-value').textContent = node.online ? node.load : '×';
      paths[node.index].dataset.flow = node.online && node.load ? 'active' : 'idle';
    }
    $('[data-fail]').disabled = !result.fleet.some(node => node.online);
    $('[data-restore]').disabled = !offline.size;
  }

  root.addEventListener('input', event => {
    const control = event.target;
    const field = control.dataset.field;
    if (!field) return;
    parameters[field] = field === 'strategy' ? control.value : Number(control.value);
    if (field === 'nodes') for (const index of offline) if (index >= parameters.nodes) offline.delete(index);
    render();
  }, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-fail')) {
      const server = result.fleet.filter(node => node.online).sort((a, b) => b.load - a.load)[0];
      if (!server) return;
      offline.add(server.index);
    } else if (button.hasAttribute('data-restore')) {
      offline.clear();
    } else if (button.hasAttribute('data-node')) {
      const index = Number(button.dataset.node);
      if (!offline.delete(index)) offline.add(index);
    } else return;
    render();
    announce('Reparto actualizado. ' + result.processed + ' procesadas y ' + result.pending + ' en cola.');
  }, { signal });
  render();
  return {
    reset() {
      parameters = { ...INFRA_DEFAULTS };
      offline.clear();
      render();
    },
  };
}
