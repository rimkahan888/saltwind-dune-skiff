/* app.js: assemble the ship, drive flight modes, camera and controls */
(function () {
  const SW = window.SW, V3 = THREE.Vector3, rad = SW.rad, $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const canvas = $('#stage');
  const progress = window.SW_PROGRESS || function () {};
  /* ui.js and portfolio.js wait for the scene before they wire themselves up */
  const readyQ = [];
  SW.whenReady = (fn) => { if (SW.api) fn(); else readyQ.push(fn); };

  /* The ship's geometry is built in a worker while the main thread prepares the scene. If the
     worker cannot start, fails, or takes too long, the same code runs here instead. */
  function loadShip() {
    const local = () => { SW.buildSource = 'main thread'; progress(0.3, 'Assembling the hull'); return SW.buildShip(); };
    const T3 = window.SW_THREE;
    if (!window.Worker || !T3) return Promise.resolve().then(local);
    return new Promise((resolve) => {
      let done = false, w = null, timer = 0;
      const finish = (get) => { if (done) return; done = true; clearTimeout(timer); try { if (w) w.terminate(); } catch (e) { /* already gone */ } resolve(get()); };
      const STEPS = { library: [0.22, 'Loading the toolkit'], hull: [0.3, 'Plating the hull'], parts: [0.46, 'Fitting engines and wings'], moving: [0.58, 'Rigging the moving parts'], packing: [0.66, 'Stowing the cargo'] };
      try {
        w = new Worker('js/build-worker.js', T3.module ? { type: 'module' } : undefined);
        timer = setTimeout(() => finish(local), 30000);
        w.onmessage = (e) => {
          const m = e.data || {};
          if (m.type === 'progress' && STEPS[m.step]) progress(STEPS[m.step][0], STEPS[m.step][1]);
          else if (m.type === 'done') finish(() => { try { const b = SW.unpackShip(m.ship); SW.buildSource = 'worker'; return b; } catch (err) { return local(); } });
          else if (m.type === 'error') finish(local);
        };
        w.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); finish(local); };
        w.postMessage({ three: T3.url, module: T3.module, files: ['compat.js', 'core.js', 'ship-hull.js', 'ship-parts.js'] });
      } catch (err) { finish(local); }
    });
  }
  const shipReady = loadShip();
  progress(0.14, 'Raising the dunes');
  const S = SW.buildScene(canvas), scene = S.scene, camera = S.camera, renderer = S.renderer;
  shipReady.then(start).catch((err) => { console.error(err); if (!(window.SW_RETRY_LEGACY && window.SW_RETRY_LEGACY()) && window.SW_FAIL) window.SW_FAIL(); });

  async function start(built) {
    progress(0.72, 'Painting the plates');
    /* ---------- build ---------- */
    const { paint, metal, parts, mov } = built;
    const matP = SW.makeWear(0), matM = SW.makeWear(1);
    let tris = 0, nparts = 0;
    const shipMeshes = [];
    const mesh = (b, mat, seed) => { const m = new THREE.Mesh(b.build(seed), mat); m.castShadow = m.receiveShadow = true; m.userData.mat = mat; shipMeshes.push(m); tris += b.tris(); nparts += b.parts; return m; };
    const asm = (b, seed) => { const g = new THREE.Group(); g.add(mesh(b.paint, matP, seed), mesh(b.metal, matM, seed)); return g; };
    const ship = new THREE.Group(); ship.rotation.order = 'YZX'; scene.add(ship);
    const bodyP = mesh(paint, matP), bodyM = mesh(metal, matM); bodyP.customDepthMaterial = bodyM.customDepthMaterial = SW.makeDepth();
    ship.add(bodyP, bodyM);
    const dome = new THREE.Mesh(parts.dome, SW.makeGlass()); dome.renderOrder = 2; dome.userData.mat = dome.material; ship.add(dome);
    /* instrument screen on the cockpit console, now visible through the clear canopy */
    /* it is live: speed and height, an attitude ball and heading, thrust for every engine and a radar sweep, redrawn a
       few times a second (more often when the camera is close). Drawn in a 722 x 128 space so nothing is stretched. */
    const ic = document.createElement('canvas'); ic.width = 512; ic.height = 128;
    const icTex = SW.C.srgb(new THREE.CanvasTexture(ic));
    const drawScreen = (u) => {
      const g = ic.getContext('2d'), C = '#7fe8f0', A = '#efb04a', Rd = '#e5604c';
      g.setTransform(512 / 722, 0, 0, 1, 0, 0); g.fillStyle = '#04161a'; g.fillRect(0, 0, 722, 128);
      g.font = 'bold 15px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textBaseline = 'alphabetic';
      /* speed and altitude */
      g.fillStyle = C; g.globalAlpha = 0.7; g.fillText('SPD KM/H', 14, 24); g.fillText('ALT M', 14, 84); g.globalAlpha = 1;
      g.font = 'bold 40px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(String(Math.round(u.spd * 3.6)).padStart(3, '0'), 14, 62);
      g.font = 'bold 26px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(Math.max(0, u.alt).toFixed(1), 14, 114);
      g.fillStyle = 'rgba(127, 232, 240, 0.18)'; g.fillRect(96, 34, 120, 8); g.fillRect(96, 94, 120, 8);
      g.fillStyle = C; g.fillRect(96, 34, 120 * SW.clamp(u.spd / 46, 0, 1), 8); g.fillRect(96, 94, 120 * SW.clamp(u.alt / 10, 0, 1), 8);
      /* attitude: the horizon tilts with the bank and rides with the pitch; heading tape underneath */
      { const cx = 340, cy = 52, w = 200, h = 80; g.save(); g.beginPath(); g.rect(cx - w / 2, cy - h / 2, w, h); g.clip();
        g.translate(cx, cy + u.pitch * 160); g.rotate(-u.bank); g.fillStyle = 'rgba(239, 176, 74, 0.22)'; g.fillRect(-200, 0, 400, 120);
        g.strokeStyle = C; g.lineWidth = 2; g.beginPath(); g.moveTo(-200, 0); g.lineTo(200, 0); g.stroke();
        g.globalAlpha = 0.5; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(-26, k * 22); g.lineTo(26, k * 22); g.stroke(); } g.restore();
        g.strokeStyle = A; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 10, cy); g.lineTo(cx, cy + 8); g.lineTo(cx + 10, cy); g.lineTo(cx + 34, cy); g.stroke();
        g.strokeStyle = C; g.lineWidth = 1.5; g.strokeRect(cx - w / 2, cy - h / 2, w, h);
        const hdg = ((u.hdg % 360) + 360) % 360; g.save(); g.beginPath(); g.rect(cx - w / 2, 98, w, 28); g.clip(); g.fillStyle = C; g.font = '13px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center';
        for (let d = Math.floor((hdg - 50) / 10) * 10; d <= hdg + 50; d += 10) { const x = cx + (d - hdg) * 2; g.fillRect(x - 0.75, 100, 1.5, d % 30 === 0 ? 9 : 5); if (d % 30 === 0) g.fillText(String(((d % 360) + 360) % 360).padStart(3, '0'), x, 124); }
        g.restore(); g.fillStyle = A; g.beginPath(); g.moveTo(cx - 5, 98); g.lineTo(cx + 5, 98); g.lineTo(cx, 106); g.fill(); g.textAlign = 'left'; }
      /* thrust for each engine */
      g.fillStyle = C; g.globalAlpha = 0.7; g.font = 'bold 15px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText('THRUST', 460, 24); g.globalAlpha = 1;
      u.thrE.forEach((t, i) => { const x = 460 + i * 14, hh = 84 * SW.clamp(t, 0, 1); g.fillStyle = 'rgba(127, 232, 240, 0.16)'; g.fillRect(x, 32, 9, 84); g.fillStyle = t > 0.92 ? A : C; g.fillRect(x, 116 - hh, 9, hh); });
      /* radar: a sweep, range rings, and the wingman as a blip when it is up */
      { const cx = 660, cy = 66, r = 50; g.strokeStyle = 'rgba(127, 232, 240, 0.35)'; g.lineWidth = 1.2; for (const k of [0.5, 1]) { g.beginPath(); g.arc(cx, cy, r * k, 0, 7); g.stroke(); }
        const a = u.t * 2.2; const gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r); gr.addColorStop(0, 'rgba(127, 232, 240, 0)'); gr.addColorStop(1, 'rgba(127, 232, 240, 0.9)');
        g.strokeStyle = gr; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
        g.fillStyle = C; g.fillRect(cx - 2, cy - 2, 4, 4);
        if (u.wing > 0.5) { const fade = 0.35 + 0.65 * Math.pow(1 - (((a - 3.5) % 6.283) + 6.283) % 6.283 / 6.283, 2); g.globalAlpha = fade; g.fillStyle = A; g.beginPath(); g.arc(cx - 24, cy + 30, 4, 0, 7); g.fill(); g.globalAlpha = 1; } }
      if (u.armed) { g.fillStyle = Rd; g.fillRect(556, 6, 58, 15); g.fillStyle = '#04161a'; g.font = 'bold 12px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText('ARMED', 564, 17); }
      icTex.needsUpdate = true;
    };
    drawScreen({ spd: 0, alt: 1.9, pitch: 0, bank: 0, hdg: 90, thrE: [0, 0, 0, 0, 0, 0, 0, 0, 0], t: 0, wing: 0, armed: false });
    const screenMat = new THREE.MeshBasicMaterial({ map: icTex, toneMapped: false, side: THREE.DoubleSide });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.11).rotateY(-Math.PI / 2).rotateZ(-0.5), screenMat);
    screen.position.set(5.557, -0.164, 0); ship.add(screen);
    const cabinMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), cabinMat, 6);
    for (let i = 0; i < 6; i++) cabin.setMatrixAt(i, new THREE.Matrix4().makeTranslation(5.524, -0.222, -0.1 + i * 0.04));
    cabin.frustumCulled = false; ship.add(cabin);
    /* after dark the instruments throw a soft glow up onto the crew */
    const pilot = { glow: new THREE.Sprite(new THREE.SpriteMaterial({ map: SW.glowTex(), color: 0x7fe8f0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })) };
    pilot.glow.position.set(5.36, 0.12, 0); pilot.glow.scale.set(1.5, 0.9, 1); ship.add(pilot.glow);
    pilot.update = (night, hdr, on) => { pilot.glow.visible = on && night > 0.02; pilot.glow.material.opacity = 0.34 * night * (hdr ? 1.3 : 1); };

    const wingL = asm(mov.wings.L, [13, 0, 5]), wingR = asm(mov.wings.R, [-7, 3, 21]);
    const letL = asm(mov.wings.l, [3, 9, -4]), letR = asm(mov.wings.r, [-11, 6, 8]);
    const footL = asm(mov.foot(), [1, 2, 3]), footR = asm(mov.foot(), [5, -2, 7]), gear = asm(mov.gear, [8, 8, 1]);
    footL.position.copy(mov.wings.l.tip); footR.position.copy(mov.wings.r.tip); letL.add(footL); letR.add(footR);
    /* the nose gear's foot rides on its own, so the leg can compress on touchdown */
    const gearF = asm(mov.foot(), [8, 8, 1]); gearF.position.set(0, -1.4, 0); gear.add(gearF);
    const tipL = footL.position.clone(), tipR = footR.position.clone(), vC = new V3();
    ship.add(wingL, wingR, letL, letR, gear);
    /* flaps hinge on the wings' rear edges */
    const flap = (wing, f, seed) => { if (!f) return null; const piv = new THREE.Group(), a = asm(f, seed); piv.position.set(f.pos[0], f.pos[1], 0); piv.rotation.z = f.ang; piv.add(a); wing.add(piv); return a; };
    const flapL = flap(wingL, mov.wings.L.flap, [2, 4, 6]), flapR = flap(wingR, mov.wings.R.flap, [9, 1, 4]);
    bodyP.name = 'Hull_Armor'; bodyM.name = 'Hull_Machinery'; dome.name = 'Canopy'; wingL.name = 'Wing_Starboard'; wingR.name = 'Wing_Port';
    letL.name = 'Winglet_Starboard'; letR.name = 'Winglet_Port'; footL.name = 'Foot_Starboard'; footR.name = 'Foot_Port'; gear.name = 'NoseGear';

    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    /* engines: nozzle glow discs, flares and exhaust plumes, each drawn as one instanced batch */
    const plumeMat = SW.makePlume(), NE = parts.engines.length, plumeLen = new Float32Array(NE);
    const plumeGeo = new THREE.CylinderGeometry(0.04, 1, 1, 20, 6, true).translate(0, 0.5, 0).rotateZ(Math.PI / 2);
    const plumes = new THREE.InstancedMesh(plumeGeo, plumeMat, NE), glows = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateY(-Math.PI / 2), glowMat, NE);
    const flares = SW.makeGlowBatch(NE), em4 = new THREE.Matrix4(), eq = new THREE.Quaternion(), ev = new V3(), es = new V3();
    plumes.frustumCulled = glows.frustumCulled = false; plumes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parts.engines.forEach((e, i) => glows.setMatrixAt(i, em4.compose(ev.set(e.x + 0.46, e.y, e.z), eq, es.setScalar(e.r * 0.52))));
    ship.add(glows, plumes, flares);
    /* the three main nozzles swivel at the throat; every engine keeps its own throttle so they light in turn */
    const noz = parts.engines.map((e, i) => { if (!e.noz) return null; const g = new THREE.Group(); g.position.set(e.x + 0.6, e.y, e.z); g.name = 'Nozzle_' + (i + 1); const m = mesh(e.noz, matM, [i, 2, 9]); m.userData.part = 'engines'; g.add(m); ship.add(g); return g; });
    const thrE = parts.engines.map(() => 0.4);
    const epos = (e, i, dx) => (noz[i] ? ev.set(dx - 0.6, 0, 0).applyQuaternion(noz[i].quaternion).add(noz[i].position) : ev.set(e.x + dx, e.y, e.z));
    /* pistons: a fixed sleeve on the body and a rod that follows a point on the wing or winglet */
    const rodG = new SW.Builder().add(SW.lathe([[0, 0], [0, 0.045, 1], [1, 0.045, 1], [1, 0]], 8), null, SW.PAL.brass, {}).build([4, 4, 4]);
    const sleeveG = new SW.Builder().add(SW.lathe([[0, 0], [0, 0.09, 1], [1.05, 0.09, 1], [1.05, 0.05]], 8), null, SW.PAL.gun, {}).build([6, 1, 2]);
    const struts = [], XA = new V3(1, 0, 0), vB = new V3(), vD = new V3();
    const strut = (ax, ay, az, obj, bx, by, bz, part) => {
      const s = new THREE.Mesh(sleeveG, matM), r = new THREE.Mesh(rodG, matM);
      for (const m of [s, r]) { m.castShadow = true; m.position.set(ax, ay, az); m.userData.mat = matM; m.userData.part = part; shipMeshes.push(m); ship.add(m); }
      struts.push({ s, r, A: new V3(ax, ay, az), obj, B: new V3(bx, by, bz) });
    };
    for (const [w, sg] of [[wingL, 1], [wingR, -1]]) for (const x of [-3.55, -1.35]) strut(x, 1.25, sg * 2.5, w, x, 1.9, -sg * 0.13, 'wing');
    for (const [w, sg] of [[letL, 1], [letR, -1]]) strut(-2.3, -0.98, sg * 2.95, w, -2.5, 1.15, -sg * 0.15, 'winglet');
    /* the second skiff is copied now, while the ship is still bare of weapons, lights and aerials */
    const wingman = SW.buildWingman ? SW.buildWingman({ matP, bodyP, bodyM, dome, wingL, wingR, letL, letR, gear, noz, struts, sleeveG, rodG, engines: parts.engines, ground: S.ground, scene, plumeGeo, plumeMat, glowGeo: glows.geometry }) : null;
    const details = SW.buildDetails(ship, { wingL, wingR });
    /* behind the pilots: bulkhead, hatch and corridor (interior.js); its parts join the render modes and part picking */
    const interior = SW.buildInterior ? SW.buildInterior({ reg: (m, mat) => { m.userData.mat = mat; m.userData.part = 'cockpit'; shipMeshes.push(m); } }) : null;
    if (interior) ship.add(interior.group);
    /* boarding: a belly hatch and ladder that come down once the skiff is on the sand (boarding.js) */
    const boarding = SW.buildBoarding ? SW.buildBoarding() : null;
    if (boarding) ship.add(boarding.group);
    /* the parked wingman gets the same cockpit, cold and shut */
    if (wingman && wingman.group && SW.buildInterior) wingman.group.add(SW.buildInterior({ open: false, hold: false }).group);
    /* the second ship, 05 (ship05.js): it flies on the same state as the skiff, which is hidden while it is shown.
       Its decals, glass and lights only show in the finished render; everything else joins the render modes and picking */
    const s05Meshes = [], s05Fx = [];
    const s05 = SW.build05 ? SW.build05({ reg: (m, mat) => { m.userData.mat = mat; if (mat.transparent || mat.isMeshBasicMaterial || (mat.userData && mat.userData.decal)) s05Fx.push(m); else s05Meshes.push(m); } }) : null;
    if (s05) { s05.group.visible = false; s05.group.rotation.order = 'YZX'; scene.add(s05.group); }
    let paint05 = null, alt05 = false, s05b = null, roll05 = 0; const g05 = new V3(); let g05seen = false;
    /* part tags for click-to-inspect */
    const tag = (o, part) => o.traverse((c) => { c.userData.part = part; });
    tag(wingL, 'wing'); tag(wingR, 'wing'); tag(letL, 'winglet'); tag(letR, 'winglet'); tag(gear, 'gear'); tag(dome, 'canopy'); tag(screen, 'canopy');
    for (const m of details.meshes) m.userData.part = m.userData.part || (m.parent === ship ? 'canopy' : 'mast');
    bodyP.userData.part = 'armor'; bodyM.userData.part = 'hull';
    for (const m of details.meshes) shipMeshes.push(m);
    SW.ship = ship; SW.stats = { tris, parts: nparts };
    const fx = SW.buildFx(S, ship); fx.attachWings(wingL, wingR);
    const vapor = SW.buildVapor ? SW.buildVapor(scene, [wingL, wingR]) : null;
    const vapor2 = wingman && wingman.wings && SW.buildVapor ? SW.buildVapor(scene, wingman.wings) : null;
    const weapons = SW.buildWeapons({ S, ship, wingL, wingR, matP, matM, shipMeshes });
    const base = SW.buildBase({ S });
    if (wingman) { wingman.home = base.park ? base.park(-SW.GROUND + SW.DECK_H - S.ground.position.y) : null; if (wingman.home) scene.add(wingman.group); }
    const flown = wingman && wingman.home ? wingman : null;
    const world = SW.buildWorld ? SW.buildWorld({ S, person: base.person }) : null;
    const targets = SW.buildTargets ? SW.buildTargets({ S, ship, weapons }) : null;
    if (flown && flown.setWeapons) flown.setWeapons(weapons);
    const gearFoot = new THREE.Object3D(); gearFoot.position.set(0, -1.9, 0); gear.add(gearFoot);

    /* render modes for the portfolio: the finished look, a clay study, the mesh, and its normals */
    const ALT = {
      clay: SW.withExplode(new THREE.MeshStandardMaterial({ color: SW.col('#BDB6AA'), roughness: 0.78, metalness: 0, envMapIntensity: 0.55 }), 'clay'),
      normals: SW.withExplode(new THREE.MeshNormalMaterial(), 'normals'),
      wire: SW.withExplode(new THREE.MeshStandardMaterial({ color: SW.col('#1E2635'), roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), 'wirebase'),
    };
    const wireLines = SW.withExplode(new THREE.MeshBasicMaterial({ color: SW.col('#F3E9D2'), wireframe: true, transparent: true, opacity: 0.38, depthWrite: false, toneMapped: false }), 'wire');
    let renderMode = 'final', wires = null;
    function setRender(mode) {
      if (!ALT[mode]) mode = 'final';
      renderMode = mode;
      for (const m of shipMeshes.concat([dome], s05Meshes)) m.material = mode === 'final' ? m.userData.mat : ALT[mode];
      for (const m of s05Fx) m.visible = mode === 'final';
      if (mode === 'wire' && !wires) wires = shipMeshes.concat([dome], s05Meshes).map((m) => { const w = new THREE.Mesh(m.geometry, wireLines); w.renderOrder = 3; m.add(w); return w; });
      if (wires) for (const w of wires) w.visible = mode === 'wire';
      for (const o of [plumes, flares, glows]) o.visible = mode === 'final';
      screen.visible = mode === 'final'; details.decalsOn = mode === 'final';
    }

    /* the Saltwind headline, standing in the sand behind the ship as in the site's hero */
    const tc = document.createElement('canvas'); tc.width = 2048; tc.height = 1280;
    const typeTex = SW.C.srgb(new THREE.CanvasTexture(tc)); typeTex.anisotropy = 8;
    const typeMat = new THREE.MeshBasicMaterial({ map: typeTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
    const typeMesh = new THREE.Mesh(new THREE.PlaneGeometry(23.4, 14.6), typeMat);
    typeMesh.position.set(-Math.cos(rad(38)) * 17, 7.7, -Math.sin(rad(38)) * 17); typeMesh.rotation.y = rad(52); typeMesh.renderOrder = -0.5; scene.add(typeMesh);
    function drawType(face) {
      const g = tc.getContext('2d'); g.clearRect(0, 0, tc.width, tc.height); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      [['PASSAGE', '#F3E9D2', 400], ['BEYOND', '#E5604C', 815], ['THE DUNES', '#F3E9D2', 1230]].forEach(([t, c, y]) => {
        let px = 470; g.font = px + 'px ' + face; const w = g.measureText(t).width; if (w > 1960) { px *= 1960 / w; g.font = px + 'px ' + face; }
        g.fillStyle = c; g.fillText(t, 1024, y);
      });
      typeTex.needsUpdate = true;
    }
    drawType('Impact, "Arial Narrow", sans-serif');
    if (document.fonts && document.fonts.load) document.fonts.load('400 200px Anton').then((f) => { if (f.length) drawType('Anton, Impact, sans-serif'); }).catch(() => {});

    /* ---------- state ---------- */
    const MODES = {
      landed: { alt: 0, wing: 8, let: 145, gear: 0, thr: 0.03, speed: 0 },
      /* the nose leg folds away in a hover too; only the winglet talons stay down */
      hover: { alt: 1.9, wing: 13, let: 145, gear: -100, thr: 0.4, speed: 0 },
      cruise: { alt: 8, wing: 74, let: 106, gear: -100, thr: 1, speed: 46 },
      hangar: { alt: 0, wing: 52, let: 145, gear: 0, thr: 0.03, speed: 0 },
    };
    const st = { modeT: 9, mode: 'hover', alt: 1.9, wing: 13, let: 145, gear: 0, thr: 0.4, speed: 0, scroll: 0, ex: 0, exT: 0, storm: 0, dust: 0, yaw: 0, zoff: 0, terrain: 0, zp: 0, hd: 0, turn: 0, bank: 0, pathK: 0 };
    const baseY = -SW.GROUND;
    const cam = { th: rad(38), ph: rad(4), r: 23, fov: 32, tx: 0.2, ty: 1.3, tz: 0 }, goal = Object.assign({}, cam);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const intro = { on: !reduce, t: 0, dur: 3.6 };
    let orbit = true, lastTouch = performance.now() - 9000, view = 'hero';
    const fit = () => Math.max(1, 1.45 / camera.aspect);
    const VIEWS = {
      hero: { th: 38, ph: 4, r: 23, fov: 32, ty: 1.3 }, side: { th: 90, ph: 0, r: 100, fov: 9, ty: 1.4 },
      top: { th: 90, ph: 89.4, r: 100, fov: 9, ty: 0 }, front: { th: 0, ph: 0, r: 100, fov: 9, ty: 1.4 }, engines: { th: 152, ph: 11, r: 25, fov: 32, ty: 0.4 }, base: { th: 62, ph: 15, r: 70, fov: 32, ty: 2.5, tz: -10, tx: 4 },
      /* cockpit: the orbit numbers are where the camera goes back to; the seat itself is placed in the frame loop */
      cockpit: { th: 20, ph: 6, r: 23, fov: 32, ty: 1.3 },
      /* drone: the orbit numbers are the fallback; the drone itself flies on a spring in the frame loop */
      drone: { th: 150, ph: 12, r: 26, fov: 32, ty: 1.3 },
    };
    /* view changes run on an eased tween that swings slightly out and up on the way */
    let tween = null;
    const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const startTween = (dur, arc) => { tween = { from: Object.assign({}, cam), to: Object.assign({}, goal), t: 0, dur, arc }; };
    /* parked in the hangar, the camera stays in the arc that looks in through the door, so it never cuts through a wall or the roof */
    function hangClamp() {
      if (st.mode !== 'hangar') return;
      const c = rad(90) + Math.round((goal.th - rad(90)) / (Math.PI * 2)) * Math.PI * 2;
      goal.th = SW.clamp(goal.th, c - rad(36), c + rad(36)); goal.ph = Math.min(goal.ph, rad(16)); goal.tx = SW.clamp(goal.tx, -4, 4); goal.tz = SW.clamp(goal.tz, -4, 4); goal.ty = Math.min(goal.ty, 4);
    }
    /* cockpit view: the eye sits on a jump seat between and behind the pilots; drag turns the head */
    const CK = { eye: new V3(4.94, 0.55, 0), lean: new V3(4.87, 0.2, 0), e: new V3(), k: 0, yaw: 0, pitch: rad(-14), fov: 70, goal: null, w: new V3(), l: new V3(), d: new V3() };
    /* the walk: from the jump seat, crouch through the hatch, down the corridor and into the hold. state: 0 seated, 1 going, 2 in the hold, 3 coming back */
    const WALK = { s: 0, t: 0, path: new THREE.CatmullRomCurve3([new V3(4.87, 0.2, 0), new V3(4.5, 0.06, 0), new V3(3.6, 0.04, 0), new V3(2.3, 0.02, 0), new V3(1.2, 0.04, 0), new V3(0.55, 0.12, 0), new V3(0.15, 0.2, -0.2)]), dur: 11 };
    function setView(name, instant) {
      const v = VIEWS[name]; view = name;
      WALK.s = 0; WALK.t = 0;
      if (name === 'cockpit') { CK.yaw = 0; CK.pitch = rad(-14); CK.fov = 70; CK.goal = null; if (instant || reduce) CK.k = 1; }
      let th = rad(v.th); while (th - cam.th > Math.PI) th -= Math.PI * 2; while (cam.th - th > Math.PI) th += Math.PI * 2;
      Object.assign(goal, { th, ph: rad(v.ph), r: v.r, fov: v.fov, ty: v.ty, tx: v.tx === undefined ? 0.2 : v.tx, tz: v.tz || 0 }); hangClamp();
      if (!instant && !reduce && !intro.on) startTween(1.35, 1);
      $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === name));
    }
    const press0 = () => document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    function setMode(name) { if (!MODES[name]) return;
      if (st.mode !== name) st.modeT = 0;
      /* going into the hangar: swing the camera round to look in through the door */
      if (name === 'hangar' && st.mode !== 'hangar') { let th = rad(90); while (th - cam.th > Math.PI) th -= Math.PI * 2; while (cam.th - th > Math.PI) th += Math.PI * 2; Object.assign(goal, { th, ph: rad(7), r: 44, fov: 32, ty: 2.5, tx: 0, tz: 0 }); view = 'free'; press0(); if (!reduce && !intro.on) startTween(2.4, 0.4); }
      st.mode = name; if (SW.onMode) SW.onMode(name); $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === name)); }

    /* ---------- input ---------- */
    const ptrs = new Map(); let pinch = 0;
    let downAt = null, lastTap = null;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); lastTouch = performance.now();
      downAt = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button } : null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; lastTouch = performance.now();
      tween = null;
      if (ptrs.size === 1 && (e.shiftKey || (e.buttons & 2))) {
        /* pan: slide the point the camera looks at, across the view and up and down */
        const k = cam.r * fit() * 0.0016, rx = Math.sin(cam.th), rz = -Math.cos(cam.th);
        goal.tx = SW.clamp(goal.tx - dx * k * rx, -14, 14); goal.tz = SW.clamp(goal.tz - dx * k * rz, -14, 14); goal.ty = SW.clamp(goal.ty + dy * k, -4, 8); freeView();
      }
      /* orbiting: the side of the ship under the pointer follows it, so a drag to the right turns the ship to the right */
      else if (ptrs.size === 1 && view === 'cockpit') { CK.goal = null; CK.yaw = SW.clamp(CK.yaw - dx * 0.0042, rad(-180), rad(180)); CK.pitch = SW.clamp(CK.pitch - dy * 0.0042, rad(-50), rad(45)); }
      else if (ptrs.size === 1) { goal.th += dx * 0.006; goal.ph = SW.clamp(goal.ph + dy * 0.005, rad(-14), rad(89.4)); freeView(); }
      else if (ptrs.size === 2) { const a = Array.from(ptrs.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) { if (view === 'cockpit') CK.fov = SW.clamp((CK.fov * pinch) / d, 35, 80); else goal.r = SW.clamp((goal.r * pinch) / d, 9, 140); } pinch = d;
        /* two fingers moving together pan, as Shift-drag does with a mouse (each finger's move counts half) */
        if (view !== 'cockpit' && view !== 'drone') { const k = cam.r * fit() * 0.0008, rx = Math.sin(cam.th), rz = -Math.cos(cam.th); goal.tx = SW.clamp(goal.tx - dx * k * rx, -14, 14); goal.tz = SW.clamp(goal.tz - dx * k * rz, -14, 14); goal.ty = SW.clamp(goal.ty + dy * k, -4, 8); freeView(); } }
    });
    const up = (e) => {
      /* a short press without a drag is a click on the scene */
      if (downAt && e.type === 'pointerup' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 && performance.now() - downAt.t < 400 && downAt.b === 0) {
        /* a double tap moves the camera's focus to the point tapped on the ship */
        const tnow = performance.now();
        if (lastTap && tnow - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30 && view !== 'cockpit' && view !== 'drone') {
          const h = SW.api.pick(e.clientX, e.clientY); if (h) SW.api.flyTo({ tx: h.world.x, tz: h.world.z, ty: h.world.y - (baseY + st.terrain + st.alt) + 0.8, r: Math.min(goal.r, 13) }, 0.9, 0.2); lastTap = null;
        } else { lastTap = { t: tnow, x: e.clientX, y: e.clientY }; if (SW.onPick) SW.onPick(e.clientX, e.clientY); } }
      downAt = null; ptrs.delete(e.pointerId); pinch = 0;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); lastTouch = performance.now();
      if (view === 'cockpit') { CK.fov = SW.clamp(CK.fov * Math.exp(e.deltaY * 0.0008), 35, 80); return; }
      tween = null; goal.r = SW.clamp(goal.r * Math.exp(e.deltaY * 0.0011), goal.fov < 15 ? 40 : 9, 150); }, { passive: false });
    function freeView() { if (view !== 'free') { view = 'free'; $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false')); } }

    $$('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $$('[data-view]').forEach((b) => b.addEventListener('click', () => { setView(b.dataset.view); lastTouch = performance.now(); }));
    $('#armor').addEventListener('input', (e) => { st.exT = +e.target.value / 100; });
    { const w = $('#wear'), out = $('#wearOut'), sync = () => { const v = Math.round(+w.value); SW.uni.wear.value = v / 100; w.style.setProperty('--v', v + '%'); if (out) out.textContent = v + '%'; w.setAttribute('aria-valuetext', v + ' percent worn'); };
      if (w) { w.value = '0'; w.addEventListener('input', sync); sync(); } }
    $('#orbit').addEventListener('click', (e) => { orbit = !orbit; e.currentTarget.setAttribute('aria-pressed', orbit); });
    const themeDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
    let userHour = null;
    const skyBtn = $('#dusk'), skyLabel = $('#skyLabel');
    const NAMES = { dawn: 'Dawn', day: 'Day', golden: 'Golden', dusk: 'Dusk', blue: 'Blue hour', night: 'Night' };
    function syncSky() {
      const dark = S.time === 'dusk' || S.time === 'blue' || S.time === 'night';
      skyBtn.setAttribute('aria-pressed', dark); document.documentElement.dataset.sky = S.time;
      if (skyLabel) skyLabel.textContent = NAMES[S.time] || 'Day';
      if (SW.onTime) SW.onTime();
    }
    function applyTime(instant) {
      const h = userHour !== null ? userHour : themeDark() ? SW.TIME_NAMES.dusk : SW.TIME_NAMES.day;
      if (S.hourTarget !== h) S.setHour(h, S.hourTarget === undefined || reduce || instant === true);
      syncSky();
    }
    const setHour = (h) => { userHour = SW.clamp(+h, SW.HOUR_MIN, SW.HOUR_MAX); applyTime(); };
    const ORDER = ['dawn', 'day', 'golden', 'dusk', 'blue', 'night'];
    const cycleTime = () => setHour(SW.TIME_NAMES[ORDER[(ORDER.indexOf(S.time) + 1) % ORDER.length]]);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTime);
    new MutationObserver(applyTime).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase(), m = { 1: 'landed', 2: 'hover', 3: 'cruise', 4: 'hangar', 5: 'hangar' }[k], v = { h: 'hero', s: 'side', t: 'top', f: 'front', e: 'engines', y: 'base', q: 'cockpit', a: 'drone' }[k];
      if (m) setMode(m); if (v) setView(v);
    });

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      if (S.post) { const b = renderer.getDrawingBufferSize(new THREE.Vector2()); S.post.setSize(b.x, b.y); }
    }
    new ResizeObserver(resize).observe(canvas); resize();

    /* ---------- frame ---------- */
    const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    const sunP = new V3(), camF = new V3();
    const compare = { on: false, split: 0.5, mode: 'clay' }, photoDof = { on: false, focus: 20 };
    let last = performance.now(), time = 0, postChecked = false, lights = 1, dofK = 0, prevAlt = 9, bounceT = 9, gearWas = null, thrWas = 0.4, scrT = 0;
    const lookP = new V3(), wingP = new V3(), sootP = new V3(); let lodFar = false;
    const DR = { k: 0, seen: false, p: new V3(), v: new V3(), a: new V3(), t: new V3(), l: new V3() };
    /* hands-on flying in cruise: arrow keys (or a gamepad's left stick) steer and climb, Shift (or button A) boosts */
    const KEY = {};
    window.addEventListener('keydown', (e) => { if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; if (document.body.classList.contains('touring')) return;
      const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Shift: 'b' }[e.key]; if (!k) return; KEY[k] = true; if (st.mode === 'cruise' && k !== 'b') e.preventDefault(); });
    window.addEventListener('keyup', (e) => { const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Shift: 'b' }[e.key]; if (k) KEY[k] = false; });
    window.addEventListener('blur', () => { for (const k in KEY) KEY[k] = false; });
    const pad = () => { try { const g = navigator.getGamepads && Array.from(navigator.getGamepads()).find((x) => x && x.connected); if (!g) return null; const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v); return { x: dz(g.axes[0] || 0), y: dz(g.axes[1] || 0), b: !!(g.buttons[0] && g.buttons[0].pressed) }; } catch (e) { return null; } };
    const tgt = new V3(), P = SW.PERIOD; let camPush = 0;
    let tsNow = 1, tsGoal = 1, lap = 0, homeSite = true;
    /* motion blur: the ground's speed in real seconds (so slow motion blurs less), and a 1/90 s shutter */
    const gPrev = new V3(), gVel = new V3(), SHUTTER = 1 / 90; let gSeen = false;
    function tick(now, draw) {
      /* slow motion: the whole simulation runs on a scaled clock that eases between speeds */
      const rawDt = Math.max(0, Math.min(0.05, (now - last) / 1000)); tsNow = damp(tsNow, tsGoal, 7, rawDt);
      const dt = rawDt * tsNow; last = now; time += dt; st.modeT += dt;
      S.updateTime(dt);
      const moving = st.mode === 'cruise';
      const hang = st.mode === 'hangar', zT = hang && SW.HANGAR_Z ? SW.HANGAR_Z : 0, taxi = Math.abs(zT - st.zoff) > 0.8 && Math.abs(st.zoff) < 45;
      /* reflections from the hangar's own shell once the ship is in under the roof */
      if (S.setIndoor) S.setIndoor(hang && !!SW.HANGAR_Z && Math.abs(SW.HANGAR_Z - st.zoff) < 4);
      /* stops come round every period, but only one lap in six is the home base: coming in to land carries on past a
         stranger's outpost to the next stop, which is then home */
      const sxm = ((st.scroll % P) + P) % P, M = MODES[st.mode], rem = (P - sxm) % P + (sxm > P / 2 && !homeSite ? P : 0), arriving = !moving && rem > 0.4;
      { const hy = hang || st.zoff < -1.5; st.yaw = damp(st.yaw, (hy ? -Math.PI / 2 : 0) + Math.round((st.yaw + (hy ? Math.PI / 2 : 0)) / (Math.PI * 2)) * Math.PI * 2, 1.4, dt); }
      st.speed = moving ? damp(st.speed, taxi ? 0 : M.speed * (1 + 0.45 * (st.boost || 0)), 0.9, dt) : arriving ? Math.max(Math.min(st.speed, rem * 1.3), Math.min(3, rem / dt)) : 0;
      st.scroll += st.speed * Math.cos(st.yaw) * dt; if (!arriving && !moving) st.scroll = Math.round(st.scroll / P) * P;
      /* real flight paths: in cruise the route snakes gently over the dunes, and the skiff banks into each turn */
      { const gp = pad(), steer = SW.clamp((KEY.r ? 1 : 0) - (KEY.l ? 1 : 0) + (gp ? gp.x : 0), -1, 1), climb = SW.clamp((KEY.u ? 1 : 0) - (KEY.d ? 1 : 0) - (gp ? gp.y : 0), -1, 1);
        st.boost = moving && (KEY.b || (gp && gp.b)) ? 1 : 0;
        if (moving && (steer || climb || st.boost)) { if (!st.manualT && SW.ui && !st.toldSteer) { st.toldSteer = true; } st.manualT = 4; }
        st.manualT = Math.max(0, (st.manualT || 0) - dt);
        /* steering slides the route sideways; the heading and bank follow from that, as they do on the automatic route */
        st.zmV = moving ? damp(st.zmV || 0, steer * 16, 1.6, dt) : 0; st.zm = moving ? SW.clamp((st.zm || 0) + st.zmV * dt, -140, 140) : damp(st.zm || 0, 0, 1.2, dt);
        st.altAdj = moving ? SW.clamp((st.altAdj || 0) + climb * 5 * dt, -5, 18) : damp(st.altAdj || 0, 0, 1, dt);
        const want = moving && !reduce && st.speed > 20 && !st.manualT ? 1 : 0;
        st.pathK = damp(st.pathK, want, want ? 0.3 : 1.2, dt);
        const s = st.scroll, zp = 20 * st.pathK * (0.78 * Math.sin(s / 110) + 0.18 * Math.sin(s / 60 + 1.7)) + st.zm;
        let vz = dt > 0 ? (zp - st.zp) / dt : 0; vz = SW.clamp(vz, -0.45 * st.speed, 0.45 * st.speed); st.zp = zp;
        const hd = st.speed > 1 ? Math.atan2(-vz, st.speed) : 0, w = dt > 0 ? (hd - st.hd) / dt : 0; st.hd = hd;
        st.turn = damp(st.turn, SW.clamp(w, -0.5, 0.5), 3, dt);
        st.bank = damp(st.bank, SW.clamp(-Math.atan((st.speed * st.turn) / 9.8) * 0.6, -0.42, 0.42), 2.5, dt); }
      { const lapNow = Math.round(st.scroll / P); if (lapNow !== lap) { lap = lapNow; const NS = (world && world.siteCount) || 3, k3 = ((lap % NS) + NS) % NS; homeSite = !moving || k3 === 0; base.setHome(homeSite); if (world) world.setSite(homeSite ? 0 : k3); } }
      { const dz = zT - st.zoff, az = Math.abs(dz); st.zoff = Math.abs(st.zoff) > 45 ? damp(st.zoff, zT, 1.2, dt) : az < 0.02 ? zT : arriving || (az > 0.8 && !base.towReady()) ? st.zoff : st.zoff + Math.sign(dz) * Math.min(az, Math.min(2.7, az * 1.5 + 0.3) * dt); }
      const zE = st.zoff + st.zp; S.ground.position.z = -zE;
      /* terrain following: the hull keeps its height above whatever dune is underneath */
      st.terrain = damp(st.terrain, homeSite && Math.abs(S.ground.position.x) < 12 && st.zoff > -42 && st.zoff < 14 ? SW.DECK_H : Math.abs(zE) > 1 ? Math.max(0, SW.duneH(-S.ground.position.x, zE)) : 0, 2.5, dt);
      const altT = (st.mode === 'landed' || hang) && arriving ? 1.9 : taxi ? 0 : M.alt + (moving ? st.altAdj || 0 : 0);
      const a0 = st.alt, w0 = st.wing;
      st.alt = damp(st.alt, altT, 1.5, dt); st.wing = damp(st.wing, st.zoff < -11 ? 52 : M.wing, 2.2, dt); st.let = damp(st.let, M.let, 2.2, dt);
      const altV = dt > 0 ? (st.alt - a0) / dt : 0, wingV = dt > 0 ? (st.wing - w0) / dt : 0;
      { const gT = taxi ? 0 : M.gear; if (gearWas !== null && gT !== gearWas && !intro.on && SW.sfx && SW.sfx.gear) SW.sfx.gear(gT < -50); gearWas = gT; }
      st.gear = damp(st.gear, taxi ? 0 : M.gear, 2.5, dt); st.thr = damp(st.thr, arriving ? 0.6 : taxi ? 0.03 : M.thr, 2.5, dt); st.ex = damp(st.ex, st.exT, 5, dt);
      if (intro.on) {
        /* plates fly in from the exploded state and lock on, then the engines light */
        intro.t += dt; const p = Math.min(1, intro.t / intro.dur), q = SW.clamp((p - 0.06) / 0.6, 0, 1);
        st.ex = 1 - (1 - Math.pow(1 - q, 3)); if (p < 0.62) st.thr = 0;
        if (p > 0.78) document.body.classList.remove('intro');
        if (p >= 1) endIntro();
      }
      /* touchdown: a dust burst from each foot and a small settle */
      if (st.mode === 'landed' && prevAlt > 0.07 && st.alt <= 0.07) { fx.touchdown([footL, footR, gearFoot]); bounceT = 0; if (SW.sfx && SW.sfx.touchdown) SW.sfx.touchdown(); }
      prevAlt = st.alt; bounceT += dt;
      const air = SW.smooth(0.05, 1.2, st.alt), bob = reduce || SW.calm ? 0 : air;
      /* on the ground the hull settles a few centimetres onto its legs; on touchdown it dips and rebounds while the feet stay planted */
      const onGround = 1 - SW.smooth(0.02, 0.25, st.alt), bnc = reduce ? 0 : 0.1 * Math.sin(bounceT * 10) * Math.exp(-bounceT * 4) * (bounceT < 2 ? 1 : 0), sag = 0.05 * onGround;
      ship.position.y = baseY + st.terrain + st.alt + Math.sin(time * 1.25) * 0.16 * bob - bnc - sag;
      const comp = SW.clamp((sag + bnc) * onGround, -0.04, 0.16);
      ship.rotation.z = Math.sin(time * 0.9 + 1) * 0.012 * bob - (st.speed / 46) * 0.05;
      ship.rotation.y = st.yaw + st.hd;
      ship.rotation.x = Math.sin(time * 0.7) * 0.02 * bob + st.bank;
      /* sandstorm gusts rock the hull; layered sines so it never repeats visibly */
      st.storm = S.storm;
      if (st.storm > 0.01 && !reduce) {
        const g1 = Math.sin(time * 1.7) * Math.sin(time * 0.43 + 1) + 0.5 * Math.sin(time * 3.9 + 2), g2 = Math.sin(time * 2.3 + 0.6) * Math.sin(time * 0.31);
        const k = st.storm * (0.3 + 0.7 * air);
        ship.rotation.z += g1 * 0.03 * k; ship.rotation.x += g2 * 0.022 * k; ship.position.y += g1 * 0.07 * k * air;
      }
      /* dust settles on the hull while it sits on the sand, and blows off when the engines spool up */
      if (st.thr > 0.3) st.dust = Math.max(0, st.dust - dt * 0.9);
      else if (st.alt < 0.1) st.dust = Math.min(1, st.dust + dt * (1 / 45 + st.storm / 15));
      else st.dust = Math.min(1, st.dust + dt * st.storm / 40);
      SW.uni.dust.value = st.dust;
      /* battle wear: soot builds round the chin guns while they fire and fades over a few minutes; a storm sand-blasts the leading faces */
      st.scorch = SW.clamp((st.scorch || 0) + (weapons.firing && !alt05 ? dt / 7 : -dt / 220), 0, 1);
      st.blast = SW.clamp((st.blast || 0) + (st.storm > 0.3 ? dt * st.storm / 35 : -dt / 260), 0, 1);
      SW.uni.blast.value = st.blast * 0.85;
      /* canopy glass: dew at dawn (burnt off once flying), dust and sand-blast on it too, lit like the scene */
      { const h = S.hour === undefined ? 12 : S.hour; SW.uni.gDew.value = SW.smooth(5.0, 6.0, h) * (1 - SW.smooth(7.4, 8.8, h)) * (1 - 0.7 * SW.smooth(0.3, 3, st.alt));
        SW.uni.gDust.value = Math.min(1, st.dust * 0.8 + st.blast * 0.6); SW.uni.gLit.value = SW.lerp(1, 0.16, S.duskK || 0) * (S.post ? 2.2 : 1); }
      if (weapons.chinGuns) { ship.updateMatrixWorld(); weapons.chinGuns.slice(0, 2).forEach((g, i) => { g.getWorldPosition(sootP); ship.worldToLocal(sootP); SW.uni.soot.value[i].set(sootP.x - 0.2, sootP.y + 0.08, sootP.z, st.scorch); }); }
      /* the pilots now and then glance at the camera when it is out in front (or behind them, in the cockpit view), and at the wingman when it is alongside */
      if (details.cockpit) { const ck = details.cockpit; ship.updateMatrixWorld(); lookP.copy(camera.position); ship.worldToLocal(lookP);
        const camGlance = renderMode === 'final' && (time % 14) < 2.6 && (view === 'cockpit' ? CK.k > 0.9 : lookP.x > 6 && lookP.length() < 45);
        const wingGlance = flown && flown.p > 0.95 && (time % 23) > 15 && (time % 23) < 18.5;
        if (camGlance) ck.look = lookP;
        else if (wingGlance) { flown.group.getWorldPosition(wingP); ship.worldToLocal(wingP); ck.look = wingP; }
        else ck.look = null;
        if (ck.instruments) ck.instruments({ dt, t: time, spd: st.speed / 55, alt: st.alt / 12, thr: st.thr, heat: SW.clamp(0.25 + st.thr * 0.55 + (weapons.firing ? 0.15 : 0), 0, 1), night: S.duskK || 0, hdr: S.post ? 1 : 0 }); }
      /* the screen redraws often when the camera is close to it, rarely when it is not */
      scrT -= rawDt;
      if (scrT <= 0 && renderMode === 'final') { const close = CK.k > 0.5 || camera.position.distanceTo(ship.position) < 16; scrT = close ? 0.1 : 0.6;
        drawScreen({ spd: st.speed, alt: st.alt, pitch: ship.rotation.z, bank: st.bank, hdg: 90 - ((st.yaw + st.hd) * 180) / Math.PI, thrE, t: time, wing: flown ? flown.p : 0, armed: weapons.armed }); }
      details.update(time, st.speed, st.ex, reduce);
      const ex = st.ex; SW.uni.explode.value = ex * 1.5;
      wingL.position.set(0, 0.17 + ex * 1.4, 3.31 + ex * 2.6); wingR.position.set(0, 0.17 + ex * 1.4, -3.31 - ex * 2.6);
      letL.position.set(0, -0.85 - ex * 0.9, 3.45 + ex * 2.2); letR.position.set(0, -0.85 - ex * 0.9, -3.45 - ex * 2.2);
      wingL.rotation.x = rad(st.wing); wingR.rotation.x = -rad(st.wing);
      letL.rotation.x = rad(st.let); letR.rotation.x = -rad(st.let); footL.rotation.x = -letL.rotation.x; footR.rotation.x = -letR.rotation.x;
      /* compression: each foot moves straight up in ship space by comp, expressed in its leg's frame */
      for (const [f, t0, l] of [[footL, tipL, letL], [footR, tipR, letR]]) { const a = l.rotation.x; f.position.copy(t0).add(vC.set(0, comp * Math.cos(a), -comp * Math.sin(a))); }
      gear.position.set(2.3, -1.5 - ex * 1.6, 0); gear.rotation.z = rad(st.gear); gearF.position.y = -1.4 + comp;
      dome.position.x = ex * 2.2;
      { const fd = SW.clamp(wingV * 0.006, -0.55, 0.55), sway = reduce ? 0 : Math.sin(time * 0.8) * 0.16 * SW.clamp(st.speed / 46, 0, 1);
        if (flapL) flapL.rotation.x = fd + sway; if (flapR) flapR.rotation.x = -fd + sway; }
      for (const s of struts) {
        s.obj.updateMatrix(); vB.copy(s.B).applyMatrix4(s.obj.matrix); vD.copy(vB).sub(s.A); const len = vD.length(); vD.divideScalar(len || 1);
        s.s.quaternion.setFromUnitVectors(XA, vD); s.r.quaternion.copy(s.s.quaternion); s.r.scale.x = len; s.s.visible = s.r.visible = ex < 0.02;
      }

      const fl = 0.9 + 0.1 * Math.sin(time * 31) * Math.sin(time * 17), th = st.thr;
      const hdr = S.post ? 1 : 0;
      /* the hatch stands open on the ground and seals for flight; the corridor lights come up at dusk */
      if (interior) interior.update({ dt, open: (st.mode === 'landed' || st.mode === 'hangar') && st.alt < 0.6 && st.speed < 1, night: S.duskK || 0, hdr });
      if (boarding) boarding.update({ dt, open: st.mode === 'landed' && st.alt < 0.05 && st.speed < 0.5 && !intro.on, reduce });
      if (pilot) pilot.update(S.duskK || 0, hdr, renderMode === 'final');
      /* far away, the cabin and corridor are too small to see: skip drawing them */
      { const far = CK.k < 0.01 && camera.position.distanceTo(ship.position) > 95;
        if (far !== lodFar) { lodFar = far; if (interior) interior.group.visible = !far; const ck = details.cockpit; if (ck) { ck.fit.visible = ck.crew.visible = !far; } screen.visible = !far && renderMode === 'final'; cabin.visible = !far;
          if (s05 && s05.crew) { s05.crew.fit.visible = s05.crew.crew.visible = !far; } } }
      glowMat.color.setRGB(0.12 + th * 0.55, 0.4 + th * 0.95, 0.85 + th * 1.2).multiplyScalar((0.3 + 0.7 * th * fl) * (hdr ? 3.2 : 1));
      const flareA = Math.min(0.85, th * 0.9) * fl * (hdr ? 0.45 : 1);
      const wob = reduce ? 0 : air * (1 - SW.clamp(st.speed / 46, 0, 1));
      const thrV = dt > 0 ? (th - thrWas) / dt : 0; thrWas = th;
      const vecY = SW.clamp(-st.turn * 1.4, -0.16, 0.16), vecZ = SW.clamp(thrV * 0.12, -0.08, 0.08);
      parts.engines.forEach((e, i) => {
        thrE[i] = damp(thrE[i], th, th > thrE[i] ? (st.modeT > i * 0.11 ? 4.5 : 0) : 4, dt);
        if (noz[i]) {
          noz[i].rotation.z = Math.sin(time * 1.9 + i * 2.1) * 0.05 * wob + SW.clamp(altV * 0.05, -0.13, 0.13) + vecZ; noz[i].rotation.y = Math.sin(time * 1.4 + i) * 0.04 * wob + vecY;
          noz[i].position.x = e.x + 0.6 - ex * 1.8; noz[i].updateMatrix();
          glows.setMatrixAt(i, em4.compose(epos(e, i, 0.46), noz[i].quaternion, es.setScalar(e.r * 0.52)));
        }
        const te = thrE[i]; flares.put(i, epos(e, i, -0.1), e.r * (1.6 + te * 2.2), 0.4, 0.8, 1, flareA * SW.clamp(te / Math.max(th, 0.05), 0, 1));
      });
      glows.instanceMatrix.needsUpdate = true;
      flares.commit();
      plumeMat.uniforms.uT.value = time; plumeMat.uniforms.uPow.value = Math.max(0, th - 0.12) * 1.15; plumeMat.uniforms.uDia.value = SW.smooth(0.55, 0.95, th);
      parts.engines.forEach((e, i) => { const r = e.r * 0.74; plumeLen[i] = r * (2 + thrE[i] * 9); plumes.setMatrixAt(i, em4.compose(epos(e, i, 0.12), noz[i] ? noz[i].quaternion : eq, es.set(plumeLen[i], r, r))); });
      plumes.instanceMatrix.needsUpdate = true;
      if (alt05) { s05.group.position.copy(ship.position); s05.group.rotation.copy(ship.rotation);
        /* the wheels roll with the ground going by while they are on it */
        { const d = g05seen ? Math.hypot(S.ground.position.x - g05.x, S.ground.position.z - g05.z) : 0; g05.copy(S.ground.position); g05seen = true; if (d < 5 && st.alt < 0.3) roll05 += d; }
        s05.update({ dt, time, roll: roll05, cruise: SW.smooth(13, 74, st.wing), gearUp: SW.clamp(-st.gear / 100, 0, 1), thr: st.thr, comp, vecY, vecZ, ex: st.ex, altM: st.alt, night: S.duskK || 0, hdr, reduce,
          look: details.cockpit ? details.cockpit.look : null, spd: st.speed / 55, alt: st.alt / 12 }); }
      if (flown) flown.as05 = alt05;
      if (flown) flown.update({ dt, time, ship, moving, speed: st.speed, thr: st.thr, zoff: st.zoff, gx: S.ground.position.x, hdr, night: S.duskK || 0, reduce, home: homeSite, firing: weapons.firing && weapons.armed, baseVisible: homeSite && flown.home.parent.visible });
      /* with 05 flying, the wingman is a 05 too: placed where the skiff wingman would be */
      if (s05b) { const on = alt05 && flown && flown.shown; s05b.group.visible = !!on;
        if (on) { s05b.group.position.copy(flown.group.position); s05b.group.quaternion.copy(flown.group.quaternion);
          s05b.update({ dt, time: time + 17, cruise: SW.smooth(0.3, 1, flown.p), gearUp: SW.smooth(0.25, 0.6, flown.p), altM: flown.p * 8, thr: flown.p > 0.012 ? Math.max(0.45, st.thr) : 0.05, night: S.duskK || 0, hdr, reduce, roll: 0 }); } }
      if (world) world.update({ dt, time, gx: S.ground.position.x, hour: S.hour === undefined ? 12 : S.hour, storm: st.storm, night: S.duskK || 0, hdr, reduce, camera, center: ship.position });
      const night = SW.lerp(0.35, 1, S.duskK);
      cabinMat.color.setRGB(1.6 * night, 0.9 * night, 0.35 * night).multiplyScalar(hdr ? 2 : 1);
      typeMat.color.setScalar(hdr ? 1.25 / renderer.toneMappingExposure : 1);
      screenMat.color.setScalar(SW.lerp(0.55, 1, S.duskK) * (hdr ? 1.4 : 1));
      S.tickSky(reduce ? 0 : time);

      let dTh = (cam.th - rad(38)) % (Math.PI * 2); if (dTh > Math.PI) dTh -= Math.PI * 2; if (dTh < -Math.PI) dTh += Math.PI * 2;
      const typeO = (1 - SW.smooth(rad(16), rad(46), Math.abs(dTh))) * SW.smooth(24, 30, cam.fov) * (1 - SW.smooth(0, 20, st.speed)) * (1 - SW.smooth(rad(14), rad(30), cam.ph)) * (1 - st.ex) * (1 - SW.smooth(2, 10, Math.abs(st.zoff)));
      typeMat.opacity = typeO * SW.lerp(0.96, 0.8, S.duskK); typeMesh.visible = typeO > 0.003; SW.typeO = typeO;
      const sx = (((st.scroll % P) + P) % P); S.ground.position.x = -(sx > P / 2 ? sx - P : sx);
      lights = damp(lights, moving ? 0 : 1, 2, dt);
      fx.update({ time, dt, speed: st.speed, alt: st.alt, thr: st.thr, ex: st.ex, aspect: camera.aspect, hdr, reduce, lights, storm: st.storm });
      if (vapor) vapor.update({ dt, speed: st.speed, ground: S.ground.position, camera, storm: st.storm, hour: S.hour === undefined ? 12 : S.hour, sun: S.sun, hemi: S.hemi, on: renderMode === 'final' && st.ex < 0.05 && !alt05 });
      if (vapor2) vapor2.update({ dt, speed: flown && flown.p > 0.9 ? st.speed : 0, ground: S.ground.position, camera, storm: st.storm, hour: S.hour === undefined ? 12 : S.hour, sun: S.sun, hemi: S.hemi, on: renderMode === 'final' && !alt05 });
      { const gdx = S.ground.position.x - gPrev.x, gdz = S.ground.position.z - gPrev.z; gPrev.copy(S.ground.position);
        if (!gSeen || Math.abs(gdx) > 30 || Math.abs(gdz) > 30 || rawDt <= 0) gSeen = true;
        else { gVel.x = damp(gVel.x, gdx / rawDt, 12, rawDt); gVel.z = damp(gVel.z, gdz / rawDt, 12, rawDt); } }
      { const k = 1 - SW.smooth(0, 6.5, st.alt), grow = 1 + st.alt * 0.3;
        S.wash.value.w = st.zoff + st.zp;
        S.occ.value.set(-S.ground.position.x + 0.3, 6.6 * grow, 3.4 * grow, 0.95 * k * k * (1 - SW.smooth(0, 8, st.speed)) * (1 - 0.6 * st.ex)); }
      { const wide = SW.clamp((cam.r * fit() - 26) / 30, 0, 1) * (1 - SW.smooth(0, 12, st.speed)), half = 15 + Math.round((21 * wide) / 3) * 3;
        S.placeSun(ship.position.y, wide * 0.5 * SW.clamp((SW.HANGAR_Z || 0) - st.zoff, -30, 30), half); }
      weapons.update({ dt, time, ex: st.ex, speed: st.speed, yaw: st.yaw + st.hd, reduce, hdr, mode: st.mode, alt: st.alt });
      if (targets) targets.update({ dt, time, hdr, reduce });
      base.update({ dt, time, mode: st.mode, alt: st.alt, armed: weapons.armed, hdr, reduce, view, zoff: st.zoff, home: homeSite, arriving, wing: flown ? flown.p : 0 });

      if (orbit && !reduce && st.mode !== 'hangar' && view !== 'side' && view !== 'top' && view !== 'front' && view !== 'cockpit' && view !== 'drone' && now - lastTouch > 3500) goal.th += dt * 0.07;
      const kc = 3.2;
      hangClamp();
      if (tween) {
        tween.t = Math.min(1, tween.t + dt / tween.dur);
        const e = easeIO(tween.t), arc = Math.sin(Math.PI * e) * tween.arc;
        for (const key of ['th', 'ph', 'r', 'fov', 'ty', 'tx', 'tz']) cam[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * e;
        cam.r *= 1 + 0.12 * arc; cam.ph = Math.min(rad(89.4), cam.ph + rad(6) * arc * (cam.fov < 15 ? 0.3 : 1));
        if (tween.t >= 1) tween = null;
      } else {
        cam.th = damp(cam.th, goal.th, kc, dt); cam.ph = damp(cam.ph, goal.ph, kc, dt); cam.r = damp(cam.r, goal.r, kc, dt);
        cam.fov = damp(cam.fov, goal.fov, kc, dt); cam.ty = damp(cam.ty, goal.ty, kc, dt); cam.tx = damp(cam.tx, goal.tx, kc, dt); cam.tz = damp(cam.tz, goal.tz, kc, dt);
      }
      const spK = SW.clamp(st.speed / 46, 0, 1), wide = cam.fov > 20 ? 1 + 0.1 * spK : 1;
      tgt.set(cam.tx, baseY + st.terrain + st.alt + cam.ty - 0.8 - (alt05 ? 1.25 : 0), cam.tz); /* 05 sits lower on its wheels */
      const r = cam.r * fit(), cp = Math.cos(cam.ph);
      camera.position.set(tgt.x + r * cp * Math.cos(cam.th), Math.max(0.5, tgt.y + r * Math.sin(cam.ph)), tgt.z + r * cp * Math.sin(cam.th));
      /* with the ship outside, a camera that would end up inside the hangar is eased in towards the ship until it is clear of the shell */
      { let need = 0; const far = camera.position.distanceTo(tgt) - 6;
        camF.copy(tgt).sub(camera.position).normalize();
        const solid = (pt) => (homeSite && base.inHangar(pt)) || (flown && flown.inside(pt));
        if (base.inHangar && !solid(tgt)) while (need < far && solid(sunP.copy(camF).multiplyScalar(need).add(camera.position))) need += 1;
        camPush = damp(camPush, need, need > camPush ? 6 : 2, dt);
        if (camPush > 0.01) camera.position.addScaledVector(camF, camPush); }
      if (Math.abs(camera.fov - cam.fov * wide) > 0.01) { camera.fov = cam.fov * wide; camera.updateProjectionMatrix(); }
      if (!reduce && !SW.calm && spK > 0.01) {
        /* cruise buffeting: a few layered sines, scaled with distance so it reads the same at any zoom */
        const a = 0.0035 * r * spK * (cam.fov > 20 ? 1 : 0.25);
        camera.position.x += a * (Math.sin(time * 13.7) + 0.6 * Math.sin(time * 23.3 + 1.3));
        camera.position.y += a * (Math.sin(time * 11.1 + 2.1) + 0.5 * Math.sin(time * 27.9));
        camera.position.z += a * (Math.sin(time * 9.3 + 0.7) + 0.6 * Math.sin(time * 19.7 + 2.9));
      }
      /* cockpit: blend from the orbit camera to the seat. The eye rides with the ship (bob, roll, buffeting) and
         a slow idle glance keeps the view alive when nobody is dragging. */
      { CK.k = damp(CK.k, view === 'cockpit' ? 1 : 0, 2.6, dt); if (CK.k < 0.002) CK.k = 0;
        if (CK.k > 0) {
          const kk = CK.k * CK.k * (3 - 2 * CK.k), idle = orbit && !reduce && now - lastTouch > 4000 ? Math.sin(time * 0.13) * rad(14) : 0;
          if (CK.goal) { CK.yaw = damp(CK.yaw, CK.goal[0], 1.5, dt); CK.pitch = damp(CK.pitch, CK.goal[1], 1.5, dt); if (Math.abs(CK.yaw - CK.goal[0]) < 0.003) CK.goal = null; }
          /* turning round, the eye drops and leans toward the hatch to look down the corridor */
          const yw = CK.yaw + (CK.goal ? 0 : idle), back = SW.smooth(rad(95), rad(165), Math.abs(Math.atan2(Math.sin(yw), Math.cos(yw))));
          ship.updateMatrixWorld(); CK.e.copy(CK.eye).lerp(CK.lean, back); if (alt05) CK.e.add(s05.crewOffset);
          /* walking: wait for the hatch and the hold door, then glide along the path (eased, with a small step bob) */
          if (WALK.s && !alt05) {
            const ready = interior && interior.holdOpen && interior.holdOpen();
            if (WALK.s === 1 && ready) WALK.t = Math.min(1, WALK.t + dt / WALK.dur); if (WALK.s === 3) WALK.t = Math.max(0, WALK.t - dt / WALK.dur);
            if (WALK.s === 1 && WALK.t >= 1) WALK.s = 2;
            if (WALK.s === 3 && WALK.t <= 0) { WALK.s = 0; CK.goal = [0, rad(-14)]; walkUI(); }
            if (WALK.t > 0) { const e = WALK.t * WALK.t * (3 - 2 * WALK.t); WALK.path.getPoint(e, CK.e); if (!reduce && (WALK.s === 1 || WALK.s === 3)) CK.e.y += Math.abs(Math.sin(WALK.t * 46)) * 0.025; }
            if (!(interior && interior.open && interior.open()) && WALK.t > 0.02 && st.mode !== 'landed' && st.mode !== 'hangar') { WALK.s = 3; walkUI(); }
          }
          CK.w.copy(CK.e).applyMatrix4(ship.matrixWorld);
          const pt = CK.pitch + back * rad(9), cp2 = Math.cos(pt);
          CK.d.set(cp2 * Math.cos(yw), Math.sin(pt), -cp2 * Math.sin(yw)).transformDirection(ship.matrixWorld);
          CK.l.copy(CK.w).addScaledVector(CK.d, 12);
          if (!reduce && spK > 0.01) CK.w.y += 0.006 * spK * Math.sin(time * 17.3);
          camera.position.lerp(CK.w, kk); tgt.lerp(CK.l, kk);
          const f = cam.fov * wide + (CK.fov - cam.fov * wide) * kk; if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
        }
        const nr = CK.k > 0.5 ? 0.04 : 0.5; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } }
      /* drone: trails behind and above on a damped spring, looks a little ahead, and never drops below the belly line */
      { DR.k = damp(DR.k, view === 'drone' && st.mode !== 'hangar' ? 1 : 0, 2.2, dt); if (DR.k < 0.002) { DR.k = 0; DR.seen = false; }
        if (DR.k > 0) { ship.updateMatrixWorld();
          DR.t.set(-15 - st.speed * 0.09, 4.4 + st.alt * 0.12, 5).applyMatrix4(ship.matrixWorld);
          if (!DR.seen) { DR.p.copy(camera.position); DR.v.set(0, 0, 0); DR.seen = true; }
          const kS = reduce ? 30 : 7, c = 2 * Math.sqrt(kS) * 0.85; DR.a.copy(DR.t).sub(DR.p).multiplyScalar(kS).addScaledVector(DR.v, -c); DR.v.addScaledVector(DR.a, Math.min(dt, 0.05)); DR.p.addScaledVector(DR.v, Math.min(dt, 0.05));
          const floorY = ship.position.y - st.alt - 1.4; if (DR.p.y < floorY) { DR.p.y = floorY; DR.v.y = Math.max(0, DR.v.y); }
          if (flown && flown.inside && flown.inside(DR.p)) DR.p.y += 3 * dt;
          DR.l.set(7, 0.6, 0).applyMatrix4(ship.matrixWorld);
          const kk = DR.k * DR.k * (3 - 2 * DR.k); camera.position.lerp(DR.p, kk); tgt.lerp(DR.l, kk);
          const f = camera.fov + (44 - camera.fov) * kk; if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } } }
      camera.lookAt(tgt); S.sky.position.copy(camera.position);
      if (S.post) {
        dofK = damp(dofK, view === 'engines' ? 1 : 1 - SW.smooth(11, 19, cam.r), 3, dt);
        S.post.dof.amount = reduce || !Q.dof ? 0 : dofK * (1 - st.ex) * (1 - CK.k); S.post.dof.focus = camera.position.distanceTo(tgt);
        if (photoDof.on) { S.post.dof.amount = 1; S.post.dof.focus = photoDof.focus; }
        const X = S.post.extra;
        X.ao = Q.ao && renderMode !== 'normals' ? 0.85 : 0;
        sunP.copy(camera.position).addScaledVector(S.sunDir, 500).project(camera);
        camera.getWorldDirection(camF);
        const off = Math.max(Math.abs(sunP.x), Math.abs(sunP.y));
        const vis = camF.dot(S.sunDir) > 0 ? 1 - SW.smooth(1.0, 1.7, off) : 0;
        X.sunUV.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5);
        X.shaft = Q.shafts && renderMode === 'final' ? S.shaftK * vis * 0.9 : 0;
        X.shaftCol.copy(S.shaftCol).multiplyScalar(0.6);
        X.flare = SW.flareOn !== false && renderMode === 'final' ? (S.flareK || 0) * vis * (SW.tune ? SW.tune.flare : 1) : 0;
        X.look = renderMode === 'final' ? 1 : 0;
        /* lens dirt shows when the sun is in frame, and a little at night under the lamps */
        X.dirt = renderMode === 'final' && st.mode !== 'hangar' && view !== 'cockpit' ? SW.clamp((X.flare || 0) * 1.4 + 0.25 * (S.duskK || 0), 0, 1) * (SW.tune && SW.tune.dirt !== undefined ? SW.tune.dirt : 1) : 0;
        /* heat shimmer: strongest round 1 pm on a clear day, never in a storm, at night or in the hangar */
        { const h = S.hour === undefined ? 12 : S.hour; X.shim = Q.shafts && !reduce && renderMode === 'final' && st.mode !== 'hangar' ? SW.smooth(10.2, 12.5, h) * (1 - SW.smooth(15.5, 17.5, h)) * (1 - st.storm) * (SW.tune && SW.tune.shimmer !== undefined ? SW.tune.shimmer : 1) : 0; }
        X.mb = Q.mb && !reduce && renderMode === 'final' && st.ex < 0.05 ? (weapons.armed ? 0.4 : 1) * (SW.tune ? SW.tune.blur : 1) : 0;
        X.mbVel.set(gVel.x, 0, gVel.z).multiplyScalar(SHUTTER);
        if (X.mb) { ship.updateMatrixWorld(); X.mbShipInv.copy(ship.matrixWorld).invert();
          X.mbShip2 = flown && flown.p > 0.02 ? 1 : 0; if (X.mbShip2) { flown.group.updateMatrixWorld(); X.mbShip2Inv.copy(flown.group.matrixWorld).invert(); } }
      }
      if (S.post) { if (Q.haze && !reduce) updateHaze(th); else if (!hazeClear) clearHaze(); }
      if (draw !== false) {
        if (S.post && compare.on) {
          /* before/after: the finished look everywhere, then the study render redrawn over the left part */
          const keep = renderMode, w = canvas.clientWidth, h = canvas.clientHeight;
          setRender('final'); S.post.render(scene, camera, reduce ? 0 : time);
          setRender(compare.mode); S.post.render(scene, camera, reduce ? 0 : time, { x: 0, y: 0, w: Math.round(w * compare.split), h });
          setRender(keep);
        } else if (S.post) {
          S.post.render(scene, camera, reduce ? 0 : time);
          if (!postChecked) { const ok = S.post.healthy(); if (ok !== null) { postChecked = true; if (!ok) { S.dropPost(); resize(); renderer.render(scene, camera); } } }
        } else renderer.render(scene, camera);
      }
    }
    /* heat haze: project each exhaust to the screen; strongest when looking along the plumes */
    const hzA = new V3(), hzB = new V3(), hzC = new V3();
    let hazeClear = false;
    function clearHaze() { for (const v of S.post.haze.size) v.set(0, 0); hazeClear = true; }
    function updateHaze(th) {
      hazeClear = false;
      const H = S.post.haze; camera.updateMatrixWorld(); ship.updateMatrixWorld();
      hzC.set(-1, 0, 0).transformDirection(ship.matrixWorld);
      const look = hzA.copy(camera.position).sub(ship.position).normalize().dot(hzC);
      const k = (reduce ? 0 : 1) * th * th * SW.smooth(-0.35, 0.4, look) * (1 - st.ex), tanH = Math.tan(rad(camera.fov) / 2);
      for (let i = 0; i < H.max; i++) {
        const e = parts.engines[i];
        if (!e || k < 0.01) { H.size[i].set(0, 0); continue; }
        hzA.set(e.x - 0.1, e.y, e.z); ship.localToWorld(hzA);
        hzB.set(e.x - 0.1 - plumeLen[i] * 1.5, e.y, e.z); ship.localToWorld(hzB);
        const dist = hzA.distanceTo(camera.position);
        hzA.project(camera); hzB.project(camera);
        if (hzA.z > 1 || hzB.z > 1) { H.size[i].set(0, 0); continue; }
        H.ends[i].set(hzA.x * 0.5 + 0.5, hzA.y * 0.5 + 0.5, hzB.x * 0.5 + 0.5, hzB.y * 0.5 + 0.5);
        H.size[i].set((e.r * 1.1) / (dist * tanH) * 0.5, k);
      }
    }
    /* resolution follows the frame rate, so a laptop GPU stays smooth on a large screen */
    const prCap = Math.min(window.devicePixelRatio || 1, window.SW_LOW ? 1.5 : 2), prMin = Math.min(prCap, 0.75); let pr = prCap, prBad = 9, acc = 0, cnt = 0, lastRaf = 0;
    /* Quality tiers. When frames run long the costliest effects go first (background blur needs a
       second pass over the scene), then haze and far dust, then dust density and shadow resolution;
       only after that does the resolution drop. A tier that proved too slow is not retried for 30 s. */
    const TIERS = [
      { name: 'Full detail', dof: 1, ao: 1, shafts: 1, haze: 1, dust: 1, veils: 1, mb: 1, shadow: 2048 },
      { name: 'High', dof: 0, ao: 1, shafts: 1, haze: 1, dust: 1, veils: 1, mb: 1, shadow: 2048 },
      { name: 'Balanced', dof: 0, ao: 0, shafts: 0, haze: 0, dust: 0.6, veils: 0, mb: 0, shadow: 2048 },
      { name: 'Light', dof: 0, ao: 0, shafts: 0, haze: 0, dust: 0.35, veils: 0, mb: 0, shadow: 1024 },
    ];
    let tier = window.SW_LOW ? 2 : 0, Q = TIERS[tier], qMode = 'auto', tierAt = 0;
    const tierBad = [];
    function setTier(t) {
      tier = SW.clamp(t, 0, TIERS.length - 1); Q = TIERS[tier]; tierAt = performance.now();
      fx.setQuality(Q.dust, Q.veils); S.setShadowSize(Q.shadow);
      if (SW.onQuality) SW.onQuality();
    }
    function setQualityMode(m) {
      qMode = m === 'full' || m === 'light' ? m : 'auto';
      setTier(qMode === 'full' ? 0 : qMode === 'light' ? 3 : window.SW_LOW ? 2 : 0);
    }
    renderer.setPixelRatio(pr); resize();
    function frame(now) {
      const d = now - lastRaf; lastRaf = now;
      if (d > 0 && d < 250) { acc += d; cnt++; }
      if (cnt >= 45) {
        const avg = acc / cnt; acc = cnt = 0; let next = pr;
        if (avg > 24) {
          if (qMode === 'auto' && tier < TIERS.length - 1 && now - tierAt > 1500) { tierBad[tier] = now; setTier(tier + 1); }
          else if (pr > prMin) { prBad = pr; next = Math.max(prMin, pr * 0.84); }
        } else if (avg < 17.6) {
          if (pr < prCap && pr * 1.1 < prBad * 0.97) next = Math.min(prCap, pr * 1.1);
          else if (qMode === 'auto' && tier > 0 && now - tierAt > 8000 && now - (tierBad[tier - 1] || -1e9) > 30000) setTier(tier - 1);
        }
        if (next !== pr) { pr = next; renderer.setPixelRatio(pr); resize(); }
      }
      tick(now); requestAnimationFrame(frame);
    }

    function endIntro() {
      if (!intro.on) return;
      if (intro.t < intro.dur) tween = null;
      intro.on = false; document.body.classList.remove('intro');
      ['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.removeEventListener(ev, endIntro, true));
    }
    if (S.post) S.post.dof.hide = fx.meshes.concat([flares, plumes, typeMesh, dome]).concat(weapons.fxObjs).concat(base.fxObjs).concat(flown ? flown.fxObjs : []).concat(world ? world.fxObjs : []).concat(targets ? targets.fxObjs : []).concat(vapor ? [vapor.mesh] : []).concat(vapor2 ? [vapor2.mesh] : []);
    applyTime(true); setView('hero', true); setMode('hover');
    Object.assign(cam, goal);
    if (intro.on) {
      document.body.classList.add('intro');
      st.ex = 1; st.thr = 0;
      Object.assign(cam, { th: goal.th - 1.05, ph: rad(17), r: 44, fov: 32, ty: 0.6 });
      tween = { from: Object.assign({}, cam), to: Object.assign({}, goal), t: 0, dur: intro.dur, arc: 0 };
      ['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, endIntro, true));
    }
    $('#stats').textContent = nparts.toLocaleString('en-US') + ' parts / ' + Math.round(tris / 1000) + 'k triangles / 0 image files';
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitL = new V3();
    SW.api = { weapons, setView, setMode, st, cam, goal, S, fx, endIntro, compare, details, photoDof, isOrbit: () => orbit, MODES_LIST: Object.keys(MODES),
      /* turn the head in the cockpit view, smoothly (degrees: 0 ahead, 180 straight back) */
      cockpitLook: (yaw, pitch) => { CK.goal = [rad(yaw), rad(pitch === undefined ? -14 : pitch)]; },
      shipGroup: () => (alt05 ? s05.group : ship),
      setShip: (id) => setShip(id), ship: () => (alt05 ? '05' : 'skiff'), targets, manual: () => !!st.manualT,
      paint05: (p) => { paint05 = p; if (s05) s05.setPaint(p); if (s05b) s05b.setPaint(p); }, s05: s05 ? s05.groups : null,
      /* camera move to any framing; view becomes 'free' unless a name is given */
      flyTo: (to, dur, arc, name) => {
        if (to.th !== undefined) { let th = to.th; while (th - cam.th > Math.PI) th -= Math.PI * 2; while (cam.th - th > Math.PI) th += Math.PI * 2; to = Object.assign({}, to, { th }); }
        Object.assign(goal, to); view = name || 'free'; $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
        if (reduce) Object.assign(cam, goal); else startTween(dur || 1.4, arc === undefined ? 0.6 : arc); lastTouch = performance.now();
      },
      /* what is under a screen point: part name and the hit in ship space */
      pick: (cx, cy) => {
        const rc = canvas.getBoundingClientRect();
        ndc.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hits = ray.intersectObjects(alt05 ? s05Meshes : shipMeshes.concat([dome]), false).filter((h) => h.object.visible);
        if (!hits.length) return null;
        const h = hits[0], local = ship.worldToLocal(hitL.copy(h.point)).clone();
        let part = h.object.userData.part || 'hull';
        if (part === 'armor' || part === 'hull') { if (local.x > 4.2) part = 'canopy'; else if (local.x < -4.5) part = 'engines'; else if (Math.abs(local.z) > 2.7) part = 'sponson'; }
        return { part, local, world: h.point.clone(), distance: h.distance };
      },
      shipToWorld: (v) => ship.localToWorld(v.clone()),
      capture: (scale) => {
        const keep = pr, w = canvas.clientWidth, s2 = Math.max(1, Math.min(scale || 2, 3840 / Math.max(1, w * pr)));
        renderer.setPixelRatio(pr * s2); resize(); tick(performance.now());
        const url = canvas.toDataURL('image/png');
        renderer.setPixelRatio(keep); resize(); return url;
      },
      resetView: () => { lastTouch = performance.now(); setView('hero'); },
      setRender, renderMode: () => renderMode, setHour, cycleTime, hour: () => S.hourTarget, timeName: () => S.time,
      setStorm: (on) => { S.setStorm(on); if (SW.onStorm) SW.onStorm(); }, storm: () => !!S.stormTarget, quality: () => ({ mode: qMode, tier, name: Q.name, pixelRatio: pr }), setQuality: setQualityMode, view: () => view, introOn: () => intro.on, camera, renderer,
      objs: { ship, dome, wingL, wingR, letL, letR, gear },
      snapshot: () => { tick(performance.now()); return canvas.toDataURL('image/png'); },
      mats: { matP, matM, plumeMat, glowMat, cabinMat }, MODES, setOrbit: (v) => { orbit = v; }, setTimeScale: (k) => { tsGoal = SW.clamp(+k || 1, 0.05, 1); }, step: (sec) => { const n = Math.ceil(sec * 30); for (let i = 0; i < n; i++) tick(last + 33.3, i === n - 1); last = performance.now(); } };
    /* ---------- the walk to the hold ---------- */
    const walkBtn = document.getElementById('walkBtn'), walkLbl = document.getElementById('walkLbl');
    function walkUI() { if (!walkBtn) return; const show = view === 'cockpit' && !alt05; if (walkBtn.hidden === show) walkBtn.hidden = !show; walkLbl.textContent = WALK.s === 1 || WALK.s === 2 ? 'Back to the seat' : 'Walk to the hold'; }
    function walk() {
      if (alt05) { if (SW.ui && SW.ui.toast) SW.ui.toast('Ship 05 has no corridor: switch to the skiff'); return; }
      if (WALK.s === 1 || WALK.s === 2) { WALK.s = 3; CK.goal = [Math.PI, rad(-8)]; walkUI(); return; }
      if (view !== 'cockpit') setView('cockpit');
      if (st.mode !== 'landed' && st.mode !== 'hangar') { setMode('landed'); if (SW.ui && SW.ui.toast) SW.ui.toast('Landing first, then the hatch opens'); }
      WALK.s = 1; CK.goal = [Math.PI, rad(-6)]; walkUI();
    }
    if (walkBtn) walkBtn.addEventListener('click', walk);
    window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || (SW.ui && SW.ui.isOpen && SW.ui.isOpen())) return; const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return; if (e.key.toLowerCase() === 'z') walk(); });
    setInterval(walkUI, 300);
    SW.api.walk = walk;
    /* ---------- switching ship: the skiff or 05 ---------- */
    function setShip(id) {
      const on = id === '05' && !!s05; if (on === alt05) return;
      alt05 = on; ship.visible = !on; if (s05) s05.group.visible = on;
      if (on && !s05b && flown && SW.build05) { s05b = SW.build05({ lite: true }); s05b.group.visible = false; scene.add(s05b.group); if (paint05) s05b.setPaint(paint05); }
      if (on && weapons.armed) weapons.arm(false);
      document.body.classList.toggle('ship05', on);
      const b = document.getElementById('shipBtn'); if (b) { b.setAttribute('aria-pressed', on); b.dataset.tip = on ? 'Back to the skiff' : 'Switch to ship 05'; }
      const h = document.querySelector('.title h1'); if (h) { if (!h.dataset.skiff) h.dataset.skiff = h.innerHTML; h.innerHTML = on ? 'Hauler <em>05</em>' : h.dataset.skiff; }
      try { localStorage.setItem('sw-ship', on ? '05' : 'skiff'); } catch (e) { /* storage may be off */ }
      if (SW.onShip) SW.onShip(on ? '05' : 'skiff');
    }
    { const arm0 = weapons.arm; weapons.arm = (on) => { if (alt05 && on !== false) { if (SW.ui && SW.ui.toast) SW.ui.toast('Ship 05 is a hauler: no weapons'); return; } arm0(on); }; }
    { const b = document.getElementById('shipBtn'); if (b && s05) b.addEventListener('click', () => { setShip(alt05 ? 'skiff' : '05'); if (SW.ui && SW.ui.toast) SW.ui.toast(alt05 ? 'Ship 05: ducted fans, heavy lift' : 'Saltwind dune skiff'); }); else if (b) b.hidden = true; }
    window.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || (SW.ui && SW.ui.isOpen && SW.ui.isOpen())) return; const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
      if (e.key.toLowerCase() === 'n' && s05) { const b = document.getElementById('shipBtn'); if (b) b.click(); } });
    try { if (localStorage.getItem('sw-ship') === '05') setShip('05'); } catch (e) { /* storage may be off */ }
    /* once per browser: say there is a new ship and where to find it */
    try { if (s05 && !localStorage.getItem('sw-new05')) { localStorage.setItem('sw-new05', '1'); setTimeout(() => { if (SW.ui && SW.ui.toast) SW.ui.toast('New: ship 05. Switch with Skiff | 05 at the top, or press N'); }, 4500); } } catch (e) { /* storage may be off */ }
    setTier(tier);
    readyQ.splice(0).forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

    progress(0.86, 'Warming up the shaders');
    const warm = new THREE.Group(), tiny = new THREE.BoxGeometry(0.001, 0.001, 0.001);
    for (const m of [ALT.clay, ALT.normals, ALT.wire, wireLines].concat(S.post ? [S.post.depthMaterial] : [])) warm.add(new THREE.Mesh(tiny, m));
    warm.position.set(0, -50, 0); scene.add(warm);
    try { if (typeof renderer.compileAsync === 'function') await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) { /* compiled on first use instead */ }
    scene.remove(warm);
    if (S.post) S.post.precompile();
    progress(1, 'Ready');
    requestAnimationFrame((t) => {
      last = t; frame(t);
      const bad = (renderer.info.programs || []).some((p) => p.diagnostics && p.diagnostics.runnable === false);
      if (bad && window.SW_RETRY_LEGACY && window.SW_RETRY_LEGACY()) return;
      document.body.classList.remove('loading'); document.body.classList.add('ready');
    });
  } /* end start */
})();
