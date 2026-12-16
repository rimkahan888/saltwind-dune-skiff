/* keymap.js: lets people change the keyboard shortcuts. Loaded before every other page script, so its capture
   listeners run first: a key the person chose is re-sent as the key the rest of the page listens for, and a default
   key that now belongs to nothing is held back. The Shortcuts sheet becomes the editor: click a key to change it.
   Saved per browser in sw-keys as { defaultKey: chosenKey }. Assigning a key that another action uses swaps the two. */
(function () {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  const SW = (window.SW = window.SW || {});
  const norm = (k) => (k && k.length === 1 ? k.toLowerCase() : k);
  const FIXED = new Set(['Escape', 'Tab', 'Enter', '?', '/', 'Meta', 'Control', 'Alt', 'CapsLock', 'ContextMenu', 'Dead', 'Unidentified', 'Process']);
  const LABEL = { ' ': 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  const label = (k) => LABEL[k] || (k.length === 1 ? k.toUpperCase() : k);
  const fromLabel = (t) => { t = t.trim(); for (const k in LABEL) if (LABEL[k] === t) return k; return t.length === 1 ? t.toLowerCase() : t; };

  let map = {};
  try { const s = JSON.parse(localStorage.getItem('sw-keys') || '{}'); if (s && typeof s === 'object') map = s; } catch (e) { map = {}; }
  let trans = {};
  function rebuild() {
    trans = {};
    const chosen = new Set();
    for (const d in map) if (map[d] !== d) { trans[map[d]] = d; chosen.add(map[d]); }
    for (const d in map) if (map[d] !== d && !chosen.has(d) && !(d in trans)) trans[d] = null;
  }
  rebuild();
  const save = () => { try { localStorage.setItem('sw-keys', JSON.stringify(map)); } catch (e) { /* storage blocked */ } };
  const cur = (d) => (d in map ? map[d] : d);

  let listening = null; /* the button waiting for a key */
  let resending = false;
  function onKey(e) {
    if (resending) return;
    if (listening && e.type === 'keydown') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') { stop(); return; }
      const k = norm(e.key);
      if (FIXED.has(k) || e.metaKey || e.ctrlKey || e.altKey) { say('That key is kept for the page. Pick another.'); return; }
      assign(listening.dataset.def, k); stop(); return;
    }
    if (listening) { e.stopImmediatePropagation(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
    const k = norm(e.key);
    if (!(k in trans)) return;
    e.stopImmediatePropagation();
    const to = trans[k]; if (to === null) return;
    const ev = new KeyboardEvent(e.type, { key: to, code: e.code, bubbles: true, cancelable: true, repeat: e.repeat, shiftKey: to === 'Shift' ? e.type === 'keydown' : e.shiftKey });
    resending = true;
    try { (e.target || window).dispatchEvent(ev); } finally { resending = false; }
    if (ev.defaultPrevented) e.preventDefault();
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);

  function assign(def, k) {
    const old = cur(def);
    if (old === k) return;
    /* the action that held k (by default or by choice) takes this one's old key */
    let other = null;
    for (const b of buttons()) { const d = b.dataset.def; if (d !== def && cur(d) === k) { other = d; break; } }
    map[def] = k; if (other !== null) map[other] = old;
    for (const d in map) if (map[d] === d) delete map[d];
    save(); rebuild(); paint();
    say(other !== null ? 'Swapped: ' + label(k) + ' and ' + label(old) : 'Key changed to ' + label(k));
  }
  function say(t) { if (SW.ui && SW.ui.toast) SW.ui.toast(t); }

  /* ---------- editor, in the Shortcuts sheet ---------- */
  let sheet = null;
  const buttons = () => (sheet ? Array.from(sheet.querySelectorAll('button.kb')) : []);
  function paint() {
    for (const b of buttons()) {
      const k = cur(b.dataset.def), kb = b.querySelector('kbd');
      kb.textContent = b === listening ? '…' : label(k);
      b.classList.toggle('changed', k !== b.dataset.def);
      b.setAttribute('aria-label', (b.dataset.name || 'Shortcut') + ': ' + label(k) + '. Change key');
    }
    const r = document.getElementById('keysReset'); if (r) r.hidden = !Object.keys(map).length;
  }
  function stop() { if (listening) listening.classList.remove('listen'); listening = null; paint(); }
  function build() {
    sheet = document.querySelector('#keys .keys'); if (!sheet) return;
    for (const row of sheet.children) {
      const name = Array.from(row.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
      for (const kb of Array.from(row.querySelectorAll('kbd'))) {
        const d = fromLabel(kb.textContent); if (FIXED.has(d)) continue;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'kb'; b.dataset.def = d;
        b.dataset.name = name + (row.querySelectorAll('kbd').length > 1 ? ' (' + label(d) + ')' : '');
        kb.replaceWith(b); b.appendChild(kb);
        b.addEventListener('click', () => { if (listening === b) { stop(); return; } stop(); listening = b; b.classList.add('listen'); paint(); });
      }
    }
    const p = document.querySelector('#keys .keys + p');
    if (p) {
      const tip = document.createElement('p'); tip.className = 'keys-tip';
      tip.innerHTML = 'Click a key to change it, then press the new one (Esc to cancel). <button type="button" class="btn" id="keysReset" hidden>Reset keys</button>';
      p.after(tip);
      tip.querySelector('#keysReset').addEventListener('click', () => { map = {}; save(); rebuild(); stop(); say('Keys back to the defaults'); });
    }
    /* stop listening when the sheet closes */
    new MutationObserver(() => { if (document.getElementById('keys').hidden) stop(); }).observe(document.getElementById('keys'), { attributes: true, attributeFilter: ['hidden'] });
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  SW.keys = { label: (d) => label(cur(d)), map: () => Object.assign({}, map) };
})();
