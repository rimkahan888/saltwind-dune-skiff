/* photo.js: composition tools for photo mode. A frame for the shape of the picture (free, 16:9, 3:2, 4:5, square,
   9:16, 2.39:1) that darkens what falls outside it and crops the capture to match; a rule-of-thirds grid;
   vignette and grain sliders; hiding the wingman; and a three-second timer. The look list and the capture itself
   live in experience.js; this file reads the frame when a capture is made. */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, $ = (s) => document.querySelector(s), body = document.body;
  const panel = $('#photo'), frame = $('#pframe'), box = $('#pbox'), count = $('#pcount');
  if (!panel || !frame || !box) return;
  const RATIOS = { free: 0, '16:9': 16 / 9, '3:2': 3 / 2, '4:5': 4 / 5, '1:1': 1, '9:16': 9 / 16, '2.39:1': 2.39 };
  const st = { ratio: 'free', grid: false, timer: false, wing: false, busy: false };
  const F = () => (api.S.post ? api.S.post.uniforms.final : null);
  const DEF = { vig: (SW.POST && SW.POST.vignette) || 0.2, grain: (SW.POST && SW.POST.grain) || 0.022 };
  const vig = $('#phVig'), grain = $('#phGrain'), vigOut = $('#vigOut'), grainOut = $('#grainOut');
  const setVig = () => { vigOut.textContent = vig.value; if (F()) F().uVig.value = +vig.value / 100; };
  const setGrain = () => { grainOut.textContent = grain.value; if (F()) F().uGrain.value = (+grain.value / 100) * 0.11; };
  vig.addEventListener('input', setVig); grain.addEventListener('input', setGrain);

  /* ---------- the frame ---------- */
  function place() {
    const r = RATIOS[st.ratio], W = window.innerWidth, H = window.innerHeight;
    frame.hidden = !(body.classList.contains('photo-on') && (r || st.grid));
    if (frame.hidden) return;
    /* the frame keeps clear of the panel along the bottom */
    const top = 16, bottom = panel.getBoundingClientRect().top - 14, side = 16, aw = W - 2 * side, ah = Math.max(80, bottom - top);
    let w = aw, h = ah;
    if (r) { if (aw / ah > r) w = ah * r; else h = aw / r; } else { w = W; h = H; }
    const x = r ? (W - w) / 2 : 0, y = r ? top + (ah - h) / 2 : 0;
    Object.assign(box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    box.classList.toggle('masked', !!r); box.classList.toggle('grid', st.grid);
  }
  window.addEventListener('resize', place);
  $('#phFrame').addEventListener('change', (e) => { st.ratio = e.target.value; place(); });
  const toggle = (btn, key, after) => btn.addEventListener('click', () => { st[key] = !st[key]; btn.setAttribute('aria-pressed', st[key]); if (after) after(); });
  toggle($('#phGrid'), 'grid', place);
  toggle($('#phWing'), 'wing', () => { if (SW.wingman) SW.wingman.hidden = st.wing; });
  toggle($('#phTimer'), 'timer');

  /* the capture is made of the whole canvas; this cuts it to the frame */
  SW.photoCrop = function (url, done) {
    const r = RATIOS[st.ratio];
    if (!r) { done(url); return; }
    const img = new Image();
    img.onload = () => {
      const cv = api.renderer.domElement.getBoundingClientRect(), b = box.getBoundingClientRect(), sx = img.width / cv.width, sy = img.height / cv.height;
      const c = document.createElement('canvas'); c.width = Math.round(b.width * sx); c.height = Math.round(b.height * sy);
      c.getContext('2d').drawImage(img, (b.left - cv.left) * sx, (b.top - cv.top) * sy, c.width, c.height, 0, 0, c.width, c.height);
      let out = ''; try { out = c.toDataURL('image/png'); } catch (e) { out = url; }
      done(out);
    };
    img.onerror = () => done(url);
    img.src = url;
  };
  /* timer: hold the click, count down, then let it through */
  panel.addEventListener('click', (e) => {
    const cap = e.target.closest && e.target.closest('#captureBtn');
    if (!cap || !st.timer || st.busy) return;
    e.stopPropagation(); e.preventDefault();
    st.busy = true; let n = 3; count.hidden = false; count.textContent = n;
    const step = () => {
      n--;
      if (n > 0) { count.textContent = n; setTimeout(step, 1000); return; }
      count.hidden = true; st.busy = false;
      const keep = st.timer; st.timer = false; cap.click(); st.timer = keep;
    };
    setTimeout(step, 1000);
  }, true);

  /* ---------- in and out of photo mode ---------- */
  let was = false;
  new MutationObserver(() => {
    const on = body.classList.contains('photo-on');
    if (on === was) return; was = on;
    if (on) { vig.value = Math.round(DEF.vig * 100); grain.value = Math.round((DEF.grain / 0.11) * 100); setVig(); setGrain(); requestAnimationFrame(place); return; }
    /* leaving: everything back as it was */
    if (F()) { F().uVig.value = DEF.vig; F().uGrain.value = DEF.grain; }
    if (SW.wingman) SW.wingman.hidden = false;
    st.wing = false; $('#phWing').setAttribute('aria-pressed', 'false');
    count.hidden = true; st.busy = false; place();
  }).observe(body, { attributes: true, attributeFilter: ['class'] });
});
