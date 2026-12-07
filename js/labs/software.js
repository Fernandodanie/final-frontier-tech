import { PRIORITIES, STATUSES, initialRecords, selectRecords, summarizeRecords, validateRecord } from './software-data.js';

const options = values => values.map(value => '<option>' + value + '</option>').join('');
const [statuses, priorities] = [STATUSES, PRIORITIES].map(options);

export function mount(root, { signal, announce }) {
  root.innerHTML = `
    <header class="work-heading"><div><p class="work-label">Mesa de operaciones</p><h2>Solicitudes internas</h2></div>
      <button class="lab-button lab-primary" type="button" data-action="new">+ Nueva solicitud</button></header>
    <div class="software-metrics">
      <div class="metric metric-total"><output data-total>0</output><span>Solicitudes</span></div>
      <div class="software-breakdown">
        <div class="software-segments" aria-hidden="true"><i></i><i></i><i></i></div>
        <dl>${STATUSES.map((status, index) => `<div><dt>${status}</dt><dd data-count="${index}">0</dd></div>`).join('')}</dl>
      </div>
      <div class="metric metric-rate"><output data-rate>0 %</output><span>Resueltas</span></div>
    </div>
    <div class="lab-filters">
      <label class="lab-field filter-search">Buscar<input data-search type="search" placeholder="Título o código" maxlength="80"></label>
      <label class="lab-field">Estado<select data-status><option value="">Todos</option>${statuses}</select></label>
      <label class="lab-field">Prioridad<select data-priority><option value="">Todas</option>${priorities}</select></label>
    </div>
    <table class="software-table" role="table">
      <caption class="lab-sr">Solicitudes de demostración</caption>
      <thead role="rowgroup"><tr role="row">${[['id','Código'],['title','Título'],['status','Estado'],['priority','Prioridad']]
        .map(([key,label]) => `<th role="columnheader" scope="col" data-column="${key}"><button type="button" data-sort="${key}">${label}<span aria-hidden="true">↕</span></button></th>`).join('')}
        <th role="columnheader" scope="col">Acciones</th></tr></thead><tbody role="rowgroup"></tbody>
    </table>
    <p class="lab-empty" data-empty hidden></p>
    <div class="work-foot"><span data-visible></span><span>Datos ficticios · Cambios en esta visita</span></div>
    <dialog class="lab-dialog" data-editor aria-labelledby="software-editor-title">
      <form>
        <h3 id="software-editor-title"></h3>
        <label class="lab-field">Título<input name="title" required minlength="3" maxlength="80" autofocus></label>
        <div class="lab-form-row">
          <label class="lab-field">Estado<select name="status">${statuses}</select></label>
          <label class="lab-field">Prioridad<select name="priority">${priorities}</select></label>
        </div>
        <p class="lab-inline-error" role="alert"></p>
        <div class="lab-dialog-actions"><button class="lab-button" type="button" data-action="cancel">Cancelar</button><button class="lab-button lab-primary">Guardar solicitud</button></div>
      </form>
    </dialog>
    <dialog class="lab-dialog" data-remove-dialog aria-labelledby="software-remove-title">
      <h3 id="software-remove-title">Eliminar solicitud</h3><p data-remove-name></p>
      <div class="lab-dialog-actions"><button class="lab-button" type="button" data-action="cancel" autofocus>Cancelar</button><button class="lab-button lab-danger" type="button" data-action="confirm-remove">Eliminar</button></div>
    </dialog>`;
  const $ = selector => root.querySelector(selector);
  const body = $('tbody');
  const editor = $('[data-editor]');
  const confirmation = $('[data-remove-dialog]');
  const form = editor.querySelector('form');
  const empty = $('[data-empty]');
  let records = initialRecords();
  let sequence = records.length;
  let editedId = null;
  let removalId = null;
  let sort = 'id';
  let descending = false;

  function row(record) {
    const tr = document.createElement('tr');
    tr.setAttribute('role', 'row');
    for (const [key, label] of [['id','Código'],['title','Título'],['status','Estado'],['priority','Prioridad']]) {
      const cell = tr.insertCell();
      cell.setAttribute('role', 'cell');
      cell.dataset.label = label;
      cell.dataset.field = key;
      if (key === 'status') cell.dataset.state = String(STATUSES.indexOf(record.status));
      cell.textContent = record[key];
    }
    const actions = tr.insertCell();
    actions.setAttribute('role', 'cell');
    actions.className = 'software-actions';
    for (const [operation, label] of [['edit','Editar'],['remove','Eliminar']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.action = operation;
      button.dataset.record = record.id;
      button.textContent = label;
      button.setAttribute('aria-label', label + ' ' + record.id);
      actions.append(button);
    }
    return tr;
  }

  function render() {
    const stats = summarizeRecords(records);
    $('[data-total]').textContent = stats.total;
    $('[data-rate]').textContent = stats.resolvedPercent + ' %';
    for (const [index, status] of STATUSES.entries()) {
      const count = stats.statuses[status];
      $('[data-count="' + index + '"]').textContent = count;
      $('.software-segments').children[index].style.flexGrow = count;
    }
    const visible = selectRecords(records, {
      search: $('[data-search]').value, status: $('[data-status]').value, priority: $('[data-priority]').value, sort, descending,
    });
    body.replaceChildren(...visible.map(row));
    empty.hidden = visible.length > 0;
    empty.textContent = records.length ? 'Ninguna solicitud coincide con los filtros.' : 'La bandeja está vacía. Crea una solicitud para comenzar.';
    $('[data-visible]').textContent = visible.length + ' de ' + records.length + ' registros';
    for (const heading of root.querySelectorAll('[data-column]')) {
      const selected = heading.dataset.column === sort;
      if (selected) heading.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
      else heading.removeAttribute('aria-sort');
      heading.querySelector('span').textContent = selected ? (descending ? '↓' : '↑') : '↕';
    }
  }

  function edit(record) {
    editedId = record?.id ?? null;
    form.reset();
    form.elements.title.value = record?.title ?? '';
    form.elements.status.value = record?.status ?? STATUSES[0];
    form.elements.priority.value = record?.priority ?? PRIORITIES[1];
    $('#software-editor-title').textContent = record ? 'Editar ' + record.id : 'Nueva solicitud';
    $('.lab-inline-error').textContent = '';
    editor.showModal();
  }

  root.addEventListener('input', event => {
    if (event.target.matches('[data-search]')) render();
  }, { signal });
  root.addEventListener('change', event => {
    if (event.target.matches('[data-status], [data-priority]')) render();
  }, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.sort) {
      descending = sort === button.dataset.sort && !descending;
      sort = button.dataset.sort;
      render();
      return;
    }
    const record = records.find(item => item.id === button.dataset.record);
    switch (button.dataset.action) {
      case 'new': edit(); break;
      case 'edit': if (record) edit(record); break;
      case 'cancel': button.closest('dialog').close(); break;
      case 'remove':
        if (!record) return;
        removalId = record.id;
        $('[data-remove-name]').textContent = 'Se eliminará ' + record.id + ' de la bandeja de demostración.';
        confirmation.showModal();
        break;
      case 'confirm-remove':
        confirmation.close();
        records = records.filter(item => item.id !== removalId);
        render();
        $('[data-action="new"]').focus();
        announce('Solicitud eliminada.');
        break;
    }
  }, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const values = validateRecord(Object.fromEntries(new FormData(form)));
      const id = editedId ?? 'S-' + String(++sequence).padStart(3, '0');
      records = editedId ? records.map(record => record.id === id ? { id, ...values } : record) : [...records, { id, ...values }];
      editor.close();
      render();
      ($('[data-action="edit"][data-record="' + id + '"]') ?? $('[data-action="new"]')).focus();
      announce(editedId ? 'Cambios guardados.' : 'Solicitud creada.');
    } catch (error) {
      $('.lab-inline-error').textContent = error.message;
    }
  }, { signal });
  signal.addEventListener('abort', () => {
    if (editor.open) editor.close();
    if (confirmation.open) confirmation.close();
  }, { once: true });
  render();
  return {
    reset() {
      records = initialRecords();
      sequence = records.length;
      sort = 'id';
      descending = false;
      for (const control of root.querySelectorAll('.lab-filters input, .lab-filters select')) control.value = '';
      render();
    },
  };
}
