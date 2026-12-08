/* ==========================================================================
   Final Frontier Tech — Blue Titanium Design System 1.0
   Optional Standalone Interactive Helpers (Zero dependencies)
   Safe to use alongside HTML, React, Vue, Angular, etc.
   ========================================================================== */

export function initFftTabs(root = document) {
  for (const container of root.querySelectorAll('[data-fft-tabs]')) {
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    const panels = [...container.querySelectorAll('[role="tabpanel"]')];
    const activate = target => {
      for (const tab of tabs) {
        const selected = tab === target;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      const panelId = target.getAttribute('aria-controls');
      for (const panel of panels) panel.hidden = panel.id !== panelId;
    };
    for (const [index, tab] of tabs.entries()) {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', event => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        activate(next);
        next.focus();
      });
    }
  }
}

export function initFftDropdowns(root = document) {
  const closeAll = except => {
    for (const dd of root.querySelectorAll('[data-fft-dropdown]')) {
      if (dd === except) continue;
      const btn = dd.querySelector('[data-fft-dropdown-toggle]');
      const menu = dd.querySelector('[data-fft-dropdown-menu]');
      if (btn && menu) {
        btn.setAttribute('aria-expanded', 'false');
        menu.hidden = true;
      }
    }
  };

  for (const dd of root.querySelectorAll('[data-fft-dropdown]')) {
    const btn = dd.querySelector('[data-fft-dropdown-toggle]');
    const menu = dd.querySelector('[data-fft-dropdown-menu]');
    if (!btn || !menu) continue;
    btn.addEventListener('click', event => {
      event.stopPropagation();
      const willOpen = menu.hidden;
      closeAll(dd);
      menu.hidden = !willOpen;
      btn.setAttribute('aria-expanded', String(willOpen));
    });
    dd.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
  }

  document.addEventListener('click', () => closeAll(null));
}

export function initFftModals(root = document) {
  for (const opener of root.querySelectorAll('[data-fft-modal-open]')) {
    opener.addEventListener('click', () => {
      const dialog = document.getElementById(opener.dataset.fftModalOpen);
      if (!dialog) return;
      dialog._fftOpener = opener;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }
  for (const dialog of root.querySelectorAll('dialog.fft-modal')) {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close('backdrop');
    });
    for (const closer of dialog.querySelectorAll('[data-fft-modal-close]')) {
      closer.addEventListener('click', () => dialog.close('button'));
    }
    dialog.addEventListener('close', () => {
      dialog._fftOpener?.focus?.({ preventScroll: true });
    });
  }
}

export function showFftToast({ title = 'Notificación', message = '', variant = 'info', durationMs = 4000 } = {}) {
  let stack = document.querySelector('.fft-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'fft-toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.append(stack);
  }
  const toast = document.createElement('div');
  toast.className = `fft-toast fft-toast--${variant}`;
  toast.setAttribute('role', 'status');

  const content = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = title;
  content.append(strong);
  if (message) {
    const p = document.createElement('div');
    p.style.color = 'var(--fft-text-secondary)';
    p.style.marginTop = '0.15rem';
    p.textContent = message;
    content.append(p);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'fft-toast__close';
  close.setAttribute('aria-label', 'Cerrar notificación');
  close.textContent = '×';
  close.addEventListener('click', () => toast.remove());

  toast.append(content, close);
  stack.append(toast);

  if (durationMs > 0) {
    setTimeout(() => toast.remove(), durationMs);
  }
  return toast;
}

export function initFftDesignSystem(root = document) {
  initFftTabs(root);
  initFftDropdowns(root);
  initFftModals(root);
}
