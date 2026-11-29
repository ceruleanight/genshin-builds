/**
 * Replaces every native <select> with a trigger button and a menu that reuses
 * the header's `.dropdown-menu` / `.dropdown-link` styling. The native select
 * stays in the DOM (visually hidden) so forms, `.value`, and `change` listeners
 * keep working exactly as before.
 */
const ENHANCED = 'selectEnhanced';
let openInstance: { close: () => void } | null = null;

function enhance(select: HTMLSelectElement) {
  if (select.dataset[ENHANCED] || select.hidden || select.multiple) return;
  select.dataset[ENHANCED] = 'true';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = `select-trigger ${[...select.classList].join(' ')}`;
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  const label = select.getAttribute('aria-label');
  if (label) trigger.setAttribute('aria-label', label);

  const text = document.createElement('span');
  text.className = 'select-trigger-text';
  const chevron = document.createElement('span');
  chevron.className = 'dropdown-chevron';
  chevron.setAttribute('aria-hidden', 'true');
  trigger.append(text, chevron);

  select.classList.add('select-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  select.after(trigger);

  let menu: HTMLDivElement | null = null;

  const selectedOption = () => select.options[select.selectedIndex];

  const refresh = () => {
    const option = selectedOption();
    text.textContent = option?.textContent?.trim() ?? '';
    trigger.disabled = select.disabled;
    if (!menu) return;
    menu.querySelectorAll<HTMLElement>('.dropdown-link').forEach((item) => {
      const active = item.dataset.value === select.value;
      if (active) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
      item.setAttribute('aria-selected', String(active));
    });
  };

  const position = () => {
    if (!menu) return;
    const rect = trigger.getBoundingClientRect();
    const selectorRect =
      select.closest<HTMLElement>('.filter-field')?.getBoundingClientRect() ?? rect;
    const width = Math.max(rect.width, 180);
    menu.style.minWidth = `${width}px`;
    const menuWidth = menu.getBoundingClientRect().width;
    const left = Math.max(
      8,
      Math.min(selectorRect.right - menuWidth, window.innerWidth - menuWidth - 8),
    );
    menu.style.left = `${left}px`;
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const openUp = below < 200 && above > below;
    menu.style.maxHeight = `${Math.max(140, Math.min(360, openUp ? above : below))}px`;
    if (openUp) {
      menu.style.top = '';
      menu.style.bottom = `${window.innerHeight - rect.top + 8}px`;
    } else {
      menu.style.bottom = '';
      menu.style.top = `${rect.bottom + 8}px`;
    }
  };

  const close = (restoreFocus = false) => {
    if (!menu) return;
    menu.remove();
    menu = null;
    trigger.setAttribute('aria-expanded', 'false');
    window.removeEventListener('resize', position);
    window.removeEventListener('scroll', position, true);
    if (openInstance === api) openInstance = null;
    if (restoreFocus) trigger.focus();
  };

  const choose = (value: string) => {
    if (select.value !== value) {
      select.value = value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    refresh();
    close(true);
  };

  const open = () => {
    if (menu || select.disabled) return;
    openInstance?.close();

    menu = document.createElement('div');
    menu.className = 'dropdown-menu select-menu';
    menu.setAttribute('role', 'listbox');

    const addOption = (option: HTMLOptionElement, parent: HTMLElement) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dropdown-link';
      item.setAttribute('role', 'option');
      item.dataset.value = option.value;
      item.disabled = option.disabled;
      item.textContent = option.textContent?.trim() ?? '';
      item.addEventListener('click', () => choose(option.value));
      parent.append(item);
    };

    for (const child of Array.from(select.children)) {
      if (child instanceof HTMLOptGroupElement) {
        const heading = document.createElement('div');
        heading.className = 'select-menu-group';
        heading.textContent = child.label;
        menu.append(heading);
        child.querySelectorAll('option').forEach((o) => addOption(o, menu!));
      } else if (child instanceof HTMLOptionElement) {
        addOption(child, menu);
      }
    }

    document.body.append(menu);
    trigger.setAttribute('aria-expanded', 'true');
    refresh();
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    openInstance = api;

    (menu.querySelector<HTMLElement>('[aria-current]') ??
      menu.querySelector<HTMLElement>('.dropdown-link'))?.focus({ preventScroll: false });
  };

  const api = { close: () => close(false) };

  trigger.addEventListener('click', () => (menu ? close(true) : open()));
  // Clicking the wrapping <label> forwards a click to the hidden select.
  select.addEventListener('click', () => (menu ? close() : open()));
  select.addEventListener('change', refresh);

  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!menu) return;
    const target = event.target as Node;
    if (!menu.contains(target) && !trigger.contains(target)) close();
  });

  document.addEventListener('keydown', (event) => {
    if (!menu) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      close(true);
      return;
    }
    const items = [...menu.querySelectorAll<HTMLButtonElement>('.dropdown-link:not(:disabled)')];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus();
    if (event.key === 'ArrowDown') { event.preventDefault(); focusAt(index + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); focusAt(index - 1); }
    else if (event.key === 'Home') { event.preventDefault(); focusAt(0); }
    else if (event.key === 'End') { event.preventDefault(); focusAt(items.length - 1); }
    else if (event.key === 'Tab') close();
  }, true);

  // Keep the label in sync when scripts set `.value` / `.selectedIndex`.
  for (const prop of ['value', 'selectedIndex'] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    if (!descriptor?.set || !descriptor.get) continue;
    Object.defineProperty(select, prop, {
      configurable: true,
      get: () => descriptor.get!.call(select),
      set: (v) => { descriptor.set!.call(select, v); refresh(); },
    });
  }
  new MutationObserver(refresh).observe(select, { childList: true, subtree: true, attributes: true });
  select.form?.addEventListener('reset', () => setTimeout(refresh));

  refresh();
}

function enhanceAll(root: ParentNode = document) {
  root.querySelectorAll<HTMLSelectElement>('select').forEach(enhance);
}

enhanceAll();
new MutationObserver((records) => {
  for (const record of records) {
    record.addedNodes.forEach((node) => {
      if (node instanceof HTMLSelectElement) enhance(node);
      else if (node instanceof Element) enhanceAll(node);
    });
  }
}).observe(document.body, { childList: true, subtree: true });
