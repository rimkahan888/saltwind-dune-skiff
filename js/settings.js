/* settings.js: one Settings sheet (quality, speed units, volume, steady camera, high contrast, reduced motion, tips,
   shortcuts), a "What's new" note shown once to returning visitors, a spoken summary of the scene for screen readers,
   and gamepad navigation (right stick orbits; D-pad picks the flight mode; bumpers step through the views). */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, UI = SW.ui, $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  if (!api || !UI) return;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  const tog = (el, on) => { el.setAttribute('aria-pressed', !!on); el.textContent = on ? 'On' : 'Off'; };

  /* ---------- settings sheet ---------- */
  const sheet = $('#settings');
  function refresh() {
    const q = api.quality(); $$('#settings [data-quality]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.quality === q.mode));
    $$('[data-units]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.units === (SW.units || 'kmh')));
    const v = $('#vol'), v2 = $('#vol2'); if (v && v2) v2.value = v.value;
    tog($('#setMusic'), SW.music && SW.music.on()); tog($('#setCalm'), SW.calm); tog($('#setHC'), document.body.classList.contains('hc')); tog($('#setReduce'), get('sw-reduce') === '1');
  }
  $('#setBtn').addEventListener('click', () => { refresh(); UI.open(sheet); });
  $$('#settings [data-quality]').forEach((b) => b.addEventListener('click', () => { api.setQuality(b.dataset.quality); refresh(); }));
  /* units */
  SW.units = ['kmh', 'mph', 'kt'].includes(get('sw-units')) ? get('sw-units') : 'kmh';
  $$('[data-units]').forEach((b) => b.addEventListener('click', () => { SW.units = b.dataset.units; put('sw-units', SW.units); refresh(); }));
  /* volume: the same as the slider in the More menu */
  $('#vol2').addEventListener('input', () => { const v = $('#vol'); if (v) { v.value = $('#vol2').value; v.dispatchEvent(new Event('input', { bubbles: true })); } });
  /* steady camera: no hover bob or cruise buffeting, no auto orbit */
  SW.calm = get('sw-calm') === '1';
  $('#setCalm').addEventListener('click', () => { SW.calm = !SW.calm; put('sw-calm', SW.calm ? '1' : '0'); if (SW.calm) { api.setOrbit(false); const o = $('#orbit'); if (o) o.setAttribute('aria-pressed', 'false'); } refresh(); });
  /* high contrast */
  if (get('sw-hc') === '1') document.body.classList.add('hc');
  $('#setHC').addEventListener('click', () => { const on = document.body.classList.toggle('hc'); put('sw-hc', on ? '1' : '0'); refresh(); });
  /* reduce motion: read before anything else loads, so it takes a reload */
  $('#setReduce').addEventListener('click', () => { const on = get('sw-reduce') !== '1'; put('sw-reduce', on ? '1' : '0'); refresh(); UI.toast('Reloading with reduced motion ' + (on ? 'on' : 'off')); setTimeout(() => location.reload(), 900); });
  $('#setTips').addEventListener('click', () => { for (const k of ['sw-hint', 'sw-steer', 'sw-new05', 'sw-seen-new']) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } } UI.toast('Tips will show again'); });
  $('#setKeys').addEventListener('click', () => UI.open($('#keys')));
  $('#setMusic').addEventListener('click', () => { if (!SW.music) return; SW.music.set(!SW.music.on()); refresh(); if (SW.music.on() && $('#sound') && $('#sound').getAttribute('aria-pressed') !== 'true') UI.toast('Music plays when sound is on (M)'); });
  $('#logBtn').addEventListener('click', () => UI.open($('#logbook')));

  /* ---------- what's new: once per update for returning visitors, and from the More menu ---------- */
  const NEW = '2026-11-17';
  $('#newBtn').addEventListener('click', () => UI.open($('#whatsnew')));
  const returning = !!(get('sw-prefs') || get('sw-paint'));
  if (returning && get('sw-seen-new') !== NEW) { put('sw-seen-new', NEW); setTimeout(() => { if (!document.body.classList.contains('touring') && !(UI.isOpen && UI.isOpen())) UI.open($('#whatsnew')); }, 3500); }
  else put('sw-seen-new', NEW);

  /* ---------- embed and kiosk: #...-embed shows the scene alone; #...-kiosk also cycles views, modes and hours ---------- */
  const tokens = () => location.hash.slice(1).toLowerCase().split('-');
  if (tokens().includes('embed')) { document.body.classList.add('embed'); api.setOrbit(true); }
  if (tokens().includes('kiosk')) {
    document.body.classList.add('embed'); api.setOrbit(true);
    const PLAN = [['hover', 'hero', 'day'], ['cruise', 'drone', 'golden'], ['cruise', 'engines', 'golden'], ['landed', 'hero', 'dusk'], ['hover', 'side', 'blue'], ['landed', 'cockpit', 'night'], ['hangar', null, 'night'], ['hover', 'top', 'dawn']];
    let k = 0; const step = () => { const [m, v, h] = PLAN[k++ % PLAN.length]; api.setMode(m); if (v) api.setView(v); if (SW.TIME_NAMES[h] !== undefined) api.setHour(SW.TIME_NAMES[h]); };
    step(); setInterval(step, 14000);
  }

  /* ---------- saving files: through the page's downloads permission, when it has one ---------- */
  let dlP = null;
  const downloads = () => dlP || (dlP = (async () => { try { return window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { return null; } })());
  async function saveFile(filename, data) {
    const dl = await downloads(); if (!dl) { UI.toast('Saving files is not available here'); return false; }
    try { await dl.save({ filename, data }); return true; } catch (e) { const c = e && e.code; if (c !== 'declined') UI.toast(c === 'rate_limited' ? 'A save is already waiting for an answer' : 'The file could not be saved here'); return false; }
  }
  downloads().then((dl) => { if (dl) { $('#shotSave').hidden = false; const n = $('#clipNote'); if (n) n.textContent = 'Save it, or right-click the video and choose Save video as.'; } });
  /* snapshots: save the image shown in the snapshot sheet */
  $('#shotSave').addEventListener('click', async () => { const src = $('#shotImg').src; if (!src) return; const blob = await (await fetch(src)).blob(); saveFile('saltwind-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + (/png/.test(blob.type) ? '.png' : '.jpg'), blob); });

  /* ---------- clip recorder: eight seconds of the canvas, shown in a sheet to save ---------- */
  let clipURL = '', clipBlob = null, clipName = '';
  function record() {
    const cv = api.renderer && api.renderer.domElement; if (!cv || !cv.captureStream || !window.MediaRecorder) { UI.toast('This browser cannot record the canvas'); return; }
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'], type = types.find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    let rec; try { rec = new MediaRecorder(cv.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined); } catch (e) { UI.toast('Recording is not allowed here'); return; }
    const parts = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    rec.onstop = async () => { if (clipURL) URL.revokeObjectURL(clipURL); const ext = /mp4/.test(type) ? 'mp4' : 'webm'; clipBlob = new Blob(parts, { type: type || 'video/webm' }); clipURL = URL.createObjectURL(clipBlob); clipName = 'saltwind-clip.' + ext;
      const v = $('#clipVideo'); v.src = clipURL; $('#clipSave').hidden = !(await downloads()); $('#clipSave').textContent = 'Save clip (' + Math.round(clipBlob.size / 1024) + ' KB)'; UI.open($('#clipSheet')); v.play().catch(() => {}); };
    rec.start(250); UI.toast('Recording 8 seconds…'); setTimeout(() => rec.stop(), 8000);
  }
  $('#clipBtn').addEventListener('click', record); $('#clipAgain').addEventListener('click', () => { UI.close && UI.close(); setTimeout(record, 300); });
  $('#clipSave').addEventListener('click', () => { if (clipBlob) saveFile(clipName, clipBlob); });

  /* ---------- export the ship as .glb (inside a .zip, the format the save allows), with three's own exporter ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function zip1(name, bytes) {
    let crc = 0xffffffff; for (let i = 0; i < bytes.length; i++) crc = CRC[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8); crc = (crc ^ 0xffffffff) >>> 0;
    const nm = new TextEncoder().encode(name), d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const lh = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46)), end = new DataView(new ArrayBuffer(22));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, bytes.length, 4], [22, bytes.length, 4], [26, nm.length, 2], [28, 0, 2]].forEach(([o, v, n]) => (n === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true)));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, bytes.length, 4], [24, bytes.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, 0, 4]].forEach(([o, v, n]) => (n === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true)));
    const cdOff = 30 + nm.length + bytes.length;
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, 1, 2], [10, 1, 2], [12, 46 + nm.length, 4], [16, cdOff, 4], [20, 0, 2]].forEach(([o, v, n]) => (n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true)));
    return new Blob([lh, nm, bytes, ch, nm, end], { type: 'application/zip' });
  }
  SW.zip1 = zip1;
  let glbZip = null, glbName = '';
  $('#glbBtn').addEventListener('click', async () => {
    const text = $('#glbText'), btn = $('#glbSave'); text.textContent = 'Building the file…'; btn.hidden = true; UI.open($('#glbSheet'));
    if (!window.SW_THREE || !SW_THREE.module) { text.textContent = 'Export needs the newer 3D library, which this browser is not using.'; return; }
    try {
      const mod = await import(SW_THREE.url.replace('build/three.module.js', 'examples/jsm/exporters/GLTFExporter.js'));
      const src = api.shipGroup ? api.shipGroup() : api.objs.ship, is05 = api.ship && api.ship() === '05';
      const data = await new mod.GLTFExporter().parseAsync(src, { binary: true, onlyVisible: true });
      const base = is05 ? 'saltwind-hauler-05' : 'saltwind-skiff'; glbZip = zip1(base + '.glb', new Uint8Array(data)); glbName = base + '.zip';
      if (await downloads()) { btn.hidden = false; btn.textContent = 'Save ' + glbName + ' (' + (glbZip.size / 1048576).toFixed(1) + ' MB)'; text.textContent = 'Ready. Unzip it, then in Blender choose File → Import → glTF 2.0.'; }
      else text.textContent = 'The model is built, but this page has no permission to save files yet.';
    } catch (e) { text.textContent = 'The model could not be exported here (' + String((e && e.message) || e).slice(0, 120) + ').'; }
  });
  $('#glbSave').addEventListener('click', () => { if (glbZip) saveFile(glbName, glbZip); });

  /* ---------- for screen readers: say what changed (mode, view, time of day, ship) ---------- */
  const sr = $('#srState'), MODE = { landed: 'Landed', hover: 'Hovering', cruise: 'Cruising', hangar: 'Parked in the hangar' };
  let said = '';
  setInterval(() => {
    const v = api.view(), t = api.timeName ? api.timeName() : '', s = api.ship ? api.ship() : 'skiff';
    const line = (s === '05' ? 'Ship 05. ' : 'Saltwind skiff. ') + (MODE[api.st.mode] || api.st.mode) + ', ' + (v === 'free' ? 'free camera' : v + ' view') + (t ? ', ' + t : '') + '.';
    if (line !== said) { said = line; sr.textContent = line; }
  }, 1200);

  /* ---------- gamepad: right stick orbits, D-pad picks the mode, bumpers step through the views ---------- */
  const VIEWS = ['hero', 'side', 'top', 'front', 'engines', 'drone', 'cockpit'], MODES = { 12: 'cruise', 13: 'landed', 14: 'hover', 15: 'hangar' };
  let prev = [];
  function poll() {
    let g = null; try { g = navigator.getGamepads && Array.from(navigator.getGamepads()).find((x) => x && x.connected); } catch (e) { g = null; }
    if (g) {
      const rx = g.axes[2] || 0, ry = g.axes[3] || 0;
      if (Math.abs(rx) > 0.15 || Math.abs(ry) > 0.15) { api.goal.th += rx * 0.03; api.goal.ph = SW.clamp(api.goal.ph - ry * 0.02, -0.24, 1.56); if (api.view() !== 'free' && api.view() !== 'cockpit' && api.view() !== 'drone') api.flyTo({}, 0.01, 0); }
      const down = (i) => g.buttons[i] && g.buttons[i].pressed && !prev[i];
      for (const i in MODES) if (down(+i)) api.setMode(MODES[i]);
      if (down(4) || down(5)) { const i = VIEWS.indexOf(api.view()); api.setView(VIEWS[(i + (down(5) ? 1 : VIEWS.length - 1) + (i < 0 ? 1 : 0)) % VIEWS.length]); }
      if (down(3) && SW.photo) SW.photo.toggle();
      prev = g.buttons.map((b) => b.pressed);
    }
    requestAnimationFrame(poll);
  }
  window.addEventListener('gamepadconnected', () => { UI.toast('Gamepad: left stick flies (in cruise), right stick looks, D-pad picks the mode'); });
  requestAnimationFrame(poll);
});
