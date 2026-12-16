/* ship-hull.js: inner pressure hull, armor plates, conduit trench, belly machinery */
(function () {
  const SW = window.SW, hull = SW.hull, V3 = THREE.Vector3, rad = SW.rad, lerp = SW.lerp;
  const PAL = (SW.PAL = {
    cream: ['#D6C7A4', '#CDBD98', '#DBCFB2', '#C6B58C', '#D9CCAA'].map(SW.col),
    red: ['#D44A3A', '#C9402F', '#DC5644'].map(SW.col),
    gun: SW.col('#3A3632'), dark: SW.col('#221F1C'), bronze: SW.col('#7A5A36'),
    brass: SW.col('#A07C42'), rustm: SW.col('#5C4028'), blue: SW.col('#2F5F96'), white: SW.col('#E4DAC2'),
  });
  PAL.metals = [PAL.gun, PAL.bronze, PAL.brass, PAL.rustm, PAL.gun, PAL.bronze];
  PAL.char = ['#3B3E43', '#35383D', '#42454B', '#2F3236', '#3E4146'].map(SW.col);


  function samples(len, step, e) {
    const n = Math.max(1, Math.round(len / step)), ef = Math.min(0.3, e / len), a = [0, ef];
    for (let i = 1; i < n; i++) { const f = i / n; if (f > ef + 0.03 && f < 1 - ef - 0.03) a.push(f); }
    a.push(1 - ef, 1);
    return a;
  }

  /* One armor plate: a patch of the loft lifted off the skin, with a dark skirt down to the hull. */
  /* the chamfered armour plate: a flat-faceted top on a coarse grid, an angled bevel all round, and in mode 2 a
     crease along its longer direction, so each plate reads as a cut slab rather than a curved patch */
  function facetPlate(B, q, base, thick, color, exMag, lift, mode, noLiv) {
    const lenX = Math.max(0.2, (q.xa1 - q.xa0 + q.xb1 - q.xb0) / 2), lenT = Math.max(0.12, (q.t1 - q.t0) * 2.2);
    const bu = Math.min(0.22, 0.075 / lenX), bv = Math.min(0.22, 0.075 / lenT);
    const nIu = Math.max(2, Math.round(lenX / 0.55)), us = [0, bu], vs = [0, bv, 0.5, 1 - bv, 1];
    for (let i = 1; i < nIu; i++) us.push(bu + ((1 - 2 * bu) * i) / nIu);
    us.push(1 - bu, 1);
    const nu = us.length, nv = vs.length, alongX = lenX >= lenT * 1.15, ridge = mode === 2 ? Math.min(0.075, 0.035 + 0.03 * Math.min(lenX, lenT)) : 0;
    const P = [], N = [], E = [], C = [], I = [], L = [], gp = [], gn = [], gx = [];
    const p = new V3(), n = new V3(), mid = Math.floor(nIu / 2) + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const fv = vs[j], fu = us[i], th = lerp(q.t0, q.t1, fv), ring = Math.min(i, nu - 1 - i, j, nv - 1 - j);
      const x = lerp(lerp(q.xa0, q.xb0, fv), lerp(q.xa1, q.xb1, fv), fu);
      let off = base + (ring === 0 ? thick * 0.35 : thick) + (lift ? lift(x, th) : 0);
      if (ridge && ring > 0 && (alongX ? j === 2 : (nIu % 2 === 0 && i === mid))) off += ridge;
      hull.pt(x, th, off, p, n);
      P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z);
      const cc = ring === 0 ? 0.86 : 1; C.push(cc, cc, cc);
      const lh = noLiv ? [-1, -1] : SW.livHull(x, th); L.push(lh[0], lh[1]);
      E.push(ring === 0 ? 1 : ring === 1 ? 0.5 : 0.04);
      gp.push(p.clone()); gn.push(n.clone()); gx.push([x, th]);
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1;
      /* split each quad along the diagonal that keeps the crease and bevel corners crisp */
      if ((i < nu / 2) === (j < nv / 2)) I.push(a, b, d, a, d, c); else I.push(a, b, c, b, d, c);
    }
    const loop = [];
    for (let i = 0; i < nu; i++) loop.push(i);
    for (let j = 1; j < nv; j++) loop.push(j * nu + nu - 1);
    for (let i = nu - 2; i >= 0; i--) loop.push((nv - 1) * nu + i);
    for (let j = nv - 2; j >= 1; j--) loop.push(j * nu);
    const t = new V3(), sn = new V3(), b0 = new V3(), b1 = new V3();
    for (let k = 0; k < loop.length; k++) {
      const i0 = loop[k], i1 = loop[(k + 1) % loop.length], T0 = gp[i0], T1 = gp[i1];
      hull.pt(gx[i0][0], gx[i0][1], -0.09, b0); hull.pt(gx[i1][0], gx[i1][1], -0.09, b1);
      sn.crossVectors(t.copy(T1).sub(T0), gn[i0]).normalize();
      const vb = P.length / 3, l0 = noLiv ? [-1, -1] : SW.livHull(gx[i0][0], gx[i0][1]), l1 = noLiv ? [-1, -1] : SW.livHull(gx[i1][0], gx[i1][1]);
      for (const [pt, cc, ee, ll] of [[T0, 0.7, 1, l0], [b0, 0.3, 0.2, l0], [T1, 0.7, 1, l1], [b1, 0.3, 0.2, l1]]) {
        P.push(pt.x, pt.y, pt.z); N.push(sn.x, sn.y, sn.z); C.push(cc, cc, cc); E.push(ee); L.push(ll[0], ll[1]);
      }
      I.push(vb, vb + 1, vb + 3, vb, vb + 3, vb + 2);
    }
    const g = SW.geo(P, N, E, I);
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aLiv', new THREE.Float32BufferAttribute(L, 2));
    const cn = hull.normal((q.xa0 + q.xb1) / 2, (q.t0 + q.t1) / 2, new V3()).multiplyScalar(exMag || 0);
    B.add(SW.facetGeo(g), null, color, { ex: [cn.x, cn.y, cn.z] });
  }
  SW.plate = function (B, q, base, thick, color, exMag, lift, noLiv) {
    if (SW.skFacetMode) return facetPlate(B, q, base, thick, color, exMag, lift, SW.skFacetMode, noLiv);
    const lenX = Math.max(0.2, (q.xa1 - q.xa0 + q.xb1 - q.xb0) / 2), lenT = (q.t1 - q.t0) * 2.2;
    const us = samples(lenX, 0.3, 0.1), vs = samples(lenT, 0.24, 0.1), nu = us.length, nv = vs.length;
    const P = [], N = [], E = [], C = [], I = [], L = [], gp = [], gn = [], gx = [];
    const p = new V3(), n = new V3();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const fv = vs[j], fu = us[i], th = lerp(q.t0, q.t1, fv);
      const x = lerp(lerp(q.xa0, q.xb0, fv), lerp(q.xa1, q.xb1, fv), fu);
      hull.pt(x, th, base + thick + (lift ? lift(x, th) : 0), p, n);
      P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(1, 1, 1);
      const lh = SW.livHull(x, th); L.push(lh[0], lh[1]);
      const ring = Math.min(i, nu - 1 - i, j, nv - 1 - j);
      E.push(ring === 0 ? 1 : ring === 1 ? 0.3 : 0);
      gp.push(p.clone()); gn.push(n.clone()); gx.push([x, th]);
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1;
      I.push(a, b, d, a, d, c);
    }
    const loop = [];
    for (let i = 0; i < nu; i++) loop.push(i);
    for (let j = 1; j < nv; j++) loop.push(j * nu + nu - 1);
    for (let i = nu - 2; i >= 0; i--) loop.push((nv - 1) * nu + i);
    for (let j = nv - 2; j >= 1; j--) loop.push(j * nu);
    const t = new V3(), sn = new V3(), b0 = new V3(), b1 = new V3();
    for (let k = 0; k < loop.length; k++) {
      const i0 = loop[k], i1 = loop[(k + 1) % loop.length], T0 = gp[i0], T1 = gp[i1];
      hull.pt(gx[i0][0], gx[i0][1], -0.09, b0); hull.pt(gx[i1][0], gx[i1][1], -0.09, b1);
      sn.crossVectors(t.copy(T1).sub(T0), gn[i0]).normalize();
      const vb = P.length / 3;
      const l0 = SW.livHull(gx[i0][0], gx[i0][1]), l1 = SW.livHull(gx[i1][0], gx[i1][1]);
      for (const [pt, cc, ee, ll] of [[T0, 0.85, 1, l0], [b0, 0.3, 0.2, l0], [T1, 0.85, 1, l1], [b1, 0.3, 0.2, l1]]) {
        P.push(pt.x, pt.y, pt.z); N.push(sn.x, sn.y, sn.z); C.push(cc, cc, cc); E.push(ee); L.push(ll[0], ll[1]);
      }
      I.push(vb, vb + 1, vb + 3, vb, vb + 3, vb + 2);
    }
    const g = SW.geo(P, N, E, I);
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aLiv', new THREE.Float32BufferAttribute(L, 2));
    const cn = hull.normal((q.xa0 + q.xb1) / 2, (q.t0 + q.t1) / 2, new V3()).multiplyScalar(exMag || 0);
    B.add(g, null, color, { ex: [cn.x, cn.y, cn.z] });
  };
  const mirrorQ = (q) => ({ t0: Math.PI - q.t1, t1: Math.PI - q.t0, xa0: q.xb0, xa1: q.xb1, xb0: q.xa0, xb1: q.xa1 });

  SW.buildHull = function (paint, metal, R) {
    const CF = SW.skCfg();
    const X0 = hull.x0 + 0.04, X1 = hull.x1 - 0.06, gT = rad(0.9), g = 0.03;
    const m = new THREE.Matrix4();

    /* inner pressure hull, visible through every plate gap */
    {
      const P = [], N = [], I = [], nx = 44, nt = 64, p = new V3(), n = new V3();
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nt; j++) {
        hull.pt(lerp(hull.x0, hull.x1, i / nx), -Math.PI + (j / nt) * Math.PI * 2, -0.08, p, n);
        P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z);
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) {
        const a = i * (nt + 1) + j, b = a + nt + 1;
        I.push(a, b, b + 1, a, b + 1, a + 1);
      }
      const c = P.length / 3; P.push(hull.x0, 0.1, 0); N.push(-1, 0, 0);
      for (let j = 0; j < nt; j++) I.push(c, j, j + 1);
      metal.add(SW.geo(P, N, null, I), null, PAL.dark, { edge: 0 });
    }

    /* armor bands: each band is cut into plates with slanted joints */
    const STUD = SW.lathe([[0, 0], [0, 0.036, 1], [0.028, 0.03, 1], [0.028, 0]], 6), RZ = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
    const hump = (x) => 0.52 * SW.smooth(-4.5, -2.4, x) * (1 - SW.smooth(-0.4, 2.4, x)) + 0.1 * SW.smooth(3.2, 4.0, x);
    function band(lo, hi, slant, x0, x1, mirror, minW, maxW, b0, liftK) {
      const lift = liftK ? (x) => hump(x) * liftK : null;
      const J = [{ x: x0, s: 0 }];
      for (;;) {
        let x = J[J.length - 1].x + R.range(minW, maxW);
        if (x1 - x < minW * 0.8) break;
        J.push({ x: x, s: slant * R.range(0.25, 0.75) });
      }
      J.push({ x: x1, s: 0 });
      for (let k = 0; k < J.length - 1; k++) {
        const a = J[k], b = J[k + 1];
        const q = { t0: rad(lo) + gT, t1: rad(hi) - gT, xa0: a.x - a.s / 2 + g, xb0: a.x + a.s / 2 + g, xa1: b.x - b.s / 2 - g, xb1: b.x + b.s / 2 - g };
        const base = (b0 || 0) + (R() < 0.35 ? 0.07 : 0), thick = R.range(0.06, 0.15), ex = R.range(0.6, 1.5);
        let col = R.pick(PAL.cream); if (CF.tone && hi <= 13) col = PAL.char[PAL.cream.indexOf(col)];
        SW.plate(paint, q, base, thick, col, ex, lift);
        if (mirror) SW.plate(paint, mirrorQ(q), base, thick, col, ex, lift);
        for (const qq of mirror ? [q, mirrorQ(q)] : [q]) {
          const cn = hull.normal((qq.xa0 + qq.xb1) / 2, (qq.t0 + qq.t1) / 2, new V3()).multiplyScalar(ex);
          for (const fu of [0.08, 0.92]) for (const fv of [0.14, 0.86]) {
            const th = lerp(qq.t0, qq.t1, fv), x = lerp(lerp(qq.xa0, qq.xb0, fv), lerp(qq.xa1, qq.xb1, fv), fu);
            metal.add(STUD, hull.frame(x, th, base + thick + (lift ? lift(x) : 0) - 0.004).multiply(RZ), PAL.brass, { ex: [cn.x, cn.y, cn.z], edge: 0.6 });
          }
        }
        if (R() < 0.5 && q.xa1 - q.xa0 > 1.0) {
          const f0 = R.range(0.08, 0.3), f1 = R.range(0.6, 0.92), v0 = R.range(0.1, 0.3), v1 = R.range(0.65, 0.9);
          const xa = (f) => lerp(q.xa0, q.xa1, f), xb = (f) => lerp(q.xb0, q.xb1, f);
          const q2 = { t0: lerp(q.t0, q.t1, v0), t1: lerp(q.t0, q.t1, v1), xa0: lerp(xa(f0), xb(f0), v0), xa1: lerp(xa(f1), xb(f1), v0), xb0: lerp(xa(f0), xb(f0), v1), xb1: lerp(xa(f1), xb(f1), v1) };
          let c2 = R.pick(PAL.cream); const t2 = R.range(0.05, 0.1); if (CF.tone && hi <= 13) c2 = PAL.char[PAL.cream.indexOf(c2)];
          SW.plate(paint, q2, base + thick, t2, c2, ex + 0.5, lift);
          if (mirror) SW.plate(paint, mirrorQ(q2), base + thick, t2, c2, ex + 0.5, lift);
        }
      }
    }
    band(73, 107, 0, X0, X1, false, 1.0, 2.0, 0.1, 1);
    /* a second tier of slabs along the spine, for the layered hump of the concept art */
    band(80, 100, 0, -4.35, 1.7, false, 0.9, 1.7, 0.34, 1.35);
    band(85.5, 94.5, 0, -3.7, 0.4, false, 0.8, 1.4, 0.6, 1.5);
    band(47, 73, 0.5, X0, X1, true, 1.0, 2.3, 0.05, 0.6);
    band(39.3, 46.7, 0.1, 1.75, X1, true, 1.0, 1.6);
    band(13, 39, -0.6, X0, X1, true, 0.9, 2.2);
    band(-14, 13, 0.7, X0, X1, true, 0.8, 2.0);
    band(-37, -14, -0.5, X0, X1, true, 0.9, 2.4, 0.04);

    const both = (fn) => { fn((th) => th); fn((th) => Math.PI - th); };

    /* surface kit: hatches, rails, vents and ports standing proud of the armor */
    both((mt) => {
      for (let i = 0; i < 30; i++) {
        const x = R.range(-4.2, 3.9); let d = R.range(-30, 70); if (d > 36 && d < 49) d += 14;
        const up = d > 47 ? hump(x) * (d > 73 ? 1 : 0.6) : 0, th = mt(rad(d)), k = R();
        if (k < 0.4) { const l = R.range(0.3, 0.6), w = R.range(0.3, 0.55), h = R.range(0.26, 0.36); paint.add(SW.box(l, h, w), hull.frame(x, th, up + 0.02).multiply(SW.T(0, h / 2, 0)), R.pick(PAL.cream), { liv: [x, th] }); }
        else if (k < 0.62) { const l = R.range(0.9, 1.6); (R() < 0.5 ? paint : metal).add(SW.box(l, 0.34, 0.11), hull.frame(x, th, up + 0.02).multiply(SW.T(0, 0.17, 0)), R() < 0.5 ? R.pick(PAL.cream) : PAL.bronze, {}); }
        else if (k < 0.8) {
          const f = hull.frame(x, th, up + 0.02);
          paint.add(SW.box(0.6, 0.32, 0.5), f.clone().multiply(SW.T(0, 0.16, 0)), R.pick(PAL.cream), { liv: [x, th] });
          for (let s = 0; s < 4; s++) metal.add(SW.box(0.045, 0.04, 0.4), f.clone().multiply(SW.T(-0.2 + s * 0.13, 0.335, 0)), PAL.dark, {});
        } else { const r = R.range(0.13, 0.22); metal.add(SW.lathe([[0, 0], [0, r, 1], [0.34, r, 1], [0.34, r * 0.62], [0.4, r * 0.62, 1], [0.4, 0]], 12), hull.frame(x, th, up).multiply(RZ), R.pick([PAL.bronze, PAL.brass]), {}); }
      }
    });

    /* conduit trench between shoulder and flank plates */
    both((mt) => {
      [[40.6, 0.075], [43.1, 0.06], [45.4, 0.085]].forEach(([deg, r], k) => {
        const pts = [];
        for (let x = hull.x0 + 0.1; x <= 1.62; x += 0.35) pts.push(hull.pt(x, mt(rad(deg + Math.sin(x * 2.1 + k) * 0.5)), r * 0.7 - 0.03));
        metal.add(SW.tube(pts, r, 7), null, PAL.metals[k + 1], { edge: 0.25 });
        for (let x = -4.0 + k * 0.37; x < 1.5; x += R.range(0.8, 1.4)) {
          const rr = r + 0.03;
          metal.add(SW.lathe([[-0.07, 0], [-0.07, rr, 1], [0.07, rr, 1], [0.07, 0]], 8), hull.frame(x, mt(rad(deg)), r * 0.7 - 0.03), PAL.brass, {});
        }
      });
      for (const x of [-3.3, -1.2, 0.5, 1.66]) {
        const f = hull.frame(x, mt(rad(43)), -0.05);
        metal.add(SW.box(x > 1.6 ? 0.2 : 0.42, 0.3, 0.3), f.multiply(SW.T(0, 0.14, 0)), PAL.gun, {});
      }
    });

    /* belly machinery: ribs, pipes, tanks, junction boxes */
    for (let x = -4.3; x < 4.2; x += R.range(0.55, 0.95)) {
      const pts = [], r = R() < 0.3 ? 0.1 : 0.06;
      for (let d = -39; d >= -141; d -= 8.5) pts.push(hull.pt(x, rad(d), r * 0.5));
      metal.add(SW.tube(pts, r, 6), null, R.pick(PAL.metals), { edge: 0.3 });
    }
    both((mt) => {
      for (const deg of [-44, -52, -61, -70, -79, -87]) {
        let x = R.range(-4.4, -3.2);
        while (x < 3.6) {
          const len = R.range(1.2, 3.4), r = R.range(0.045, 0.11), off = r + R.range(0.02, 0.16), pts = [];
          const xe = Math.min(4.1, x + len);
          for (let xx = x; xx <= xe + 0.01; xx += 0.3) pts.push(hull.pt(xx, mt(rad(deg + Math.sin(xx * 1.7 + deg) * 1.2)), off));
          if (pts.length > 2) metal.add(SW.tube(pts, r, 6), null, R.pick(PAL.metals), { edge: 0.3 });
          x = xe + R.range(0.15, 0.7);
        }
      }
      for (let i = 0; i < 46; i++) {
        const x = R.range(-4.3, 3.9), th = mt(rad(R.range(-88, -40)));
        const l = R.range(0.22, 0.85), h = R.range(0.12, 0.38), w = R.range(0.18, 0.55);
        const f = hull.frame(x, th, 0).multiply(SW.T(0, h / 2 - 0.05, 0));
        if (R() < 0.28) paint.add(SW.box(l, h, w), f, R.pick(PAL.cream), {});
        else metal.add(SW.box(l, h, w), f, R.pick(PAL.metals), {});
      }
      for (let i = 0; i < 5; i++) {
        const x = R.range(-3.8, 3.0), th = mt(rad(R.range(-80, -48))), r = R.range(0.16, 0.3), l = R.range(0.6, 1.3);
        const prof = [[-l / 2, 0], [-l / 2, r * 0.6, 1], [-l / 2 + 0.1, r, 1], [l / 2 - 0.1, r, 1], [l / 2, r * 0.6, 1], [l / 2, 0]];
        const f = hull.frame(x, th, 0).multiply(SW.T(0, r * 0.85, 0));
        if (i % 2) paint.add(SW.lathe(prof, 12), f, R.pick(PAL.cream), {}); else metal.add(SW.lathe(prof, 12), f, PAL.brass, {});
      }
      for (let i = 0; i < 7; i++) {
        const x = R.range(-4.0, 3.6), th = mt(rad(R.range(-86, -42))), r = R.range(0.12, 0.26);
        const prof = [[0, 0], [0, r, 1], [0.1, r, 1], [0.1, r * 0.55], [0.16, r * 0.55, 1], [0.16, 0]];
        metal.add(SW.lathe(prof, 12), hull.frame(x, th, 0.02).multiply(m.makeRotationZ(Math.PI / 2)), R.pick([PAL.bronze, PAL.brass]), {});
      }
    });
    /* heavier belly machinery: slung tanks and blocks between the gear legs */
    both((mt) => {
      const prof = [[-1.25, 0], [-1.25, 0.2, 1], [-1.05, 0.34, 0.3], [1.05, 0.34, 0.3], [1.25, 0.2, 1], [1.25, 0]];
      metal.add(SW.lathe(prof, 14), hull.frame(-1.7, mt(rad(-62)), 0).multiply(SW.T(0, 0.3, 0)), PAL.bronze, {});
      paint.add(SW.lathe(prof, 14), hull.frame(-3.0, mt(rad(-74)), 0).multiply(SW.T(0, 0.3, 0)), PAL.cream[3], {});
      for (let i = 0; i < 5; i++) {
        const x = R.range(-4.0, 0.1), th = mt(rad(R.range(-88, -66))), l = R.range(0.8, 1.5), h = R.range(0.4, 0.75), w = R.range(0.6, 1.0);
        metal.add(SW.box(l, h, w), hull.frame(x, th, 0).multiply(SW.T(0, h / 2 - 0.05, 0)), R.pick(PAL.metals), {});
        metal.add(SW.box(l * 0.5, 0.14, w * 0.7), hull.frame(x, th, 0).multiply(SW.T(0, h + 0.02, 0)), PAL.brass, {});
      }
    });
    /* tactical refit: layered shards on the nose shoulders, three stacked cut plates sweeping back from the collar */
    if (CF.shard) {
      for (const [t0, t1, xa0, xa1, xb0, xb1, base, th, col] of [[47, 63, 1.7, 4.18, 2.55, 3.95, 0.3, 0.09, PAL.char[0]], [49.5, 60, 2.35, 4.12, 2.95, 3.9, 0.41, 0.08, PAL.char[2]], [52, 57.5, 3.0, 4.06, 3.35, 3.86, 0.51, 0.07, PAL.red[0]]]) {
        const q = { t0: rad(t0), t1: rad(t1), xa0, xa1, xb0, xb1 };
        SW.plate(paint, q, base, th, col, 1.8, null, true); SW.plate(paint, mirrorQ(q), base, th, col, 1.8, null, true);
      }
    }
    /* keel beam */
    for (let x = -4.1; x < 3.3; x += 0.74) {
      const l = R.range(0.5, 0.7), h = R.range(0.2, 0.36);
      metal.add(SW.box(l, h, R.range(0.4, 0.62)), hull.frame(x, rad(-90), 0).multiply(SW.T(0, h / 2 - 0.04, 0)), R.pick(PAL.metals), {});
    }
  };
})();
