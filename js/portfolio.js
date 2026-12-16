/* portfolio.js: part callouts in the exploded view, render-mode menu, "how it's made" sheet,
   shareable state in the address, and optional synthesized sound */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW && SW.api, UI = SW && SW.ui;
  if (!api || !UI) return;
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const V3 = THREE.Vector3;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= part callouts ================= */
  const O = api.objs, hullTop = SW.hull.pt(-1.2, Math.PI / 2, 0.16, new V3(), new V3()), hullTopN = SW.hull.normal(-1.2, Math.PI / 2, new V3());
  const CALLS = [
    { name: 'Canopy', sub: 'Faceted glass, gunmetal frame', obj: O.dome, p: [5.45, 0.8, 0.35] },
    { name: 'Armor plates', sub: 'Each lifts along its normal', obj: O.ship, p: hullTop.toArray(), plates: true },
    { name: 'Pressure hull', sub: 'Inner skin under the armor', obj: O.ship, p: SW.hull.pt(0.6, 0.3, -0.06, new V3(), new V3()).toArray() },
    { name: 'Sail wing', sub: 'Folds from 8° to 74°', obj: O.wingL, p: [-2.4, 4.6, 0.12] },
    { name: 'Landing winglet', sub: 'Carries a foot pad', obj: O.letL, p: [-2.2, 1.2, 0.1] },
    { name: 'Nose gear', sub: 'Folds away in cruise', obj: O.gear, p: [0, -1.0, 0.2] },
    { name: 'Engine cluster', sub: 'Seven main nozzles', obj: O.ship, p: [-7.6, 0.6, 0.9] },
    { name: 'Sponson', sub: 'Side beam with pod engines', obj: O.ship, p: [-2.2, -0.45, 3.6] },
  ];
  /* ship 05's assembly drawing: one label per assembly, riding on the assembly as it is pulled out */
  const G5 = api.s05;
  if (G5) for (const [key, name, sub, p] of [['canopy', '01. Chamfer Nose', 'Flat glass panes, Blade Shards', [3.0, 0.5, 0.6]], ['port', '02. Faceted Armour cabin', 'Angled panels, livery sweep', [-1.48, 0.5, -1.1]],
    ['roof', '03. Upper roof & hatch', 'Ring marking, vents', [-0.45, 1.36, 0.3]], ['podS', '04. Contra-Rotor fan', 'Two rows of blades, tilts', [0.2, 1.31, 2.0]], ['frame', '05. Main sub-frame', 'Tube cage and core', [0.55, 1.0, 0.5]],
    ['tail', '06. Tail thruster assembly', 'Mixer Can burners, Stepped Wedge housing', [-3.7, 0.5, 0.4]], ['tail', '07. Serrated Fins', 'Diamond fins, sawtooth edges', [-3.2, 1.75, 1.2]], ['gear', '08. Armoured Sled skids', 'Fold flat into the floor in a hover', [-1.3, -1.3, 1.6]]])
    if (G5[key]) CALLS.push({ name, sub, obj: G5[key], p, ship: '05' });
  const layer = $('#callouts'), svg = $('#calloutLines'), NS = 'http://www.w3.org/2000/svg';
  for (const c of CALLS) {
    c.anchor = new THREE.Object3D(); c.anchor.position.fromArray(c.p); c.base = c.anchor.position.clone(); c.obj.add(c.anchor);
    c.el = document.createElement('div'); c.el.className = 'call';
    c.el.innerHTML = '<b></b><span></span>'; c.el.firstChild.textContent = c.name; c.el.lastChild.textContent = c.sub;
    layer.appendChild(c.el);
    c.path = document.createElementNS(NS, 'path'); c.dot = document.createElementNS(NS, 'circle'); c.dot.setAttribute('r', '3.2');
    svg.append(c.path, c.dot);
    c.w = 0; c.h = 0;
  }
  const wp = new V3();
  let callA = 0, lastShow = false;
  function layoutCallouts(alpha) {
    const cam = api.camera, W = layer.clientWidth, H = layer.clientHeight;
    if (!W || !H) return;
    const ex = SW.uni.explode.value;
    O.ship.getWorldPosition(wp).project(cam);
    const cx = (wp.x * 0.5 + 0.5) * W;
    const top = W < 760 ? 220 : 120, bottom = H - (W < 760 ? 200 : 110);
    const sides = { l: [], r: [] };
    const which = api.ship ? api.ship() : 'skiff';
    for (const c of CALLS) {
      if ((c.ship || 'skiff') !== which) { c.vis = false; continue; }
      if (c.plates) c.anchor.position.copy(c.base).addScaledVector(hullTopN, ex * 0.95);
      c.anchor.getWorldPosition(wp).project(cam);
      c.vis = wp.z < 1 && Math.abs(wp.x) < 1.1 && Math.abs(wp.y) < 1.1;
      c.sx = (wp.x * 0.5 + 0.5) * W; c.sy = (-wp.y * 0.5 + 0.5) * H;
      if (!c.vis) continue;
      if (!c.w) { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; }
      c.side = c.sx < cx ? 'l' : 'r';
      c.ly = c.sy; sides[c.side].push(c);
    }
    for (const k of ['l', 'r']) {
      const list = sides[k].sort((a, b) => a.ly - b.ly), gap = 50;
      for (let i = 0; i < list.length; i++) list[i].ly = Math.max(list[i].ly, i ? list[i - 1].ly + gap : top);
      for (let i = list.length - 1; i >= 0; i--) list[i].ly = Math.min(list[i].ly, i < list.length - 1 ? list[i + 1].ly - gap : bottom);
      const edge = k === 'l' ? Math.min(...list.map((c) => c.sx), cx) - 70 : Math.max(...list.map((c) => c.sx), cx) + 70;
      for (const c of list) {
        const lx = k === 'l' ? Math.max(12 + c.w, Math.min(edge, c.sx - 50)) : Math.min(W - 12 - c.w, Math.max(edge, c.sx + 50));
        const ex2 = k === 'l' ? lx + 6 : lx - 6, elbow = k === 'l' ? lx + 26 : lx - 26;
        c.el.classList.toggle('l', k === 'l');
        c.el.style.transform = 'translate(' + (k === 'l' ? lx - c.w : lx).toFixed(1) + 'px,' + (c.ly - c.h / 2).toFixed(1) + 'px)';
        c.path.setAttribute('d', 'M' + c.sx.toFixed(1) + ' ' + c.sy.toFixed(1) + 'L' + elbow.toFixed(1) + ' ' + c.ly.toFixed(1) + 'L' + ex2.toFixed(1) + ' ' + c.ly.toFixed(1));
        c.dot.setAttribute('cx', c.sx.toFixed(1)); c.dot.setAttribute('cy', c.sy.toFixed(1));
      }
    }
    for (const c of CALLS) { const v = c.vis ? '' : 'none'; c.el.style.display = v; c.path.style.display = v; c.dot.style.display = v; }
    layer.style.opacity = alpha.toFixed(3);
  }

  /* ================= render modes ================= */
  const renderBtn = $('#render'), menu = $('#renderMenu'), items = $$('[data-render]');
  const MODES = ['final', 'clay', 'wire', 'normals'], NAMES = { final: 'Final', clay: 'Clay', wire: 'Wireframe', normals: 'Normals' };
  function setRender(mode, quiet) {
    api.setRender(mode); mode = api.renderMode();
    items.forEach((b) => b.setAttribute('aria-checked', b.dataset.render === mode));
    renderBtn.dataset.mode = mode; renderBtn.dataset.tip = 'Render: ' + NAMES[mode];
    if (!quiet) UI.toast('Render mode: ' + NAMES[mode]);
  }
  function openMenu(on) {
    menu.hidden = !on; renderBtn.setAttribute('aria-expanded', on);
    if (on) (menu.querySelector('[aria-checked="true"]') || items[0]).focus();
  }
  renderBtn.addEventListener('click', (e) => { e.stopPropagation(); openMenu(menu.hidden); });
  items.forEach((b) => b.addEventListener('click', () => { setRender(b.dataset.render, true); openMenu(false); renderBtn.focus(); }));
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('.menu-wrap')) openMenu(false); });
  menu.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
    if (e.key === 'Escape') { e.stopPropagation(); openMenu(false); renderBtn.focus(); }
  });

  /* lens flare: on by default, remembered in this browser */
  const flareBtn = $('#flareBtn');
  if (flareBtn) {
    try { SW.flareOn = localStorage.getItem('sw-flare') !== '0'; } catch (e) { SW.flareOn = true; }
    const syncFlare = () => flareBtn.setAttribute('aria-checked', SW.flareOn !== false);
    flareBtn.addEventListener('click', () => {
      SW.flareOn = SW.flareOn === false; syncFlare();
      try { localStorage.setItem('sw-flare', SW.flareOn ? '1' : '0'); } catch (e) { /* storage blocked */ }
      openMenu(false); renderBtn.focus(); UI.toast(SW.flareOn ? 'Lens flare on' : 'Lens flare off');
    });
    syncFlare();
  }

  /* ================= time of day and sandstorm ================= */
  const skyBtn = $('#dusk'), tMenu = $('#timeMenu'), hourIn = $('#hour'), hourOut = $('#hourOut'), presets = $$('[data-time]');
  const hhmm = (h) => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  function showTime() {
    const h = api.hour(); hourIn.value = h; hourOut.textContent = hhmm(h); hourIn.setAttribute('aria-valuetext', hhmm(h));
    presets.forEach((b) => b.setAttribute('aria-pressed', Math.abs(SW.TIME_NAMES[b.dataset.time] - h) < 0.01));
  }
  SW.onTime = showTime;
  function openTime(on) { tMenu.hidden = !on; skyBtn.setAttribute('aria-expanded', on); if (on) { showTime(); hourIn.focus(); } }
  skyBtn.addEventListener('click', (e) => { e.stopPropagation(); openTime(tMenu.hidden); });
  hourIn.addEventListener('input', () => { followClock(false); api.setHour(+hourIn.value); hourOut.textContent = hhmm(+hourIn.value); });
  presets.forEach((b) => b.addEventListener('click', () => { followClock(false); api.setHour(SW.TIME_NAMES[b.dataset.time]); }));
  /* follow my clock: the scene's hour tracks the visitor's own local time (held within the slider's 05:00 to 22:00) */
  const nowBtn = $('#timeNow'); let clockTimer = 0;
  const clockHour = () => { const d = new Date(); return SW.clamp(d.getHours() + d.getMinutes() / 60, 5, 22); };
  function followClock(on) { if (!nowBtn) return; nowBtn.setAttribute('aria-pressed', !!on); clearInterval(clockTimer); clockTimer = 0;
    if (on) { api.setHour(clockHour()); clockTimer = setInterval(() => api.setHour(clockHour()), 30000); } }
  if (nowBtn) nowBtn.addEventListener('click', () => followClock(nowBtn.getAttribute('aria-pressed') !== 'true'));
  document.addEventListener('pointerdown', (e) => { if (!tMenu.hidden && !e.target.closest('.menu-wrap')) openTime(false); });
  tMenu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); openTime(false); skyBtn.focus(); } });
  const stormBtn = $('#storm');
  const syncStorm = () => { const on = api.storm(); stormBtn.setAttribute('aria-pressed', on); stormBtn.dataset.tip = on ? 'Clear the storm' : 'Sandstorm'; };
  SW.onStorm = syncStorm;
  stormBtn.addEventListener('click', () => { api.setStorm(!api.storm()); syncStorm(); });
  showTime(); syncStorm();

  /* ================= how it's made ================= */
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function fillStats() {
    const r = api.renderer, set = (k, v) => $$('[data-stat="' + k + '"]').forEach((el) => { el.textContent = v; });
    set('parts', fmt(SW.stats.parts)); set('tris', fmt(SW.stats.tris));
    set('particles', fmt((api.fx && api.fx.particles) || 0));
    set('programs', fmt((r.info.programs && r.info.programs.length) || 0));
    set('rev', 'r' + (SW.C.rev || THREE.REVISION) + (SW.C.modern ? '' : ' (compatibility build)'));
    showQuality();
  }
  $('#info').addEventListener('click', () => { fillStats(); UI.open($('#about')); });
  /* quality: Auto steps effects down and up with the frame rate; Full and Light pin a tier */
  const qBtns = $$('[data-quality]');
  function showQuality() {
    const q = api.quality();
    qBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.quality === q.mode));
    const el = $('[data-stat="tier"]'); if (el) el.textContent = 'Now: ' + q.name + ', ' + (Math.round(q.pixelRatio * 100) / 100) + 'x resolution';
  }
  qBtns.forEach((b) => b.addEventListener('click', () => { api.setQuality(b.dataset.quality); showQuality(); }));
  SW.onQuality = () => { if (!$('#about').hidden) showQuality(); };

  /* ================= sound: synthesized, off until asked for ================= */
  const soundBtn = $('#sound');
  let AC = null, snd = null;
  function noiseBuffer(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3.5; }
    return b;
  }
  function buildSound() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    const ctx = new C(), master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const buf = noiseBuffer(ctx), noise = () => { const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; n.start(); return n; };
    /* engine: detuned saws through a low-pass that opens with thrust */
    const eF = ctx.createBiquadFilter(); eF.type = 'lowpass'; eF.Q.value = 1.6;
    /* the engine and exhaust pan and fade with where the camera is (see updateSound) */
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, near = ctx.createGain(); near.gain.value = 1; if (pan) near.connect(pan).connect(master); else near.connect(master);
    const eG = ctx.createGain(); eG.gain.value = 0; eF.connect(eG).connect(near);
    const oscs = [[1, 'sawtooth', 0.5], [1.006, 'sawtooth', 0.45], [0.5, 'triangle', 0.8]].map(([m, type, g]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; og.gain.value = g; o.connect(og).connect(eF); o.start(); return { o, m };
    });
    /* exhaust roar and wind: shaped noise */
    const rF = ctx.createBiquadFilter(); rF.type = 'bandpass'; rF.Q.value = 0.7;
    const rG = ctx.createGain(); rG.gain.value = 0; noise().connect(rF).connect(rG).connect(near);
    const wF = ctx.createBiquadFilter(); wF.type = 'lowpass'; wF.Q.value = 0.5;
    const wG = ctx.createGain(); wG.gain.value = 0; noise().connect(wF).connect(wG).connect(master);
    /* cockpit hum: mains-like drone and a soft fan hiss, heard only from the seat */
    const hG = ctx.createGain(); hG.gain.value = 0; hG.connect(master);
    for (const [fq, g] of [[58, 0.6], [116, 0.25], [174, 0.08]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = fq; og.gain.value = g; o.connect(og).connect(hG); o.start(); }
    { const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2400; hf.Q.value = 0.6; const hg = ctx.createGain(); hg.gain.value = 0.18; noise().connect(hf).connect(hg).connect(hG); }
    /* wing servo: a geared whine whose level follows how fast the wings are moving */
    const sF = ctx.createBiquadFilter(); sF.type = 'bandpass'; sF.Q.value = 3; sF.frequency.value = 900;
    const sG = ctx.createGain(); sG.gain.value = 0; sF.connect(sG).connect(master);
    const so = ctx.createOscillator(); so.type = 'sawtooth'; so.frequency.value = 210; so.connect(sF); so.start();
    /* ambient music: a soft pad of four voices, each two detuned triangles through a low-pass, chords by time of day */
    const mG = ctx.createGain(); mG.gain.value = 0; const mF = ctx.createBiquadFilter(); mF.type = 'lowpass'; mF.frequency.value = 900; mF.Q.value = 0.4; mF.connect(mG).connect(master);
    const voices = [0, 1, 2, 3].map(() => { const v = ctx.createGain(); v.gain.value = 0.25; v.connect(mF); const os = [-4, 5].map((c) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.detune.value = c; o.frequency.value = 220; o.connect(v); o.start(); return o; }); return { v, os }; });
    { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 260; lfo.connect(lg).connect(mF.frequency); lfo.start(); }
    return { ctx, master, buf, eF, eG, oscs, rF, rG, wF, wG, hG, sG, so, pan, near, mG, voices };
  }
  function setSound(on) {
    if (on && !snd) { snd = buildSound(); if (!snd) { UI.toast('Sound is not available in this browser'); return; } }
    soundBtn.setAttribute('aria-pressed', on); soundBtn.dataset.tip = on ? 'Sound on' : 'Sound';
    if (!snd) return;
    const t = snd.ctx.currentTime;
    if (on) { snd.ctx.resume().catch(() => {}); snd.master.gain.setTargetAtTime(0.55 * vol, t, 0.4); }
    else snd.master.gain.setTargetAtTime(0, t, 0.15);
  }
  soundBtn.addEventListener('click', () => setSound(soundBtn.getAttribute('aria-pressed') !== 'true'));
  document.addEventListener('visibilitychange', () => {
    if (!snd) return;
    const p = document.hidden ? snd.ctx.suspend() : soundBtn.getAttribute('aria-pressed') === 'true' ? snd.ctx.resume() : null;
    if (p && p.catch) p.catch(() => {});
  });
  /* volume, kept in this browser */
  let vol = 0.8; try { const v = parseFloat(localStorage.getItem('sw-vol')); if (v >= 0 && v <= 1) vol = v; } catch (e) { /* storage blocked */ }
  { const vi = $('#vol'); if (vi) { vi.value = vol; vi.addEventListener('input', () => { vol = +vi.value; try { localStorage.setItem('sw-vol', String(vol)); } catch (e) { /* storage blocked */ }
      if (snd && soundBtn.getAttribute('aria-pressed') === 'true') snd.master.gain.setTargetAtTime(0.55 * vol, snd.ctx.currentTime, 0.05); }); } }
  let lastSound = 0, lastWing = null, nextRadio = 0, chordAt = 0, chordI = 0;
  /* chords by the hour, as MIDI notes: dawn hopeful, day open, golden warm, dusk and blue wistful, night sparse */
  const CHORDS = { dawn: [[57, 64, 69, 73], [55, 62, 67, 71], [52, 59, 64, 68]], day: [[50, 57, 62, 69], [55, 62, 67, 74], [52, 59, 64, 71]],
    golden: [[53, 60, 64, 69], [50, 57, 62, 65], [55, 62, 65, 70]], dusk: [[52, 59, 62, 67], [48, 55, 60, 63], [50, 57, 60, 65]],
    blue: [[45, 52, 57, 60], [43, 50, 55, 58], [48, 55, 58, 63]], night: [[45, 52, 59, 64], [41, 48, 55, 60], [43, 50, 57, 62]] };
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  SW.music = (() => { let on = false; try { on = localStorage.getItem('sw-music') === '1'; } catch (e) { /* storage blocked */ } return { on: () => on, set: (v) => { on = !!v; try { localStorage.setItem('sw-music', on ? '1' : '0'); } catch (e) { /* storage blocked */ } } }; })();
  function updateSound(now) {
    if (!snd || soundBtn.getAttribute('aria-pressed') !== 'true' || now - lastSound < 90) return;
    lastSound = now;
    const st = api.st, th = st.thr, sp = Math.min(1, st.speed / 46), t = snd.ctx.currentTime, k = 0.12;
    /* ship 05: ducted fans, so a higher whine and a breathier roar than the skiff's rockets */
    const fan = api.ship && api.ship() === '05';
    const f = fan ? 74 + 70 * th + 12 * sp : 38 + 34 * th + 10 * sp;
    for (const o of snd.oscs) o.o.frequency.setTargetAtTime(f * o.m, t, k);
    snd.eF.frequency.setTargetAtTime(fan ? 420 + 1900 * th : 160 + 900 * th, t, k);
    snd.eG.gain.setTargetAtTime(fan ? 0.03 + 0.12 * th : 0.04 + 0.16 * th, t, k);
    snd.rF.frequency.setTargetAtTime(fan ? 900 + 2400 * th : 380 + 1300 * th, t, k);
    snd.rG.gain.setTargetAtTime((fan ? 0.13 : 0.1) * Math.pow(th, fan ? 1.2 : 1.5), t, k);
    snd.wF.frequency.setTargetAtTime(260 + 1200 * sp, t, 0.3);
    const stm = st.storm || 0;
    snd.wF.frequency.setTargetAtTime(260 + 1200 * sp + 900 * stm, t, 0.3);
    snd.wG.gain.setTargetAtTime((0.05 + 0.2 * sp + 0.3 * stm) * (0.8 + 0.2 * Math.sin(now / 1900) + 0.25 * stm * Math.sin(now / 430)), t, 0.3);
    /* the engine pans toward the side of the screen the ship is on and fades with distance */
    { const cm = api.camera; if (cm) { const sp0 = api.shipToWorld(new THREE.Vector3()), d = cm.position.distanceTo(sp0), v = sp0.clone().project(cm);
        snd.near.gain.setTargetAtTime(api.view() === 'cockpit' ? 1 : SW.clamp(30 / Math.max(1, d), 0.22, 1.35), t, 0.2); if (snd.pan) snd.pan.pan.setTargetAtTime(api.view() === 'cockpit' ? 0 : SW.clamp(v.x * 0.7, -0.8, 0.8), t, 0.2); } }
    /* music: a new chord every eight seconds from the hour's set */
    { const want = SW.music && SW.music.on() ? 0.05 : 0; snd.mG.gain.setTargetAtTime(want, t, 1.5);
      if (want && now > chordAt) { chordAt = now + 8000; const set = CHORDS[api.timeName ? api.timeName() : 'day'] || CHORDS.day, ch = set[chordI++ % set.length];
        snd.voices.forEach((vc, i) => vc.os.forEach((o) => o.frequency.setTargetAtTime(midi(ch[i]), t, 1.2))); } }
    /* in the seat: the hull muffles the outside, the cabin hums */
    const inside = api.view() === 'cockpit';
    if (inside) { snd.eF.frequency.setTargetAtTime((fan ? 420 + 1900 * th : 160 + 900 * th) * 0.45, t, k); snd.rF.frequency.setTargetAtTime(300 + 500 * th, t, k); snd.wF.frequency.setTargetAtTime(200 + 400 * sp, t, 0.3); }
    snd.hG.gain.setTargetAtTime(inside ? 0.07 : 0, t, 0.4);
    /* wing servo: only the skiff has folding wings */
    const w = st.wing, dw = lastWing === null ? 0 : Math.abs(w - lastWing) / 0.09; lastWing = w;
    snd.sG.gain.setTargetAtTime(fan ? 0 : Math.min(0.035, dw * 0.0016), t, 0.08); snd.so.frequency.setTargetAtTime(170 + Math.min(120, dw * 4), t, 0.1);
    /* radio chatter now and then, louder from the seat */
    if (!nextRadio) nextRadio = now + 9000 + Math.random() * 12000;
    if (now > nextRadio && (inside || st.alt > 0.5)) { nextRadio = now + 16000 + Math.random() * 26000; radio(inside ? 1 : 0.45); }
  }
  /* a transmission: squelch, a few clipped syllables of band-limited noise, squelch again */
  function radio(k) {
    const c = snd.ctx, t0 = c.currentTime, n = 5 + Math.floor(Math.random() * 9);
    const blip = (at, f0, f1, q, peak, att, dec) => { const s2 = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s2.buffer = snd.buf; f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(f0, at); f.frequency.linearRampToValueAtTime(f1, at + att + dec); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak * k, at + att); g.gain.exponentialRampToValueAtTime(0.0001, at + att + dec);
      s2.connect(f).connect(g).connect(snd.master); s2.start(at, Math.random()); s2.stop(at + att + dec + 0.05); };
    blip(t0, 3200, 2600, 1.2, 0.05, 0.005, 0.07);
    let at = t0 + 0.12; for (let i = 0; i < n; i++) { const d = 0.06 + Math.random() * 0.12; blip(at, 900 + Math.random() * 900, 1100 + Math.random() * 900, 4, 0.06, 0.01, d); at += d + 0.02 + (Math.random() < 0.2 ? 0.18 : 0.03); }
    blip(at + 0.05, 3400, 2400, 1.2, 0.06, 0.004, 0.09);
  }

  /* ================= one-shot sounds: guns, missiles, explosions, switches, the tug's beeper ================= */
  const audible = () => snd && soundBtn.getAttribute('aria-pressed') === 'true' && snd.ctx.state === 'running';
  /* a burst of filtered noise whose filter sweeps from f0 to f1 */
  function burst(type, f0, f1, q, peak, attack, decay) {
    const c = snd.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = snd.buf; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + attack + decay);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    n.connect(f).connect(g).connect(snd.master); n.start(t, Math.random() * 1.2); n.stop(t + attack + decay + 0.05);
  }
  /* a pitched blip that slides from f0 to f1 */
  function tone(type, f0, f1, peak, attack, decay, delay) {
    const c = snd.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(snd.master); o.start(t); o.stop(t + attack + decay + 0.05);
  }
  let gunAt = 0, boomAt = 0;
  SW.sfx = {
    gun(rocket) { if (!audible()) return; const n = performance.now(); if (n - gunAt < 48) return; gunAt = n; if (rocket) burst('bandpass', 1100, 350, 0.8, 0.13, 0.004, 0.16); else { burst('bandpass', 2400, 1000, 0.9, 0.2, 0.003, 0.06); tone('square', 160, 70, 0.06, 0.002, 0.05); } },
    missile() { if (!audible()) return; burst('bandpass', 420, 2800, 0.7, 0.32, 0.06, 1.3); tone('sawtooth', 90, 220, 0.05, 0.05, 0.5); },
    boom(k) { if (!audible()) return; const n = performance.now(); if (n - boomAt < 90) return; boomAt = n; k = Math.min(1.4, Math.max(0.3, k || 1)); burst('lowpass', 1600, 70, 0.4, 0.55 * k, 0.006, 0.9 + 0.6 * k); tone('sine', 90, 30, 0.45 * k, 0.004, 0.6 + 0.3 * k); },
    hit() { if (!audible()) return; tone('triangle', 1500, 650, 0.07, 0.002, 0.07); },
    arm(on) { if (!audible()) return; if (on) { tone('square', 620, 620, 0.05, 0.004, 0.07); tone('square', 930, 930, 0.05, 0.004, 0.1, 0.11); } else tone('square', 520, 380, 0.05, 0.004, 0.14); },
    beep() { if (!audible()) return; tone('sine', 1040, 1040, 0.05, 0.006, 0.16); },
    spool() { if (!audible()) return; burst('bandpass', 240, 1900, 1.4, 0.2, 1.7, 1.5); },
    /* distant thunder: a long low roll */
    thunder() { if (!audible()) return; burst('lowpass', 420, 60, 0.6, 0.22, 0.25, 3.2); tone('sine', 52, 34, 0.12, 0.3, 2.6); },
    /* the pressure hatch: the latch, a hiss of air, and the thud as it comes to its stop */
    hatch(open) { if (!audible()) return; tone('square', 150, 95, 0.045, 0.003, 0.08); burst('lowpass', 900, 220, 0.6, 0.1, 0.004, 0.22); burst('highpass', 3200, 5200, 0.5, 0.045, 0.06, open ? 0.9 : 0.5); tone('sine', 72, 48, 0.12, 0.004, 0.32, open ? 1.05 : 0.65); },
    /* the hold door rumbling along its track */
    slide() { if (!audible()) return; burst('bandpass', 170, 260, 2.2, 0.07, 0.3, 1.3); tone('sine', 52, 58, 0.04, 0.25, 1.2); tone('sine', 92, 46, 0.09, 0.004, 0.25, 1.55); },
    /* landing gear: an unlock clack, a servo whine, and the leg locking home */
    gear(up) { if (!audible()) return; burst('lowpass', 800, 160, 0.6, 0.07, 0.004, 0.16); tone('sawtooth', up ? 300 : 430, up ? 520 : 260, 0.022, 0.15, 1.5); tone('sine', 115, 50, 0.11, 0.004, 0.24, 1.75); },
    /* touchdown: a heavy thump through the hull and a creak from the legs */
    touchdown() { if (!audible()) return; tone('sine', 78, 36, 0.32, 0.004, 0.45); burst('lowpass', 1200, 90, 0.5, 0.2, 0.004, 0.55); tone('triangle', 210, 150, 0.025, 0.05, 0.35, 0.14); },
  };

  /* ================= shareable state: #view-mode-sky[-armorNN][-render] ================= */
  const VIEWS = ['hero', 'side', 'top', 'front', 'engines', 'cockpit', 'drone'], FLIGHT = ['landed', 'hover', 'cruise', 'hangar'];
  const armor = $('#armor');
  function stateName() {
    const v = api.view(), h = api.hour(), named = Object.keys(SW.TIME_NAMES).find((n) => Math.abs(SW.TIME_NAMES[n] - h) < 0.01);
    const parts = [VIEWS.includes(v) ? v : 'free', api.st.mode, named || 't' + hhmm(h).replace(':', '')];
    if (api.storm()) parts.push('storm');
    if (api.ship && api.ship() === '05') parts.push('ship05');
    if (SW.extraTokens && !(api.ship && api.ship() === '05')) parts.push(...SW.extraTokens());
    const a = Math.round(+armor.value); if (a > 0) parts.push('armor' + a);
    if (api.renderMode() !== 'final') parts.push(api.renderMode());
    for (const keep of ['lite', 'legacy', 'embed', 'kiosk']) if (location.hash.slice(1).split('-').indexOf(keep) >= 0) parts.push(keep);
    return parts.join('-');
  }
  let pendingView = null, written = '';
  function applyHash() {
    const tok = location.hash.replace(/^#/, '').toLowerCase().split('-').filter(Boolean);
    if (!tok.length || location.hash.slice(1) === written) return;
    for (const t of tok) {
      if (VIEWS.includes(t)) pendingView = t;
      else if (FLIGHT.includes(t)) api.setMode(t);
      else if (SW.TIME_NAMES[t] !== undefined) api.setHour(SW.TIME_NAMES[t]);
      else if (/^t\d{4}$/.test(t)) api.setHour(+t.slice(1, 3) + +t.slice(3, 5) / 60);
      else if (t === 'storm') { api.setStorm(true); syncStorm(); }
      else if (t === 'ship05' && api.setShip) api.setShip('05');
      else if (/^armor\d{1,3}$/.test(t)) { armor.value = Math.min(100, +t.slice(5)); armor.dispatchEvent(new Event('input', { bubbles: true })); }
      else if (MODES.includes(t)) setRender(t, true);
    }
    if (pendingView && !api.introOn()) { api.setView(pendingView); pendingView = null; }
  }
  setRender(api.renderMode(), true);
  SW.renderUI = (m) => setRender(m, true);
  window.addEventListener('hashchange', applyHash);
  applyHash();
  let lastWrite = 0;
  function writeHash(now) {
    if (now - lastWrite < 600 || api.introOn() || pendingView) return;
    lastWrite = now;
    const name = stateName();
    if (name === written || name === location.hash.slice(1)) { written = name; return; }
    written = name;
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* the frame may not allow it; the scene still works */ }
  }

  /* ================= keys and frame loop ================= */
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (UI.isOpen && UI.isOpen())) return;
    const tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === 'v') setRender(MODES[(MODES.indexOf(api.renderMode()) + 1) % MODES.length]);
    else if (k === 'm') soundBtn.click();
    else if (k === 'w') stormBtn.click();
    else if (k === 'i') $('#info').click();
    else if (k === 'escape' && !menu.hidden) openMenu(false);
    else if (k === 'escape' && !tMenu.hidden) openTime(false);
  });

  function loop(now) {
    if (pendingView && !api.introOn()) { api.setView(pendingView); pendingView = null; }
    const target = api.introOn() ? 0 : SW.smooth(0.12, 0.55, api.st.ex);
    callA = reduce ? target : callA + (target - callA) * 0.2;
    const show = callA > 0.01;
    if (show) layoutCallouts(callA);
    else if (lastShow) layer.style.opacity = '0';
    if (show !== lastShow) document.body.classList.toggle('exploded', show);
    lastShow = show;
    updateSound(now); writeHash(now);
    requestAnimationFrame(loop);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => CALLS.forEach((c) => { c.w = 0; }));
  requestAnimationFrame(loop);
});
