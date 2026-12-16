/* flyby.js: a scripted showreel. One button plays lift-off, a run out across the dunes, a low pass over an outpost,
   a firing pass with a slow-motion missile launch, the return at dusk and parking under the lamps, all with the
   interface hidden. Any click, key or scroll hands control back. */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, rad = SW.rad, btn = document.querySelector('#flyby'), body = document.body;
  if (!btn) return;
  const W = () => api.weapons, is05 = () => api.ship && api.ship() === '05';
  /* weapons shots are skipped for ship 05, which carries none */
  const gun = (fn) => () => { if (!is05()) fn(); };
  const view = (v) => () => api.setView(v);
  /* camera: angle round, angle up, distance, look-at height, look-at offsets across and along, seconds to get there */
  const cam = (th, ph, r, ty, tz, dur, tx) => () => api.flyTo({ th: rad(th), ph: rad(ph), r, ty, tx: tx === undefined ? 0.2 : tx, tz: tz || 0, fov: 32 }, dur || 3, 0.5);
  const slow = (k) => () => { if (api.setTimeScale) api.setTimeScale(k); };
  /* [seconds from the start, action] */
  const SHOTS = [
    /* both ships at rest */
    [0, () => { api.setMode('landed'); if (!is05()) W().arm(false); }], [0, cam(58, 11, 60, 2.2, -9, 2.5)],
    /* lift-off, close on the nose */
    [4.5, () => api.setMode('hover')], [4.5, cam(30, 3, 21, 1.2, 0, 3)],
    /* away: chase from behind as it gathers speed */
    [8.5, () => api.setMode('cruise')], [8.5, cam(150, 10, 24, 0.6, 0, 3.5)],
    /* the ship at speed, seen from ahead and to one side */
    [14.5, cam(-40, 8, 27, 0.9, 0, 3.5)],
    /* a moment in the seat, then the drone takes over */
    [17, view('cockpit')], [19.6, view('drone')],
    /* low and wide, looking up as it passes an outpost */
    [22.5, cam(128, -3, 44, 1.6, 0, 3)],
    /* guns */
    [26.5, gun(() => W().arm(true))], [26.5, cam(167, 13, 30, 2.4, 0, 2.5, 7)], [28, gun(() => W().fire(true))],
    /* missiles, the first two in slow motion from close in */
    [29.4, cam(118, 7, 15, 0.7, 1.5, 1.2, 1)], [30, slow(0.2)], [30.2, gun(() => W().left && W().launch())], [31.4, gun(() => W().left && W().launch())],
    [33, slow(1)], [33, gun(() => W().fire(false))], [33, cam(170, 15, 36, 2.6, 0, 2.2, 9)], [34, gun(() => W().left && W().launch())], [34.7, gun(() => W().left && W().launch())],
    /* home as the light goes */
    [35.5, () => dusk(SW.TIME_NAMES.dusk)],
    [38, () => { if (!is05()) W().arm(false); api.setMode('landed'); }], [38, cam(52, 15, 60, 2.2, -9, 4)],
    [47, () => dusk(SW.TIME_NAMES.night)],
    [54, () => api.setMode('hangar')],
    [76, null],
  ];
  /* the light falls on the way home, so the reel ends under the lamps; skipped if it is already evening */
  const dusk = (h) => { if (keep && keep.hour < 18) api.setHour(h); };
  let on = false, t0 = 0, next = 0, keep = null;
  /* chapter titles in the lower letterbox bar */
  const CH = [[0.6, 'I', 'Lift-off'], [8.7, 'II', 'Open sand'], [17.2, 'III', 'In the seat'], [22.6, 'IV', 'The outpost'], [26.6, 'V', 'Live fire'], [35.6, 'VI', 'Homecoming']];
  const chEl = document.createElement('div'); chEl.className = 'chap'; chEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(chEl); let chI = 0, chTimer = 0;
  function chapter(c) { clearTimeout(chTimer); if (!c) { chEl.classList.remove('on'); return; }
    chEl.innerHTML = '<b></b><span></span>'; chEl.firstChild.textContent = c[1]; chEl.lastChild.textContent = c[2] === 'Live fire' && is05() ? 'Low pass' : c[2];
    chEl.classList.add('on'); chTimer = setTimeout(() => chEl.classList.remove('on'), 3200); }
  function stop(done) {
    if (!on) return; on = false;
    body.classList.remove('touring', 'flyby'); btn.setAttribute('aria-pressed', 'false');
    slow(1)(); W().fire(false); W().reload(); chapter(null); api.setOrbit(keep ? keep.orbit : true);
    if (keep && keep.hour < 18 && api.hour() !== keep.hour) api.setHour(keep.hour);
    for (const ev of ['pointerdown', 'wheel']) window.removeEventListener(ev, abort, true);
    window.removeEventListener('keydown', abort, true);
    if (SW.ui && SW.ui.toast) SW.ui.toast(done ? 'Flyby finished' : 'Flyby stopped');
  }
  function abort(e) { if (e.type === 'pointerdown' && e.target === btn) return; stop(false); }
  function start() {
    if (on) { stop(false); return; }
    if (api.introOn && api.introOn()) api.endIntro();
    if (SW.photo && SW.photo.on()) SW.photo.toggle();
    keep = { orbit: api.isOrbit(), hour: api.hour() === undefined ? 12.5 : api.hour() }; api.setOrbit(false);
    if (SW.ui && SW.ui.toast) SW.ui.toast('Flyby: click or press any key to stop'); if (api.setRender) api.setRender('final');
    const armor = document.querySelector('#armor'); if (armor && +armor.value) { armor.value = 0; armor.dispatchEvent(new Event('input', { bubbles: true })); }
    on = true; t0 = performance.now(); next = 0; t = 0; chI = 0; body.classList.add('touring', 'flyby'); btn.setAttribute('aria-pressed', 'true');
    setTimeout(() => { if (!on) return; for (const ev of ['pointerdown', 'wheel']) window.addEventListener(ev, abort, true); window.addEventListener('keydown', abort, true); }, 300);
    requestAnimationFrame(loop);
  }
  /* the reel's own clock runs in real time, in the same clamped steps as the simulation, so a slow frame never
     skips a shot and slow motion stretches the action without stretching the edit */
  let t = 0;
  function tick(dt) {
    if (!on) return;
    t += dt;
    while (chI < CH.length && t >= CH[chI][0]) chapter(CH[chI++]);
    while (next < SHOTS.length && t >= SHOTS[next][0]) { const fn = SHOTS[next][1]; next++; if (fn) fn(); else { stop(true); return; } }
  }
  function loop(now) {
    if (!on) return;
    tick(Math.min(0.1, Math.max(0, (now - t0) / 1000))); t0 = now;
    requestAnimationFrame(loop);
  }
  btn.addEventListener('click', start);
  window.addEventListener('keydown', (e) => {
    if (on || e.metaKey || e.ctrlKey || e.altKey || (SW.ui && SW.ui.isOpen && SW.ui.isOpen())) return;
    const tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key.toLowerCase() === 'c') start();
  });
  SW.flyby = { start, stop: () => stop(false), on: () => on, tick };
});
