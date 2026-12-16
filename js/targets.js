/* targets.js: something to shoot at. Arming the weapons brings three target drones in ahead of the ship. The
   turrets track the nearest one, missiles home on them, and a drone that is hit breaks up, falls and is replaced
   a few seconds later. Arming also swings the camera round behind the ship so the range is in view, and safing
   puts it back. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  SW.buildTargets = function (o) {
    const S = o.S, ship = o.ship, W = o.weapons, T = { fxObjs: [], kills: 0 };
    const std = (hex, rough, metal, side) => { const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, metalness: metal || 0, side: side || THREE.FrontSide }); m.onBeforeCompile = SW.fogUniforms; return m; };
    const orange = std('#E8641E', 0.6, 0, THREE.DoubleSide), cream = std('#EFE4CC', 0.6, 0, THREE.DoubleSide), dark = std('#1B1C1F', 0.6, 0.3), steel = std('#5A5650', 0.45, 0.7);
    const tex = SW.glowTex(), N = 3, drones = [];
    /* a delta-winged target drone about five metres across, nose towards -x so it faces the ship */
    function drone(i) {
      const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
      const wing = new THREE.Shape(); wing.moveTo(-2.4, 0); wing.lineTo(1.6, 2.6); wing.lineTo(1.9, 2.6); wing.lineTo(1.3, 0); wing.lineTo(1.9, -2.6); wing.lineTo(1.6, -2.6); wing.closePath();
      add(new THREE.ShapeGeometry(wing).rotateX(Math.PI / 2), orange, 0, 0, 0);
      const chev = new THREE.Shape(); chev.moveTo(-0.9, 0); chev.lineTo(0.9, 1.25); chev.lineTo(1.25, 1.25); chev.lineTo(-0.3, 0); chev.lineTo(1.25, -1.25); chev.lineTo(0.9, -1.25); chev.closePath();
      add(new THREE.ShapeGeometry(chev).rotateX(Math.PI / 2), cream, 0.1, 0.02, 0); add(new THREE.ShapeGeometry(chev).rotateX(Math.PI / 2), cream, 0.1, -0.02, 0);
      add(new THREE.CylinderGeometry(0.2, 0.3, 4.4, 10).rotateZ(Math.PI / 2), dark, 0, 0.12, 0); add(new THREE.ConeGeometry(0.2, 0.7, 10).rotateZ(Math.PI / 2), orange, -2.55, 0.12, 0);
      add(new THREE.BoxGeometry(1.0, 1.1, 0.06), orange, 1.6, 0.7, 0).rotation.z = -0.35; add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12).rotateZ(Math.PI / 2), steel, 2.25, 0.12, 0);
      for (const z of [-2.6, 2.6]) add(new THREE.BoxGeometry(0.9, 0.5, 0.05), cream, 1.7, 0.2, z);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff5020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); lamp.position.set(-2.2, 0.5, 0); lamp.scale.setScalar(1.6); g.add(lamp); T.fxObjs.push(lamp);
      g.scale.setScalar(1.6); g.visible = false; S.scene.add(g);
      return { g, lamp, state: 'off', t: 0, hp: 0, pos: new V3(), vel: new V3(), a: 44 + i * 11, l: (i - 1) * 11, y: 3 + i * 2.2, ph: i * 2.1, spin: new V3() };
    }
    for (let i = 0; i < N; i++) drones.push(drone(i));
    const rnd = (a, b) => a + Math.random() * (b - a), tmp = new V3(), want = new V3();
    const place = (d, far) => { const sy = ship.rotation.y, c = Math.cos(sy), s = Math.sin(sy), a = d.a + far, l = d.l + Math.sin(d.ph) * 6; want.set(ship.position.x + a * c + l * s, 0, ship.position.z - a * s + l * c); want.y = Math.max(ship.position.y + d.y + Math.sin(d.ph * 1.7) * 1.2, W.fx.groundY(want.x, want.z) + 4) + far * 0.25; return want; };
    const spawn = (d) => { d.state = 'in'; d.t = 0; d.hp = 10; d.a = rnd(40, 68); d.l = rnd(-13, 13); d.y = rnd(2.5, 7.5); d.g.visible = true; d.g.rotation.set(0, 0, 0); d.pos.copy(place(d, 90)); };
    const kill = (d) => {
      d.state = 'dead'; d.t = 0; d.vel.set(rnd(-4, 4), rnd(2, 6), rnd(-6, 6)); d.spin.set(rnd(-3, 3), rnd(-2, 2), rnd(-5, 5)); T.kills++; if (el) el.textContent = T.kills;
      W.fx.flash(d.pos, 11, 0xffb060); if (SW.sfx) SW.sfx.boom(0.9);
      for (let k = 0; k < 16; k++) W.fx.puff(d.pos, rnd(-7, 7), rnd(-2, 7), rnd(-7, 7), rnd(0.5, 1.3), k < 6 ? 1.7 : 0.35, k < 6 ? 1.1 : 0.33, k < 6 ? 0.5 : 0.3, 0.8, rnd(2.5, 5));
    };
    const el = document.querySelector('#wKills');
    const live = () => drones.filter((d) => d.state === 'live' || d.state === 'in');
    const nearest = (p) => { let best = null, bd = 1e9; for (const d of drones) { if (d.state !== 'live' && d.state !== 'in') continue; const q = d.pos.distanceToSquared(p); if (q < bd) { bd = q; best = d; } } return best; };
    /* hooks the weapons call: where to point the turrets, where a missile should steer, and whether a shot has struck */
    let focus = null;
    W.aim = () => { if (!focus || (focus.state !== 'live' && focus.state !== 'in')) focus = nearest(ship.position); return focus ? focus.pos : null; };
    W.seek = (p) => { const d = nearest(p); return d ? d.pos : null; };
    W.onBolt = (p) => { for (const d of drones) { if (d.state !== 'live') continue; if (d.pos.distanceToSquared(p) < 17) { d.hp--; if (SW.sfx) SW.sfx.hit(); W.fx.puff(p, rnd(-2, 2), rnd(0, 3), rnd(-2, 2), 0.4, 1.6, 1.2, 0.7, 0.7, 1.2); if (d.hp <= 0) { kill(d); focus = null; } return true; } } return false; };
    W.onMissile = (p) => { for (const d of drones) { if (d.state !== 'live' && d.state !== 'in') continue; if (d.pos.distanceToSquared(p) < 22) { kill(d); if (focus === d) focus = null; return true; } } return false; };

    /* the weapons camera: behind and above the ship while armed, back where it was once safe */
    let keep = null, auto = true; try { auto = localStorage.getItem('sw-wcam') !== '0'; } catch (e) { /* storage may be blocked; the default stands */ }
    const camBtn = document.querySelector('#wCam');
    const setAuto = (on) => { auto = !!on; if (camBtn) camBtn.setAttribute('aria-pressed', auto); try { localStorage.setItem('sw-wcam', auto ? '1' : '0'); } catch (e) { /* not saved */ } if (W.armed) camOn(auto, true); };
    const camOn = (on, forced) => {
      const api = SW.api; if (!api || (!auto && on) || (!auto && !forced && !keep) || document.body.classList.contains('flyby') || (SW.photo && SW.photo.on())) return;
      if (on) { if (api.st.mode === 'hangar') return; keep = { goal: Object.assign({}, api.goal), orbit: api.isOrbit() }; api.setOrbit(false); api.flyTo({ th: Math.PI * 0.93, ph: 0.22, r: 27, ty: 2.6, tx: 9, tz: 0, fov: 36 }, 1.6, 0.4); }
      else if (keep) { api.flyTo(keep.goal, 1.6, 0.4); api.setOrbit(keep.orbit); keep = null; }
    };
    { const arm0 = W.arm; W.arm = (on) => { const was = W.armed; arm0(on); if (W.armed !== was) { camOn(W.armed); if (SW.sfx) SW.sfx.arm(W.armed); } }; }
    if (camBtn) { camBtn.setAttribute('aria-pressed', auto); camBtn.addEventListener('click', () => setAuto(!auto)); }
    window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) || (SW.ui && SW.ui.isOpen && SW.ui.isOpen())) return; if (e.key.toLowerCase() === 'j') { setAuto(!auto); if (SW.ui && SW.ui.toast) SW.ui.toast(auto ? 'Weapons camera on' : 'Weapons camera off'); } });
    T.setAuto = setAuto;

    /* u: dt, time, hdr, reduce */
    T.update = function (u) {
      const dt = u.dt;
      for (const d of drones) {
        d.ph += dt * 0.45;
        if (d.state === 'off') { if (W.armed) { d.t += dt; if (d.t > 0.4 + drones.indexOf(d) * 0.5) spawn(d); } continue; }
        if (d.state === 'dead') {
          d.t += dt; d.vel.y -= 14 * dt; d.pos.addScaledVector(d.vel, dt); d.g.rotation.x += d.spin.x * dt; d.g.rotation.y += d.spin.y * dt; d.g.rotation.z += d.spin.z * dt;
          if (!u.reduce) W.fx.puff(d.pos, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.9, 0.3, 0.29, 0.28, 0.7, 2.6);
          const gy = W.fx.groundY(d.pos.x, d.pos.z);
          if (d.pos.y <= gy + 0.4 || d.t > 4) { if (d.pos.y <= gy + 0.4) { d.pos.y = gy + 0.3; W.fx.explode(d.pos, 0.5); } d.g.visible = false; d.state = 'off'; d.t = W.armed ? -3 : 0; }
          d.g.position.copy(d.pos); d.lamp.visible = false; continue;
        }
        /* flying: ease onto station ahead of the ship; leave again once the weapons are safe */
        const leaving = !W.armed; place(d, leaving ? 140 : 0);
        d.pos.x += (want.x - d.pos.x) * (1 - Math.exp(-(leaving ? 0.7 : 1.6) * dt)); d.pos.y += (want.y - d.pos.y) * (1 - Math.exp(-1.6 * dt)); d.pos.z += (want.z - d.pos.z) * (1 - Math.exp(-(leaving ? 0.7 : 1.6) * dt));
        d.t += dt; if (d.state === 'in' && d.t > 1.6) d.state = 'live';
        if (leaving && d.pos.distanceTo(ship.position) > 150) { d.g.visible = false; d.state = 'off'; d.t = 0; continue; }
        d.g.position.copy(d.pos); d.g.rotation.set(Math.sin(d.ph * 1.3) * 0.25, ship.rotation.y + Math.sin(d.ph) * 0.2, Math.sin(d.ph * 0.9) * 0.1);
        d.lamp.visible = true; d.lamp.material.opacity = (u.time * 2 + d.a) % 1 < 0.5 ? 1 : 0.2; d.lamp.material.color.setHex(0xff5020).multiplyScalar(u.hdr ? 1.8 : 1);
      }
    };
    T.live = live; T.nearest = nearest; T.drones = drones;
    return T;
  };
})();
