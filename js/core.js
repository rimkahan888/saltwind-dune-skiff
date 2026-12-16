/* core.js: seeded randomness, geometry builders and the hull loft every part is placed on */
(function () {
  const SW = (window.SW = { C: self.SW_COMPAT || {} });
  const V3 = THREE.Vector3;

  SW.rng = function (seed) {
    let s = seed >>> 0;
    const f = function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    return f;
  };
  SW.col = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  SW.lerp = (a, b, t) => a + (b - a) * t;
  SW.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  SW.smooth = (a, b, x) => { const t = SW.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  SW.rad = (d) => (d * Math.PI) / 180;

  SW.geo = function (P, N, E, I) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    if (E) g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1));
    if (I) g.setIndex(I);
    return g;
  };

  /* Fewer draw calls for fixed props: the direct child meshes of a group that share a material (and the same shadow
     settings and draw order) become one mesh, their transforms baked in. Meshes with children, userData.keep, or
     several materials stay as they are. Returns how many meshes were folded away. */
  SW.mergeStatic = function (grp) {
    if (!grp || !Array.isArray(grp.children)) return 0;
    const sets = new Map();
    for (const m of grp.children) {
      if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.visible || (m.children && m.children.length) || (m.userData && m.userData.keep)) continue;
      if (Array.isArray(m.material) || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position || !m.geometry.attributes.normal || m.geometry.morphAttributes && Object.keys(m.geometry.morphAttributes).length) continue;
      const key = (m.castShadow ? 1 : 0) + (m.receiveShadow ? 2 : 0) + '|' + (m.renderOrder || 0);
      let byKey = sets.get(m.material); if (!byKey) sets.set(m.material, (byKey = new Map()));
      let list = byKey.get(key); if (!list) byKey.set(key, (list = [])); list.push(m);
    }
    let folded = 0;
    for (const [mat, byKey] of sets) for (const [, list] of byKey) {
      if (list.length < 2) continue;
      const withUV = list.every((m) => m.geometry.attributes.uv), withC = list.every((m) => m.geometry.attributes.color), P = [], N = [], UV = [], C = [], I = [];
      for (const m of list) {
        m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), pos = g.attributes.position.array, nor = g.attributes.normal.array, base = P.length / 3, n = pos.length / 3;
        for (let i = 0; i < pos.length; i++) { P.push(pos[i]); N.push(nor[i]); }
        if (withUV) { const uv = g.attributes.uv.array; for (let i = 0; i < n * 2; i++) UV.push(uv[i]); }
        if (withC) { const c = g.attributes.color, a = c.array; for (let i = 0; i < n; i++) C.push(a[i * c.itemSize], a[i * c.itemSize + 1], a[i * c.itemSize + 2]); }
        if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) I.push(ix[i] + base); } else for (let i = 0; i < n; i++) I.push(i + base);
        /* a mirrored transform flips the winding, so turn those triangles back */
        if (m.matrix.determinant && m.matrix.determinant() < 0) for (let i = I.length - (g.index ? g.index.array.length : n); i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
        grp.remove(m); if (g.dispose) g.dispose();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      if (withUV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      if (withC) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setIndex(I); if (g.computeBoundingSphere) g.computeBoundingSphere();
      const mm = new THREE.Mesh(g, mat); mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow; mm.renderOrder = list[0].renderOrder || 0; mm.userData.merged = list.length;
      grp.add(mm); folded += list.length - 1;
    }
    return folded;
  };
  /* Builder: merges many transformed geometries into one mesh per material. */
  /* where a point sits on the hull's unrolled skin: x along the ship, angle around it. Used by the hull markings. */
  SW.livHull = (x, th) => [(x + 4.7) / 9.3, (th + Math.PI / 2) / (Math.PI * 2)];
  SW.Builder = function () { this.P = []; this.N = []; this.C = []; this.E = []; this.X = []; this.L = []; this.I = []; this.parts = 0; };
  SW.Builder.prototype.add = function (g, m, color, o) {
    o = o || {};
    const pos = g.attributes.position, nor = g.attributes.normal, ed = g.attributes.aEdge, vc = g.attributes.color, lv = g.attributes.aLiv;
    const base = this.P.length / 3, v = new V3(), n = new V3(), lc = o.liv ? SW.livHull(o.liv[0], o.liv[1]) : [-1, -1];
    const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const e0 = o.edge === undefined ? 0.3 : o.edge, ex = o.ex || [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); }
      this.P.push(v.x, v.y, v.z); this.N.push(n.x, n.y, n.z);
      if (vc) this.C.push(color.r * vc.getX(i), color.g * vc.getY(i), color.b * vc.getZ(i));
      else this.C.push(color.r, color.g, color.b);
      this.E.push(ed ? ed.getX(i) : e0);
      this.X.push(ex[0], ex[1], ex[2]);
      if (lv) this.L.push(lv.getX(i), lv.getY(i)); else this.L.push(lc[0], lc[1]);
    }
    if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) this.I.push(ix[i] + base); }
    else for (let i = 0; i < pos.count; i++) this.I.push(base + i);
    this.parts++;
    return this;
  };
  SW.Builder.prototype.build = function (seed) {
    const g = new THREE.BufferGeometry(), sd = new Float32Array(this.P.length);
    if (seed) for (let i = 0; i < sd.length; i += 3) { sd[i] = seed[0]; sd[i + 1] = seed[1]; sd[i + 2] = seed[2]; }
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 3));
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.E, 1));
    g.setAttribute('aEx', new THREE.Float32BufferAttribute(this.X, 3));
    g.setAttribute('aLiv', new THREE.Float32BufferAttribute(this.L, 2));
    g.setIndex(this.I);
    g.computeBoundingSphere();
    return g;
  };
  SW.Builder.prototype.tris = function () { return this.I.length / 3; };

  /* Worker hand-off: a builder becomes plain typed arrays (transferable), and back into
     something with the same build/tris/parts interface on the main thread. */
  SW.Builder.prototype.pack = function (transfer) {
    const o = { P: new Float32Array(this.P), N: new Float32Array(this.N), C: new Float32Array(this.C), E: new Float32Array(this.E), X: new Float32Array(this.X), L: new Float32Array(this.L), I: new Uint32Array(this.I), parts: this.parts };
    if (transfer) transfer.push(o.P.buffer, o.N.buffer, o.C.buffer, o.E.buffer, o.X.buffer, o.L.buffer, o.I.buffer);
    return o;
  };
  SW.Packed = function (o) { Object.assign(this, o); };
  SW.Packed.prototype.build = function (seed) {
    const g = new THREE.BufferGeometry(), sd = new Float32Array(this.P.length);
    if (seed) for (let i = 0; i < sd.length; i += 3) { sd[i] = seed[0]; sd[i + 1] = seed[1]; sd[i + 2] = seed[2]; }
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 3));
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C, 3));
    g.setAttribute('aEdge', new THREE.BufferAttribute(this.E, 1));
    g.setAttribute('aEx', new THREE.BufferAttribute(this.X, 3));
    g.setAttribute('aLiv', new THREE.BufferAttribute(this.L, 2));
    g.setIndex(new THREE.BufferAttribute(this.I, 1));
    g.computeBoundingSphere();
    return g;
  };
  SW.Packed.prototype.tris = function () { return this.I.length / 3; };
  const packGeo = (g, transfer) => {
    const o = { attrs: {}, index: null };
    for (const k in g.attributes) { const a = g.attributes[k], arr = new Float32Array(a.array); o.attrs[k] = { array: arr, size: a.itemSize }; transfer.push(arr.buffer); }
    if (g.index) { o.index = new Uint32Array(g.index.array); transfer.push(o.index.buffer); }
    return o;
  };
  const unpackGeo = (o) => {
    const g = new THREE.BufferGeometry();
    for (const k in o.attrs) g.setAttribute(k, new THREE.BufferAttribute(o.attrs[k].array, o.attrs[k].size));
    if (o.index) g.setIndex(new THREE.BufferAttribute(o.index, 1));
    return g;
  };
  /* the whole ship, as built by SW.buildShip (ship-parts.js) */
  SW.packShip = function (b) {
    const t = [], pb = (x) => ({ paint: x.paint.pack(t), metal: x.metal.pack(t), tip: x.tip ? x.tip.toArray() : null, flap: x.flap ? { paint: x.flap.paint.pack(t), metal: x.flap.metal.pack(t), pos: x.flap.pos, ang: x.flap.ang } : null });
    const foot = b.mov.foot(), W = b.mov.wings;
    const msg = {
      paint: b.paint.pack(t), metal: b.metal.pack(t),
      parts: { dome: packGeo(b.parts.dome, t), engines: b.parts.engines.map((e) => ({ x: e.x, y: e.y, z: e.z, r: e.r, noz: e.noz ? e.noz.pack(t) : null })) },
      mov: { wings: { L: pb(W.L), R: pb(W.R), l: pb(W.l), r: pb(W.r) }, foot: pb(foot), gear: pb(b.mov.gear) },
    };
    return { msg, transfer: t };
  };
  SW.unpackShip = function (m) {
    const ub = (x) => ({ paint: new SW.Packed(x.paint), metal: new SW.Packed(x.metal), tip: x.tip ? new THREE.Vector3().fromArray(x.tip) : undefined, flap: x.flap ? { paint: new SW.Packed(x.flap.paint), metal: new SW.Packed(x.flap.metal), pos: x.flap.pos, ang: x.flap.ang } : null });
    const foot = ub(m.mov.foot);
    return {
      paint: new SW.Packed(m.paint), metal: new SW.Packed(m.metal),
      parts: { dome: unpackGeo(m.parts.dome), engines: m.parts.engines.map((e) => Object.assign({}, e, { noz: e.noz ? new SW.Packed(e.noz) : null })) },
      mov: { wings: { L: ub(m.mov.wings.L), R: ub(m.mov.wings.R), l: ub(m.mov.wings.l), r: ub(m.mov.wings.r) }, foot: () => foot, gear: ub(m.mov.gear) },
    };
  };

  /* refit packages for the skiff: 0 as built, 1 classic refit, 2 chamfer armour, 3 tactical expedition (the one in use).
     facet: armour plates (0 smooth, 1 chamfered edges, 2 chamfered and creased); wing: chamfered wings with angled
     panel joints; canopy: faceted canopy and collar; liv: extra markings (1 spec stencils, 2 plus tactical chevrons);
     pilot: 0 the crew figures, 1 ranger, 2 heavy ranger, 3 night ranger; tone: charcoal lower hull; shard: layered
     shards on the nose shoulders; eng: engines (0 round, 1 petal nozzle, 2 armoured housing, 3 mixer can);
     foot: landing feet (0 stacked blocks, 1 chamfer pad, 2 armoured sled, 3 talon). Read on whichever thread builds the ship, so the default lives here. */
  SW.skCfg = function () {
    const k = SW.skPkg !== undefined ? SW.skPkg : 3;
    return { k, facet: [0, 1, 2, 2][k], wing: [0, 1, 1, 1][k], canopy: [0, 0, 1, 1][k], liv: [0, 1, 1, 2][k], pilot: [0, 1, 2, 3][k], tone: [0, 0, 0, 1][k], shard: [0, 0, 0, 1][k], eng: [0, 0, 0, 2][k], foot: [0, 0, 0, 3][k] };
  };
  /* Facet a geometry: every triangle gets its own corners and one flat normal (turned to agree with the
     smooth normals it replaces), so angled panels read as crisp planes. Keeps every other attribute. */
  SW.facetGeo = function (g) {
    const A = g.attributes, idx = g.index ? g.index.array : null, pos = A.position.array, ref = A.normal ? A.normal.array : null;
    const n = idx ? idx.length : pos.length / 3, out = {}, keys = Object.keys(A);
    for (const k of keys) out[k] = [];
    for (let t = 0; t + 2 < n; t += 3) {
      const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2;
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
      const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (ref) { let d = 0; for (const k of [a, b, c]) d += ref[k * 3] * nx + ref[k * 3 + 1] * ny + ref[k * 3 + 2] * nz; if (d < 0) { nx = -nx; ny = -ny; nz = -nz; } }
      for (const k of keys) { const arr = A[k].array, sz = A[k].itemSize, o = out[k];
        for (const v of [a, b, c]) { if (k === 'normal') o.push(nx, ny, nz); else for (let q = 0; q < sz; q++) o.push(arr[v * sz + q]); } }
    }
    const G = new THREE.BufferGeometry();
    for (const k of keys) G.setAttribute(k, new THREE.Float32BufferAttribute(out[k], A[k].itemSize));
    return G;
  };

  /* Box whose faces carry an edge ring, so paint chips along its rims. */
  SW.box = function (sx, sy, sz) {
    const P = [], N = [], E = [], I = [], dims = [sx, sy, sz];
    const faces = [[0, 1, 2, 1], [1, 0, 2, -1], [1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1]];
    for (const [ua, va, wa, sg] of faces) {
      const su = dims[ua], sv = dims[va], sw = dims[wa];
      const eu = Math.min(0.09, su * 0.3), ev = Math.min(0.09, sv * 0.3);
      const us = [-su / 2, -su / 2 + eu, su / 2 - eu, su / 2], vs = [-sv / 2, -sv / 2 + ev, sv / 2 - ev, sv / 2];
      const base = P.length / 3;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const p = [0, 0, 0]; p[ua] = us[i]; p[va] = vs[j]; p[wa] = (sg * sw) / 2;
        const n = [0, 0, 0]; n[wa] = sg;
        P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]);
        E.push(i === 0 || i === 3 || j === 0 || j === 3 ? 1 : 0);
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const a = base + j * 4 + i, b = a + 1, c = a + 4, d = c + 1;
        I.push(a, b, d, a, d, c);
      }
    }
    return SW.geo(P, N, E, I);
  };

  /* Solid of revolution around X. profile: [x, r, edge]; outward normal lies left of travel. */
  SW.lathe = function (profile, segs, smooth) {
    const P = [], N = [], E = [], I = [];
    segs = segs || 20;
    const segN = [];
    for (let k = 0; k < profile.length - 1; k++) {
      const dx = profile[k + 1][0] - profile[k][0], dr = profile[k + 1][1] - profile[k][1];
      const l = Math.hypot(dx, dr) || 1;
      segN.push([-dr / l, dx / l]);
    }
    const ring = (x, r, nx, nr, e) => {
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        P.push(x, r * c, r * s); N.push(nx, nr * c, nr * s); E.push(e);
      }
    };
    for (let k = 0; k < profile.length - 1; k++) {
      const p0 = profile[k], p1 = profile[k + 1];
      let n0 = segN[k], n1 = segN[k];
      if (smooth) {
        if (k > 0) n0 = [segN[k][0] + segN[k - 1][0], segN[k][1] + segN[k - 1][1]];
        if (k < segN.length - 1) n1 = [segN[k][0] + segN[k + 1][0], segN[k][1] + segN[k + 1][1]];
        const l0 = Math.hypot(n0[0], n0[1]) || 1, l1 = Math.hypot(n1[0], n1[1]) || 1;
        n0 = [n0[0] / l0, n0[1] / l0]; n1 = [n1[0] / l1, n1[1] / l1];
      }
      const base = P.length / 3;
      ring(p0[0], p0[1], n0[0], n0[1], p0[2] || 0);
      ring(p1[0], p1[1], n1[0], n1[1], p1[2] || 0);
      for (let i = 0; i < segs; i++) {
        const A = base + i, C = A + 1, B = A + segs + 1, D = B + 1;
        I.push(A, C, D, A, D, B);
      }
    }
    return SW.geo(P, N, E, I);
  };

  SW.tube = function (pts, r, rs) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new V3(p[0], p[1], p[2]))));
    return new THREE.TubeGeometry(curve, Math.max(4, pts.length * 3), r, rs || 6, false);
  };
  SW.T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  SW.M = function (x, y, z, rx, ry, rz) {
    return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(1, 1, 1));
  };

  /* Hull loft: superellipse sections along X. th: 0 = +Z flank, 90deg = spine, -90deg = keel. */
  const ST = [
    [-4.6, 2.25, 1.6, 1.5, 0.1, 3.0],
    [-3.4, 2.65, 1.98, 1.72, 0.16, 3.1],
    [-1.6, 2.9, 2.3, 1.9, 0.24, 3.0],
    [0.4, 2.8, 2.2, 1.88, 0.2, 2.8],
    [2.2, 2.35, 1.85, 1.74, 0.08, 2.5],
    [3.6, 1.86, 1.6, 1.58, 0.0, 2.2],
    [4.5, 1.52, 1.48, 1.48, 0.0, 2.05],
  ];
  const hull = (SW.hull = { x0: ST[0][0], x1: ST[ST.length - 1][0], n: 2.6 });
  hull.sec = function (x) {
    x = SW.clamp(x, hull.x0, hull.x1);
    let k = 0;
    while (k < ST.length - 2 && x > ST[k + 1][0]) k++;
    const a = ST[k], b = ST[k + 1], t = SW.smooth(a[0], b[0], x);
    return { w: SW.lerp(a[1], b[1], t), h: SW.lerp(a[2], b[2], t), hb: SW.lerp(a[3], b[3], t), yc: SW.lerp(a[4], b[4], t), n: SW.lerp(a[5], b[5], t) };
  };
  const raw = function (x, th, out) {
    const s = hull.sec(x), c = Math.cos(th), sn = Math.sin(th), e = 2 / s.n;
    out.set(x, s.yc + (sn >= 0 ? s.h : s.hb) * Math.sign(sn) * Math.pow(Math.abs(sn), e), s.w * Math.sign(c) * Math.pow(Math.abs(c), e));
    return out;
  };
  const a1 = new V3(), a2 = new V3(), dX = new V3(), dT = new V3();
  hull.normal = function (x, th, out) {
    const ex = 0.02, et = 0.012;
    dX.copy(raw(x + ex, th, a1)).sub(raw(x - ex, th, a2));
    dT.copy(raw(x, th + et, a1)).sub(raw(x, th - et, a2));
    return out.crossVectors(dX, dT).normalize();
  };
  hull.pt = function (x, th, off, out, nOut) {
    out = out || new V3();
    const n = hull.normal(x, th, nOut || new V3());
    raw(x, th, out);
    return out.addScaledVector(n, off || 0);
  };
  /* Frame on the skin: local X runs fore-aft, local Y is the outward normal. */
  hull.frame = function (x, th, off) {
    const n = new V3(), p = hull.pt(x, th, off, new V3(), n);
    const tx = raw(x + 0.02, th, new V3()).sub(raw(x - 0.02, th, new V3())).normalize();
    const tz = new V3().crossVectors(tx, n).normalize();
    tx.crossVectors(n, tz).normalize();
    return new THREE.Matrix4().makeBasis(tx, n, tz).setPosition(p);
  };
})();
