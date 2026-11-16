// Command menu. One input, one list, keyboard first.
let el, input, list, all = [], shown = [], sel = 0, back = null;

function build() {
  el = document.createElement('div');
  el.className = 'pal'; el.hidden = true;
  el.innerHTML = '<div class="pal-box" role="dialog" aria-modal="true" aria-label="Command menu">'
    + '<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="Go to, or do…" autocomplete="off" spellcheck="false">'
    + '<ul class="pal-list" id="pal-list" role="listbox" aria-label="Commands"></ul></div>';
  document.body.append(el);
  input = el.querySelector('input'); list = el.querySelector('ul');
  input.addEventListener('input', () => { sel = 0; draw(); });
  el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
  list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) run(+li.dataset.i); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; mark(); } });
  el.addEventListener('keydown', (e) => {
    const n = Math.max(shown.length, 1);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % n; mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % n; mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    else if (e.key === 'Tab') e.preventDefault(); // one focusable control: keep focus inside
  });
}

function draw() {
  const q = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  shown = all.filter((c) => q.every((w) => (c.label + ' ' + c.hint).toLowerCase().includes(w)));
  list.textContent = '';
  if (!shown.length) {
    const li = document.createElement('li'); li.className = 'pal-empty'; li.setAttribute('role', 'presentation'); li.textContent = 'Nothing matches.'; list.append(li);
  }
  shown.forEach((c, i) => {
    const li = document.createElement('li'); li.id = 'pal-' + i; li.dataset.i = i; li.setAttribute('role', 'option');
    li.append(Object.assign(document.createElement('span'), { textContent: c.label }), Object.assign(document.createElement('small'), { textContent: c.hint }));
    list.append(li);
  });
  mark();
}

function mark() {
  [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(shown.length > 0 && i === sel)));
  if (shown.length) { input.setAttribute('aria-activedescendant', 'pal-' + sel); list.children[sel].scrollIntoView({ block: 'nearest' }); }
  else input.removeAttribute('aria-activedescendant');
}

function run(i) { const c = shown[i]; if (!c) return; close(); c.run(); }

export function close() {
  if (!el || el.hidden) return;
  el.hidden = true;
  if (back && back.focus) back.focus();
}

export function open(commands) {
  if (!el) build();
  if (!el.hidden) return close();
  all = commands; back = document.activeElement; input.value = ''; sel = 0; el.hidden = false;
  draw(); input.focus();
}
