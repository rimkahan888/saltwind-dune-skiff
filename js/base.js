/* base.js: a round landing platform set in the sand, with edge lights, a beacon mast, fuel tanks, a ramp,
   and two ground crew: a marshal with lit wands and a fueller with a hose. It rides on the ground mesh, so it
   falls behind in cruise and is back under the ship at every landing site. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  SW.DECK_H = 0.9;

  SW.buildBase = function (o) {
    const S = o.S, H = SW.DECK_H, R = 13, B = { fxObjs: [] };
    const root = new THREE.Group(); S.ground.add(root);
    const std = (hex, rough, metal) => { const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, metalness: metal || 0 }); m.onBeforeCompile = SW.fogUniforms; return m; };
    const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || root).add(m); return m; };
    const cap = (r, l) => (THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(r, l, 4, 10) : new THREE.CylinderGeometry(r, r, l + 2 * r, 10));

    /* ---------- deck: one painted texture for the slabs, hazard ring and landing marks ---------- */
    const N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), c = N / 2, rr = (f) => f * c, rnd = SW.rng(404);
    function paint(face) {
      g.fillStyle = '#948D80'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '40,36,30' : '230,220,200') + ',' + (0.03 + rnd() * 0.06) + ')'; const s = 2 + rnd() * 9; g.fillRect(rnd() * N, rnd() * N, s, s); }
      g.strokeStyle = 'rgba(40,36,30,0.28)'; g.lineWidth = 3;
      for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(0, (k * N) / 8); g.lineTo(N, (k * N) / 8); g.moveTo((k * N) / 8, 0); g.lineTo((k * N) / 8, N); g.stroke(); }
      const ring = (r, w, col, dash) => { g.beginPath(); g.arc(c, c, rr(r), 0, Math.PI * 2); g.lineWidth = rr(w); g.strokeStyle = col; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
      ring(0.9, 0.07, '#1B1C1F'); ring(0.9, 0.07, '#D44A3A', [rr(0.118), rr(0.118)]);
      ring(0.58, 0.022, '#EFE4CC'); ring(0.2, 0.035, '#D44A3A');
      g.strokeStyle = '#EFE4CC'; g.lineWidth = rr(0.022);
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; g.beginPath(); g.moveTo(c + Math.cos(a) * rr(0.3), c + Math.sin(a) * rr(0.3)); g.lineTo(c + Math.cos(a) * rr(0.58), c + Math.sin(a) * rr(0.58)); g.stroke(); }
      g.fillStyle = '#1B1C1F'; g.font = rr(0.15) + 'px ' + face; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('07', c, c + rr(0.01));
      g.save(); g.translate(c, c); g.rotate(Math.PI / 2); g.fillStyle = '#EFE4CC'; g.font = rr(0.06) + 'px ' + face; g.fillText('SALTWIND  OUTPOST', 0, rr(0.72)); g.restore();
      /* stains, scorch and drifted sand */
      for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = rnd() * rr(0.8), x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, s = rr(0.04 + rnd() * 0.1), gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(30,26,22,' + (0.12 + rnd() * 0.2) + ')'); gr.addColorStop(1, 'rgba(30,26,22,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
      const sand = g.createRadialGradient(c, c, rr(0.8), c, c, rr(1.02)); sand.addColorStop(0, 'rgba(201,154,94,0)'); sand.addColorStop(1, 'rgba(201,154,94,0.85)'); g.fillStyle = sand; g.fillRect(0, 0, N, N);
    }
    const tex = SW.C.srgb(new THREE.CanvasTexture(cv)); tex.anisotropy = 8;
    paint('Impact, "Arial Narrow", sans-serif');
    if (document.fonts && document.fonts.load) document.fonts.load('400 100px Anton').then(() => { paint('Anton, Impact, sans-serif'); tex.needsUpdate = true; }).catch(() => {});
    const deckMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }); deckMat.onBeforeCompile = SW.fogUniforms;
    const concrete = std('#857E72', 0.95), steel = std('#3A3632', 0.5, 0.7), cream = std('#D6C7A4', 0.7), coral = std('#D44A3A', 0.65), dark = std('#1B1C1F', 0.7);
    const deck = add(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), deckMat, 0, H, 0); deck.castShadow = false;
    add(new THREE.CylinderGeometry(R, R + 1.3, H + 0.8, 72, 1, true), concrete, 0, (H - 0.8) / 2, 0);
    /* ---------- fittings ---------- */
    const glowTex = SW.glowTex();
    const glow = (hex, x, y, z, parent) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.set(x, y, z); (parent || root).add(s); B.fxObjs.push(s); return s; };
    const lamps = [], poolGeo = new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffb060, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false });
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8, x = Math.cos(a) * (R - 0.5), z = Math.sin(a) * (R - 0.5); add(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 10), steel, x, H + 0.15, z); lamps.push(glow(0xffc060, x, H + 0.36, z)); const pm = new THREE.Mesh(poolGeo, poolMat); pm.position.set(x * 0.9, H + 0.04, z * 0.9); root.add(pm); B.fxObjs.push(pm); }
    add(new THREE.CylinderGeometry(0.09, 0.14, 6, 10), steel, -8.6, H + 3, -8.6); add(new THREE.BoxGeometry(0.7, 0.5, 0.7), steel, -8.6, H + 0.25, -8.6);
    add(new THREE.BoxGeometry(1.5, 0.06, 0.06), steel, -8.6, H + 5.2, -8.6);
    const beacon = glow(0xff3020, -8.6, H + 6.15, -8.6);
    add(new THREE.CylinderGeometry(0.85, 0.85, 2.3, 20), cream, 3.4, H + 1.15, 10.6); add(new THREE.CylinderGeometry(0.87, 0.87, 0.3, 20), coral, 3.4, H + 1.7, 10.6); add(new THREE.SphereGeometry(0.85, 20, 10, 0, 6.283, 0, 1.5708), cream, 3.4, H + 2.3, 10.6).scale.y = 0.45;
    add(new THREE.CylinderGeometry(0.62, 0.62, 1.7, 18), dark, 5.1, H + 0.85, 10.0); add(new THREE.CylinderGeometry(0.64, 0.64, 0.12, 18), coral, 5.1, H + 1.3, 10.0);
    add(new THREE.BoxGeometry(1.0, 0.7, 0.8), steel, 1.9, H + 0.35, 10.9); add(new THREE.BoxGeometry(0.9, 0.5, 0.7), cream, -6.4, H + 0.25, 9.4); add(new THREE.BoxGeometry(0.7, 0.45, 0.7), coral, -7.3, H + 0.22, 8.6);
    /* fuel hose: run out to the belly when connected, coiled by the tanks otherwise */
    const hosePts = [[3.4, H + 0.5, 9.75], [3.2, H + 0.07, 8.3], [2.5, H + 0.07, 6.7], [1.95, H + 1.12, 5.35], [1.55, H + 1.7, 3.7], [1.2, H + 1.86, 2.35]].map((p) => new V3(p[0], p[1], p[2]));
    const hose = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hosePts), 40, 0.055, 8, false), dark, 0, 0, 0);
    const coil = add(new THREE.TorusGeometry(0.42, 0.06, 8, 24).rotateX(Math.PI / 2), dark, 2.6, H + 0.07, 9.6); hose.userData.dyn = coil.userData.dyn = true; add(new THREE.TorusGeometry(0.36, 0.06, 8, 24).rotateX(Math.PI / 2), dark, 0, 0.11, 0, coil);

    /* the hangar on the port side, built with the same helpers */
    const hangar = SW.buildHangar ? SW.buildHangar({ root, H, R, std, add, glow }) : null;

    /* ---------- ground crew ---------- */
    const suit = std('#D9822B', 0.8), band = std('#EFE4CC', 0.7), boots = std('#2C2D31', 0.8), skin = std('#C79A6B', 0.7), helmetM = std('#E4DAC2', 0.4);
    const wandMat = new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false });
    /* a figure about 1.78 tall facing +z: jointed arms and legs (shoulder, elbow, hip, knee), a hi-vis vest with
       reflective bands over work clothes, gloves, boots, and a helmet with a brim, ear defenders and dark glasses.
       look: 0 marshal, 1 fueller, 2 mechanic, 3 crew chief */
    const LOOKS = [
      { top: '#D9822B', vest: '#E8A21C', legs: '#2F3540', hat: '#EFE4CC' },
      { top: '#B8402E', vest: '#D9822B', legs: '#B8402E', hat: '#E2B23C' },
      { top: '#8D8674', vest: '#8D8674', legs: '#55606E', hat: '#3A3F47' },
      { top: '#2F3D52', vest: '#EFE4CC', legs: '#2F3540', hat: '#D44A3A' },
    ].map((L) => ({ top: std(L.top, 0.85), vest: std(L.vest, 0.75), legs: std(L.legs, 0.85), hat: std(L.hat, 0.4) }));
    const glove = std('#1F2024', 0.7), glassM = std('#12161A', 0.2, 0.5), reflect = std('#F4EFD8', 0.35, 0.3);
    function person(wands, look) {
      const K = LOOKS[look || 0], P = new THREE.Group(), part = (geo, mat, x, y, z, parent) => add(geo, mat, x, y, z, parent || P);
      const squash = (m, sx, sz) => { m.scale.set(sx, 1, sz); return m; };
      /* hips, tapered torso, shoulders */
      squash(part(cap(0.1, 0.16).rotateZ(Math.PI / 2), K.legs, 0, 0.97, 0), 1, 0.85);
      squash(part(new THREE.CylinderGeometry(0.19, 0.155, 0.5, 14), K.vest, 0, 1.27, 0), 1, 0.68);
      squash(part(cap(0.085, 0.26).rotateZ(Math.PI / 2), K.vest, 0, 1.5, 0), 1, 0.9);
      for (const y of [1.14, 1.3]) squash(part(new THREE.CylinderGeometry(0.19 - (1.52 - y) * 0.09 + 0.012, 0.19 - (1.52 - y) * 0.09 + 0.004, 0.045, 14), reflect, 0, y, 0), 1, 0.7);
      for (const x of [-0.08, 0.08]) for (const z of [-1, 1]) part(new THREE.BoxGeometry(0.04, 0.24, 0.012), reflect, x, 1.41, z * 0.123);
      part(new THREE.BoxGeometry(0.12, 0.16, 0.05), boots, 0.02, 1.36, -0.145); part(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5), boots, 0.07, 1.52, -0.15);
      /* neck, head, helmet with a brim, ear defenders, glasses */
      part(new THREE.CylinderGeometry(0.048, 0.055, 0.09, 10), skin, 0, 1.6, 0);
      const head = part(new THREE.SphereGeometry(0.1, 16, 12), skin, 0, 1.7, 0.005); head.scale.set(0.92, 1.12, 1);
      part(new THREE.SphereGeometry(0.118, 16, 8, 0, 6.283, 0, 1.5), K.hat, 0, 1.728, 0); part(new THREE.CylinderGeometry(0.135, 0.14, 0.014, 16), K.hat, 0, 1.738, 0.035);
      part(new THREE.BoxGeometry(0.03, 0.012, 0.2), reflect, 0, 1.842, 0).rotation.x = 0.1;
      for (const sx of [-1, 1]) part(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 10).rotateZ(Math.PI / 2), boots, sx * 0.105, 1.7, -0.005);
      part(new THREE.TorusGeometry(0.108, 0.01, 5, 14, Math.PI), boots, 0, 1.71, -0.005);
      part(new THREE.BoxGeometry(0.15, 0.036, 0.02), glassM, 0, 1.715, 0.092);
      /* limbs: each has an upper pivot (returned) and a lower one for the elbow or knee */
      const limb = (x, y, r1, l1, r2, l2, m1, m2, bend) => {
        const piv = new THREE.Group(); piv.position.set(x, y, 0); P.add(piv); part(cap(r1, l1), m1, 0, -l1 / 2 - r1 * 0.6, 0, piv);
        const low = new THREE.Group(); low.position.set(0, -l1 - r1 * 1.2, 0); low.rotation.x = bend; piv.add(low); part(cap(r2, l2), m2, 0, -l2 / 2 - r2 * 0.5, 0, low);
        piv.low = low; return piv;
      };
      const legs = [-1, 1].map((s) => { const l = limb(s * 0.095, 0.93, 0.072, 0.3, 0.058, 0.3, K.legs, K.legs, 0.1); part(new THREE.BoxGeometry(0.105, 0.085, 0.24), boots, 0, -0.42, 0.045, l.low); part(new THREE.BoxGeometry(0.11, 0.1, 0.11), boots, 0, -0.36, -0.01, l.low); return l; });
      const arms = [-1, 1].map((s) => { const a = limb(s * 0.262, 1.5, 0.052, 0.22, 0.043, 0.2, K.top, K.top, -0.3); a.rotation.z = s * 0.06; part(new THREE.SphereGeometry(0.047, 10, 8), glove, 0, -0.275, 0, a.low); return a; });
      if (wands) for (const a of arms) part(new THREE.CylinderGeometry(0.022, 0.028, 0.5, 8), wandMat, 0, -0.55, 0, a.low);
      P.userData.dyn = true; root.add(P); return { P, legs, arms, pos: new V3(), face: 0 };
    }
    const marshal = person(true, 0), fueller = person(false, 1);
    /* a mechanic at the workbench inside the hangar */
    { const mech = person(false, 2); if (hangar) hangar.group.add(mech.P); mech.P.position.set(-10.55, H, -(R + 6.2) - 6); mech.P.rotation.y = -Math.PI / 2; mech.arms[0].rotation.x = -1.0; mech.arms[1].rotation.x = -0.8; }
    /* a crew chief with a clipboard by the second skiff's bay */
    let chief = null;
    let bayHose = null, parkT = 9; const CH = { away: new V3(), work: new V3(), look: new V3() };
    if (hangar && hangar.bay) {
      const bx = hangar.bay.x, bz = hangar.bay.z;
      chief = person(false, 3); hangar.group.add(chief.P); CH.away.set(bx - 5.4, H, bz + 5.0); CH.work.set(bx - 2.6, H, bz + 2.2); CH.look.set(bx, H, bz); chief.pos.copy(CH.work);
      chief.arms[0].low.rotation.x = -1.3; add(new THREE.BoxGeometry(0.24, 0.02, 0.32), band, 0.02, -0.3, 0.05, chief.arms[0].low).rotation.x = 1.2;
      /* the bowser's hose, run out to the second skiff's belly while it sits on its bay */
      const pts = [[bx - 6.5, H + 1.0, bz + 0.1], [bx - 5.8, H + 0.08, bz + 0.4], [bx - 3.6, H + 0.07, bz - 0.2], [bx - 2.0, H + 0.9, bz - 0.6], [bx - 1.3, H + 1.95, bz - 0.7]].map((p) => new V3(p[0], p[1], p[2]));
      bayHose = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.05, 8, false), dark, 0, 0, 0, hangar.group); bayHose.userData.dyn = true;
    }
    /* someone to drive the tug: seated, hands on the wheel */
    if (hangar && hangar.tug) { const d = person(false, 2); hangar.tug.add(d.P); d.P.position.set(-0.52, 0.12, 0); d.P.rotation.y = Math.PI / 2; for (const l of d.legs) { l.rotation.x = -1.45; l.low.rotation.x = 1.35; } for (const a of d.arms) { a.rotation.x = -0.75; a.low.rotation.x = -0.75; } }
    const HOME = { m: new V3(10.4, H, 0), f: new V3(2.0, H, 5.9) }, RIM = { m: new V3(9.3, H, -8.4), f: new V3(6.6, H, 9.6) };
    marshal.pos.copy(RIM.m); fueller.pos.copy(RIM.f);
    const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), d = new V3();
    function walk(c, target, look, dt, t) {
      d.copy(target).sub(c.pos); const dist = d.length(), moving = dist > 0.06;
      if (moving) { c.pos.addScaledVector(d, Math.min(1, (1.7 * dt) / dist)); c.face = Math.atan2(d.x, d.z); } else c.face = Math.atan2(look.x - c.pos.x, look.z - c.pos.z);
      c.P.position.copy(c.pos); c.P.position.y += moving ? Math.abs(Math.sin(t * 7)) * 0.04 : 0;
      let dr = c.face - c.P.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); c.P.rotation.y += dr * (1 - Math.exp(-8 * dt));
      const sw = moving ? Math.sin(t * 7) * 0.6 : 0; c.legs[0].rotation.x = damp(c.legs[0].rotation.x, sw, 12, dt); c.legs[1].rotation.x = damp(c.legs[1].rotation.x, -sw, 12, dt);
      /* the trailing leg bends at the knee */
      for (const l of c.legs) l.low.rotation.x = 0.1 + Math.max(0, l.rotation.x) * 1.1;
      return moving;
    }
    const SHIP = new V3(0, H, 0), PORT = new V3(1.2, H, 2.3), FAR = { m: new V3(), f: new V3() };
    let conn = 0, waveT = 0;
    /* u: dt, time, mode, alt, armed, hdr, reduce */
    B.update = function (u) {
      const dt = u.dt, t = u.time, night = S.duskK || 0, away = u.armed || u.mode !== 'landed';
      /* while the ship is coming down the marshal stops where they stand and waves it in, then walks over once it has settled */
      waveT = !away && u.alt > 0.12 ? 1.6 : Math.max(0, waveT - dt);
      /* with the weapons live they turn their backs on the ship */
      const backM = FAR.m.copy(marshal.pos).multiplyScalar(3), backF = FAR.f.copy(fueller.pos).multiplyScalar(3);
      const mMove = walk(marshal, away ? RIM.m : waveT > 0 ? marshal.pos : HOME.m, u.armed ? backM : SHIP, dt, t), fMove = walk(fueller, away ? RIM.f : HOME.f, u.armed ? backF : away ? SHIP : PORT, dt, t);
      /* marshal: wands up and waving while the ship comes down, lowered once it is on the deck */
      const guiding = !away && !mMove && waveT > 0 && !u.reduce, up = guiding ? 2.5 + Math.sin(t * 5) * 0.45 : mMove ? Math.sin(t * 7) * 0.3 : 0.14;
      marshal.arms[0].rotation.z = damp(marshal.arms[0].rotation.z, -up * (guiding || !mMove ? 1 : 0), 8, dt); marshal.arms[1].rotation.z = damp(marshal.arms[1].rotation.z, up * (guiding || !mMove ? 1 : 0), 8, dt);
      marshal.arms[0].rotation.x = mMove ? Math.sin(t * 7) * 0.4 : 0; marshal.arms[1].rotation.x = mMove ? -Math.sin(t * 7) * 0.4 : 0;
      /* fueller: holds the hose to the ship once it has settled */
      const want = !away && !fMove && u.alt < 0.06 ? 1 : 0; conn = damp(conn, want, 3, dt);
      hose.visible = conn > 0.5; coil.visible = !hose.visible;
      fueller.arms[1].rotation.x = damp(fueller.arms[1].rotation.x, fMove ? -Math.sin(t * 7) * 0.4 : -1.25 * conn, 8, dt); fueller.arms[0].rotation.x = damp(fueller.arms[0].rotation.x, fMove ? Math.sin(t * 7) * 0.4 : -0.5 * conn, 8, dt);
      /* lights: brighter after dark; the beacon blinks */
      const k = 0.3 + 0.7 * night, hdr = u.hdr ? 2 : 1;
      poolMat.opacity = 0.5 * night;
      for (const l of lamps) { const z = 0.5 + 0.9 * night; l.scale.set(z, z, 1); l.material.opacity = k; l.material.color.setHex(0xffc060).multiplyScalar(hdr); }
      const bl = (t % 1.4) < 0.18 ? 1 : 0.12; beacon.material.opacity = bl; const bz = 0.7 + 1.1 * night; beacon.scale.set(bz, bz, 1); beacon.material.color.setHex(0xff3020).multiplyScalar(hdr);
      if (hangar) hangar.update(u, night, hdr);
      /* crew brace when the weapons are live: a crouch with hands over the ear defenders */
      for (const [c, mv] of [[marshal, mMove], [fueller, fMove]]) {
        c.brace = damp(c.brace || 0, u.armed && !mv ? 1 : 0, 5, dt); const k = c.brace;
        for (const a of c.arms) a.low.rotation.x = -0.3 - 1.8 * k;
        if (k > 0.02) { for (const a of c.arms) { a.rotation.x = a.rotation.x * (1 - k) - 2.3 * k; a.rotation.z = (a.position.x < 0 ? -1 : 1) * (0.06 + 0.3 * k); } for (const l of c.legs) { l.rotation.x = -1.05 * k; l.low.rotation.x = 0.1 + 1.75 * k; } c.P.position.y -= 0.36 * k; c.P.rotation.x = 0.3 * k; } else c.P.rotation.x = 0;
      }
      /* the crew chief works at the second skiff while it is parked and stands well back when it starts up */
      if (chief) {
        const live = u.wing > 0.004; parkT = live ? 0 : parkT + dt;
        const cMove = walk(chief, live || parkT < 4 ? CH.away : CH.work, CH.look, dt, t);
        chief.arms[0].rotation.x = damp(chief.arms[0].rotation.x, cMove ? Math.sin(t * 7) * 0.2 - 0.5 : -1.15, 8, dt);
        chief.arms[1].rotation.x = damp(chief.arms[1].rotation.x, cMove ? -Math.sin(t * 7) * 0.4 : live ? -2.6 : -0.9 + Math.sin(t * 2.3) * 0.12 * (Math.sin(t * 0.31) > 0.2 ? 1 : 0), 8, dt);
        if (live && !cMove && !u.reduce) chief.arms[1].rotation.z = Math.sin(t * 6) * 0.35; else chief.arms[1].rotation.z = 0.06;
        if (bayHose) bayHose.visible = !live && parkT > 6;
      }
      wandMat.color.setHex(0xffb040).multiplyScalar((0.7 + 0.6 * night) * hdr);
    };
    /* Everything on the base that never moves is welded into one mesh per material, so several hundred small
       parts cost a handful of draw calls. Anything marked dyn (crew, tug, radar, windsock, hose) is left alone,
       as are see-through parts. The hangar is welded separately so it can still be hidden as a whole. */
    function weld(top, skip) {
      top.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(top.matrixWorld).invert(), buckets = new Map();
      const walk = (o) => {
        if (o !== top && (o.userData.dyn || o === skip)) return;
        if (o.isMesh && !o.isInstancedMesh && o.visible && o.material && !o.material.transparent && !o.children.length && o.geometry.attributes.normal) {
          const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
          if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
          buckets.get(key).list.push(o); return;
        }
        for (const c of o.children.slice()) walk(c);
      };
      walk(top);
      const rel = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new V3();
      for (const b of buckets.values()) {
        if (b.list.length < 2) continue;
        const geos = b.list.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry)), total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
        const P = new Float32Array(total * 3), N = new Float32Array(total * 3), UV = new Float32Array(total * 2); let k = 0;
        b.list.forEach((o, i) => {
          const g = geos[i], pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
          rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel);
          for (let j = 0; j < pa.count; j++, k++) {
            v.fromBufferAttribute(pa, j).applyMatrix4(rel); P[k * 3] = v.x; P[k * 3 + 1] = v.y; P[k * 3 + 2] = v.z;
            v.fromBufferAttribute(na, j).applyMatrix3(nm).normalize(); N[k * 3] = v.x; N[k * 3 + 1] = v.y; N[k * 3 + 2] = v.z;
            if (ua) { UV[k * 2] = ua.getX(j); UV[k * 2 + 1] = ua.getY(j); }
          }
          if (g !== o.geometry) g.dispose(); o.geometry.dispose(); o.parent.remove(o);
        });
        const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
        const m = new THREE.Mesh(mg, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; top.add(m);
      }
    }
    if (hangar) weld(hangar.group, null);
    weld(root, hangar ? hangar.group : null);
    B.park = (y) => (hangar ? hangar.park(y) : null);
    /* the base is only out on the sand at its own site; other stops along the way are someone else's */
    B.setHome = (on) => { root.visible = on; };
    B.person = person;
    B.towReady = () => !hangar || hangar.hooked();
    B.inHangar = (p) => !!hangar && hangar.inside(p);
    return B;
  };
})();
