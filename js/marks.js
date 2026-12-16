/* marks.js: hull markings drawn on the unrolled skin (x along the ship, angle around it): a flank stripe,
   a band behind the nose, the line name and the hull number. Redrawn in each livery's accent colour. */
(function () {
  const SW = window.SW, W = 2048, H = 1024;
  const FACE = 'Anton, Impact, "Arial Narrow", sans-serif';
  /* one sheet per ship: its hull number, and whether it carries the shark-mouth nose art */
  function makeSheet(number, noseArt) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), tex = SW.C.srgb(new THREE.CanvasTexture(cv));
  tex.flipY = false; tex.anisotropy = 4;
  const X = (x) => ((x + 4.7) / 9.3) * W, Y = (d) => ((d + 90) / 360) * H;
  /* starboard uses the angle as given, port mirrors it; text is mirrored too so it reads from outside */
  const both = (fn) => { fn((d) => Y(d), 1); fn((d) => Y(180 - d), -1); };
  const band = (x0, x1, c) => { g.fillStyle = c; g.fillRect(X(x0), Y(-40), X(x1) - X(x0), Y(220) - Y(-40)); };
  const stripe = (d0, d1, x0, x1, c) => { g.fillStyle = c; both((y) => { const a = y(d0), b = y(d1); g.fillRect(X(x0), Math.min(a, b), X(x1) - X(x0), Math.abs(b - a)); }); };
  const text = (s, x, d, hDeg, c) => { both((y, side) => { g.save(); g.translate(X(x), y(d)); g.scale(side * 3.1, -side); g.font = (hDeg / 360) * H + 'px ' + FACE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); }); };
  let last = ['#D44A3A', false, null];
  /* ---- patterns: drawn first, under the stripes and lettering, so the wear chips them like any paint ----
     Each surface is painted in metres on a small canvas of its own and then stretched onto its part of the
     sheet: the hull's starboard half (mirrored for port), the main wings and the winglets. The sheet is far
     from square on the wings (chord across, span up), so drawing in metres keeps blobs round on every part. */
  const pc = document.createElement('canvas'), pg = pc.getContext('2d');
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const css = (c) => 'rgb(' + c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',') + ')';
  const mixC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), shade = (a, k) => a.map((v) => v * k);
  /* surfaces in metres: [width, height, sheet rect x, y, w, h] */
  const SURF = {
    hull: [9.3, 3.0, 0, 0, W, H / 2],
    wing: [2.6, 6.7, 0.02 * W, 0.89 * H, 0.96 * W, 0.1 * H],
    let: [3.0, 2.5, 0.02 * W, 0.02 * H, 0.96 * W, 0.1 * H],
  };
  function blob(c, x, y, r, R) {
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R() * 0.5, rr = r * (0.55 + R() * 0.75); pts.push([x + Math.cos(a) * rr * 1.25, y + Math.sin(a) * rr * 0.85]); }
    c.beginPath();
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m0 = mid(pts[n - 1], pts[0]);
    c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], q = mid(p, pts[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
    c.fill();
  }
  function shard(c, x, y, r, R) {
    const n = 3 + Math.floor(R() * 2), a0 = R() * Math.PI;
    c.beginPath();
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2 + (R() - 0.5) * 0.9, rr = r * (0.5 + R() * 1.1) * (i % 2 ? 0.45 : 1.25); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  /* paint one surface: fn draws in metres onto a canvas sized for it, which is then laid onto the sheet */
  function surface(key, fn, mirror) {
    const [mw, mh, sx, sy, sw, sh] = SURF[key], ppm = 110;
    pc.width = Math.round(mw * ppm); pc.height = Math.round(mh * ppm);
    pg.setTransform(ppm, 0, 0, ppm, 0, 0); pg.clearRect(0, 0, mw, mh);
    fn(pg, mw, mh);
    g.drawImage(pc, sx, sy, sw, sh);
    if (mirror) { g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(pc, sx, sy, sw, sh); g.restore(); }
  }
  function pattern(kind, baseHex, accent) {
    if (!kind || kind === 'plain') return;
    const A = hexRGB(baseHex), B = hexRGB(accent);
    const R = SW.rng(kind === 'camo' ? 4242 : 977);
    if (kind === 'camo' || kind === 'splinter') {
      /* three tones over the body colour: a deep one, one leaning to the accent, and a pale one */
      const dark = mixC(A, [40, 36, 30], 0.42), mid = mixC(shade(A, 0.86), B, 0.3), pale = mixC(A, [250, 244, 230], 0.28);
      const tones = kind === 'camo' ? [[mid, 1.0, 18], [dark, 0.85, 14], [pale, 0.6, 10]] : [[mid, 1.1, 22], [dark, 0.9, 18], [pale, 0.7, 12]];
      const draw = kind === 'camo' ? blob : shard;
      for (const key of ['hull', 'wing', 'let']) surface(key, (c, w, h) => {
        c.fillStyle = css(A); c.fillRect(0, 0, w, h);
        for (const [col, size, count] of tones) {
          c.fillStyle = css(col); const k = Math.max(3, Math.round(count * (w * h) / 28));
          for (let i = 0; i < k; i++) draw(c, R() * w, R() * h, size * (0.6 + R() * 0.6), R);
        }
      }, key === 'hull');
      return;
    }
    if (kind === 'stripes') {
      /* twin stripes down the spine and a pinstripe low on each flank; the wings already carry racing stripes */
      g.fillStyle = accent;
      const Yd = (d) => ((d + 90) / 360) * H, Xm = (x) => ((x + 4.7) / 9.3) * W;
      for (const [d0, d1] of [[75, 86], [94, 105]]) g.fillRect(Xm(-4.5), Yd(d0), Xm(3.05) - Xm(-4.5), Yd(d1) - Yd(d0));
      g.fillStyle = css(shade(B, 0.8));
      for (const d of [-8, 188]) g.fillRect(Xm(-4.2), Yd(d) - 5, Xm(2.85) - Xm(-4.2), 10);
      return;
    }
    if (kind === 'chevron') {
      /* bold chevrons pointing forward along the flanks, and on the wings, swept with the leading edge */
      surface('hull', (c, w, h) => {
        c.fillStyle = accent;
        for (const x0 of [2.3, 3.2, 4.1]) { c.beginPath(); c.moveTo(x0, 0.35); c.lineTo(x0 + 1.05, 1.55); c.lineTo(x0, 2.75); c.lineTo(x0 - 0.42, 2.75); c.lineTo(x0 + 0.63, 1.55); c.lineTo(x0 - 0.42, 0.35); c.closePath(); c.fill(); }
      }, true);
      for (const key of ['wing', 'let']) surface(key, (c, w, h) => {
        c.fillStyle = accent;
        for (const u of [0.32, 0.62]) { c.beginPath(); c.moveTo(w * u, 0); c.lineTo(w * (u + 0.13), h * 0.5); c.lineTo(w * u, h); c.lineTo(w * (u - 0.09), h); c.lineTo(w * (u + 0.04), h * 0.5); c.lineTo(w * (u - 0.09), 0); c.closePath(); c.fill(); }
      });
    }
  }
  function draw(accent, light, opts) {
    last = [accent, light, opts || null];
    const ink = light ? '#EFE4CC' : '#26221E';
    g.clearRect(0, 0, W, H);
    if (opts && opts.pattern) pattern(opts.pattern, opts.base || '#D6C7A4', accent);
    /* black accents: engine cowl band, lower hull, anti-glare panel ahead of the canopy */
    const BLACK = '#1B1C1F';
    band(-4.56, -3.95, BLACK); stripe(-38, -15, -3.95, 2.9, BLACK);
    g.fillStyle = BLACK; g.fillRect(X(3.2), Y(60), X(4.46) - X(3.2), Y(120) - Y(60));
    band(2.9, 3.15, accent);
    const LV = SW.skCfg ? SW.skCfg().liv : 0;
    /* tactical refit: the nose band becomes a hazard edge */
    if (LV > 1) {
        g.save(); g.beginPath(); g.rect(X(2.9), Y(-40), X(3.15) - X(2.9), Y(220) - Y(-40)); g.clip(); g.fillStyle = '#E2B23C'; g.fillRect(X(2.9), Y(-40), X(3.15) - X(2.9), Y(220) - Y(-40)); g.fillStyle = '#1B1C1F';
        for (let d = -40; d < 220; d += 9) { g.beginPath(); g.moveTo(X(2.9), Y(d)); g.lineTo(X(3.15), Y(d + 4.5)); g.lineTo(X(3.15), Y(d + 9)); g.lineTo(X(3.15), Y(d + 4.5)); g.closePath(); g.fill(); } g.restore();
    }
    stripe(1, 8, -4.45, 2.9, accent); stripe(9.6, 10.8, -4.45, 2.9, ink);
    /* the name and hull number can be the visitor's own (paint shop) */
    text((opts && opts.name) || 'SALTWIND EXPEDITIONS', 0.85, 25, 11, ink); text((opts && opts.number) || number, -3.15, 59, 19, ink);
    /* wings: twin racing stripes from root to tip, one thick and one thin. They follow the rear edge and
       narrow with the wing. Black on a bright wing, cream on a dark one. */
    const n = parseInt(accent.slice(1), 16), lum = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    g.fillStyle = lum < 0.2 ? '#EFE4CC' : '#26221E';
    const wu = (u) => (0.02 + u * 0.96) * W, wv = (v) => (0.89 + v * 0.1) * H;
    for (const [u0, u1] of [[0.2, 0.36], [0.44, 0.5]]) g.fillRect(wu(u0), wv(0.05), wu(u1) - wu(u0), wv(0.955) - wv(0.05));
    /* lower winglets: the same pair of stripes, on their own strip of the sheet */
    const lv = (v) => (0.02 + v * 0.1) * H;
    /* kept clear of the dark trim strip that runs up the middle of the winglet, and a little wider so they read from a distance */
    for (const [u0, u1] of [[0.14, 0.4], [0.6, 0.7]]) g.fillRect(wu(u0), lv(0.04), wu(u1) - wu(u0), lv(0.9) - lv(0.04));
    /* nose art: a shark mouth and eye on each side, drawn in a unit box stretched over the nose plates */
    const art = (x0, x1, d0, d1, fn) => both((y) => { g.save(); const yb = y(d0), yt = y(d1); g.transform(X(x1) - X(x0), 0, 0, yt - yb, X(x0), yb); fn(); g.restore(); });
    if (noseArt) art(3.25, 4.42, -36, -3, () => {
      const mouth = () => { g.beginPath(); g.moveTo(0, 0.62); g.quadraticCurveTo(0.55, 1.02, 1, 0.74); g.quadraticCurveTo(0.6, 0, 0.12, 0.1); g.quadraticCurveTo(0.22, 0.42, 0, 0.62); g.closePath(); };
      mouth(); g.fillStyle = '#A8221A'; g.fill(); g.save(); mouth(); g.clip(); g.fillStyle = '#F3EBD8';
      for (let i = 0; i < 8; i++) { const x = 0.06 + i * 0.125; g.beginPath(); g.moveTo(x, 1.05); g.lineTo(x + 0.11, 1.05); g.lineTo(x + 0.055, 0.6 + i * 0.012); g.fill(); g.beginPath(); g.moveTo(x + 0.06, -0.05); g.lineTo(x + 0.17, -0.05); g.lineTo(x + 0.115, 0.3 + i * 0.03); g.fill(); }
      g.restore(); mouth(); g.lineWidth = 0.035; g.strokeStyle = '#1B1C1F'; g.stroke();
    });
    if (noseArt) art(3.9, 4.26, 9, 23, () => { g.fillStyle = '#F3EBD8'; g.beginPath(); g.ellipse(0.5, 0.5, 0.48, 0.42, 0, 0, 7); g.fill(); g.fillStyle = '#1B1C1F'; g.beginPath(); g.ellipse(0.62, 0.5, 0.2, 0.3, 0, 0, 7); g.fill(); g.lineWidth = 0.06; g.strokeStyle = '#1B1C1F'; g.beginPath(); g.ellipse(0.5, 0.5, 0.48, 0.42, 0, 0, 7); g.stroke(); });
    /* tally marks beside the canopy and a couple of stencils */
    g.fillStyle = ink;
    both((y) => { for (let i = 0; i < 9; i++) { const a = y(49), b = y(55); g.fillRect(X(3.36 + i * 0.1 + (i > 4 ? 0.08 : 0)), Math.min(a, b), X(0.045) - X(0), Math.abs(b - a)); } });
    text('NO STEP', -2.5, 66, 3.6, ink); text('DANGER  ARMED', 1.3, -8, 3.4, accent);
    /* access panels with a rivet at each corner, and a few service stencils */
    both((y) => { g.strokeStyle = 'rgba(28, 24, 20, 0.5)'; g.lineWidth = Math.max(1.5, W / 1100); g.fillStyle = 'rgba(28, 24, 20, 0.6)';
      for (const [x0, x1, d0, d1] of [[-3.35, -2.75, 8, 22], [1.5, 2.05, -34, -20], [-0.5, 0.15, 38, 50], [-1.95, -1.45, -14, -2]]) { const a = y(d0), b = y(d1); g.strokeRect(X(x0), Math.min(a, b), X(x1) - X(x0), Math.abs(b - a));
        for (const xx of [x0 + 0.04, x1 - 0.04]) for (const dd of [d0 + 1.5, d1 - 1.5]) { g.beginPath(); g.arc(X(xx), y(dd), Math.max(1.2, W / 1700), 0, 7); g.fill(); } } });
    /* refit markings: body lines along the flanks, a spec block reversed out of the black lower band, panel codes,
       and for the tactical refit chevrons on the shoulders and a hazard edge on the nose band */
    if (LV) {
      const CRM = '#EFE4CC';
      /* body lines either side of a spec line that runs between the flank stripes and the name */
      stripe(12.4, 12.8, -4.45, 2.85, ink); stripe(17.6, 18.0, -4.45, 2.2, accent);
      text('SALTWIND DUNE SKIFF   ·   SK-07   ·   MTOW 18.4 T   ·   9 × TURBOFAN   ·   CREW 2', -0.75, 15.2, 2.0, ink);
      both((y) => { g.fillStyle = ink; for (let i = 0; i < 22; i++) { const x = -4.3 + i * 0.045; if (i % 3 !== 2) g.fillRect(X(x), Math.min(y(13.6), y(16.8)), X(0.024) - X(0), Math.abs(y(16.8) - y(13.6))); } });
      text('LOT 26-11   ·   HULL ARMOUR CL.4   ·   SERVICE 400 H', -1.6, -27, 1.9, CRM);
      for (const [c, x, d] of [['A-14', -3.6, 50], ['A-15', -1.9, 50], ['B-02', -0.4, 64], ['C-07', 1.2, 36], ['C-08', 2.3, 36], ['D-21', -2.8, 18], ['D-22', 0.1, 18], ['K-3', -3.2, -2]]) text(c, x, d, 1.9, ink);
      if (LV > 1) {
        both((y) => { g.fillStyle = accent; for (let i = 0; i < 4; i++) { const x0 = -3.9 + i * 0.32; g.beginPath(); g.moveTo(X(x0), y(30)); g.lineTo(X(x0 + 0.16), y(36)); g.lineTo(X(x0), y(42)); g.lineTo(X(x0 - 0.1), y(42)); g.lineTo(X(x0 + 0.06), y(36)); g.lineTo(X(x0 - 0.1), y(30)); g.closePath(); g.fill(); } });
      }
    }
    text('FUEL · JET A-1', -3.05, 3, 2.6, ink); text('RESCUE', -0.17, 56, 3.0, accent); text('GROUND HERE', 1.78, -40, 2.3, ink); text('DO NOT PAINT', 3.0, 31, 2.1, ink);
    tex.needsUpdate = true;
  }
  draw(last[0], last[1]);
  if (document.fonts && document.fonts.load) document.fonts.load('400 100px Anton').then(() => draw(last[0], last[1], last[2])).catch(() => {});
  return { tex, set: draw };
  }
  const main = makeSheet('SK-07', true); SW.uni.marks.value = main.tex;
  SW.marks = { set: main.set, make: makeSheet };
})();
