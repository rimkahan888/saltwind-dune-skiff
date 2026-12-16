/* ship-parts.js: nose, engines, sponsons, wings, landing gear, dorsal fittings */
(function () {
  const SW = window.SW, hull = SW.hull, PAL = SW.PAL, rad = SW.rad, lerp = SW.lerp, T = SW.T, M = SW.M;
  const WHITE = new THREE.Color(1, 1, 1);
  const pl = (arr, v) => { for (let k = 0; k < arr.length - 1; k++) if (v <= arr[k + 1][0]) return lerp(arr[k][1], arr[k + 1][1], (v - arr[k][0]) / (arr[k + 1][0] - arr[k][0])); return arr[arr.length - 1][1]; };

  /* Flat tapered panel in XY (x = chord, y = span), both faces plus rim. */
  SW.panel = function (rear, front, span, t0, t1, colorFn, liv) {
    /* liv: give the faces paint coordinates on the markings sheet (chord across, span up) */
    const LW = (u, v) => [0.02 + u * 0.96, (liv === 'let' ? 0.02 : 0.89) + v * 0.1];
    const us = [0, 0.035, 0.14, 0.3, 0.5, 0.7, 0.86, 0.965, 1], vs = [0, 0.02, 0.06];
    for (let v = 0.13; v < 0.93; v += 0.075) vs.push(v);
    vs.push(0.94, 0.98, 1);
    const nu = us.length, nv = vs.length, P = [], N = [], E = [], C = [], I = [], L = [], bev = SW.skBevel;
    const X = (u, v) => lerp(pl(rear, v), pl(front, v), u);
    for (const side of [1, -1]) {
      const base = P.length / 3;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const u = us[i], v = vs[j], c = colorFn(u, v), ring = Math.min(i, nu - 1 - i, j, nv - 1 - j);
        P.push(X(u, v), v * span, (side * lerp(t0, t1, v) * (bev && ring === 0 ? 0.3 : 1)) / 2); N.push(0, 0, side); C.push(c.r * (bev && ring === 0 ? 0.86 : 1), c.g * (bev && ring === 0 ? 0.86 : 1), c.b * (bev && ring === 0 ? 0.86 : 1));
        E.push(ring === 0 ? 1 : ring === 1 ? 0.45 : 0.05); L.push(...LW(u, v));
      }
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
        const a = base + j * nu + i, b = a + 1, c = a + nu, d = c + 1;
        if (side > 0) I.push(a, b, d, a, d, c); else I.push(a, d, b, a, c, d);
      }
    }
    const loop = [];
    for (let i = 0; i < nu; i++) loop.push([us[i], 0]);
    for (let j = 1; j < nv; j++) loop.push([1, vs[j]]);
    for (let i = nu - 2; i >= 0; i--) loop.push([us[i], 1]);
    for (let j = nv - 2; j >= 1; j--) loop.push([0, vs[j]]);
    for (let k = 0; k < loop.length; k++) {
      const [u0, v0] = loop[k], [u1, v1] = loop[(k + 1) % loop.length];
      const hk = bev ? 0.3 : 1, x0 = X(u0, v0), y0 = v0 * span, x1 = X(u1, v1), y1 = v1 * span, h0 = (lerp(t0, t1, v0) / 2) * hk, h1 = (lerp(t0, t1, v1) / 2) * hk;
      const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = -(x1 - x0) / l, c = colorFn(u0, v0), b = P.length / 3;
      P.push(x0, y0, h0, x0, y0, -h0, x1, y1, h1, x1, y1, -h1);
      for (let q = 0; q < 4; q++) { N.push(nx, ny, 0); C.push(c.r * 0.8, c.g * 0.8, c.b * 0.8); E.push(1); L.push(...(q < 2 ? LW(u0, v0) : LW(u1, v1))); }
      I.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
    const g = SW.geo(P, N, E, I);
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (liv) g.setAttribute('aLiv', new THREE.Float32BufferAttribute(L, 2));
    return bev ? SW.facetGeo(g) : g;
  };
  /* thin bar laid between two points of the XY plane */
  const strip = (B, x0, y0, x1, y1, w, tz, color, z) => B.add(SW.box(Math.hypot(x1 - x0, y1 - y0), w, tz), M((x0 + x1) / 2, (y0 + y1) / 2, z || 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)), color, {});

  /* engine: nozzle exit at local origin facing -X, casing runs toward +X */
  /* heat tint on a nozzle bell: blue at the lip, through purple and straw, back to bronze at the throat */
  const TEMPER = [[0, [0.2, 0.26, 0.62]], [0.3, [0.42, 0.24, 0.46]], [0.62, [0.62, 0.46, 0.2]], [1, [0.2, 0.13, 0.06]]];
  function temper(g) {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const t = SW.clamp(p.getX(i) / 0.55, 0, 1); let k = 0; while (k < TEMPER.length - 2 && t > TEMPER[k + 1][0]) k++;
      const a = TEMPER[k], b = TEMPER[k + 1], f = (t - a[0]) / (b[0] - a[0]);
      for (let q = 0; q < 3; q++) c[i * 3 + q] = lerp(a[1][q], b[1][q], f);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  /* noz: a builder of its own for a nozzle that swivels at the throat (local origin = throat) */
  SW.engine = function (paint, metal, m, r, len, R, noz) {
    const EM = SW.skEngMode || 0, col = R.pick(PAL.cream);
    const nm = noz ? T(-0.6, 0, 0) : m, nb = noz || metal;
    if (!EM) {
      paint.add(SW.lathe([[0.62, r * 0.72], [0.62, r, 1], [0.9, r, 0.2], [0.9, r * 1.07, 1], [1.06, r * 1.07, 1], [1.06, r, 0.2], [len - 0.2, r, 1], [len, r * 0.8, 1], [len, 0]], 22), m, col, {});
      nb.add(temper(SW.lathe([[0, r * 0.9, 1], [0.55, r * 0.6, 0.2], [0.55, r * 0.8, 1], [0.66, r * 0.8, 1], [0.66, 0]], 22)), nm, WHITE, {});
      nb.add(SW.lathe([[0.12, r * 0.86, 1], [0.12, r * 0.95, 1], [0.2, r * 0.95, 1], [0.2, r * 0.8]], 22), nm, PAL.brass, {});
      nb.add(SW.lathe([[0.5, 0], [0.5, r * 0.5], [0, r * 0.8, 0.5], [0, r * 0.9, 1]], 22), nm, PAL.dark, { edge: 0.1 });
      if (noz) metal.add(SW.lathe([[0.5, 0], [0.5, r * 0.7, 1], [0.64, r * 0.82, 1], [0.64, 0]], 18), m, PAL.gun, {});
      return;
    }
    /* refit engines: a faceted casing with a chamfered flange (1 petal nozzle, 2 collared bell in an armoured
       housing, 3 mixer can with cooling fins, a saw-tooth lip, a lobed mixer and a centre plug) */
    const NS = EM === 3 ? 8 : 10, rot = new THREE.Matrix4().makeRotationX(Math.PI / NS), mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
    const mr = mul(m, rot), nmr = mul(nm, rot), F = (g) => SW.facetGeo(g), ring = (x0, x1, r0, r1) => [[x0, r0, 1], [x0, r1, 1], [x1, r1, 1], [x1, r0, 1], [x0, r0, 1]];
    paint.add(F(SW.lathe([[0.62, r * 0.72], [0.62, r, 1], [0.84, r, 0.2], [0.91, r * 1.09, 1], [1.05, r * 1.09, 1], [1.12, r, 0.2], [len - 0.28, r, 1], [len, r * 0.76, 1], [len, 0]], NS)), mr, col, {});
    if (noz) metal.add(F(SW.lathe([[0.5, 0], [0.5, r * 0.7, 1], [0.64, r * 0.84, 1], [0.64, 0]], NS)), mr, PAL.gun, {});
    if (EM === 1) {
      /* petal nozzle: twelve overlapping charcoal flaps round a hot liner, a brass ring at the throat */
      nb.add(temper(SW.lathe([[0.58, 0], [0.58, r * 0.62, 0.2], [0.02, r * 0.8, 1]], 16)), nm, WHITE, {});
      const n = 12, w = ((2 * Math.PI * r * 0.93) / n) * 1.16, tilt = Math.atan2(-0.2 * r, 0.62);
      for (let i = 0; i < n; i++) nb.add(SW.box(0.62, 0.03, w), mul(nm, mul(new THREE.Matrix4().makeRotationX((i / n) * Math.PI * 2), M(0.31, r * 0.92 + (i % 2 ? 0.02 : 0), 0, 0, 0, tilt))), i % 2 ? PAL.char[2] : PAL.gun, { edge: 0.8 });
      nb.add(F(SW.lathe(ring(0.58, 0.7, r * 0.8, r * 0.98), NS)), nmr, PAL.brass, {});
      nb.add(SW.lathe([[0.5, 0], [0.5, r * 0.45], [0.02, r * 0.75, 0.5], [0.02, r * 0.8, 1]], 16), nm, PAL.dark, { edge: 0.1 });
    } else if (EM === 2) {
      /* collared bell: the old tempered bell with an angled charcoal collar and a red ring at the lip */
      nb.add(temper(SW.lathe([[0, r * 0.9, 1], [0.55, r * 0.6, 0.2], [0.55, r * 0.8, 1], [0.66, r * 0.8, 1], [0.66, 0]], 20)), nm, WHITE, {});
      nb.add(F(SW.lathe([[-0.03, r * 0.88, 1], [-0.03, r * 0.98, 1], [0.04, r * 1.05, 1], [0.2, r * 1.05, 1], [0.26, r * 0.9, 1]], NS)), nmr, PAL.char[0], {});
      nb.add(F(SW.lathe(ring(0.2, 0.25, r * 0.95, r * 1.055), NS)), nmr, PAL.red[0], {});
      nb.add(SW.lathe([[0.5, 0], [0.5, r * 0.5], [0, r * 0.8, 0.5], [0, r * 0.9, 1]], 20), nm, PAL.dark, { edge: 0.1 });
    } else {
      /* mixer can: a straight hot sleeve, saw-tooth lip, eight mixer lobes and a pointed plug */
      nb.add(temper(SW.lathe([[0.6, 0], [0.6, r * 0.86, 0.2], [0, r * 0.9, 1]], 16)), nm, WHITE, {});
      nb.add(F(SW.lathe(ring(0.02, 0.62, r * 0.9, r * 0.97), NS)), nmr, PAL.gun, {});
      { const tn = 16, ts = (2 * Math.PI * r * 0.94) / tn / 1.41; for (let i = 0; i < tn; i++) nb.add(SW.box(ts, 0.035, ts), mul(nm, mul(new THREE.Matrix4().makeRotationX((i / tn) * Math.PI * 2), M(0.0, r * 0.94, 0, 0, Math.PI / 4, 0))), PAL.gun, { edge: 0.9 }); }
      for (let i = 0; i < 8; i++) nb.add(SW.box(0.34, r * 0.46, 0.045), mul(nm, mul(new THREE.Matrix4().makeRotationX((i / 8) * Math.PI * 2), T(0.3, r * 0.5, 0))), PAL.dark, {});
      nb.add(F(SW.lathe([[-0.16, 0], [-0.16, 0.02], [0.08, r * 0.3, 1], [0.45, r * 0.3, 1], [0.45, 0]], 8)), nmr, PAL.gun, {});
      const cx = (f) => 1.12 + (len - 1.4) * f;
      for (const f of [0.08, 0.2, 0.32]) paint.add(F(SW.lathe(ring(cx(f), cx(f) + 0.05, r * 0.98, r * 1.13), NS)), mr, PAL.char[0], {});
      paint.add(F(SW.lathe(ring(cx(0.5), cx(0.5) + 0.16, r * 0.99, r * 1.015), NS)), mr, PAL.red[0], {});
    }
  };

  /* a convex outline in XY (anticlockwise) pushed out along Z from z0 to z1, flat-faceted */
  const ext = (pts, z0, z1) => {
    if (z0 > z1) [z0, z1] = [z1, z0];
    const P = [], N = [], I = [], n = pts.length, quad = (a, b, c, d) => { const k = P.length / 3, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; P.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) N.push(dy / l, -dx / l, 0); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 1; i < n - 1; i++) { const k = P.length / 3; P.push(pts[0][0], pts[0][1], z1, pts[i][0], pts[i][1], z1, pts[i + 1][0], pts[i + 1][1], z1); N.push(0, 0, 1, 0, 0, 1, 0, 0, 1); I.push(k, k + 1, k + 2);
      const j = P.length / 3; P.push(pts[0][0], pts[0][1], z0, pts[i + 1][0], pts[i + 1][1], z0, pts[i][0], pts[i][1], z0); N.push(0, 0, -1, 0, 0, -1, 0, 0, -1); I.push(j, j + 1, j + 2); }
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]); }
    return SW.facetGeo(SW.geo(P, N, null, I));
  };
  SW.footExt = ext;

  SW.foot = function (paint, metal, m, R) {
    const mm = (a) => new THREE.Matrix4().multiplyMatrices(m, a), FM = SW.skFootMode || 0;
    if (FM) {
      const up = new THREE.Matrix4().makeRotationZ(Math.PI / 2), F = (g) => SW.facetGeo(g), C = PAL.char, RED = PAL.red[0];
      /* the faceted spat over the leg: eight-sided, charcoal, a red band */
      const spat = (y0, y1, r, col) => { paint.add(F(SW.lathe([[y0, r * 0.82, 1], [y0 + 0.06, r, 1], [y1 - 0.08, r, 1], [y1, r * 0.75, 1], [y1, 0]], 8)), mm(up.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 8))), col, {});
        paint.add(F(SW.lathe([[y0 + 0.14, r * 0.99, 1], [y0 + 0.14, r * 1.02, 1], [y0 + 0.2, r * 1.02, 1], [y0 + 0.2, r * 0.99, 1]], 8)), mm(up.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 8))), RED, {}); };
      metal.add(SW.lathe([[-0.26, 0], [-0.26, 0.17, 1], [0.26, 0.17, 1], [0.26, 0]], 8), m, PAL.gun, {});
      if (FM === 1) {
        /* Chamfer Pad: a stretched octagonal pad with a bevelled top and a red lip, a spat and four angled braces */
        spat(-0.42, 0.04, 0.27, C[0]);
        const pad = (y0, y1, r, k, col) => paint.add(F(SW.lathe([[y0, 0], [y0, r, 1], [y1 - (y1 - y0) * 0.4, r, 1], [y1, r * k, 1], [y1, 0]], 8)), mm(T(0, 0, 0).multiply(new THREE.Matrix4().makeScale(1.45, 1, 1)).multiply(up).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 8))), col, {});
        pad(-0.575, -0.45, 0.5, 0.84, C[2]); pad(-0.47, -0.4, 0.4, 0.8, PAL.cream[1]);
        paint.add(F(SW.lathe([[-0.585, 0], [-0.585, 0.52, 1], [-0.55, 0.53, 1], [-0.55, 0]], 8)), mm(new THREE.Matrix4().makeScale(1.45, 1, 1).multiply(up).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 8))), RED, {});
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) metal.add(SW.box(0.5, 0.07, 0.07), mm(M(sx * 0.3, -0.3, sz * 0.2, sz * 0.5, 0, -sx * 0.55)), C[3], {});
      } else if (FM === 2) {
        /* Armoured Sled: a spat on a bevelled ski with an upswept toe and heel, charcoal side armour, red toe guard, rubber pads */
        spat(-0.4, 0.04, 0.26, C[0]);
        const ski = [[-0.98, -0.47], [-0.82, -0.575], [0.78, -0.575], [1.02, -0.43], [0.92, -0.38], [-0.86, -0.41]];
        paint.add(ext(ski, -0.3, 0.3), m, PAL.cream[1], {});
        for (const z of [-1, 1]) paint.add(ext([[-0.8, -0.56], [0.74, -0.56], [0.86, -0.47], [0.6, -0.4], [-0.62, -0.4], [-0.86, -0.47]], z * 0.3, z * 0.36), m, C[2], {});
        paint.add(ext([[0.8, -0.56], [1.05, -0.425], [0.95, -0.37], [0.8, -0.42]], -0.31, 0.31), m, RED, {});
        for (const x of [-0.5, 0, 0.5]) metal.add(SW.box(0.3, 0.025, 0.5), mm(T(x, -0.588, 0)), PAL.dark, { edge: 0.1 });
        for (const sx of [-1, 1]) metal.add(SW.box(0.62, 0.08, 0.08), mm(M(sx * 0.3, -0.3, 0, 0, 0, -sx * 0.62)), C[3], {});
      } else {
        /* Talon: a faceted knuckle with two toes forward and one back, charcoal with red tips and rubber soles */
        spat(-0.3, 0.04, 0.24, C[0]);
        paint.add(F(SW.lathe([[-0.2, 0], [-0.2, 0.16, 1], [0.0, 0.26, 1], [0.2, 0.16, 1], [0.2, 0]], 8)), mm(T(0, -0.36, 0)), C[2], {});
        const toe = (yaw, L) => { const r = mm(new THREE.Matrix4().makeRotationY(yaw));
          paint.add(ext([[0.0, -0.46], [L * 0.75, -0.575], [L, -0.56], [L * 0.95, -0.5], [0.05, -0.26]], -0.13, 0.13), r, C[0], {});
          paint.add(ext([[L * 0.75, -0.575], [L, -0.56], [L * 1.06, -0.52], [L * 0.95, -0.49], [L * 0.75, -0.53]], -0.135, 0.135), r, RED, {});
          metal.add(SW.box(L * 0.6, 0.025, 0.22), new THREE.Matrix4().multiplyMatrices(r, T(L * 0.55, -0.585, 0)), PAL.dark, { edge: 0.1 }); };
        toe(0.42, 0.95); toe(-0.42, 0.95); toe(Math.PI, 0.72);
      }
      return;
    }
    metal.add(SW.lathe([[-0.26, 0], [-0.26, 0.19, 1], [0.26, 0.19, 1], [0.26, 0]], 12), m, PAL.bronze, {});
    paint.add(SW.box(0.36, 0.3, 0.32), mm(T(0, -0.2, 0)), PAL.cream[0], {});
    paint.add(SW.box(0.82, 0.13, 0.56), mm(T(0, -0.3, 0)), PAL.cream[2], {});
    paint.add(SW.box(1.22, 0.14, 0.8), mm(T(0, -0.42, 0)), PAL.cream[1], {});
    metal.add(SW.box(1.34, 0.09, 0.92), mm(T(0, -0.53, 0)), PAL.gun, {});
    for (const sx of [-1, 1]) metal.add(SW.tube([[sx * 0.1, -0.05, 0.2], [sx * 0.3, -0.2, 0.3], [sx * 0.48, -0.36, 0.3]], 0.035, 5), m, PAL.brass, {});
  };
  SW.GROUND = -3.475;

  function wing(side, R) {
    const paint = new SW.Builder(), metal = new SW.Builder();
    const rear = [[0, -4.5], [0.05, -4.5], [0.09, -4.2], [0.96, -2.46], [1, -2.28]], front = [[0, -0.3], [0.1, -0.3], [0.14, -0.55], [0.96, -1.22], [1, -1.42]], span = 6.7;
    const reds = PAL.red, cream = PAL.cream[2];
    /* refit wings: the panel joints run at an angle across the chord, and the chord split leans with them */
    const AW = SW.skBevel, sl = (u) => (AW ? (u - 0.5) * 0.6 : 0);
    const cf = (u, v) => (v > 0.955 && u > 0.2 ? cream : u > 0.955 && v > 0.14 ? PAL.cream[3] : v < 0.05 ? PAL.cream[1] : reds[(Math.floor(v * 3.1 + sl(u)) + (u > 0.52 + (AW ? (v - 0.5) * 0.25 : 0) ? 1 : 0) + 3) % 3]);
    paint.add(SW.panel(rear, front, span, 0.2, 0.09, cf, true), null, WHITE, {});
    const X = (u, v) => lerp(pl(rear, v), pl(front, v), u), tz = (v) => lerp(0.2, 0.09, v) + 0.014;
    if (AW) for (const k of [1, 2]) { const va = (k - sl(0.01)) / 3.1, vb = (k - sl(0.99)) / 3.1; strip(metal, X(0.01, va), va * span, X(0.99, vb), vb * span, 0.035, tz((va + vb) / 2), PAL.dark); }
    else for (const v of [0.34, 0.66]) strip(metal, X(0.01, v), v * span, X(0.99, v), v * span, 0.035, tz(v), PAL.dark);
    strip(metal, X(0.52, 0.34), 0.34 * span, X(0.52, 0.94), 0.94 * span, 0.03, tz(0.6), PAL.dark);
    strip(metal, X(0.3, 0.06), 0.06 * span, X(0.3, 0.34), 0.34 * span, 0.03, tz(0.2), PAL.dark);
    for (const fz of [1, -1]) {
      for (const v of [0.26, 0.47, 0.68]) for (const [r0, r1] of [[0.04, 0.085], [0.13, 0.17], [0.215, 0.25]]) {
        const sc = 1 - v * 0.35;
        paint.add(new THREE.RingGeometry(r0 * sc, r1 * sc, 26), M(X(0.7, v), v * span, fz * (tz(v) / 2 + 0.002), 0, fz > 0 ? 0 : Math.PI, 0), PAL.white, { edge: 0.75 });
      }
      paint.add(SW.box(1.5, 0.6, 0.035), M(-3.2, 0.78, fz * 0.105, 0, 0, 0), PAL.cream[R() < 0.5 ? 0 : 3], {});
      paint.add(SW.box(0.5, 0.9, 0.03), M(X(0.2, 0.5), 0.5 * span, fz * 0.08, 0, 0, -0.38), reds[1], {});
      metal.add(SW.box(0.07, 1.25, 0.07), M(-1.5, 0.75, fz * 0.14, 0, 0, 0.1), PAL.brass, {});
      metal.add(SW.box(0.07, 1.0, 0.07), M(-2.4, 0.6, fz * 0.14, 0, 0, 0.25), PAL.bronze, {});
    }
    paint.add(SW.box(3.5, 0.42, 0.36), T(-2.45, 0.12, 0), PAL.cream[0], {});
    metal.add(SW.lathe([[-4.3, 0], [-4.3, 0.16, 1], [-0.55, 0.16, 1], [-0.55, 0]], 12), T(0, -0.1, 0), PAL.bronze, {});
    for (const x of [-4.0, -2.95, -1.9, -0.85]) metal.add(SW.lathe([[-0.15, 0], [-0.15, 0.25, 1], [0.15, 0.25, 1], [0.15, 0]], 12), T(x, -0.1, 0), PAL.brass, {});
    /* flap hinged along the rear edge */
    const fx0 = X(0, 0.13), fy0 = 0.13 * span, fx1 = X(0, 0.5), fy1 = 0.5 * span, fl = Math.hypot(fx1 - fx0, fy1 - fy0);
    const fp = new SW.Builder(), fm = new SW.Builder();
    fp.add(SW.box(fl, 0.52, 0.07), T(fl / 2, 0.29, 0), reds[2], {});
    fp.add(SW.box(fl * 0.3, 0.2, 0.085), T(fl * 0.5, 0.42, 0), PAL.cream[0], {});
    fm.add(SW.lathe([[0, 0], [0, 0.05, 1], [fl, 0.05, 1], [fl, 0]], 8), null, PAL.brass, {});
    return { paint, metal, flap: { paint: fp, metal: fm, pos: [fx0, fy0], ang: Math.atan2(fy1 - fy0, fx1 - fx0) } };
  }

  function winglet(side, R) {
    const paint = new SW.Builder(), metal = new SW.Builder(), span = 2.5;
    const rear = [[0, -4.75], [0.1, -4.75], [1, -2.85]], front = [[0, 0.35], [0.12, 0.2], [0.3, -0.55], [1, -1.75]];
    const AW = SW.skBevel, cf = (u, v) => (v > 0.9 ? PAL.cream[1] : u < 0.04 ? PAL.cream[3] : PAL.red[(Math.floor(u * 2.6 + (AW ? v * 0.7 : 0)) + Math.floor(v * 2.2 - (AW ? u * 0.5 : 0) + (AW ? 0.5 : 0))) % 3]);
    paint.add(SW.panel(rear, front, span, 0.24, 0.16, cf, 'let'), null, WHITE, {});
    const X = (u, v) => lerp(pl(rear, v), pl(front, v), u);
    strip(metal, X(0.01, 0.45), 0.45 * span, X(0.99, 0.45), 0.45 * span, 0.035, 0.22, PAL.dark);
    strip(metal, X(0.5, 0.02), 0.05, X(0.5, 0.9), 0.9 * span, 0.03, 0.2, PAL.dark);
    for (const fz of [1, -1]) {
      paint.add(SW.box(1.5, 0.5, 0.04), M(-3.0, 0.5, fz * 0.12, 0, 0, 0.05), PAL.red[2], {});
      for (let i = 0; i < 5; i++) metal.add(SW.box(R.range(0.3, 0.7), R.range(0.12, 0.3), 0.12), T(R.range(-3.9, -0.6), R.range(0.15, 0.55), fz * 0.15), R.pick(PAL.metals), {});
      metal.add(SW.tube([[-3.8, 0.2, fz * 0.17], [-3.0, 0.9, fz * 0.16], [-2.5, 1.9, fz * 0.14]], 0.045, 5), null, PAL.brass, {});
      metal.add(SW.tube([[-0.6, 0.2, fz * 0.17], [-1.5, 1.0, fz * 0.16], [-2.1, 2.0, fz * 0.14]], 0.045, 5), null, PAL.bronze, {});
    }
    metal.add(SW.lathe([[-4.6, 0], [-4.6, 0.15, 1], [0.2, 0.15, 1], [0.2, 0]], 10), null, PAL.bronze, {});
    return { paint, metal, tip: new THREE.Vector3(-2.3, span, 0) };
  }

  SW.buildParts = function (paint, metal, R) {
    const out = { glows: [], engines: [] };
    /* nose collar and canopy seat */
    const CF = SW.skCfg(), FC = CF.canopy, NS = 10;
    const collar = SW.lathe([[4.28, 1.44], [4.28, 1.68, 1], [4.33, 1.68, 0.1], [4.5, 1.68, 0.1], [4.56, 1.68, 0.7], [4.64, 1.63, 0.05], [4.96, 1.42, 0.05], [5.04, 1.37, 1], [5.04, 1.22, 1], [4.9, 1.19, 0.3]], FC ? NS : 40);
    paint.add(FC ? SW.facetGeo(collar) : collar, FC ? new THREE.Matrix4().makeRotationX(Math.PI / NS) : null, PAL.red[0], {});
    if (FC) { /* faceted collar: a dark seam on every facet edge */
      for (let i = 0; i < NS; i++) metal.add(SW.box(0.62, 0.05, 0.05), new THREE.Matrix4().makeRotationX((i / NS) * Math.PI * 2 + Math.PI / NS).multiply(M(4.8, 1.545, 0, 0, 0, -0.573)), PAL.dark, {});
    } else for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      metal.add(SW.box(0.6, 0.05, 0.045), new THREE.Matrix4().makeRotationX(a).multiply(M(4.8, 1.535, 0, 0, 0, -0.573)), PAL.dark, {});
    }
    /* the wall behind the cockpit is built in interior.js */
    metal.add(SW.box(0.5, 0.36, 1.5), T(5.0, -0.5, 0), PAL.gun, {});
    for (const z of [-0.45, 0.45]) { metal.add(SW.box(0.16, 0.8, 0.5), T(4.95, 0.05, z), PAL.rustm, {}); metal.add(SW.box(0.2, 0.26, 0.34), T(4.95, 0.56, z), PAL.gun, {}); }
    if (FC) {
      /* faceted canopy: ten flat panes per ring in four rings, a gunmetal frame on every pane edge */
      const NR = 4, TH = Math.PI * 0.56, Rr = 1.2, pt = (r, i) => { const th = (r / NR) * TH, a = (i / NS) * Math.PI * 2 + Math.PI / NS; return [4.72 + Rr * Math.cos(th), Rr * Math.sin(th) * Math.cos(a), Rr * Math.sin(th) * Math.sin(a)]; };
      const P = [], N = [], I = [];
      for (let r = 0; r < NR; r++) for (let i = 0; i < NS; i++) {
        const q = r === 0 ? [pt(0, 0), pt(1, i + 1), pt(1, i)] : [pt(r, i), pt(r, i + 1), pt(r + 1, i + 1), pt(r + 1, i)];
        const tris = q.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]];
        for (const t of tris) { const [A, B, C] = t.map((k) => q[k]); const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
          let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const c = [(A[0] + B[0] + C[0]) / 3 - 4.72, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
          const flip = n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0, l = Math.hypot(...n) * (flip ? -1 : 1); n = n.map((x) => x / l);
          for (const V of flip ? [A, C, B] : [A, B, C]) { I.push(P.length / 3); P.push(...V); N.push(...n); } }
      }
      out.dome = SW.geo(P, N, null, I);
      const bar = (a, b, w) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0, 1, 0.01));
        m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); metal.add(SW.box(w, w, L + w), m, PAL.gun, { edge: 0.5 }); };
      const sc = 1.012, ps = (r, i) => pt(r, i).map((x, k) => (k === 0 ? 4.72 + (x - 4.72) * sc : x * sc));
      for (let r = 1; r <= NR; r++) for (let i = 0; i < NS; i++) bar(ps(r, i), ps(r, i + 1), r === NR ? 0.07 : 0.05);
      for (let r = 0; r < NR; r++) for (let i = 0; i < NS; i++) if (r > 0 || i % 2 === 0) bar(ps(r, r === 0 ? 0 : i), ps(r + 1, i), 0.05);
    } else {
    out.dome = new THREE.SphereGeometry(1.2, 48, 22, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateZ(-Math.PI / 2).translate(4.72, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, pts = [];
      for (let t = 0.02; t <= 1.5; t += 0.185) pts.push([4.72 + 1.205 * Math.cos(t), 1.205 * Math.sin(t) * Math.cos(a), 1.205 * Math.sin(t) * Math.sin(a)]);
      metal.add(SW.tube(pts, 0.022, 5), null, PAL.bronze, {});
    }
    for (const t of [0.52, 1.05]) metal.add(new THREE.TorusGeometry(1.205 * Math.sin(t), 0.022, 5, 40), M(4.72 + 1.205 * Math.cos(t), 0, 0, 0, Math.PI / 2, 0), PAL.bronze, {});
    }
    metal.add(SW.lathe([[5.86, 0.12, 1], [5.94, 0.07, 1], [5.94, 0]], 10), null, PAL.brass, {});

    /* rear engine cluster */
    const E = [[-6.25, 0.15, 0, 0.8, 2.6], [-6.05, 0.15, -1.42, 0.68, 2.3], [-6.05, 0.15, 1.42, 0.68, 2.3], [-5.5, 1.2, -0.74, 0.42, 1.6], [-5.5, 1.2, 0.74, 0.42, 1.6], [-5.45, -0.92, -0.78, 0.4, 1.5], [-5.45, -0.92, 0.78, 0.4, 1.5]];
    E.forEach(([x, y, z, r, len], i) => { const noz = i < 3 ? new SW.Builder() : null; SW.engine(paint, metal, T(x, y, z), r, len, R, noz); out.engines.push({ x, y, z, r, noz }); });
    for (const z of [-0.72, 0.72]) metal.add(SW.box(0.5, 1.5, 0.22), T(-4.75, 0.15, z), PAL.gun, {});
    if (SW.skEngMode === 2) {
      /* armoured housing: a stepped, eight-sided charcoal shroud round the main cluster, with a red lip and a dark back plate */
      const HM = new THREE.Matrix4().multiplyMatrices(T(0, 0.15, 0), new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().makeScale(1, 0.8, 1), new THREE.Matrix4().makeRotationX(Math.PI / 8)));
      const out = [[-4.35, 2.05], [-4.5, 2.5, 1], [-5.1, 2.5, 1], [-5.18, 2.34, 1], [-5.92, 2.34, 1], [-6.0, 2.16, 1]];
      paint.add(SW.facetGeo(SW.lathe(out, 8)), HM, PAL.char[0], {});
      paint.add(SW.facetGeo(SW.lathe(out.map(([x, rr, e]) => [x, rr - 0.07, e]).reverse(), 8)), HM, PAL.char[3], {});
      paint.add(SW.facetGeo(SW.lathe([[-6.0, 2.09, 1], [-6.03, 2.22, 1], [-5.97, 2.22, 1]], 8)), HM, PAL.red[0], {});
      metal.add(SW.lathe([[-5.3, 0], [-5.3, 2.3]], 8), HM, PAL.dark, { edge: 0 });
      for (let i = 0; i < 8; i++) metal.add(SW.box(0.6, 0.06, 0.06), new THREE.Matrix4().multiplyMatrices(HM, new THREE.Matrix4().makeRotationX((i / 8) * Math.PI * 2 + Math.PI / 8)).multiply(T(-5.5, 2.37, 0)), PAL.dark, {});
    }
    metal.add(SW.box(0.4, 0.22, 3.6), T(-4.8, 0.7, 0), PAL.rustm, {});
    metal.add(SW.box(0.4, 0.22, 3.6), T(-4.8, -0.45, 0), PAL.bronze, {});

    /* sponsons: side beams carrying pods, wings and winglets */
    for (const s of [1, -1]) {
      paint.add(SW.box(5.9, 0.8, 0.62), T(-2.05, -0.45, 3.25 * s), CF.tone ? PAL.char[1] : PAL.cream[1], {});
      paint.add(SW.box(6.7, 0.13, 0.86), T(-2.0, 0.0, 3.31 * s), PAL.red[1], {});
      paint.add(SW.box(1.2, 0.2, 0.7), T(-3.6, -0.92, 3.25 * s), CF.tone ? PAL.char[3] : PAL.cream[3], {});
      for (const x of [-3.9, -2.2, -0.5]) metal.add(SW.box(0.4, 0.32, 1.0), T(x, -0.42, 2.8 * s), PAL.gun, {});
      SW.engine(paint, metal, M(1.42, -0.16, 3.3 * s, 0, Math.PI, 0), 0.3, 1.5, R);
      SW.engine(paint, metal, M(1.3, -0.8, 3.27 * s, 0, Math.PI, 0), 0.27, 1.4, R);
      SW.engine(paint, metal, T(-5.75, -0.45, 3.25 * s), 0.4, 1.3, R);
      out.engines.push({ x: -5.75, y: -0.45, z: 3.25 * s, r: 0.4 });
      for (let i = 0; i < 6; i++) {
        const l = R.range(0.3, 0.8), h = R.range(0.15, 0.4);
        (R() < 0.5 ? paint : metal).add(SW.box(l, h, 0.1), T(R.range(-4.6, -0.2), R.range(-0.7, -0.25), 3.59 * s), R() < 0.5 ? R.pick(PAL.cream) : R.pick(PAL.metals), {});
      }
      metal.add(SW.tube([[-4.4, -0.2, 2.87 * s], [-3.0, -0.12, 2.89 * s], [-1.4, -0.16, 2.91 * s], [0.2, -0.22, 2.83 * s]], 0.06, 6), null, PAL.brass, {});
      /* forward-facing lamps and flank sensors */
      const lp = hull.pt(3.05, s > 0 ? rad(58) : rad(122), 0.24);
      metal.add(SW.lathe([[-0.4, 0], [-0.4, 0.15, 1], [0.1, 0.2, 1], [0.17, 0.2, 1], [0.17, 0.14], [0.1, 0.1], [0.1, 0]], 14), T(lp.x, lp.y, lp.z), PAL.bronze, {});
      for (const d of [4, -24]) {
        const th = s > 0 ? rad(d) : Math.PI - rad(d);
        metal.add(SW.lathe([[0, 0], [0, 0.17, 1], [0.14, 0.17, 1], [0.14, 0.1], [0.22, 0.1, 1], [0.22, 0]], 12), hull.frame(4.02, th, 0.1).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), PAL.brass, {});
      }
      /* blue triangle roundel on its own raised plate */
      const t0 = s > 0 ? rad(14) : Math.PI - rad(33), t1 = s > 0 ? rad(33) : Math.PI - rad(14);
      SW.plate(paint, { t0, t1, xa0: 3.2, xa1: 3.85, xb0: 3.2, xb1: 3.85 }, 0.15, 0.05, PAL.cream[2], 2.2);
      const ef = hull.frame(3.52, (t0 + t1) / 2, 0.208);
      const rx = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      paint.add(new THREE.CircleGeometry(0.2, 24), ef.clone().multiply(rx), PAL.white, { edge: 0.7 });
      paint.add(new THREE.CircleGeometry(0.15, 3), hull.frame(3.52, (t0 + t1) / 2, 0.214).multiply(rx), PAL.blue, { edge: 0.6 });
    }

    /* dorsal fittings */
    for (let x = -3.9; x < 2.5; x += R.range(0.62, 0.95)) {
      const l = R.range(0.45, 0.7), h = R.range(0.16, 0.42), w = R.range(0.5, 1.15);
      (R() < 0.75 ? paint : metal).add(SW.box(l, h, w), hull.frame(x, rad(90), x > -3.9 && x < 0.6 ? 0.95 : x < 1.9 ? 0.62 : 0.12).multiply(T(0, h / 2, 0)), R() < 0.75 ? R.pick(PAL.cream) : PAL.gun, { liv: [x, rad(90)] });
    }
    const vf = hull.frame(3.0, rad(90), 0.14);
    paint.add(SW.box(0.75, 0.2, 0.9), vf.clone().multiply(T(0, 0.1, 0)), PAL.cream[3], {});
    for (let i = 0; i < 5; i++) metal.add(SW.box(0.05, 0.05, 0.74), vf.clone().multiply(T(-0.26 + i * 0.13, 0.215, 0)), PAL.dark, {});
    for (const z of [-0.8, 0.8]) {
      const pf = hull.pt(1.7, rad(90) - z * 0.36, 0.3);
      paint.add(SW.lathe([[-0.55, 0], [-0.55, 0.2, 1], [-0.3, 0.3, 0.3], [0.25, 0.3, 0.3], [0.45, 0.22, 1], [0.45, 0]], 14, true), T(pf.x, pf.y, pf.z), PAL.cream[4], {});
      metal.add(SW.lathe([[0.45, 0.17, 1], [0.52, 0.17, 1], [0.52, 0]], 14), T(pf.x, pf.y, pf.z), PAL.bronze, {});
    }
    const af = hull.frame(-0.7, rad(90), 0.1), up = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
    metal.add(SW.lathe([[0, 0], [0, 0.11, 1], [0.5, 0.09, 1], [0.5, 0.05], [1.7, 0.045], [1.7, 0.07, 1], [1.82, 0.07, 1], [1.82, 0.03], [2.5, 0.025], [2.5, 0]], 8), af.clone().multiply(up), PAL.bronze, {});
    metal.add(SW.lathe([[0, 0], [0, 0.06, 1], [0.9, 0.04, 1], [0.9, 0]], 6), af.clone().multiply(T(-0.45, 0, 0.2)).multiply(up), PAL.gun, {});
    paint.add(SW.box(0.6, 0.3, 0.6), af.clone().multiply(T(0, 0.1, 0)), PAL.cream[0], {});
    return out;
  };

  SW.buildMoving = function (R) {
    const w = { L: wing(1, R), R: wing(-1, R), l: winglet(1, R), r: winglet(-1, R) };
    const foot = () => { const p = new SW.Builder(), m = new SW.Builder(); SW.foot(p, m, new THREE.Matrix4(), R); return { paint: p, metal: m }; };
    const gp = new SW.Builder(), gm = new SW.Builder(), dn = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
    if (SW.skFootMode) gp.add(SW.facetGeo(SW.lathe([[0, 0], [0, 0.17, 1], [0.08, 0.21, 1], [0.72, 0.21, 1], [0.8, 0.17, 1], [0.8, 0]], 8)), dn, PAL.char[0], {});
    else gp.add(SW.lathe([[0, 0], [0, 0.18, 1], [0.8, 0.18, 1], [0.8, 0]], 12), dn, PAL.cream[1], {});
    gm.add(SW.lathe([[0.7, 0.1, 0.3], [1.42, 0.1, 0.3]], 10), dn, PAL.brass, {});
    gm.add(SW.box(0.5, 0.3, 0.5), null, PAL.gun, {});
    strip(gm, -0.75, -0.1, -0.05, -1.05, 0.08, 0.08, PAL.bronze, 0.14);
    strip(gm, -0.75, -0.1, -0.05, -1.05, 0.08, 0.08, PAL.bronze, -0.14);
    /* the foot itself is added in app.js on a slide of its own, so the leg can compress */
    return { wings: w, foot, gear: { paint: gp, metal: gm } };
  };

  /* the full ship, in the same random order the scene has always used */
  SW.buildShip = function (progress) {
    const R = SW.rng(20261111), paint = new SW.Builder(), metal = new SW.Builder(), step = progress || function () {};
    const CF = SW.skCfg(); SW.skFootMode = SW.skFoot !== undefined ? SW.skFoot : CF.foot; SW.skFacetMode = CF.facet; SW.skBevel = CF.wing; SW.skEngMode = SW.skEng !== undefined ? SW.skEng : CF.eng;
    step('hull'); SW.buildHull(paint, metal, R);
    step('parts'); const parts = SW.buildParts(paint, metal, R);
    step('moving'); const mov = SW.buildMoving(R);
    return { paint, metal, parts, mov };
  };
})();
