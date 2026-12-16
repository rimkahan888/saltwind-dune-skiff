/* tune.js: a panel of sliders over the look, for dialling it in by eye. Each value scales one effect on top of what
   the time of day sets (100% is the built-in look). Saved in this browser; Copy gives the numbers as text. The
   values are read every frame by post.js, scene.js, app.js, vapor.js and interior.js through SW.tune. */
window.SW.whenReady(function () {
  const SW = window.SW, $ = (s) => document.querySelector(s), body = document.body;
  const DEFS = [
    ['Colour', [['ev', 'Exposure', -1, 1, 0.05, 0, 'ev'], ['sat', 'Saturation', 0.5, 1.5, 0.01, 1], ['con', 'Contrast', -0.1, 0.3, 0.01, 0, 'add'], ['split', 'Tint of the hour', 0, 2, 0.01, 1], ['bloom', 'Bloom', 0, 2.5, 0.01, 1]]],
    ['Sky', [['glow', 'Horizon glow', 0, 2, 0.01, 1], ['clouds', 'Low clouds', 0, 2, 0.01, 1], ['cloudSh', 'Cloud shadows', 0, 2, 0.01, 1], ['milky', 'Milky Way', 0, 3, 0.01, 1]]],
    ['Effects', [['flare', 'Lens flare', 0, 2, 0.01, 1], ['blur', 'Motion blur', 0, 2, 0.01, 1], ['vapor', 'Wingtip vapour', 0, 2, 0.01, 1], ['shimmer', 'Heat shimmer', 0, 2, 0.01, 1], ['dirt', 'Lens dirt', 0, 2, 0.01, 1], ['aa', 'Edge smoothing', 0, 1, 0.01, 1]]],
    ['Cockpit', [['interior', 'Cabin lights', 0, 2, 0.01, 1]]],
  ];
  const T = (SW.tune = {});
  for (const [, rows] of DEFS) for (const r of rows) T[r[0]] = r[5];
  try { const s = JSON.parse(localStorage.getItem('sw-tune') || '{}'); for (const k in s) if (k in T && typeof s[k] === 'number') T[k] = s[k]; } catch (e) { /* storage blocked */ }
  const save = () => { try { localStorage.setItem('sw-tune', JSON.stringify(T)); } catch (e) { /* storage blocked */ } };
  const fmt = (r, v) => (r[6] === 'ev' ? (v > 0 ? '+' : '') + v.toFixed(2) + ' EV' : r[6] === 'add' ? (v > 0 ? '+' : '') + Math.round(v * 100) : Math.round(v * 100) + '%');

  /* ---------- the panel ---------- */
  const panel = document.createElement('section');
  panel.className = 'tune panel'; panel.id = 'tune'; panel.hidden = true; panel.setAttribute('aria-label', 'Tune the look');
  let html = '<div class="tn-head"><h2>Tune the look</h2><button type="button" class="ico x" id="tnClose" aria-label="Close"><svg class="i"><use href="#i-close"/></svg></button></div>';
  for (const [sec, rows] of DEFS) {
    html += '<p class="pt-cap">' + sec + '</p>';
    for (const r of rows) html += '<label class="tn-row"><span>' + r[1] + '<output data-out="' + r[0] + '"></output></span><input type="range" data-tune="' + r[0] + '" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '"></label>';
  }
  html += '<div class="row-btns"><button type="button" class="btn" id="tnReset">Reset</button><button type="button" class="btn" id="tnCopy">Copy values</button></div>';
  panel.innerHTML = html;
  ($('#hud') || body).appendChild(panel);
  const rowOf = (k) => { for (const [, rows] of DEFS) for (const r of rows) if (r[0] === k) return r; };
  function sync() {
    panel.querySelectorAll('[data-tune]').forEach((el) => { const k = el.dataset.tune; el.value = T[k]; const r = rowOf(k);
      el.style.setProperty('--v', ((T[k] - r[2]) / (r[3] - r[2])) * 100 + '%'); panel.querySelector('[data-out="' + k + '"]').textContent = fmt(r, T[k]); });
  }
  panel.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.tune; if (!k) return;
    T[k] = +e.target.value; const r = rowOf(k);
    e.target.style.setProperty('--v', ((T[k] - r[2]) / (r[3] - r[2])) * 100 + '%'); panel.querySelector('[data-out="' + k + '"]').textContent = fmt(r, T[k]); save();
  });
  /* double-click a slider to put just that one back */
  panel.addEventListener('dblclick', (e) => { const k = e.target.dataset && e.target.dataset.tune; if (!k) return; T[k] = rowOf(k)[5]; sync(); save(); });
  $('#tnReset').addEventListener('click', () => { for (const [, rows] of DEFS) for (const r of rows) T[r[0]] = r[5]; sync(); save(); if (SW.ui) SW.ui.toast('Back to the built-in look'); });
  $('#tnCopy').addEventListener('click', async () => {
    const txt = DEFS.map(([sec, rows]) => sec + ': ' + rows.map((r) => r[1] + ' ' + fmt(r, T[r[0]])).join(', ')).join('\n');
    try { await navigator.clipboard.writeText(txt); if (SW.ui) SW.ui.toast('Values copied'); } catch (e) { if (SW.ui) SW.ui.toast('Copying is not allowed here'); }
  });
  function open(on) { panel.hidden = !on; body.classList.toggle('tuning', on); if (on) { sync(); panel.querySelector('input').focus(); } }
  $('#tnClose').addEventListener('click', () => open(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); open(false); } });
  const btn = $('#tuneBtn'); if (btn) btn.addEventListener('click', () => open(panel.hidden));
  SW.tunePanel = { open, sync };
  sync();
});
