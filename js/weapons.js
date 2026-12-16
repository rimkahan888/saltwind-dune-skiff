/* weapons.js: a chin cannon turret, a roof pulse turret, and eight missiles on wing pylons and body mounts,
   with tracers, missile flight, smoke, impacts and the weapons panel */
(function () {
  const SW = window.SW, V3 = THREE.Vector3, rad = SW.rad, T = SW.T, M = SW.M;

  SW.buildWeapons = function (o) {
    const S = o.S, scene = S.scene, ship = o.ship, PAL = SW.PAL, hull = SW.hull, W = { armed: false, firing: false, left: 0, fxObjs: [] };
    /* black paint: plain colours, so the livery recolouring leaves them alone */
    const BLK = SW.col('#1B1C1F'), BLK2 = SW.col('#2C2D31');
    const down = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), up = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
    const reg = (m, mat) => { m.castShadow = m.receiveShadow = true; m.userData.mat = mat; m.userData.part = 'weapons'; o.shipMeshes.push(m); return m; };
    const part = (fn, seed) => { const p = new SW.Builder(), m = new SW.Builder(); fn(p, m); const g = new THREE.Group(); if (p.parts) g.add(reg(new THREE.Mesh(p.build(seed), o.matP), o.matP)); if (m.parts) g.add(reg(new THREE.Mesh(m.build(seed), o.matM), o.matM)); return g; };
    const barrel = (len, r) => SW.lathe([[0, 0], [0, r * 1.4, 1], [len * 0.32, r * 1.4, 0.2], [len * 0.32, r], [len * 0.86, r], [len * 0.86, r * 1.5, 1], [len, r * 1.5, 1], [len, r * 0.6], [len - 0.1, r * 0.6]], 10);

    /* ---------- chin cannon turret: stowed against the belly, lowered when armed ---------- */
    const chinY = hull.pt(3.5, -Math.PI / 2, 0).y;
    const chin = new THREE.Group(); chin.position.set(3.5, chinY, 0); ship.add(chin);
    chin.add(part((p, m) => { m.add(SW.lathe([[0, 0], [0, 0.46, 1], [0.1, 0.46, 1], [0.1, 0]], 18), down, PAL.gun, {}); }, [3, 1, 4]));
    const chinDrop = new THREE.Group(), chinYaw = new THREE.Group(), chinPitch = new THREE.Group(); chin.add(chinDrop); chinDrop.add(chinYaw); chinYaw.add(chinPitch); chinPitch.position.set(0.1, -0.36, 0);
    chinYaw.add(part((p, m) => {
      m.add(SW.lathe([[0, 0.3], [0.08, 0.38, 1], [0.34, 0.38, 0.3], [0.5, 0.24, 1], [0.5, 0]], 18, true), down, PAL.gun, {});
      p.add(SW.box(0.5, 0.2, 0.62), T(0.05, -0.2, 0), BLK, {});
      m.add(SW.lathe([[-0.34, 0], [-0.34, 0.1, 1], [0.34, 0.1, 1], [0.34, 0]], 10), M(0.1, -0.36, 0, 0, Math.PI / 2, 0), PAL.brass, {});
    }, [7, 7, 2]));
    const chinGuns = [-1, 1].map((s) => { const g = part((p, m) => { m.add(barrel(1.55, 0.05), null, PAL.gun, {}); m.add(SW.box(0.5, 0.16, 0.14), T(0.2, 0, 0), PAL.bronze, {}); }, [s, 5, 9]); g.position.set(0, 0, s * 0.17); chinPitch.add(g); return g; });

    /* ---------- roof pulse turret ---------- */
    const roofP = hull.pt(1.9, Math.PI / 2, 0.18), roof = new THREE.Group(); roof.position.copy(roofP); ship.add(roof);
    roof.add(part((p, m) => { m.add(SW.lathe([[0, 0], [0, 0.34, 1], [0.1, 0.34, 1], [0.1, 0]], 16), up, PAL.bronze, {}); }, [2, 8, 1]));
    const roofYaw = new THREE.Group(), roofPitch = new THREE.Group(); roof.add(roofYaw); roofYaw.add(roofPitch); roofPitch.position.set(0, 0.3, 0);
    roofYaw.add(part((p, m) => { p.add(SW.lathe([[0.08, 0.3], [0.2, 0.3, 0.3], [0.4, 0.2, 0.3], [0.48, 0]], 16, true), up, BLK2, {}); m.add(SW.lathe([[0.06, 0.32, 1], [0.1, 0.32, 1], [0.1, 0.28]], 16), up, PAL.brass, {}); }, [9, 2, 6]));
    const roofGuns = [-1, 1].map((s) => { const g = part((p, m) => { m.add(barrel(0.95, 0.032), null, PAL.gun, {}); }, [s, 3, 3]); g.position.set(0.1, 0, s * 0.1); roofPitch.add(g); return g; });

    /* ---------- ordnance: three kinds of missile, built once each ---------- */
    const tex = SW.glowTex();
    const glow = (hex, parent) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.visible = false; (parent || scene).add(s); W.fxObjs.push(s); return s; };
    const fins = (B, n, x, r, len, h, col, sweep, phase) => { for (let k = 0; k < n; k++) B.add(SW.box(len, h, 0.016), new THREE.Matrix4().makeRotationX((phase || 0) + (k * Math.PI * 2) / n).multiply(M(x, r + h / 2 - 0.012, 0, 0, 0, sweep)), col, {}); };
    /* sx stretches a model along its length, sr thickens it */
    function model(kind, sx, sr) {
      const p = new SW.Builder(), m = new SW.Builder(); let L;
      if (kind === 'lance') {
        /* long heavy missile: black body, strakes down its length, coral and cream bands */
        L = 3.6;
        p.add(SW.lathe([[-1.8, 0.08], [-1.8, 0.135, 1], [-1.3, 0.135, 0.1], [0.95, 0.135, 0.5]], 14), null, BLK, {});
        p.add(SW.lathe([[0.95, 0.135, 0.5], [1.35, 0.115, 0.1], [1.62, 0.07, 0.1], [1.8, 0]], 14, true), null, BLK2, {});
        p.add(SW.lathe([[0.55, 0.139, 1], [0.7, 0.139, 1]], 14), null, PAL.red[0], {});
        p.add(SW.lathe([[0.38, 0.139, 1], [0.44, 0.139, 1]], 14), null, PAL.cream[2], {});
        p.add(SW.lathe([[-1.2, 0.139, 1], [-1.1, 0.139, 1]], 14), null, PAL.red[1], {});
        m.add(SW.lathe([[-1.92, 0.05], [-1.92, 0.11, 1], [-1.8, 0.125, 1], [-1.8, 0]], 12), null, PAL.brass, {});
        fins(m, 4, -1.48, 0.135, 0.6, 0.3, PAL.gun, 0.3, Math.PI / 4); fins(p, 4, -0.2, 0.135, 1.5, 0.06, BLK2, 0, Math.PI / 4); fins(p, 4, 0.82, 0.13, 0.22, 0.12, PAL.red[2], 0.5, 0);
      } else if (kind === 'std') {
        L = 1.5;
        p.add(SW.lathe([[-0.72, 0.05], [-0.72, 0.085, 1], [-0.3, 0.085, 0.1], [0.42, 0.085, 0.6]], 12), null, BLK, {});
        p.add(SW.lathe([[0.42, 0.085, 0.6], [0.58, 0.07, 0.1], [0.7, 0.04, 0.1], [0.76, 0]], 12, true), null, PAL.red[0], {});
        p.add(SW.lathe([[-0.16, 0.088, 1], [-0.08, 0.088, 1]], 12), null, PAL.cream[2], {});
        m.add(SW.lathe([[-0.8, 0.03], [-0.8, 0.065, 1], [-0.72, 0.075, 1], [-0.72, 0]], 10), null, PAL.brass, {});
        fins(m, 4, -0.58, 0.085, 0.32, 0.2, PAL.gun, 0.35, Math.PI / 4); fins(p, 4, 0.24, 0.085, 0.12, 0.09, BLK2, 0.5, Math.PI / 4);
      } else {
        /* dart: a short bare-metal rocket with a cream tip */
        L = 1.0;
        m.add(SW.lathe([[-0.5, 0.03], [-0.5, 0.058, 1], [0.24, 0.058, 0.5]], 10), null, PAL.gun, {});
        p.add(SW.lathe([[0.24, 0.058, 0.6], [0.4, 0.04, 0.1], [0.5, 0]], 10, true), null, PAL.cream[2], {});
        m.add(SW.lathe([[-0.06, 0.061, 1], [0.0, 0.061, 1]], 10), null, PAL.brass, {});
        fins(m, 3, -0.4, 0.058, 0.2, 0.11, PAL.dark, 0.4, 0);
      }
      sx = sx || 1; sr = sr || 1;
      return { p: p.build([L, 4, 2]).scale(sx, sr, sr), m: m.build([L, 4, 2]).scale(sx, sr, sr), L: L * sx };
    }
    const MODEL = { lance: model('lance'), std: model('std'), wstd: model('std', 1.55, 1.1), dart: model('dart', 1.9, 1.3) };

    /* mounts: every wing carries a long lance that overshoots the leading edge, a standard missile, a rocket pod
       and a pair of darts on its outer face; each flank of the hull carries two standard missiles */
    const slots = [], arms = [], pods = [];
    const pylon = (parent, x, y, z, nz, len, kind, r) => {
      const g = part((p, m) => {
        p.add(SW.box(len, 0.14, 0.2), null, BLK, {}); for (const dx of [-len * 0.32, len * 0.32]) m.add(SW.box(0.1, 0.2, 0.26), T(dx, 0, 0.02), PAL.brass, {});
        /* a pair of clamp jaws that reach round the store from the rail, and a sway brace pad either side of each */
        if (kind) for (const dx of [-len * 0.2, len * 0.2]) {
          m.add(new THREE.TorusGeometry(r + 0.03, 0.036, 6, 16, 3.5).rotateZ(-1.75).rotateY(Math.PI / 2), T(dx, 0, 0.1 + r), PAL.brass, {});
          for (const sy of [-1, 1]) m.add(SW.box(0.11, 0.07, 0.1), T(dx, sy * (r + 0.045) * 0.95, 0.1 + r * 0.7), PAL.gun, {});
        }
      }, [x, y, 1]);
      g.position.set(x, y, z + nz * 0.1); if (nz < 0) g.rotation.x = Math.PI; parent.add(g);
      { const l = glow(0xff3018, g); l.position.set(len / 2 + 0.06, 0, 0.13); arms.push(l); }
      if (kind) slots.push({ parent, kind, pos: new V3(x, y, z + nz * (0.2 + r)), out: new V3(0, 0, nz) });
      return g;
    };
    const wings = [[o.wingL, 1], [o.wingR, -1]];
    for (const [w, s] of wings) { pylon(w, -2.0, 4.56, s * 0.07, s, 0.95, 'dart', 0.076); pylon(w, -2.05, 4.96, s * 0.07, s, 0.95, 'dart', 0.076); }
    for (const [w, s] of wings) pylon(w, -2.15, 2.75, s * 0.09, s, 1.1, 'wstd', 0.094);
    for (const [w, s] of wings) pylon(w, -1.35, 1.55, s * 0.1, s, 1.7, 'lance', 0.135);
    for (const [w, s] of wings) {
      /* rocket pod: a fixed black drum with seven tubes */
      pylon(w, -2.2, 3.72, s * 0.08, s, 1.0, null, 0);
      const pod = part((p, m) => {
        p.add(SW.lathe([[-0.6, 0], [-0.6, 0.16, 1], [-0.45, 0.22, 0.2], [0.5, 0.22, 0.3], [0.5, 0.17, 1]], 16), null, BLK, {});
        p.add(SW.lathe([[0.3, 0.224, 1], [0.4, 0.224, 1]], 16), null, PAL.red[0], {});
        m.add(SW.lathe([[0.46, 0.17], [0.46, 0]], 16), null, PAL.dark, { edge: 0 });
        for (let k = 0; k < 7; k++) { const a = (k * Math.PI) / 3, rr = k === 6 ? 0 : 0.115; m.add(SW.lathe([[0.44, 0.03], [0.5, 0.036, 1], [0.5, 0]], 8), T(0, Math.cos(a) * rr, Math.sin(a) * rr), k % 2 ? PAL.brass : PAL.bronze, {}); }
      }, [s, 6, 6]);
      pod.position.set(-2.15, 3.72, s * (0.08 + 0.2 + 0.22)); pod.scale.x = 1.7; w.add(pod); pods.push(pod);
    }
    const flank = [];
    for (const d of [-9, -25]) for (const s of [1, -1]) {
      const th = s > 0 ? rad(d) : Math.PI - rad(d), n = new V3(), p0 = hull.pt(2.35, th, 0.12, new V3(), n), holder = new THREE.Group(); holder.position.copy(p0); ship.add(holder);
      const g = part((p, m) => {
        p.add(SW.box(0.7, 0.16, 0.16), null, BLK, {}); m.add(SW.lathe([[-0.3, 0], [-0.3, 0.07, 1], [0.3, 0.07, 1], [0.3, 0]], 8), null, PAL.brass, {});
        /* two hoops hold the missile to the flank rail */
        for (const dx of [-0.16, 0.34]) m.add(new THREE.TorusGeometry(0.112, 0.034, 6, 16).rotateY(Math.PI / 2), T(dx, n.y * 0.2, n.z * 0.2), PAL.brass, {});
      }, [d, s, 2]);
      holder.add(g); flank.push({ holder, base: p0.clone(), n: n.clone() });
      slots.push({ parent: holder, kind: 'std', flank: true, pos: n.clone().multiplyScalar(0.2).add(new V3(0.1, 0, 0)), out: n.clone() });
    }
    const missiles = slots.map((sl) => {
      const md = MODEL[sl.kind], g = new THREE.Group(); g.add(reg(new THREE.Mesh(md.p, o.matP), o.matP), reg(new THREE.Mesh(md.m, o.matM), o.matM));
      const flame = glow(0xffb060, g); flame.position.set(-md.L / 2 - 0.2, 0, 0);
      const ms = { g, sl, flame, L: md.L, state: 'ready', t: 0, v: new V3(), smokeT: 0, kind: sl.kind, flank: !!sl.flank, on: true }; sl.parent.add(g); g.position.copy(sl.pos); return ms;
    });
    W.left = missiles.length;
    const total = () => missiles.filter((m) => m.on).length;

    /* ---------- loadouts: drop tanks for the ferry fit, on the lance pylons ---------- */
    const tanks = [];
    for (const [w, s] of wings) {
      const tk = part((p, m) => {
        p.add(SW.lathe([[-1.3, 0], [-1.3, 0.05, 1], [-1.05, 0.19, 0.3], [-0.7, 0.25, 0.3], [0.75, 0.25, 0.3], [1.1, 0.17, 0.3], [1.3, 0.05, 1], [1.3, 0]], 16), null, PAL.cream[2], {});
        p.add(SW.lathe([[0.2, 0.254, 1], [0.42, 0.254, 1]], 16), null, PAL.red[0], {});
        m.add(SW.lathe([[-0.34, 0.253, 1], [-0.3, 0.253, 1]], 16), null, PAL.dark, {});
        m.add(SW.lathe([[0.95, 0.23, 1], [1.0, 0.23, 1]], 16), null, PAL.brass, {});
        fins(m, 3, -1.12, 0.16, 0.34, 0.15, PAL.gun, 0.35, 0);
      }, [s, 9, 3]);
      tk.position.set(-1.35, 1.55, s * (0.1 + 0.2 + 0.25)); w.add(tk); tanks.push(tk);
    }
    /* each fixed store (rocket pods, tanks) slides on or off its pylon */
    const fixed = pods.map((g) => ({ g, home: g.position.x, k: 1, on: true })).concat(tanks.map((g) => ({ g, home: g.position.x, k: 0, on: false })));
    for (const f of fixed) f.isTank = tanks.includes(f.g);
    const LOADS = {
      strike: { name: 'Strike', mis: () => true, pods: true, tanks: false },
      patrol: { name: 'Patrol', mis: (ms) => ms.kind === 'lance' || ms.flank, pods: true, tanks: false },
      ferry: { name: 'Ferry', mis: (ms) => ms.flank, pods: false, tanks: true },
      clean: { name: 'Clean', mis: () => false, pods: false, tanks: false },
    };
    W.LOADS = LOADS; W.loadout = 'strike'; W.ground = true;

    /* ---------- effects: tracers, smoke and sand, flashes ---------- */
    const NB = 72, boltGeo = new THREE.BoxGeometry(1, 0.07, 0.07), boltMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
    const bolts = new THREE.InstancedMesh(boltGeo, boltMat, NB), bolt = [], bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bs = new V3(), bc = new THREE.Color(), XA = new V3(1, 0, 0);
    for (let i = 0; i < NB; i++) { bolt.push({ p: new V3(), v: new V3(), life: 0, len: 1 }); bolts.setMatrixAt(i, bm.makeScale(0, 0, 0)); bolts.setColorAt(i, bc.setRGB(1, 1, 1)); }
    bolts.frustumCulled = false; bolts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(bolts); W.fxObjs.push(bolts);
    let bHead = 0;
    /* spent casings from the chin turret */
    const NC = 36, caseMat = new THREE.MeshStandardMaterial({ color: SW.col('#A07C42'), roughness: 0.4, metalness: 0.85 }); caseMat.onBeforeCompile = SW.fogUniforms;
    const cases = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), caseMat, NC), cs = [], ce = new THREE.Euler();
    for (let i = 0; i < NC; i++) { cs.push({ p: new V3(), v: new V3(), life: 0, a: 0, w: 0 }); cases.setMatrixAt(i, bm.makeScale(0, 0, 0)); }
    cases.frustumCulled = false; cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cases.castShadow = true; scene.add(cases);
    let cHead = 0, heat = 0;
    function casing(side) {
      const c = cs[cHead]; cHead = (cHead + 1) % NC; chinPitch.getWorldPosition(c.p); chinPitch.getWorldQuaternion(wq);
      c.v.set(-0.6 + Math.random() * 0.6, 1.2 + Math.random(), (side ? 1 : -1) * (2.2 + Math.random() * 1.2)).applyQuaternion(wq); c.life = 1.6; c.a = Math.random() * 6; c.w = 8 + Math.random() * 10;
    }
    function batch(n, additive) {
      const geo = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      const iP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      iP.setUsage(THREE.DynamicDrawUsage); iC.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iP', iP); geo.setAttribute('iC', iC); geo.instanceCount = n;
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: 'attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec4 vC; void main(){ vU = uv; vC = iC; vec4 mv = viewMatrix*vec4(iP.xyz, 1.0); mv.xy += position.xy*iP.w; gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float d = length(vU - 0.5)*2.0; gl_FragColor = vec4(vC.rgb, vC.a*smoothstep(1.0, 0.2, d));\n#include <tonemapping_fragment>\n#include <' + ((SW.C && SW.C.chunkEncode) || 'encodings_fragment') + '>\n}' });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = additive ? 3 : 2; scene.add(mesh); W.fxObjs.push(mesh);
      const P = iP.array, C = iC.array, v = new Float32Array(n * 3), col = new Float32Array(n * 3), life = new Float32Array(n), span = new Float32Array(n), s0 = new Float32Array(n), s1 = new Float32Array(n), grav = new Float32Array(n);
      let head = 0;
      return {
        emit(x, y, z, vx, vy, vz, l, r, g, b, a0, a1, gr) { const i = head; head = (head + 1) % n; P[i * 4] = x; P[i * 4 + 1] = y; P[i * 4 + 2] = z; v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz; life[i] = span[i] = l; col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; s0[i] = a0; s1[i] = a1; grav[i] = gr; },
        step(dt, gvx, gvz) {
          const drag = Math.exp(-1.6 * dt);
          for (let i = 0; i < n; i++) {
            const j = i * 3, k = i * 4; if (life[i] <= 0) { P[k + 3] = 0; C[k + 3] = 0; continue; }
            life[i] -= dt; v[j] *= drag; v[j + 2] *= drag; v[j + 1] = v[j + 1] * drag - grav[i] * dt;
            P[k] += (v[j] + gvx) * dt; P[k + 1] += v[j + 1] * dt; P[k + 2] += (v[j + 2] + gvz) * dt;
            const f = 1 - Math.max(0, life[i]) / span[i]; P[k + 3] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(f);
            C[k] = col[j]; C[k + 1] = col[j + 1]; C[k + 2] = col[j + 2]; C[k + 3] = additive ? Math.pow(1 - f, 1.5) * 0.9 : Math.sin(Math.PI * Math.min(1, f * 0.9 + 0.1)) * 0.42;
          }
          iP.needsUpdate = true; iC.needsUpdate = true;
        },
      };
    }
    const smoke = batch(3600, false), fire = batch(180, true);
    /* soft puff: sand falls back, smoke drifts up */
    const puff = (p, vx, vy, vz, life, r, g, b, a0, a1) => { const k = 1 - 0.62 * (S.duskK || 0); smoke.emit(p.x, p.y, p.z, vx, vy, vz, life, r * k, g * k, b * k, a0 || 0.5, a1 || 2.2, r > 1.2 ? 1.3 : -0.35); };
    /* shockwave rings on the sand, and scorch marks that stay with the ground as it moves */
    const rings = [], scorches = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2b0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); W.fxObjs.push(m); rings.push({ m, t: 1, k: 1 }); }
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.visible = false; m.renderOrder = 1; S.ground.add(m); W.fxObjs.push(m); scorches.push({ m, t: 0 }); }
    let ringHead = 0, scorchHead = 0;
    /* explosion: fireball, dark smoke, thrown sand, a ring and a scorch mark. k scales the whole thing */
    function explode(p, k) {
      if (SW.sfx) SW.sfx.boom(k);
      W.lastHit = p.clone();
      flash(p, 2 + 5 * k, 0xffa040);
      for (let i = 0; i < 6 + 14 * k; i++) { const a = Math.random() * 6.283, r = Math.random() * 0.8 * k; fire.emit(p.x + Math.cos(a) * r, p.y + 0.3, p.z + Math.sin(a) * r, Math.cos(a) * 4 * k, 2 + Math.random() * 7 * k, Math.sin(a) * 4 * k, 0.4 + Math.random() * 0.6, 2.0, 0.75 + Math.random() * 0.4, 0.16, 1.2 * k, 5.0 * k, -1); }
      for (let i = 0; i < 4 + 10 * k; i++) { const a = Math.random() * 6.283; smoke.emit(p.x, p.y + 0.5, p.z, Math.cos(a) * 2.5 * k, 2 + Math.random() * 4 * k, Math.sin(a) * 2.5 * k, 2 + Math.random() * 1.6, 0.2, 0.19, 0.18, 1.4 * k, 6.5 * k, -0.6); }
      for (let i = 0; i < 40 * k; i++) { const a = Math.random() * 6.283, s2 = 2 + Math.random() * 9 * k; puff(p, Math.cos(a) * s2, 2 + Math.random() * 9 * k, Math.sin(a) * s2, 1.2 + Math.random() * 1.4, 1.6, 1.3, 0.95, 0.6, 2.8); }
      const R = rings[ringHead]; ringHead = (ringHead + 1) % rings.length; R.m.position.set(p.x, p.y + 0.12, p.z); R.t = 0; R.k = k; R.m.visible = true;
      const Sc = scorches[scorchHead]; scorchHead = (scorchHead + 1) % scorches.length; Sc.m.position.set(p.x - S.ground.position.x, p.y - 0.18, p.z - S.ground.position.z); Sc.m.scale.setScalar(2 + 3.5 * k); Sc.t = 1; Sc.m.visible = true;
    }
    /* targeting laser on the chin turret */
    const laser = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xff2a1a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 }));
    laser.position.set(1.5, 0.09, 0); laser.scale.x = 46; laser.visible = false; chinPitch.add(laser); W.fxObjs.push(laser);
    const flashes = []; for (let i = 0; i < 6; i++) flashes.push({ s: glow(0xffc070), t: 0, size: 1 });
    let fHead = 0;
    const flash = (p, size, hex) => { const f = flashes[fHead]; fHead = (fHead + 1) % flashes.length; f.s.position.copy(p); f.s.material.color.setHex(hex); f.t = 1; f.size = size; f.s.visible = true; };
    const muzzle = chinGuns.map((g) => { const s = glow(0xffc070, g); s.position.set(1.62, 0, 0); return s; }).concat(roofGuns.map((g) => { const s = glow(0x70c8ff, g); s.position.set(1.0, 0, 0); return s; }));
    const heatG = chinGuns.map((gn) => { const s = glow(0xff5a20, gn); s.position.set(1.1, 0, 0); return s; });
    const groundY = (x, z) => Math.max(0, SW.duneH(x - S.ground.position.x, z - S.ground.position.z));
    const wp = new V3(), wd = new V3(), wq = new THREE.Quaternion(), tmp = new V3();
    function shoot(gun, tip, speed, r, g, b, len, rocket) {
      if (SW.sfx) SW.sfx.gun(rocket);
      gun.getWorldPosition(wp); gun.getWorldQuaternion(wq); wd.set(1, 0, 0).applyQuaternion(wq); wp.addScaledVector(wd, tip);
      const i = bHead; bHead = (bHead + 1) % NB; const B = bolt[i];
      B.p.copy(wp); B.v.copy(wd).multiplyScalar(speed); B.life = rocket ? 2.4 : 1.3; B.len = len; B.rocket = !!rocket; bolts.setColorAt(i, bc.setRGB(r, g, b)); bolts.instanceColor.needsUpdate = true;
    }

    /* ---------- controls ---------- */
    const $ = (s) => document.querySelector(s), ui = { arm: $('#wArm'), fire: $('#wFire'), mis: $('#wMis'), n: $('#wCount'), tot: $('#wTotal'), st: $('#wState') };
    const say = (t) => { if (SW.ui && SW.ui.toast) SW.ui.toast(t); };
    let reloadT = 0, launchIdx = 0;
    function sync() {
      if (!ui.arm) return;
      ui.arm.setAttribute('aria-pressed', W.armed); ui.fire.setAttribute('aria-disabled', !W.armed); ui.mis.setAttribute('aria-disabled', !W.armed || W.left === 0);
      ui.fire.setAttribute('aria-pressed', W.firing); ui.n.textContent = W.left; if (ui.tot) ui.tot.textContent = total(); ui.st.textContent = !W.armed ? 'Safe' : reloadT > 0 ? 'Reloading' : 'Armed';
    }
    W.arm = (on) => { W.armed = on === undefined ? !W.armed : !!on; if (!W.armed) W.firing = false; sync(); };
    W.fire = (on) => { if (on && !W.armed) { say('Arm the weapons first'); return; } W.firing = !!on && W.armed; sync(); };
    W.launch = () => {
      if (!W.armed) { say('Arm the weapons first'); return; }
      const ms = missiles.find((m, i) => i >= 0 && m.state === 'ready' && i === launchIdx) || missiles.find((m) => m.state === 'ready');
      if (!ms) { say(total() ? 'Missiles are reloading' : 'No missiles in this loadout'); return; }
      launchIdx = (missiles.indexOf(ms) + 1) % missiles.length;
      ship.updateMatrixWorld(true); scene.attach(ms.g); ms.state = 'drop'; ms.t = 0;
      tmp.copy(ms.sl.out).transformDirection(ms.sl.parent.matrixWorld); ms.v.copy(tmp).multiplyScalar(1.6); ms.v.y -= 1.2;
      W.left--; if (W.left === 0) reloadT = 4.5; sync(); if (SW.sfx) SW.sfx.missile(); if (W.onLaunch) W.onLaunch();
    };
    if (ui.arm) {
      ui.arm.addEventListener('click', () => W.arm());
      ui.mis.addEventListener('click', () => W.launch());
      ui.fire.addEventListener('pointerdown', (e) => { W.fire(true); if (W.firing) ui.fire.setPointerCapture(e.pointerId); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.fire.addEventListener(ev, () => W.fire(false));
      ui.fire.addEventListener('keydown', (e) => { if (e.key === 'Enter') W.fire(true); }); ui.fire.addEventListener('keyup', (e) => { if (e.key === 'Enter') W.fire(false); });
    }
    const typing = (e) => e.metaKey || e.ctrlKey || e.altKey || (SW.ui && SW.ui.isOpen && SW.ui.isOpen()) || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'));
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return; const k = e.key.toLowerCase();
      if (k === 'k') W.arm(); else if (k === 'b') W.launch(); else if (k === ' ') { e.preventDefault(); if (!e.repeat) W.fire(true); }
    }, true);
    window.addEventListener('keyup', (e) => { if (e.key === ' ') W.fire(false); }, true);
    window.addEventListener('blur', () => W.fire(false));

    /* point a turret at a world position: yaw on its base, pitch on its cradle, both within their stops */
    const aq = new THREE.Quaternion(), ad = new V3(), ao = new V3();
    function aimGun(yaw, pitch, tp, ymax, pmin, pmax) { yaw.parent.getWorldQuaternion(aq).invert(); pitch.getWorldPosition(ao); ad.copy(tp).sub(ao).normalize().applyQuaternion(aq); yaw.rotation.y = SW.clamp(Math.atan2(-ad.z, ad.x), -ymax, ymax); pitch.rotation.z = SW.clamp(Math.atan2(ad.y, Math.hypot(ad.x, ad.z)), pmin, pmax); }
    W.fx = { explode, flash, puff, groundY }; W.models = MODEL; W.chinGuns = chinGuns;
    /* ---------- frame ---------- */
    const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    let pT = 0, pSide = 0, armK = 0, fireK = 0, cT = 0, rT = 0, cSide = 0, rSide = 0, recoil = [0, 0, 0, 0];
    /* refill the racks without waiting for them to empty; waits out any missile still in the air */
    W.reload = () => { if (W.left < total() && reloadT <= 0) { reloadT = missiles.some((m) => m.state === 'fly') ? 3 : 0.01; sync(); } };
    W.setLoad = (name, instant) => {
      const L = LOADS[name]; if (!L) return false;
      if (!instant) {
        if (W.armed) { say('Make the weapons safe first'); return false; }
        if (!W.ground) { say('Land, or park in the hangar, to change stores'); return false; }
        if (missiles.some((m) => m.state === 'drop' || m.state === 'fly')) { say('Wait for the missile in the air'); return false; }
      }
      W.loadout = name; let i = 0;
      for (const ms of missiles) {
        const want = !!L.mis(ms); ms.on = want;
        if (want && (ms.state === 'off' || ms.state === 'gone' || ms.state === 'unload')) {
          ms.g.visible = true; ms.sl.parent.add(ms.g); ms.g.quaternion.identity(); ms.g.position.copy(ms.sl.pos); ms.flame.visible = false;
          if (instant) ms.state = 'ready'; else { ms.g.position.x -= 1.2; ms.state = 'load'; ms.t = -(i++) * 0.15; }
        } else if (!want && (ms.state === 'ready' || ms.state === 'load')) {
          if (instant) { ms.g.visible = false; ms.state = 'off'; } else { ms.state = 'unload'; ms.t = -(i++) * 0.1; }
        }
      }
      for (const f of fixed) { f.on = f.isTank ? !!L.tanks : !!L.pods; if (instant) f.k = f.on ? 1 : 0; f.g.visible = f.k > 0.02; f.g.position.x = f.home - (1 - f.k) * 1.4; }
      reloadT = 0; W.left = missiles.filter((m) => m.on && (m.state === 'ready' || m.state === 'load')).length; launchIdx = 0; sync();
      try { localStorage.setItem('sw-load', name); } catch (e) { /* storage blocked */ }
      if (W.onLoad) W.onLoad(name);
      return true;
    };
    { let saved = null; try { saved = localStorage.getItem('sw-load'); } catch (e) { /* storage blocked */ } W.setLoad(LOADS[saved] ? saved : 'strike', true); }
    W.debug = () => ({ bolts: bolt.filter((b) => b.life > 0).length, states: missiles.map((m) => m.state).join(','), stores: fixed.map((f) => (f.isTank ? 'tank' : 'pod') + (f.g.visible ? '@' + f.g.position.x.toFixed(2) : ':hidden')).join(' ') });
    W.update = function (u) {
      const dt = u.dt, t = u.time, hdr = u.hdr ? 2.2 : 1;
      armK = damp(armK, W.armed ? 1 : 0, 4, dt); fireK = damp(fireK, W.firing ? 1 : 0, 9, dt);
      chin.position.y = chinY - u.ex * 1.7; roof.position.y = roofP.y + u.ex * 1.5;
      for (const f of flank) f.holder.position.copy(f.base).addScaledVector(f.n, u.ex * 1.6);
      chinDrop.position.y = SW.lerp(0.33, -0.1, armK);
      const scan = u.reduce ? 0 : armK * (1 - fireK);
      chinYaw.rotation.y = Math.sin(t * 0.55) * 0.6 * scan; chinPitch.rotation.z = SW.lerp(0, -0.075, fireK) * armK;
      roofYaw.rotation.y = (u.reduce ? 0 : Math.sin(t * 0.4 + 1) * 1.1 * scan); roofPitch.rotation.z = SW.lerp(0.1, 0.05, fireK) + 0.25 * scan * (0.5 + 0.5 * Math.sin(t * 0.7));
      /* with a target up, both turrets swing onto it instead of scanning */
      { const tp = W.aim && armK > 0.5 ? W.aim() : null; if (tp) { aimGun(chinYaw, chinPitch, tp, 0.8, -0.3, 0.24); aimGun(roofYaw, roofPitch, tp, 1.2, -0.12, 0.5); } }
      ship.updateMatrixWorld(true);
      /* guns: the chin barrels alternate, the roof pair fires a slower pulse */
      if (W.firing && armK > 0.9) {
        cT -= dt; rT -= dt;
        if (cT <= 0) { cT = 0.085; cSide ^= 1; shoot(chinGuns[cSide], 1.6, 230, 1.0, 0.62, 0.18, 2.4); recoil[cSide] = 1; casing(cSide); heat = Math.min(1, heat + 0.05); }
        if (rT <= 0) { rT = 0.17; rSide ^= 1; shoot(roofGuns[rSide], 1.0, 200, 0.3, 0.75, 1.0, 1.8); recoil[2 + rSide] = 1; }
      }
      for (let i = 0; i < 4; i++) {
        recoil[i] = Math.max(0, recoil[i] - dt * 9);
        const g = i < 2 ? chinGuns[i] : roofGuns[i - 2]; g.position.x = (i < 2 ? 0 : 0.1) - recoil[i] * 0.14;
        const s = muzzle[i]; s.visible = recoil[i] > 0.02; s.material.opacity = recoil[i]; const z = (i < 2 ? 1.5 : 0.9) * (0.5 + recoil[i]); s.scale.set(z, z, 1); s.material.color.setHex(i < 2 ? 0xffc070 : 0x70c8ff).multiplyScalar(hdr);
      }
      /* rocket pods ripple while the guns fire; arming lights blink on every pylon; the laser shows best after dark */
      const night = S.duskK || 0;
      if (W.firing && armK > 0.9) { pT -= dt; if (pT <= 0) { pT = 0.13; pSide ^= 1; if (pods[pSide]) shoot(pods[pSide], 0.95, 135, 1.0, 0.72, 0.38, 1.3, true); } }
      arms.forEach((l, i) => { const k = armK * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7)); l.visible = k > 0.03; l.material.opacity = k; const z = 0.3 + 0.4 * night; l.scale.set(z, z, 1); l.material.color.setHex(0xff3018).multiplyScalar(hdr); });
      laser.visible = armK > 0.05; laser.material.opacity = armK * (0.16 + 0.6 * night);
      /* things left behind (smoke, sand, impacts) drift with the ground as the ship moves */
      const gvx = -u.speed * Math.cos(u.yaw), gvz = u.speed * Math.sin(u.yaw);
      for (let i = 0; i < NB; i++) {
        const B = bolt[i]; if (B.life <= 0) continue;
        B.life -= dt; B.p.addScaledVector(B.v, dt);
        if (!B.rocket && W.onBolt && W.onBolt(B.p)) { B.life = 0; flash(B.p, 1.4, 0xffd090); bolts.setMatrixAt(i, bm.makeScale(0, 0, 0)); continue; }
        const gy = groundY(B.p.x, B.p.z);
        if (B.rocket) { B.v.y -= 7 * dt; if (!u.reduce) { const n = Math.max(1, Math.ceil((135 * dt) / 0.7)); for (let q = 0; q < n; q++) { tmp.copy(B.p).addScaledVector(B.v, (-dt * q) / n); puff(tmp, 0, 0.3, 0, 0.6, 0.86, 0.85, 0.84, 0.7, 1.7); } } }
        if (B.p.y <= gy + 0.05) { B.life = 0; B.p.y = gy + 0.1; if (B.rocket) explode(B.p, 0.32); else for (let k = 0; k < 3; k++) puff(B.p, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3, 0.7 + Math.random() * 0.5, 1.6, 1.3, 0.95, 0.4, 1.7); }
        if (B.life <= 0) { bolts.setMatrixAt(i, bm.makeScale(0, 0, 0)); continue; }
        bq.setFromUnitVectors(XA, tmp.copy(B.v).normalize()); bolts.setMatrixAt(i, bm.compose(B.p, bq, bs.set(B.len, 1, 1)));
      }
      bolts.instanceMatrix.needsUpdate = true; boltMat.color.setScalar(u.hdr ? 1.25 : 1);
      /* missiles: drop clear, light, climb a little, then arc down onto the dunes */
      for (const ms of missiles) {
        if (ms.state === 'ready') { ms.flame.visible = false; continue; }
        if (ms.state === 'gone' || ms.state === 'load' || ms.state === 'off' || ms.state === 'unload') continue;
        ms.t += dt; const g = ms.g;
        if (ms.state === 'drop') {
          ms.v.y -= 6 * dt; g.position.addScaledVector(ms.v, dt);
          if (ms.t > 0.22) { ms.state = 'fly'; wd.set(1, 0, 0).applyQuaternion(g.quaternion); ms.v.copy(wd).multiplyScalar(26); ms.v.y += 3.5; flash(g.position, 1.6 + ms.L * 0.5, 0xffb060); }
        } else {
          wd.copy(ms.v).normalize(); const sp = Math.min(84, ms.v.length() + 130 * dt); ms.v.copy(wd).multiplyScalar(sp);
          /* with a target in the air the missile steers for it; otherwise it arcs down onto the dunes */
          { const tp = W.seek && ms.t > 0.3 ? W.seek(g.position) : null; if (tp) { tmp.copy(tp).sub(g.position).normalize(); wd.lerp(tmp, Math.min(1, 4.5 * dt)).normalize(); ms.v.copy(wd).multiplyScalar(sp); } else ms.v.y -= (ms.t > 0.5 ? 27 : 3) * dt; }
          g.position.addScaledVector(ms.v, dt); g.quaternion.setFromUnitVectors(XA, tmp.copy(ms.v).normalize());
          ms.flame.visible = true; ms.flame.material.opacity = 0.9; const fz = 1.1 + 0.3 * Math.sin(t * 60); ms.flame.scale.set(fz, fz, 1); ms.flame.material.color.setHex(0xffb060).multiplyScalar(hdr);
          if (!u.reduce) { const step = sp * dt, n = Math.max(1, Math.ceil(step / 0.7)); for (let q = 0; q < n; q++) { tmp.copy(g.position).addScaledVector(wd, -ms.L / 2 - 0.3 - (q / n) * step); puff(tmp, (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 0.8, 0.84, 0.83, 0.82, 0.8 + ms.L * 0.1, 2.4 + ms.L * 0.4); } }
          const gy = groundY(g.position.x, g.position.z);
          const hitT = W.onMissile ? W.onMissile(g.position) : false;
          if (hitT || g.position.y <= gy + 0.1 || ms.t > 5) {
            if (!hitT) { g.position.y = gy + 0.3; explode(g.position, 0.7 + ms.L * 0.25); }
            ms.state = 'gone'; g.visible = false; ms.flame.visible = false;
          }
        }
      }
      /* reload: fresh missiles slide back onto their mounts one at a time */
      if (reloadT > 0) {
        reloadT -= dt;
        if (reloadT <= 0) { missiles.forEach((ms, i) => { if (!ms.on) return; ms.g.visible = true; ms.sl.parent.add(ms.g); ms.g.quaternion.identity(); ms.g.position.copy(ms.sl.pos); ms.g.position.x -= 1.2; ms.state = 'load'; ms.t = -i * 0.18; }); W.left = total(); launchIdx = 0; sync(); }
      }
      /* loadout changes: stores slide back off their rails, or on */
      W.ground = (u.mode === 'landed' || u.mode === 'hangar') && !(u.alt > 0.3);
      for (const ms of missiles) if (ms.state === 'unload') { ms.t += dt; if (ms.t > 0) { ms.g.position.x = damp(ms.g.position.x, ms.sl.pos.x - 1.4, 6, dt); if (ms.t > 0.7) { ms.g.visible = false; ms.state = 'off'; } } }
      for (const f of fixed) { f.k = u.reduce ? (f.on ? 1 : 0) : damp(f.k, f.on ? 1 : 0, 4, dt); f.g.visible = f.k > 0.02; f.g.position.x = f.home - (1 - f.k) * 1.4; }
      for (const ms of missiles) if (ms.state === 'load') { ms.t += dt; if (ms.t > 0) { ms.g.position.x = damp(ms.g.position.x, ms.sl.pos.x, 7, dt); if (ms.t > 0.8) { ms.g.position.copy(ms.sl.pos); ms.state = 'ready'; } } }
      smoke.step(dt, gvx, gvz); fire.step(dt, gvx, gvz);
      heat = Math.max(0, heat - dt * 0.22);
      for (const s of heatG) { s.visible = heat > 0.03; s.material.opacity = heat * 0.85; s.scale.set(1.5, 0.24, 1); s.material.color.setHex(0xff5a20).multiplyScalar(hdr); }
      for (let i = 0; i < NC; i++) {
        const c = cs[i]; if (c.life <= 0) continue;
        c.life -= dt; c.v.y -= 12 * dt; c.p.addScaledVector(c.v, dt); c.p.x += gvx * dt; c.p.z += gvz * dt; c.a += c.w * dt;
        const padX = c.p.x - S.ground.position.x, padZ = c.p.z - S.ground.position.z, floor = Math.max(groundY(c.p.x, c.p.z), padX * padX + padZ * padZ < 169 ? SW.DECK_H || 0 : 0) + 0.04;
        if (c.p.y < floor) { c.p.y = floor; c.v.multiplyScalar(0.35); c.v.y = Math.abs(c.v.y) * 0.6; c.w *= 0.5; }
        if (c.life <= 0) { cases.setMatrixAt(i, bm.makeScale(0, 0, 0)); continue; }
        cases.setMatrixAt(i, bm.compose(c.p, bq.setFromEuler(ce.set(c.a, c.a * 0.7, 1.2)), bs.set(1, 1, 1)));
      }
      cases.instanceMatrix.needsUpdate = true;
      for (const R of rings) { if (R.t >= 1) { R.m.visible = false; continue; } R.t += dt * 1.7; R.m.position.x += gvx * dt; R.m.position.z += gvz * dt; R.m.scale.setScalar(R.k * (1.5 + R.t * 17)); R.m.material.opacity = Math.max(0, 1 - R.t) * 0.4; }
      for (const Sc of scorches) { if (Sc.t <= 0) { Sc.m.visible = false; continue; } Sc.t -= dt / 40; Sc.m.material.opacity = Math.min(1, Sc.t * 3) * 0.6; }
      for (const f of flashes) { if (f.t <= 0) { f.s.visible = false; continue; } f.t -= dt * 3.2; f.s.position.x += gvx * dt; f.s.position.z += gvz * dt; const z = f.size * (1.3 - f.t * 0.5); f.s.scale.set(z, z, 1); f.s.material.opacity = Math.max(0, f.t); f.s.material.color.multiplyScalar(1); }
    };
    sync();
    return W;
  };
})();
