/* ui.js: interface behaviour on top of app.js: sliding selection, armor readout, telemetry,
   scene tools (reset, snapshot, fullscreen, hide), shortcuts sheet and toasts */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW && SW.api;
  if (!api) return;
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- toast ---------- */
  const toastEl = $('#toast'); let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }

  /* ---------- sliding selection under the pressed button ---------- */
  const segs = $$('.seg');
  function place(seg, instant) {
    const ind = seg.querySelector('.ind'), b = seg.querySelector('button[aria-pressed="true"]');
    if (instant || reduce) ind.style.transition = 'none';
    if (!b) ind.style.opacity = '0';
    else { ind.style.opacity = '1'; ind.style.width = b.offsetWidth + 'px'; ind.style.transform = 'translateX(' + b.offsetLeft + 'px)'; }
    if (instant || reduce) { void ind.offsetWidth; ind.style.transition = ''; }
  }
  const placeAll = (instant) => segs.forEach((s) => place(s, instant));
  segs.forEach((s) => new MutationObserver(() => place(s)).observe(s, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] }));
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => placeAll(true)); segs.forEach((s) => ro.observe(s)); }
  placeAll(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeAll(true));

  /* ---------- armor slider: filled track and readout ---------- */
  const armor = $('#armor'), armorOut = $('#armorOut');
  function syncArmor() {
    const v = Math.round(+armor.value);
    armor.style.setProperty('--v', v + '%'); armorOut.textContent = v + '%';
    armor.setAttribute('aria-valuetext', v + ' percent lifted');
  }
  armor.addEventListener('input', syncArmor); syncArmor();
  function setArmor(v) { armor.value = v; armor.dispatchEvent(new Event('input', { bubbles: true })); }

  /* ---------- scene tools ---------- */
  $('#reset').addEventListener('click', () => api.resetView());

  const full = $('#full'), root = document.documentElement;
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  full.addEventListener('click', () => {
    try {
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!req) throw new Error('none');
      const p = req.call(root); if (p && p.catch) p.catch(() => toast('Fullscreen is not available in this view'));
    } catch (e) { toast('Fullscreen is not available in this view'); }
  });
  const syncFull = () => { const on = !!fsEl(); full.setAttribute('aria-pressed', on); full.dataset.tip = on ? 'Exit fullscreen' : 'Fullscreen'; full.setAttribute('aria-label', full.dataset.tip); };
  document.addEventListener('fullscreenchange', syncFull); document.addEventListener('webkitfullscreenchange', syncFull);

  const uiBtn = $('#uiToggle');
  function toggleUI(force) {
    const hide = typeof force === 'boolean' ? force : !document.body.classList.contains('ui-hidden');
    document.body.classList.toggle('ui-hidden', hide);
    uiBtn.setAttribute('aria-pressed', hide);
    uiBtn.dataset.tip = hide ? 'Show interface' : 'Hide interface'; uiBtn.setAttribute('aria-label', uiBtn.dataset.tip);
  }
  uiBtn.addEventListener('click', () => toggleUI());

  /* ---------- overlays ---------- */
  let openEl = null, lastFocus = null;
  function open(el) {
    if (openEl) close();
    lastFocus = document.activeElement; el.hidden = false; openEl = el;
    const f = el.querySelector('[data-close], button'); if (f) f.focus();
  }
  function close() {
    if (!openEl) return;
    openEl.hidden = true; openEl = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $$('.overlay').forEach((o) => {
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-close]')) close(); });
  });
  $('#help').addEventListener('click', () => open($('#keys')));
  new MutationObserver(() => { if (openEl) placeAll(true); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

  /* snapshot: the canvas alone, shown in a sheet (pages here cannot start downloads) */
  const shot = $('#shot'), shotImg = $('#shotImg'); let shotURL = '';
  function snapshot() {
    try { shotURL = api.snapshot(); } catch (e) { shotURL = ''; }
    if (!shotURL || shotURL.length < 100) { toast('The snapshot could not be taken'); return; }
    shotImg.src = shotURL; open(shot);
  }
  $('#snap').addEventListener('click', () => (SW.photo ? SW.photo.toggle() : snapshot()));
  $('#shotCopy').addEventListener('click', async () => {
    try {
      const bin = atob(shotURL.split(',')[1]), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([u8], { type: 'image/png' }) })]);
      toast('Image copied');
    } catch (e) { toast('Copying is not allowed here. Right-click the image to save it.'); }
  });

  /* ---------- keyboard (capture, so open sheets can hold back the scene shortcuts) ---------- */
  window.addEventListener('keydown', (e) => {
    if (openEl) {
      if (e.key === 'Escape') { close(); e.preventDefault(); }
      if (e.key !== 'Tab') e.stopImmediatePropagation();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === 'o') $('#orbit').click();
    else if (k === 'd') api.cycleTime();
    else if (k === 'r') api.resetView();
    else if (k === 'x') setArmor(+armor.value > 50 ? 0 : 100);
    else if (k === 'p') (SW.photo ? SW.photo.toggle() : snapshot());
    else if (k === 'u') toggleUI();
    else if (k === '?' || (k === '/' && e.shiftKey)) open($('#keys'));
    else if (k === 'escape' && document.body.classList.contains('ui-hidden')) toggleUI(false);
  }, true);

  SW.ui = { open, close, toast, isOpen: () => !!openEl, showShot: (url) => { shotURL = url; shotImg.src = url; open(shot); } };

  /* ---------- telemetry and title, read from the simulation each frame ---------- */
  const T = { mode: $('#tmMode'), alt: $('#tmAlt'), spd: $('#tmSpd'), thr: $('#tmThr'), wing: $('#tmWing') };
  const B = { alt: $('#tmAltBar'), spd: $('#tmSpdBar'), thr: $('#tmThrBar'), wing: $('#tmWingBar') };
  const tm = $('#telemetry'), title = $('#title'), shown = {};
  const NAMES = { landed: 'Landed', hover: 'Hover', cruise: 'Cruise', hangar: 'Hangar' };
  const put = (key, text, frac) => {
    if (shown[key] !== text) { shown[key] = text; T[key].textContent = text; }
    const f = Math.round(Math.max(0, Math.min(1, frac)) * 200) / 200;
    if (shown[key + 'b'] !== f) { shown[key + 'b'] = f; B[key].style.transform = 'scaleX(' + f + ')'; }
  };
  function loop() {
    const st = api.st;
    if (shown.mode !== st.mode) { shown.mode = st.mode; T.mode.textContent = NAMES[st.mode] || st.mode; }
    const alt = Math.max(0, st.alt), kmh = st.speed * 3.6, U = { kmh: [3.6, 'km/h'], mph: [2.237, 'mph'], kt: [1.944, 'kn'] }[SW.units || 'kmh'] || [3.6, 'km/h'];
    put('alt', alt.toFixed(1), alt / 10);
    put('spd', String(Math.round(st.speed * U[0])), kmh / 166);
    if (shown.unit !== U[1]) { shown.unit = U[1]; const sm = T.spd.nextElementSibling; if (sm) sm.textContent = U[1]; }
    put('thr', String(Math.round(st.thr * 100)), st.thr);
    put('wing', String(Math.round(st.wing)), st.wing / 90);
    tm.classList.toggle('air', alt > 0.2);
    title.classList.toggle('quiet', (SW.typeO || 0) > 0.3);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
