/* play.js: small games on top of the scene.
   - 60-second challenge: arms the weapons and counts the target drones brought down in a minute; the best score is
     kept in this browser.
   - A one-time hint the first time the ship cruises: the arrow keys steer and climb, Shift boosts.
   - Stores: the loadout menu in the weapons panel (Strike, Patrol, Ferry, Clean), also on the ; key. */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, $ = (s) => document.querySelector(s);
  if (!api) return;
  const toast = (m) => SW.ui && SW.ui.toast && SW.ui.toast(m);

  /* ---------- the challenge ---------- */
  const btn = $('#wChal'), bestEl = $('#wBest');
  let best = 0; try { best = +localStorage.getItem('sw-best') || 0; } catch (e) { /* storage blocked */ }
  if (bestEl) bestEl.textContent = best;
  let run = null, timer = 0;
  const kills = () => (api.targets ? api.targets.kills : 0);
  function label() {
    if (!btn) return;
    if (!run) { btn.textContent = '60-second challenge'; btn.setAttribute('aria-pressed', 'false'); return; }
    const left = Math.max(0, Math.ceil(run.end - performance.now() / 1000)), n = kills() - run.k0;
    btn.textContent = '0:' + String(left).padStart(2, '0') + ' · ' + n + (n === 1 ? ' hit' : ' hits'); btn.setAttribute('aria-pressed', 'true');
  }
  function finish(cancelled) {
    if (!run) return; const n = kills() - run.k0; run = null; clearInterval(timer); label();
    if (cancelled) { toast('Challenge stopped'); return; }
    if (n > best) { best = n; try { localStorage.setItem('sw-best', String(best)); } catch (e) { /* storage blocked */ } if (bestEl) bestEl.textContent = best; toast('Time! ' + n + ' targets: a new best'); }
    else toast('Time! ' + n + ' targets. Best: ' + best);
  }
  function start() {
    if (run) { finish(true); return; }
    if (api.ship && api.ship() === '05') { toast('Ship 05 carries no weapons: switch to the skiff'); return; }
    if (!api.weapons.armed) api.weapons.arm(true);
    if (!api.weapons.armed) return;
    run = { k0: kills(), end: performance.now() / 1000 + 60 }; label(); toast('60 seconds: hold Space to fire, B for missiles');
    timer = setInterval(() => { label(); if (performance.now() / 1000 >= run.end) finish(false); else if (!api.weapons.armed) finish(true); }, 250);
  }
  if (btn) btn.addEventListener('click', start);

  /* ---------- the first cruise: how to fly it ---------- */
  let told = false; try { told = !!localStorage.getItem('sw-steer'); } catch (e) { /* storage blocked */ }
  if (!told) {
    const iv = setInterval(() => {
      if (api.st.mode === 'cruise' && api.st.speed > 25 && !document.body.classList.contains('touring')) {
        clearInterval(iv); toast('Fly it yourself: arrow keys steer and climb, Shift boosts');
        try { localStorage.setItem('sw-steer', '1'); } catch (e) { /* storage blocked */ }
      }
    }, 1000);
  }
  /* ---------- stores (loadout) menu ---------- */
  { const W = api.weapons, lb = $('#wLoad'), menu = $('#loadMenu'), nm = $('#wLoadName');
    if (W && W.setLoad && lb && menu) {
      const items = Array.from(menu.querySelectorAll('[data-load]'));
      const mark = () => { for (const b of items) b.setAttribute('aria-checked', b.dataset.load === W.loadout); if (nm) nm.textContent = W.LOADS[W.loadout].name; lb.setAttribute('aria-label', 'Stores: ' + W.LOADS[W.loadout].name); };
      const open = (on) => { menu.hidden = !on; lb.setAttribute('aria-expanded', on); if (on) { mark(); (items.find((b) => b.dataset.load === W.loadout) || items[0]).focus(); } };
      lb.addEventListener('click', () => open(menu.hidden));
      for (const b of items) b.addEventListener('click', () => {
        const name = b.dataset.load; if (name === W.loadout) { open(false); return; }
        if (W.setLoad(name)) { toast(api.st && api.st.mode === 'hangar' ? 'The crew swaps the stores: ' + W.LOADS[name].name : 'Stores: ' + W.LOADS[name].name); open(false); lb.focus(); }
        mark();
      });
      menu.addEventListener('keydown', (e) => {
        const i = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
        if (e.key === 'Escape') { e.stopPropagation(); open(false); lb.focus(); }
      });
      document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !lb.contains(e.target)) open(false); }, true);
      W.onLoad = mark; mark();
      window.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey || (SW.ui && SW.ui.isOpen && SW.ui.isOpen())) return;
        const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
        if (e.key === ';' && !document.body.classList.contains('ship05')) open(menu.hidden);
      });
    } }
});
