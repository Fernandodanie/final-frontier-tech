const MATERIALS = [
  { name: 'Pizarra', description: 'Superficie mate · tonalidad mineral' },
  { name: 'Cobre', description: 'Superficie metálica · tonalidad cálida' },
  { name: 'Caliza', description: 'Superficie porosa · claridad natural' },
];

function sample(replica = false) {
  const control = (name, index) => replica ? `<span>${name}</span>`
    : `<button type="button" data-material="${index}" aria-pressed="false">${name}</button>`;
  return `
    <div class="sample-mast"><b>Materia<span>.</span></b><span>Archivo de superficies</span></div>
    <div class="sample-main">
      <div class="sample-copy">
        <p>Estudio de materiales</p>
        <strong class="sample-title">La forma<br>del tacto.</strong>
        <span data-material-detail>Superficie mate · tonalidad mineral</span>
      </div>
      <div class="sample-art" aria-hidden="true"><i></i><i></i><i></i></div>
    </div>
    <div class="sample-controls">${MATERIALS.map(({ name }, index) => control(name, index)).join('')}</div>`;
}

export function mount(root, { signal, announce }) {
  root.innerHTML = `
    <header class="work-heading"><div><p class="work-label">Prototipo interactivo</p><h2>Muestra editorial</h2></div>
      <span class="lab-tag">Materia · Archivo ficticio</span></header>
    <div class="design-views">
      <div class="design-segment" role="group" aria-label="Modo de comparación">
        <button class="lab-button" type="button" data-mode="wire">Estructura</button>
        <button class="lab-button" type="button" data-mode="compare">Comparar</button>
        <button class="lab-button" type="button" data-mode="final">Final</button>
      </div>
      <div class="design-segment" role="group" aria-label="Tamaño de vista previa">
        <button class="lab-button" type="button" data-device="desktop">Escritorio</button>
        <button class="lab-button" type="button" data-device="tablet">Tablet</button>
        <button class="lab-button" type="button" data-device="mobile">Móvil</button>
      </div>
    </div>
    <div class="design-stage">
      <section class="design-preview" aria-label="Vista previa interactiva">
        <div class="sample sample-live">${sample()}</div>
        <div class="sample sample-wire" aria-hidden="true" inert>${sample(true)}</div>
        <div class="design-divider" aria-hidden="true"></div>
      </section>
    </div>
    <label class="lab-field design-split"><span>Estructura <output data-split-label>40 %</output> / Diseño</span>
      <input data-split type="range" min="0" max="100" value="40"></label>
    <div class="design-settings">
      <label class="lab-field">Paleta<select data-palette><option value="mineral">Mineral</option><option value="terracotta">Terracota</option><option value="deep">Abisal</option></select></label>
      <label class="lab-field">Tipografía<select data-type><option value="serif">Editorial</option><option value="sans">Geométrica</option><option value="mono">Monoespaciada</option></select></label>
      <label class="lab-field">Composición<select data-layout><option value="split">Partida</option><option value="stack">Apilada</option><option value="mirror">Espejada</option></select></label>
      <div class="design-motion">
        <label><input data-animate type="checkbox" checked> Animaciones</label>
        <label><input data-reduce type="checkbox"> Vista de movimiento reducido</label>
      </div>
    </div>`;
  const $ = selector => root.querySelector(selector);
  const preview = $('.design-preview');
  const split = $('[data-split]');
  const palette = $('select[data-palette]');
  const type = $('select[data-type]');
  const layout = $('select[data-layout]');
  const animate = $('input[data-animate]');
  const reduce = $('input[data-reduce]');
  let mode = 'compare';
  let device = 'desktop';
  let material = 0;

  function render() {
    preview.dataset.mode = mode;
    preview.dataset.device = device;
    preview.dataset.material = material;
    preview.dataset.palette = palette.value;
    preview.dataset.type = type.value;
    preview.dataset.layout = layout.value;
    preview.dataset.animate = String(animate.checked && !reduce.checked);
    preview.style.setProperty('--design-split', split.value + '%');
    $('[data-split-label]').textContent = split.value + ' %';
    split.disabled = mode !== 'compare';
    $('.design-split').hidden = mode !== 'compare';
    for (const button of root.querySelectorAll('[data-mode], [data-device], [data-material]')) {
      if (button.closest('.design-preview') && !button.matches('button')) continue;
      const active = button.dataset.mode === mode || button.dataset.device === device || button.dataset.material === String(material);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const detail of root.querySelectorAll('[data-material-detail]')) detail.textContent = MATERIALS[material].description;
  }

  root.addEventListener('input', render, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.mode) mode = button.dataset.mode;
    if (button.dataset.device) device = button.dataset.device;
    if (button.dataset.material) {
      material = Number(button.dataset.material);
      announce('Muestra ' + MATERIALS[material].name + ' seleccionada.');
    }
    render();
  }, { signal });
  render();
  return {
    reset() {
      mode = 'compare';
      device = 'desktop';
      material = 0;
      for (const field of root.querySelectorAll('.design-settings select')) field.selectedIndex = 0;
      reduce.checked = false;
      animate.checked = true;
      split.value = 40;
      render();
    },
  };
}
