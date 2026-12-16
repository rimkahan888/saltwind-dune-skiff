/* boarding.js: how the crew get in and out of the landed skiff. A charcoal hatch under the hull, just behind the
   nose leg, swings down on its rear hinge; a two-stage telescopic ladder slides out of it to the sand; and once it is
   down, one crew member climbs while another waits at the foot. It folds away again before the skiff lifts.
   Everything is in ship coordinates (+x forward, +y up, starboard +z); the sand is at SW.GROUND.
   update({ dt, open, reduce }): open is true while the skiff sits on the ground. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3, rad = SW.rad;
  SW.buildBoarding = function () {
    const G = new THREE.Group(), GY = SW.GROUND, meshes = [];
    const std = (hex, r, m) => new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: r, metalness: m || 0 });
    const M = { char: std('#3B3E43', 0.6, 0.3), char2: std('#2F3236', 0.6, 0.3), red: std('#D44A3A', 0.55), steel: std('#8A8C8E', 0.4, 0.8),
      dark: std('#15161A', 0.8), rubber: std('#1E1F22', 0.9), glass: std('#22303A', 0.2, 0.4), lamp: new THREE.MeshBasicMaterial({ color: 0xffd28a }) };
    const add = (geo, mat, x, y, z, par) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; (par || G).add(m); meshes.push(m); return m; };
    const box = (sx, sy, sz, mat, x, y, z, par) => add(new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z, par);
    const Yax = new V3(0, 1, 0), dv = new V3();
    const bar = (a, b, r, mat, par) => { dv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = dv.length(); const m = add(new THREE.CylinderGeometry(r, r, L, 6), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, par); m.quaternion.setFromUnitVectors(Yax, dv.normalize()); return m; };

    /* a crew figure about 1.78 m tall facing +z before rotY; climbing lifts one knee and both arms */
    const person = (x, y, z, rotY, look, climb) => {
      const P = new THREE.Group(); P.position.set(x, y, z); P.rotation.y = rotY; G.add(P);
      const L = [{ top: '#2F3D52', vest: '#EFE4CC', hat: '#D44A3A' }, { top: '#2E4A57', vest: '#28414D', hat: '#E4DAC2' }][look];
      const top = std(L.top, 0.85), vest = std(L.vest, 0.75), hat = std(L.hat, 0.4), skin = std('#C79A6B', 0.7), legs = std('#2F3540', 0.85);
      add(new THREE.CylinderGeometry(0.17, 0.15, 0.52, 12), vest, 0, 1.27, 0, P).scale.set(1, 1, 0.7);
      add(new THREE.CylinderGeometry(0.2, 0.19, 0.12, 12), top, 0, 1.52, 0, P).scale.set(1, 1, 0.7);
      add(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 12), legs, 0, 0.96, 0, P).scale.set(1, 1, 0.75);
      add(new THREE.SphereGeometry(0.1, 14, 10), skin, 0, 1.7, 0.005, P).scale.set(0.92, 1.12, 1);
      add(new THREE.SphereGeometry(0.118, 14, 8, 0, 6.283, 0, 1.5), hat, 0, 1.73, 0, P);
      add(new THREE.BoxGeometry(0.15, 0.036, 0.02), M.glass, 0, 1.715, 0.092, P);
      for (const s of [-1, 1]) {
        const up = climb && s > 0 ? 0.32 : 0, kz = climb && s > 0 ? 0.18 : 0;
        bar([s * 0.09, 0.92, 0], [s * 0.09, 0.5 + up, kz], 0.065, legs, P); bar([s * 0.09, 0.5 + up, kz], [s * 0.09, 0.08 + up, 0.02], 0.055, legs, P);
        add(new THREE.BoxGeometry(0.1, 0.08, 0.24), M.rubber, s * 0.09, 0.04 + up, 0.05, P);
        const hand = climb ? [s * 0.24, 1.95 + (s > 0 ? 0.18 : 0), 0.2] : [s * 0.27, 0.9, 0.04];
        bar([s * 0.24, 1.5, 0], [s * 0.26, climb ? 1.62 : 1.2, climb ? 0.14 : 0.02], 0.048, top, P); bar([s * 0.26, climb ? 1.62 : 1.2, climb ? 0.14 : 0.02], hand, 0.042, top, P);
        add(new THREE.SphereGeometry(0.045, 8, 6), M.rubber, hand[0], hand[1], hand[2], P);
      }
      return P;
    };

    /* the opening: a red frame round a dark well with a light strip, flush under the keel */
    const hx = 0.65, top = SW.hull.pt(hx, rad(-90), 0).y - 0.42, HL = 1.0, HW = 0.72;
    box(HL + 0.14, 0.12, HW + 0.14, M.red, hx, top + 0.05, 0); box(HL, 0.1, HW, M.dark, hx, top + 0.02, 0);
    const strip = box(HL * 0.6, 0.02, 0.04, M.lamp, hx, top - 0.03, 0);
    /* the door, hinged on its rear edge: shut it lies flush in the frame, open it hangs at 72 degrees */
    const door = new THREE.Group(); door.position.set(hx - HL / 2, top, 0); G.add(door);
    box(HL, 0.07, HW, M.char, HL / 2, -0.04, 0, door); box(HL * 0.9, 0.02, HW * 0.9, M.red, HL / 2, -0.085, 0, door);
    for (const s of [-1, 1]) bar([0, 0, s * HW * 0.3], [HL * 0.45, -0.3, s * HW * 0.3], 0.025, M.steel, door);
    /* the ladder runs from the well to the sand along its own axis (local -y); two stages slide out one after the other */
    const a = new V3(hx + 0.1, top - 0.02, 0), b = new V3(hx + 0.55, GY, 0), LL = a.distanceTo(b), half = LL / 2 + 0.08;
    const lad = new THREE.Group(); lad.position.copy(a); lad.quaternion.setFromUnitVectors(new V3(0, -1, 0), b.clone().sub(a).normalize()); G.add(lad);
    const stage = (len, w, mat, n) => { const g = new THREE.Group(); lad.add(g);
      for (const s of [-1, 1]) box(0.06, len, 0.06, mat, 0, -len / 2, s * w, g);
      for (let i = 1; i <= n; i++) { const y = -(i / (n + 0.5)) * len; bar([0, y, -w], [0, y, w], 0.022, M.steel, g); box(0.012, 0.05, w * 2, M.red, 0.03, y + 0.02, 0, g); }
      return g; };
    const s1 = stage(half, 0.24, M.char, 3), s2 = stage(half, 0.21, M.char2, 3);
    for (const s of [-1, 1]) box(0.12, 0.06, 0.16, M.rubber, 0, -half - 0.03, s * 0.21, s2);
    /* the crew, out only while the ladder is down */
    const crew = new THREE.Group(); G.add(crew);
    const ft = 0.22, climber = person(b.x + (a.x - b.x) * ft + 0.14, GY + (a.y - GY) * ft, 0, -Math.PI / 2, 1, true), waiter = person(b.x + 1.9, GY, 0.9, -2.2, 0, false);
    crew.add(climber, waiter);
    let t = 0;
    const ss = SW.smooth;
    function pose() {
      door.rotation.z = -rad(72) * ss(0, 0.35, t);
      /* stage one slides out of the well, then stage two out of stage one */
      s1.position.y = half * (1 - ss(0.3, 0.65, t)); s2.position.y = s1.position.y - (LL - half) * ss(0.6, 1, t);
      lad.visible = t > 0.31; strip.visible = t > 0.05; crew.visible = t > 0.995;
    }
    pose(); G.visible = false;
    return {
      group: G, meshes,
      update(u) {
        const want = u.open ? 1 : 0;
        t = u.reduce ? want : SW.clamp(t + Math.sign(want - t) * (u.dt || 0) / 2.4, 0, 1);
        G.visible = t > 0.001; if (G.visible) pose();
      },
    };
  };
})();
