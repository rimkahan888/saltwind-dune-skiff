/* world.js: things out in the dunes, and the weather near the ground. Rocks and scrub scattered over the sand,
   a line of old power pylons, a half-buried wreck, sand blowing across the deck and the apron, and mist lying
   in the hollows at dawn. Everything rides on the ground mesh; scattered items are repeated one period either
   side so nothing pops as the ground wraps. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  SW.buildWorld = function (o) {
    const S = o.S, ground = S.ground, P = SW.PERIOD, rnd = SW.rng(911), Wd = { fxObjs: [] };
    const std = (hex, rough, flat, side) => { const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, flatShading: !!flat, side: side || THREE.FrontSide }); m.onBeforeCompile = SW.fogUniforms; return m; };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
    /* keep clear of the base, its apron and the hangar */
    const clear = (x, z) => Math.abs(x) < 50 && z > -62 && z < 30;
    function scatter(n, geo, mat, smin, smax, sink, squash, spread) {
      const im = new THREE.InstancedMesh(geo, mat, n * 3); let k = 0;
      for (let i = 0; i < n; i++) {
        let x, z; do { x = (rnd() - 0.5) * P; z = (rnd() - 0.5) * (rnd() < 0.7 ? spread : spread * 2.2); } while (clear(x, z));
        const sc = smin + rnd() * rnd() * (smax - smin), h = SW.duneH(x, z);
        e.set(rnd() * 0.5, rnd() * 6.283, rnd() * 0.5); q.setFromEuler(e); s.set(sc * (0.7 + rnd() * 0.7), sc * squash * (0.6 + rnd() * 0.6), sc * (0.7 + rnd() * 0.7));
        for (const dx of [-P, 0, P]) im.setMatrixAt(k++, m4.compose(p.set(x + dx, h - sc * sink, z), q, s));
      }
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; ground.add(im); return im;
    }
    scatter(window.SW_LOW ? 50 : 95, new THREE.IcosahedronGeometry(1, 0), std('#7E6247', 0.95, true), 0.8, 3.6, 0.35, 0.7, 120);
    scatter(window.SW_LOW ? 30 : 60, new THREE.DodecahedronGeometry(1, 0), std('#94775A', 0.95, true), 0.45, 2.0, 0.3, 0.55, 100);
    scatter(window.SW_LOW ? 60 : 120, new THREE.IcosahedronGeometry(1, 1), std('#6A6740', 1, true), 0.4, 1.3, 0.25, 0.6, 120).castShadow = false;

    /* a line of old pylons marching across the dunes, with two sagging-free wires between them */
    { const steel = std('#4A423A', 0.7), N = 6, tops = [];
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.22, 11, 6).translate(0, 5.5, 0), steel, N * 3);
      const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 1), steel, N * 6), wires = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.035, 0.035).translate(0.5, 0, 0), std('#2A2622', 0.6), N * 6);
      let kp = 0, ka = 0, kw = 0; q.identity();
      for (let i = 0; i < N; i++) { const x = -125 + i * 50, z = -84 + Math.sin(i * 1.7) * 3; tops.push(new V3(x, SW.duneH(x, z) - 0.6, z)); }
      const X = new V3(1, 0, 0), d = new V3();
      for (const dx of [-P, 0, P]) for (let i = 0; i < N; i++) {
        const t = tops[i], n = tops[(i + 1) % N], nx = n.x + (i === N - 1 ? P : 0);
        poles.setMatrixAt(kp++, m4.compose(p.set(t.x + dx, t.y, t.z), q.identity(), s.set(1, 1, 1)));
        for (const [y, len] of [[10.2, 3.4], [9.0, 2.4]]) arms.setMatrixAt(ka++, m4.compose(p.set(t.x + dx, t.y + y, t.z), q.identity(), s.set(1, 1, len)));
        for (const sz of [-1.6, 1.6]) { d.set(nx - t.x, n.y - t.y, n.z - t.z); const len = d.length(); d.divideScalar(len); wires.setMatrixAt(kw++, m4.compose(p.set(t.x + dx, t.y + 10.2, t.z + sz), q.setFromUnitVectors(X, d), s.set(len, 1, 1))); }
      }
      for (const im of [poles, arms, wires]) { im.frustumCulled = false; im.castShadow = im !== wires; ground.add(im); } }

    /* a wreck: the stripped shell of an old hauler, half under the sand */
    { const rust = std('#6E4630', 0.9, true, THREE.DoubleSide), bone = std('#8A6B4C', 0.9, true);
      const wx = 104, wz = 44, wy = SW.duneH(wx, wz);
      for (const dx of [-P, 0, P]) {
        const g = new THREE.Group(); g.position.set(wx + dx, wy - 0.9, wz); g.rotation.set(0.12, 0.7, 0.22); ground.add(g);
        const add = (geo, mat, x, y, z, rx, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, 0, rz || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
        add(new THREE.CylinderGeometry(2.3, 1.7, 9, 10, 1, true, 0.5, 4.6).rotateZ(Math.PI / 2), rust, 0, 1.2, 0);
        for (let k = 0; k < 5; k++) add(new THREE.TorusGeometry(2.25 - k * 0.12, 0.11, 5, 14, 3.6), bone, 5.6 + k * 1.3, 1.2, 0, 0, 0).rotation.y = Math.PI / 2;
        add(new THREE.BoxGeometry(5.5, 0.16, 2.4), rust, -1, 3.2, 3.0, 0.9, 0.15); add(new THREE.BoxGeometry(1.6, 1.4, 1.6), bone, -5.4, 0.9, 0.4, 0.2, 0.3);
        SW.mergeStatic(g);
      } }

    /* blowing sand: streaks sliding over the landing deck and the side apron */
    const N = 256, sc = document.createElement('canvas'); sc.width = sc.height = N;
    { const g = sc.getContext('2d'), r2 = SW.rng(41); g.clearRect(0, 0, N, N);
      for (let i = 0; i < 120; i++) { const y = r2() * N, x = r2() * N, w = 50 + r2() * 160, h = 1.5 + r2() * 6, gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,' + (0.25 + r2() * 0.6) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; for (const ox of [0, -N]) g.fillRect(x + ox, y, w, h); } }
    const streakTex = new THREE.CanvasTexture(sc); streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping; streakTex.repeat.set(2, 2.6);
    const mask = (round) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
      if (round) { const gr = g.createRadialGradient(64, 64, 20, 64, 64, 62); gr.addColorStop(0, '#fff'); gr.addColorStop(0.8, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
      else { g.filter = 'blur(8px)'; g.fillStyle = '#fff'; g.fillRect(14, 14, 100, 100); }
      return new THREE.CanvasTexture(c); };
    const wisps = [];
    const wisp = (w, d, x, z, round) => {
      const mat = new THREE.MeshBasicMaterial({ map: streakTex, alphaMap: mask(round), color: 0xf0cf9c, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); m.position.set(x, SW.DECK_H + 0.06, z); m.renderOrder = 1; ground.add(m); wisps.push(mat); Wd.fxObjs.push(m);
    };
    wisp(26, 26, 0, 0, true); if (SW.HANGAR_Z) wisp(18, 14, 23, SW.HANGAR_Z + 0.5, false);

    /* dawn mist: soft banks lying low between the dunes, gone by mid-morning */
    const mistMat = new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xf3ddd2, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const mist = new THREE.Group(); ground.add(mist); mist.visible = false;
    { const r3 = SW.rng(77), nM = window.SW_LOW ? 6 : 10;
      for (let i = 0; i < nM; i++) {
        const x = (r3() - 0.5) * P, z = -110 + r3() * 220, w = 46 + r3() * 60, h = SW.duneH(x, z);
        for (const dx of [-P, 0, P]) { const sp = new THREE.Sprite(mistMat); sp.position.set(x + dx, Math.max(h, 0) + 2.2, z); sp.scale.set(w, 7 + r3() * 5, 1); mist.add(sp); Wd.fxObjs.push(sp); }
      } }

    /* stops between home: a relay station and a well camp. Only one is out at a time, and neither when the base is. */
    const sites = [null, new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()], nightLamps = []; let relayLamp = null, fan = null, fire = null, waver = null, filler = null, pool = null;
    /* mesas on the skyline: flat-topped buttes of banded rock well beyond the dunes, each over a skirt of scree */
    { const G = new THREE.Group(), R4 = SW.rng(77), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }); mat.onBeforeCompile = SW.fogUniforms;
      const bands = ['#9A5F3E', '#B27650', '#8A5236', '#C08A5E', '#7E4A31', '#A86C48'].map((h) => SW.col(h)), scree = SW.col('#B38A62');
      const butte = (r, h, seed, skirt) => {
        const g = skirt ? new THREE.ConeGeometry(r, h, 22, 3, true) : new THREE.CylinderGeometry(r * 0.8, r, h, 22, 7), a = g.attributes.position, C = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) {
          const x = a.getX(i), y = a.getY(i), z = a.getZ(i), th = Math.atan2(z, x), f = (y + h / 2) / h;
          const k = 1 + 0.14 * Math.sin(th * 3 + seed) + 0.08 * Math.sin(th * 7 + seed * 2 + f * 2) + (skirt ? 0 : 0.05 * Math.sin(f * 19 + th * 2));
          a.setXYZ(i, x * k, y, z * k);
          const c = skirt ? scree : bands[(Math.floor(f * 5.5 + 0.4 * Math.sin(th * 2 + seed)) % bands.length + bands.length) % bands.length];
          C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
      };
      for (const [x, z, r, h] of [[-95, -335, 46, 44], [45, -385, 62, 30], [125, 345, 52, 50], [-35, 365, 34, 38], [-140, 300, 28, 26]]) {
        const seed = R4() * 6, top = butte(r, h, seed, false), skirt = butte(r * 1.55, h * 0.4, seed, true), y0 = SW.duneH(x, z) - 3;
        for (const dx of [-P, 0, P]) {
          const m = new THREE.Mesh(top, mat); m.position.set(x + dx, y0 + h / 2, z); m.rotation.y = seed; G.add(m);
          const sk = new THREE.Mesh(skirt, mat); sk.position.set(x + dx, y0 + h * 0.2 - 1, z); sk.rotation.y = seed; G.add(sk);
        }
      }
      SW.mergeStatic(G); for (const m of G.children) m.frustumCulled = false; ground.add(G); }

    { const put = (grp, geo, mat, x, y, z, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = m.receiveShadow = true; grp.add(m); return m; };
      const conc = std('#857E72', 0.95), cream = std('#D6C7A4', 0.7), coral = std('#D44A3A', 0.65), steelM = std('#3A3632', 0.6), dark = std('#1B1C1F', 0.7), glassM = std('#1A2733', 0.25), canvasM = std('#C9B58C', 0.9, false, THREE.DoubleSide);
      /* relay station, off to port of the track */
      { const G1 = sites[1], cx = 9, cz = -27, y0 = SW.duneH(cx, cz) - 0.2; G1.position.set(cx, y0, cz);
        put(G1, new THREE.BoxGeometry(11, 0.7, 8), conc, 0, 0.1, 0);
        put(G1, new THREE.BoxGeometry(3.4, 2.5, 2.8), cream, -2.6, 1.7, -1.4); put(G1, new THREE.BoxGeometry(3.6, 0.16, 3.0), coral, -2.6, 3.0, -1.4); put(G1, new THREE.BoxGeometry(0.8, 1.8, 0.06), dark, -2.6, 1.35, 0.03);
        for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) put(G1, new THREE.CylinderGeometry(0.05, 0.07, 13, 6), steelM, 2.6 + x, 6.9, 1.6 + z);
        for (let k = 0; k < 6; k++) put(G1, new THREE.BoxGeometry(1.1, 0.05, 1.1), steelM, 2.6, 1.6 + k * 2.2, 1.6);
        put(G1, new THREE.SphereGeometry(0.9, 14, 8, 0, 6.283, 0, 1.1).rotateX(-1.3), cream, 2.6, 10.4, 2.4); put(G1, new THREE.CylinderGeometry(0.02, 0.02, 2.4, 5), steelM, 2.6, 14.5, 1.6);
        for (const z of [-2.2, -0.6]) { put(G1, new THREE.CylinderGeometry(0.7, 0.7, 2.6, 16).rotateZ(Math.PI / 2), cream, 3.4, 1.35, z); put(G1, new THREE.CylinderGeometry(0.72, 0.72, 0.14, 16).rotateZ(Math.PI / 2), coral, 3.4, 1.35, z); }
        for (let k = 0; k < 3; k++) { const pnl = put(G1, new THREE.BoxGeometry(1.5, 0.06, 2.2), glassM, -3.4 + k * 1.7, 1.35, 2.6); pnl.rotation.x = 0.5; put(G1, new THREE.BoxGeometry(0.06, 0.9, 0.06), steelM, -3.4 + k * 1.7, 0.9, 2.9); }
        relayLamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); relayLamp.position.set(2.6, 15.8, 1.6); G1.add(relayLamp); Wd.fxObjs.push(relayLamp); }
      /* well camp, off to starboard */
      { const G2 = sites[2], cx = -4, cz = 27, y0 = SW.duneH(cx, cz) - 0.15; G2.position.set(cx, y0, cz);
        for (const [x, z, s, c] of [[-4, 0, 1.2, canvasM], [0.5, 2.6, 1, coral], [3.6, -0.4, 1.1, canvasM]]) { put(G2, new THREE.ConeGeometry(2.1 * s, 2.3 * s, 4, 1, true), c, x, 1.15 * s + 0.1, z, 0.6); put(G2, new THREE.CylinderGeometry(0.03, 0.03, 2.9 * s, 5), steelM, x, 1.45 * s, z); }
        for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) { const leg = put(G2, new THREE.CylinderGeometry(0.05, 0.07, 8.4, 6), steelM, 7.5 + x * 0.55, 4.2, -3.5 + z * 0.55); leg.rotation.z = -x * 0.13; leg.rotation.x = z * 0.13; }
        fan = new THREE.Group(); fan.position.set(7.5, 8.6, -2.9); G2.add(fan); for (let k = 0; k < 10; k++) { const bl = put(fan, new THREE.BoxGeometry(0.34, 1.5, 0.03), cream, 0, 0.95, 0); bl.position.set(Math.sin(k * 0.6283) * 0.95, Math.cos(k * 0.6283) * 0.95, 0); bl.rotation.z = -k * 0.6283; bl.rotation.y = 0.35; }
        put(G2, new THREE.BoxGeometry(0.05, 1.3, 2.2), coral, 7.5, 8.6, -4.6); put(G2, new THREE.CylinderGeometry(1.3, 1.3, 1.5, 18), steelM, 7.5, 0.85, 0.6); put(G2, new THREE.CylinderGeometry(1.2, 1.2, 0.05, 18), glassM, 7.5, 1.5, 0.6);
        for (const [x, z, c] of [[-1.2, -2.8, cream], [-0.3, -3.1, coral], [-0.8, -2.9, dark]]) put(G2, new THREE.BoxGeometry(0.8, 0.6, 0.7), c, x, c === dark ? 0.95 : 0.4, z, x);
        put(G2, new THREE.BoxGeometry(2.6, 0.7, 1.4), cream, -7.2, 0.95, 3.2, 0.5); put(G2, new THREE.BoxGeometry(1.0, 0.6, 1.3), dark, -7.6, 1.55, 3.4, 0.5); for (const [x, z] of [[-8.2, 2.9], [-6.9, 2.2], [-7.6, 4.2], [-6.2, 3.5]]) put(G2, new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12).rotateX(Math.PI / 2), dark, x, 0.42, z, 0.5);
        fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xff9a40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); fire.position.set(0.2, 0.6, -0.6); fire.scale.set(3, 3, 1); G2.add(fire); Wd.fxObjs.push(fire); }
      /* someone at each stop, and a lamp or two for the night */
      const lampAt = (grp, x, y, z, hex, size) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); sp.position.set(x, y, z); sp.scale.setScalar(size); grp.add(sp); Wd.fxObjs.push(sp); nightLamps.push(sp); return sp; };
      lampAt(sites[1], -2.6, 2.6, 0.2, 0xffc060, 2.2); lampAt(sites[1], 3.4, 2.4, -1.4, 0xffc060, 1.8); lampAt(sites[2], -4, 1.2, 0.9, 0xffb050, 2.4); lampAt(sites[2], 3.6, 1.1, 0.5, 0xffb050, 2.0);
      if (o.person) {
        const stand = (grp, look, x, y, z, ry) => { const p = o.person(false, look); grp.add(p.P); p.P.position.set(x, y, z); p.P.rotation.y = ry; return p; };
        const tech = stand(sites[1], 2, -1.6, 0.45, 0.5, 2.6); tech.arms[1].rotation.x = -1.3; tech.arms[1].low.rotation.x = -0.9;
        stand(sites[1], 0, 1.2, 0.45, 2.6, 0.4);
        waver = stand(sites[2], 1, 1.4, 0.1, -1.6, -1.2); const sitter = stand(sites[2], 3, -0.9, -0.42, 0.4, 2.4); for (const l of sitter.legs) { l.rotation.x = -1.5; l.low.rotation.x = 1.2; } for (const a of sitter.arms) a.rotation.x = -0.6;
      }
      /* night market at the well camp: striped stall awnings on poles, crates of goods, and strings of lights
         between the poles that come on after dusk, with a few people browsing */
      { const G2 = sites[2], mk = new THREE.Group(); mk.position.set(-2.5, 0, -8.5); G2.add(mk);
        const stripeTex = (a, b) => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return SW.C.srgb(t); };
        const awn = [['#D44A3A', '#E9DFC8'], ['#2F5F96', '#E9DFC8'], ['#C9902F', '#3A2A1C'], ['#56603A', '#E9DFC8']].map(([a, b]) => { const m = new THREE.MeshStandardMaterial({ map: stripeTex(a, b), roughness: 0.9, side: THREE.DoubleSide }); m.onBeforeCompile = SW.fogUniforms; return m; });
        const wood = std('#5A4430', 0.9), goods = [std('#C9902F', 0.8), std('#8A3A2A', 0.8), std('#3E6A4A', 0.8), std('#D6C7A4', 0.8)];
        const poles = [];
        for (let i = 0; i < 4; i++) { const x = i * 3.4 - 5.1, z = (i % 2) * 0.8;
          const roof = put(mk, new THREE.PlaneGeometry(2.8, 2.0).rotateX(-Math.PI / 2 + 0.35), awn[i], x, 2.3, z); roof.castShadow = true;
          for (const [dx, dz] of [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]]) { put(mk, new THREE.CylinderGeometry(0.04, 0.05, dz < 0 ? 2.6 : 2.0, 6), wood, x + dx, dz < 0 ? 1.3 : 1.0, z + dz); if (dz < 0) poles.push(new THREE.Vector3(x + dx, 2.62, z + dz)); }
          put(mk, new THREE.BoxGeometry(2.4, 0.8, 0.9), wood, x, 0.4, z + 0.3);
          for (let k = 0; k < 5; k++) put(mk, new THREE.BoxGeometry(0.32, 0.22, 0.28), goods[(i + k) % 4], x - 0.9 + k * 0.45, 0.92, z + 0.25, k * 0.3); }
        /* strings of bulbs, sagging between the back poles */
        const bulbMat = new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xffd28a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 });
        for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; for (let k = 1; k < 7; k++) { const f = k / 7, sp = new THREE.Sprite(bulbMat); sp.position.set(a.x + (b.x - a.x) * f, a.y - Math.sin(Math.PI * f) * 0.35, a.z + (b.z - a.z) * f); sp.scale.set(0.5, 0.5, 1); mk.add(sp); Wd.fxObjs.push(sp); } }
        nightLamps.push({ material: bulbMat });
        if (o.person) for (const [x, z, ry, lk] of [[-4.2, 1.6, 3.0, 0], [-0.5, 1.9, 2.6, 2], [2.6, 2.2, -2.8, 1], [5.4, 1.7, 3.3, 3]]) { const p = o.person(false, lk); mk.add(p.P); p.P.position.set(x, 0.1, z); p.P.rotation.y = ry; }
        SW.mergeStatic(mk); }

      /* ---------- more stops on the cruise loop: an oasis, ruins and a salt pan ---------- */
      const R3 = SW.rng(4242);
      const at = (G, cx, cz, sink) => { let y0 = Infinity; for (const [dx, dz] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) y0 = Math.min(y0, SW.duneH(cx + dx, cz + dz)); G.position.set(cx, y0 - (sink || 0), cz); return (x, z) => SW.duneH(cx + x, cz + z) - G.position.y; };
      /* oasis: a spring-fed pool ringed by reeds and date palms, a tent, and someone filling water jars */
      { const G = sites[3], gy = at(G, 6, -31, 0.1);
        const water = new THREE.MeshStandardMaterial({ color: SW.col('#2C5552'), roughness: 0.06, metalness: 0.35 }); water.onBeforeCompile = SW.fogUniforms;
        const damp = std('#7D6A4C', 1), green = std('#5D7436', 0.9, false, THREE.DoubleSide), trunkM = std('#6B5238', 0.95, true), reedM = std('#8C8A4A', 0.95, true), jar = std('#B5653A', 0.8);
        const blob = (r, wob, seg, y, mat) => { const g = new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), a = g.attributes.position;
          for (let i = 1; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), th = Math.atan2(z, x), k = 1 + wob * (Math.sin(th * 3 + 1.3) * 0.6 + Math.sin(th * 5 + 0.4) * 0.4); a.setXYZ(i, x * k, 0, z * k * 0.8); }
          g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.y = y; m.receiveShadow = true; G.add(m); return m; };
        blob(10.5, 0.12, 48, 0.04, damp); pool = blob(7.6, 0.12, 48, 0.12, water); pool.userData.keep = true;
        /* date palms: a leaning trunk and a crown of drooping fronds */
        const frond = (() => { const P2 = [], I2 = [], L = 3.4, n = 8;
          for (let i = 0; i <= n; i++) { const t = i / n, x = t * L, y = Math.sin(t * Math.PI * 0.55) * 0.7 - t * t * 1.9, w = 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04));
            P2.push(x, y - w * 0.18, -w, x, y + 0.06, 0, x, y - w * 0.18, w); }
          for (let i = 0; i < n; i++) { const a = i * 3; I2.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setIndex(I2); g.computeVertexNormals(); return g; })();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + R3() * 0.5, r = 9 + R3() * 3.5, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8, h = 6 + R3() * 3, lean = 0.4 + R3() * 1.2, la = a + (R3() - 0.5);
          const top = new V3(x + Math.cos(la) * lean, gy(x, z) + h, z + Math.sin(la) * lean);
          const curve = new THREE.CatmullRomCurve3([new V3(x, gy(x, z) - 0.3, z), new V3(x + Math.cos(la) * lean * 0.25, gy(x, z) + h * 0.5, z + Math.sin(la) * lean * 0.25), top]);
          put(G, new THREE.TubeGeometry(curve, 10, 0.2, 6, false), trunkM, 0, 0, 0);
          for (let k = 0; k < 11; k++) { const f = new THREE.Mesh(frond, green); f.position.copy(top); f.rotation.set(0, (k / 11) * Math.PI * 2 + R3() * 0.3, (R3() - 0.5) * 0.5, 'YZX'); const sc = 0.8 + R3() * 0.35; f.scale.set(sc, sc, sc); f.castShadow = true; G.add(f); }
          put(G, new THREE.SphereGeometry(0.32, 8, 6), trunkM, top.x, top.y - 0.15, top.z);
        }
        /* reeds round the water */
        { const reed = new THREE.ConeGeometry(0.05, 1, 4).translate(0, 0.5, 0), im = new THREE.InstancedMesh(reed, reedM, 140); let k = 0;
          for (let i = 0; i < 140; i++) { const a = R3() * Math.PI * 2, r = 7.4 + R3() * 1.6, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8; e.set((R3() - 0.5) * 0.4, 0, (R3() - 0.5) * 0.4); q.setFromEuler(e); im.setMatrixAt(k++, m4.compose(p.set(x, 0.05, z), q, s.set(1, 0.8 + R3() * 1.4, 1))); }
          im.castShadow = true; G.add(im); }
        /* a tent and jars by the water, and the person filling them */
        put(G, new THREE.ConeGeometry(2.4, 2.6, 6, 1, true), canvasM, -3.5, gy(-3.5, 11) + 1.3, 11, 0.4);
        put(G, new THREE.CylinderGeometry(0.03, 0.03, 3.1, 5), steelM, -3.5, gy(-3.5, 11) + 1.55, 11);
        for (const [x, z] of [[2.6, 6.9], [3.1, 7.2], [2.2, 7.4]]) put(G, new THREE.SphereGeometry(0.24, 10, 8).scale(1, 1.3, 1), jar, x, gy(x, z) + 0.28, z);
        lampAt(G, -2.4, 1.2, 9.6, 0xffb050, 2.2);
        if (o.person) { const pp = o.person(false, 1); G.add(pp.P); pp.P.position.set(1.8, gy(1.8, 6.6) - 0.05, 6.6); pp.P.rotation.y = Math.PI; filler = pp; for (const l of pp.legs) { l.rotation.x = -1.1; l.low.rotation.x = 1.9; } pp.P.position.y -= 0.45; }
      }
      /* ruins: a colonnade of sandstone pillars, some still carrying their beam, a standing arch and fallen drums */
      { const G = sites[4], gy = at(G, -8, 30, 0.2), stone = std('#B98E62', 0.95, true), stone2 = std('#9C7450', 0.95, true);
        for (let i = 0; i < 9; i++) {
          const x = -14 + i * 3.4, z = -3 + (i % 2) * 0.2, whole = i === 2 || i === 3 || i === 6 || i === 7, h = whole ? 6.4 : 1.2 + R3() * 3.6, y = gy(x, z) - 0.4;
          put(G, new THREE.CylinderGeometry(0.52, 0.6, h, 10), i % 3 ? stone : stone2, x, y + h / 2, z, R3());
          put(G, new THREE.BoxGeometry(1.5, 0.45, 1.5), stone2, x, y + 0.22, z);
          if (whole) put(G, new THREE.BoxGeometry(1.4, 0.4, 1.4), stone2, x, y + h + 0.2, z);
        }
        for (const x0 of [-7.2, 6.4]) put(G, new THREE.BoxGeometry(4.6, 0.75, 1.2), stone, x0 + 1.7, gy(x0, -3) - 0.4 + 6.4 + 0.77, -2.9);
        /* the arch, its keystone and a pier each side */
        { const ax = 4, az = 9, y = gy(ax, az) - 0.3;
          const arch = put(G, new THREE.TorusGeometry(2.4, 0.5, 6, 14, Math.PI), stone, ax, y + 3.6, az, 0.35); arch.scale.z = 1.6;
          for (const sx of [-1, 1]) put(G, new THREE.BoxGeometry(1.0, 3.6, 1.6), stone2, ax + Math.cos(0.35) * sx * 2.4, y + 1.8, az - Math.sin(0.35) * sx * 2.4, 0.35);
          put(G, new THREE.BoxGeometry(0.6, 0.8, 1.7), stone2, ax, y + 6.3, az, 0.35); }
        /* walls standing to different heights, half drowned in sand */
        for (let i = 0; i < 6; i++) { const x = -16 + i * 2.2, z = 12, hgt = 0.6 + Math.abs(Math.sin(i * 1.9)) * 2.6; put(G, new THREE.BoxGeometry(2.25, hgt, 0.7), i % 2 ? stone : stone2, x, gy(x, z) + hgt / 2 - 0.3, z); }
        /* fallen drums and blocks */
        for (let i = 0; i < 9; i++) { const x = -15 + R3() * 26, z = -10 + R3() * 6;
          if (i % 2) { const d = put(G, new THREE.CylinderGeometry(0.55, 0.55, 1.2 + R3(), 10), stone, x, gy(x, z) + 0.35, z, R3() * 6.3); d.rotation.z = Math.PI / 2; }
          else put(G, new THREE.BoxGeometry(0.8 + R3(), 0.6 + R3() * 0.5, 0.8 + R3()), stone2, x, gy(x, z) + 0.15, z, R3() * 6.3); }
        lampAt(G, 4, 1.4, 9, 0xffa040, 2.0);
      }
      /* salt pan: a dry lake bed with a white crust cracked into plates, survey stakes and a heap of raked salt */
      { const G = sites[5], cx = 2, cz = -34; G.position.set(cx, 0, cz);
        const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
        g.fillStyle = '#E6E0D0'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (200 + R3() * 40 | 0) + ',' + (190 + R3() * 40 | 0) + ',' + (170 + R3() * 40 | 0) + ',0.25)'; g.beginPath(); g.arc(R3() * 512, R3() * 512, 6 + R3() * 30, 0, 7); g.fill(); }
        /* the cracks: a jittered hex net, drawn wrapped so the tile repeats */
        g.strokeStyle = 'rgba(120,104,80,0.75)'; g.lineWidth = 2.2; g.lineJoin = 'round';
        const hx = 64, hy = hx * 0.866;
        const jit = (i, j) => { const r = SW.rng(i * 131 + j * 7 + 5); return [(r() - 0.5) * 18, (r() - 0.5) * 18]; };
        const node = (i, j) => { const ii = ((i % 8) + 8) % 8, jj = ((j % 10) + 10) % 10, [dx, dy] = jit(ii, jj); return [i * hx + (j % 2 ? hx / 2 : 0) + dx, j * hy * 0.94 + dy]; };
        for (let j = -1; j < 11; j++) for (let i = -1; i < 9; i++) { const a = node(i, j), b = node(i + 1, j), d = node(i + (j % 2 ? 1 : 0), j + 1);
          for (const [p1, p2] of [[a, b], [a, d]]) for (const ox of [0, -512]) for (const oy of [0, -512]) { g.beginPath(); g.moveTo(p1[0] + ox, p1[1] + oy); g.lineTo(p2[0] + ox, p2[1] + oy); g.stroke(); } }
        const tex = SW.C.srgb(new THREE.CanvasTexture(c)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 3); tex.anisotropy = 4;
        const salt = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); salt.onBeforeCompile = SW.fogUniforms;
        const geo = new THREE.PlaneGeometry(86, 44, 43, 22).rotateX(-Math.PI / 2), a = geo.attributes.position;
        /* the crust fades into the sand at its ragged edge: white vertex colour, alpha from an elliptical mask */
        const col = new Float32Array(a.count * 4);
        for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, SW.duneH(cx + x, cz + z) + 0.18);
          const th = Math.atan2(z, x), d = Math.hypot(x / 43, z / 22) * (1 + 0.12 * Math.sin(th * 4 + 1) + 0.06 * Math.sin(th * 9));
          col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = 1 - SW.smooth(0.55, 0.95, d); }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.computeVertexNormals();
        const pan = new THREE.Mesh(geo, salt); pan.receiveShadow = true; pan.renderOrder = 1; pan.userData.keep = true; G.add(pan);
        for (let i = 0; i < 7; i++) { const x = -30 + i * 10, z = 17; put(G, new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), coral, x, SW.duneH(cx + x, cz + z) + 0.5, z); }
        for (const [x, z, r] of [[12, -6, 1.6], [14.5, -4.6, 1.1], [10.4, -3.8, 0.9]]) put(G, new THREE.ConeGeometry(r, r * 0.9, 9), std('#EEE9DD', 0.6), x, SW.duneH(cx + x, cz + z) + r * 0.42, z);
        put(G, new THREE.BoxGeometry(0.08, 2.1, 0.08), steelM, -24, SW.duneH(cx - 24, cz - 14) + 1, -14); put(G, new THREE.BoxGeometry(1.6, 0.9, 0.05), std('#7A5A3E', 0.9), -24, SW.duneH(cx - 24, cz - 14) + 1.9, -14, 0.3);
      }
      /* fewer draw calls: the fixed props of each stop, the market and the fan blades fold into one mesh per material */
      SW.mergeStatic(fan); for (let k = 1; k < sites.length; k++) { SW.mergeStatic(sites[k]); sites[k].visible = false; ground.add(sites[k]); } }
    Wd.setSite = function (k) { for (let i = 1; i < sites.length; i++) sites[i].visible = i === k; };
    Wd.siteCount = sites.length;

    /* dust devils: two twisting columns of sand that wander the dunes on hot afternoons, more in a storm */
    const devMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uCol: { value: SW.col('#E3C28E') } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD; void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vec3 e = cameraPosition - wp.xyz; vD = length(e); vV = e/vD; gl_Position = projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float uT, uA; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD;\n' +
        'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }\n' +
        'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        'void main(){ float y = vUv.y, u = vUv.x*8.0; float s = n(vec2(u + y*6.0 - uT*1.7, y*5.0 - uT*0.9))*0.6 + n(vec2(u*2.3 + y*11.0 - uT*2.8, y*13.0 - uT*2.1))*0.4;\n' +
        '  float edge = pow(abs(dot(normalize(vN), vV)), 0.8), fog = exp(-vD*0.006);\n' +
        '  float a = smoothstep(0.32, 0.82, s)*edge*smoothstep(0.0, 0.1, y)*(1.0 - smoothstep(0.4, 1.0, y))*uA*fog; gl_FragColor = vec4(uCol, a*0.5); }' });
    const devils = [];
    { const geo = new THREE.CylinderGeometry(3.6, 0.45, 24, 28, 10, true).translate(0, 12, 0), skirtMat = new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xe3c28e, transparent: true, opacity: 0, depthWrite: false });
      for (let i = 0; i < 2; i++) { const g = new THREE.Group(), m = new THREE.Mesh(geo, devMat); m.frustumCulled = false; m.renderOrder = 2; g.add(m);
        const sk = new THREE.Sprite(skirtMat); sk.scale.set(14, 4, 1); sk.position.y = 1.2; g.add(sk); g.visible = false; ground.add(g); Wd.fxObjs.push(m, sk);
        devils.push({ g, m, sk, x: (i ? 0.3 : -0.25) * P, z: i ? 55 : -70, a: i * 2.4 }); }
      devils.skirt = skirtMat; }


    /* ---------- a thunderstorm out on the horizon at dusk: rain shafts under it and lightning now and then ---------- */
    const tStorm = new THREE.Group(); tStorm.visible = false; S.scene.add(tStorm);
    const rainTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(70, 72, 84, 0)'); gr.addColorStop(0.18, 'rgba(70, 72, 84, 0.85)'); gr.addColorStop(0.8, 'rgba(80, 80, 90, 0.55)'); gr.addColorStop(1, 'rgba(80, 80, 90, 0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.2 + Math.random() * 0.4) + ')'; g.fillRect(Math.random() * 64, 0, 1 + Math.random() * 3, 256); }
      const g2 = c.getContext('2d'); g2.globalCompositeOperation = 'destination-in'; const e = g2.createLinearGradient(0, 0, 64, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.3, '#000'); e.addColorStop(0.7, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = e; g2.fillRect(0, 0, 64, 256);
      return new THREE.CanvasTexture(c); })();
    const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, depthWrite: false, fog: false, opacity: 0 });
    const shafts = [], STORM_DIR = new THREE.Vector3(-0.55, 0, -0.83).normalize(), STORM_R = 820;
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(70 + i * 18, 190), rainMat); m.position.set(STORM_DIR.x * STORM_R + (i - 1.5) * 75 * STORM_DIR.z, 70, STORM_DIR.z * STORM_R - (i - 1.5) * 75 * STORM_DIR.x); tStorm.add(m); shafts.push(m); }
    const cellMat = new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0x3b3e4a, transparent: true, depthWrite: false, fog: false, opacity: 0 });
    for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(cellMat); sp.scale.set(260 + i * 40, 110, 1); sp.position.set(STORM_DIR.x * STORM_R + (i - 2) * 60 * STORM_DIR.z, 175 + (i % 2) * 18, STORM_DIR.z * STORM_R - (i - 2) * 60 * STORM_DIR.x); tStorm.add(sp); }
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0, blending: THREE.AdditiveBlending });
    const flashMat = new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xbfd0ff, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0, blending: THREE.AdditiveBlending });
    const flash = new THREE.Sprite(flashMat); flash.scale.set(420, 260, 1); tStorm.add(flash);
    let bolt = null, nextBolt = 3, boltT = 9;
    /* the flash lights the scene a little: a light of its own, dark until a strike */
    const flashLight = new THREE.HemisphereLight(0xbfd0ff, 0x302a26, 0); S.scene.add(flashLight);
    function strike() {
      if (bolt) { tStorm.remove(bolt); bolt.geometry.dispose(); }
      const ox = STORM_DIR.x * STORM_R + (Math.random() - 0.5) * 220 * STORM_DIR.z, oz = STORM_DIR.z * STORM_R - (Math.random() - 0.5) * 220 * STORM_DIR.x, pts = [];
      let x = 0, z = 0; for (let y = 170; y >= 0; y -= 12 + Math.random() * 10) { pts.push(new THREE.Vector3(ox + x, y, oz + z)); x += (Math.random() - 0.5) * 22; z += (Math.random() - 0.5) * 22; } pts.push(new THREE.Vector3(ox + x, -2, oz + z));
      const geos = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), pts.length * 3, 1.1, 4, false)];
      /* a branch or two off the main channel */
      for (let b = 0; b < 2; b++) { const k = 2 + Math.floor(Math.random() * (pts.length - 4)), bp = [pts[k].clone()]; let p = pts[k].clone(); for (let j = 0; j < 4; j++) { p = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, -14 - Math.random() * 10, (Math.random() - 0.5) * 30)); bp.push(p); }
        geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 12, 0.6, 3, false)); }
      const g = new THREE.Group(); for (const gg of geos) g.add(new THREE.Mesh(gg, boltMat)); bolt = g; bolt.geometry = { dispose() { for (const gg of geos) gg.dispose(); } }; tStorm.add(bolt);
      flash.position.set(ox, 165, oz); boltT = 0;
      if (SW.sfx && SW.sfx.thunder) setTimeout(() => SW.sfx.thunder(), 2400 + Math.random() * 1200);
    }

    /* ---------- birds: a loose flock wheeling over the dunes at dawn and dusk ---------- */
    const NB = window.SW_LOW ? 9 : 16;
    const birdGeo = new THREE.BufferGeometry();
    birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.1, 0, 0, -0.12, 0, 0, -0.05, 0, 0.55, 0.1, 0, 0, -0.05, 0, -0.55, -0.12, 0, 0, 0.18, 0, 0, -0.2, 0, -0.04, -0.2, 0, 0.04, -0.15, 0, 0, -0.3, 0, -0.08, -0.3, 0, 0.08].map((v) => v * 1.6), 3));
    birdGeo.computeVertexNormals();
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x2a2622, side: THREE.DoubleSide, fog: true });
    const birds = new THREE.InstancedMesh(birdGeo, birdMat, NB); birds.frustumCulled = false; birds.visible = false; S.scene.add(birds);
    const bState = []; for (let i = 0; i < NB; i++) bState.push({ r: 18 + Math.random() * 26, h: 16 + Math.random() * 14, a: Math.random() * 6.28, w: 0.25 + Math.random() * 0.12, ph: Math.random() * 6.28 });
    const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bp = new THREE.Vector3(), bs = new THREE.Vector3(1, 1, 1), be = new THREE.Euler(), flapL = new THREE.Matrix4();

    /* ---------- a lighthouse on a dune top beyond the base, its beam sweeping at night ---------- */
    const lh = new THREE.Group(); { const lx = -78, lz = 105, ly = SW.duneH(lx, lz) - 0.4; lh.position.set(lx, ly, lz); ground.add(lh);
      const cream = std('#E4DAC2', 0.8), red = std('#C9402F', 0.7), dark = std('#2A2622', 0.6);
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - (i + 1) * 0.12, 1.5 - i * 0.12, 3, 16), i % 2 ? red : cream); m.position.y = 1.5 + i * 3; m.castShadow = true; lh.add(m); }
      const gal = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.18, 16), dark); gal.position.y = 15.1; lh.add(gal);
      const room = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6a8, toneMapped: false, transparent: true, opacity: 0.85 })); room.position.y = 15.9; lh.add(room); lh.userData.room = room;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.0, 12), red); cap.position.y = 17.1; cap.castShadow = true; lh.add(cap); SW.mergeStatic(lh);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide });
      const rot = new THREE.Group(); rot.position.y = 15.9; lh.add(rot); lh.userData.rot = rot; lh.userData.beam = beamMat;
      for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(9, 160, 20, 1, true).translate(0, -80, 0).rotateZ(s * Math.PI / 2), beamMat); rot.add(b); Wd.fxObjs.push(b); }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); glow.scale.set(9, 9, 1); glow.position.y = 15.9; lh.add(glow); lh.userData.glow = glow; Wd.fxObjs.push(glow); }
    /* a second camp fire, at the relay station */
    const fire2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0xff9a40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 })); fire2.position.set(-3.6, 0.6, 2.4); fire2.scale.set(2.6, 2.6, 1); sites[1].add(fire2); Wd.fxObjs.push(fire2);
    { const logs = std('#3A2A1C', 0.9); for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), logs); l.position.set(-3.6, 0.12, 2.4); l.rotation.set(Math.PI / 2, i * 1.05, 0.3); sites[1].add(l); } }

    /* u: dt, time, hour, storm, night, hdr, reduce, camera, center */

    /* ---------- traffic on the horizon: now and then a formation of jets high up, trailing contrails, or a pair of
       slow cargo planes low over the far dunes. They fly well beyond the fog wall, so they carry their own haze;
       at night only their navigation lights show. ---------- */
    const traffic = (() => {
      const T = { list: [], next: 14, kind: 0 }, root = new THREE.Group(); S.scene.add(root);
      const glowTex = SW.glowTex(), haze = new THREE.Color(), dark = new THREE.Color('#2A2E36'), tmpC = new THREE.Color();
      const bodyMat = new THREE.MeshBasicMaterial({ color: 0x555a63, fog: false, transparent: true, opacity: 1 });
      /* contrails thicken and fade with age: opaque just behind the jet, gone at the far end */
      const trailTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.93, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
      const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: trailTex, fog: false, transparent: true, depthWrite: false, opacity: 0 });
      const lamp = (hex) => new THREE.SpriteMaterial({ map: glowTex, color: hex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
      const LM = { red: lamp(0xff3020), green: lamp(0x30ff70), white: lamp(0xffffff) };
      /* both airframes point along +x, one merged geometry each */
      const merge = (parts) => { const P = [], N = [], I = [];
        for (const [g, m] of parts) { g.applyMatrix4(m); const a = g.attributes.position, n = g.attributes.normal, base = P.length / 3;
          for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); }
          if (g.index) for (const k of g.index.array) I.push(base + k); else for (let i = 0; i < a.count; i++) I.push(base + i); }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setIndex(I); return G; };
      const Mx = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(sx || 1, sy || 1, sz || 1));
      const cyl = () => new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2);
      /* a jet: a slim fuselage, swept wings, a fin and tailplanes, about 16 m long */
      const jetGeo = merge([[cyl(), Mx(0, 0, 0, 0, 0, 0, 15, 0.75, 0.75)], [new THREE.ConeGeometry(0.75, 2.4, 8).rotateZ(-Math.PI / 2), Mx(8.6, 0, 0)],
        [new THREE.BoxGeometry(4.2, 0.18, 11), Mx(-0.6, -0.1, 0, 0, 0, 0)], [new THREE.BoxGeometry(2.4, 3.2, 0.16), Mx(-6.4, 1.6, 0, 0, 0, -0.45)], [new THREE.BoxGeometry(2.0, 0.14, 4.6), Mx(-6.6, 0.2, 0)]]);
      /* a cargo plane: a fat fuselage, a high straight wing with four engines, a tall fin, about 30 m long */
      const cargoParts = [[cyl(), Mx(0, 0, 0, 0, 0, 0, 28, 2.2, 2.2)], [new THREE.SphereGeometry(2.2, 10, 8), Mx(14, 0, 0, 0, 0, 0, 1.3, 1, 1)], [new THREE.BoxGeometry(4.6, 0.4, 40), Mx(1.5, 1.9, 0)],
        [new THREE.BoxGeometry(5, 6, 0.4), Mx(-12.5, 4, 0, 0, 0, -0.3)], [new THREE.BoxGeometry(4, 0.3, 13), Mx(-13, 1.2, 0)]];
      for (const z of [-13, -6.5, 6.5, 13]) cargoParts.push([cyl(), Mx(3.2, 1.2, z, 0, 0, 0, 4.4, 0.75, 0.75)]);
      const cargoGeo = merge(cargoParts);
      const trailGeo = new THREE.CylinderGeometry(1.4, 0.35, 1, 6, 1, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0);
      /* one flight: n aircraft in formation along a straight line past the camera, closest at a bearing in view */
      function launch(cam) {
        const jet = T.kind % 3 !== 2, n = jet ? 2 + (Math.random() < 0.5 ? 1 : 0) : 2, f = new V3(1, 0, 0); if (cam.getWorldDirection) cam.getWorldDirection(f); f.y = 0; if (f.lengthSq() < 1e-6) f.set(1, 0, 0); f.normalize();
        const bear = Math.atan2(f.z, f.x) + (Math.random() - 0.5) * 1.2, D = jet ? 600 + Math.random() * 100 : 560 + Math.random() * 100;
        const c = new V3(cam.position.x + Math.cos(bear) * D, jet ? 150 + Math.random() * 80 : 60 + Math.random() * 40, cam.position.z + Math.sin(bear) * D);
        const dir = new V3(-Math.sin(bear), 0, Math.cos(bear)).multiplyScalar(Math.random() < 0.5 ? 1 : -1), speed = jet ? 125 : 62, half = 900;
        const start = c.clone().addScaledVector(dir, -half), heading = Math.atan2(-dir.z, dir.x), craft = [];
        for (let i = 0; i < n; i++) {
          const g = new THREE.Group(), m = new THREE.Mesh(jet ? jetGeo : cargoGeo, bodyMat); g.add(m); g.rotation.y = heading; root.add(g);
          const side = new V3(-dir.z, 0, dir.x), off = jet ? new V3().addScaledVector(dir, -i * 22).addScaledVector(side, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 16) : new V3().addScaledVector(dir, -i * 70).addScaledVector(side, i * 30);
          off.y = jet ? -i * 3 : i * 6;
          const span = jet ? 5.5 : 20, len = jet ? -7.5 : -14, L = [];
          for (const [mat, x, z, s] of [[LM.red, 0, -span, jet ? 9 : 14], [LM.green, 0, span, jet ? 9 : 14], [LM.white, len, 0, jet ? 12 : 18]]) { const sp = new THREE.Sprite(mat); sp.position.set(x, 0, z); sp.scale.setScalar(s); g.add(sp); L.push(sp); }
          let trail = null; if (jet) { trail = new THREE.Mesh(trailGeo, trailMat); root.add(trail); }
          craft.push({ g, off, trail, L });
        }
        T.list.push({ craft, start, dir, speed, s: 0, len: half * 2, jet, fade: 0 });
        T.kind++;
      }
      T.update = function (u) {
        const on = !u.reduce && u.storm < 0.4 && u.camera, night = u.night || 0;
        if (on) { T.next -= u.dt; if (T.next <= 0) { launch(u.camera); T.next = 35 + Math.random() * 45; } }
        /* haze: the silhouette sinks most of the way into the horizon colour by day, almost to black at night */
        haze.copy(S.scene.fog.color); tmpC.copy(dark).lerp(haze, 0.55 - 0.35 * night); bodyMat.color.copy(tmpC);
        bodyMat.opacity = 1 - 0.7 * night; trailMat.opacity = 0.42 * (1 - night) * (1 - u.storm);
        const blink = (Math.sin(u.time * 6.0) > 0.85) ? 1 : 0;
        LM.red.opacity = LM.green.opacity = 0.25 + 0.75 * night; LM.white.opacity = blink * (0.3 + 0.7 * night);
        for (let k = T.list.length - 1; k >= 0; k--) {
          const F = T.list[k]; F.s += F.speed * u.dt; const done = F.s > F.len;
          if (done) F.fade += u.dt;
          for (const c of F.craft) {
            const p = c.g.position.copy(F.start).addScaledVector(F.dir, Math.min(F.s, F.len)).add(c.off); c.g.visible = !done;
            if (c.trail) { const tl = Math.min(F.s, 320) * (done ? Math.max(0, 1 - F.fade / 6) : 1); c.trail.visible = tl > 2; c.trail.position.copy(p).addScaledVector(F.dir, -6); c.trail.scale.set(tl, 1 + tl / 320, 1 + tl / 320); c.trail.rotation.y = c.g.rotation.y; }
          }
          if (done && F.fade > 6) { for (const c of F.craft) { root.remove(c.g); if (c.trail) root.remove(c.trail); } T.list.splice(k, 1); }
        }
      };
      return T;
    })();
    Wd.traffic = traffic;
    Wd.update = function (u) {
      traffic.update(u);
      /* dusk thunderstorm out on the horizon (not in a sandstorm): rain shafts face the camera, lightning every few seconds */
      { const k = SW.smooth(17.2, 18.3, u.hour) * (1 - SW.smooth(20.6, 21.8, u.hour)) * (1 - u.storm) * (u.reduce ? 0.6 : 1);
        tStorm.visible = k > 0.01; rainMat.opacity = 0.5 * k; cellMat.opacity = 0.65 * k;
        if (tStorm.visible) { const cam = u.camera; if (cam) for (const m of shafts) m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z);
          nextBolt -= u.dt; if (nextBolt <= 0 && !u.reduce) { strike(); nextBolt = 3.5 + Math.random() * 7; }
          boltT += u.dt; const fl = boltT < 0.45 ? Math.max(0, Math.sin(boltT * 40) * 0.5 + 0.5) * (1 - boltT / 0.45) : 0;
          boltMat.opacity = fl * k * (u.hdr ? 1 : 0.8); boltMat.color.setRGB(0.87, 0.91, 1).multiplyScalar(u.hdr ? 6 : 1.5); flashMat.opacity = fl * k * 0.7; if (bolt) bolt.visible = fl > 0.01;
          flashLight.intensity = fl * k * 0.45; }
        else flashLight.intensity = 0; }
      /* birds: wheel round a point near the ship, flapping, then gliding a while */
      { const k = (SW.smooth(5.4, 6.2, u.hour) * (1 - SW.smooth(8.0, 9.0, u.hour)) + SW.smooth(17.2, 18.0, u.hour) * (1 - SW.smooth(19.6, 20.4, u.hour))) * (1 - u.storm);
        birds.visible = k > 0.05 && !u.reduce;
        if (birds.visible) { const c = u.center || bp.set(0, 0, 0), cx = c.x + 30, cz = c.z - 25, cy = (c.y || 0);
          birdMat.color.setRGB(0.16, 0.15, 0.14).multiplyScalar(1 - 0.5 * u.night);
          bState.forEach((b, i) => { b.a += u.dt * b.w; const x = cx + Math.cos(b.a) * b.r, z = cz + Math.sin(b.a) * b.r * 0.7, y = cy + b.h + Math.sin(b.a * 2 + b.ph) * 1.5;
            const glide = Math.sin(u.time * 0.4 + b.ph) > 0.3, f = glide ? 0.1 : Math.sin(u.time * 11 + b.ph);
            be.set(0.35 * Math.sign(b.w), Math.atan2(-Math.cos(b.a) * 0.7, -Math.sin(b.a)), 0, 'YXZ'); bp.set(x, y, z); bs.set(k, 1, k);
            bm.compose(bp, bq.setFromEuler(be), bs); flapL.makeScale(1, 1, 0.55 + 0.45 * Math.abs(f)); bm.multiply(flapL);
            birds.setMatrixAt(i, bm); });
          birds.instanceMatrix.needsUpdate = true; } }
      /* lighthouse: beam sweeps at night and in a sandstorm */
      { const n = Math.max(u.night, u.storm * 0.8); lh.userData.rot.rotation.y += u.reduce ? 0 : u.dt * 0.9; lh.userData.beam.opacity = 0.09 * n; lh.userData.glow.material.opacity = 0.9 * n;
        lh.userData.room.material.color.setRGB(1, 0.9, 0.66).multiplyScalar(0.6 + n * (u.hdr ? 3 : 1)); }
      if (sites[1].visible) fire2.material.opacity = u.night * (0.65 + 0.25 * Math.sin(u.time * 8.3) * Math.sin(u.time * 4.7 + 1));
      /* dust devils: on between late morning and late afternoon; they drift, lean a little and keep near the ship */
      { const k = SW.smooth(10.5, 12.5, u.hour) * (1 - SW.smooth(16.5, 18.2, u.hour)), a = Math.max(k * 0.9, u.storm * 0.8) * (1 - u.night) * (u.reduce ? 0 : 1);
        devMat.uniforms.uA.value = a; devMat.uniforms.uT.value = u.time; devMat.uniforms.uCol.value.set(0xe3c28e).convertSRGBToLinear().multiplyScalar((u.hdr ? 1.5 : 1) * (1 - 0.6 * u.night));
        devils.skirt.opacity = 0.32 * a;
        for (const d of devils) { d.g.visible = a > 0.01; if (!d.g.visible) continue;
          d.a += u.dt * 0.07; d.x += Math.cos(d.a) * u.dt * 2.6; d.z += Math.sin(d.a * 1.3) * u.dt * 2.2; d.z = SW.clamp(d.z, -120, 120);
          const sx = -u.gx; if (d.x - sx > P / 2) d.x -= P; else if (sx - d.x > P / 2) d.x += P;
          d.g.position.set(d.x, Math.max(0, SW.duneH(d.x, d.z)) - 0.5, d.z); d.m.rotation.y -= u.dt * 1.8; d.m.rotation.z = Math.sin(u.time * 0.3 + d.a) * 0.06; } }
      if (!u.reduce) { streakTex.offset.x -= u.dt * (0.1 + 0.5 * u.storm); streakTex.offset.y += u.dt * 0.012; }
      const wo = (0.6 + 0.3 * u.storm) * (1 - 0.82 * u.night);
      for (const m of wisps) m.opacity = wo;
      if (sites[1].visible) { relayLamp.material.opacity = (u.time * 0.8) % 1 < 0.5 ? 0.95 : 0.1; const z = 1 + 1.4 * u.night; relayLamp.scale.set(z, z, 1); }
      for (const l of nightLamps) l.material.opacity = 0.9 * u.night;
      if (sites[2].visible && waver) { const near = Math.abs(u.gx) < 70 && !u.reduce; waver.arms[1].rotation.x = near ? -2.7 : 0; waver.arms[1].rotation.z = near ? Math.sin(u.time * 7) * 0.4 : 0.06; }
      if (sites[2].visible) { if (!u.reduce) fan.rotation.z = -u.time * (1.6 + 3 * u.storm); fire.material.opacity = u.night * (0.7 + 0.2 * Math.sin(u.time * 9) * Math.sin(u.time * 5.3)); }
      if (sites[3].visible && filler && !u.reduce) { const sw = Math.sin(u.time * 1.4); filler.arms[0].rotation.x = -0.9 + sw * 0.35; filler.arms[1].rotation.x = -0.9 + sw * 0.35; filler.P.rotation.x = 0.25 + sw * 0.08; }
      const mk = u.hour < 12 ? 1 - SW.smooth(7.2, 9.2, u.hour) : 0;
      mist.visible = mk > 0.01; mistMat.opacity = 0.36 * mk;
    };
    return Wd;
  };
})();
