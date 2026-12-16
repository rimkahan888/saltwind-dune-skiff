/* paint.js: the paint shop. Five preset schemes or any two colours of your own, a pattern drawn on the hull
   markings sheet (plain, stripes, chevrons, desert camouflage, splinter), and a finish (gloss, matte, metallic,
   pearl). The choice is remembered in this browser and carried in the address, so a shared link opens on the
   same paint job. */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  /* light: the preset's body is dark, so lettering is drawn in cream (the wingman reads this too) */
  const PRESETS = {
    saltwind: { name: 'Saltwind', a: '#D6C7A4', b: '#D44A3A' },
    patrol: { name: 'Desert patrol', a: '#C2B08A', b: '#56603A' },
    runner: { name: 'Night runner', a: '#3B3F45', b: '#E5604C', light: true },
    glacier: { name: 'Glacier', a: '#E6EAEC', b: '#2E6DB0' },
    racer: { name: 'Racer', a: '#E7C23A', b: '#25272B' },
  };
  /* ship 05 has its own schemes and its own saved paint job; patterns are the skiff's alone */
  const PRESETS05 = {
    hivis: { name: 'High-vis', a: '#E5A914', b: '#CC2D1E' },
    rescue: { name: 'Rescue', a: '#D9482B', b: '#E8E2D2' },
    sand: { name: 'Sand', a: '#C9A86E', b: '#3E4A2C' },
    ice: { name: 'Ice', a: '#E6EAEC', b: '#2E6DB0' },
    night: { name: 'Night', a: '#3B3F45', b: '#E5A914' },
  };
  const PATTERNS = { plain: ['Plain', 'n'], stripes: ['Stripes', 's'], chevron: ['Chevrons', 'v'], camo: ['Camo', 'c'], splinter: ['Splinter', 'z'] };
  /* x: matte, y: metallic flake, z: clear coat, w: pearl */
  const FINISHES = { gloss: ['Gloss', 'g', [0, 0, 1, 0]], matte: ['Matte', 'm', [1, 0, 0, 0]], metallic: ['Metallic', 'k', [0, 1, 1, 0]], pearl: ['Pearl', 'p', [0, 0, 1, 1]] };
  const hexLum = (h) => { const n = parseInt(h.slice(1), 16), f = (c) => { c /= 255; return c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const lin = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  SW.uni.livRef.value.set(lin(SW.PAL.cream[0]), lin(SW.PAL.red[0]));

  const btn = $('#livery'), menu = $('#liveryMenu');
  const Sk = { preset: 'saltwind', a: PRESETS.saltwind.a, b: PRESETS.saltwind.b, pattern: 'plain', finish: 'gloss', num: '', name: '' };
  const S5 = { preset: 'hivis', a: PRESETS05.hivis.a, b: PRESETS05.hivis.b, pattern: 'plain', finish: 'gloss' };
  let S = Sk, P = PRESETS;
  try { const o = JSON.parse(localStorage.getItem('sw-paint05') || 'null'); if (o) { S5.preset = PRESETS05[o.preset] ? o.preset : null; S5.a = /^#[0-9A-F]{6}$/i.test(o.a) ? o.a.toUpperCase() : S5.a; S5.b = /^#[0-9A-F]{6}$/i.test(o.b) ? o.b.toUpperCase() : S5.b; if (['gloss', 'matte', 'metallic', 'pearl'].includes(o.finish)) S5.finish = o.finish; } } catch (e) { /* storage blocked */ }
  const norm = (h) => (/^#?[0-9a-f]{6}$/i.test(h || '') ? '#' + h.replace('#', '').toUpperCase() : null);

  /* ---------- the panel ---------- */
  const presetBox = $('#ptPresets'), inA = $('#ptA'), inB = $('#ptB'), outA = $('#ptAOut'), outB = $('#ptBOut'), nameEl = $('#ptName');
  function presetButtons() {
    presetBox.textContent = '';
    for (const k in P) {
      const Q = P[k], b = document.createElement('button');
      b.type = 'button'; b.className = 'pt-sw'; b.dataset.preset = k; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', Q.name);
      b.dataset.tip = Q.name; b.style.setProperty('--a', Q.a); b.style.setProperty('--b', Q.b);
      b.addEventListener('click', () => { S.preset = k; S.a = Q.a; S.b = Q.b; apply(); });
      presetBox.appendChild(b);
    }
  }
  presetButtons();
  const seg = (box, table, key) => {
    for (const k in table) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset[key] = k; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<i class="pt-' + key + '-' + k + '"></i><span></span>'; b.lastChild.textContent = table[k][0];
      b.addEventListener('click', () => { S[key] = k; apply(); });
      box.appendChild(b);
    }
  };
  seg($('#ptPattern'), PATTERNS, 'pattern'); seg($('#ptFinish'), FINISHES, 'finish');
  /* colour pickers: dragging in the picker repaints live, at most once a frame */
  let raf = 0;
  const live = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; apply(); }); };
  inA.addEventListener('input', () => { S.a = norm(inA.value) || S.a; S.preset = null; live(); });
  inB.addEventListener('input', () => { S.b = norm(inB.value) || S.b; S.preset = null; live(); });
  $('#ptSwap').addEventListener('click', () => { [S.a, S.b] = [S.b, S.a]; S.preset = null; apply(); });
  $('#ptReset').addEventListener('click', () => { const k = S === S5 ? 'hivis' : 'saltwind'; Object.assign(S, { preset: k, a: P[k].a, b: P[k].b, pattern: 'plain', finish: 'gloss' }); apply(); });

  function open(on) {
    menu.hidden = !on; btn.setAttribute('aria-expanded', on);
    if (on) (menu.querySelector('.pt-sw[aria-checked="true"]') || menu.querySelector('button')).focus();
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); open(menu.hidden); });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('.menu-wrap')) open(false); });
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); open(false); btn.focus(); } });

  /* ---------- apply ---------- */
  const store = (o) => { try { localStorage.setItem('sw-paint', JSON.stringify(o)); } catch (e) { /* storage blocked */ } };
  function apply(quiet) {
    /* a custom pair that happens to match a preset is that preset */
    if (!S.preset) for (const k in P) if (P[k].a === S.a && P[k].b === S.b) S.preset = k;
    if (S === S5) { if (api.paint05) api.paint05({ a: S.a, b: S.b, finish: S.finish }); panel(); if (!quiet) { try { localStorage.setItem('sw-paint05', JSON.stringify(S5)); } catch (e) { /* storage blocked */ } } return; }
    const light = hexLum(S.a) < 0.12, factory = S.preset === 'saltwind' && S.pattern !== 'camo' && S.pattern !== 'splinter';
    SW.uni.livA.value.copy(SW.col(S.a)); SW.uni.livB.value.copy(SW.col(S.b)); SW.uni.livOn.value = factory ? 0 : 1;
    if (SW.uni.finish) SW.uni.finish.value.fromArray(FINISHES[S.finish][2]);
    api.details.setInk(light);
    if (SW.marks) SW.marks.set(S.b, light, { pattern: S.pattern, base: S.a, number: S.num || '', name: S.name || '' });
    if (SW.wingman) SW.wingman.sync(S.preset || 'custom', PRESETS);
    panel();
    if (!quiet) store({ preset: S.preset, a: S.a, b: S.b, pattern: S.pattern, finish: S.finish, num: S.num, name: S.name });
  }
  function panel() {
    const name = S.preset && P[S.preset] ? P[S.preset].name : 'Custom';
    nameEl.textContent = name + (S.pattern !== 'plain' ? ' · ' + PATTERNS[S.pattern][0] : '') + (S.finish !== 'gloss' ? ' · ' + FINISHES[S.finish][0] : '');
    $$('.pt-sw').forEach((b) => b.setAttribute('aria-checked', b.dataset.preset === S.preset));
    $$('[data-pattern]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pattern === S.pattern));
    $$('[data-finish]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.finish === S.finish));
    inA.value = S.a.toLowerCase(); inB.value = S.b.toLowerCase(); outA.textContent = S.a; outB.textContent = S.b;
    menu.style.setProperty('--a', S.a); menu.style.setProperty('--b', S.b);
    btn.dataset.tip = 'Paint: ' + name; btn.style.setProperty('--a', S.a); btn.style.setProperty('--b', S.b);
    if (document.activeElement !== inNum) inNum.value = Sk.num || ''; if (document.activeElement !== inNm) inNm.value = Sk.name || '';
    savedRow();
  }
  /* ---------- hull number and name (skiff only) ---------- */
  function cleanNum(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 6); }
  function cleanName(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9 .'&-]/g, '').replace(/\s+/g, ' ').slice(0, 22); }
  const inNum = $('#ptNum'), inNm = $('#ptNm');
  inNum.addEventListener('input', () => { const v = cleanNum(inNum.value); if (v !== inNum.value) inNum.value = v; Sk.num = v; if (S === Sk) live(); });
  inNm.addEventListener('input', () => { const v = cleanName(inNm.value); if (v !== inNm.value) inNm.value = v; Sk.name = v.trim(); if (S === Sk) live(); });
  /* ---------- saved paint jobs, a few per ship ---------- */
  const SAVED_KEY = 'sw-liveries', ship = () => (S === S5 ? '05' : 'skiff');
  const loadSaved = () => { try { const a = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const snap = () => ({ ship: ship(), preset: S.preset, a: S.a, b: S.b, pattern: S.pattern, finish: S.finish, num: S === Sk ? Sk.num : '', name: S === Sk ? Sk.name : '' });
  function useJob(j) { Object.assign(S, { preset: P[j.preset] ? j.preset : null, a: norm(j.a) || S.a, b: norm(j.b) || S.b, finish: FINISHES[j.finish] ? j.finish : 'gloss' }); if (S === Sk) { Sk.pattern = PATTERNS[j.pattern] ? j.pattern : 'plain'; Sk.num = cleanNum(j.num); Sk.name = cleanName(j.name); } apply(); }
  function savedRow() {
    const box = $('#ptSaved'); if (!box) return; const list = loadSaved().filter((j) => j.ship === ship()); box.textContent = '';
    if (!list.length) { const n = document.createElement('span'); n.className = 'pt-none'; n.textContent = 'None yet: press Save.'; box.appendChild(n); return; }
    list.forEach((j) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pt-sw'; b.style.setProperty('--a', j.a); b.style.setProperty('--b', j.b);
      const label = (j.preset && P[j.preset] ? P[j.preset].name : 'Custom') + (j.num ? ' ' + j.num : ''); b.dataset.tip = label + ' (right-click to remove)'; b.setAttribute('aria-label', 'Saved: ' + label);
      b.addEventListener('click', () => useJob(j));
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); const all = loadSaved(), i = all.findIndex((x) => JSON.stringify(x) === JSON.stringify(j)); if (i >= 0) all.splice(i, 1); try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); } catch (er) { /* storage blocked */ } savedRow(); });
      box.appendChild(b); });
  }
  $('#ptSave').addEventListener('click', () => { const all = loadSaved(), j = snap(); if (!all.some((x) => JSON.stringify(x) === JSON.stringify(j))) all.push(j);
    const mine = all.filter((x) => x.ship === j.ship); while (mine.length > 6) { all.splice(all.indexOf(mine.shift()), 1); }
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); } catch (e) { /* storage blocked */ } savedRow(); if (SW.ui) SW.ui.toast('Paint job saved in this browser'); });
  /* ---------- randomise: a pair of colours that read well together, and a random pattern and finish ---------- */
  $('#ptRand').addEventListener('click', () => {
    const hsl = (h, s2, l) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = 'hsl(' + h + ',' + s2 + '%,' + l + '%)'; return c.fillStyle.toUpperCase(); };
    const h = Math.random() * 360, dark = Math.random() < 0.35, a = hsl(h, 18 + Math.random() * 55, dark ? 16 + Math.random() * 14 : 55 + Math.random() * 28);
    const b = hsl((h + 150 + Math.random() * 60) % 360, 55 + Math.random() * 35, dark ? 55 + Math.random() * 15 : 30 + Math.random() * 20);
    S.preset = null; S.a = norm(a) || S.a; S.b = norm(b) || S.b; const pk = Object.keys(PATTERNS), fk = Object.keys(FINISHES);
    if (S === Sk) S.pattern = pk[Math.floor(Math.random() * pk.length)]; S.finish = fk[Math.floor(Math.random() * fk.length)]; apply(); });
  /* ---------- share code: the whole paint job in one short string ---------- */
  const toCode = () => { const j = snap(); return 'SW1-' + btoa(unescape(encodeURIComponent(JSON.stringify([j.ship, j.preset || '', j.a.slice(1), j.b.slice(1), j.pattern[0], j.finish[0], j.num, j.name])))).replace(/=+$/, '').replace(/\+/g, '.').replace(/\//g, '_'); };
  function fromCode(code) {
    try { const m = String(code).trim().match(/^SW1-([A-Za-z0-9._]+)$/); if (!m) return false; const b64 = m[1].replace(/\./g, '+').replace(/_/g, '/');
      const v = JSON.parse(decodeURIComponent(escape(atob(b64 + '==='.slice((b64.length + 3) % 4))))); if (!Array.isArray(v)) return false;
      const [sh, preset, a, b, pc, fc, num, name] = v; const pat = Object.keys(PATTERNS).find((k) => k[0] === pc) || 'plain', fin = Object.keys(FINISHES).find((k) => k[0] === fc) || 'gloss';
      if ((sh === '05') !== (S === S5) && api.setShip) api.setShip(sh === '05' ? '05' : 'skiff');
      useJob({ preset, a: '#' + a, b: '#' + b, pattern: pat, finish: fin, num, name }); return true; } catch (e) { return false; }
  }
  $('#ptCopy').addEventListener('click', () => { const c = toCode(), box = $('#ptCode'); box.value = c; box.select();
    const done = () => SW.ui && SW.ui.toast('Share code copied'), fail = () => SW.ui && SW.ui.toast('Share code is in the box: copy it from there');
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(done, fail); else fail(); } catch (e) { fail(); } });
  $('#ptApply').addEventListener('click', () => { const ok = fromCode($('#ptCode').value); if (SW.ui) SW.ui.toast(ok ? 'Paint job applied' : 'That is not a share code'); });
  $('#ptCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#ptApply').click(); });
  SW.paintCode = { make: toCode, use: fromCode };
  /* switching ship switches the paint shop over to that ship's schemes and paint job */
  function useShip(id) { const want = id === '05' ? S5 : Sk; if (S === want) return; S = want; P = S === S5 ? PRESETS05 : PRESETS; presetButtons(); panel(); }
  { const prev = SW.onShip; SW.onShip = (id) => { if (prev) prev(id); useShip(id); }; }
  if (api.paint05) api.paint05({ a: S5.a, b: S5.b, finish: S5.finish });

  /* ---------- shareable state ----------
     liv<name> for a preset; pt<body hex><accent hex> for colours of your own; pat<letter> and fin<letter> when
     they are not plain and gloss */
  const byChar = (table, c) => Object.keys(table).find((k) => table[k][1] === c);
  SW.extraTokens = () => {
    const t = [];
    if (S.preset && S.preset !== 'saltwind') t.push('liv' + S.preset);
    else if (!S.preset) t.push('pt' + S.a.slice(1).toLowerCase() + S.b.slice(1).toLowerCase());
    if (S.pattern !== 'plain') t.push('pat' + PATTERNS[S.pattern][1]);
    if (S.finish !== 'gloss') t.push('fin' + FINISHES[S.finish][1]);
    return t;
  };
  function fromHash() {
    const tok = location.hash.slice(1).toLowerCase().split('-');
    let hit = false;
    for (const t of tok) {
      if (t.indexOf('liv') === 0 && PRESETS[t.slice(3)]) { const P = PRESETS[t.slice(3)]; Object.assign(S, { preset: t.slice(3), a: P.a, b: P.b }); hit = true; }
      else if (/^pt[0-9a-f]{12}$/.test(t)) { Object.assign(S, { preset: null, a: norm(t.slice(2, 8)), b: norm(t.slice(8, 14)) }); hit = true; }
      else if (/^pat[a-z]$/.test(t) && byChar(PATTERNS, t[3])) { S.pattern = byChar(PATTERNS, t[3]); hit = true; }
      else if (/^fin[a-z]$/.test(t) && byChar(FINISHES, t[3])) { S.finish = byChar(FINISHES, t[3]); hit = true; }
    }
    return hit;
  }
  /* a link wins; otherwise the last paint job in this browser */
  if (!fromHash()) {
    try {
      const o = JSON.parse(localStorage.getItem('sw-paint') || 'null');
      if (o) { S.preset = PRESETS[o.preset] ? o.preset : null; S.a = norm(o.a) || S.a; S.b = norm(o.b) || S.b; if (PATTERNS[o.pattern]) S.pattern = o.pattern; if (FINISHES[o.finish]) S.finish = o.finish; S.num = cleanNum(o.num); S.name = cleanName(o.name); }
    } catch (e) { /* storage blocked or unreadable */ }
  }
  apply(true);
  if (api.ship && api.ship() === '05') useShip('05');
  window.addEventListener('hashchange', () => { if (S === Sk && fromHash()) apply(); });

  SW.livery = { get: () => Sk.preset || 'custom', set: (k) => { if (PRESETS[k]) { Object.assign(Sk, { preset: k, a: PRESETS[k].a, b: PRESETS[k].b }); apply(); } }, keys: Object.keys(PRESETS) };
  SW.paint = { state: Sk, apply, close: () => open(false) };
});
