/* wingman.js: a second skiff. It sits cold on the apron beside the hangar, and when the first ship gets under
   way it pulls its nozzle plugs, lifts off, climbs over the hangar and settles into formation off the port
   quarter. When the first ship comes home it peels away and lands back on its bay. It reuses the first ship's
   geometry with its own paint (livery, hull number, wear and dust), so it costs no extra build time. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3, rad = (d) => (d * Math.PI) / 180;
  SW.buildWingman = function (o) {
    const sheet = SW.marks.make('SK-12', false);
    const uni = { soot: { value: [new THREE.Vector4(), new THREE.Vector4()] }, blast: { value: 0 }, livA: { value: SW.col('#3B3F45') }, livB: { value: SW.col('#E5604C') }, livOn: { value: 1 }, explode: { value: 0 }, wear: { value: 0.42 }, dust: { value: 0.16 }, marks: { value: sheet.tex }, finish: { value: new THREE.Vector4(0, 0, 1, 0) } };
    const matP = SW.makeWear(0, uni), matM = SW.makeWear(1, uni);
    /* same shapes, new paint: meshes share geometry with the first ship */
    const copy = (src) => {
      let n;
      if (src.isMesh) { n = new THREE.Mesh(src.geometry, src.userData.mat === o.matP ? matP : matM); n.castShadow = n.receiveShadow = true; } else n = new THREE.Group();
      n.position.copy(src.position); n.quaternion.copy(src.quaternion); n.scale.copy(src.scale);
      for (const c of src.children) n.add(copy(c));
      return n;
    };
    const g = new THREE.Group(); g.rotation.order = 'YZX'; const map = new Map(), put = (src) => { const c = copy(src); map.set(src, c); g.add(c); return c; };
    put(o.bodyP); put(o.bodyM);
    const dome = new THREE.Mesh(o.dome.geometry, o.dome.material); dome.renderOrder = 2; g.add(dome);
    const wingL = put(o.wingL), wingR = put(o.wingR), letL = put(o.letL), letR = put(o.letR), gear = put(o.gear);
    for (const n of o.noz) if (n) put(n);
    const feet = []; for (const l of [letL, letR]) for (const c of l.children) if (!c.isMesh) feet.push([c, l]);
    wingL.position.set(0, 0.17, 3.31); wingR.position.set(0, 0.17, -3.31); letL.position.set(0, -0.85, 3.45); letR.position.set(0, -0.85, -3.45); gear.position.set(2.3, -1.5, 0);
    /* wing and winglet pistons */
    const XA = new V3(1, 0, 0), vB = new V3(), vD = new V3(), struts = [];
    for (const s of o.struts) {
      const sl = new THREE.Mesh(o.sleeveG, matM), r = new THREE.Mesh(o.rodG, matM);
      for (const m of [sl, r]) { m.castShadow = true; m.position.copy(s.A); g.add(m); }
      struts.push({ sl, r, A: s.A, B: s.B, obj: map.get(s.obj) });
    }
    let poseK = -1;
    /* k: 0 parked (wings folded up, legs and nose gear down) to 1 cruising (wings swept, gear stowed) */
    function pose(k) {
      if (Math.abs(k - poseK) < 0.002) return; poseK = k;
      const kw = SW.smooth(0.2, 0.7, k), wing = SW.lerp(52, 74, kw), let_ = SW.lerp(145, 106, kw);
      wingL.rotation.x = rad(wing); wingR.rotation.x = -rad(wing); letL.rotation.x = rad(let_); letR.rotation.x = -rad(let_);
      for (const [f, l] of feet) f.rotation.x = -l.rotation.x;
      gear.rotation.z = rad(SW.lerp(0, -100, SW.smooth(0.25, 0.6, k)));
      for (const s of struts) {
        s.obj.updateMatrix(); vB.copy(s.B).applyMatrix4(s.obj.matrix); vD.copy(vB).sub(s.A); const len = vD.length(); vD.divideScalar(len || 1);
        s.sl.quaternion.setFromUnitVectors(XA, vD); s.r.quaternion.copy(s.sl.quaternion); s.r.scale.x = len;
      }
    }
    /* put to bed: red plugs in the engine nozzles, each with a yellow tag */
    const plain = (hex, rough, metal) => { const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, metalness: metal || 0 }); m.onBeforeCompile = SW.fogUniforms; return m; };
    const red = plain('#B8281E', 0.75), tag = plain('#E2B23C', 0.8), steel = plain('#3A3632', 0.5, 0.7), plugs = new THREE.Group(); g.add(plugs);
    for (const e of o.engines) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(e.r * 0.6, e.r * 0.6, 0.07, 18).rotateZ(Math.PI / 2), red); p.position.set(e.x + 0.34, e.y, e.z); p.castShadow = true; plugs.add(p);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.07), tag); t.position.set(e.x + 0.28, e.y - e.r * 0.6 - 0.2, e.z); plugs.add(t);
    }
    /* engines: glow discs and plumes, drawn with the first ship's plume material */
    const NE = o.engines.length, glowMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const glows = new THREE.InstancedMesh(o.glowGeo, glowMat, NE), plumes = new THREE.InstancedMesh(o.plumeGeo, o.plumeMat, NE);
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v = new V3(), sc = new V3();
    o.engines.forEach((e, i) => glows.setMatrixAt(i, m4.compose(v.set(e.x + 0.46, e.y, e.z), q0, sc.setScalar(e.r * 0.52))));
    glows.frustumCulled = plumes.frustumCulled = false; plumes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); glows.visible = plumes.visible = false; g.add(glows, plumes);
    /* aerials on the spine, and running lights: green and red at the wing tips, a white strobe on the spine */
    const top = (x, off) => SW.hull.pt(x, Math.PI / 2, off, new V3());
    { const a = top(-0.9, 0), whip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.7, 6), steel); whip.position.copy(a).add(v.set(-0.2, 0.8, 0)); whip.rotation.z = 0.24; whip.castShadow = true; g.add(whip);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8), steel); foot.position.copy(a); g.add(foot);
      const b = top(1.3, 0), blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.03), steel); blade.position.copy(b).add(v.set(0, 0.12, 0)); blade.rotation.z = -0.3; blade.castShadow = true; g.add(blade); }
    const tex = SW.glowTex(), fxObjs = [plumes];
    const light = (parent, pos, hex, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.position.copy(pos); s.scale.setScalar(size); s.visible = false; parent.add(s); fxObjs.push(s); return s; };
    const tip = new V3(-1.85, 6.74, 0), navs = [light(wingL, tip, 0x30ff60, 0.9), light(wingR, tip, 0xff2a18, 0.9)], strobe = light(g, top(-2.4, 0.3), 0xffffff, 1.6);

    /* sand kicked up off the bay while it lifts off and sets down: a small pool of puffs that stay with the ground */
    const NP = 16, puffs = [], puffTex = SW.glowTex(); let puffT = 0, puffI = 0;
    for (let i = 0; i < NP; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xe2bf8c, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; o.ground.add(sp); fxObjs.push(sp); puffs.push({ sp, life: 0, vx: 0, vz: 0 }); }
    /* the same cockpit and crew as the first ship, in slate suits and white helmets with a dark stripe; the two
       pilots are aboard only while it is running */
    const cockpit = SW.buildCrew ? SW.buildCrew({ colors: { suit: '#B5562C', vest: '#2C2F33', helmet: '#E6E6E0', stripe: '#2A2D31' } }) : null;
    const crew = cockpit ? cockpit.crew : new THREE.Group(); crew.visible = false; g.add(crew); if (cockpit) g.add(cockpit.fit);
    /* guns: a pair under the nose that fire whenever the first ship's do, as tracer bolts in the open air */
    const NBW = 30, bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), NBW), bolt = [];
    for (let i = 0; i < NBW; i++) { bolt.push({ p: new V3(), v: new V3(), life: 0 }); bolts.setMatrixAt(i, m4.makeScale(0, 0, 0)); }
    bolts.frustumCulled = false; bolts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.scene.add(bolts);
    for (const z of [-0.5, 0.5]) { const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.3, 8).rotateZ(Math.PI / 2), steel); barrel.position.set(4.5, -1.02, z); barrel.castShadow = true; g.add(barrel); const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.24), steel); shroud.position.set(3.9, -0.98, z); g.add(shroud); }
    const flash = light(g, new V3(5.25, -1.02, 0), 0xffc070, 1.6); let gunT = 0, gunSide = 0, boltI = 0, flashK = 0; const bq = new THREE.Quaternion(), bd = new V3(), XB = new V3(1, 0, 0);
    /* flies: true has it take off, join up in formation and land again as the first ship comes and goes;
       false keeps it parked on its bay at all times. */
    const W = { group: g, uni, sheet, fxObjs, home: null, p: 0, flies: true, wings: [wingL, wingR] };
    /* always a different paint scheme from the first ship */
    W.sync = function (mainKey, L) {
      const k = mainKey === 'runner' ? 'glacier' : 'runner', lv = L[k];
      uni.livA.value.copy(SW.col(lv.a)); uni.livB.value.copy(SW.col(lv.b)); uni.livOn.value = 1; sheet.set(lv.b, lv.light);
    };
    /* missiles: a lance and a standard under each wing, launched one for one with the first ship's */
    const mine = []; let Wp = null;
    W.setWeapons = function (weapons) {
      Wp = weapons; const mods = weapons.models;
      for (const [wing, s] of [[wingL, 1], [wingR, -1]]) for (const [kind, x, y, z0, r, len] of [['lance', -1.35, 1.55, 0.1, 0.135, 1.7], ['wstd', -2.15, 2.75, 0.09, 0.094, 1.1]]) {
        const py = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.2), steel); py.position.set(x, y, s * (z0 + 0.1)); py.castShadow = true; wing.add(py);
        const md = mods[kind], mg = new THREE.Group(); for (const [geo, mat] of [[md.p, matP], [md.m, matM]]) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; mg.add(m); }
        const pos = new V3(x, y, s * (z0 + 0.2 + r)); mg.position.copy(pos); wing.add(mg);
        const flame = light(mg, new V3(-md.L / 2 - 0.2, 0, 0), 0xffb060, 1.2);
        mine.push({ g: mg, wing, pos, flame, L: md.L, state: 'ready', t: 0, v: new V3(), out: new V3(0, 0, s) });
      }
      weapons.onLaunch = () => { if (W.p < 0.95) return; const ms = mine.find((m) => m.state === 'ready'); if (!ms) return; g.updateMatrixWorld(true); o.scene.attach(ms.g); ms.state = 'drop'; ms.t = 0; if (SW.sfx) SW.sfx.missile(); ms.v.copy(ms.out).transformDirection(ms.wing.matrixWorld).multiplyScalar(1.6); ms.v.y -= 1.2; };
    };
    const md3 = new V3(), mt3 = new V3();
    function flyMissiles(u) {
      const fxw = Wp.fx, dt = u.dt;
      for (const ms of mine) {
        if (ms.state === 'ready') continue;
        ms.t += dt; const mg = ms.g;
        if (ms.state === 'gone') { if (ms.t > 7 && W.p < 0.02) { ms.wing.add(mg); mg.quaternion.identity(); mg.position.copy(ms.pos); mg.visible = true; ms.state = 'ready'; } continue; }
        if (ms.state === 'drop') { ms.v.y -= 6 * dt; mg.position.addScaledVector(ms.v, dt); if (ms.t > 0.22) { ms.state = 'fly'; md3.set(1, 0, 0).applyQuaternion(mg.quaternion); ms.v.copy(md3).multiplyScalar(26); ms.v.y += 3.5; fxw.flash(mg.position, 2.2, 0xffb060); } continue; }
        md3.copy(ms.v).normalize(); const sp = Math.min(84, ms.v.length() + 130 * dt); ms.v.copy(md3).multiplyScalar(sp);
        const tp = Wp.seek && ms.t > 0.3 ? Wp.seek(mg.position) : null;
        if (tp) { mt3.copy(tp).sub(mg.position).normalize(); md3.lerp(mt3, Math.min(1, 4.5 * dt)).normalize(); ms.v.copy(md3).multiplyScalar(sp); } else ms.v.y -= (ms.t > 0.5 ? 27 : 3) * dt;
        mg.position.addScaledVector(ms.v, dt); mg.quaternion.setFromUnitVectors(XB, mt3.copy(ms.v).normalize());
        ms.flame.visible = true; ms.flame.material.opacity = 0.9; ms.flame.material.color.setHex(0xffb060).multiplyScalar(u.hdr ? 2 : 1);
        if (!u.reduce) { const n = Math.max(1, Math.ceil((sp * dt) / 0.8)); for (let q = 0; q < n; q++) { mt3.copy(mg.position).addScaledVector(md3, -ms.L / 2 - 0.3 - (q / n) * sp * dt); fxw.puff(mt3, (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 0.8, 0.84, 0.83, 0.82, 0.9, 2.8); } }
        const gy = fxw.groundY(mg.position.x, mg.position.z), hitT = Wp.onMissile ? Wp.onMissile(mg.position) : false;
        if (hitT || mg.position.y <= gy + 0.1 || ms.t > 5) { if (!hitT) { mg.position.y = gy + 0.3; fxw.explode(mg.position, 1.0); } ms.state = 'gone'; ms.t = 0; mg.visible = false; ms.flame.visible = false; }
      }
    }
    /* station: behind the first ship and off its port side, a little high */
    const OFF = new V3(-8.5, 1.0, -12.5), A = new V3(), D = new V3(), F = new V3(), HOME_YAW = -Math.PI / 2 + 0.22;
    let wasLive = false, thr = 0, seeded = false, wrap = 0, lastAx = 0;
    const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    /* u: dt, time, ship, moving, speed, thr, zoff, gx, hdr, night, reduce, baseVisible */
    W.update = function (u) {
      const near = u.home && Math.abs(u.gx) < 110 && Math.abs(u.zoff) < 70;
      const want = !W.flies ? 0 : u.moving ? (u.speed > 6 || W.p > 0.02 ? 1 : 0) : near ? 0 : 1;
      W.p = SW.clamp(W.p + (want > W.p ? u.dt / 6.5 : want < W.p ? -u.dt / 7.5 : 0), 0, 1);
      const p = W.p, b = SW.smooth(0.3, 1, p), sy = u.ship.rotation.y, c = Math.cos(sy), s = Math.sin(sy);
      W.home.updateWorldMatrix(true, false); W.home.getWorldPosition(A);
      /* the ground repeats, so the bay jumps a whole period as it wraps: follow the one it left from */
      if (p <= 0 || p >= 1) wrap = 0; else if (Math.abs(A.x - lastAx) > SW.PERIOD / 2) wrap += A.x < lastAx ? SW.PERIOD : -SW.PERIOD;
      lastAx = A.x; A.x += wrap;
      /* in free flight the chase camera sits behind the first ship, so the wingman moves up abeam to stay out of its way */
      D.set(u.ship.position.x + OFF.x * c + OFF.z * s, u.ship.position.y + OFF.y, u.ship.position.z - OFF.x * s + OFF.z * c);
      if (!u.reduce) { D.y += Math.sin(u.time * 1.1 + 2) * 0.14; D.z += Math.sin(u.time * 0.6 + 1) * 0.3; D.x += Math.sin(u.time * 0.43) * 0.35; }
      if (!seeded || p < 0.3) { F.copy(D); seeded = true; } else { F.x = damp(F.x, D.x, 4, u.dt); F.y = damp(F.y, D.y, 3, u.dt); F.z = damp(F.z, D.z, 2.2, u.dt); }
      /* straight up off the bay first, then an arc over the hangar roof to the station */
      A.y += SW.smooth(0, 0.3, p) * 2.4;
      g.position.lerpVectors(A, F, b); g.position.y += Math.sin(Math.PI * b) * 7.5;
      let dy = sy - HOME_YAW; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      g.rotation.set(u.ship.rotation.x * b, HOME_YAW + dy * b, u.ship.rotation.z * b - 0.16 * Math.sin(Math.PI * b));
      pose(p);
      /* as05: the app flies a ship 05 in this one's place, so it is kept hidden but still placed */
      W.shown = (u.baseVisible || p > 0.02) && !W.hidden; g.visible = W.shown && !W.as05;
      const live = p > 0.012; plugs.visible = !live; if (live && !wasLive && SW.sfx) SW.sfx.spool(); wasLive = live;
      thr = damp(thr, live ? Math.max(0.45, u.thr) : 0, 2.2, u.dt);
      glows.visible = plumes.visible = thr > 0.03;
      if (thr > 0.03) {
        const fl = 0.9 + 0.1 * Math.sin(u.time * 29 + 1) * Math.sin(u.time * 19);
        glowMat.color.setRGB(0.12 + thr * 0.55, 0.4 + thr * 0.95, 0.85 + thr * 1.2).multiplyScalar((0.3 + 0.7 * thr * fl) * (u.hdr ? 3.2 : 1));
        o.engines.forEach((e, i) => { const r = e.r * 0.74; plumes.setMatrixAt(i, m4.compose(v.set(e.x + 0.12, e.y, e.z), q0, sc.set(r * (2 + thr * 9), r, r))); });
        plumes.instanceMatrix.needsUpdate = true;
      }
      /* dust: only while it is low over its bay with the engines running */
      { const low = live && p < 0.34 && !u.reduce; puffT -= u.dt;
        if (low && puffT <= 0) { puffT = 0.07; const q = puffs[puffI++ % NP], a = Math.random() * 6.283, r0 = 1.5 + Math.random() * 2.5; q.life = 1; q.vx = Math.cos(a) * (3 + Math.random() * 3); q.vz = Math.sin(a) * (3 + Math.random() * 3); q.sp.position.set(W.home.position.x + Math.cos(a) * r0, W.home.position.y - 2.9, W.home.position.z + Math.sin(a) * r0); q.sp.visible = true; }
        for (const q of puffs) { if (q.life <= 0) continue; q.life -= u.dt / 1.6; const k = 1 - q.life; q.sp.position.x += q.vx * u.dt * q.life; q.sp.position.z += q.vz * u.dt * q.life; q.sp.position.y += u.dt * 0.7; const sz = 2.5 + k * 6; q.sp.scale.set(sz, sz * 0.6, 1); q.sp.material.opacity = Math.max(0, 0.42 * q.life * Math.min(1, k * 6)); if (q.life <= 0) q.sp.visible = false; } }
      crew.visible = live; if (live && cockpit) cockpit.update(u.time + 40, u.reduce); if (Wp) flyMissiles(u);
      /* guns */
      if (u.firing && p > 0.95) { gunT -= u.dt; if (gunT <= 0) { gunT = 0.085; gunSide ^= 1; if (SW.sfx) SW.sfx.gun(false); const b = bolt[boltI++ % NBW]; g.updateMatrixWorld(); b.p.set(5.2, -1.02, gunSide ? 0.5 : -0.5).applyMatrix4(g.matrixWorld); b.v.set(1, 0, 0).transformDirection(g.matrixWorld).multiplyScalar(150); b.life = 0.6; flashK = 1; } }
      flashK = Math.max(0, flashK - u.dt * 14); flash.visible = flashK > 0.02; flash.material.opacity = flashK; flash.material.color.setHex(0xffc070).multiplyScalar(u.hdr ? 2 : 1);
      { let any = false; bolts.material.color.setRGB(1, 0.72, 0.38).multiplyScalar(u.hdr ? 2.2 : 1);
        for (let i = 0; i < NBW; i++) { const b = bolt[i]; if (b.life <= 0) continue; any = true; b.life -= u.dt; b.p.addScaledVector(b.v, u.dt);
          if (b.life <= 0) bolts.setMatrixAt(i, m4.makeScale(0, 0, 0)); else bolts.setMatrixAt(i, m4.compose(b.p, bq.setFromUnitVectors(XB, bd.copy(b.v).normalize()), sc.set(2.6, 1, 1))); }
        if (any || bolts.userData.dirty) { bolts.instanceMatrix.needsUpdate = true; bolts.userData.dirty = any; } }
      const lit = live ? (0.55 + 0.45 * u.night) * (u.hdr ? 1.4 : 1) : 0;
      for (const n of navs) { n.visible = lit > 0; n.material.opacity = lit; }
      strobe.visible = lit > 0; strobe.material.opacity = lit * ((u.time * 1.1 + 0.4) % 1 < 0.09 ? 1 : 0.04);
    };
    /* is a point inside the parked ship's bubble? used to keep the camera from passing through it */
    W.inside = (pnt) => (g.visible || (W.as05 && W.shown)) && pnt.distanceTo(g.position) < 6.8;
    pose(0);
    SW.wingman = W;
    return W;
  };
})();
