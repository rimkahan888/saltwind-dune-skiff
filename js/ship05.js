/* ship05.js: the second ship, "05". A compact heavy-lift hauler in high-vis yellow over a charcoal tube frame,
   built in code like the skiff and laid out from its handover sheet (8.5 m long, 4.8 m wide, 3.4 m high):
   - a tubular sub-frame (the chassis) with a machinery core and cables;
   - the "Reversed Spec" livery: a charcoal sweep along the floor with cream data plate and station ruler, italic marks, stencils;
   - "Hard Surface" body lines: panel seams and rivet rows, grey inset panels, marker lights, sawtooth duct rings, a raised bonnet;
   - "Blade Shards" on each cockpit side: wedge-shaped grey plates, a slatted vent, bolts, a red lamp and a yellow cheek;
   - a "Full Explorer" kit in detailed low poly, tactical finish: bull bar with winch and pod lamps, rails, cables, packs, roof spotlights,
     a fuel bottle, a satellite dome, a mast, cargo cases and solar panels on the fans;
   - a "Heavy Ranger" pilot in high poly: charcoal suit, drab rig and shoulder armour, thigh holster, yellow helmet with night vision and O2 mask;
   - an "Avionics Rack" back wall in the cockpit: racked units with live screens, status lights, toggles and a breaker panel;
   - a "Chamfer Nose" of angled flat panels (three-pane windscreen, flat side windows, black frames) on the "Roadster" layout: a wraparound windscreen, a full-width light bar, a wide intake and a splitter;
   - a "One Line" cabin shell in "Faceted Armour" angled panels: flat roof, floor rising in one straight line to the tail, charcoal shoulders, a fold along each side, triangles behind the fans;
   - roof details: a hatch with its ring marking, vents, a beacon and an aerial;
   - "Contra-Rotor" fans: twelve light-grey paddle blades over ten darker counter-rotating blades, a silver spinner with a cyan ring;
   - two "Chamfer" fan casings of angled flat panels (crease lines on every edge), level with the roof, on shoulder shafts, spinning, tilting up for a hover;
   - a tail thruster assembly: twin "Mixer Can" burners (fins, cooling holes, chevron edge, lobed mixer) in a "Stepped Wedge" housing of angled panels (narrow upper deck, charcoal ledge, triangular facets) under the "Serrated Fins" tail (diamond fins with charcoal leading edges and caps, sawtooth teeth on the fins and planks): two big upright
     slabs, a thick plank across the top and a square cover at each end;
   - "Armoured Sled" rear skids: twin struts in a faceted spat with a charcoal band and the livery sweep, on a faceted ski with charcoal side armour; they fold flat into a floor bay under yellow doors. A twin nose wheel folds.
   Every assembly is its own group, so the armor slider pulls the ship apart like its exploded drawing.
   Frame: the skiff's (+x forward, +y up, origin 3.475 m above the ground when landed); the ship itself is built
   lower, in an inner group, so its wheels meet the same ground. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  const GROUND = -3.475, FLOOR = -1.75, YOFF = GROUND - FLOOR;
  /* hull panel side profile (x, y): a slab leaning forward */
  const PANEL = [[-2.2, -0.75], [1.1, -0.75], [1.75, 1.15], [-1.55, 1.15]], PX0 = -2.2, PW = 3.95, PY1 = 1.15, PH = 1.9, LEAN = 0.65 / 1.9;

  /* ---------- geometry helpers ---------- */
  function polyGeo(faces, center) {
    const P = [], N = [], UV = [], I = [];
    for (const f of faces) {
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let cx = 0, cy = 0, cz = 0; for (const p of f) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= f.length; cy /= f.length; cz /= f.length;
      let pts = f;
      const c0 = typeof center === 'function' ? center(cx, cy, cz) : center;
      if (nx * (cx - c0[0]) + ny * (cy - c0[1]) + nz * (cz - c0[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; pts = f.slice().reverse(); }
      const b = P.length / 3;
      for (const p of pts) { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); UV.push(0, 0); }
      for (let i = 1; i < pts.length - 1; i++) I.push(b, b + i, b + i + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    return g;
  }
  function inset(poly, d) {
    const n = poly.length, lines = [];
    let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const s = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * s, ny = (dx / l) * s; lines.push([a[0] + nx * d, a[1] + ny * d, dx, dy]); }
    const out = [];
    for (let i = 0; i < n; i++) { const A = lines[(i + n - 1) % n], B = lines[i], den = A[2] * B[3] - A[3] * B[2];
      if (Math.abs(den) < 1e-9) { out.push([B[0], B[1]]); continue; }
      const t = ((B[0] - A[0]) * B[3] - (B[1] - A[1]) * B[2]) / den; out.push([A[0] + A[2] * t, A[1] + A[3] * t]); }
    return out;
  }
  /* the same, for a flat polygon anywhere in space */
  function inset3(poly, d) {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const n = new V3(nx, ny, nz).normalize(), o = new V3().fromArray(poly[0]), u = new V3().fromArray(poly[1]).sub(o).normalize(), v = new V3().crossVectors(n, u), p = new V3();
    const flat = poly.map((q) => { p.fromArray(q).sub(o); return [p.dot(u), p.dot(v)]; });
    return inset(flat, d).map(([a, b]) => [o.x + u.x * a + v.x * b, o.y + u.y * a + v.y * b, o.z + u.z * a + v.z * b]);
  }
  /* a convex outline in (x, y) extruded from z0 to z1 with chamfered edges */
  function prism(poly, z0, z1, b) {
    b = b || 0; const inn = b ? inset(poly, b) : poly, faces = [], n = poly.length;
    const r0 = inn.map(([x, y]) => [x, y, z1]), r1 = poly.map(([x, y]) => [x, y, z1 - b]), r2 = poly.map(([x, y]) => [x, y, z0 + b]), r3 = inn.map(([x, y]) => [x, y, z0]);
    faces.push(r0, r3);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n;
      faces.push([r1[i], r1[j], r2[j], r2[i]]);
      if (b) { faces.push([r0[i], r0[j], r1[j], r1[i]]); faces.push([r2[i], r2[j], r3[j], r3[i]]); } }
    let cx = 0, cy = 0; for (const [x, y] of poly) { cx += x; cy += y; }
    return polyGeo(faces, [cx / n, cy / n, (z0 + z1) / 2]);
  }
  const box = (x0, x1, y0, y1, z0, z1, b) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], Math.min(z0, z1), Math.max(z0, z1), b);

  /* ---------- markings ---------- */
  const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  function hazard(g, x, y, w, h, step) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#1D1E20';
    for (let k = -h; k < w + h; k += step * 2) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + step, y + h); g.lineTo(x + k + step + h, y); g.lineTo(x + k + h, y); g.fill(); }
    g.restore();
  }
  /* wear: sun-faded patches, grime run down from seams, chipped specks along the edges */
  function wear(g, W, H, seed, k) {
    const R = SW.rng(seed);
    for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, r = R.range(40, 150), gr = g.createRadialGradient(x, y, 0, x, y, r); const light = R() < 0.5;
      gr.addColorStop(0, light ? 'rgba(255, 226, 150, ' + 0.1 * k + ')' : 'rgba(90, 60, 10, ' + 0.1 * k + ')'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H * 0.8, l = R.range(20, 130), gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(50, 34, 8, ' + R.range(0.08, 0.2) * k + ')'); gr.addColorStop(1, 'rgba(50, 34, 8, 0)'); g.fillStyle = gr; g.fillRect(x, y, R.range(1.5, 5), l); }
    g.fillStyle = 'rgba(46, 44, 42, ' + 0.75 * k + ')';
    for (let i = 0; i < 240; i++) { const e = R() < 0.7, x = e ? (R() < 0.5 ? R() * W : (R() < 0.5 ? R.range(0, 26) : W - R.range(0, 26))) : R() * W, y = e ? (x > 26 && x < W - 26 ? (R() < 0.5 ? R.range(0, 22) : H - R.range(0, 30)) : R() * H) : R() * H; g.fillRect(x, y, R.range(1, 5), R.range(1, 3.5)); }
  }
  /* a hull panel's outer face. flip: the port side, laid out mirrored with the lettering the right way round */
  function drawSide(c, flip) {
    const g = c.getContext('2d'), W = c.width, H = c.height, M = W / PW;
    const X = (x) => { const u = ((x - PX0) / PW) * W; return flip ? W - u : u; }, Y = (y) => ((PY1 - y) / PH) * H, sx = flip ? -1 : 1;
    const rect = (x0, y1, w, h) => [Math.min(X(x0), X(x0 + w)), Y(y1), w * M, h * M];
    g.clearRect(0, 0, W, H);
    g.save(); g.beginPath(); inset(PANEL, 0.055).forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.clip();
    wear(g, W, H, flip ? 51 : 50, 1);
    /* ribbed skirt along the foot */
    g.fillStyle = 'rgba(30, 22, 6, 0.18)'; g.fillRect(0, Y(-0.5), W, 0.3 * M);
    g.strokeStyle = 'rgba(26, 20, 6, 0.7)'; g.lineWidth = 3; for (let x = -2.2; x < 1.3; x += 0.075) { g.beginPath(); g.moveTo(X(x + 0.085), Y(-0.5)); g.lineTo(X(x), Y(-0.75)); g.stroke(); }
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, Y(-0.5)); g.lineTo(W, Y(-0.5)); g.stroke();
    /* panel seams, leaning with the slab, and rivets */
    const lean = (x, y0, y1) => { g.beginPath(); g.moveTo(X(x + (y0 + 0.75) * LEAN), Y(y0)); g.lineTo(X(x + (y1 + 0.75) * LEAN), Y(y1)); g.stroke(); };
    g.strokeStyle = 'rgba(40, 28, 6, 0.55)'; g.lineWidth = 2.5; lean(0.42, -0.5, 1.2); lean(-1.55, -0.5, 1.2);
    g.beginPath(); g.moveTo(0, Y(0.98)); g.lineTo(W, Y(0.98)); g.stroke();
    g.fillStyle = 'rgba(50, 34, 8, 0.6)'; for (let x = -2.1; x < 1.8; x += 0.12) { g.beginPath(); g.arc(X(x), Y(1.02), 1.8, 0, 7); g.fill(); }
    /* the hatch with the roundel */
    { const [rx, ry, rw, rh] = rect(-1.55, 0.87, 0.9, 1.0); g.strokeStyle = 'rgba(28, 20, 4, 0.85)'; g.lineWidth = 3.5; g.beginPath(); const r = 0.07 * M; g.moveTo(rx + r, ry); g.arcTo(rx + rw, ry, rx + rw, ry + rh, r); g.arcTo(rx + rw, ry + rh, rx, ry + rh, r); g.arcTo(rx, ry + rh, rx, ry, r); g.arcTo(rx, ry, rx + rw, ry, r); g.closePath(); g.stroke();
      g.fillStyle = '#3B3B3D'; for (const [hx, hy] of [[-1.55, 0.7], [-1.55, 0.05], [-0.65, 0.4]]) g.fillRect(X(hx) - 6, Y(hy) - 9, 12, 18);
      const cx = X(-1.1), cy = Y(0.4), rr = 0.3 * M; g.strokeStyle = '#161616'; g.lineWidth = 0.05 * M; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke();
      g.fillStyle = '#161616'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + Math.round(0.36 * M) + 'px ' + FONT; g.fillText('05', cx, cy + 0.02 * M); }
    /* the recessed window panel */
    { const [rx, ry, rw, rh] = rect(0.72, 0.72, 0.42, 0.42); const gr = g.createLinearGradient(rx, ry, rx + rw, ry + rh); gr.addColorStop(0, '#B07C0C'); gr.addColorStop(0.5, '#F2C24A'); gr.addColorStop(1, '#F7D676'); g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
      g.strokeStyle = '#2A2010'; g.lineWidth = 4; g.strokeRect(rx, ry, rw, rh); }
    /* hazard ticks at the upper front corner and the lower rear, an arrow, placards, warnings, small print */
    hazard(g, Math.min(X(0.95), X(1.6)), Y(1.12), 0.65 * M, 0.09 * M, 0.045 * M);
    hazard(g, Math.min(X(-2.1), X(-1.6)), Y(-0.32), 0.5 * M, 0.09 * M, 0.045 * M);
    g.fillStyle = '#C9DD5A'; g.strokeStyle = '#5E6B1E'; g.lineWidth = 2;
    { const ax = X(0.3), ay = Y(0.52), s = sx; g.beginPath(); g.moveTo(ax - s * 0.2 * M, ay - 0.03 * M); g.lineTo(ax + s * 0.04 * M, ay - 0.03 * M); g.lineTo(ax + s * 0.04 * M, ay - 0.07 * M); g.lineTo(ax + s * 0.15 * M, ay); g.lineTo(ax + s * 0.04 * M, ay + 0.07 * M); g.lineTo(ax + s * 0.04 * M, ay + 0.03 * M); g.lineTo(ax - s * 0.2 * M, ay + 0.03 * M); g.closePath(); g.fill(); g.stroke(); }
    { const [rx, ry, rw, rh] = rect(-0.5, 0.82, 0.5, 0.11); g.fillStyle = '#D8D4C8'; g.fillRect(rx, ry, rw, rh); g.fillStyle = 'rgba(40, 40, 40, 0.65)'; for (let i = 0; i < 3; i++) g.fillRect(rx + 6, ry + 6 + i * 7, rw * (0.85 - i * 0.2), 2.2); }
    { const [rx, ry, rw, rh] = rect(-0.45, 0.66, 0.3, 0.07); g.fillStyle = '#E9D65A'; g.fillRect(rx, ry, rw, rh); g.strokeStyle = '#3A3210'; g.lineWidth = 1.5; g.strokeRect(rx, ry, rw, rh); }
    g.strokeStyle = '#161616'; g.lineWidth = 3;
    for (const [x, y] of [[1.0, -0.3], [-1.85, 0.2]]) { const cx = X(x), cy = Y(y), r = 0.07 * M; g.beginPath(); g.moveTo(cx - sx * r, cy - r); g.lineTo(cx + sx * r, cy); g.lineTo(cx - sx * r, cy + r); g.closePath(); g.stroke(); }
    g.fillStyle = 'rgba(25, 20, 10, 0.82)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = 'bold ' + Math.round(0.085 * M) + 'px ' + FONT; g.fillText('OPEN', X(-1.1), Y(-0.26)); g.fillText('23-23', X(1.25), Y(0.2));
    g.font = Math.round(0.06 * M) + 'px ' + FONT; g.fillText('SALTWIND EXPEDITIONS · HEAVY LIFT 05', X(-0.2), Y(0.5)); g.fillText('NO STEP', X(1.3), Y(1.0));
    g.restore();
  }
  /* the One Line cabin's side: the flat wall between the rounded roof and floor edges, x -2.0 to 0.75, y 0.02 to 0.97 */
  function drawSide2(c, flip) {
    const g = c.getContext('2d'), W = c.width, H = c.height, X0 = -2.0, LW = 2.75, Y1 = 0.97, LH = 0.95, M = W / LW;
    const X = (x) => { const u = ((x - X0) / LW) * W; return flip ? W - u : u; }, Y = (y) => ((Y1 - y) / LH) * H;
    g.clearRect(0, 0, W, H);
    wear(g, W, H, flip ? 61 : 60, 0.8);
    /* soft panel seams and a rivet line under the roof edge */
    g.strokeStyle = 'rgba(40, 28, 6, 0.45)'; g.lineWidth = 2.5; for (const x of [-1.0, 0.6]) { g.beginPath(); g.moveTo(X(x), Y(0.95)); g.lineTo(X(x), Y(0.04)); g.stroke(); }
    g.fillStyle = 'rgba(50, 34, 8, 0.55)'; for (let x = -1.95; x < 0.75; x += 0.12) { g.beginPath(); g.arc(X(x), Y(0.9), 1.8, 0, 7); g.fill(); }
    /* the hatch with the 05 roundel, aft of the fan */
    { const x0 = Math.min(X(-1.88), X(-1.08)), y0 = Y(0.88), w = 0.8 * M, h = 0.78 * M, r = 0.07 * M;
      g.strokeStyle = 'rgba(28, 20, 4, 0.85)'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + w, y0, x0 + w, y0 + h, r); g.arcTo(x0 + w, y0 + h, x0, y0 + h, r); g.arcTo(x0, y0 + h, x0, y0, r); g.arcTo(x0, y0, x0 + w, y0, r); g.closePath(); g.stroke();
      const cx = X(-1.48), cy = Y(0.5), rr = 0.27 * M; g.strokeStyle = '#161616'; g.lineWidth = 0.045 * M; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke();
      g.fillStyle = '#161616'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + Math.round(0.32 * M) + 'px ' + FONT; g.fillText('05', cx, cy + 0.02 * M);
      g.font = 'bold ' + Math.round(0.075 * M) + 'px ' + FONT; g.textBaseline = 'alphabetic'; g.fillText('OPEN', cx, Y(0.06)); }
    hazard(g, Math.min(X(-2.0), X(-1.92)) , Y(0.3), 0.06 * M, 0.25 * M, 0.04 * M);
    g.fillStyle = 'rgba(25, 20, 10, 0.82)'; g.textAlign = 'center'; g.font = Math.round(0.06 * M) + 'px ' + FONT;
    g.fillText('SALTWIND EXPEDITIONS · HEAVY LIFT 05', X(-0.2), Y(0.12));
    { const x0 = Math.min(X(-0.55), X(-0.1)), y0 = Y(0.9); g.fillStyle = '#D8D4C8'; g.fillRect(x0, y0, 0.45 * M, 0.1 * M); g.fillStyle = 'rgba(40, 40, 40, 0.65)'; for (let i = 0; i < 3; i++) g.fillRect(x0 + 6, y0 + 6 + i * 6, 0.45 * M * (0.85 - i * 0.2), 2); }
  }

  /* ================= "Reversed Spec" livery =================
     Lettering is painted on transparent canvases and projected flat onto copies of the hull's own triangles (pushed
     out a hair), so it wraps the curved shell exactly as it looks from the side or from above, and the body colour
     underneath stays paintable. Sides are drawn mirrored for port, with the lettering the right way round. */
  const LIV = { K: '#1A1A1C', CY: '#5BE4F2', CR: '#ECE6D6', R: '#CC2D1E' };
  /* body lines: 0 none, 1 seams and rivets, 2 plus grey inset panels, a louvred vent, marker lights and a dark shoulder chevron,
     3 plus raised parts (sawtooth rings round the fan ducts, a raised bonnet panel) */
  let LN = 0;
  const SEAM = 'rgba(22, 18, 10, 0.92)';
  function seamLine(g, pts, w) { g.strokeStyle = SEAM; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  function rivets(g, pts, r) { g.fillStyle = 'rgba(24, 20, 12, 0.7)'; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } }
  const GREY = '#A7ABB0';
  function projDecal(P, N, I, test, uv, off) {
    const Po = [], No = [], Uo = [], Io = [], map = new Map();
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const nx = N[a] + N[b] + N[c], ny = N[a + 1] + N[b + 1] + N[c + 1], nz = N[a + 2] + N[b + 2] + N[c + 2], l = Math.hypot(nx, ny, nz) || 1;
      if (!test(nx / l, ny / l, nz / l, (P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) continue;
      for (const k of [I[t], I[t + 1], I[t + 2]]) { let n = map.get(k);
        if (n === undefined) { n = Po.length / 3; map.set(k, n); const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], ex = N[k * 3], ey = N[k * 3 + 1], ez = N[k * 3 + 2];
          Po.push(x + ex * off, y + ey * off, z + ez * off); No.push(ex, ey, ez); const q = uv(x, y, z); Uo.push(q[0], q[1]); }
        Io.push(n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Po, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(No, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Uo, 2)); g.setIndex(Io); return g;
  }
  const geoArrays = (g) => { const P = g.attributes.position.array, N = g.attributes.normal.array; let I = g.index ? Array.from(g.index.array) : (g.I && g.I.length ? g.I : null);
    if (!I) { I = []; for (let i = 0; i < P.length / 3; i++) I.push(i); } return [P, N, I]; };
  function ctxText(g, str, x, y, px, col, o) { o = o || {}; g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.italic) g.transform(1, 0, -0.2126, 1, 0, 0);
    g.font = (o.w || 700) + ' ' + Math.max(1, Math.round(px)) + 'px ' + FONT; if ('letterSpacing' in g) g.letterSpacing = (o.ls || 0) + 'px';
    g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'alphabetic';
    if (o.stroke) { g.lineWidth = o.stroke; g.lineJoin = 'round'; g.strokeStyle = col; g.strokeText(str, 0, 0); } else { g.fillStyle = col; g.fillText(str, 0, 0); }
    g.restore(); }
  function ringText(g, cx, cy, r, px, str, col) { g.save(); g.fillStyle = col; g.font = '700 ' + Math.round(px) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    const gap = px * 0.14, ws = Array.from(str).map((ch) => g.measureText(ch).width + gap), tot = ws.reduce((a, b) => a + b, 0), k = (2 * Math.PI) / tot; let a = Math.PI;
    Array.from(str).forEach((ch, i) => { a += (ws[i] / 2) * k; g.save(); g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a += (ws[i] / 2) * k; });
    g.restore(); }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* the whole side, cabin and nose together: x -2.4 .. 4.4, y -1.0 .. 1.4 */
  const LS = { X0: -2.4, LW: 6.8, Y0: -1.0, LH: 2.4 };
  function drawLivSide(c, flip, FL) {
    const g = c.getContext('2d'), W = c.width, M = W / LS.LW, K = LIV.K, CY = LIV.CY, CR = LIV.CR, R = LIV.R;
    const X = (x) => (flip ? W - (x - LS.X0) * M : (x - LS.X0) * M), Y = (y) => (LS.Y0 + LS.LH - y) * M, px = (m) => m * M, sg = flip ? -1 : 1, slope = sg * Math.atan(0.0887), al = flip ? 'right' : 'left';
    const NB = [[1.3, -0.6], [3.2, -0.77], [4.05, -0.845], [4.5, -0.87]];
    const base = (x) => { if (x <= 1.3) return FL(x); for (let i = 0; i < NB.length - 1; i++) if (x <= NB[i + 1][0]) return NB[i][1] + (NB[i + 1][1] - NB[i][1]) * (x - NB[i][0]) / (NB[i + 1][0] - NB[i][0]); return -0.87; };
    const S = (x) => base(x) + 0.05, rise = (x) => (x < 1.497 ? 0.115 + 0.27 * (1.497 - x) : Math.max(0.04, 0.115 - 0.025 * (x - 1.497))), top = (x) => S(x) + rise(x);
    const XS = []; for (let i = 0; i <= 128; i++) XS.push(-2.45 + (6.4 * i) / 128);
    g.clearRect(0, 0, W, c.height);
    /* body lines first, so the sweep and lettering sit over them */
    if (LN >= 1) { const sl = (pts) => seamLine(g, pts.map(([x, y]) => [X(x), Y(y)]), px(0.013));
      sl([[-2.25, 1.17], [1.72, 1.17]]); sl([[-1.05, 1.17], [-1.05, -0.5]]); sl([[-1.95, 1.17], [-1.95, 0.2]]); sl([[0.9, 1.17], [0.9, -0.7]]);
      sl([[1.74, 0.6], [2.6, 0.08], [3.42, -0.42], [3.56, -0.62], [3.6, -0.8]]); sl([[3.32, -0.36], [3.3, -0.6], [3.32, -0.8]]);
      const rv = []; for (let x = -2.2; x < 1.7; x += 0.12) rv.push([X(x), Y(1.135)]); rivets(g, rv, px(0.011));
      if (LN >= 2) {
        const vx = Math.min(X(2.25), X(3.0)); g.fillStyle = GREY; rrect(g, vx, Y(-0.2), px(0.75), px(0.28), px(0.03)); g.fill(); g.strokeStyle = SEAM; g.lineWidth = px(0.013); g.stroke();
        g.strokeStyle = '#3A3D42'; g.lineWidth = px(0.022); for (let i = 0; i < 6; i++) { const x = 2.36 + i * 0.105; g.beginPath(); g.moveTo(X(x), Y(-0.25)); g.lineTo(X(x + 0.06), Y(-0.43)); g.stroke(); }
        g.fillStyle = R; g.fillRect(Math.min(X(3.86), X(3.95)), Y(-0.3), px(0.09), px(0.05));
        g.fillStyle = K; g.beginPath(); [[-2.2, 1.25], [-1.2, 1.25], [-1.32, 1.155], [-2.2, 1.155]].forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fill(); } }
    /* the charcoal sweep along the One Line floor, deep at the tail, with its cyan edge */
    const sweep = () => { g.beginPath(); g.moveTo(X(-2.45), Y(-1.0)); for (const x of XS) g.lineTo(X(x), Y(top(x))); g.lineTo(X(4.05), Y(S(4.05) - 0.02)); g.lineTo(X(4.05), Y(-1.0)); g.closePath(); };
    sweep(); g.fillStyle = K; g.fill();
    g.strokeStyle = CY; g.lineWidth = px(0.026); g.lineJoin = 'round'; g.beginPath(); XS.forEach((x, i) => (i ? g.lineTo(X(x), Y(top(x) - 0.012)) : g.moveTo(X(x), Y(top(x) - 0.012)))); g.stroke();
    /* reversed out of the sweep in cream: a station ruler counted aft from the nose, the data plate, tow and jack marks */
    g.save(); sweep(); g.clip(); g.strokeStyle = CR;
    for (let n = 0; ; n++) { const x = 3.8 - n * 0.25; if (x < -1.95) break; const big = n % 4 === 0, y0 = S(x) + 0.066;
      g.lineWidth = px(big ? 0.008 : 0.005); g.beginPath(); g.moveTo(X(x), Y(y0)); g.lineTo(X(x), Y(y0 + (big ? 0.058 : 0.034))); g.stroke();
      if (big) ctxText(g, 'STA ' + n / 4, X(x) + sg * px(0.014), Y(y0 + 0.074), px(0.044), CR, { rot: slope, align: al, w: 600, ls: 1 }); }
    { const x0 = Math.min(X(-2.02), X(-1.23)), y0 = Y(0.43), w = px(0.79), h = px(0.41);
      g.strokeStyle = CR; g.lineWidth = px(0.013); rrect(g, x0, y0, w, h, px(0.025)); g.stroke(); g.fillStyle = CR; rrect(g, x0, y0, w, px(0.09), px(0.016)); g.fill();
      ctxText(g, 'DATA PLATE · SW-05', x0 + px(0.033), y0 + px(0.07), px(0.0575), K, { ls: 2 });
      [['TYPE', 'SW-05 HAULER'], ['MTOW', '6 400 KG'], ['CREW', '2 + 6 PAX'], ['FUEL', 'JET-A1 · 1 900 L']].forEach(([a, b], i) => { const yy = y0 + px(0.164 + i * 0.074);
        ctxText(g, a, x0 + px(0.033), yy, px(0.051), CR, { ls: 1.5 }); ctxText(g, b, x0 + px(0.288), yy, px(0.051), CR, { w: 500, ls: 1 }); }); }
    ctxText(g, 'TOW ▾ 2.5 T MAX · JACK ▾', X(0.02), Y(S(0.02) + 0.014), px(0.045), CR, { rot: slope, align: al, ls: 2 });
    g.restore();
    /* the italic wordmark over the sweep at the tail end */
    ctxText(g, 'SALTWIND', X(-2.18), Y(0.955), px(0.226), K, { italic: true, align: al, ls: 0 });
    ctxText(g, 'EXPEDITIONS · AOTEAROA', X(-2.135), Y(0.864), px(0.058), K, { align: al, w: 600, ls: 3 });
    /* the entry door: dashed outline, red rescue corners, handle */
    { g.setLineDash([px(0.033), px(0.016)]); g.strokeStyle = K; g.lineWidth = px(0.008); rrect(g, Math.min(X(0.97), X(1.61)), Y(1.004), px(0.64), px(1.233), px(0.066)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = R; g.lineWidth = px(0.025); g.lineJoin = 'miter';
      for (const [x, y, sx, sy] of [[0.938, 1.037, 1, 1], [1.643, 1.037, -1, 1], [0.938, -0.262, 1, -1], [1.643, -0.262, -1, -1]]) { const cx = X(x), cy = Y(y); g.beginPath(); g.moveTo(cx, cy + sy * px(0.115)); g.lineTo(cx, cy); g.lineTo(X(x + sx * 0.115), cy); g.stroke(); }
      ctxText(g, 'RESCUE', X(1.29), Y(0.856), px(0.061), R, { align: 'center', ls: 3 }); ctxText(g, 'CUT HERE ◂ ▸', X(1.29), Y(0.782), px(0.049), R, { align: 'center', ls: 2 });
      g.fillStyle = K; rrect(g, Math.min(X(1.464), X(1.563)), Y(0.414), px(0.099), px(0.033), px(0.016)); g.fill();
      ctxText(g, 'ENTRY ▸ PULL', X(1.29), Y(0.28), px(0.053), K, { align: 'center', ls: 2 }); }
    ctxText(g, 'PITOT · REMOVE COVER', X(3.47), Y(-0.46), px(0.048), K, { rot: sg * 0.19, align: al, ls: 1.5 });
  }
  function drawLivHousing(c, flip) {
    const g = c.getContext('2d'), W = c.width, M = W / 1.35, X = (x) => (flip ? W - (x + 3.5) * M : (x + 3.5) * M), Y = (y) => (1.1 - y) * M, px = (m) => m * M;
    g.clearRect(0, 0, W, c.height);
    if (LN >= 1) { seamLine(g, [[X(-2.95), Y(0.95)], [X(-2.95), Y(0.3)]], px(0.013)); seamLine(g, [[X(-3.3), Y(0.95)], [X(-2.22), Y(0.95)]], px(0.013)); }
    ringText(g, X(-2.62), Y(0.55), px(0.214), px(0.045), 'INSPECT · IGNITER · INSPECT · IGNITER · ', LIV.K);
    hazard(g, Math.min(X(-3.05), X(-2.4)), Y(0.18), px(0.65), px(0.07), px(0.041));
    ctxText(g, 'HOT EXHAUST · KEEP CLEAR', X(-3.0), Y(0.22), px(0.048), LIV.K, { align: flip ? 'right' : 'left', ls: 1.5 });
  }
  /* a fan pod's outer flank (pod frame: x -1.0 .. 0.9, y -0.75 .. 0.85) and its flat top (z -0.9 .. 0.9) */
  function drawLivPodSide(c, flip) {
    const g = c.getContext('2d'), W = c.width, M = W / 1.9, X = (x) => (flip ? W - (x + 1.0) * M : (x + 1.0) * M), Y = (y) => (0.85 - y) * M, px = (m) => m * M;
    g.clearRect(0, 0, W, c.height);
    if (LN >= 1) { for (const x of [-0.82, 0.76]) seamLine(g, [[X(x), Y(0.8)], [X(x), Y(-0.72)]], px(0.013)); seamLine(g, [[X(-0.82), Y(0.62)], [X(0.76), Y(0.62)]], px(0.013));
      const rv = []; for (let y = 0.5; y > -0.45; y -= 0.12) for (const x of [-0.85, 0.79]) rv.push([X(x), Y(y)]); rivets(g, rv, px(0.013));
      if (LN >= 2) { g.fillStyle = GREY; rrect(g, Math.min(X(-0.74), X(-0.24)), Y(0.56), px(0.5), px(0.26), px(0.025)); g.fill(); g.strokeStyle = SEAM; g.lineWidth = px(0.013); g.stroke();
        seamLine(g, [[X(-0.49), Y(0.56)], [X(-0.49), Y(0.3)]], px(0.013)); g.fillStyle = LIV.R; g.fillRect(Math.min(X(0.58), X(0.68)), Y(0.74), px(0.1), px(0.04)); } }
    const cx = X(0.294), by = Y(-0.434), size = px(0.905), o = px(0.033);
    ctxText(g, '05', cx + o, by + o, size, LIV.CY, { italic: true, align: 'center', stroke: px(0.02) });
    ctxText(g, '05', cx, by, size, LIV.K, { italic: true, align: 'center', stroke: px(0.027) });
    ctxText(g, 'SQUARE-OVAL FAN · TILT 0–95° · KEEP CLEAR', X(-0.838), Y(-0.612), px(0.052), LIV.K, { align: flip ? 'right' : 'left', ls: 1.5 });
  }
  function drawLivPodTop(c, s) {
    const g = c.getContext('2d'), W = c.width, M = W / 1.9, X = (x) => (x + 1.0) * M, Z = (z) => (z + 0.9) * M, px = (m) => m * M;
    g.clearRect(0, 0, W, c.height);
    if (LN >= 1) for (const x of [-0.82, 0.76]) seamLine(g, [[X(x), Z(-0.8)], [X(x), Z(0.8)]], px(0.013));
    const zb = (s > 0 ? -0.76 : 0.32) + 0.38;
    ctxText(g, '05', X(-0.55) + px(0.022), Z(zb) + px(0.022), px(0.47), LIV.CY, { italic: true, align: 'center', stroke: px(0.018) });
    ctxText(g, '05', X(-0.55), Z(zb), px(0.47), LIV.K, { italic: true, align: 'center', stroke: px(0.022) });
    const zo = s > 0 ? 0.615 : -0.745; g.fillStyle = LIV.K; g.fillRect(X(-0.88), Z(zo), px(0.93), px(0.13));
    ctxText(g, (s > 0 ? '05-R' : '05-L') + ' · ROTOR BELOW', X(-0.85), Z(zo + 0.067), px(0.07), LIV.CR, { base: 'middle', ls: 2 });
  }
  /* the roof seen from above (x -2.4 .. 1.4, z -1.2 .. 1.2): arrow stripes lettered NO STEP along both shoulders */
  function drawLivRoof(c) {
    const g = c.getContext('2d'), W = c.width, M = W / 3.8, X = (x) => (x + 2.4) * M, Z = (z) => (z + 1.2) * M, px = (m) => m * M;
    g.clearRect(0, 0, W, c.height);
    if (LN >= 1) { for (const x of [-1.95, -1.42, 0.45, 1.18]) seamLine(g, [[X(x), Z(-0.76)], [X(x), Z(0.76)]], px(0.013));
      const rv = []; for (let x = -2.1; x < 1.2; x += 0.12) for (const z of [-0.72, 0.72]) rv.push([X(x), Z(z)]); rivets(g, rv, px(0.01)); }
    for (const sd of [-1, 1]) { const zi = sd * 0.81, zo = sd * 1.03, zm = sd * 0.92;
      g.fillStyle = LIV.K; g.beginPath(); g.moveTo(X(-2.16), Z(zi)); g.lineTo(X(1.0), Z(zi)); g.lineTo(X(1.28), Z(zm)); g.lineTo(X(1.0), Z(zo)); g.lineTo(X(-2.16), Z(zo)); g.closePath(); g.fill();
      g.save(); g.clip(); ctxText(g, 'NO STEP · '.repeat(14), X(-2.05), Z(zm), px(0.069), LIV.CR, { base: 'middle', ls: 4 }); g.restore();
      g.strokeStyle = LIV.CY; g.lineWidth = px(0.02); g.beginPath(); g.moveTo(X(-2.16), Z(sd * 0.785)); g.lineTo(X(1.0), Z(sd * 0.785)); g.stroke(); }
  }
  /* the raised roof panel (x -1.22 .. 0.32, z -0.57 .. 0.57): walkway, and the hatch in a charcoal ring of lettering */
  function drawLivHatch(c) {
    const g = c.getContext('2d'), W = c.width, M = W / 1.54, X = (x) => (x + 1.22) * M, Z = (z) => (z + 0.57) * M, px = (m) => m * M;
    g.clearRect(0, 0, W, c.height);
    g.setLineDash([px(0.05), px(0.025)]); g.strokeStyle = LIV.K; g.lineWidth = px(0.012); rrect(g, X(-1.19), Z(-0.54), px(1.48), px(1.08), px(0.08)); g.stroke(); g.setLineDash([]);
    ctxText(g, 'WALKWAY', X(-1.15), Z(-0.45), px(0.07), LIV.K, { ls: 3 });
    g.fillStyle = LIV.K; g.beginPath(); g.arc(X(-0.443), Z(0), px(0.543), 0, Math.PI * 2); g.fill();
    ringText(g, X(-0.443), Z(0), px(0.47), px(0.076), 'HATCH · PULL RING TO OPEN · HATCH · PULL RING TO OPEN · ', LIV.CR);
    g.strokeStyle = LIV.CY; g.lineWidth = px(0.023); g.beginPath(); g.arc(X(-0.443), Z(0), px(0.4), 0, Math.PI * 2); g.stroke();
  }
  /* the armoured skid spat's outer face (x -0.36 .. 0.56, y -1.04 .. -0.02 in carrier space), in the Reversed Spec livery:
     1 spec tag (cream type on the charcoal band, a cyan line, a black data tag and barcode), 2 italic 05 (outlined, cyan offset),
     3 sweep (the body's charcoal sweep climbing the spat with a cyan edge, cream ticks and wordmark, hazard foot) */
  const SKS = { X0: -0.36, W: 0.92, Y1: -0.02, H: 1.02 };
  function drawSkidDecal(c, flip, kind, side) {
    const g = c.getContext('2d'), Wc = c.width, M = Wc / SKS.W, X = (x) => (flip ? Wc - (x - SKS.X0) * M : (x - SKS.X0) * M), Y = (y) => (SKS.Y1 - y) * M, px = (m) => m * M, al = flip ? 'right' : 'left', K = LIV.K, CY = LIV.CY, CR = LIV.CR;
    g.clearRect(0, 0, Wc, c.height);
    const band = -0.84, cyLine = (y) => { g.strokeStyle = CY; g.lineWidth = px(0.014); g.beginPath(); g.moveTo(X(SKS.X0), Y(y)); g.lineTo(X(SKS.X0 + SKS.W), Y(y)); g.stroke(); };
    if (kind === 1) {
      cyLine(band + 0.012);
      ctxText(g, 'SKID ' + side + ' · 2.5 T', X(-0.14), Y(-0.905), px(0.05), CR, { align: al, ls: 2 });
      ctxText(g, 'JACK ▾', X(-0.14), Y(-0.805), px(0.032), K, { align: al, ls: 2 });
      const x0 = Math.min(X(-0.1), X(0.34)), y0 = Y(-0.17); g.strokeStyle = K; g.lineWidth = px(0.008); rrect(g, x0, y0, px(0.44), px(0.2), px(0.015)); g.stroke();
      g.fillStyle = K; rrect(g, x0, y0, px(0.44), px(0.05), px(0.012)); g.fill();
      ctxText(g, 'LANDING SKID · SW-05', x0 + px(0.02), y0 + px(0.038), px(0.03), CR, { ls: 1.5 });
      ctxText(g, 'S/N 05-0117-' + side, x0 + px(0.02), y0 + px(0.095), px(0.032), K, { ls: 1.2 });
      ctxText(g, 'CHECK SPRING · 50 H', x0 + px(0.02), y0 + px(0.14), px(0.032), K, { w: 500, ls: 1.2 });
      ctxText(g, 'NO STEP', x0 + px(0.02), y0 + px(0.185), px(0.032), K, { ls: 1.2 });
      g.fillStyle = K; for (let i = 0; i < 12; i++) g.fillRect(Math.min(X(0.14 + i * 0.016), X(0.14 + i * 0.016 + 0.006)), Y(-0.42), px([0.005, 0.009, 0.004, 0.007][i % 4]), px(0.08));
    } else if (kind === 2) {
      cyLine(band + 0.012);
      const cx = X(0.1), by = Y(-0.74), size = px(0.5), o = px(0.022);
      ctxText(g, '05', cx + o, by + o, size, CY, { italic: true, align: 'center', stroke: px(0.012) });
      ctxText(g, '05', cx, by, size, K, { italic: true, align: 'center', stroke: px(0.018) });
      ctxText(g, 'SKID ' + side + ' · KEEP CLEAR', X(-0.13), Y(-0.805), px(0.032), K, { align: al, ls: 1.5 });
      ctxText(g, 'ZK-SW05', X(-0.13), Y(-0.915), px(0.062), CR, { italic: true, align: al, ls: 1 });
    } else {
      const sw = (x) => band + 0.36 * Math.max(0, Math.min(1, (0.46 - x) / 0.8));
      g.fillStyle = K; g.beginPath(); g.moveTo(X(-0.36), Y(-1.04)); for (let i = 0; i <= 20; i++) { const x = -0.36 + (0.92 * i) / 20; g.lineTo(X(x), Y(sw(x))); } g.lineTo(X(0.56), Y(-1.04)); g.closePath(); g.fill();
      g.strokeStyle = CY; g.lineWidth = px(0.016); g.beginPath(); for (let i = 0; i <= 20; i++) { const x = -0.36 + (0.92 * i) / 20; i ? g.lineTo(X(x), Y(sw(x) - 0.012)) : g.moveTo(X(x), Y(sw(x) - 0.012)); } g.stroke();
      g.strokeStyle = CR; for (let n = 0; n < 6; n++) { const x = 0.36 - n * 0.1, big = n % 3 === 0; g.lineWidth = px(big ? 0.007 : 0.004); g.beginPath(); g.moveTo(X(x), Y(-0.9)); g.lineTo(X(x), Y(-0.9 + (big ? 0.05 : 0.03))); g.stroke(); }
      ctxText(g, 'SALTWIND', X(-0.14), Y(-0.7), px(0.062), CR, { italic: true, align: al, ls: 1 });
      ctxText(g, 'SKID ' + side + ' · 2.5 T', X(-0.14), Y(-0.75), px(0.03), CR, { align: al, w: 600, ls: 2 });
    }
  }
  /* cockpit screens: dark glass with cyan UI (a nav ring, system bars, a terrain map, engine traces), drawn per kind */
  function drawScreen(c, kind, tint, t) { t = t || 0;
    const g = c.getContext('2d'), W = c.width, H = c.height, CY = tint || '#5BE4F2', AM = '#FFB23A';
    g.fillStyle = '#081217'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(91, 228, 242, 0.14)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = CY; g.fillStyle = CY; g.lineWidth = 2; g.font = '700 ' + Math.round(H * 0.075) + 'px ' + FONT; g.textBaseline = 'top';
    g.fillText(['SW-05 // NAV', 'SYS // POWER', 'TERRAIN', 'ENG // FANS'][kind % 4], W * 0.05, H * 0.05);
    if (kind % 4 === 0) { const cx = W / 2, cy = H * 0.58, r = Math.min(W, H) * 0.32; for (const k of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke(); g.fillStyle = 'rgba(91,228,242,0.25)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -1.2 + t * 1.6, -0.6 + t * 1.6); g.closePath(); g.fill();
      g.fillStyle = AM; for (const [a, d] of [[0.4, 0.5], [2.2, 0.75], [4.1, 0.3]]) { g.beginPath(); g.arc(cx + Math.cos(a) * r * d, cy + Math.sin(a) * r * d, 4, 0, 7); g.fill(); } }
    else if (kind % 4 === 1) { for (let i = 0; i < 8; i++) { const h = H * (0.15 + 0.5 * Math.abs(Math.sin(i * 1.7 + 0.4 + t * (0.5 + i * 0.13)))), x = W * 0.08 + i * W * 0.11; g.fillStyle = i === 5 ? AM : CY; g.fillRect(x, H * 0.88 - h, W * 0.07, h); }
      g.fillStyle = CY; g.font = '600 ' + Math.round(H * 0.05) + 'px ' + FONT; ['BUS A 28.1V', 'BUS B 27.9V', 'BATT 96%'].forEach((t, i) => g.fillText(t, W * 0.62, H * (0.16 + i * 0.07))); }
    else if (kind % 4 === 2) { for (let k = 0; k < 7; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = H * (0.25 + k * 0.1) + Math.sin(x * 0.02 + k + t * 0.7) * 10 + Math.sin(x * 0.05 + k * 2 + t * 0.4) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.globalAlpha = 0.35 + k * 0.08; g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = AM; g.beginPath(); g.moveTo(W * 0.5, H * 0.55); g.lineTo(W * 0.47, H * 0.62); g.lineTo(W * 0.53, H * 0.62); g.closePath(); g.fill(); }
    else { for (const [k, col] of [[0, CY], [1, AM]]) { g.strokeStyle = col; g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = H * (0.45 + k * 0.25) + Math.sin(x * 0.06 + k * 2 - t * 3) * H * 0.07 * (0.6 + 0.4 * Math.sin(x * 0.01 + t * 0.5)); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.fillStyle = CY; g.font = '600 ' + Math.round(H * 0.05) + 'px ' + FONT; g.fillText('L 4 210 RPM   R 4 190 RPM', W * 0.05, H * 0.86); }
    g.strokeStyle = CY; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
  }
  function drawHazardPlate(c) { const g = c.getContext('2d'); g.fillStyle = '#E5A914'; g.fillRect(0, 0, c.width, c.height); hazard(g, 0, 0, c.width, c.height, 18); g.fillStyle = '#1A1A1C'; g.fillRect(c.width * 0.12, c.height * 0.3, c.width * 0.76, c.height * 0.4); g.fillStyle = '#E5A914'; g.font = '700 ' + Math.round(c.height * 0.28) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HIGH VOLTAGE', c.width / 2, c.height / 2 + 2); }
  /* the bonnet (x 3.4 .. 4.3, z -0.4 .. 0.4): a cyan arrow to the nose */
  function drawLivNoseTop(c) {
    const g = c.getContext('2d'), W = c.width, M = W / 0.9, X = (x) => (x - 3.4) * M, Z = (z) => (z + 0.4) * M;
    g.clearRect(0, 0, W, c.height);
    if (LN >= 1 && LN < 3) { g.strokeStyle = SEAM; g.lineWidth = 0.01 * M; rrect(g, X(3.5), Z(-0.3), 0.48 * M, 0.6 * M, 0.04 * M); g.stroke(); }
    if (LN >= 3) return;
    g.strokeStyle = LIV.CY; g.lineWidth = 0.05 * M; g.beginPath(); g.moveTo(X(3.5), Z(0)); g.lineTo(X(3.9), Z(0)); g.stroke();
    g.fillStyle = LIV.CY; g.beginPath(); g.moveTo(X(3.88), Z(-0.08)); g.lineTo(X(4.03), Z(0)); g.lineTo(X(3.88), Z(0.08)); g.closePath(); g.fill();
  }
  /* a tail cover (x -3.77 .. -2.57, y 1.235 .. 2.095): italic registration, serial, barcode and speed bars */
  function drawLivTail(c) {
    const g = c.getContext('2d'), W = c.width, M = W / 1.2, X = (x) => (x + 3.77) * M, Y = (y) => (2.095 - y) * M, px = (m) => m * M, K = LIV.K;
    g.clearRect(0, 0, W, c.height);
    ctxText(g, 'ZK-SW05', X(-3.73), Y(1.808), px(0.246), K, { italic: true, ls: 2 });
    ctxText(g, 'SALTWIND · SERIAL 05-0117', X(-3.70), Y(1.71), px(0.057), K, { w: 600, ls: 2 });
    g.fillStyle = K; for (let i = 0; i < 16; i++) g.fillRect(X(-3.70 + i * 0.0255), Y(1.627), px([0.0099, 0.018, 0.0066, 0.0131][i % 4]), px(0.164));
    for (let i = 0; i < 3; i++) { const x = -3.06 + i * 0.0985, y = 1.33; g.fillStyle = i ? K : LIV.CY; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + 0.09), Y(y + 0.263)); g.lineTo(X(x + 0.139), Y(y + 0.263)); g.lineTo(X(x + 0.049), Y(y)); g.closePath(); g.fill(); }
  }
  /* a winglet's upper face: hazard chevrons at the root, the name and a red bar along the span */
  const WING = [[0.5, 0], [-0.45, 0], [-1.3, 1.62], [-0.75, 1.62]], WX0 = -1.35, WXW = 1.9, WZW = 1.62;
  function drawWing(c, s) {
    const g = c.getContext('2d'), W = c.width, H = c.height, M = W / WXW;
    const X = (x) => ((x - WX0) / WXW) * W, Z = (z) => (s > 0 ? z / WZW : (z + WZW) / WZW) * H;
    g.clearRect(0, 0, W, H);
    g.save(); g.beginPath(); inset(WING.map(([x, z]) => [x, z * s]), 0.03).forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.clip();
    wear(g, W, H, s > 0 ? 60 : 61, 0.9);
    hazard(g, X(-0.6), Math.min(Z(s * 0.08), Z(s * 0.2)), 1.05 * M, 0.12 * H / WZW * 1, 0.06 * M);
    g.strokeStyle = 'rgba(40, 28, 6, 0.5)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(-0.1 - 0.2), Z(0)); g.lineTo(X(-0.1 - 0.2 - 0.525 * 1.62 / 1.62 * 1.3), Z(s * 1.62)); g.stroke();
    /* lettering runs along the span, upright when the nose points right */
    const mx = X(-0.42), mz = Z(s * 0.85), dX = X(-1.02) - X(0.02), dZ = Z(s * 1.62) - Z(0);
    g.translate(mx, mz); g.rotate(Math.atan2(dZ, dX) + Math.PI);
    g.fillStyle = '#1A1A1A'; g.font = 'bold ' + Math.round(0.19 * M) + 'px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('SALTWIND', -0.16 * M, 0);
    g.fillStyle = '#CC2D1E'; g.fillRect(0.3 * M, -0.07 * M, 0.26 * M, 0.13 * M);
    g.restore();
  }
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c); const t = SW.C.srgb(new THREE.CanvasTexture(c)); t.anisotropy = 8; t.redraw = () => { draw(c); t.needsUpdate = true; }; return t; };

  SW.build05 = function (o) {
    /* the wingman is built lite: no pilot or back wall inside, and the plain explorer kit */
    if (o && o.lite) o = Object.assign({ pilot: 0, backWall: 0, accDetail: 0 }, o);
    LN = o && o.lines !== undefined ? o.lines : (SW.s05lines !== undefined ? SW.s05lines : 3);
    const CK = o && o.cockpit !== undefined ? o.cockpit : (SW.s05cockpit !== undefined ? SW.s05cockpit : 1); /* cockpit: 0 smooth, 1 chamfer (angled panels), 2 multi-pane, 3 wedge prow */
    /* faceted nose sections in (u across, v up), each -1..1, anticlockwise from the right flank; w: windscreen edges, s: side-window edges */
    const NPOLY = { 1: { p: [[1, -0.15], [1, 0.45], [0.72, 1], [-0.72, 1], [-1, 0.45], [-1, -0.15], [-0.8, -1], [0.8, -1]], w: [1, 2, 3], s: [1, 3] },
      2: { p: [[1, -0.2], [1, 0.3], [0.9, 0.62], [0.62, 0.92], [0.25, 1], [-0.25, 1], [-0.62, 0.92], [-0.9, 0.62], [-1, 0.3], [-1, -0.2], [-0.82, -1], [0.82, -1]], w: [2, 3, 4, 5, 6], s: [1, 2, 6, 7] },
      3: { p: [[1, -0.25], [1, 0.35], [0.55, 0.88], [0, 1], [-0.55, 0.88], [-1, 0.35], [-1, -0.25], [-0.7, -1], [0.7, -1]], w: [1, 2, 3, 4], s: [1, 4] } };
    const EMB = o && o.emb !== undefined ? o.emb : (SW.s05emb !== undefined ? SW.s05emb : 6); /* grey cockpit-side panels: 0 none, 1 stacked plates, 2 cheek armour, 3 layered shards, 4 thick, 5 armoured stack, 6 blade shards */
    const TL = o && o.tailFacet !== undefined ? o.tailFacet : (SW.s05tail !== undefined ? SW.s05tail : 3); /* burner housing: 0 smooth, 1 chamfer, 2 carbon edge, 3 stepped wedge */
    const CB = o && o.body !== undefined ? o.body : (SW.s05body !== undefined ? SW.s05body : 3); /* cabin body: 0 smooth, 1 chamfer body, 2 carbon shoulder, 3 faceted armour */
    const FN = o && o.fins !== undefined ? o.fins : (SW.s05fins !== undefined ? SW.s05fins : 3); /* tail: 0 clean cut slabs, 1 chamfer fins, 2 diamond fins, 3 serrated fins */
    const SKD = o && o.skid !== undefined ? o.skid : (SW.s05skid !== undefined ? SW.s05skid : 9); /* rear gear: 0 wheels, 1-3 triangle-shield skids, 4-6 angled-panel covers, 7-9 chamfer spat on a faceted ski (9 armoured sled) */
    const SKDEC = o && o.skidDecal !== undefined ? o.skidDecal : (SW.s05skidDecal !== undefined ? SW.s05skidDecal : 3); /* stickers on the armoured spat: 0 none, 1 spec tag, 2 italic 05, 3 sweep */
    const ACC = o && o.acc !== undefined ? o.acc : (SW.s05acc !== undefined ? SW.s05acc : 3); /* explorer kit: 0 none, 1 overlander, 2 expedition, 3 full explorer */
    const BW = o && o.backWall !== undefined ? o.backWall : (SW.s05backWall !== undefined ? SW.s05backWall : 1); /* cockpit back wall: 0 plain, 1 avionics rack, 2 glass wall, 3 hard-surface */
    const PIL = o && o.pilot !== undefined ? o.pilot : (SW.s05pilot !== undefined ? SW.s05pilot : 2); /* pilot: 0 the shared crew figure, 1 ranger, 2 heavy ranger, 3 night ranger (high poly) */
    const FR = o && o.rotor !== undefined ? o.rotor : (SW.s05rotor !== undefined ? SW.s05rotor : 3); /* fan rotor: 0 slat blades, 1 paddle rotor, 2 paddle + stators, 3 contra-rotor */
    const FAC = o && o.facet !== undefined ? o.facet : (SW.s05facet !== undefined ? SW.s05facet : 1); /* fan casing: 0 smooth, 1 chamfer (angled panels), 2 low-poly, 3 stealth */
    o = o || {};
    const reg = o.reg || (() => {}), root = new THREE.Group(), inner = new THREE.Group(); inner.position.y = YOFF; root.add(inner); root.name = 'Ship_05';
    /* materials made after the shared set are cached by their settings, so identical ones are shared and their parts can be merged */
    let memoOn = false; const memo = new Map();
    const std = (hex, rough, metal, extra) => { const key = memoOn && JSON.stringify([hex, rough, metal || 0, extra ? Object.keys(extra).map((k) => [k, typeof extra[k] === 'object' ? 'o' : extra[k]]) : 0]); if (key && memo.has(key)) return memo.get(key); const m = new THREE.MeshStandardMaterial(Object.assign({ color: SW.col(hex), roughness: rough, metalness: metal || 0, envMapIntensity: 0.8 }, extra || {})); if (SW.fogUniforms) m.onBeforeCompile = SW.fogUniforms; if (key) memo.set(key, m); return m; };
    const basic = (hex) => new THREE.MeshBasicMaterial({ color: SW.col(hex), toneMapped: false });
    /* the handover sheet's five materials, plus rubber and the lights */
    const M = {
      yel: std('#E5A914', 0.4, 0.1), yel2: std('#D69A10', 0.45, 0.1), blk: std('#1A1A1C', 0.6, 0.4), met: std('#525255', 0.3, 0.85), red: std('#CC2D1E', 0.4, 0.05), rub: std('#121212', 0.9, 0),
      orange: std('#D8742A', 0.5, 0.05), yelD: std('#E5A914', 0.4, 0.1, { side: THREE.DoubleSide }), blkD: std('#1A1A1C', 0.6, 0.4, { side: THREE.DoubleSide }), pad: std('#232325', 0.85, 0.1, { side: THREE.DoubleSide }), fan: std('#2B2C2F', 0.4, 0.7),
      glass: SW.makeGlass ? SW.makeGlass() : std('#24333C', 0.1, 0.05),
      blur: new THREE.MeshBasicMaterial({ color: SW.col('#2A2B2E'), transparent: true, opacity: 0, depthWrite: false }),
      exh: basic('#7FE8F0'), navR: basic('#FF4A3A'), navG: basic('#3AFF7A'), strobe: basic('#FFFFFF'), beacon: basic('#FF5A2A'), lamp: basic('#FFF2D0'),
    };
    memoOn = true;
    const screens = [], glows = []; /* live cockpit screens, and night glows */
    /* the cabin floor: one straight line from under the nose (x 1.3, y -0.6) up to the burner housing (x -2.1, y -0.3) */
    const FLOOR = (x) => -0.3 - (x + 2.1) * 0.0887;
    const ACD = o && o.accDetail !== undefined ? o.accDetail : (SW.s05accDetail !== undefined ? SW.s05accDetail : 2); /* detailed low-poly kit finish: 0 off, 1 utility, 2 tactical, 3 livery */
    /* low-poly parts: every face flat, few sides */
    const lpCyl = (r0, r1, len, n, rot) => { const F = [], A = [], B = []; for (let i = 0; i < n; i++) { const a = (i / n + 0.5 / n) * Math.PI * 2; A.push([r0 * Math.cos(a), len / 2, r0 * Math.sin(a)]); B.push([r1 * Math.cos(a), -len / 2, r1 * Math.sin(a)]); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([A[i], A[j], B[j], B[i]]); } F.push(A); F.push(B); const g = polyGeo(F, [0, 0, 0]); if (rot === 'x') g.rotateZ(Math.PI / 2); if (rot === 'z') g.rotateX(Math.PI / 2); return g; };
    const lpDome = (r, n, m) => { const F = [], P = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m) * (Math.PI / 2); return [r * Math.cos(b) * Math.cos(a), r * Math.sin(b), r * Math.cos(b) * Math.sin(a)]; };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const i2 = (i + 1) % n, ii = i + (j % 2) * 0.5, i3 = i2 + (j % 2) * 0.5; if (j === m - 1) F.push([P(ii, j), P(i3, j), [0, r, 0]]); else F.push([P(ii, j), P(i3, j), P(i3 + 0.5, j + 1), P(ii + 0.5, j + 1)]); }
      const B = []; for (let i = 0; i < n; i++) B.push(P(i, 0)); F.push(B); return polyGeo(F, [0, r * 0.3, 0]); };
    const PAL = ACD ? (() => { const c = (h, r, m) => std(h, r === undefined ? 0.6 : r, m || 0); if (!M.cyan) M.cyan = basic('#5BE4F2');
      return [null, { bar: M.met, end: M.blk, lamp: M.blk, ring: M.met, cs: c('#6F7A55', 0.85), lid: c('#5E6848', 0.85), strap: c('#6B4A2E', 0.85), lab: c('#E6E1D2', 0.7), btl: M.orange, dome: c('#E6E6E2', 0.45), band: M.met, pk: c('#6F7A55', 0.9), acc: M.red },
        { bar: c('#2B2C30', 0.5, 0.5), end: c('#2B2C30', 0.5, 0.5), lamp: c('#1E1F22', 0.5, 0.4), ring: M.cyan, cs: c('#4B5240', 0.85), lid: c('#3C4234', 0.85), strap: c('#1A1A1C', 0.8), lab: c('#E6E1D2', 0.7), btl: c('#B8A27A', 0.6), dome: c('#9EA3A8', 0.5), band: c('#2B2C30', 0.5, 0.5), pk: c('#4B5240', 0.9), acc: M.cyan },
        { bar: M.met, end: M.yel, lamp: M.blk, ring: M.cyan, cs: M.yel, lid: M.pad, strap: M.blk, lab: c('#E6E1D2', 0.7), btl: M.yel2, dome: c('#E6E6E2', 0.45), band: M.pad, pk: M.yel2, acc: M.cyan }][ACD]; })() : null;
    /* the detailed low-poly nose kit: straight-segment bull bar with a winch and pod lamps, faceted rail hoop, step rungs,
       side rails, cable runs with connector boxes, and a faceted pack with pockets, MOLLE bands, flap and buckles */
    function buildNoseKit(AK, secAt, zAt, topAt) {
      const P = PAL, seg = (a, b, r, m) => strut(AK, a, b, r, m || P.bar, 6), joint = (q, r) => add(AK, lpCyl(r, r, r * 2, 6), P.bar, ...q);
      for (const sd of [-1, 1]) { const H = [[4.2, -0.88, sd * 0.56], [4.44, -0.86, sd * 0.56], [4.48, -0.5, sd * 0.52], [4.34, -0.3, sd * 0.46], [4.16, -0.26, sd * 0.42]];
        for (let i = 0; i < H.length - 1; i++) seg(H[i], H[i + 1], 0.034); H.slice(1, 4).forEach((q) => joint(q, 0.042));
        add(AK, lpCyl(0.07, 0.07, 0.1, 8, 'x'), P.lamp, 4.5, -0.42, sd * 0.42); add(AK, lpCyl(0.075, 0.075, 0.02, 8, 'x'), P.ring, 4.555, -0.42, sd * 0.42);
        add(AK, new THREE.CircleGeometry(0.06, 8).rotateY(Math.PI / 2), M.lamp, 4.567, -0.42, sd * 0.42); add(AK, box(4.44, 4.47, -0.47, -0.37, sd * 0.42 - 0.01, sd * 0.42 + 0.01, 0), P.end); }
      seg([4.47, -0.79, -0.58], [4.47, -0.79, 0.58], 0.032); seg([4.49, -0.55, -0.53], [4.49, -0.55, 0.53], 0.032);
      for (const sd of [-1, 1]) { add(AK, box(4.48, 4.52, -0.86, -0.72, sd * 0.53, sd * 0.6, 0.006), P.end); seg([4.26, -0.64, sd * 0.3], [4.68, -0.64, sd * 0.3], 0.03, M.met); add(AK, lpCyl(0.042, 0.042, 0.07, 6, 'x'), P.end, 4.7, -0.64, sd * 0.3); }
      /* winch between the crossbars: housing, drum with cable turns, fairlead and hook */
      add(AK, box(4.3, 4.44, -0.76, -0.6, -0.2, 0.2, 0.015), P.lamp); add(AK, lpCyl(0.06, 0.06, 0.3, 8, 'z'), M.met, 4.4, -0.68, 0);
      for (let i = 0; i < 6; i++) add(AK, lpCyl(0.066, 0.066, 0.012, 8, 'z'), M.blk, 4.4, -0.68, -0.12 + i * 0.048);
      add(AK, box(4.48, 4.52, -0.72, -0.64, -0.08, 0.08, 0.006), M.met); seg([4.52, -0.68, 0], [4.6, -0.7, 0], 0.012, M.blk); add(AK, new THREE.TorusGeometry(0.03, 0.01, 4, 6, Math.PI * 1.4).rotateX(Math.PI / 2), P.acc, 4.62, -0.72, 0);
      /* rail hoop over the bonnet in straight segments with faceted joints and posts */
      { const Q = []; for (const [x, u] of [[3.52, -0.62], [3.8, -0.62], [4.0, -0.5], [4.04, 0], [4.0, 0.5], [3.8, 0.62], [3.52, 0.62]]) { const [y, z] = topAt(x, u); Q.push([x, y + 0.07, z]); }
        for (let i = 0; i < Q.length - 1; i++) seg(Q[i], Q[i + 1], 0.022); Q.slice(1, -1).forEach((q) => joint(q, 0.03));
        for (const [x, u] of [[3.55, -0.62], [3.85, -0.6], [3.55, 0.62], [3.85, 0.6]]) { const [y, z] = topAt(x, u); seg([x, y - 0.01, z], [x, y + 0.07, z], 0.018, M.blk); add(AK, lpCyl(0.03, 0.03, 0.012, 6), M.blk, x, y + 0.005, z); } }
      for (const sd of [-1, 1]) for (const y of [-0.42, -0.14]) { const x0 = 1.17, x1 = 1.43, z0 = zAt(x0 + 0.01, y) - 0.01, z1 = zAt(x1, y) - 0.01, A = [x0, y, sd * z0], B = [x0, y, sd * (z0 + 0.1)], C2 = [x1, y, sd * (z1 + 0.1)], D = [x1, y, sd * z1];
        seg(A, B, 0.016, M.met); seg(B, C2, 0.018, M.met); seg(C2, D, 0.016, M.met); add(AK, box(x0 + 0.04, x1 - 0.04, y + 0.014, y + 0.02, ...zz(sd, z0 + 0.075, z0 + 0.12), 0.002), M.blk); }
      for (const sd of [-1, 1]) {
        const RX = [2.46, 2.8, 3.15, 3.5], rp = (x) => { const S = secAt(x), y = S[1][1] + 0.02; return [x, y, sd * (S[1][0] + 0.09)]; };
        for (let i = 0; i < RX.length - 1; i++) seg(rp(RX[i]), rp(RX[i + 1]), 0.02); for (const x of RX) { const q = rp(x); seg([x, q[1], sd * (Math.abs(q[2]) - 0.1)], q, 0.014, M.blk); joint(q, 0.026); }
        const CX = [3.7, 3.3, 2.9, 2.5, 2.1, 1.7, 1.38], lowY = (x) => { const S = secAt(x); return S[7][1] + 0.4 * (S[0][1] - S[7][1]); };
        for (const [dy, mat] of [[0, M.red], [-0.05, M.blk]]) tube(AK, CX.map((x, i) => { const y = lowY(x) + 0.02 + dy - (i % 2 ? 0.025 : 0); return [x, y, sd * (zAt(x, y) + 0.03)]; }), 0.016, mat);
        for (const x of [3.5, 2.7, 1.9]) { const y = lowY(x) - 0.01; add(AK, box(x - 0.025, x + 0.025, y - 0.06, y + 0.04, ...zz(sd, zAt(x, y) - 0.01, zAt(x, y) + 0.06), 0.006), M.met); }
        { const x = 3.62, y = lowY(x) - 0.02; add(AK, box(x - 0.06, x + 0.06, y - 0.06, y + 0.04, ...zz(sd, zAt(x, y) - 0.01, zAt(x, y) + 0.07), 0.01), P.lamp); add(AK, box(x - 0.03, x + 0.03, y - 0.02, y + 0.02, ...zz(sd, zAt(x, y) + 0.07, zAt(x, y) + 0.08), 0.004), P.acc); }
        /* pack: chamfered body, front pocket, MOLLE bands, top flap, straps and buckles, a grab loop */
        const yb = -0.52, yt = -0.1, zi = zAt(2.05, -0.3) - 0.04, zo = zi + 0.24;
        add(AK, prism([[1.78, yb], [2.32, yb], [2.35, yb + 0.04], [2.35, yt - 0.04], [2.3, yt], [1.8, yt], [1.75, yt - 0.04], [1.75, yb + 0.04]], ...zz(sd, zi, zo), 0.04), P.pk);
        add(AK, prism([[1.86, yb + 0.04], [2.24, yb + 0.04], [2.26, yb + 0.07], [2.26, yb + 0.22], [1.84, yb + 0.22], [1.84, yb + 0.07]], ...zz(sd, zo - 0.01, zo + 0.06), 0.02), P.lid);
        for (const y of [yb + 0.1, yb + 0.16]) add(AK, box(1.86, 2.24, y - 0.008, y + 0.008, ...zz(sd, zo + 0.058, zo + 0.066), 0), P.strap);
        add(AK, prism([[1.75, yt - 0.14], [2.35, yt - 0.14], [2.35, yt + 0.01], [2.3, yt + 0.03], [1.8, yt + 0.03], [1.75, yt + 0.01]], ...zz(sd, zo - 0.05, zo + 0.014), 0.012), P.lid);
        for (const x of [1.9, 2.2]) { add(AK, box(x - 0.018, x + 0.018, yb - 0.01, yt + 0.03, ...zz(sd, zi + 0.02, zo + 0.07), 0.004), P.strap); add(AK, box(x - 0.032, x + 0.032, yt - 0.21, yt - 0.16, ...zz(sd, zo + 0.06, zo + 0.08), 0.004), M.met); }
        seg([1.95, yt + 0.03, sd * (zi + 0.12)], [2.15, yt + 0.03, sd * (zi + 0.12)], 0.014, P.strap); add(AK, box(2.24, 2.31, yb + 0.26, yb + 0.31, ...zz(sd, zo + 0.012, zo + 0.02), 0.002), P.lab); }
    }
    /* the cockpit's back wall, the face of the bulkhead at x 1.33 looking forward: 1 avionics rack, 2 glass wall, 3 hard-surface */
    /* Ship 05's own cockpit, matching the avionics rack: a faceted bucket seat with a headrest and harness anchors, a split yoke on a
       column, a dashboard of three live screens under a glare shield with key rows and a cyan strip, side consoles with switches and a
       small screen, and grey ribbed panels on the inner walls */
    function buildCockpit(C, top, bot, wid) {
      const G = new THREE.Group(); G.userData.merge = true; C.add(G); const GRY = std('#3A3D42', 0.5, 0.5), GRL = std('#6E7277', 0.5, 0.5), SEAT = std('#7A2A22', 0.85), AMB = basic('#FFB23A');
      const zW = (x, y) => { const t = top(x), b = bot(x), w = wid(x), yc = (t + b) / 2, h = (t - b) / 2, v = (y - yc) / h; return w * (v > 0.45 ? 1 - (v - 0.45) * (0.28 / 0.55) : v < -0.15 ? 1 - (-0.15 - v) * (0.2 / 0.85) : 1); };
      const sc = (zc, yc, w, h, kind, x, rz) => { const t = canvasTex(256, Math.round((256 * h) / w), (c) => drawScreen(c, kind)); texs.push(t); screens.push([t, kind]);
        const m = keep(add(C, new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), x, yc, zc)); if (rz) m.rotation.z = rz; m.castShadow = false; return m; };
      /* seat: pan, back, bolsters, headrest, harness anchors */
      add(G, prism([[1.92, -0.58], [2.32, -0.58], [2.34, -0.5], [2.26, -0.45], [1.98, -0.45]], -0.24, 0.24, 0.02), GRY);
      add(G, prism([[1.96, -0.47], [2.26, -0.47], [2.28, -0.42], [1.97, -0.42]], -0.2, 0.2, 0.02), SEAT);
      add(G, prism([[1.84, -0.47], [1.95, -0.47], [1.86, 0.36], [1.76, 0.36]], -0.24, 0.24, 0.02), GRY);
      add(G, prism([[1.95, -0.42], [2.0, -0.42], [1.91, 0.3], [1.86, 0.3]], -0.19, 0.19, 0.015), SEAT);
      for (const sd of [-1, 1]) { add(G, prism([[1.86, -0.45], [1.96, -0.45], [1.88, 0.1], [1.8, 0.1]], sd > 0 ? 0.19 : -0.27, sd > 0 ? 0.27 : -0.19, 0.012), GRY); add(G, box(2.0, 2.3, -0.5, -0.38, sd * 0.2, sd * 0.27, 0.012), GRY); add(G, box(1.84, 1.9, 0.12, 0.18, sd * 0.13 - 0.03, sd * 0.13 + 0.03, 0.006), M.met); }
      add(G, prism([[1.74, 0.36], [1.86, 0.36], [1.83, 0.62], [1.73, 0.6]], -0.13, 0.13, 0.02), GRY); add(G, prism([[1.86, 0.4], [1.9, 0.4], [1.87, 0.58], [1.84, 0.58]], -0.1, 0.1, 0.01), SEAT);
      /* yoke on a column, split grips with thumb buttons */
      strut(G, [2.55, -0.58, 0], [2.4, -0.27, 0], 0.03, M.met, 8); add(G, box(2.37, 2.43, -0.31, -0.25, -0.16, 0.16, 0.012), M.blk);
      for (const sd of [-1, 1]) { add(G, lpCyl(0.02, 0.022, 0.13, 8), M.blk, 2.36, -0.21, sd * 0.14); keep(add(C, box(2.35, 2.37, -0.15, -0.14, sd * 0.14 - 0.008, sd * 0.14 + 0.008, 0), sd > 0 ? M.red : M.cyan)).castShadow = false; }
      /* dashboard: a sloped slab with three live screens, a glare shield, key rows and a cyan strip */
      const DX = 2.68, DY0 = -0.4, DY1 = 0.02, dz = 0.62, lean = Math.atan2(0.16, DY1 - DY0);
      add(G, prism([[DX - 0.04, DY0], [DX + 0.12, DY0], [DX + 0.28, DY1], [DX + 0.12, DY1]], -dz, dz, 0.015), M.blk);
      add(G, prism([[DX + 0.12, DY1], [DX + 0.24, DY1 - 0.01], [DX + 0.22, DY1 + 0.03], [DX + 0.09, DY1 + 0.035]], -dz - 0.02, dz + 0.02, 0.008), GRY);
      for (const [zc, w, k] of [[-0.38, 0.32, 0], [0, 0.36, 2], [0.38, 0.32, 3]]) sc(zc, -0.15, w, 0.22, k, DX + 0.045, lean);
      for (let i = 0; i < 12; i++) { const z = -0.52 + i * 0.095, m = [GRL, M.cyan, GRL, AMB][i % 4]; keep(add(C, box(DX - 0.035, DX - 0.02, -0.355, -0.33, z - 0.03, z + 0.03, 0.004), m)).castShadow = false; }
      keep(add(C, box(DX - 0.045, DX - 0.035, -0.395, -0.385, -dz, dz, 0), M.cyan)).castShadow = false;
      /* side consoles: switch rows and a small screen each */
      for (const sd of [-1, 1]) { const zi = Math.min(zW(2.2, -0.35), zW(2.5, -0.35)) - 0.06, zc = sd * (zi - 0.11);
        add(G, prism([[1.95, -0.58], [2.62, -0.58], [2.62, -0.3], [2.5, -0.24], [1.95, -0.24]], ...zz(sd, zi - 0.22, zi), 0.012), M.blk);
        for (let i = 0; i < 6; i++) { add(G, lpCyl(0.008, 0.008, 0.035, 6), M.met, 2.05 + i * 0.07, -0.21, zc); keep(add(C, box(2.04 + i * 0.07, 2.06 + i * 0.07, -0.237, -0.232, zc - 0.035, zc - 0.02, 0), [M.cyan, AMB][i % 2])).castShadow = false; }
        { const t = canvasTex(192, 96, (c) => drawScreen(c, sd > 0 ? 1 : 0)); texs.push(t); screens.push([t, sd > 0 ? 1 : 0]); const m = keep(add(C, new THREE.PlaneGeometry(0.2, 0.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), 2.5, -0.237, zc + sd * 0.04)); m.rotation.z = 0.0; m.castShadow = false; }
      }
    }
    function buildBackWall(C) {
      const G = new THREE.Group(); G.userData.merge = true; C.add(G); const X0 = 1.335, AMB = basic('#FFB23A'), GRN = basic('#5CFF8A'), GRY = std('#3A3D42', 0.5, 0.5), GRL = std('#6E7277', 0.5, 0.5);
      const pb = (z0, z1, y0, y1, d, mat, b, x) => add(G, box((x || X0), (x || X0) + d, y0, y1, Math.min(z0, z1), Math.max(z0, z1), b === undefined ? 0.006 : b), mat);
      const scr = (zc, yc, w, h, kind, x, ry) => { const t = canvasTex(256, Math.round((256 * h) / w), (c) => drawScreen(c, kind)); texs.push(t); screens.push([t, kind]); const m = keep(add(C, new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), x, yc, zc)); if (ry) m.rotation.y = ry; m.castShadow = false; return m; };
      const led = (z, y, x, mat) => keep(add(C, box(x, x + 0.006, y - 0.007, y + 0.007, z - 0.007, z + 0.007, 0), mat)).castShadow = false;
      if (BW === 1) {
        for (const sd of [-1, 1]) { const za = sd * 0.3, zb = sd * 0.86;
          for (let k = 0; k < 4; k++) { const y0 = -0.42 + k * 0.36, y1 = y0 + 0.32, d = 0.1 + (k % 2) * 0.03;
            pb(za, zb, y0, y1, d, M.blk, 0.012); pb(za + sd * 0.01, za + sd * 0.04, y0 + 0.04, y1 - 0.04, d + 0.03, M.met, 0.004); pb(zb - sd * 0.04, zb - sd * 0.01, y0 + 0.04, y1 - 0.04, d + 0.03, M.met, 0.004);
            if (k % 2 === 0) scr((za + zb) / 2 - sd * 0.06, (y0 + y1) / 2 + 0.02, 0.3, 0.2, k + (sd > 0 ? 1 : 0), X0 + d + 0.004);
            else { for (let i = 0; i < 6; i++) led(za + sd * (0.12 + i * 0.06), y1 - 0.07, X0 + d, [M.cyan, GRN, AMB][i % 3]); for (let i = 0; i < 6; i++) add(G, new THREE.CylinderGeometry(0.01, 0.01, 0.04, 6).rotateZ(Math.PI / 2), M.met, X0 + d + 0.02, y0 + 0.1, za + sd * (0.12 + i * 0.06)); }
            for (const zq of [za + sd * 0.07, zb - sd * 0.07]) for (const yq of [y0 + 0.03, y1 - 0.03]) add(G, new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6).rotateZ(Math.PI / 2), M.met, X0 + d + 0.005, yq, zq); } }
        pb(-0.28, 0.28, 0.98, 1.2, 0.08, M.blk, 0.01);
        for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const z = -0.24 + i * 0.06, y = 1.04 + r * 0.09; add(G, box(X0 + 0.08, X0 + 0.11, y - 0.02, y + 0.02, z - 0.015, z + 0.015, 0.003), (i + r) % 3 ? GRY : M.red); }
        for (const z of [-0.18, 0, 0.18]) tube(G, [[X0 + 0.04, 1.2, z], [X0 + 0.06, 1.28, z * 1.2], [X0 - 0.02, 1.32, z * 1.4]], 0.018, z ? M.blk : M.red);
        keep(add(C, box(X0, X0 + 0.012, -0.5, -0.47, -0.86, 0.86, 0), M.cyan)).castShadow = false; }
      else if (BW === 2) {
        pb(-0.94, 0.94, -0.5, 1.18, 0.03, GRY, 0.01);
        const fr = (zc, yc, w, h, ry) => { const m = add(G, box(-0.025, 0.035, -h / 2 - 0.03, h / 2 + 0.03, -w / 2 - 0.03, w / 2 + 0.03, 0.012), M.blk); m.position.set(X0 + 0.04, yc, zc); m.rotation.y = ry || 0; };
        fr(0, 0.92, 0.6, 0.34); scr(0, 0.92, 0.6, 0.34, 0, X0 + 0.11);
        for (const sd of [-1, 1]) { const zc = sd * 0.6, ry = -sd * 0.35; fr(zc, 0.45, 0.46, 0.66, ry); const m = scr(zc, 0.45, 0.46, 0.66, sd > 0 ? 3 : 1, X0 + 0.11, ry); m.position.x = X0 + 0.11 + 0.02; }
        pb(-0.8, 0.8, -0.42, -0.02, 0.1, M.blk, 0.015);
        for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) { const z = -0.7 + i * 0.108, y = -0.33 + r * 0.11, m = [M.cyan, GRY, GRY, M.lamp, GRY][(i + r * 2) % 5];
          if (m === GRY) add(G, box(X0 + 0.1, X0 + 0.125, y - 0.035, y + 0.035, z - 0.04, z + 0.04, 0.006), GRY); else keep(add(C, box(X0 + 0.1, X0 + 0.122, y - 0.035, y + 0.035, z - 0.04, z + 0.04, 0.006), m)).castShadow = false; }
        for (const [a, b] of [[[X0 + 0.035, 1.2, -0.94], [X0 + 0.035, 1.2, 0.94]], [[X0 + 0.035, -0.48, -0.94], [X0 + 0.035, -0.48, 0.94]], [[X0 + 0.035, -0.48, -0.94], [X0 + 0.035, 1.2, -0.94]], [[X0 + 0.035, -0.48, 0.94], [X0 + 0.035, 1.2, 0.94]]]) keep(strut(C, a, b, 0.009, M.cyan, 4)).castShadow = false; }
      else {
        const plate = (pts, d0, d1, mat) => add(G, prism(pts.map(([z, y]) => [y, z]), d0, d1, 0.01).rotateY(0), mat);
        const pl = (pts, d, mat) => { const P2 = pts, F = [P2.map(([z, y]) => [X0, y, z]), P2.map(([z, y]) => [X0 + d, y, z])]; for (let i = 0; i < P2.length; i++) { const j = (i + 1) % P2.length; F.push([[X0, P2[i][1], P2[i][0]], [X0, P2[j][1], P2[j][0]], [X0 + d, P2[j][1], P2[j][0]], [X0 + d, P2[i][1], P2[i][0]]]); }
          let cz = 0, cy = 0; for (const q of P2) { cz += q[0] / P2.length; cy += q[1] / P2.length; } return add(G, polyGeo(F, [X0 + d / 2, cy, cz]), mat); };
        pl([[-0.92, -0.45], [-0.3, -0.45], [-0.3, 0.6], [-0.5, 0.95], [-0.92, 0.95]], 0.07, GRY); pl([[0.92, -0.45], [0.3, -0.45], [0.3, 0.6], [0.5, 0.95], [0.92, 0.95]], 0.07, GRY);
        pl([[-0.86, 0.1], [-0.36, 0.1], [-0.36, 0.5], [-0.52, 0.82], [-0.86, 0.82]], 0.11, GRL); pl([[0.36, -0.38], [0.86, -0.38], [0.86, 0.3], [0.36, 0.3]], 0.11, M.blk);
        pl([[-0.3, 0.98], [0.3, 0.98], [0.42, 1.18], [-0.42, 1.18]], 0.06, GRL);
        { const zc = 0.61, yc = 0.62; add(G, lpCyl(0.2, 0.2, 0.06, 8, 'x'), M.blk, X0 + 0.1, yc, zc); add(G, new THREE.TorusGeometry(0.16, 0.025, 6, 8).rotateY(Math.PI / 2), M.met, X0 + 0.14, yc, zc); keep(add(C, new THREE.CircleGeometry(0.12, 8).rotateY(Math.PI / 2), M.cyan, X0 + 0.135, yc, zc)).castShadow = false;
          for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(G, box(X0 + 0.12, X0 + 0.15, yc + Math.sin(a) * 0.2 - 0.015, yc + Math.sin(a) * 0.2 + 0.015, zc + Math.cos(a) * 0.2 - 0.015, zc + Math.cos(a) * 0.2 + 0.015, 0.003), M.met); } }
        for (let i = 0; i < 7; i++) add(G, box(X0 + 0.11, X0 + 0.13, -0.32 + i * 0.08, -0.3 + i * 0.08, 0.42, 0.8, 0.003), M.met);
        for (const [z, m] of [[-0.25, M.met], [-0.2, M.red], [0.24, M.met], [0.2, M.orange]]) tube(G, [[X0 + 0.05, -0.5, z], [X0 + 0.12, 0.0, z * 1.1], [X0 + 0.12, 0.7, z * 1.15], [X0 + 0.05, 1.15, z * 1.5]], 0.022, m);
        { const t = canvasTex(256, 128, drawHazardPlate); texs.push(t); const h = keep(add(C, new THREE.PlaneGeometry(0.4, 0.2).rotateY(Math.PI / 2), decal(t), X0 + 0.072, -0.2, -0.61)); h.castShadow = false; }
        add(G, lpCyl(0.06, 0.06, 0.34, 8), M.red, X0 + 0.14, 0.32, -0.62); add(G, lpCyl(0.025, 0.035, 0.06, 6), M.blk, X0 + 0.14, 0.52, -0.62); strut(G, [X0 + 0.14, 0.52, -0.62], [X0 + 0.2, 0.46, -0.58], 0.008, M.blk, 4);
        for (const y of [0.24, 0.42]) add(G, box(X0 + 0.07, X0 + 0.21, y - 0.015, y + 0.015, -0.69, -0.55, 0.004), M.met);
        for (const [z, y] of [[-0.88, -0.4], [-0.88, 0.9], [-0.34, 0.9], [0.34, -0.4], [0.88, -0.4], [0.88, 0.9], [-0.82, 0.14], [-0.4, 0.14]]) add(G, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6).rotateZ(Math.PI / 2), M.met, X0 + 0.115, y, z);
        keep(add(C, box(X0 + 0.07, X0 + 0.078, 0.97, 0.99, -0.42, 0.42, 0), M.cyan)).castShadow = false; }
    }
    /* "Desert Ranger", high poly, seated, facing +x, hip at the origin: charcoal flight suit, drab chest rig with pouches, a radio
       and a cyan beacon, a yellow helmet with a dark cyan-edged visor, an oxygen mask with a ribbed hose, pads, gloves, boots and
       harness. 2 heavy: shoulder armour, side pouches, thigh holster, night-vision mount. 3 night: helmet camera, cyan strobe, wrist
       computer, lit rig edges. Hands on the yoke, boots on the foot rest. */
    function buildRanger(v) {
      const RC = (o && o.rangerColors) || {}, G = new THREE.Group(), q = (hex, r, m) => std(RC[hex] || hex, r, m || 0);
      const SU = q('#3B3F45', 0.85), SU2 = q('#33373C', 0.85), RG = q('#4B5240', 0.85), RG2 = q('#3C4234', 0.85), HL = q('#E5A914', 0.32, 0.05), VI = q('#1E2A33', 0.12, 0.6), GL = q('#1A1A1C', 0.7), BT = q('#2B2C30', 0.75), WB = q('#1F2022', 0.8), CRM = q('#ECE6D6', 0.7);
      const sph = (r, sx, sy, sz, mat, x, y, z, grp) => { const m = add(grp || G, new THREE.SphereGeometry(r, 28, 20), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
      const limb = (a, b, r0, r1, mat, grp) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), m = add(grp || G, new THREE.CylinderGeometry(r1, r0, L, 24), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        m.quaternion.setFromUnitVectors(Y, dv.set(dx / L, dy / L, dz / L)); add(grp || G, new THREE.SphereGeometry(r0, 20, 14), mat, ...a); add(grp || G, new THREE.SphereGeometry(r1, 20, 14), mat, ...b); return m; };
      const hose = (pts, r, mat, ribs) => { tube(G, pts, r, mat); if (ribs) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))); for (let i = 1; i < ribs; i++) { const p = c.getPoint(i / ribs); add(G, new THREE.SphereGeometry(r * 1.35, 10, 6), mat, p.x, p.y, p.z).scale.set(1, 0.55, 1); } } };
      /* pelvis, torso, belt */
      sph(0.17, 1.0, 0.72, 1.18, SU, 0.0, 0.03, 0);
      limb([-0.01, 0.06, 0], [-0.04, 0.3, 0], 0.15, 0.16, SU);
      sph(0.19, 0.8, 1.0, 1.15, SU, -0.05, 0.4, 0);
      add(G, new THREE.TorusGeometry(0.17, 0.025, 10, 32).rotateX(Math.PI / 2), WB, -0.01, 0.1, 0).scale.set(0.95, 1, 1.12);
      add(G, box(0.135, 0.17, 0.07, 0.13, -0.035, 0.035, 0.008), M.met);
      /* chest rig: plate, three pouches with flaps, radio with antenna, cyan beacon, name tape, 05 patch */
      add(G, box(0.06, 0.135, 0.18, 0.5, -0.15, 0.15, 0.03), RG);
      for (const z of [-0.095, 0, 0.095]) { add(G, box(0.13, 0.19, 0.19, 0.31, z - 0.043, z + 0.043, 0.012), RG2); add(G, box(0.135, 0.195, 0.29, 0.325, z - 0.046, z + 0.046, 0.01), RG); add(G, box(0.19, 0.196, 0.3, 0.315, z - 0.008, z + 0.008, 0.002), M.met); }
      add(G, box(0.1, 0.17, 0.36, 0.47, 0.06, 0.13, 0.012), GL); strut(G, [0.14, 0.47, 0.11], [0.14, 0.62, 0.13], 0.005, GL, 6); keep(add(G, new THREE.SphereGeometry(0.013, 10, 8), M.cyan, 0.172, 0.42, 0.095));
      { const t = canvasTex(256, 64, (c) => { const g = c.getContext('2d'); g.fillStyle = '#ECE6D6'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1A1A1C'; g.font = '700 46px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ZK-SW05', 128, 35); }); texs.push(t);
        keep(add(G, new THREE.PlaneGeometry(0.12, 0.03).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), 0.137, 0.44, -0.07)); }
      { const t = canvasTex(64, 64, (c) => { const g = c.getContext('2d'); g.fillStyle = '#1A1A1C'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#E5A914'; g.font = '700 40px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('05', 32, 36); g.strokeStyle = '#5BE4F2'; g.lineWidth = 4; g.strokeRect(3, 3, 58, 58); }); texs.push(t);
        const pm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); for (const sd of [-1, 1]) { const m = keep(add(G, new THREE.PlaneGeometry(0.06, 0.06), pm, -0.04, 0.44, sd * 0.235)); if (sd < 0) m.rotation.y = Math.PI; } }
      /* harness straps over the shoulders to the seat */
      for (const sd of [-1, 1]) { tube(G, [[-0.17, 0.62, sd * 0.13], [-0.06, 0.6, sd * 0.13], [0.06, 0.52, sd * 0.12], [0.135, 0.36, sd * 0.1], [0.15, 0.12, sd * 0.06], [0.14, 0.06, 0]], 0.012, WB); add(G, box(0.15, 0.17, 0.05, 0.11, -0.04, 0.04, 0.01), M.met); }
      /* neck, helmet, visor with cyan edges, oxygen mask with a ribbed hose to the chest */
      limb([-0.04, 0.55, 0], [-0.03, 0.63, 0], 0.055, 0.055, SU2);
      const H = new THREE.Group(); H.position.set(-0.02, 0.74, 0); H.userData.merge = true; G.add(H); G.userData.head = H;
      { const m = add(H, new THREE.SphereGeometry(0.138, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.66), HL, 0, 0, 0); m.scale.set(1.1, 1, 0.98);
        const vz = add(H, new THREE.SphereGeometry(0.146, 36, 12, Math.PI - 0.95, 1.9, Math.PI * 0.4, Math.PI * 0.2), VI, 0, 0, 0); vz.scale.set(1.1, 1, 0.98);
        for (const t of [Math.PI * 0.4, Math.PI * 0.6 - 0.012]) { const e = keep(add(H, new THREE.SphereGeometry(0.148, 36, 2, Math.PI - 0.95, 1.9, t, 0.014), M.cyan, 0, 0, 0)); e.scale.set(1.1, 1, 0.98); }
        add(H, new THREE.TorusGeometry(0.1, 0.012, 8, 28).rotateX(Math.PI / 2), HL, -0.02, -0.07, 0).scale.set(1.15, 1, 1.1);
        add(H, box(-0.02, 0.02, 0.12, 0.15, -0.025, 0.025, 0.01), GL);
        for (const sd of [-1, 1]) add(H, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20).rotateX(Math.PI / 2), GL, -0.01, -0.02, sd * 0.135);
        add(H, new THREE.CylinderGeometry(0.03, 0.055, 0.08, 22).rotateZ(-Math.PI / 2), GL, 0.15, -0.08, 0);
        for (let i = 0; i < 4; i++) add(H, box(0.188, 0.192, -0.098 + i * 0.012, -0.093 + i * 0.012, -0.02, 0.02, 0), M.met); }
      hose([[0.16, 0.65, 0], [0.18, 0.58, 0.03], [0.17, 0.5, 0.06], [0.15, 0.44, 0.02]], 0.014, GL, 9);
      /* arms: shoulders, upper arms, elbow pads, forearms, gloves on the yoke */
      for (const sd of [-1, 1]) { const sh = [-0.05, 0.5, sd * 0.22], el = [0.02, 0.25, sd * 0.27], wr = [0.17, 0.16, sd * 0.13], hd = [0.21, 0.14, sd * 0.1];
        sph(0.075, 1, 1, 1, SU, ...sh); limb(sh, el, 0.058, 0.05, SU); limb(el, wr, 0.05, 0.04, SU); sph(0.05, 1.1, 0.6, 1.1, RG, el[0] - 0.01, el[1] - 0.005, el[2] + sd * 0.012);
        add(G, new THREE.CylinderGeometry(0.045, 0.045, 0.035, 18), GL, wr[0] - 0.01, wr[1] + 0.005, wr[2]).rotation.z = -1.1;
        sph(0.045, 1.25, 0.8, 0.95, GL, ...hd); for (let i = 0; i < 4; i++) limb([hd[0] + 0.03, hd[1] + 0.02 - i * 0.012, hd[2] - sd * 0.02], [hd[0] + 0.045, hd[1] - 0.005 - i * 0.012, hd[2] - sd * 0.03], 0.011, 0.01, GL); }
      /* legs: thighs, knee pads, shins, boots on the foot rest */
      for (const sd of [-1, 1]) { const hp = [0.02, -0.02, sd * 0.1], kn = [0.38, 0.1, sd * 0.13], an = [0.46, -0.12, sd * 0.13];
        limb(hp, kn, 0.085, 0.062, SU); limb(kn, an, 0.06, 0.045, SU); sph(0.06, 0.65, 1.05, 1, RG, kn[0] + 0.035, kn[1] - 0.03, kn[2]);
        sph(0.022, 1, 1, 1, M.met, kn[0] + 0.07, kn[1] - 0.03, kn[2]);
        add(G, box(0.4, 0.58, -0.205, -0.12, sd * 0.13 - 0.05, sd * 0.13 + 0.05, 0.03), BT); sph(0.05, 1.3, 0.8, 1, BT, 0.55, -0.15, sd * 0.13); add(G, box(0.39, 0.6, -0.21, -0.19, sd * 0.13 - 0.055, sd * 0.13 + 0.055, 0.008), GL);
        for (let i = 0; i < 3; i++) add(G, box(0.43, 0.45, -0.12 + i * 0.03, -0.11 + i * 0.03, sd * 0.13 - 0.045, sd * 0.13 + 0.045, 0.003), M.met); }
      if (v === 2) { /* heavy: shoulder armour, side pouches, thigh holster, night-vision mount and tubes */
        for (const sd of [-1, 1]) { const m = add(G, new THREE.SphereGeometry(0.1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), RG, -0.05, 0.52, sd * 0.225); m.rotation.x = sd * 0.5; m.scale.set(1.05, 0.9, 1);
          add(G, box(-0.04, 0.08, 0.1, 0.22, sd * 0.17, sd * 0.22, 0.012), RG2); }
        add(G, box(0.05, 0.22, -0.1, 0.02, 0.15, 0.22, 0.02), GL); add(G, box(0.12, 0.2, -0.06, 0.0, 0.215, 0.225, 0.004), M.met);
        add(H, box(0.1, 0.15, 0.08, 0.12, -0.03, 0.03, 0.008), GL); for (const sd of [-1, 1]) add(H, new THREE.CylinderGeometry(0.022, 0.025, 0.08, 18).rotateZ(-Math.PI / 2), GL, 0.17, 0.065, sd * 0.03);
        for (const sd of [-1, 1]) keep(add(H, new THREE.CircleGeometry(0.018, 16).rotateY(Math.PI / 2), M.cyan, 0.211, 0.065, sd * 0.03)); }
      if (v === 3) { /* night: helmet camera, cyan strobe, wrist computer, lit rig edges */
        add(H, box(-0.04, 0.06, 0.02, 0.07, 0.13, 0.17, 0.008), GL); add(H, new THREE.CylinderGeometry(0.016, 0.016, 0.03, 14).rotateZ(-Math.PI / 2), M.met, 0.075, 0.045, 0.15); keep(add(H, new THREE.CircleGeometry(0.011, 12).rotateY(Math.PI / 2), VI, 0.091, 0.045, 0.15));
        add(H, new THREE.CylinderGeometry(0.02, 0.024, 0.03, 16), GL, -0.06, 0.15, 0); keep(add(H, new THREE.SphereGeometry(0.018, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.cyan, -0.06, 0.165, 0));
        add(G, box(0.08, 0.15, 0.17, 0.2, -0.17, -0.11, 0.008), GL); keep(add(G, new THREE.PlaneGeometry(0.05, 0.035).rotateX(-Math.PI / 2), M.cyan, 0.115, 0.203, -0.14));
        for (const [a, b] of [[[0.137, 0.18, -0.15], [0.137, 0.5, -0.15]], [[0.137, 0.18, 0.15], [0.137, 0.5, 0.15]], [[0.137, 0.5, -0.15], [0.137, 0.5, 0.15]]]) keep(strut(G, a, b, 0.004, M.cyan, 4)); }
      return G;
    }
    const decal = (map) => std('#FFFFFF', 0.45, 0.1, { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, userData: { decal: true } });
    const texs = [];
    const Y = new V3(0, 1, 0), dv = new V3();
    /* every assembly is a group with a direction to travel when the ship is pulled apart */
    const asms = [], named = {};
    const asm = (part, ex, parent) => { const g = new THREE.Group(); g.userData.part = 's05' + part; (parent || inner).add(g); if (ex) asms.push({ g, ex: new V3().fromArray(ex), home: new V3() }); return g; };
    const zz = (s, z0, z1) => [Math.min(s * z0, s * z1), Math.max(s * z0, s * z1)];
    const add = (grp, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; grp.add(m); return m; };
    const keep = (m, shadow) => { m.userData.keep = true; m.castShadow = !!shadow; return m; };
    const strut = (grp, a, b, r, mat, seg) => { dv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = dv.length(), m = add(grp, new THREE.CylinderGeometry(r, r, len, seg || 6), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(Y, dv.normalize()); return m; };
    const tube = (grp, pts, r, mat) => add(grp, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(p[0], p[1], p[2]))), Math.max(8, pts.length * 5), r, 5, false), mat);
    /* the ranger on its own, for the skiff's cockpit: merged by material, the head kept as a group that can turn */
    if (o && o.rangerOnly) { const g = buildRanger(o.rangerOnly), ms = []; g.traverse((x) => { if (x !== g && x.userData.merge) ms.push(x); }); ms.forEach(merge); merge(g); return { group: g, head: g.userData.head }; }

    /* ================= the sub-frame: a tube cage round a machinery core ================= */
    const F = asm('machinery', null); named.frame = F;
    { /* the cage's lower hoop corners ride just above the floor, which rises toward the tail */
      const lo = (x) => FLOOR(x) + 0.08, HOOP = (x) => [[0.8, lo(x)], [0.8, 0.6], [0.5, 1.0], [-0.5, 1.0], [-0.8, 0.6], [-0.8, lo(x)]], XS = [1.28, 0.55, -0.2, -0.95, -1.7, -2.2];
      for (const x of XS) { const H = HOOP(x); for (let i = 0; i < 6; i++) { const a = H[i], b = H[(i + 1) % 6]; strut(F, [x, a[1], a[0]], [x, b[1], b[0]], 0.045, M.blk); } }
      for (let i = 0; i < 6; i++) strut(F, [XS[0], HOOP(XS[0])[i][1], HOOP(XS[0])[i][0]], [XS[5], HOOP(XS[5])[i][1], HOOP(XS[5])[i][0]], 0.05, M.blk);
      for (let k = 0; k < 5; k++) { const x0 = XS[k], x1 = XS[k + 1], up = k % 2;
        for (const s of [-1, 1]) strut(F, [x0, up ? lo(x0) : 0.6, s * 0.8], [x1, up ? 0.6 : lo(x1), s * 0.8], 0.035, M.blk);
        strut(F, [x0, 1.0, up ? -0.5 : 0.5], [x1, 1.0, up ? 0.5 : -0.5], 0.035, M.blk); }
      /* gusset plates at the lower corners */
      for (const x of XS) for (const s of [-1, 1]) add(F, new THREE.BoxGeometry(0.12, 0.16, 0.02), M.met, x, lo(x) + 0.08, s * 0.8);
      /* the core: engine block (its belly following the floor), tanks, blowers */
      add(F, prism([[-2.05, lo(-2.05) + 0.06], [1.15, lo(1.15) + 0.06], [1.15, 0.35], [-2.05, 0.35]], -0.6, 0.6, 0.05), M.blk);
      add(F, box(-1.7, 0.4, 0.35, 0.7, -0.42, 0.42, 0.04), M.pad);
      for (const z of [-0.28, 0.28]) add(F, new THREE.CylinderGeometry(0.17, 0.17, 1.3, 14).rotateZ(Math.PI / 2), M.met, -0.75, 0.74, z);
      for (const s of [-1, 1]) { add(F, new THREE.CylinderGeometry(0.3, 0.3, 0.08, 20).rotateX(Math.PI / 2), M.met, -1.3, 0.02, s * 0.62); add(F, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 20).rotateX(Math.PI / 2), M.rub, -1.3, 0.02, s * 0.63);
        for (let i = 0; i < 5; i++) add(F, new THREE.BoxGeometry(0.025, 0.44, 0.02), M.met, -1.3 - 0.16 + i * 0.08, 0.02, s * 0.69);
        add(F, new THREE.BoxGeometry(0.5, 0.3, 0.1), M.met, 0.2, -0.25, s * 0.62); add(F, new THREE.BoxGeometry(0.3, 0.2, 0.08), M.yel2, -0.45, 0.1, s * 0.63); }
      /* cable runs in red and orange, and two grey hoses */
      for (const [z, mat, r] of [[0.52, M.red, 0.028], [-0.5, M.red, 0.028], [0.3, M.orange, 0.024], [-0.34, M.orange, 0.024]]) tube(F, [[1.0, 0.5, z], [0.3, 0.86, z * 1.25], [-0.6, 0.6, z * 1.35], [-1.3, 0.9, z * 1.2], [-2.0, 0.55, z]], r, mat);
      for (const s of [-1, 1]) { tube(F, [[0.9, -0.45, s * 0.66], [0.2, 0.1, s * 0.72], [-0.5, -0.28, s * 0.7], [-1.9, -0.12, s * 0.66]], 0.026, M.red); tube(F, [[-1.9, 0.6, s * 0.5], [-1.5, 0.45, s * 0.7], [-0.9, 0.5, s * 0.68]], 0.04, M.met); }
      /* rear bracket that carries the tail */
      add(F, box(-2.45, -2.15, -0.3, 0.7, -0.5, 0.5, 0.04), M.blk); }

    /* ================= cockpit and nose: a smooth shell with a wraparound screen ================= */
    const C = asm('canopy', [2.6, 0, 0]); named.canopy = C;
    const livSide = {}, livUV = (s) => (x, y) => [s > 0 ? (x - LS.X0) / LS.LW : 1 - (x - LS.X0) / LS.LW, (y - LS.Y0) / LS.LH];
    const CREW = new V3(-3.15, -0.3, -0.45); /* one seat, on the centre line, as on the sheet */
    { /* the "Roadster" nose: one smooth shell lofted from the cabin to a blunt, wide front, like a sports car's.
         Sections are rounded boxes (superellipses); the windscreen wraps round with no centre post and runs into a
         side window each side; the front face carries a full-width light bar over a broad intake and a splitter. */
      const lerpK = (K, x) => { for (let i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) { const t = SW.smooth(K[i][0], K[i + 1][0], x) * 0.5 + 0.5 * (x - K[i][0]) / (K[i + 1][0] - K[i][0]); return K[i][1] + (K[i + 1][1] - K[i][1]) * t; } return K[K.length - 1][1]; };
      const TOP = [[1.3, 1.3], [1.75, 1.12], [2.0, 0.97], [2.25, 0.86], [3.45, 0.0], [4.05, -0.22]], BOT = [[1.3, -0.6], [3.2, -0.77], [4.05, -0.845]], WID = [[1.3, 1.08], [3.0, 1.02], [4.05, 0.88]];
      /* stations: the glass edges (1.72, 2.25, 3.45) are on the grid so its outline is clean; the last few close the front */
      const XS = [1.3, 1.5, 1.72, 1.9, 2.08, 2.25, 2.45, 2.65, 2.85, 3.05, 3.25, 3.45, 3.6, 3.75, 3.9, 4.05], CAP = [[0.07, 0.965], [0.12, 0.88], [0.15, 0.7], [0.165, 0.4]];
      const NV = 48, EXP = 3.0, BELT = 1, SIDE = 9; /* rows: the beltline is 1 step up from the flank; side windows reach 9 steps up */
      const rows = [];
      const section = (x, top, bot, w) => { const yc = (top + bot) / 2, h = (top - bot) / 2, r = [];
        for (let j = 0; j < NV; j++) { const a = (j / NV) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); r.push([x, yc + h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / EXP), w * Math.sign(c) * Math.pow(Math.abs(c), 2 / EXP)]); } return r; };
      for (const x of XS) rows.push(section(x, lerpK(TOP, x), lerpK(BOT, x), lerpK(WID, x)));
      { const t = lerpK(TOP, 4.05), b = lerpK(BOT, 4.05), w = lerpK(WID, 4.05), yc = (t + b) / 2, h = (t - b) / 2; for (const [dx, k] of CAP) rows.push(section(4.05 + dx, yc + h * k, yc - h * k, w * (0.55 + 0.45 * k) * (k < 0.5 ? 0.9 : 1))); }
      const NR = rows.length, P = [], N = new Float32Array((NR * NV + 1) * 3);
      for (const r of rows) for (const q of r) P.push(q[0], q[1], q[2]);
      { const l = rows[NR - 1]; let y = 0; for (const q of l) y += q[1] / NV; P.push(l[0][0] + 0.012, y, 0); }
      const idx = { yel: [], glass: [] }, vid = (i, j) => i * NV + (j % NV);
      const isGlass = (i, j) => { const x = (XS[i] + XS[i + 1]) / 2, up = j >= BELT && j < NV / 2 - BELT; if (!up || i >= XS.length - 1) return false;
        if (x > 2.25 && x < 3.45) return true; return x > 1.72 && x < 2.25 && (j < SIDE || j >= NV / 2 - SIDE); };
      for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NV; j++) { const a = vid(i, j), b = vid(i, j + 1), c = vid(i + 1, j), d = vid(i + 1, j + 1); (isGlass(i, j) ? idx.glass : idx.yel).push(a, b, c, b, d, c); }
      for (let j = 0; j < NV; j++) idx.yel.push(vid(NR - 1, j), vid(NR - 1, j + 1), NR * NV);
      /* smooth normals over the whole shell, shared by the paint and the glass */
      { const all = idx.yel.concat(idx.glass); for (let t = 0; t < all.length; t += 3) { const a = all[t] * 3, b = all[t + 1] * 3, c = all[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
        /* make sure they point outwards */
        let dot = 0; for (let k = 0; k < NV * 3; k += 3) dot += N[k + 1] * (P[k + 1]) + N[k + 2] * P[k + 2];
        const sg = dot < 0 ? -1 : 1; if (sg < 0) for (const key of ['yel', 'glass']) { const I = idx[key]; for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } }
        for (let k = 0; k < N.length; k += 3) { const l = (Math.hypot(N[k], N[k + 1], N[k + 2]) || 1) * sg; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; } }
      const shell = (I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(N), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); g.setIndex(I); return g; };
      let DP = P, DN = N, DY = idx.yel;
      if (!CK) { keep(add(C, shell(idx.yel), M.yelD), true); const gm = keep(add(C, shell(idx.glass), M.glass)); gm.renderOrder = 2; gm.userData.glass = true; }
      else { /* angled panels: flat-faced sections on fewer stations; the glass becomes flat panes framed in black, the paint gets crease lines */
        const NP = NPOLY[CK], K = NP.p.length, taper = (x) => (CK === 3 ? 1 - 0.18 * SW.smooth(3.0, 4.05, x) : 1);
        const FX = CK === 2 ? [1.3, 1.5, 1.72, 2.0, 2.25, 2.85, 3.45, 3.75, 4.05] : [1.3, 1.5, 1.72, 2.0, 2.25, 2.65, 3.05, 3.45, 3.75, 4.05];
        const ring = (x, top, bot, w) => { const yc = (top + bot) / 2, h = (top - bot) / 2; return NP.p.map(([u, v]) => [x, yc + h * v, w * u]); };
        const R = FX.map((x) => ring(x, lerpK(TOP, x), lerpK(BOT, x), lerpK(WID, x) * taper(x))), XA = FX.slice();
        { const t = lerpK(TOP, 4.05), b = lerpK(BOT, 4.05), w = lerpK(WID, 4.05) * taper(4.05), yc = (t + b) / 2, h = (t - b) / 2;
          for (const [dx, k] of [[0.08, 0.93], [0.15, 0.72]]) { R.push(ring(4.05 + dx, yc + h * k, yc - h * k, w * (0.6 + 0.4 * k))); XA.push(4.05 + dx); } }
        const FY = [], FG = [];
        for (let i = 0; i < R.length - 1; i++) { const xm = (XA[i] + XA[i + 1]) / 2;
          for (let e = 0; e < K; e++) { const f = (e + 1) % K, A = R[i][e], B = R[i][f], C2 = R[i + 1][f], D = R[i + 1][e];
            const glass = (xm > 2.25 && xm < 3.45 && NP.w.includes(e)) || (xm > 1.72 && xm < 2.25 && NP.s.includes(e));
            const tri = CK === 2 || (glass && CK === 3) ? ((i + e) % 2 ? [[A, B, C2], [A, C2, D]] : [[A, B, D], [B, C2, D]]) : [[A, B, C2, D]];
            for (const q of tri) (glass ? FG : FY).push(q); } }
        FY.push(R[R.length - 1].slice());
        const axis = (cx, cy, cz) => { if (cx > 4.16) return [cx - 1, cy, cz]; const x = Math.max(1.3, Math.min(4.05, cx)); return [Math.min(cx, 4.0), (lerpK(TOP, x) + lerpK(BOT, x)) / 2, 0]; };
        const gY = polyGeo(FY, axis), gG = polyGeo(FG, axis);
        keep(add(C, gY, M.yelD), true); const gm = keep(add(C, gG, M.glass)); gm.renderOrder = 2; gm.userData.glass = true;
        [DP, DN, DY] = geoArrays(gY);
        /* black frames on every pane edge, fine dark lines on the painted creases */
        const fr = new THREE.Group(); fr.userData.merge = true; C.add(fr);
        const E = new Map(), key = (p) => p.map((v) => v.toFixed(3)).join(','), nrm = (f) => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
        for (const [list, gl] of [[FY, false], [FG, true]]) for (const f of list) { const n = nrm(f); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], ka = key(a), kb = key(b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!E.has(k)) E.set(k, { a, b, n: [], gl: false }); const ed = E.get(k); ed.n.push(n); if (gl) ed.gl = true; } }
        for (const { a, b, n, gl } of E.values()) { if (gl) { strut(fr, a, b, 0.02, M.blk, 5); continue; } if (n.length === 2 && Math.abs(n[0][0] * n[1][0] + n[0][1] * n[1][1] + n[0][2] * n[1][2]) > 0.995) continue; strut(fr, a, b, 0.007, M.blk, 4); } }
      /* livery: the side lettering carries on over the nose; a cyan arrow on the bonnet */
      for (const s of [1, -1]) { const lt = canvasTex(2720, 960, (c) => drawLivSide(c, s < 0, FLOOR)); texs.push(lt); livSide[s] = lt;
        keep(add(C, projDecal(DP, DN, DY, (nx, ny, nz) => nz * s > 0.08 && ny < 0.55, livUV(s), 0.004), decal(lt))); }
      { const nt = canvasTex(360, 320, drawLivNoseTop); texs.push(nt); keep(add(C, projDecal(DP, DN, DY, (nx, ny, nz, x, y, z) => ny > 0.5 && x > 3.45 && Math.abs(z) < 0.38, (x, y, z) => [(x - 3.4) / 0.9, 1 - (z + 0.4) / 0.8], 0.004), decal(nt))); }
      /* a dark seal round the glass: along the beltline, the screen's base and the window's rear edge */
      const pt = (i, j) => rows[i][((j % NV) + NV) % NV];
      if (!CK) for (const j of [BELT, NV / 2 - BELT]) for (let i = 2; i < 11; i++) strut(C, pt(i, j), pt(i + 1, j), 0.022, M.blk, 5);
      if (!CK) for (let j = BELT; j < NV / 2 - BELT; j++) strut(C, pt(11, j), pt(11, j + 1), 0.022, M.blk, 5);
      if (!CK) for (const [j0, j1] of [[BELT, SIDE], [NV / 2 - SIDE, NV / 2 - BELT]]) { for (let j = j0; j < j1; j++) strut(C, pt(2, j), pt(2, j + 1), 0.02, M.blk, 5); }
      if (!CK) for (const j of [SIDE, NV / 2 - SIDE]) for (let i = 2; i < 5; i++) strut(C, pt(i, j), pt(i + 1, j), 0.02, M.blk, 5);
      /* the face: a light bar from edge to edge, the wide intake with two slats, a corner vent each side, the splitter */
      { const lw = CK ? (CK === 3 ? 0.5 : 0.6) : 0.7; add(C, box(4.17, 4.225, -0.385, -0.335, -lw, lw, 0.012), M.lamp); }
      for (const s of [-1, 1]) { if (!CK) strut(C, [4.2, -0.36, s * 0.7], [4.06, -0.36, s * 0.845], 0.025, M.lamp, 6); add(C, box(4.15, 4.215, -0.7, -0.56, s * 0.56, s * 0.74, 0.015), M.blk); }
      add(C, box(4.14, 4.225, -0.76, -0.5, -0.5, 0.5, 0.02), M.blk);
      for (const y of [-0.585, -0.675]) add(C, box(4.2, 4.235, y - 0.012, y + 0.012, -0.47, 0.47, 0), M.met);
      add(C, prism([[3.15, -0.83], [4.3, -0.93], [4.33, -0.9], [4.3, -0.87], [3.15, -0.77]], -0.9, 0.9, 0.02), M.blk);
      for (const s of [-1, 1]) add(C, prism([[3.5, -0.86], [4.28, -0.93], [4.28, -0.72], [4.1, -0.84], [3.5, -0.8]], s * 0.9 - 0.02, s * 0.9 + 0.02, 0), M.blk);
      if (LN >= 3 && CK !== 3) { const xs = [3.5, 3.66, 3.82, 3.98], tp = xs.map((x) => [x, lerpK(TOP, x) + 0.03]), bt = xs.slice().reverse().map((x) => [x, lerpK(TOP, x) - 0.02]);
        add(C, prism(tp.concat(bt), -0.3, 0.3, 0.012), M.yel); add(C, prism(tp.concat(bt).map(([x, y]) => [x, y + 0.004]), -0.27, -0.24, 0), M.blk); add(C, prism(tp.concat(bt).map(([x, y]) => [x, y + 0.004]), 0.24, 0.27, 0), M.blk); }
      /* grey angled panels on the cockpit side, behind and below the side window, as in the reference */
      if (EMB && CK === 1) {
        const GRY = std('#A9ADB2', 0.5, 0.35), GRD = std('#6E7277', 0.55, 0.4), eg = new THREE.Group(); eg.userData.merge = true; C.add(eg);
        const yc = (x) => (lerpK(TOP, x) + lerpK(BOT, x)) / 2, hh = (x) => (lerpK(TOP, x) - lerpK(BOT, x)) / 2;
        const cr = (x) => yc(x) + 0.45 * hh(x), fb = (x) => yc(x) - 0.15 * hh(x), wz = (x) => lerpK(WID, x);
        const plate = (s, pts, z0, z1, mat, outline, bev, ow) => { const zm = wz((pts[0][0] + pts[1][0]) / 2);
          if (outline) add(eg, prism(inset(pts, -(ow || 0.014)), Math.min(s * (zm + z0 - 0.004), s * (zm + z0 + 0.006)), Math.max(s * (zm + z0 - 0.004), s * (zm + z0 + 0.006)), 0), M.blk);
          return add(eg, prism(pts, Math.min(s * (zm + z0), s * (zm + z1)), Math.max(s * (zm + z0), s * (zm + z1)), bev === undefined ? 0.008 : bev), mat); };
        /* a wedge plate: thick at its aft edge, thin at the front, so it reads as a blade swept forward */
        const wplate = (s, pts, z0, za, zf, mat, ow) => { const zm = wz((pts[0][0] + pts[1][0]) / 2), xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), zt = (x) => za + ((zf - za) * (x - x0)) / (x1 - x0);
          add(eg, prism(inset(pts, -(ow || 0.016)), Math.min(s * (zm + z0 - 0.004), s * (zm + z0 + 0.006)), Math.max(s * (zm + z0 - 0.004), s * (zm + z0 + 0.006)), 0), M.blk);
          const bot = pts.map(([x, y]) => [x, y, s * (zm + z0)]), top = pts.map(([x, y]) => [x, y, s * (zm + zt(x))]), F = [bot, top];
          for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; F.push([bot[i], bot[j], top[j], top[i]]); }
          let cx = 0, cy = 0; for (const [x, y] of pts) { cx += x / pts.length; cy += y / pts.length; }
          return add(eg, polyGeo(F, [cx, cy, s * (zm + z0 - 0.6)]), mat); };
        const bolt = (s, x, y, z, r) => add(eg, new THREE.CylinderGeometry(r || 0.013, r || 0.013, 0.014, 8).rotateX(Math.PI / 2), M.met, x, y, s * (wz(x) + z));
        const slats = (s, x0, x1, ya, yb, z, n) => { const h = (ya - yb), sl = 0.04;
          plate(s, [[x0, ya], [x1, ya - sl], [x1, yb - sl], [x0, yb]], z, z + 0.006, M.blk);
          for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t; add(eg, box(x - 0.012, x + 0.012, yb - sl * t + 0.012, ya - sl * t - 0.012, Math.min(s * (wz(x) + z + 0.006), s * (wz(x) + z + 0.018)), Math.max(s * (wz(x) + z + 0.006), s * (wz(x) + z + 0.018)), 0), GRD).rotation.z = 0; } };
        for (const s of [1, -1]) {
          const A = [1.68, cr(1.68) - 0.03], B = [2.24, cr(2.24) - 0.03];
          const BIG = [A, B, [2.36, cr(2.36) - 0.2], [2.26, fb(2.26) + 0.03], [1.72, fb(1.72) + 0.03]];
          if (EMB === 1) { /* stacked plates: one big grey plate under the window line, a darker recess with two louvred slots, bolts and a grip */
            plate(s, BIG, 0.0, 0.035, GRY, true);
            plate(s, [[1.78, cr(1.78) - 0.08], [2.2, cr(2.2) - 0.08], [2.2, cr(2.2) - 0.36], [1.78, cr(1.78) - 0.36]], 0.035, 0.042, GRD, true);
            slats(s, 1.82, 2.16, cr(1.82) - 0.11, cr(1.82) - 0.2, 0.042, 7); slats(s, 1.82, 2.16, cr(1.82) - 0.24, cr(1.82) - 0.33, 0.042, 7);
            for (const [x, y] of [[1.74, cr(1.74) - 0.06], [2.22, cr(2.22) - 0.06], [1.76, fb(1.76) + 0.07], [2.22, fb(2.22) + 0.08], [2.31, cr(2.31) - 0.19]]) bolt(s, x, y, 0.04);
            add(eg, box(1.9, 2.1, fb(2.0) + 0.1, fb(2.0) + 0.125, Math.min(s * (wz(2) + 0.035), s * (wz(2) + 0.065)), Math.max(s * (wz(2) + 0.035), s * (wz(2) + 0.065)), 0.004), M.blk); }
          else if (EMB === 2) { /* cheek armour: the big grey plate with one wide louvred vent, and a raised darker-yellow cheek running forward along the nose */
            plate(s, BIG, 0.0, 0.04, GRY, true);
            plate(s, [[1.78, cr(1.78) - 0.1], [2.24, cr(2.24) - 0.1], [2.24, fb(2.24) + 0.1], [1.78, fb(1.78) + 0.1]], 0.04, 0.047, GRD, true);
            slats(s, 1.82, 2.2, cr(1.82) - 0.13, fb(1.82) + 0.13, 0.047, 10);
            for (const [x, y] of [[1.74, cr(1.74) - 0.06], [2.22, cr(2.22) - 0.06], [1.76, fb(1.76) + 0.06], [2.22, fb(2.22) + 0.07]]) bolt(s, x, y, 0.045);
            plate(s, [[2.4, cr(2.4) - 0.04], [3.35, cr(3.35) - 0.03], [2.5, Math.max(fb(2.45) + 0.04, cr(2.4) - 0.4)]], 0.0, 0.04, M.yel2, true);
            plate(s, [[2.5, cr(2.5) - 0.08], [3.05, cr(3.05) - 0.06], [2.56, cr(2.5) - 0.25]], 0.04, 0.05, GRD, true); }
          else { /* layered shards: three overlapping grey plates at different depths with dark gaps, a slatted vent, bolts, a red lamp and a yellow cheek.
                    4 thick shards (twice as deep, heavier bevels), 5 armoured stack (each layer steps further out, an extra plate over the vent),
                    6 blade shards (wedges, thick aft and thin forward) */
            const k = EMB === 3 ? 1 : EMB === 4 ? 2.1 : EMB === 5 ? 2.2 : 2.0, bev = EMB === 3 ? 0.008 : 0.018, ow = EMB === 3 ? 0.014 : 0.02, step = EMB === 5 ? 0.03 : 0, br = EMB === 3 ? 0.013 : 0.018;
            const S1 = [A, B, [2.3, cr(2.3) - 0.26], [1.72, cr(1.72) - 0.32]], S2 = [[1.88, cr(1.88) - 0.2], [2.4, cr(2.4) - 0.14], [2.3, fb(2.3) + 0.03], [1.92, fb(1.92) + 0.02]], S3 = [[1.7, cr(1.7) - 0.36], [1.94, cr(1.94) - 0.32], [1.88, fb(1.88) + 0.02], [1.73, fb(1.73) + 0.02]];
            const t1 = 0.03 * k, d2 = t1 + step, t2 = 0.035 * k, t3 = 0.05 * k + step, top2 = d2 + t2;
            if (EMB === 6) { wplate(s, S1, 0.0, t1 * 1.5, t1 * 0.45, GRY, ow); wplate(s, S2, d2 * 0.8, top2 * 1.25, d2 * 0.8 + t2 * 0.4, GRD, ow); wplate(s, S3, 0.0, t3 * 1.4, t3 * 0.6, GRY, ow); }
            else { plate(s, S1, 0.0, t1, GRY, true, bev, ow); plate(s, S2, d2, top2, GRD, true, bev, ow); plate(s, S3, 0.0, t3, GRY, true, bev, ow); }
            const vz = EMB === 6 ? top2 * 1.05 : top2;
            slats(s, 1.98, 2.3, cr(1.98) - 0.26, fb(1.98) + 0.08, vz, 6);
            if (EMB === 5) plate(s, [[2.0, cr(2.0) - 0.2], [2.2, cr(2.2) - 0.19], [2.18, cr(2.18) - 0.25], [2.02, cr(2.02) - 0.26]], top2, top2 + 0.03, GRY, true, 0.01, 0.012);
            for (const [x, y, z] of [[1.74, cr(1.74) - 0.06, t1 + 0.005], [2.22, cr(2.22) - 0.06, t1 + 0.005], [2.36, cr(2.36) - 0.18, top2 + 0.005], [1.95, fb(1.95) + 0.07, top2 + 0.005], [1.79, fb(1.79) + 0.07, t3 + 0.005]]) bolt(s, x, y, EMB === 6 ? z * 0.9 : z, br);
            add(eg, box(2.02, 2.1, cr(2.0) - 0.12, cr(2.0) - 0.085, Math.min(s * (wz(2) + t1), s * (wz(2) + t1 + 0.018)), Math.max(s * (wz(2) + t1), s * (wz(2) + t1 + 0.018)), 0.004), M.navR);
            const CH = [[2.44, cr(2.44) - 0.05], [3.15, cr(3.15) - 0.04], [2.5, cr(2.44) - 0.3]];
            if (EMB === 6) wplate(s, CH, 0.0, 0.08, 0.02, M.yel2, ow); else plate(s, CH, 0.0, 0.035 * k, M.yel2, true, EMB === 3 ? 0.008 : 0.014, ow); } } }
      /* a crease down the bonnet, and a red tow eye under the lip */
      strut(C, [3.5, lerpK(TOP, 3.5) + 0.004, 0], [4.02, lerpK(TOP, 4.02) + 0.004, 0], 0.012, M.yel2, 4);
      add(C, new THREE.TorusGeometry(0.045, 0.014, 5, 12).rotateY(Math.PI / 2), M.red, 4.27, -0.82, 0.3);
      /* explorer kit on the nose, after the reference: bull bar and tow prongs, a grab-rail hoop over the bonnet, step rungs;
         then side rails, cable runs and a canvas pack on each side */
      if (ACC && CK === 1) {
        const AK = new THREE.Group(); AK.userData.merge = true; C.add(AK);
        const OLV = std('#6F7A55', 0.9, 0.05), BRN = std('#6B4A2E', 0.85, 0.05);
        const secAt = (x) => { const t = lerpK(TOP, x), b = lerpK(BOT, x), w = lerpK(WID, x), yc = (t + b) / 2, h = (t - b) / 2; return NPOLY[1].p.map(([u, v]) => [w * u, yc + h * v]); };
        const zAt = (x, y) => { const P = secAt(x).filter((q) => q[0] > 0).sort((a, b) => a[1] - b[1]); for (let i = 0; i < P.length - 1; i++) if (y >= P[i][1] && y <= P[i + 1][1]) { const t = (y - P[i][1]) / (P[i + 1][1] - P[i][1] || 1); return P[i][0] + (P[i + 1][0] - P[i][0]) * t; } return P[P.length - 1][0]; };
        const topAt = (x, u) => { const w = lerpK(WID, x); return [lerpK(TOP, x), w * u]; };
        if (ACD) { buildNoseKit(AK, secAt, zAt, topAt, OLV, BRN); } else {
        /* bull bar: two hoops in front of the face, two crossbars, twin tow prongs */
        for (const sd of [-1, 1]) tube(AK, [[4.2, -0.88, sd * 0.56], [4.44, -0.84, sd * 0.56], [4.47, -0.5, sd * 0.52], [4.3, -0.3, sd * 0.46], [4.16, -0.26, sd * 0.42]], 0.032, M.met);
        strut(AK, [4.45, -0.78, -0.58], [4.45, -0.78, 0.58], 0.03, M.met, 10); strut(AK, [4.47, -0.52, -0.53], [4.47, -0.52, 0.53], 0.03, M.met, 10);
        for (const sd of [-1, 1]) { strut(AK, [4.24, -0.64, sd * 0.24], [4.66, -0.64, sd * 0.24], 0.028, M.met, 10); strut(AK, [4.62, -0.64, sd * 0.24], [4.7, -0.64, sd * 0.24], 0.034, M.blk, 10); add(AK, box(4.42, 4.5, -0.72, -0.56, sd * 0.2, sd * 0.28, 0.006), M.blk); }
        add(AK, box(4.46, 4.5, -0.74, -0.7, -0.04, 0.04, 0.004), M.red);
        /* grab-rail hoop over the bonnet, on standoffs */
        { const P = []; for (const [x, u] of [[3.52, -0.62], [3.8, -0.62], [4.0, -0.5], [4.04, 0], [4.0, 0.5], [3.8, 0.62], [3.52, 0.62]]) { const [y, z] = topAt(x, u); P.push([x, y + 0.07, z]); }
          tube(AK, P, 0.022, M.met); for (const [x, u] of [[3.55, -0.62], [3.85, -0.6], [3.55, 0.62], [3.85, 0.6]]) { const [y, z] = topAt(x, u); strut(AK, [x, y - 0.01, z], [x, y + 0.07, z], 0.016, M.blk, 6); } }
        /* step rungs under the door */
        for (const sd of [-1, 1]) for (const y of [-0.42, -0.14]) { const x0 = 1.17, x1 = 1.43, z0 = zAt(x0 + 0.01, y) - 0.01, z1 = zAt(x1, y) - 0.01; tube(AK, [[x0, y, sd * z0], [x0, y, sd * (z0 + 0.1)], [x1, y, sd * (z1 + 0.1)], [x1, y, sd * z1]], 0.016, M.met); }
        if (ACC >= 2) for (const sd of [-1, 1]) {
          /* side rail along the beltline, over the canopy frame */
          const RX = [2.46, 2.8, 3.15, 3.5], rp = (x) => { const P = secAt(x), y = P[1][1] + 0.02; return [x, y, sd * (P[1][0] + 0.09)]; };
          tube(AK, RX.map(rp), 0.02, M.met); for (const x of RX) { const q = rp(x); strut(AK, [x, q[1], sd * (Math.abs(q[2]) - 0.1)], q, 0.014, M.blk, 6); }
          /* red and black cable runs along the lower side, clipped */
          const CX = [3.7, 3.3, 2.9, 2.5, 2.1, 1.7, 1.38];
          for (const [dy, mat] of [[0, M.red], [-0.05, M.blk]]) tube(AK, CX.map((x, i) => { const y = secAt(x)[0][1] - 0.04 + dy - (i % 2 ? 0.035 : 0); return [x, y, sd * (zAt(x, y) + 0.03)]; }), 0.016, mat);
          for (const x of [3.5, 2.7, 1.9]) { const y = secAt(x)[0][1] - 0.06; add(AK, box(x - 0.025, x + 0.025, y - 0.06, y + 0.04, ...zz(sd, zAt(x, y) - 0.01, zAt(x, y) + 0.06), 0.006), M.met); }
          /* olive canvas pack with brown straps, under the shards */
          const yb = -0.52, yt = -0.1, zi = zAt(2.05, -0.3) - 0.04, zo = zi + 0.24;
          add(AK, prism([[1.78, yb], [2.32, yb], [2.34, yt - 0.04], [2.3, yt], [1.8, yt], [1.76, yt - 0.04]], ...zz(sd, zi, zo), 0.035), OLV);
          add(AK, prism([[1.76, yt - 0.12], [2.34, yt - 0.12], [2.34, yt + 0.01], [1.76, yt + 0.01]], ...zz(sd, zo - 0.04, zo + 0.012), 0.012), OLV);
          for (const x of [1.9, 2.2]) { add(AK, box(x - 0.018, x + 0.018, yb - 0.01, yt + 0.02, ...zz(sd, zi + 0.02, zo + 0.016), 0.004), BRN); add(AK, box(x - 0.03, x + 0.03, yt - 0.2, yt - 0.16, ...zz(sd, zo + 0.012, zo + 0.03), 0.004), M.met); } } } }
      /* behind the seat: a padded bulkhead closing the cage off, and the floor */
      add(C, polyGeo([section(1.33, 1.28, -0.58, 1.06)], [0, 0, 0]), M.pad);
      if (BW) buildBackWall(C);
      if (PIL) buildCockpit(C, (x) => lerpK(TOP, x), (x) => lerpK(BOT, x), (x) => lerpK(WID, x));
      add(C, prism([[1.35, -0.58], [3.25, -0.745], [3.25, -0.695], [1.35, -0.53]], -0.6, 0.6, 0), M.pad); }
    /* the crew: the skiff's own two pilots, seats, yokes and instruments, moved into this cockpit */
    const crew = SW.buildCrew ? SW.buildCrew({ reg: (m, mat) => { m.userData.part = 's05canopy'; reg(m, mat); }, colors: { suit: '#3B3F45', vest: '#1E2023', helmet: '#E5A914', stripe: '#1A1A1C' } }) : null;
    if (crew) { const cg = new THREE.Group(); cg.position.copy(CREW); cg.add(crew.fit, crew.crew); cg.userData.crew = true; C.add(cg); if (crew.fit.children[0]) crew.fit.children[0].visible = false; /* its round floor is the skiff's */
      /* keep the pilot at +z (now the centre line) and the panel; the other seat, yoke and pilot go */
      if (crew.crew.children[1]) crew.crew.children[1].visible = false;
      for (const m of crew.fit.children) if (m.position.z < -0.15 || (m.position.x > 5.4 && m.position.y < -0.25) || (m.position.x > 5.3 && m.position.x < 5.45 && Math.abs(m.position.z) < 0.1)) m.visible = false; }
    if (PIL) { if (crew) crew.fit.visible = false; if (crew && crew.crew.children[0]) crew.crew.children[0].visible = false; const pg = buildRanger(PIL); pg.position.set(2.1, -0.44, 0); pg.userData.part = 's05canopy'; pg.userData.merge = true; C.add(pg); named.pilot = pg; }

    /* ================= cabin shell: "One Line" =================
       A flat roof at 1.3 m from the cockpit to the tail; the floor rises in one straight line from under the nose
       to the burner housing. Sections are rounded trapezoids, wider at the roof (the side walls share one plane, so
       the side decal lies flat on them), and blend into the nose's own section over the last half metre so the
       two shells meet without a step. Split into roof, two sides and floor, so the armor slider can pull it apart. */
    { const NB = 48, KS = 0.137;
      const roundPoly = (pts, rad, n) => { const out = [];
        for (let i = 0; i < pts.length; i++) { const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length];
          const d1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), r1 = Math.min(rad[i], d1 / 2), r2 = Math.min(rad[i], d2 / 2);
          const a = [p1[0] + (p0[0] - p1[0]) * r1 / d1, p1[1] + (p0[1] - p1[1]) * r1 / d1], b = [p1[0] + (p2[0] - p1[0]) * r2 / d2, p1[1] + (p2[1] - p1[1]) * r2 / d2];
          for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1]]); } }
        return out; };
      /* where a ray from (0, yc) at angle a leaves an outline (z, y) */
      const hit = (poly, yc, a) => { const dz = Math.cos(a), dy = Math.sin(a); let best = 0;
        for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], ez = q[0] - p[0], ey = q[1] - p[1], den = dz * ey - dy * ez; if (Math.abs(den) < 1e-9) continue;
          const t = ((p[0]) * ey - (p[1] - yc) * ez) / den, u = ((p[0]) * dy - (p[1] - yc) * dz) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); }
        return [dz * best, yc + dy * best]; };
      const trapRing = (top, bot, wT) => { const wB = wT - (top - bot) * KS, yc = (top + bot) / 2, h = top - bot;
        const poly = roundPoly([[wT, top], [-wT, top], [-wB, bot], [wB, bot]], [Math.min(0.32, h * 0.3), Math.min(0.32, h * 0.3), Math.min(0.28, h * 0.26), Math.min(0.28, h * 0.26)], 8);
        const r = []; for (let j = 0; j < NB; j++) r.push(hit(poly, yc, (j / NB) * Math.PI * 2)); return r; };
      const superRing = (top, bot, w) => { const yc = (top + bot) / 2, h = (top - bot) / 2, r = [];
        for (let j = 0; j < NB; j++) { const a = (j / NB) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); r.push([w * Math.sign(c) * Math.pow(Math.abs(c), 2 / 3), yc + h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / 3)]); }
        return r; };
      const topY = (x) => (x >= -1.95 ? 1.3 : 1.06 + 0.24 * Math.sqrt(Math.max(0, 1 - Math.pow((-1.95 - x) / 0.4, 2))));
      const botY = (x) => (x >= -2.1 ? FLOOR(x) : FLOOR(-2.1) + 0.25 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow((-2.1 - x) / 0.25, 2)))));
      const XSB = []; for (let x = -2.35; x < -1.95; x += 0.04) XSB.push(x); for (let x = -1.95; x < 0.8; x += 0.15) XSB.push(x); for (let x = 0.8; x < 1.3; x += 0.05) XSB.push(x); XSB.push(1.3);
      const P = [];
      for (const x of XSB) { const top = topY(x), bot = botY(x), wT = 0.98 + 0.2 * SW.smooth(-2.35, -2.0, x);
        let ring = trapRing(top, bot, wT);
        if (x > 0.8) { const k = SW.smooth(0.8, 1.3, x), nr = CK ? (() => { const yc = (top + bot) / 2, h = (top - bot) / 2, poly = NPOLY[CK].p.map(([u, v]) => [1.08 * u, yc + h * v]), r = []; for (let j = 0; j < NB; j++) r.push(hit(poly, yc, (j / NB) * Math.PI * 2)); return r; })() : superRing(top, bot, 1.08); ring = ring.map((q, j) => [q[0] + (nr[j][0] - q[0]) * k, q[1] + (nr[j][1] - q[1]) * k]); }
        for (const [z, y] of ring) P.push(x, y, z); }
      const NS = XSB.length, cap = P.length / 3; { let y = 0; for (let j = 0; j < NB; j++) y += P[j * 3 + 1] / NB; P.push(-2.352, y, 0); }
      const vid = (i, j) => i * NB + ((j + NB) % NB), parts = { stbd: [], roof: [], port: [], floor: [] };
      const partOf = (j) => { const a = ((j + 0.5) / NB) * 360; return a < 52 || a > 302 ? 'stbd' : a < 128 ? 'roof' : a < 238 ? 'port' : 'floor'; };
      for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NB; j++) parts[partOf(j)].push(vid(i, j), vid(i + 1, j), vid(i, j + 1), vid(i, j + 1), vid(i + 1, j), vid(i + 1, j + 1));
      for (let j = 0; j < NB; j++) parts[partOf(j)].push(cap, vid(0, j + 1), vid(0, j));
      const N = new Float32Array(P.length), all = [].concat(parts.stbd, parts.roof, parts.port, parts.floor);
      for (let t = 0; t < all.length; t += 3) { const a = all[t] * 3, b = all[t + 1] * 3, c = all[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
      { const m = (NS >> 1) * NB; let d = 0; for (let j = 0; j < NB; j++) { const k = (m + j) * 3; d += N[k + 1] * (P[k + 1] - 0.4) + N[k + 2] * P[k + 2]; }
        if (d < 0) { for (const key in parts) { const I = parts[key]; for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } } for (let k = 0; k < N.length; k++) N[k] = -N[k]; } }
      for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
      const geo = (I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(N), 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); g.setIndex(I); return g; };
      /* angled panels: flat-faced sections whose corners are cut into flat chamfers, matched vertex for vertex to the Chamfer Nose so
         the two meet cleanly; 2 darkens the top chamfers and folds each side once along its middle, 3 folds it harder and breaks the
         body behind the fans into triangles */
      let PG = (n) => geo(parts[n]), PA = (n) => [P, N, parts[n]], DK = null;
      if (CB && CK === 1) {
        const kink = CB === 1 ? 0 : CB === 2 ? 0.04 : 0.09, SB = CB > 1;
        const sec = (x) => { const top = topY(x), bot = botY(x), wT = 0.98 + 0.2 * SW.smooth(-2.35, -2.0, x), wB = wT - (top - bot) * KS, h = top - bot, ct = Math.min(0.2, h * 0.2), cb = Math.min(0.28, h * 0.26);
          const L = Math.hypot(wT - wB, top - bot), ux = (wB - wT) / L, uy = (bot - top) / L;
          let r = [[wB - ux * cb, bot - uy * cb], [wT + ux * ct, top + uy * ct], [wT - ct, top], [-(wT - ct), top], [-(wT + ux * ct), top + uy * ct], [-(wB - ux * cb), bot - uy * cb], [-(wB - cb), bot], [wB - cb, bot]];
          if (x > 0.8) { const k = SW.smooth(0.8, 1.3, x), yc = (top + bot) / 2, hh = (top - bot) / 2, np = NPOLY[1].p.map(([u, v]) => [1.08 * u, yc + hh * v]); r = r.map((q, j) => [q[0] + (np[j][0] - q[0]) * k, q[1] + (np[j][1] - q[1]) * k]); }
          if (SB) { const m = (a, b, sg) => { const mz = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, kk = kink * (x > 0.8 ? 1 - SW.smooth(0.8, 1.3, x) : 1); return [mz + sg * kk, my]; };
            r = [r[0], m(r[0], r[1], 1), r[1], r[2], r[3], r[4], m(r[4], r[5], -1), r[5], r[6], r[7]]; }
          return r; };
        const part = SB ? ['stbd', 'stbd', 'dark', 'roof', 'dark', 'port', 'port', 'floor', 'floor', 'floor'] : ['stbd', 'roof', 'roof', 'roof', 'port', 'floor', 'floor', 'floor'];
        const XF = [-2.35, -2.3, -2.22, -2.1, -1.95, -1.45, -0.95, -0.2, 0.3, 0.8, 0.95, 1.1, 1.2, 1.3], R = XF.map((x) => sec(x).map(([z, y]) => [x, y, z])), n = R[0].length;
        const F = { stbd: [], roof: [], port: [], floor: [], dark: [] };
        for (let i = 0; i < R.length - 1; i++) { const xm = (XF[i] + XF[i + 1]) / 2, tri = CB === 3 && xm < -0.95;
          for (let e = 0; e < n; e++) { const f = (e + 1) % n, A = R[i][e], B = R[i][f], C2 = R[i + 1][f], D = R[i + 1][e];
            for (const q of tri ? ((i + e) % 2 ? [[A, B, C2], [A, C2, D]] : [[A, B, D], [B, C2, D]]) : [[A, B, C2, D]]) F[part[e]].push(q); } }
        F.floor.push(R[0].slice());
        const ctr = (cx, cy, cz) => { if (cx < -2.345) return [cx + 1, cy, cz]; const x = Math.max(-2.3, Math.min(1.3, cx)); return [cx, (topY(x) + botY(x)) / 2, 0]; };
        const G = {}, A2 = {}; for (const k in F) if (F[k].length) { G[k] = polyGeo(F[k], ctr); A2[k] = geoArrays(G[k]); }
        PG = (k) => G[k]; PA = (k) => A2[k]; DK = G.dark ? 'dark' : null;
        /* crease lines, kept with the panel they border */
        const E = new Map(), key = (q) => q.map((v) => v.toFixed(3)).join(','), nrm = (f) => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
        for (const k in F) for (const f of F[k]) { if (f.length > 4) continue; const nn = nrm(f); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], ka = key(a), kb = key(b), kk = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!E.has(kk)) E.set(kk, { a, b, n: [], part: k }); E.get(kk).n.push(nn); } }
        PG.lines = (k) => { const out = []; for (const { a, b, n: nn, part: pk } of E.values()) { if (pk !== k && !(k === 'roof' && pk === 'dark')) continue; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.02) continue;
          if (nn.length === 2 && Math.abs(nn[0][0] * nn[1][0] + nn[0][1] * nn[1][1] + nn[0][2] * nn[1][2]) > 0.995) continue; out.push([a, b]); } return out; };
      }
      const addLines = (grp, k) => { if (!PG.lines) return; const fr = new THREE.Group(); fr.userData.merge = true; grp.add(fr); for (const [a, b] of PG.lines(k)) strut(fr, a, b, 0.007, M.blk, 4); };
      const roofT = canvasTex(1520, 960, drawLivRoof); texs.push(roofT); const roofUV = (x, y, z) => [(x + 2.4) / 3.8, 1 - (z + 1.2) / 2.4];
      for (const s of [1, -1]) {
        const Pn = asm('cabin', [0, 0.15, s * 1.7]); named[s > 0 ? 'stbd' : 'port'] = Pn;
        keep(add(Pn, PG(s > 0 ? 'stbd' : 'port'), M.yel), true); addLines(Pn, s > 0 ? 'stbd' : 'port');
        /* livery: the side lettering projected onto the wall, and the roof stripes where the shoulder belongs to this side */
        keep(add(Pn, projDecal(...PA(s > 0 ? 'stbd' : 'port'), (nx, ny, nz) => nz * s > 0.05 && ny < 0.55, livUV(s), 0.004), decal(livSide[s])));
        keep(add(Pn, projDecal(...PA(s > 0 ? 'stbd' : 'port'), (nx, ny) => ny > 0.35, roofUV, 0.004), decal(roofT)));
        /* inside face: ribs, seen when the ship is pulled apart */
        for (const x of [-1.6, -0.6, 0.4]) strut(Pn, [x, FLOOR(x) + 0.2, s * 0.8], [x, 1.12, s * 1.05], 0.03, M.yel2, 4);
      }
      const Rf0 = asm('cabin', [0, 1.7, 0]); named.roof = Rf0; keep(add(Rf0, PG('roof'), M.yel), true); addLines(Rf0, 'roof');
      if (DK) { keep(add(Rf0, PG(DK), M.pad), true); keep(add(Rf0, projDecal(...PA(DK), (nx, ny) => ny > 0.2, roofUV, 0.004), decal(roofT))); }
      keep(add(Rf0, projDecal(...PA('roof'), (nx, ny) => ny > 0.35, roofUV, 0.004), decal(roofT)));
      const Fl = asm('cabin', [0, -0.6, 0]); named.floor = Fl; keep(add(Fl, PG('floor'), M.yel2), true); addLines(Fl, 'floor');
      for (const s of [1, -1]) keep(add(Fl, projDecal(...PA('floor'), (nx, ny, nz) => nz * s > 0.05, livUV(s), 0.004), decal(livSide[s])));
    }

    /* ================= upper roof panel and hatch ================= */
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.beacon), strobe = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.strobe);
    { const Rf = named.roof;
      add(Rf, box(-1.25, 0.35, 1.29, 1.36, -0.6, 0.6, 0.03), M.yel);
      { const ring = add(Rf, new THREE.TorusGeometry(0.3, 0.045, 6, 36).rotateX(Math.PI / 2), M.blk, -0.45, 1.362, 0); ring.scale.y = 0.25; }
      { const ht = canvasTex(616, 456, drawLivHatch); texs.push(ht); const hp = keep(add(Rf, new THREE.PlaneGeometry(1.54, 1.14), decal(ht), -0.45, 1.3625, 0)); hp.rotation.x = -Math.PI / 2; }
      for (const s of [-1, 1]) add(Rf, box(0.55, 1.05, 1.29, 1.34, s * 0.25, s * 0.6, 0.02), M.blk);
      add(Rf, box(-1.9, -1.45, 1.29, 1.34, -0.45, 0.45, 0.02), M.blk); for (let i = 0; i < 4; i++) add(Rf, box(-1.86 + i * 0.1, -1.8 + i * 0.1, 1.34, 1.355, -0.4, 0.4, 0), M.met);
      tube(Rf, [[0.9, 1.3, 0.75], [0.55, 1.9, 0.78], [0.2, 2.35, 0.8]], 0.011, M.met);
      beacon.position.set(0.75, 1.36, 0); strobe.position.set(-1.6, 1.34, -0.75); Rf.add(beacon, strobe); keep(beacon); keep(strobe); }

    /* ================= rotary engine pods ================= */
    const pods = [], rotors = [], blurs = [], contra = [];
    /* the reference rotor: broad, swept, twisted paddle blades, all in one mesh; the edges are fine dark lines */
    const bladeMat = (hex) => std(hex, 0.32, 0.65, { side: THREE.DoubleSide });
    const paddles = (n, r0, r1, c0, c1, p0, p1, sw, hand, tc, lift) => { const F = [], E = [], T0 = tc || 0, RS = [0, 0.25, 0.5, 0.75, 1].map((t) => r0 + (r1 - r0) * (T0 + (1 - T0) * t));
      for (let b = 0; b < n; b++) { const a = (b / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), R = (x, y, z) => [x, y * ca - z * sa, y * sa + z * ca];
        const st = RS.map((r) => { const t = (r - r0) / (r1 - r0), c = c0 + (c1 - c0) * Math.sin(t * Math.PI * 0.6) / Math.sin(Math.PI * 0.6), p = p0 + (p1 - p0) * t, z0 = hand * sw * t * t;
          const L = lift || 0; return [R(-Math.sin(p) * c / 2 + L, r, z0 - hand * Math.cos(p) * c / 2), R(Math.sin(p) * c / 2 + L, r, z0 + hand * Math.cos(p) * c / 2)]; });
        for (let i = 0; i < st.length - 1; i++) F.push([st[i][0], st[i][1], st[i + 1][1], st[i + 1][0]]);
        E.push(st.map((q) => q[0])); E.push(st.map((q) => q[1])); E.push([st[st.length - 1][0], st[st.length - 1][1]]); }
      return [polyGeo(F, [-5, 0, 0]), E]; };
    const edges = (grp, E, r) => { const g = new THREE.Group(); g.userData.merge = true; grp.add(g); for (const line of E) for (let i = 0; i < line.length - 1; i++) strut(g, line[i], line[i + 1], r, M.blk, 3); };
    /* "Square-Oval" casings: a flat top level with the roof and straight sides down to the fan's centre, then a wide
       half-oval underneath; the duct runs straight through. Each pivots on a short shaft from the cabin shoulder. */
    const EW = 0.86, ETOP = 0.8, ERY = 0.7, ER = 0.68, EX0 = -0.95, EX1 = 0.85, ECY = 0.5, EZ = 2.0, NE = 64;
    const eOut = (() => { const pts = [], rc = 0.08;
      pts.push([EW, 0]); for (let k = 0; k <= 6; k++) { const t = k / 6, a = [EW, ETOP - rc], b = [EW - rc, ETOP], u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * EW + t * t * b[0], u * u * a[1] + 2 * u * t * ETOP + t * t * b[1]]); }
      for (let k = 0; k <= 6; k++) { const t = k / 6, a = [-EW + rc, ETOP], b = [-EW, ETOP - rc], u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * -EW + t * t * b[0], u * u * a[1] + 2 * u * t * ETOP + t * t * b[1]]); }
      pts.push([-EW, 0]); for (let k = 1; k < 32; k++) { const a = Math.PI + (k / 32) * Math.PI; pts.push([EW * Math.cos(a), ERY * Math.sin(a)]); }
      return pts; })();
    const eHit = (a) => { const dz = Math.cos(a), dy = Math.sin(a); let best = 0;
      for (let i = 0; i < eOut.length; i++) { const p = eOut[i], q = eOut[(i + 1) % eOut.length], ez = q[0] - p[0], ey = q[1] - p[1], den = dz * ey - dy * ez; if (Math.abs(den) < 1e-9) continue;
        const t = (p[0] * ey - p[1] * ez) / den, u = (p[0] * dy - p[1] * dz) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); }
      return [dz * best, dy * best]; };
    const eRing = (k) => { const r = []; for (let j = 0; j < NE; j++) { const [z, y] = eHit((j / NE) * Math.PI * 2); r.push([z * k, y * k]); } return r; };
    const polyR = (poly, a) => { const dz = Math.cos(a), dy = Math.sin(a); let best = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], ez = q[0] - p[0], ey = q[1] - p[1], den = dz * ey - dy * ez; if (Math.abs(den) < 1e-9) continue;
      const t = (p[0] * ey - p[1] * ez) / den, u = (p[0] * dy - p[1] * dz) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); } return best; };
    const cRing = (rr) => { const r = []; for (let j = 0; j < NE; j++) { const a = (j / NE) * Math.PI * 2; r.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return r; };
    /* a strip between rings placed along x, with smooth normals pointing away from the given axis (out) or toward it */
    const strip = (rings, xs, inward) => { const P = [], I = [], n = rings.length;
      rings.forEach((r, i) => { for (const [z, y] of r) P.push(xs[i], y, z); });
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < NE; j++) { const a = i * NE + j, b = i * NE + (j + 1) % NE, c = a + NE, d = b + NE; I.push(a, c, b, b, c, d); }
      const N = new Float32Array(P.length);
      for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
      let dsum = 0; for (let k = 0; k < N.length; k += 3) dsum += N[k + 1] * P[k + 1] + N[k + 2] * P[k + 2];
      if ((dsum < 0) !== !!inward) { for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } for (let k = 0; k < N.length; k++) N[k] = -N[k]; }
      for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(N), 3)); g.setIndex(I); return g; };
    /* a flat annulus at x between an outer ring and the duct circle, facing +x (front) or -x (back) */
    const face = (x, outer, inner, front) => { const P = [], I = [];
      for (const [z, y] of outer) P.push(x, y, z); for (const [z, y] of inner) P.push(x, y, z);
      for (let j = 0; j < NE; j++) { const a = j, b = (j + 1) % NE, c = NE + j, d = NE + (j + 1) % NE; if (front) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
      /* wind every triangle so it faces +x for the front face, -x for the back one */
      for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const nx = (P[b + 1] - P[a + 1]) * (P[c + 2] - P[a + 2]) - (P[b + 2] - P[a + 2]) * (P[c + 1] - P[a + 1]); if ((nx > 0) !== front) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } }
      const N = []; for (let k = 0; k < P.length / 3; k++) N.push(front ? 1 : -1, 0, 0);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
      return g; };
    for (const s of [-1, 1]) {
      const E = asm('fans', [0, -0.1, s * 3.1]); named[s > 0 ? 'podS' : 'podP'] = E;
      const piv = new THREE.Group(); piv.position.set(0, ECY, s * EZ); piv.userData.part = 's05fans'; E.add(piv); pods.push(piv);
      /* the shaft and its collar on the shoulder, and a fairing in the gap that the casing turns past */
      add(E, new THREE.CylinderGeometry(0.15, 0.15, 0.2, 18).rotateX(Math.PI / 2), M.met, 0, ECY, s * 1.12);
      add(E, new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24).rotateX(Math.PI / 2), M.yel2, 0, ECY, s * 1.075);
      add(E, prism([[-0.5, 1.15], [0.45, 1.15], [0.6, 0.2], [-0.65, 0.2]], Math.min(s * 1.03, s * 1.13), Math.max(s * 1.03, s * 1.13), 0.03), M.yel2);
      const shell = new THREE.Group(); piv.add(shell); shell.userData.merge = true;
      /* outer wall with softened front and back edges, the front and back faces, and the dark duct */
      /* the casing: smooth, or faceted from flat panels (FAC 1-3) */
      let ow, endPoly = null;
      if (!FAC) { const O = eRing(1), O2 = eRing(0.965); ow = strip([O2, O, O, O2], [EX0, EX0 + 0.05, EX1 - 0.05, EX1]); }
      else {
        const CH = [[0.86, 0.62], [0.68, 0.8], [-0.68, 0.8], [-0.86, 0.62], [-0.86, -0.1], [-0.6, -0.6], [-0.25, -0.74], [0.25, -0.74], [0.6, -0.6], [0.86, -0.1]];
        const ST = [[0.6, 0.8], [-0.6, 0.8], [-0.9, 0.12], [-0.55, -0.62], [-0.28, -0.74], [0.28, -0.74], [0.55, -0.62], [0.9, 0.12]];
        const F = [], sc = (poly, k, keepTop) => poly.map(([z, y]) => [z * k, keepTop && y > 0.7 ? y : y * k]), at = (x, poly) => poly.map(([z, y]) => [x, y, z]);
        const band = (A, B, tri) => { const n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n;
          if (tri) { F.push([A[i], A[j], B[j]]); F.push([A[i], B[j], B[i]]); } else F.push([A[i], A[j], B[j], B[i]]); } };
        if (FAC === 1) { /* chamfer: big flat planes, a flat bevel round each end */
          const e = at(EX0, sc(CH, 0.95, true)), a = at(EX0 + 0.12, CH), b = at(EX1 - 0.12, CH), f = at(EX1, sc(CH, 0.95, true)); band(e, a); band(a, b); band(b, f); endPoly = sc(CH, 0.95, true); }
        else if (FAC === 2) { /* low-poly: rings of corners and of pushed-out edge midpoints alternate, so the skin breaks into triangles */
          const mid = CH.map((p, i) => { const q = CH[(i + 1) % CH.length]; return [(p[0] + q[0]) / 2 * 1.05, (p[1] + q[1]) / 2 * 1.05]; });
          const R = [[EX0, sc(CH, 0.95, true)], [-0.5, mid], [-0.02, CH], [0.42, mid], [EX1, sc(CH, 0.95, true)]].map(([x, p]) => at(x, p));
          for (let k = 0; k < 4; k++) { const A = R[k], B = R[k + 1], n = CH.length, cornerA = k % 2 === 0;
            for (let i = 0; i < n; i++) { const j = (i + 1) % n, h = (i + n - 1) % n;
              if (cornerA) { F.push([A[i], A[j], B[i]]); F.push([B[h], A[i], B[i]]); } else { F.push([B[i], B[j], A[j]]); F.push([A[i], B[i], A[j]]); } } }
          endPoly = sc(CH, 0.95, true); }
        else { /* stealth: a sharp ridge along the widest line, peaking amidships, so the flanks become kites and triangles */
          const ridge = (k, kr) => ST.map(([z, y], i) => (i === 2 || i === 7 ? [z * kr, y] : [z * k, y > 0.7 ? y : y * k]));
          const e = at(EX0, ridge(0.92, 0.9)), m = at(-0.05, ridge(0.97, 1.0)), f = at(EX1, ridge(0.92, 0.9)); band(e, m, true); band(m, f, true); endPoly = ridge(0.92, 0.9); }
        ow = polyGeo(F, [0, 0, 0]);
        /* a fine dark line along every crease, as in the reference, so the facets read */
        { const E = new Map(), key = (p) => p.map((v) => v.toFixed(3)).join(','), nrm = (f) => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
          for (const f of F) { const n = nrm(f); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], ka = key(a), kb = key(b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!E.has(k)) E.set(k, { a, b, n: [] }); E.get(k).n.push(n); } }
          for (const { a, b, n } of E.values()) { if (n.length === 2 && Math.abs(n[0][0] * n[1][0] + n[0][1] * n[1][1] + n[0][2] * n[1][2]) > 0.995) continue; strut(shell, a, b, 0.007, M.blk, 4); } } }
      add(shell, ow, M.yel);
      /* livery: an outlined italic 05 and the fan note on the flank, a 05 and a ROTOR BELOW tag on top */
      { const [Pq, Nq, Iq] = geoArrays(ow); const pt = canvasTex(760, 640, (c) => drawLivPodSide(c, s < 0)); texs.push(pt);
        keep(add(shell, projDecal(Pq, Nq, Iq, (nx, ny, nz) => nz * s > 0.3, (x, y) => [s > 0 ? (x + 1.0) / 1.9 : 1 - (x + 1.0) / 1.9, (y + 0.75) / 1.6], 0.004), decal(pt)));
        const tt = canvasTex(760, 720, (c) => drawLivPodTop(c, s)); texs.push(tt);
        keep(add(shell, projDecal(Pq, Nq, Iq, (nx, ny) => ny > 0.6, (x, y, z) => [(x + 1.0) / 1.9, 1 - (z + 0.9) / 1.8], 0.004), decal(tt))); }
      if (!endPoly) { const O2 = eRing(0.965); add(shell, face(EX1, O2, cRing(ER), true), M.yel); add(shell, face(EX0, O2, cRing(ER), false), M.yel); }
      else for (const [x, front] of [[EX1, true], [EX0, false]]) { const F = [], n = endPoly.length, ang = (p) => Math.atan2(p[1], p[0]);
        for (let i = 0; i < n; i++) { const p = endPoly[i], q = endPoly[(i + 1) % n]; let a0 = ang(p), a1 = ang(q); if (a1 < a0) a1 += Math.PI * 2;
          const m = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 48)), C = []; for (let k = 0; k <= m; k++) { const a = a0 + ((a1 - a0) * k) / m; C.push([x, Math.sin(a) * ER, Math.cos(a) * ER]); }
          const P = [x, p[1], p[0]], Q = [x, q[1], q[0]], h = m >> 1;
          for (let k = 0; k < m; k++) F.push([k < h ? P : Q, C[k], C[k + 1]]); F.push([P, C[h], Q]); }
        add(shell, polyGeo(F, [front ? x - 1 : x + 1, 0, 0]), M.yel); }
      add(shell, strip([cRing(ER), cRing(ER)], [EX0, EX1], true), M.blkD);
      add(shell, new THREE.TorusGeometry(ER, 0.03, 6, NE).rotateY(Math.PI / 2), M.blk, EX1, 0, 0);
      if (LN >= 3) for (const [xf, dir] of [[EX1, 1], [EX0, -1]]) for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, h = eHit(a), ro = endPoly ? polyR(endPoly, a) : Math.hypot(h[0], h[1]) * 0.965; if (ro < ER + 0.1) continue;
        const d = (Math.PI / 40) * 0.85, r1 = ER + 0.085, r0 = ER + 0.012, P3 = (r, aa, x) => [x, Math.sin(aa) * r, Math.cos(aa) * r];
        const f0 = [P3(r1, a - d, xf), P3(r1, a + d, xf), P3(r0, a, xf)], f1 = f0.map((q) => [q[0] + dir * 0.022, q[1], q[2]]);
        add(shell, polyGeo([f0, f1, [f0[0], f0[1], f1[1], f1[0]], [f0[1], f0[2], f1[2], f1[1]], [f0[2], f0[0], f1[0], f1[2]]], P3((r0 + r1) / 2, a, xf + dir * 0.011)), M.blk); }
      /* red stripe along the top and an access panel on top (the flank carries the livery's 05) */
      add(shell, box(EX0 + 0.2, EX1 - 0.25, ETOP - 0.002, ETOP + 0.012, -0.24, 0.24, 0), M.red);
      add(shell, box(0.1, 0.5, ETOP - 0.004, ETOP + 0.01, s * 0.45 - 0.12, s * 0.45 + 0.12, 0.005), M.yel2);
      /* hub with a spinner, stator vanes, and the fan */
      add(shell, SW.lathe([[-0.8, 0.0], [-0.66, 0.17, 1], [0.12, 0.21, 1], [0.18, 0.21]], 18, true), M.met);
      if (FR !== 2) for (let i = 0; i < 7; i++) { const v = add(shell, new THREE.BoxGeometry(0.12, 0.5, 0.025).translate(0, 0.43, 0), M.fan, -0.3, 0, 0); v.rotation.x = (i / 7) * Math.PI * 2; }
      const rot = new THREE.Group(); rot.position.set(0.3, 0, 0); rot.userData.merge = true; piv.add(rot); rotors.push(rot);
      if (!FR) { const sp = new THREE.Mesh(SW.lathe([[-0.08, 0.21], [0.12, 0.17, 1], [0.3, 0.07, 1], [0.38, 0.0]], 18, true), M.met); sp.castShadow = true; rot.add(sp);
        for (let i = 0; i < 12; i++) { const tw = new THREE.Group(); tw.rotation.x = (i / 12) * Math.PI * 2; const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 0.19), M.fan); bl.position.y = 0.43; bl.rotation.y = 0.6; bl.castShadow = true; tw.add(bl); rot.add(tw); } }
      else { /* a big polished pointed spinner, flush with the duct mouth, and broad swept paddle blades */
        const SPN = std('#AEB3B9', 0.22, 0.95), sp = new THREE.Mesh(SW.lathe([[-0.12, 0.25], [0.0, 0.255, 1], [0.16, 0.225, 1], [0.32, 0.15, 1], [0.46, 0.05, 1], [0.52, 0.0]], 32, true), SPN); sp.castShadow = true; rot.add(sp);
        const n = FR === 3 ? 12 : 14, [bg, E] = paddles(n, 0.2, ER - 0.035, 0.19, FR === 3 ? 0.27 : 0.33, 0.95, 0.5, 0.1, 1), bm = new THREE.Mesh(bg, bladeMat(FR === 3 ? '#D3D6DA' : '#C9CCD1')); bm.castShadow = true; rot.add(bm); edges(rot, E, 0.004);
        if (FR >= 2) { { const tr = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.014, 8, 32).rotateY(Math.PI / 2), M.blk); tr.position.x = -0.06; rot.add(tr); }
          for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6).rotateZ(Math.PI / 2), M.met); b.position.set(0.02, Math.sin(a) * 0.235, Math.cos(a) * 0.235); rot.add(b); } }
        if (FR === 2) { /* dark curved stator vanes behind the rotor, and a dark tip band on every blade */
          const [sg, SE] = paddles(9, 0.21, ER - 0.01, 0.2, 0.24, -0.75, -0.45, 0.04, -1); const sv = add(shell, sg, std('#2E3034', 0.5, 0.5, { side: THREE.DoubleSide }), -0.18, 0, 0);
          const [tg] = paddles(n, 0.2, ER - 0.035, 0.19, 0.33, 0.95, 0.5, 0.1, 1, 0.72, 0.014); const tb = new THREE.Mesh(tg, std('#2B2C30', 0.5, 0.4, { side: THREE.DoubleSide })); rot.add(tb); }
        if (FR === 3) { /* a second, darker row behind, turning the other way, and a cyan band round the spinner */
          const rot2 = new THREE.Group(); rot2.position.set(0.02, 0, 0); piv.add(rot2); contra.push([rot2, rot]);
          const [g2, E2] = paddles(10, 0.2, ER - 0.03, 0.16, 0.23, -0.95, -0.55, 0.08, -1), m2 = new THREE.Mesh(g2, bladeMat('#6E7277')); m2.castShadow = true; rot2.add(m2); edges(rot2, E2, 0.004);
          { const cr = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 32).rotateY(Math.PI / 2), M.cyan); cr.position.x = 0.2; rot.add(cr); } } }
      const bd = keep(add(piv, new THREE.CircleGeometry(ER - 0.02, 40).rotateY(Math.PI / 2), M.blur, 0.33, 0, 0)); blurs.push(bd);
    }

    /* explorer kit on the roof: twin spotlights; a fuel bottle; a satellite dome, a mast, cargo cases and solar panels on the fans */
    if (ACC && ACD) buildRoofKit(); else if (ACC) { const Rf = named.roof, RK = new THREE.Group(); RK.userData.merge = true; Rf.add(RK);
      const OLV = std('#6F7A55', 0.9, 0.05), BRN = std('#6B4A2E', 0.85, 0.05), WHT = std('#E6E6E2', 0.45, 0.05), SOL = std('#1F2D55', 0.22, 0.45);
      for (const sd of [-1, 1]) { const z = sd * 0.4; add(RK, box(1.02, 1.22, 1.29, 1.34, z - 0.06, z + 0.06, 0.008), M.blk); strut(RK, [1.12, 1.33, z], [1.12, 1.42, z], 0.022, M.met, 6); add(RK, box(1.1, 1.14, 1.36, 1.5, z - 0.13, z - 0.11, 0.004), M.met); add(RK, box(1.1, 1.14, 1.36, 1.5, z + 0.11, z + 0.13, 0.004), M.met);
        add(RK, new THREE.CylinderGeometry(0.125, 0.105, 0.15, 20).rotateZ(Math.PI / 2), M.blk, 1.16, 1.52, z); add(RK, new THREE.TorusGeometry(0.118, 0.016, 6, 22).rotateY(Math.PI / 2), M.met, 1.235, 1.52, z);
        keep(add(Rf, new THREE.CircleGeometry(0.106, 22).rotateY(Math.PI / 2), M.lamp, 1.238, 1.52, z)).castShadow = false; for (let i = -1; i <= 1; i++) add(RK, box(1.239, 1.245, 1.52 + i * 0.045 - 0.004, 1.52 + i * 0.045 + 0.004, z - 0.09, z + 0.09, 0), M.blk); }
      if (ACC >= 2) { const z = -0.76; add(RK, new THREE.CylinderGeometry(0.1, 0.1, 0.42, 16).rotateZ(Math.PI / 2), M.orange, 0.1, 1.42, z);
        for (const x of [-0.11, 0.31]) { const e = add(RK, new THREE.SphereGeometry(0.1, 14, 8), M.orange, x, 1.42, z); e.scale.set(0.45, 1, 1); }
        add(RK, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10).rotateZ(Math.PI / 2), M.met, 0.36, 1.42, z);
        for (const x of [-0.02, 0.22]) { add(RK, new THREE.TorusGeometry(0.104, 0.012, 6, 18).rotateY(Math.PI / 2), M.blk, x, 1.42, z); add(RK, box(x - 0.03, x + 0.03, 1.29, 1.33, z - 0.11, z + 0.11, 0.004), M.blk); } }
      if (ACC >= 3) {
        add(RK, new THREE.CylinderGeometry(0.27, 0.29, 0.08, 24), M.met, -1.15, 1.4, 0);
        add(RK, new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), WHT, -1.15, 1.44, 0);
        add(RK, new THREE.TorusGeometry(0.3, 0.01, 6, 28).rotateX(Math.PI / 2), M.blk, -1.15, 1.45, 0);
        strut(RK, [-1.6, 1.3, -0.56], [-1.6, 2.35, -0.56], 0.02, M.met, 8); strut(RK, [-1.6, 2.0, -0.56], [-1.6, 2.0, -0.4], 0.014, M.met, 6);
        add(RK, box(-1.64, -1.56, 1.92, 2.08, -0.42, -0.3, 0.01), M.blk); add(RK, box(-1.632, -1.568, 1.94, 2.06, -0.415, -0.305, 0.004), M.glass);
        keep(add(Rf, new THREE.SphereGeometry(0.03, 8, 6), M.navR, -1.6, 2.37, -0.56));
        for (const zc of [0.47, -0.47]) { add(RK, box(-1.92, -1.48, 1.3, 1.56, zc - 0.33, zc + 0.33, 0.025), OLV);
          for (const x of [-1.82, -1.58]) add(RK, box(x - 0.018, x + 0.018, 1.3, 1.565, zc - 0.335, zc + 0.335, 0.003), BRN);
          add(RK, box(-1.73, -1.67, 1.56, 1.6, zc - 0.12, zc + 0.12, 0.008), M.blk); }
        pods.forEach((pv) => { const PG = new THREE.Group(); PG.userData.merge = true; pv.add(PG);
          add(PG, box(-0.82, 0.58, 0.8, 0.83, -0.58, 0.58, 0.008), M.met); add(PG, box(-0.8, 0.56, 0.83, 0.84, -0.56, 0.56, 0), SOL);
          for (let i = 1; i < 4; i++) add(PG, box(-0.8 + i * 0.34 - 0.006, -0.8 + i * 0.34 + 0.006, 0.84, 0.846, -0.56, 0.56, 0), M.met);
          add(PG, box(-0.8, 0.56, 0.84, 0.846, -0.006, 0.006, 0), M.met); }); } }

    /* the detailed low-poly roof kit: octagonal spotlights with grilles, bezel bolts and heat-sink fins; a faceted fuel bottle
       with valve, gauge and clamps; a faceted satellite dome with a banded base and label; a mast with mirror, whips and light;
       chamfered cargo cases with lid seams, corner guards, latches, handles, straps and labels; framed solar panels with cells,
       a junction box and cable */
    function buildRoofKit() { const Rf = named.roof, RK = new THREE.Group(), P = PAL; RK.userData.merge = true; Rf.add(RK);
      for (const sd of [-1, 1]) { const z = sd * 0.4, y = 1.52;
        add(RK, box(1.02, 1.22, 1.29, 1.34, z - 0.07, z + 0.07, 0.008), P.lamp); strut(RK, [1.12, 1.33, z], [1.12, 1.42, z], 0.022, M.met, 6);
        for (const dz of [-0.13, 0.13]) add(RK, box(1.09, 1.15, 1.36, 1.54, z + dz - 0.012, z + dz + 0.012, 0.004), M.met);
        add(RK, lpCyl(0.13, 0.11, 0.16, 8, 'x'), P.lamp, 1.15, y, z); add(RK, lpCyl(0.136, 0.136, 0.03, 8, 'x'), P.ring, 1.24, y, z);
        keep(add(Rf, new THREE.CircleGeometry(0.108, 8).rotateY(Math.PI / 2), M.lamp, 1.257, y, z)).castShadow = false;
        for (const d of [-0.04, 0, 0.04]) { add(RK, box(1.258, 1.264, y + d - 0.004, y + d + 0.004, z - 0.1, z + 0.1, 0), M.blk); add(RK, box(1.258, 1.264, y - 0.1, y + 0.1, z + d - 0.004, z + d + 0.004, 0), M.blk); }
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; add(RK, lpCyl(0.012, 0.012, 0.012, 6, 'x'), M.met, 1.257, y + Math.sin(a) * 0.12, z + Math.cos(a) * 0.12); }
        for (let k = 0; k < 4; k++) add(RK, box(1.04, 1.07, y - 0.1 + k * 0.06, y - 0.08 + k * 0.06, z - 0.09, z + 0.09, 0), P.lamp);
        tube(RK, [[1.06, y - 0.06, z], [1.0, 1.4, z], [0.98, 1.31, z * 0.9]], 0.012, M.blk);
        { const gm = new THREE.MeshBasicMaterial({ color: SW.col('#FFF2D0'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
          const cn = keep(add(Rf, new THREE.ConeGeometry(0.55, 2.4, 16, 1, true).rotateZ(Math.PI / 2).translate(1.2 + 1.26, 0, 0), gm, 0, y, z)); cn.rotation.z = -0.12; cn.castShadow = false; cn.visible = false; glows.push(cn); } }
      /* fuel bottle: octagonal body, faceted ends, valve, gauge, clamps, cradle, label */
      { const z = -0.76, y = 1.43; add(RK, lpCyl(0.1, 0.1, 0.36, 8, 'x'), P.btl, 0.1, y, z);
        for (const [x, sx] of [[-0.08, -1], [0.28, 1]]) { const e = add(RK, lpDome(0.1, 8, 2).rotateZ(-sx * Math.PI / 2), P.btl, x, y, z); e.scale.set(0.55, 1, 1); }
        add(RK, lpCyl(0.03, 0.03, 0.06, 6, 'x'), M.met, 0.36, y, z); add(RK, new THREE.TorusGeometry(0.035, 0.008, 4, 6).rotateY(Math.PI / 2), P.acc, 0.395, y, z); add(RK, lpCyl(0.025, 0.025, 0.02, 8), M.met, 0.36, y + 0.04, z);
        for (const x of [-0.02, 0.22]) { add(RK, lpCyl(0.106, 0.106, 0.025, 8, 'x'), P.strap, x, y, z); add(RK, box(x - 0.035, x + 0.035, 1.29, 1.34, z - 0.12, z + 0.12, 0.004), P.lamp); add(RK, box(x - 0.01, x + 0.01, 1.47, 1.55, z - 0.02, z + 0.02, 0.003), M.met); }
        add(RK, box(0.04, 0.16, y - 0.04, y + 0.04, z + 0.095, z + 0.103, 0.002), P.lab); }
      /* satellite dome: octagonal two-step base, faceted dome, band, label, cable gland */
      add(RK, lpCyl(0.31, 0.33, 0.05, 8), P.band, -1.15, 1.385, 0); add(RK, lpCyl(0.29, 0.3, 0.05, 8), M.met, -1.15, 1.43, 0);
      add(RK, lpDome(0.3, 12, 4), P.dome, -1.15, 1.455, 0); add(RK, lpCyl(0.305, 0.305, 0.03, 12), P.band, -1.15, 1.47, 0);
      add(RK, box(-1.0, -0.97, 1.5, 1.58, -0.1, 0.1, 0.003), P.acc); add(RK, lpCyl(0.03, 0.03, 0.06, 6, 'x'), M.blk, -1.45, 1.39, 0);
      /* mast: faceted pole, collars, crossarm with mirror, two whips, tip light */
      { const x = -1.6, z = -0.56; add(RK, lpCyl(0.024, 0.02, 1.05, 6), M.met, x, 1.82, z); add(RK, lpCyl(0.06, 0.06, 0.04, 6), P.lamp, x, 1.32, z);
        for (const y of [1.6, 2.0]) add(RK, lpCyl(0.032, 0.032, 0.03, 6), P.lamp, x, y, z);
        strut(RK, [x, 2.0, z], [x, 2.0, z + 0.18], 0.012, M.met, 6); add(RK, box(x - 0.045, x + 0.045, 1.9, 2.1, z + 0.17, z + 0.3, 0.012), P.lamp); add(RK, box(x - 0.038, x + 0.038, 1.91, 2.09, z + 0.172, z + 0.292, 0), M.glass);
        for (const dz of [-0.06, 0.06]) strut(RK, [x, 2.2, z], [x, 2.62, z + dz], 0.006, M.blk, 4); keep(add(Rf, new THREE.SphereGeometry(0.03, 6, 4), M.beacon, x, 2.36, z)); }
      /* cargo cases */
      for (const zc of [0.47, -0.47]) { const x0 = -1.92, x1 = -1.48, z0 = zc - 0.33, z1 = zc + 0.33;
        add(RK, box(x0, x1, 1.3, 1.5, z0, z1, 0.03), P.cs); add(RK, box(x0 - 0.005, x1 + 0.005, 1.5, 1.57, z0 - 0.005, z1 + 0.005, 0.025), P.lid);
        for (const [x, zq] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) for (const y of [1.33, 1.54]) add(RK, box(x - 0.03, x + 0.03, y - 0.03, y + 0.03, zq - 0.03, zq + 0.03, 0.006), M.met);
        for (const zq of [zc - 0.18, zc + 0.18]) add(RK, box(x1 - 0.004, x1 + 0.03, 1.46, 1.53, zq - 0.03, zq + 0.03, 0.004), M.met);
        add(RK, box(x0 - 0.03, x0 + 0.004, 1.38, 1.42, zc - 0.1, zc + 0.1, 0.004), M.blk);
        for (const x of [-1.82, -1.58]) add(RK, box(x - 0.018, x + 0.018, 1.3, 1.575, z0 - 0.008, z1 + 0.008, 0.003), P.strap);
        add(RK, box(-1.76, -1.64, 1.38, 1.44, zc > 0 ? z1 : z0 - 0.006, zc > 0 ? z1 + 0.006 : z0, 0.002), P.lab); add(RK, box(-1.73, -1.67, 1.57, 1.6, zc - 0.12, zc + 0.12, 0.008), M.blk); }
      /* solar panels on the fans: frame, cells, junction box, cable */
      const SOL = std('#1F2D55', 0.22, 0.45), SOL2 = std('#2B3D70', 0.25, 0.45);
      pods.forEach((pv) => { const PG = new THREE.Group(); PG.userData.merge = true; pv.add(PG);
        /* on the front half of the top only, so the 05 and the ROTOR BELOW tag behind stay clear */
        add(PG, box(0.06, 0.8, 0.8, 0.83, -0.58, 0.58, 0.008), M.met);
        for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) add(PG, box(0.09 + i * 0.36, 0.09 + i * 0.36 + 0.34, 0.83, 0.84, -0.55 + j * 0.37, -0.55 + j * 0.37 + 0.36, 0.004), (i + j) % 2 ? SOL : SOL2);
        add(PG, box(-0.06, 0.06, 0.8, 0.86, -0.1, 0.1, 0.01), P.lamp); tube(PG, [[0.0, 0.84, 0.1], [-0.02, 0.84, 0.3], [-0.05, 0.8, 0.5]], 0.012, M.blk); }); }

    /* ================= tail thruster assembly ================= */
    const T = asm('tail', [-2.3, 0.35, 0]), NAC = [], wingP = []; named.tail = T;
    { /* "Soft Wedge" housing round the burners: wider at the top than the bottom from behind, its back face raked
         forward, every corner rounded. Lofted along x: each station is the same rounded trapezoid, squeezed to the
         height the side profile allows there, so the corners stay round all the way to the raked back face. */
      const round = (pts, rad, n) => { const out = [];
        for (let i = 0; i < pts.length; i++) { const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length];
          const d1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), r1 = Math.min(rad[i], d1 / 2), r2 = Math.min(rad[i], d2 / 2);
          const a = [p1[0] + (p0[0] - p1[0]) * r1 / d1, p1[1] + (p0[1] - p1[1]) * r1 / d1], b = [p1[0] + (p2[0] - p1[0]) * r2 / d2, p1[1] + (p2[1] - p1[1]) * r2 / d2];
          for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1]]); } }
        return out; };
      const SEC = TL === 3 ? [[-0.62, 1.06], [-0.7, 0.8], [-0.98, 0.72], [-0.95, 0.5], [-0.74, -0.04], [0.74, -0.04], [0.95, 0.5], [0.98, 0.72], [0.7, 0.8], [0.62, 1.06]] : round([[-0.98, 1.06], [-0.74, -0.04], [0.74, -0.04], [0.98, 1.06]], [0.26, 0.24, 0.24, 0.26], TL ? 1 : 7), Y0 = -0.04, H0 = 1.1;
      const PRO = round([[-2.2, 1.06], [-3.2, 1.06], [-3.45, 0.78], [-3.05, -0.04], [-2.2, -0.04]], [0.05, 0.26, 0.14, 0.22, 0.05], TL ? 1 : 10);
      const span = (x) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < PRO.length; i++) { const a = PRO[i], b = PRO[(i + 1) % PRO.length];
        if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
      let xEnd = 0; for (const q of PRO) xEnd = Math.min(xEnd, q[0]); xEnd += 0.004;
      const NS = 30, NV = SEC.length, P = [];
      for (let i = 0; i <= NS; i++) { const x = -2.2 + (xEnd + 2.2) * Math.pow(i / NS, 0.75), [lo, hi] = span(x), h = Math.max(0.001, hi - lo), wk = 0.88 + 0.12 * Math.min(1, h / H0);
        for (const [z, y] of SEC) P.push(x, lo + (y - Y0) * h / H0, z * wk); }
      const c0 = P.length / 3; { let y = 0; for (let j = 0; j < NV; j++) y += P[j * 3 + 1] / NV; P.push(-2.2, y, 0); }
      const c1 = P.length / 3; { let y = 0; const b = NS * NV; for (let j = 0; j < NV; j++) y += P[(b + j) * 3 + 1] / NV; P.push(xEnd - 0.002, y, 0); }
      const I = [], v = (i, j) => i * NV + ((j + NV) % NV);
      for (let i = 0; i < NS; i++) for (let j = 0; j < NV; j++) I.push(v(i, j), v(i + 1, j), v(i, j + 1), v(i, j + 1), v(i + 1, j), v(i + 1, j + 1));
      for (let j = 0; j < NV; j++) { I.push(c0, v(0, j), v(0, j + 1)); I.push(c1, v(NS, j + 1), v(NS, j)); }
      const N = new Float32Array(P.length);
      for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
      /* outward check on the mid station: flip the winding if the normals point in */
      { const m = (NS >> 1) * NV; let d = 0; for (let j = 0; j < NV; j++) { const k = (m + j) * 3; d += N[k + 1] * (P[k + 1] - 0.5) + N[k + 2] * P[k + 2]; }
        if (d < 0) { for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } for (let k = 0; k < N.length; k++) N[k] = -N[k]; } }
      for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(N), 3));
      hg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); hg.setIndex(I);
      /* angled panels: the same outline with every corner cut flat, one station per corner of the side profile, flat-shaded with crease lines;
         2 darkens the top chamfers like the reference's carbon strip and adds side vent slits, 3 steps the shoulder into a dark ledge and breaks the skin into triangles */
      let hgeo = hg, HP = P, HN = N, HI = I;
      if (TL) {
        const ux = Array.from(new Set(PRO.map((q) => +q[0].toFixed(4)))).filter((x) => x < -2.2 - 1e-3 && x > xEnd + 1e-3).sort((a, b) => b - a), XS2 = [-2.2].concat(ux, [xEnd]);
        const st = XS2.map((x) => { const [lo, hi] = span(x), h = Math.max(0.001, hi - lo), wk = 0.88 + 0.12 * Math.min(1, h / H0); return SEC.map(([z, y]) => [x, lo + ((y - Y0) * h) / H0, z * wk]); });
        const n = SEC.length, FY = [], FD = [], dark = TL === 2 ? [0, 6] : TL === 3 ? [1, 7] : [];
        for (let i = 0; i < st.length - 1; i++) for (let e = 0; e < n; e++) { const f = (e + 1) % n, A = st[i][e], B = st[i][f], C2 = st[i + 1][f], D = st[i + 1][e];
          for (const q of TL === 3 ? ((i + e) % 2 ? [[A, B, C2], [A, C2, D]] : [[A, B, D], [B, C2, D]]) : [[A, B, C2, D]]) (dark.includes(e) ? FD : FY).push(q); }
        FY.push(st[0].slice()); FY.push(st[st.length - 1].slice());
        const ctr = (cx, cy, cz) => { if (cx > -2.205) return [cx - 1, cy, cz]; if (cx < xEnd + 0.005) return [cx + 1, cy, cz]; const [lo, hi] = span(Math.min(-2.21, Math.max(xEnd + 0.01, cx))); return [cx, (lo + hi) / 2, 0]; };
        hgeo = polyGeo(FY, ctr); [HP, HN, HI] = geoArrays(hgeo);
        if (FD.length) add(T, polyGeo(FD, ctr), M.blk);
        const fr = new THREE.Group(); fr.userData.merge = true; T.add(fr);
        const E = new Map(), key = (q) => q.map((v) => v.toFixed(3)).join(','), nrm = (f) => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
        for (const f of FY.slice(0, -2).concat(FD)) { const nn = nrm(f); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], ka = key(a), kb = key(b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!E.has(k)) E.set(k, { a, b, n: [] }); E.get(k).n.push(nn); } }
        for (const { a, b, n: nn } of E.values()) { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.02) continue; if (nn.length === 2 && Math.abs(nn[0][0] * nn[1][0] + nn[0][1] * nn[1][1] + nn[0][2] * nn[1][2]) > 0.995) continue; strut(fr, a, b, 0.007, M.blk, 4); }
        if (TL === 2) for (const s of [-1, 1]) for (const x of [-3.02, -2.95, -2.88]) { const [lo, hi] = span(x), h = hi - lo, wk = 0.88 + 0.12 * Math.min(1, h / H0), yy = 0.36, y = lo + ((yy - Y0) * h) / H0, z = wk * (0.791 + ((yy - 0.194) * 0.134) / 0.612) + 0.006;
          const sl = add(T, new THREE.BoxGeometry(0.03, 0.26 * h / H0, 0.016), M.blk, x, y, s * z); sl.rotation.x = s * 0.215; } }
      add(T, hgeo, M.yel);
      /* livery: lettering round the igniter port and a hot-exhaust band */
      for (const s of [1, -1]) { const ht = canvasTex(540, 480, (c) => drawLivHousing(c, s < 0)); texs.push(ht);
        keep(add(T, projDecal(HP, HN, HI, (nx, ny, nz) => nz * s > 0.45, (x, y) => [s > 0 ? (x + 3.5) / 1.35 : 1 - (x + 3.5) / 1.35, (y + 0.1) / 1.2], 0.004), decal(ht))); }
      /* a red marker at the top of the back edge */
      add(T, box(-3.2, -3.0, 1.055, 1.075, -0.1, 0.1, 0.005), M.red);
      add(T, prism([[-2.32, 0.2], [-2.05, 0.3], [-2.05, 0.8], [-2.32, 0.9]], -0.6, 0.6, 0.03), M.blk);
      add(T, box(-3.0, -2.5, 1.055, 1.09, -0.3, 0.3, 0.01), M.blk); for (let i = 0; i < 5; i++) add(T, box(-2.96 + i * 0.095, -2.9 + i * 0.095, 1.09, 1.105, -0.26, 0.26, 0), M.met);
      for (const s of [-1, 1]) {
        /* "Mixer Can" burner: a straight sleeve with three cooling fins and rows of cooling holes, a saw-tooth (chevron)
           trailing edge, and inside an eight-lobed mixer round a centre plug, lit by the exhaust glow behind */
        { const cz = s * 0.38, cy = 0.5;
          add(T, SW.lathe([[-3.8, 0.36], [-3.79, 0.37, 1], [-3.22, 0.37, 1], [-3.2, 0.33]], 32, true), M.met, 0, cy, cz);
          add(T, SW.lathe([[-3.3, 0.345], [-3.8, 0.355]], 32), M.blk, 0, cy, cz);
          for (const x of [-3.46, -3.56, -3.66]) add(T, SW.lathe([[x - 0.015, 0.369], [x - 0.015, 0.392, 1], [x + 0.015, 0.392, 1], [x + 0.015, 0.369]], 32), M.met, 0, cy, cz);
          /* cooling holes: three rings of small dark dots round the sleeve */
          for (const x of [-3.705, -3.735, -3.765]) for (let k = 0; k < 24; k++) { const a = ((k + (x === -3.735 ? 0.5 : 0)) / 24) * Math.PI * 2, d = new THREE.Mesh(new THREE.CircleGeometry(0.011, 6), M.blk);
            d.position.set(x, cy + Math.sin(a) * 0.3715, cz + Math.cos(a) * 0.3715); d.rotation.x = -a; T.add(d); }
          /* the chevrons: sixteen thin triangular tabs past the lip, leaning a little inward */
          for (let k = 0; k < 16; k++) { const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2, am = (a0 + a1) / 2, P3 = (x, r, a) => [x, cy + Math.sin(a) * r, cz + Math.cos(a) * r];
            const o = [P3(-3.795, 0.37, a0), P3(-3.795, 0.37, a1), P3(-3.875, 0.352, am)], n = [P3(-3.795, 0.356, a0), P3(-3.795, 0.356, a1), P3(-3.873, 0.34, am)];
            add(T, polyGeo([o, n, [o[0], o[1], n[1], n[0]], [o[1], o[2], n[2], n[1]], [o[2], o[0], n[0], n[2]]], P3(-3.83, 0.36, am)), M.met); }
          /* mixer lobes and the centre plug */
          for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, lb = add(T, new THREE.BoxGeometry(0.2, 0.17, 0.05).translate(0, 0.215, 0), M.met, -3.7, cy, cz); lb.rotation.x = -a + Math.PI / 2; }
          add(T, SW.lathe([[-3.83, 0], [-3.72, 0.105, 1], [-3.5, 0.125, 1], [-3.5, 0]], 20, true), M.blk, 0, cy, cz);
          const glow = keep(add(T, new THREE.CircleGeometry(0.34, 28).rotateY(-Math.PI / 2), M.exh, -3.58, cy, cz)); NAC.push(glow);
          /* a HOT stencil between the fins on the outboard side */
          const ht = canvasTex(128, 64, (c) => { const g = c.getContext('2d'); g.fillStyle = '#E5A914'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1A1A1C'; g.font = '700 50px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOT', 64, 35); }); texs.push(ht);
          const hp = keep(add(T, new THREE.PlaneGeometry(0.065, 0.034), new THREE.MeshStandardMaterial({ map: ht, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), -3.51, cy, s * (0.38 + 0.373))); if (s < 0) hp.rotation.y = Math.PI; }
        /* round port on the flank, and a hazard-edged shoulder */
        add(T, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 18).rotateX(Math.PI / 2), M.met, -2.62, 0.55, s * (TL === 3 ? 0.975 : 0.873)).rotation.x = TL === 3 ? 0 : s * 0.215; add(T, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 18).rotateX(Math.PI / 2), M.blk, -2.62, 0.55, s * (TL === 3 ? 0.981 : 0.879)).rotation.x = TL === 3 ? 0 : s * 0.215;
        /* "Clean Cut" tail: a big upright slab each side, leaning aft, its forward top corner cut at an angle,
           with a red cap that follows the cut and a rudder line */
        const SL = [[-2.377, 0.7], [-3.327, 0.7], [-3.85, 2.35], [-3.15, 2.35], [-2.821, 2.1]];
        /* crease lines round a prism's outer outline: the face edge and the chamfer's foot, both sides */
        const loops = (poly, zc, hz, b) => { const fr = new THREE.Group(); fr.userData.merge = true; T.add(fr); const inn = inset(poly, b);
          for (const sd of [-1, 1]) for (const [pp, z] of [[inn, zc + sd * hz], [poly, zc + sd * (hz - b)]]) for (let i = 0; i < pp.length; i++) { const a = pp[i], c = pp[(i + 1) % pp.length]; strut(fr, [a[0], a[1], z], [c[0], c[1], z], 0.006, M.blk, 4); } };
        if (!FN) { add(T, prism(SL, s * 0.62 - 0.065, s * 0.62 + 0.065, 0.02), M.yel); strut(T, [-3.2, 1.0, s * 0.69], [-3.62, 2.3, s * 0.69], 0.012, M.blk, 4); }
        else if (FN === 1) { add(T, prism(SL, s * 0.62 - 0.065, s * 0.62 + 0.065, 0.045), M.yel); loops(SL, s * 0.62, 0.065, 0.045); }
        else { /* diamond fin: thin sharp edges rising to a ridge that runs from the foot to the top, every face flat */
          const R0 = [-2.92, 0.74], R1 = [-3.45, 2.3], te = 0.018, tr = 0.09, zc = s * 0.62, dx = R1[0] - R0[0], dy = R1[1] - R0[1];
          const tp = SL.map((q) => Math.max(0, Math.min(1, ((q[0] - R0[0]) * dx + (q[1] - R0[1]) * dy) / (dx * dx + dy * dy)))), rp = (t) => [R0[0] + dx * t, R0[1] + dy * t], F = [], n = SL.length;
          for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = SL[i], b = SL[j], ri = rp(tp[i]), rj = rp(tp[j]), A = [a[0], a[1], zc + sd * te], B = [b[0], b[1], zc + sd * te], RI = [ri[0], ri[1], zc + sd * tr], RJ = [rj[0], rj[1], zc + sd * tr];
            if (Math.abs(tp[i] - tp[j]) < 1e-3) F.push([A, B, RI]); else { F.push([A, B, RJ]); F.push([A, RJ, RI]); } }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = SL[i], b = SL[j]; F.push([[a[0], a[1], zc - te], [b[0], b[1], zc - te], [b[0], b[1], zc + te], [a[0], a[1], zc + te]]); }
          add(T, polyGeo(F, [-3.1, 1.5, zc]), M.yel);
          const fr = new THREE.Group(); fr.userData.merge = true; T.add(fr);
          for (const sd of [-1, 1]) { strut(fr, [R0[0], R0[1], zc + sd * tr], [R1[0], R1[1], zc + sd * tr], 0.006, M.blk, 4);
            for (let i = 0; i < n; i++) { const a = SL[i], b = SL[(i + 1) % n], r = rp(tp[i]); strut(fr, [a[0], a[1], zc + sd * te], [b[0], b[1], zc + sd * te], 0.006, M.blk, 4); strut(fr, [a[0], a[1], zc + sd * te], [r[0], r[1], zc + sd * tr], 0.006, M.blk, 4); } }
          if (FN === 3) { /* charcoal leading edge: a band along the cut front edge */
            const a = SL[0], b = SL[4], c = SL[3], w = 0.12, L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L1, ny = (b[0] - a[0]) / L1;
            const band = [a, b, [b[0] + nx * w * (nx < 0 ? 1 : -1), b[1] + ny * w * (nx < 0 ? 1 : -1)], [a[0] + nx * w * (nx < 0 ? 1 : -1), a[1] + ny * w * (nx < 0 ? 1 : -1)]];
            add(T, prism(band, zc - te - 0.012, zc + te + 0.012, 0), M.pad);
            add(T, prism([b, c, [c[0], c[1] - 0.08], [b[0] - 0.03, b[1] - 0.07]], zc - te - 0.012, zc + te + 0.012, 0), M.pad);
            /* dark sawtooth teeth along the fin's back edge */
            const e0 = SL[1], e1 = SL[2], ex = e1[0] - e0[0], ey = e1[1] - e0[1], EL = Math.hypot(ex, ey), ox = -ey / EL, oy = ex / EL, sg = ox < 0 ? 1 : -1;
            for (let i = 0; i < 10; i++) { const t0 = 0.06 + i * 0.09, t1 = t0 + 0.07, p0 = [e0[0] + ex * t0, e0[1] + ey * t0], p1 = [e0[0] + ex * t1, e0[1] + ey * t1], tip = [(p0[0] + p1[0]) / 2 + sg * ox * 0.11, (p0[1] + p1[1]) / 2 + sg * oy * 0.11];
              add(T, prism([p0, p1, tip], zc - te - 0.004, zc + te + 0.004, 0), M.pad); } } }
        add(T, prism([[-3.818, 2.23], [-2.986, 2.23], [-3.146, 2.356], [-3.856, 2.356]], s * 0.62 - 0.072, s * 0.62 + 0.072, FN ? 0.012 : 0), FN >= 2 ? M.pad : M.red);
        add(T, box(-3.1, -2.6, 1.04, 1.1, s * 0.62 - 0.11, s * 0.62 + 0.11, 0.02), M.blk);
        /* a cover centred on each plank end: the same angled cut up front, rounded feet, a red cap,
           a black foot panel, the registration and a nav light on its top edge */
        const CV = [[-3.82, 1.09], [-3.79, 1.02], [-3.72, 0.99], [-2.62, 0.99], [-2.55, 1.02], [-2.52, 1.09], [-2.52, 2.0], [-2.82, 2.29], [-3.82, 2.25]];
        add(T, prism(CV, s * 1.62 - 0.05, s * 1.62 + 0.05, FN ? 0.045 : 0.025), M.yel); if (FN) loops(CV, s * 1.62, 0.05, 0.045);
        add(T, prism([[-3.826, 2.13], [-2.701, 2.175], [-2.814, 2.296], [-3.826, 2.256]], s * 1.62 - 0.058, s * 1.62 + 0.058, FN ? 0.012 : 0), FN >= 2 ? M.pad : M.red);
        if (FN === 3) add(T, prism([[-2.52, 1.09], [-2.52, 2.0], [-2.58, 2.06], [-2.58, 1.09]], s * 1.62 - 0.058, s * 1.62 + 0.058, 0), M.pad);
        add(T, box(-3.7, -2.64, 1.07, 1.21, s * 1.62 - 0.056, s * 1.62 + 0.056, 0.01), M.blk);
        { const t = canvasTex(480, 344, drawLivTail); texs.push(t);
          const d = keep(add(T, new THREE.PlaneGeometry(1.2, 0.86), decal(t), -3.17, 1.665, s * 1.672)); if (s < 0) d.rotation.y = Math.PI; }
        const nav = keep(add(T, new THREE.SphereGeometry(0.05, 8, 6), s > 0 ? M.navG : M.navR, -3.72, 2.3, s * 1.62)); nav.userData.light = true;
      }
      /* the plank: a short wing from each slab out to its cover at half the slab's height, thick at the slab and
         thinner at the cover; nothing runs between the slabs */
      const taper = (zi, zo, a, b) => { const c = 0.12, r = FN ? (z, q) => [[q[0], (q[2] + q[3]) / 2, z], [q[0] + c, q[3], z], [q[1] - c, q[3], z], [q[1], (q[2] + q[3]) / 2, z], [q[1] - c, q[2], z], [q[0] + c, q[2], z]] : (z, q) => [[q[0], q[2], z], [q[1], q[2], z], [q[1], q[3], z], [q[0], q[3], z]], A = r(zi, a), B = r(zo, b), f = [A, B], m = A.length;
        for (let i = 0; i < m; i++) { const j = (i + 1) % m; f.push([A[i], A[j], B[j], B[i]]); }
        return polyGeo(f, [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2, (zi + zo) / 2]); };
      for (const s of [-1, 1]) { add(T, taper(s * 0.68, s * 1.575, [-3.62, -2.68, 1.55, 1.73], [-3.55, -2.75, 1.605, 1.675]), M.yel2);
        for (const z of [0.95, 1.3]) { const k = (z - 0.68) / 0.895, y = 1.73 - k * 0.055; add(T, box(-3.52 + k * 0.03, -2.78 - k * 0.03, y, y + 0.012, s * z - 0.01, s * z + 0.01, 0), M.blk); }
        if (FN === 3) { /* dark sawtooth teeth along the plank's trailing edge, as on the reference's winglets */
          for (let i = 0; i < 9; i++) { const z0 = 0.72 + i * 0.095, z1 = z0 + 0.08, k0 = (z0 - 0.68) / 0.895, k1 = (z1 - 0.68) / 0.895, x0 = -3.62 + k0 * 0.07, x1 = -3.62 + k1 * 0.07, ym = 1.64, xm = (x0 + x1) / 2;
            const f0 = [[x0, ym, s * z0], [x1, ym, s * z1], [xm - 0.15, ym, s * (z0 + z1) / 2]], f1 = f0.map((q) => [q[0], q[1] + 0.014, q[2]]);
            add(T, polyGeo([f0, f1, [f0[0], f0[1], f1[1], f1[0]], [f0[1], f0[2], f1[2], f1[1]], [f0[2], f0[0], f1[0], f1[2]]], [xm, ym + 0.007, s * (z0 + z1) / 2]), M.pad); } } }
    }

    /* ================= landing gear: "Signature Fender" main wheels on S-curved legs, twin nose wheel =================
       Each main wheel is the Soft Blade wheel (six curved spokes, a cyan ring, a drilled brake disc with a yellow caliper,
       lettered tyre, charcoal 05 cap) under a long sculpted fender with an 05 and a cyan running light. In a hover the leg
       swings the wheel in flat and lifts it into the floor, and a yellow bay door with a cyan seam closes under it. */
    const G = asm('legs', [0, -1.5, 0]); named.gear = G;
    const tire = (r, w) => SW.lathe([[-w * 0.42, r * 0.62], [-w / 2, r * 0.84, 1], [-w * 0.36, r, 1], [w * 0.36, r, 1], [w / 2, r * 0.84, 1], [w * 0.42, r * 0.62]], 28, true).rotateY(Math.PI / 2);
    const hub = (r, w) => SW.lathe([[-w * 0.36, 0], [-w * 0.36, r * 0.6, 1], [-w * 0.2, r * 0.64], [w * 0.2, r * 0.64], [w * 0.36, r * 0.6, 1], [w * 0.36, 0]], 20).rotateY(Math.PI / 2);
    const wheels = [], carriers = [];
    M.cyan = M.cyan || basic('#5BE4F2'); M.spk = std('#C2C4CA', 0.28, 0.75);
    const main = new THREE.Group(); main.position.set(-0.8, -0.85, 0); main.userData.part = 's05legs'; main.userData.merge = true; G.add(main);
    /* the fender: a superellipse section swept round the wheel from just above the front (42°) over the top to the back (168°), tapering at both tips */
    const FA0 = 0.73, FA1 = 2.93;
    const fenderGeo = (s) => { const P = [], N = [], I = [], NA = 30, NSc = 18, rc = 0.565, hr = 0.042, hz = 0.25, zc = 0.02;
      for (let i = 0; i <= NA; i++) { const t = i / NA, th = FA0 + (FA1 - FA0) * t, e = Math.min(1, t / 0.14, (1 - t) / 0.1), f = 0.25 + 0.75 * Math.sin(e * Math.PI / 2), fz = 0.55 + 0.45 * Math.sin(e * Math.PI / 2), c = Math.cos(th), sn = Math.sin(th);
        for (let j = 0; j < NSc; j++) { const ph = (j / NSc) * Math.PI * 2, pc = Math.cos(ph), ps = Math.sin(ph), sc_ = Math.sign(pc) * Math.pow(Math.abs(pc), 0.6), ss = Math.sign(ps) * Math.pow(Math.abs(ps), 0.6);
          const r = rc + hr * f * sc_, z = hz * fz * ss; P.push(r * c, r * sn, s * (zc + z));
          let nr = Math.sign(pc) * Math.pow(Math.abs(pc), 1.4) / (hr * f), nz = Math.sign(ps) * Math.pow(Math.abs(ps), 1.4) / (hz * fz); const l = Math.hypot(nr, nz) || 1; nr /= l; nz /= l; N.push(nr * c, nr * sn, s * nz); } }
      const v = (i, j) => i * NSc + ((j + NSc) % NSc);
      for (let i = 0; i < NA; i++) for (let j = 0; j < NSc; j++) { const A = v(i, j), B = v(i + 1, j), C = v(i, j + 1), D = v(i + 1, j + 1); if (s > 0) I.push(A, B, C, C, B, D); else I.push(A, C, B, C, D, B); }
      for (const [i, sg] of [[0, -1], [NA, 1]]) { const th = FA0 + (FA1 - FA0) * (i / NA), base = P.length / 3; let cx = 0, cy = 0, cz = 0;
        for (let j = 0; j < NSc; j++) { cx += P[v(i, j) * 3] / NSc; cy += P[v(i, j) * 3 + 1] / NSc; cz += P[v(i, j) * 3 + 2] / NSc; }
        const tx = -Math.sin(th) * sg, ty = Math.cos(th) * sg; P.push(cx, cy, cz); N.push(tx, ty, 0);
        for (let j = 0; j < NSc; j++) { P.push(P[v(i, j) * 3], P[v(i, j) * 3 + 1], P[v(i, j) * 3 + 2]); N.push(tx, ty, 0); }
        for (let j = 0; j < NSc; j++) { const a_ = base + 1 + j, b_ = base + 1 + ((j + 1) % NSc); if ((sg > 0) === (s > 0)) I.push(base, a_, b_); else I.push(base, b_, a_); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); g.setIndex(I); return g; };
    /* markings: SALTWIND round the tyre wall, a yellow 05 on the centre cap, a charcoal 05 on the fender and the bay door */
    const ringTex = canvasTex(512, 512, (c) => { const g = c.getContext('2d'); g.clearRect(0, 0, 512, 512); g.fillStyle = '#ECE6D6'; g.font = '700 23px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      const R = 222, unit = 'SALTWIND · ', w = g.measureText(unit).width, reps = Math.max(1, Math.floor((2 * Math.PI * R) / (w + 6))), str = unit.repeat(reps); let ang = -Math.PI / 2, step = (2 * Math.PI) / (reps * unit.length);
      for (const ch of str) { g.save(); g.translate(256 + R * Math.cos(ang), 256 + R * Math.sin(ang)); g.rotate(ang + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); ang += step; } }); texs.push(ringTex);
    const capTex = canvasTex(128, 128, (c) => { const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillStyle = '#E5A914'; g.font = '700 70px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('05', 64, 68); }); texs.push(capTex);
    const ohTex = canvasTex(128, 80, (c) => { const g = c.getContext('2d'); g.clearRect(0, 0, 128, 80); g.fillStyle = '#1A1A1C'; g.font = '700 72px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('05', 64, 44); }); texs.push(ohTex);
    const flip = (m, s) => { if (s < 0) m.rotation.y = Math.PI; return m; };
    /* skids instead of the rear wheels, after the reference: small legs with a shock and a coil spring, a pivot block on a
       skid shoe, and a wedge-shaped triangular shield over the legs on the outboard side. In carrier space: hinge at the
       origin, ground at y -1.379, outboard is +z times s. */
    const helix = (grp, a, b, r, turns, tr, mat) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u0 = d.map((v) => v / L);
      let p = Math.abs(u0[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const c = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      let e1 = c(u0, p); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = c(u0, e1), pts = [], n = Math.round(turns * 12);
      for (let i = 0; i <= n; i++) { const t = i / n, an = t * turns * Math.PI * 2; pts.push([0, 1, 2].map((k) => a[k] + d[k] * t + r * (Math.cos(an) * e1[k] + Math.sin(an) * e2[k]))); }
      return tube(grp, pts, tr, mat); };
    function buildSkid(car, s) {
      const v = SKD, ZC = 0.5, W = v === 2 ? 0.11 : 0.15, GY = -1.379;
      /* the shoe: a flat plate with an upturned toe (a long curved ski for the blade), rubber bumper rails round it */
      const toe = v === 2 ? 1.9 : 1.3, X0 = -0.66, X1 = v === 2 ? 0.86 : 0.76, top = (x) => -1.3 + (x > 0.42 ? (x - 0.42) * (x - 0.42) * toe : 0) + (x < -0.5 ? (-0.5 - x) * (-0.5 - x) * 2 : 0);
      const XS = []; for (let i = 0; i <= 24; i++) XS.push(X0 + ((X1 - X0) * i) / 24);
      const prof = XS.map((x) => [x, top(x)]).concat(XS.slice().reverse().map((x) => [x, top(x) - 0.045]));
      if (v < 7) {
      add(car, prism(prof, ...zz(s, ZC - W, ZC + W), 0.012), M.met);
      if (v !== 2) { for (const sd of [-1, 1]) tube(car, XS.map((x) => [x, top(x) - 0.045, s * (ZC + sd * (W + 0.005))]), 0.03, M.rub);
        tube(car, [[X1, top(X1) - 0.04, s * (ZC - W - 0.005)], [X1 + 0.03, top(X1) - 0.02, s * ZC], [X1, top(X1) - 0.04, s * (ZC + W + 0.005)]], 0.03, M.rub);
        tube(car, [[X0, top(X0) - 0.04, s * (ZC - W - 0.005)], [X0 - 0.03, top(X0) - 0.03, s * ZC], [X0, top(X0) - 0.04, s * (ZC + W + 0.005)]], 0.03, M.rub); }
      else tube(car, XS.map((x) => [x, top(x) - 0.002, s * ZC]), 0.012, M.blk);
      if (v === 3) for (const x of [-0.35, 0.0, 0.35]) add(car, box(x - 0.1, x + 0.1, GY + 0.004, GY + 0.03, ...zz(s, ZC - W + 0.02, ZC + W - 0.02), 0.006), M.rub);
      } else { /* an angled-panel ski: chamfered sections lofted along x, the toe and tail turned up in flat steps */
        const Wk = v === 9 ? 0.19 : 0.15, hk = v === 8 ? 0.07 : 0.06, ST = [[-0.74, -1.3], [-0.6, -1.376], [0.44, -1.376], [0.64, -1.33], [0.84, -1.2]];
        const sec = (x, y0, k) => { const w = Wk * k, c = 0.032, top = v === 8 ? [[w - 0.05, y0 + hk], [0, y0 + hk + 0.035], [-w + 0.05, y0 + hk]] : [[w - c, y0 + hk], [-w + c, y0 + hk]];
          return [[w, y0 + 0.016], [w, y0 + hk - c]].concat(top, [[-w, y0 + hk - c], [-w, y0 + 0.016], [-w + c, y0], [w - c, y0]]).map(([z, y]) => [x, y, s * (ZC + z)]); };
        const R = ST.map(([x, y0], i) => sec(x, y0, i === 4 ? 0.82 : i === 0 ? 0.9 : 1)), n = R[0].length, darkE = v === 8 ? [0, 5] : [];
        const FY = [], FD = [];
        for (let i = 0; i < R.length - 1; i++) for (let e = 0; e < n; e++) { const f = (e + 1) % n; (darkE.includes(e) ? FD : FY).push([R[i][e], R[i][f], R[i + 1][f], R[i + 1][e]]); }
        FY.push(R[0].slice()); FY.push(R[R.length - 1].slice());
        const ax = (cx, cy, cz) => { if (cx >= 0.84 - 1e-4) return [cx - 1, cy, cz]; if (cx <= -0.74 + 1e-4) return [cx + 1, cy, cz];
          for (let i = 0; i < ST.length - 1; i++) if (cx >= ST[i][0] && cx <= ST[i + 1][0]) { const t = (cx - ST[i][0]) / (ST[i + 1][0] - ST[i][0]); return [cx, ST[i][1] + (ST[i + 1][1] - ST[i][1]) * t + hk / 2, s * ZC]; } return [cx, -1.34, s * ZC]; };
        add(car, polyGeo(FY, ax), M.met); if (FD.length) add(car, polyGeo(FD, ax), M.pad);
        const fr2 = new THREE.Group(); fr2.userData.merge = true; car.add(fr2);
        for (const r of R) for (let e = 0; e < n; e++) strut(fr2, r[e], r[(e + 1) % n], 0.005, M.blk, 4);
        for (let i = 0; i < R.length - 1; i++) for (let e = 0; e < n; e++) strut(fr2, R[i][e], R[i + 1][e], 0.005, M.blk, 4);
        /* grip plates on top; the sled adds charcoal side armour and a toe guard */
        for (const x of [-0.42, -0.02, 0.32]) add(car, box(x - 0.08, x + 0.08, -1.376 + hk, -1.376 + hk + 0.008, ...zz(s, ZC - 0.07, ZC + 0.07), 0.003), M.blk);
        if (v === 9) { for (const sd of [-1, 1]) { const z0 = ZC + sd * (Wk + 0.002), z1 = ZC + sd * (Wk + 0.03);
            add(car, prism([[-0.5, -1.36], [0.5, -1.36], [0.58, -1.3], [0.36, -1.26], [-0.36, -1.26], [-0.56, -1.3]], ...zz(s, Math.min(z0, z1), Math.max(z0, z1)), 0.01), M.pad); }
          add(car, polyGeo([[R[3][1], R[3][2], R[4][2], R[4][1]].map((q) => [q[0], q[1] + 0.006, q[2]])], [0.7, -1.4, s * ZC]), M.pad);
          for (const x of [-0.35, 0.0, 0.35]) add(car, box(x - 0.1, x + 0.1, GY + 0.002, GY + 0.012, ...zz(s, ZC - Wk + 0.03, ZC + Wk - 0.03), 0.004), M.rub); }
      }
      /* pivot blocks: triangular plates on the shoe with a round pivot at the apex */
      const PIV = v === 2 ? [[0.05, -1.13]] : [[-0.2, -1.13], [0.24, -1.13]];
      for (const [px, py] of PIV) { for (const dz of [-0.05, 0.05]) add(car, prism([[px - 0.16, -1.3], [px + 0.16, -1.3], [px, py - 0.02]], ...zz(s, ZC + dz - 0.012, ZC + dz + 0.012), 0.004), M.met);
        add(car, new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14).rotateX(Math.PI / 2), M.spk, px, py, s * ZC); add(car, new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateX(Math.PI / 2), M.blk, px, py, s * ZC); }
      add(car, box(-0.3, 0.34, -1.3, -1.28, ...zz(s, ZC - 0.06, ZC + 0.06), 0.006), M.met);
      /* the legs: slim and splayed out from the hinge pod to the pivots */
      const top0 = (x) => [x, -0.07, s * 0.1];
      if (v === 2) { const a = top0(0.12), b = [0.05, -1.13, s * ZC], m = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * 0.52);
        strut(car, a, m, 0.05, M.met, 12); strut(car, m, b, 0.03, M.spk, 10); strut(car, [0, 1, 2].map((k) => m[k] - (b[k] - a[k]) * 0.02), [0, 1, 2].map((k) => m[k] + (b[k] - a[k]) * 0.02), 0.058, M.blk, 12);
        strut(car, top0(0.42), [0.1, -0.6, s * 0.34], 0.022, M.blk, 8); strut(car, [0.1, -0.6, s * 0.34], [0.05, -1.08, s * ZC], 0.022, M.blk, 8); }
      else { const a1 = top0(-0.12), b1 = [-0.2, -1.13, s * ZC], m1 = [0, 1, 2].map((k) => a1[k] + (b1[k] - a1[k]) * 0.5);
        strut(car, a1, m1, 0.045, M.met, 12); strut(car, m1, b1, 0.026, M.spk, 10);
        const a2 = top0(0.3), b2 = [0.24, -1.13, s * ZC]; strut(car, a2, b2, 0.024, M.spk, 10);
        helix(car, [0, 1, 2].map((k) => a2[k] + (b2[k] - a2[k]) * 0.18), [0, 1, 2].map((k) => a2[k] + (b2[k] - a2[k]) * 0.78), 0.055, 9, 0.011, M.met);
        for (const t of [0.18, 0.78]) strut(car, [0, 1, 2].map((k) => a2[k] + (b2[k] - a2[k]) * (t - 0.01)), [0, 1, 2].map((k) => a2[k] + (b2[k] - a2[k]) * (t + 0.01)), 0.07, M.blk, 14);
        strut(car, [0.3, -0.07, s * 0.1], [-0.2, -1.1, s * ZC], 0.016, M.blk, 6); }
      /* the shield: a wedge-shaped triangle on the outboard side, thin at the top and thick at the bottom, its inner face
         following the splay of the legs, with a chamfered rim and crease lines */
      if (v >= 4) { /* angled-panel covers instead of the triangle: 4 chamfer spat, 5 panel shroud, 6 stepped armour */
        const GRY = std('#A9ADB2', 0.5, 0.35), GRD = std('#6E7277', 0.55, 0.4), fr = new THREE.Group(); fr.userData.merge = true; car.add(fr);
        const line = (p, q) => strut(fr, p, q, 0.006, M.blk, 4), P3 = (x, y, z) => [x, y, s * z];
        /* a faceted loft: chamfered rectangular sections (x along the ship, z outboard) stacked down y */
        const oct = (y, xc, zc, w, d, c) => [[xc + w / 2, zc - d / 2 + c], [xc + w / 2, zc + d / 2 - c], [xc + w / 2 - c, zc + d / 2], [xc - w / 2 + c, zc + d / 2], [xc - w / 2, zc + d / 2 - c], [xc - w / 2, zc - d / 2 + c], [xc - w / 2 + c, zc - d / 2], [xc + w / 2 - c, zc - d / 2]].map(([x, z]) => P3(x, y, z));
        const loft = (R, mat) => { const F = [], n = R[0].length; for (let i = 0; i < R.length - 1; i++) for (let e = 0; e < n; e++) { const f = (e + 1) % n; F.push([R[i][e], R[i][f], R[i + 1][f], R[i + 1][e]]); }
          F.push(R[0].slice()); F.push(R[R.length - 1].slice());
          const yT = R[0][0][1], yB = R[R.length - 1][0][1], cen = R.map((r) => { let x = 0, z = 0; for (const q of r) { x += q[0] / r.length; z += q[2] / r.length; } return [x, r[0][1], z]; });
          const ax = (cx, cy, cz) => { if (cy >= yT - 1e-4) return [cx, cy - 1, cz]; if (cy <= yB + 1e-4) return [cx, cy + 1, cz];
            for (let i = 0; i < cen.length - 1; i++) if (cy <= cen[i][1] && cy >= cen[i + 1][1]) { const t = (cen[i][1] - cy) / (cen[i][1] - cen[i + 1][1]); return [0, 1, 2].map((k) => cen[i][k] + (cen[i + 1][k] - cen[i][k]) * t); } return cen[0]; };
          const gg = polyGeo(F, ax); add(car, gg, mat);
          for (const r of R) for (let e = 0; e < n; e++) line(r[e], r[(e + 1) % n]);
          for (let i = 0; i < R.length - 1; i++) for (let e = 0; e < n; e++) line(R[i][e], R[i + 1][e]); return gg; };
        /* a flat slab with a chamfered rim, lying on a plane that follows the splay of the legs */
        const slab = (P2, fz, mat, cl) => { const inn = inset(P2, 0.035), Pi = (q) => P3(q[0], q[1], fz(q[1])[0]), Po = (q, k) => P3(q[0], q[1], fz(q[1])[0] + fz(q[1])[1] * k), n = P2.length;
          const F = [P2.map(Pi), inn.map((q) => Po(q, 1))];
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([Pi(P2[i]), Pi(P2[j]), Po(P2[j], 0.55), Po(P2[i], 0.55)]); F.push([Po(P2[i], 0.55), Po(P2[j], 0.55), Po(inn[j], 1), Po(inn[i], 1)]); }
          let cx = 0, cy = 0; for (const q of P2) { cx += q[0] / n; cy += q[1] / n; }
          add(car, polyGeo(F, [cx, cy, s * (fz(cy)[0] + fz(cy)[1] * 0.3)]), mat);
          if (cl !== false) for (let i = 0; i < n; i++) { const j = (i + 1) % n; line(Po(P2[i], 0.55), Po(P2[j], 0.55)); line(Po(inn[i], 1), Po(inn[j], 1)); line(Po(P2[i], 0.55), Po(inn[i], 1)); }
          return (q) => Po(q, 1.08); };
        const bolt = (q) => add(car, new THREE.CylinderGeometry(0.017, 0.017, 0.016, 8).rotateX(Math.PI / 2), M.met, q[0], q[1], q[2]);
        if (v === 4 || v >= 7) { /* chamfer spat: a faceted eight-sided housing round both struts, narrow at the hinge, widest at the knee, raked */
          const R = v === 8 ? [oct(-0.06, 0.08, 0.13, 0.46, 0.2, 0.06), oct(-0.36, 0.06, 0.24, 0.66, 0.28, 0.08), oct(-0.62, 0.04, 0.36, 0.76, 0.32, 0.09), oct(-1.0, 0.1, 0.48, 0.66, 0.26, 0.08)] : [oct(-0.06, 0.08, 0.13, 0.46, 0.2, 0.06), oct(-0.5, 0.06, 0.3, 0.74, 0.3, 0.09), oct(-1.0, 0.1, 0.48, 0.7, 0.27, 0.08)];
          if (v === 9) { const Rm = oct(-0.84, 0.087, 0.422, 0.713, 0.28, 0.083), g1 = loft([R[0], R[1], Rm], M.yel), g2 = loft([Rm, R[2]], M.pad);
            if (SKDEC) { const t = canvasTex(368, 408, (c) => drawSkidDecal(c, s < 0, SKDEC, s > 0 ? 'R' : 'L')); texs.push(t);
              for (const gq of [g1, g2]) keep(add(car, projDecal(...geoArrays(gq), (nx, ny, nz) => nz * s > 0.35, (x, y) => [s > 0 ? (x - SKS.X0) / SKS.W : 1 - (x - SKS.X0) / SKS.W, 1 - (SKS.Y1 - y) / SKS.H], 0.004), decal(t))); } }
          else loft(R, M.yel);
          if (v === 8) { const c0 = oct(-0.06, 0.08, 0.13, 0.5, 0.24, 0.06), c1 = oct(-0.14, 0.08, 0.16, 0.54, 0.25, 0.065), F = []; for (let e = 0; e < 8; e++) { const f = (e + 1) % 8; F.push([c0[e], c0[f], c1[f], c1[e]]); } F.push(c1.slice()); add(car, polyGeo(F, [0.08, -0.05, s * 0.14]), M.pad); }
          const RY = R.map((r) => [r[0][1], Math.max(...r.map((q) => Math.abs(q[2])))]), zf = (y) => { for (let i = 0; i < RY.length - 1; i++) if (y <= RY[i][0] && y >= RY[i + 1][0]) return RY[i][1] + (RY[i + 1][1] - RY[i][1]) * (RY[i][0] - y) / (RY[i][0] - RY[i + 1][0]); return RY[RY.length - 1][1]; };
          add(car, box(-0.22, 0.42, -0.98, -0.94, ...zz(s, zf(-0.96) - 0.01, zf(-0.96) + 0.008), 0.003), M.pad);
          if (!(v === 9 && SKDEC >= 2)) for (let i = 0; i < 4; i++) add(car, box(-0.14 + i * 0.07, -0.1 + i * 0.07, -0.82, -0.6, ...zz(s, zf(-0.71) - 0.002, zf(-0.71) + 0.012), 0.002), M.blk);
          for (const [x, y] of [[-0.2, -0.42], [0.34, -0.42], [-0.18, -0.88], [0.38, -0.88]]) bolt(P3(x, y, zf(y) + 0.006));
          { const my = v === 9 && SKDEC >= 2 ? -0.3 : -0.66; add(car, box(0.22, 0.3, my - 0.02, my + 0.02, ...zz(s, zf(my) - 0.002, zf(my) + 0.012), 0.003), M.navR); } }
        else if (v === 5) { /* panel shroud: a yellow slab, a darker grey slab layered over its foot, an angled front plate folding inboard */
          const fz = (y) => { const t = Math.min(1, Math.max(0, (-0.1 - y) / 0.94)); return [0.17 + (0.55 - 0.17) * t + 0.05, 0.06]; };
          const top1 = slab([[-0.3, -0.1], [0.3, -0.1], [0.58, -1.04], [-0.44, -1.04]], fz, M.yel);
          const fz2 = (y) => [fz(y)[0] + fz(y)[1], 0.045];
          const top2 = slab([[-0.36, -0.62], [0.44, -0.62], [0.54, -0.98], [-0.4, -0.98]], fz2, GRD);
          const fz3 = (y) => [fz2(y)[0] + fz2(y)[1], 0.03];
          slab([[-0.08, -0.22], [0.18, -0.22], [0.3, -0.52], [-0.16, -0.52]], fz3, GRY);
          const A = P3(0.3, -0.1, fz(-0.1)[0] + 0.06), B = P3(0.58, -1.04, fz(-1.04)[0] + 0.06), B2 = P3(0.7, -1.04, fz(-1.04)[0] - 0.2), A2 = P3(0.38, -0.1, fz(-0.1)[0] - 0.1);
          add(car, polyGeo([[A, B, B2, A2]], [0, -0.6, s * 0.1]), M.yelD); line(A, B); line(B, B2); line(B2, A2); line(A2, A);
          for (let i = 0; i < 5; i++) add(car, box(-0.26 + i * 0.13, -0.18 + i * 0.13, -0.92, -0.9, ...zz(s, fz2(-0.91)[0] + 0.047, fz2(-0.91)[0] + 0.056), 0.002), M.blk);
          for (const [x, y] of [[-0.08, -0.2], [0.14, -0.2], [-0.34, -0.95], [0.48, -0.95]]) bolt(P3(x, y, (y > -0.5 ? fz(y)[0] + 0.065 : fz2(y)[0] + 0.05)));
          add(car, box(0.02, 0.1, -0.36, -0.33, ...zz(s, fz3(-0.35)[0] + 0.03, fz3(-0.35)[0] + 0.042), 0.003), M.navR); }
        else { /* stepped armour: a narrow faceted upper box over a wider lower box, a charcoal ledge at the step, vents and bolts */
          loft([oct(-0.06, 0.06, 0.14, 0.38, 0.18, 0.05), oct(-0.46, 0.04, 0.28, 0.42, 0.2, 0.05)], M.yel);
          const L0 = oct(-0.5, 0.08, 0.36, 0.84, 0.36, 0.1), L1 = oct(-1.02, 0.1, 0.48, 0.8, 0.32, 0.09);
          loft([L0, L1], M.yel);
          add(car, polyGeo([oct(-0.46, 0.06, 0.32, 0.9, 0.42, 0.1)], [0.06, 0, s * 0.32]), M.pad); add(car, polyGeo([oct(-0.5, 0.06, 0.32, 0.9, 0.42, 0.1)], [0.06, -1, s * 0.32]), M.pad);
          for (let k = 0; k < 2; k++) { const y0 = -0.48 + k * 0, P = oct(-0.46 - 0.04 * k, 0.06, 0.32, 0.9, 0.42, 0.1); }
          { const o0 = oct(-0.46, 0.06, 0.32, 0.9, 0.42, 0.1), o1 = oct(-0.5, 0.06, 0.32, 0.9, 0.42, 0.1), F = []; for (let e = 0; e < 8; e++) { const f = (e + 1) % 8; F.push([o0[e], o0[f], o1[f], o1[e]]); } add(car, polyGeo(F, [0.06, -0.48, s * 0.32]), M.pad); }
          for (let i = 0; i < 5; i++) add(car, box(-0.18 + i * 0.075, -0.14 + i * 0.075, -0.92, -0.62, ...zz(s, 0.48 + 0.155, 0.48 + 0.166), 0.002), M.blk);
          for (const [x, y] of [[-0.22, -0.58], [0.4, -0.58], [-0.22, -0.95], [0.4, -0.95]]) bolt(P3(x, y, 0.36 + (0.48 - 0.36) * ((-0.5 - y) / 0.52) + 0.17 + 0.008));
          add(car, box(0.18, 0.26, -0.32, -0.29, ...zz(s, 0.14 + 0.24 * 0.65 + 0.06, 0.14 + 0.24 * 0.65 + 0.075), 0.003), M.navR);
          for (const x of [-0.35, 0.0, 0.35]) add(car, box(x - 0.1, x + 0.1, GY + 0.004, GY + 0.03, ...zz(s, ZC - W + 0.02, ZC + W - 0.02), 0.006), M.rub); }
        return; }
      const T3 = v === 2 ? [[-0.1, -0.14], [-0.32, -1.04], [0.44, -1.04]] : v === 3 ? [[-0.36, -0.1], [-0.56, -1.12], [0.66, -1.12]] : [[-0.3, -0.12], [-0.46, -1.06], [0.6, -1.06]];
      const yT = T3[0][1], yB = T3[1][1], th = v === 3 ? 0.26 : v === 2 ? 0.15 : 0.2, fz = (y) => { const t = (yT - y) / (yT - yB); return [0.16 + (ZC + 0.04 - 0.16) * t + 0.05, 0.04 + th * t]; };
      const [A, B, C] = T3, Mb = [(B[0] + C[0]) / 2 + 0.06, yB], Pi = (q) => [q[0], q[1], s * fz(q[1])[0]], Po = (q, k) => [q[0], q[1], s * (fz(q[1])[0] + fz(q[1])[1] * k)];
      const oA = Po(A, 0.5), oB = Po(B, 0.55), oC = Po(C, 0.55), oM = Po(Mb, 1.0);
      const F = [[Pi(A), Pi(B), Pi(C)], [oA, oB, oM], [oA, oM, oC], [Pi(A), Pi(B), oB, oA], [Pi(C), Pi(A), oA, oC], [Pi(B), Pi(C), oC, oM, oB]];
      let cx = 0, cy = 0; for (const q of T3) { cx += q[0] / 3; cy += q[1] / 3; }
      add(car, polyGeo(F, [cx, cy, s * (fz(cy)[0] + fz(cy)[1] * 0.3)]), M.yel);
      const fr = new THREE.Group(); fr.userData.merge = true; car.add(fr);
      for (const [p, q] of [[oA, oB], [oB, oM], [oM, oC], [oC, oA], [oA, oM]]) strut(fr, p, q, 0.006, M.blk, 4);
      /* fixings on the aft face: two bolts and a red marker; the armoured version adds a charcoal leading edge and sawtooth teeth along the foot */
      const onF = (u, w) => [0, 1, 2].map((k) => oA[k] + (oB[k] - oA[k]) * u + (oM[k] - oA[k]) * w);
      for (const [u, w] of [[0.55, 0.2], [0.35, 0.45]]) { const q = onF(u, w); add(car, new THREE.CylinderGeometry(0.018, 0.018, 0.016, 8).rotateX(Math.PI / 2), M.met, q[0], q[1], q[2] + s * 0.004); }
      { const q = onF(0.3, 0.15); add(car, box(q[0] - 0.04, q[0] + 0.04, q[1] - 0.015, q[1] + 0.015, ...zz(s, Math.abs(q[2]), Math.abs(q[2]) + 0.012), 0.003), M.navR); }
      if (v === 3) { const L = (p, q, t) => [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t), dz = s * 0.005;
        const band = [oA, oC, L(oC, oM, 0.2), L(oA, oM, 0.14)].map((q) => [q[0], q[1], q[2] + dz]);
        add(car, polyGeo([band], [cx, cy, 0]), M.pad);
        for (let i = 0; i < 8; i++) { const t0 = 0.06 + i * 0.115, t1 = t0 + 0.09, xa = B[0] + (C[0] - B[0]) * t0, xb = B[0] + (C[0] - B[0]) * t1;
          add(car, prism([[xa, yB], [xb, yB], [(xa + xb) / 2, yB - 0.07]], ...zz(s, fz(yB)[0] + 0.02, fz(yB)[0] + fz(yB)[1] * 0.5), 0), M.pad); } }
    }
    { const PX = -0.5, PY = FLOOR(-1.3) + 0.85, PZ = 0.85, WC = [0, -0.879, 0.53];
      for (const s of [-1, 1]) {
        /* a hinge pod under the floor edge, fixed to the ship */
        add(main, new THREE.CylinderGeometry(0.075, 0.075, 0.34, 12).rotateZ(Math.PI / 2), M.blk, PX + 0.3, PY - 0.03, s * PZ);
        const car = new THREE.Group(); car.position.set(PX, PY, s * PZ); car.userData.merge = true; main.add(car); carriers.push([car, s, PY]);
        if (SKD) { buildSkid(car, s); continue; }
        /* the S-curved leg: straight down from the hinge, then forward of the tyre and back into the hub from above, with a yellow stripe */
        const L = [[0.34, -0.01, 0], [0.37, -0.24, 0.04], [0.31, -0.5, 0.1], [0.15, -0.75, 0.19], [0.0, -0.879, 0.24]];
        tube(car, L.map(([x, y, z]) => [x, y, s * z]), 0.058, M.blk);
        tube(car, L.map(([x, y, z], i) => [x + 0.045, y + 0.012, s * (z + 0.035)]).slice(0, 4).concat([[0.06, -0.85, s * 0.28]]), 0.016, M.yel);
        strut(car, [0, WC[1], s * 0.2], [0, WC[1], s * 0.4], 0.05, M.met, 10);
        /* the caliper, fixed on the hub carrier aft and up, between the disc and the spokes */
        { const pts = []; const ca = 2.3; for (let k = 0; k <= 6; k++) { const a_ = ca - 0.33 + (0.66 * k) / 6; pts.push([0.315 * Math.cos(a_), WC[1] + 0.315 * Math.sin(a_)]); }
          for (let k = 6; k >= 0; k--) { const a_ = ca - 0.3 + (0.6 * k) / 6; pts.push([0.2 * Math.cos(a_), WC[1] + 0.2 * Math.sin(a_)]); }
          add(car, prism(pts, Math.min(s * (WC[2] - 0.055), s * (WC[2] - 0.005)), Math.max(s * (WC[2] - 0.055), s * (WC[2] - 0.005)), 0.008), M.yel); }
        /* the fender and its details */
        add(car, fenderGeo(s), M.yel, 0, WC[1], s * WC[2]);
        { const th = 0.86, r = 0.567, zf = s * (WC[2] + 0.02 + 0.25 * 0.97 + 0.004); const lt = add(car, new THREE.BoxGeometry(0.13, 0.026, 0.012), M.cyan, r * Math.cos(th), WC[1] + r * Math.sin(th), zf); lt.rotation.z = th + Math.PI / 2; lt.castShadow = false;
          const lt2 = add(car, new THREE.BoxGeometry(0.05, 0.018, 0.16), M.cyan, 0.612 * Math.cos(0.8), WC[1] + 0.612 * Math.sin(0.8), s * (WC[2] + 0.02)); lt2.rotation.z = 0.8 + Math.PI / 2; lt2.castShadow = false; }
        { const th = 1.99, r = 0.565, d = add(car, new THREE.PlaneGeometry(0.13, 0.08), decal(ohTex), r * Math.cos(th), WC[1] + r * Math.sin(th), s * (WC[2] + 0.02 + 0.25 + 0.006)); d.rotation.set(0, s > 0 ? 0 : Math.PI, s > 0 ? th - Math.PI / 2 : Math.PI / 2 - th); d.castShadow = false; }
        /* the wheel itself, which rolls */
        const wh = new THREE.Group(); wh.position.set(WC[0], WC[1], s * WC[2]); wh.userData.merge = true; car.add(wh); wheels.push([wh, 0.5]);
        add(wh, tire(0.5, 0.42), M.rub);
        add(wh, new THREE.CylinderGeometry(0.322, 0.322, 0.34, 28, 1, true).rotateX(Math.PI / 2), M.blkD);
        flip(add(wh, new THREE.CircleGeometry(0.322, 28), M.blkD, 0, 0, -s * 0.15), s);
        add(wh, new THREE.CylinderGeometry(0.275, 0.275, 0.02, 32).rotateX(Math.PI / 2), M.met, 0, 0, -s * 0.07);
        for (let k = 0; k < 14; k++) { const a_ = (k / 14) * Math.PI * 2; add(wh, new THREE.CylinderGeometry(0.013, 0.013, 0.026, 6).rotateX(Math.PI / 2), M.blk, 0.215 * Math.cos(a_), 0.215 * Math.sin(a_), -s * 0.07).castShadow = false; }
        for (let k = 0; k < 6; k++) { const a_ = (k * Math.PI) / 3, q = (r, d, z) => [r * Math.cos(a_ - d), r * Math.sin(a_ - d), s * z];
          tube(wh, [q(0.08, 0, 0.08), q(0.19, 0.08, 0.085), q(0.27, 0.32, 0.08), q(0.315, 0.66, 0.07)], 0.027, M.spk);
          tube(wh, [q(0.1, 0.01, 0.106), q(0.19, 0.08, 0.11), q(0.265, 0.32, 0.105), q(0.3, 0.6, 0.097)], 0.008, M.met).castShadow = false; }
        add(wh, new THREE.TorusGeometry(0.33, 0.011, 5, 48), M.cyan, 0, 0, s * 0.165).castShadow = false;
        add(wh, new THREE.CylinderGeometry(0.1, 0.1, 0.1, 20).rotateX(Math.PI / 2), M.yel, 0, 0, s * 0.12);
        add(wh, new THREE.CylinderGeometry(0.076, 0.08, 0.025, 20).rotateX(Math.PI / 2), M.blk, 0, 0, s * 0.18);
        flip(add(wh, new THREE.PlaneGeometry(0.13, 0.13), decal(capTex), 0, 0, s * 0.1935), s).castShadow = false;
        flip(add(wh, new THREE.PlaneGeometry(1.0, 1.0), decal(ringTex), 0, 0, s * 0.214), s).castShadow = false;
      }
      /* the bay doors: yellow, a cyan seam down each, an 05; up inside the floor while the gear is down, flush when it is stowed */
      const xc = -0.5, door = new THREE.Group(); door.position.set(xc, FLOOR(xc - 0.8) + 0.85 - 0.02, 0); door.rotation.z = -Math.atan(0.0887); door.userData.base = door.position.y; main.add(door); named.bayDoor = door;
      const rr = (x0, x1, z0, z1, r) => { const o = []; for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, Math.PI / 2], [x0 + r, z0 + r, Math.PI], [x1 - r, z0 + r, Math.PI * 1.5]]) for (let k = 0; k <= 4; k++) { const a_ = a0 + (k / 4) * (Math.PI / 2); o.push([cx + r * Math.cos(a_), cz + r * Math.sin(a_)]); } return o; };
      for (const s of [-1, 1]) { const z0 = s > 0 ? 0.015 : -0.5, z1 = s > 0 ? 0.5 : -0.015;
        add(door, prism(rr(-0.56, 0.56, z0, z1, 0.08), -0.016, 0.016, 0.008).rotateX(Math.PI / 2), M.yel);
        add(door, new THREE.BoxGeometry(1.0, 0.006, 0.022), M.cyan, 0, -0.018, s * 0.4).castShadow = false;
        const d = add(door, new THREE.PlaneGeometry(0.16, 0.1), decal(ohTex), 0.25, -0.0175, s * 0.22); d.rotation.set(Math.PI / 2, 0, s > 0 ? Math.PI : 0); d.castShadow = false; }
      door.visible = false;
    }
    const nose = new THREE.Group(); nose.position.set(2.65, -0.93, 0); nose.userData.part = 's05legs'; nose.userData.merge = true; G.add(nose);
    if (SKD === 9) { /* a smaller Armoured Sled under the nose: an octagonal spat with a charcoal band round the strut, on a stepped faceted ski with charcoal armour */
      strut(nose, [0, 0.24, 0], [0.06, -0.62, 0], 0.045, M.met, 8); strut(nose, [-0.4, 0, 0], [0.04, -0.34, 0], 0.03, M.blk, 6);
      { const sp = add(nose, lpCyl(0.1, 0.135, 0.62, 8), M.yel, 0.03, -0.22, 0); sp.rotation.z = 0.077; const bd = add(nose, lpCyl(0.139, 0.142, 0.09, 8), M.pad, 0.048, -0.47, 0); bd.rotation.z = 0.077;
        const cy = add(nose, lpCyl(0.137, 0.137, 0.012, 8), M.cyan, 0.044, -0.415, 0); cy.rotation.z = 0.077; }
      add(nose, box(-0.1, 0.16, -0.7, -0.62, -0.07, 0.07, 0.01), M.met); for (const sd of [-1, 1]) add(nose, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10).rotateX(Math.PI / 2), M.blk, 0.03, -0.66, sd * 0.0);
      const PR = [[-0.36, -0.72], [-0.28, -0.82], [0.3, -0.82], [0.42, -0.77], [0.5, -0.68], [0.44, -0.66], [0.36, -0.72], [-0.24, -0.74], [-0.3, -0.7]];
      add(nose, prism(PR, -0.15, 0.15, 0.02), M.met);
      for (const sd of [-1, 1]) add(nose, prism([[-0.22, -0.81], [0.28, -0.81], [0.36, -0.76], [0.2, -0.735], [-0.18, -0.735], [-0.26, -0.77]], sd > 0 ? 0.15 : -0.18, sd > 0 ? 0.18 : -0.15, 0.008), M.pad);
      add(nose, prism([[0.36, -0.72], [0.44, -0.66], [0.5, -0.68], [0.42, -0.765]], -0.155, 0.155, 0.006), M.pad);
      for (const x of [-0.15, 0.15]) add(nose, box(x - 0.08, x + 0.08, -0.825, -0.815, -0.12, 0.12, 0.003), M.rub);
      { const fr = (p, q) => strut(nose, p, q, 0.005, M.blk, 3); for (const sd of [-1, 1]) for (let i = 0; i < PR.length; i++) { const p1 = PR[i], q1 = PR[(i + 1) % PR.length]; fr([p1[0], p1[1], sd * 0.151], [q1[0], q1[1], sd * 0.151]); } } }
    else { strut(nose, [0, 0.24, 0], [0.06, -0.54, 0], 0.055, M.met, 8); strut(nose, [-0.4, 0, 0], [0.04, -0.34, 0], 0.03, M.blk, 6); strut(nose, [0.06, -0.54, -0.2], [0.06, -0.54, 0.2], 0.04, M.met, 8);
      for (const s of [-1, 1]) { const wh = new THREE.Group(); wh.position.set(0.06, -0.54, s * 0.15); nose.add(wh); add(wh, tire(0.28, 0.16), M.rub); add(wh, hub(0.28, 0.16), M.met); add(wh, new THREE.BoxGeometry(0.03, 0.2, 0.01), M.blk, 0, 0, s * 0.07); wheels.push([wh, 0.28]); } }
    /* the nose bay doors: two yellow leaves with a cyan seam and black edge lines under the cockpit floor, shut once the nose wheel is in */
    { const nb = (x) => { const K = [[1.3, -0.6], [3.2, -0.77], [4.05, -0.845]]; for (let i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) { const t = SW.smooth(K[i][0], K[i + 1][0], x) * 0.5 + 0.5 * (x - K[i][0]) / (K[i + 1][0] - K[i][0]); return K[i][1] + (K[i + 1][1] - K[i][1]) * t; } return -0.845; };
      const ND = new THREE.Group(); ND.userData.merge = true; G.add(ND); named.noseDoor = ND; ND.userData.base = 0;
      const x0 = 2.12, x1 = 3.02, y0 = nb(x0) - 0.012, y1 = nb(x1) - 0.012;
      for (const sd of [-1, 1]) { const z0 = sd > 0 ? 0.012 : -0.24, z1 = sd > 0 ? 0.24 : -0.012;
        add(ND, prism([[x0, y0], [x1, y1], [x1, y1 + 0.024], [x0, y0 + 0.024]], z0, z1, 0.006), M.yel);
        keep(add(ND, box(x0 + 0.06, x1 - 0.06, Math.min(y0, y1) - 0.004, Math.min(y0, y1) + 0.002, sd * 0.14 - 0.008, sd * 0.14 + 0.008, 0), M.cyan)).castShadow = false; }
      const fr = (a, c) => strut(ND, a, c, 0.006, M.blk, 4);
      fr([x0, y0 - 0.001, -0.24], [x1, y1 - 0.001, -0.24]); fr([x0, y0 - 0.001, 0.24], [x1, y1 - 0.001, 0.24]); fr([x0, y0 - 0.001, -0.24], [x0, y0 - 0.001, 0.24]); fr([x1, y1 - 0.001, -0.24], [x1, y1 - 0.001, 0.24]);
      ND.visible = false; }

    /* ================= fewer draw calls: merge the fixed meshes of each group by material ================= */
    function merge(grp) {
      const groups = new Map();
      for (const m of grp.children.slice()) { if (!m.isMesh || m.userData.keep || (m.children && m.children.length) || !m.material || m.material.map || m.material.transparent || m.userData.glass) continue; if (!groups.has(m.material)) groups.set(m.material, []); groups.get(m.material).push(m); }
      for (const [mat, list] of groups) {
        if (list.length < 2) continue;
        const P = [], N = [], I = [];
        for (const m of list) { m.updateMatrix(); const g = m.geometry; g.applyMatrix4(m.matrix); const pos = g.attributes.position.array, nor = g.attributes.normal.array, base = P.length / 3;
          for (let i = 0; i < pos.length; i++) { P.push(pos[i]); N.push(nor[i]); }
          const idx = g.index ? g.index.array : null; if (idx) for (let i = 0; i < idx.length; i++) I.push(idx[i] + base); else for (let i = 0; i < pos.length / 3; i++) I.push(i + base);
          grp.remove(m); if (g.dispose) g.dispose(); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
        const mm = new THREE.Mesh(g, mat); mm.castShadow = mm.receiveShadow = true; grp.add(mm);
      }
    }
    for (const g of inner.children) merge(g);
    inner.traverse((g) => { if (g.userData.merge) merge(g); });
    /* part names come from the assembly each mesh ended up in */
    const meshes = [];
    inner.traverse((m) => { if (!m.isMesh) return; let part = null, inCrew = false; for (let q = m; q && q !== inner; q = q.parent) { if (q.userData.crew) inCrew = true; if (!part && q.userData.part) part = q.userData.part; }
      if (inCrew) return; m.userData.part = part || 's05cabin'; meshes.push(m); reg(m, m.material); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => texs.forEach((t) => t.redraw())).catch(() => {});

    /* ================= moving parts ================= */
    let spin = 0, tilt = 0; const lookC = new V3(), crewSkiff = new V3(CREW.x, CREW.y + YOFF, CREW.z);
    let scrT = -1, scrI = 0;
    function update(u) {
      const dt = u.dt || 0, k = SW.clamp(u.cruise || 0, 0, 1), gk = SW.smooth(0, 1, SW.clamp(Math.max(u.gearUp || 0, u.altM === undefined ? 0 : SW.smooth(0.3, 1.2, u.altM)), 0, 1)), /* gear stows in a hover as well as in cruise */ thr = u.thr || 0, ex = SW.clamp(u.ex || 0, 0, 1), e = ex * ex * (3 - 2 * ex);
      for (const a of asms) a.g.position.copy(a.ex).multiplyScalar(e);
      /* the pods lie level on the ground and in cruise, and tilt up to carry the ship in a hover */
      const want = 0.95 * SW.smooth(0.08, 1.1, u.altM === undefined ? 1.9 : u.altM) * (1 - SW.smooth(0, 0.7, k)) * (1 - e);
      tilt = dt > 0 ? tilt + (want - tilt) * (1 - Math.exp(-dt * 2.2)) : want;
      pods.forEach((p, i) => { p.rotation.z = tilt + (u.vecZ || 0) + (i ? 1 : -1) * (u.vecY || 0) * 0.5; });
      spin += dt * (10 + thr * 75); rotors.forEach((r, i) => { r.rotation.x = (i ? -spin : spin) % (Math.PI * 2); }); contra.forEach(([c, r]) => { c.rotation.x = -r.rotation.x * 0.8; });
      blurs.forEach((b) => { b.material.opacity = SW.clamp((thr - 0.2) * 0.6, 0, 0.42); });
      /* winglets pitch a touch with the climb and into turns */
      wingP.forEach((w, i) => { w.rotation.z = SW.clamp((u.vecZ || 0) * 1.5, -0.2, 0.2) + (i ? 1 : -1) * (u.vecY || 0) * 0.6 + 0.05 * k; });
      /* gear: the nose leg folds back, the main legs fold the wheels into the floor; both ride up under load */
      const cp = (u.comp || 0) * (1 - gk);
      wheels.forEach(([w, r]) => { w.rotation.z = -(u.roll || 0) / r; });
      main.position.y = -0.85 + cp;
      /* main gear: swing in flat and lift into the floor (0 .. 0.7), then the bay doors close (0.7 .. 1) */
      { const a = SW.smooth(0, 0.7, gk), dk = SW.smooth(0.7, 1, gk); carriers.forEach(([c, s, y0]) => { c.rotation.x = s * (Math.PI / 2) * a; c.position.y = y0 + 0.85 * a; c.visible = a < 0.995; });
        const D = named.bayDoor; D.visible = gk > 0.55; D.position.y = D.userData.base + 0.12 * (1 - dk); } { const a = SW.smooth(0, 0.75, gk), dk = SW.smooth(0.72, 1, gk), ND = named.noseDoor; nose.rotation.z = -1.45 * a; nose.position.y = -0.93 + cp + 0.36 * a; nose.position.x = 2.65 - 0.08 * a; nose.visible = a < 0.995;
        ND.visible = gk > 0.6; ND.position.y = 0.1 * (1 - dk); }
      const n = u.night || 0, t = u.time || 0, lit = (0.55 + 0.45 * n) * (u.hdr ? 1.6 : 1);
      M.exh.color.setRGB(0.12 + thr * 0.55, 0.4 + thr * 0.95, 0.85 + thr * 1.2).multiplyScalar((0.25 + 0.75 * thr) * (u.hdr ? 2.6 : 1));
      M.navR.color.set(0xFF4A3A).multiplyScalar(lit * 1.3); M.navG.color.set(0x3AFF7A).multiplyScalar(lit * 1.1);
      M.strobe.color.setScalar(((t * 1.1) % 1) < 0.07 ? (u.hdr ? 4.5 : 1.5) : 0.08);
      M.beacon.color.set(0xFF5A2A).multiplyScalar(lit * (0.35 + 0.65 * Math.max(0, Math.sin(t * 4.2))));
      M.lamp.color.set(0xFFF2D0).multiplyScalar((gk < 0.5 ? 1 : 0.15) * (0.5 + 0.9 * n) * (u.hdr ? 2 : 1));
      if (named.pilot && named.pilot.userData.head && !u.reduce) { const H = named.pilot.userData.head; H.rotation.y = Math.sin(t * 0.37) * 0.28 + Math.sin(t * 0.11 + 1) * 0.18 + (u.vecY || 0) * 0.6; H.rotation.z = Math.sin(t * 0.23) * 0.05 - (u.vecZ || 0) * 0.3; }
      if (screens.length && t - scrT > 0.18) { scrT = t; const [tx, kind] = screens[scrI++ % screens.length]; drawScreen(tx.image, kind, null, t); tx.needsUpdate = true; }
      glows.forEach((g) => { g.material.opacity = 0.22 * n; g.visible = n > 0.05; });
      if (crew) { crew.look = u.look ? lookC.copy(u.look).sub(crewSkiff) : null; crew.update(t, u.reduce); if (crew.instruments) crew.instruments({ dt, t, spd: u.spd || 0, alt: u.alt || 0, thr, heat: SW.clamp(0.25 + thr * 0.6, 0, 1), night: n, hdr: u.hdr }); }
    }
    update({ dt: 0, cruise: 0, gearUp: 0, thr: 0.3, altM: 0 });
    /* paint: body colour, accent (fin tips, wheel rims, red cables) and a finish; charcoal and metal stay */
    const FIN = { gloss: [0.4, 0.1], matte: [0.82, 0.0], metallic: [0.32, 0.6], pearl: [0.26, 0.22] };
    function setPaint(p) {
      const a = SW.col(p.a || '#E5A914'), b = SW.col(p.b || '#CC2D1E'), f = FIN[p.finish] || FIN.gloss;
      for (const m of [M.yel, M.yelD]) { m.color.copy(a); m.roughness = f[0]; m.metalness = f[1]; }
      M.yel2.color.copy(a).multiplyScalar(0.86); M.yel2.roughness = Math.min(1, f[0] + 0.05); M.yel2.metalness = f[1];
      M.red.color.copy(b);
    }
    return { group: root, meshes, update, setPaint, groups: named, crewOffset: crewSkiff, crew, yoff: YOFF };
  };
})();
