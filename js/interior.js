/* interior.js: what lies behind the pilots. A rear bulkhead with quilted leather pads, a breaker panel, a fire
   extinguisher, a brass grab hoop, a dome light and a side console at each elbow; an oval pressure hatch that
   stands open on the ground and swings shut for flight; and through it a corridor four metres long, with ribs,
   a warm light strip, pipes, a grated walkway and the hold door at the far end. When the hatch is open the hold
   door slides aside onto the cargo hold: crates under a net on a pallet, water drums, rolled tarps, a cage lamp and
   the rear ramp door with its hazard stripes.
   Everything is in ship coordinates (+x forward, +y up). The bulkhead seals the hull behind the cockpit, so the
   shell is never seen from inside. The light here is faked with self-lit materials: no real lights, so the rest
   of the scene pays nothing for it. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  const BX = 4.76;                       /* bulkhead face */
  const HZ = 0.26, HY = 0.58, HC = -0.03; /* hatch half-width, half-height, centre height */
  const CX1 = 0.78, CW = 0.42, FY = -0.62, WY = 0.3, TOP = 0.72; /* corridor: far end, half-width, floor, wall top, crown */

  function quiltTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#6E3328'; g.fillRect(0, 0, 256, 256);
    /* each tuft is a soft diamond: light from above-left, shadow toward its seams */
    for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) {
      const cx = x * 64 + (y % 2 ? 32 : 0), cy = y * 64;
      const gr = g.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, 40);
      gr.addColorStop(0, 'rgba(160, 84, 64, 0.55)'); gr.addColorStop(1, 'rgba(40, 14, 10, 0.5)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - 32); g.lineTo(cx + 32, cy); g.lineTo(cx, cy + 32); g.lineTo(cx - 32, cy); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(34, 12, 8, 0.85)'; g.lineWidth = 2.5;
    for (let k = -4; k < 9; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 256, 256); g.stroke(); g.beginPath(); g.moveTo(k * 64, 256); g.lineTo(k * 64 + 256, 0); g.stroke(); }
    g.fillStyle = '#2A0E09';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.arc(x * 64 + (y % 2 ? 32 : 0), y * 64 - 32 + 32, 3.2, 0, 7); g.fill(); }
    const t = SW.C.srgb(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  /* the corridor's arch, as points in (z, y) round from the starboard floor to the port floor */
  function archPts(inset, W, fy, wy, top) {
    W = W || CW; fy = fy === undefined ? FY : fy; wy = wy === undefined ? WY : wy; top = top || TOP;
    const w = W - inset, pts = [[w, fy], [w, wy]];
    for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; pts.push([Math.cos(a) * w, wy + Math.sin(a) * (top - inset - wy)]); }
    pts.push([-w, wy], [-w, fy]);
    return pts;
  }
  /* a flat end wall that fills an arch exactly, in bands between the arch's own corner heights, with an optional
     doorway (half-width hz, from the floor up to top). face: +1 looks along +x, -1 along -x */
  function archWall(W, fy, wy, top, x, face, hole) {
    const R = archPts(0, W, fy, wy, top).slice(0, 8);
    const hw = (y) => { for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1]; if (y >= a[1] - 1e-6 && y <= b[1] + 1e-6) { const d = b[1] - a[1]; return a[0] + (b[0] - a[0]) * (d > 1e-9 ? (y - a[1]) / d : 0); } } return 0; };
    let ys = R.map((p) => p[1]); if (hole) ys.push(hole.top); ys = ys.sort((a, b) => a - b).filter((y, i, a) => i === 0 || y - a[i - 1] > 1e-5);
    const P = [], N = [], I = [];
    const quad = (z0a, z1a, ya, z0b, z1b, yb) => { const b = P.length / 3; P.push(x, ya, z0a, x, ya, z1a, x, yb, z1b, x, yb, z0b); for (let i = 0; i < 4; i++) N.push(face, 0, 0);
      if (face < 0) I.push(b, b + 1, b + 2, b, b + 2, b + 3); else I.push(b, b + 2, b + 1, b, b + 3, b + 2); };
    for (let i = 0; i < ys.length - 1; i++) { const ya = ys[i], yb = ys[i + 1], wa = hw(ya), wb = hw(yb);
      if (hole && yb <= hole.top + 1e-6) { quad(-wa, -hole.hz, ya, -wb, -hole.hz, yb); quad(hole.hz, wa, ya, hole.hz, wb, yb); }
      else quad(-wa, wa, ya, -wb, wb, yb); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    return g;
  }
  /* an arch swept along x from x0 back to x0 - L, faces turned inward */
  function archTunnel(arch, x0, L, nx) {
    const P = [], N = [], I = [];
    for (let k = 0; k <= nx; k++) { const x = x0 - (k / nx) * L;
      for (let i = 0; i < arch.length; i++) { const [z, y] = arch[i], a = arch[Math.max(0, i - 1)], b = arch[Math.min(arch.length - 1, i + 1)];
        let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
        P.push(x, y, z); N.push(0, tz, -ty); } }
    const n = arch.length;
    for (let k = 0; k < nx; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    return g;
  }
  /* crate boards: planks, a frame and a diagonal brace, nail heads and a stencil */
  function crateTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), R = SW.rng(77);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#93714A', '#8A6843', '#977650', '#86643F', '#91704A', '#8C6A45'][i]; g.fillRect(0, i * 43, 256, 43); }
    g.globalAlpha = 0.18; g.strokeStyle = '#3E2A18'; g.lineWidth = 1;
    for (let i = 0; i < 70; i++) { const y = R() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + R.range(-4, 4), 170, y + R.range(-4, 4), 256, y + R.range(-3, 3)); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#4A3320'; for (let i = 1; i < 6; i++) g.fillRect(0, i * 43 - 1, 256, 2);
    g.fillStyle = '#6E5232'; g.fillRect(0, 0, 256, 20); g.fillRect(0, 236, 256, 20); g.fillRect(0, 0, 20, 256); g.fillRect(236, 0, 20, 256);
    g.save(); g.translate(128, 128); g.rotate(-Math.PI / 4); g.fillRect(-170, -11, 340, 22); g.restore();
    g.strokeStyle = 'rgba(30, 18, 8, 0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); g.strokeRect(20, 20, 216, 216);
    g.fillStyle = '#2A2420'; for (const [x, y] of [[10, 10], [246, 10], [10, 246], [246, 246], [128, 10], [128, 246], [10, 128], [246, 128]]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(150, 42, 30, 0.82)'; g.textAlign = 'center';
    g.font = 'bold 40px "Barlow Condensed", "Arial Narrow", Impact, sans-serif'; g.fillText('SALTWIND', 128, 104);
    g.font = 'bold 22px "Barlow Condensed", "Arial Narrow", Impact, sans-serif'; g.fillText('CRATE NO. 14', 128, 140);
    g.fillStyle = 'rgba(30, 24, 20, 0.75)'; g.font = 'bold 18px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText('THIS SIDE UP  ▲', 128, 196);
    const t = SW.C.srgb(new THREE.CanvasTexture(c)); t.anisotropy = 4; return t;
  }
  function netTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.strokeStyle = '#D2C4A0'; g.lineWidth = 3.2;
    for (const [a, b, d, e] of [[0, 0, 64, 64], [64, 0, 0, 64], [-32, 0, 32, 64], [32, 0, 96, 64], [32, 0, -32, 64], [96, 0, 32, 64]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); }
    g.fillStyle = '#B9A97F'; for (const [x, y] of [[0, 0], [32, 32], [64, 0], [0, 64], [64, 64], [32, 0], [0, 32], [64, 32], [32, 64]]) if ((x + y) % 64 === 0) { g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }
    const t = SW.C.srgb(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  SW.buildInterior = function (o) {
    o = o || {};
    const reg = o.reg || (() => {}), root = new THREE.Group(), lit = [], withHold = o.hold !== false;
    const std = (hex, rough, metal, extra) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color: SW.col(hex), roughness: rough, metalness: metal || 0, envMapIntensity: 0.35 }, extra || {}));
      m.onBeforeCompile = SW.fogUniforms; return m;
    };
    /* self-lit parts: a base glow by day, full at night (set in update) */
    const glow = (hex, day, night) => { const m = new THREE.MeshBasicMaterial({ color: SW.col(hex), toneMapped: false }); lit.push({ m, c: SW.col(hex), day, night }); return m; };
    const WARM = SW.col('#FFB15C');
    const M = {
      wall: std('#3A332C', 0.82, 0.25, { emissive: WARM, emissiveIntensity: 0 }), ceil: std('#4E3E30', 0.8, 0.2, { emissive: WARM, emissiveIntensity: 0 }),
      floor: std('#211E1B', 0.7, 0.55), grate: std('#3B3631', 0.5, 0.75), pad: std('#FFFFFF', 0.9, 0, { map: quiltTexture() }),
      bronze: std('#8A6A3E', 0.42, 0.85), brass: std('#A07C42', 0.38, 0.88), panel: std('#1D1F22', 0.7, 0.2), red: std('#C9402F', 0.6, 0.1),
      ext: std('#D44A3A', 0.42, 0.15), gun: std('#3A3632', 0.5, 0.7), door: std('#2B2622', 0.75, 0.4),
      strip: glow('#FFD08A', 1.3, 1.9), port: glow('#F4B56A', 1.0, 1.9), dome: glow('#FFE2B0', 0.5, 1.5),
      amber: glow('#EF9F27', 0.7, 1.4), green: glow('#5DCAA5', 0.6, 1.1), screen: glow('#1D9E75', 0.55, 1.0),
    };
    if (withHold) Object.assign(M, {
      deck: std('#36312B', 0.78, 0.45, { emissive: WARM, emissiveIntensity: 0 }), pallet: std('#5A4430', 0.9, 0),
      crate: std('#FFFFFF', 0.88, 0, { map: crateTexture(), userData: { tint: SW.col('#8C6A43') } }),
      drum: std('#2F5F96', 0.55, 0.35), drumRim: std('#23262A', 0.5, 0.7), strap: std('#B8742E', 0.8, 0), tarpA: std('#B5643A', 0.92, 0), tarpB: std('#7A3B2E', 0.92, 0),
      rope: std('#A88F62', 0.95, 0), jerry: std('#A68A55', 0.7, 0.2), hazard: std('#D9A23A', 0.7, 0.1), ramp: std('#8F846F', 0.72, 0.35, { emissive: WARM, emissiveIntensity: 0 }),
      net: std('#FFFFFF', 0.95, 0, { map: netTexture(), alphaTest: 0.45, side: THREE.DoubleSide, userData: { skip: true } }),
      bulb: glow('#FFD9A0', 1.4, 2.3), sky: glow('#A9CBE6', 1.25, 0.12), warnR: glow('#E5604C', 0.8, 1.5),
    });
    M.pad.map.repeat.set(2.2, 3.6);
    const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.receiveShadow = true; (parent || root).add(m); return m; };

    /* ---------- the bulkhead: a disc with an oval doorway, solid from both sides ---------- */
    const sh = new THREE.Shape(); sh.absarc(0, 0, 1.45, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absellipse(0, HC, HZ, HY, 0, Math.PI * 2, true); sh.holes.push(hole);
    add(new THREE.ShapeGeometry(sh, 48).rotateY(Math.PI / 2), std('#38322C', 0.8, 0.3, { side: THREE.DoubleSide }), BX, 0, 0);
    /* doorway rim: a bronze ring round the opening, and a deep coaming so the opening has thickness */
    const ell = (rz, ry, x, n) => { const p = []; for (let i = 0; i < (n || 48); i++) { const a = (i / (n || 48)) * Math.PI * 2; p.push(new V3(x, HC + Math.sin(a) * ry, Math.cos(a) * rz)); } return new THREE.CatmullRomCurve3(p, true); };
    add(new THREE.TubeGeometry(ell(HZ + 0.03, HY + 0.03, BX + 0.02), 64, 0.035, 8, true), M.bronze);
    { const P = [], N = [], I = [], n = 48;
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, z = Math.cos(a) * HZ, y = HC + Math.sin(a) * HY, nz = -Math.cos(a) / HZ, ny = -Math.sin(a) / HY, l = Math.hypot(nz, ny);
        P.push(BX + 0.01, y, z, BX - 0.14, y, z); N.push(0, ny / l, nz / l, 0, ny / l, nz / l); }
      for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
      add(g, std('#2C2722', 0.75, 0.4, { side: THREE.DoubleSide })); }

    /* quilted pads behind the seats, above the seat backs */
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.04, 1.02, 0.4), M.pad, BX + 0.02, 0.22, s * 0.5);
      add(new THREE.BoxGeometry(0.03, 1.06, 0.03), M.bronze, BX + 0.03, 0.22, s * 0.29); add(new THREE.BoxGeometry(0.03, 1.06, 0.03), M.bronze, BX + 0.03, 0.22, s * 0.71);
    }
    /* breaker panel above the starboard pad, with eight tell-tales */
    add(new THREE.BoxGeometry(0.04, 0.17, 0.32), M.panel, BX + 0.02, 0.86, 0.47);
    for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.012, 0.022, 0.022), i % 3 === 2 ? M.green : M.amber, BX + 0.045, 0.9 - (i > 3 ? 0.06 : 0), 0.38 + (i % 4) * 0.06);
    /* fire extinguisher in a strap, outboard of the port pad */
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 14), M.ext, BX + 0.08, 0.32, -0.8);
    add(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.ext, BX + 0.08, 0.5, -0.8);
    add(new THREE.BoxGeometry(0.03, 0.06, 0.05), M.gun, BX + 0.08, 0.57, -0.8);
    add(new THREE.TorusGeometry(0.056, 0.008, 5, 16).rotateX(Math.PI / 2), M.gun, BX + 0.08, 0.38, -0.8);
    /* grab hoop over the doorway and a dome light at the top of the bulkhead */
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(BX + 0.03, 0.62, 0.34), new V3(BX + 0.07, 0.84, 0.22), new V3(BX + 0.08, 0.9, 0), new V3(BX + 0.07, 0.84, -0.22), new V3(BX + 0.03, 0.62, -0.34)]), 24, 0.018, 6, false), M.brass);
    add(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 20).rotateZ(Math.PI / 2), M.brass, BX + 0.02, 1.03, 0);
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20).rotateZ(Math.PI / 2), M.dome, BX + 0.045, 1.03, 0);
    /* side consoles at the elbows: a sloping desk with a small screen and three switches */
    for (const s of [-1, 1]) {
      /* kept inside the glass: the dome narrows quickly toward the nose */
      const desk = add(new THREE.BoxGeometry(0.36, 0.05, 0.2), M.panel, BX + 0.22, -0.16, s * 0.78); desk.rotation.x = -s * 0.35;
      add(new THREE.BoxGeometry(0.36, 0.34, 0.05), M.panel, BX + 0.22, -0.36, s * 0.84);
      const scr = add(new THREE.PlaneGeometry(0.12, 0.065), M.screen, BX + 0.16, -0.128, s * 0.76); scr.rotation.set(-Math.PI / 2 + s * 0.35, 0, 0);
      for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), i === 0 ? M.amber : M.brass, BX + 0.26 + i * 0.06, -0.125, s * 0.76);
    }

    /* ---------- the hatch: an oval door hinged on the port edge, swinging back into the corridor ---------- */
    const hinge = new THREE.Group(); hinge.position.set(BX - 0.05, HC, -HZ); root.add(hinge);
    { const ds = new THREE.Shape(); ds.absellipse(0, 0, HZ - 0.012, HY - 0.012, 0, Math.PI * 2, false);
      const dh = new THREE.Path(); dh.absarc(0, 0.26, 0.085, 0, Math.PI * 2, true); ds.holes.push(dh);
      const dg = new THREE.ExtrudeGeometry(ds, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 36 });
      dg.translate(0, 0, -0.025).rotateY(Math.PI / 2).translate(0, 0, HZ);
      add(dg, M.door, 0, 0, 0, hinge);
      /* porthole: a brass ring and the hold's light behind it */
      add(new THREE.TorusGeometry(0.095, 0.022, 8, 24).rotateY(Math.PI / 2), M.brass, 0.035, 0.26, HZ, hinge);
      add(new THREE.TorusGeometry(0.095, 0.022, 8, 24).rotateY(Math.PI / 2), M.brass, -0.035, 0.26, HZ, hinge);
      add(new THREE.CircleGeometry(0.086, 24).rotateY(Math.PI / 2), M.port, 0, 0.26, HZ, hinge);
      /* a locking lever on each face */
      for (const sx of [1, -1]) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12).rotateZ(Math.PI / 2), M.brass, sx * 0.045, -0.05, HZ, hinge); add(new THREE.BoxGeometry(0.02, 0.025, 0.2), M.brass, sx * 0.06, -0.05, HZ + 0.1, hinge); }
      add(new THREE.BoxGeometry(0.06, 0.12, 0.03), M.bronze, 0, 0.3, 0.015, hinge); add(new THREE.BoxGeometry(0.06, 0.12, 0.03), M.bronze, 0, -0.35, 0.015, hinge); }

    /* ---------- the corridor ---------- */
    const L = BX - 0.14 - CX1, x0 = BX - 0.14;
    { /* walls and ceiling: the arch swept aft, faces turned inward */
      const nx = 8;
      add(archTunnel(archPts(0), x0, L, nx), M.wall);
      /* the crown a shade lighter: a second, slightly inset copy of the arch's upper half */
      const top = archPts(0.004).slice(2, 13), P2 = [], N2 = [], I2 = [], n2 = top.length;
      for (let k = 0; k <= nx; k++) { const x = x0 - (k / nx) * L; for (const [z, y] of top) { P2.push(x, y, z); const l = Math.hypot(z, (y - WY) * CW / (TOP - WY)) || 1; N2.push(0, -((y - WY) * CW / (TOP - WY)) / l, -z / l); } }
      for (let k = 0; k < nx; k++) for (let i = 0; i < n2 - 1; i++) { const a = k * n2 + i, b = a + 1, c = a + n2, d = c + 1; I2.push(a, c, b, b, c, d); }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); g2.setIndex(I2);
      add(g2, M.ceil);
    }
    /* floor: a dark well with a grated walkway of cross bars on two rails */
    add(new THREE.PlaneGeometry(L, CW * 2).rotateX(-Math.PI / 2), M.floor, x0 - L / 2, FY + 0.002, 0);
    /* (repeated parts are separate meshes here and merged below, so the wireframe view draws each one where it is) */
    { const nb = Math.round(L / 0.09);
      for (let i = 0; i < nb; i++) add(new THREE.BoxGeometry(0.028, 0.02, CW * 1.5), M.grate, x0 - 0.05 - i * 0.09, FY + 0.03, 0);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(L, 0.04, 0.03), M.grate, x0 - L / 2, FY + 0.02, s * CW * 0.76); }
    /* ribs every 60 cm, as one instanced arch */
    { const curve = new THREE.CatmullRomCurve3(archPts(0.025).map(([z, y]) => new V3(0, y, z))), nr = Math.floor(L / 0.6);
      for (let i = 0; i < nr; i++) {
        add(new THREE.TubeGeometry(curve, 40, 0.024, 5, false), M.bronze, x0 - 0.3 - i * 0.6, 0, 0);
        /* a lamp between each pair of ribs, along the crown */
        add(new THREE.BoxGeometry(0.26, 0.02, 0.07), M.strip, x0 - 0.6 - i * 0.6 + 0.3, TOP - 0.03, 0);
      } }
    /* pipes along the upper walls, and a pair of lockers */
    for (const s of [-1, 1]) for (const [y, r, m] of [[WY - 0.05, 0.028, M.brass], [WY - 0.14, 0.02, M.gun]]) add(new THREE.CylinderGeometry(r, r, L, 8).rotateZ(Math.PI / 2), m, x0 - L / 2, y, s * (CW - 0.04));
    for (const [x, s] of [[x0 - 1.15, 1], [x0 - 2.35, -1]]) { add(new THREE.BoxGeometry(0.5, 0.62, 0.08), M.gun, x, -0.18, s * (CW - 0.04)); add(new THREE.BoxGeometry(0.03, 0.12, 0.012), M.brass, x + 0.18, -0.12, s * (CW - 0.085)); }
    /* the hold door at the far end: a red frame, a dark door, a lit window */
    const DOOR = { hz: 0.24, top: 0.5 };
    add(archWall(CW, FY, WY, TOP, CX1, 1, withHold ? DOOR : null), M.wall);
    for (const [w, h, y, z] of [[0.05, 1.14, -0.05, 0.26], [0.05, 1.14, -0.05, -0.26], [0.57, 0.05, 0.52, 0]]) add(new THREE.BoxGeometry(0.04, h, w === 0.57 ? w : 0.05), M.red, CX1 + 0.02, y, z);
    /* the hold door: on the hold side of the wall, sliding to starboard behind it */
    const hdoor = new THREE.Group(); hdoor.position.set(CX1 - 0.03, 0, 0); root.add(hdoor);
    add(new THREE.BoxGeometry(0.03, 1.13, 0.5), M.door, 0, -0.055, 0, hdoor);
    add(new THREE.PlaneGeometry(0.18, 0.18).rotateY(Math.PI / 2), M.port, 0.017, 0.2, 0, hdoor);
    add(new THREE.PlaneGeometry(0.18, 0.18).rotateY(-Math.PI / 2), M.port, -0.017, 0.2, 0, hdoor);
    add(new THREE.BoxGeometry(0.008, 0.04, 0.12), M.brass, 0.018, -0.1, -0.13, hdoor);
    add(new THREE.BoxGeometry(0.008, 0.04, 0.12), M.brass, -0.018, -0.1, -0.13, hdoor);

    /* ---------- the cargo hold ---------- */
    const hold = new THREE.Group(); hold.visible = false; root.add(hold);
    if (withHold) {
      const HX0 = -2.2, HL = CX1 - HX0, HW = 1.2, HWY = 0.55, HT = 1.15, h = (geo, mat, x, y, z) => add(geo, mat, x, y, z, hold);
      const harch = archPts(0, HW, FY, HWY, HT);
      h(archTunnel(harch, CX1, HL, 6), M.wall);
      h(archWall(HW, FY, HWY, HT, CX1, -1, DOOR), M.wall);
      h(archWall(HW, FY, HWY, HT, HX0, 1, null), M.wall);
      /* deck plates, seams and tie-down rails */
      h(new THREE.PlaneGeometry(HL, HW * 2).rotateX(-Math.PI / 2), M.deck, (CX1 + HX0) / 2, FY + 0.002, 0);
      for (let x = HX0 + 0.6; x < CX1; x += 0.6) h(new THREE.BoxGeometry(0.012, 0.004, HW * 2 - 0.1), M.floor, x, FY + 0.004, 0);
      for (const z of [-0.95, -0.45, 0.45, 0.95]) h(new THREE.BoxGeometry(HL - 0.1, 0.022, 0.045), M.grate, (CX1 + HX0) / 2, FY + 0.011, z);
      for (const z of [-0.95, 0.95]) for (let x = HX0 + 0.35; x < CX1 - 0.2; x += 0.55) h(new THREE.TorusGeometry(0.035, 0.008, 5, 12).rotateX(Math.PI / 2), M.brass, x, FY + 0.03, z);
      /* ribs, and lamps along the crown between them */
      { const curve = new THREE.CatmullRomCurve3(archPts(0.025, HW, FY, HWY, HT).map(([z, y]) => new V3(0, y, z)));
        for (let x = CX1 - 0.4; x > HX0 + 0.1; x -= 0.72) h(new THREE.TubeGeometry(curve, 44, 0.03, 5, false), M.bronze, x, 0, 0);
        for (const x of [CX1 - 0.76, CX1 - 1.48, CX1 - 2.2]) h(new THREE.BoxGeometry(0.4, 0.022, 0.08), M.strip, x, HT - 0.035, 0); }
      /* pipes high on both walls */
      for (const s of [-1, 1]) h(new THREE.CylinderGeometry(0.032, 0.032, HL, 8).rotateZ(Math.PI / 2), M.brass, (CX1 + HX0) / 2, HWY - 0.06, s * (HW - 0.05));
      /* the rear ramp door: framed in red, hazard stripes along its foot, two rams, status lamps and a little window on the day outside */
      { const xb = HX0 + 0.03;
        h(new THREE.BoxGeometry(0.05, 1.24, 1.3), M.ramp, xb, FY + 0.64, 0);
        for (const s of [-1, 1]) h(new THREE.BoxGeometry(0.06, 1.34, 0.07), M.red, xb + 0.02, FY + 0.67, s * 0.69);
        h(new THREE.BoxGeometry(0.06, 0.07, 1.45), M.red, xb + 0.02, FY + 1.33, 0);
        for (let i = 0; i < 8; i++) h(new THREE.BoxGeometry(0.012, 0.13, 0.1625), i % 2 ? M.gun : M.hazard, xb + 0.031, FY + 0.12, -0.65 + 0.08125 + i * 0.1625);
        for (let i = 0; i < 3; i++) h(new THREE.BoxGeometry(0.02, 0.025, 1.18), M.gun, xb + 0.03, FY + 0.42 + i * 0.3, 0);
        for (const s of [-1, 1]) { const ram = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(xb + 0.05, FY + 1.18, s * 0.5), new V3(xb + 0.35, FY + 1.32, s * 0.62), new V3(xb + 0.7, FY + 1.42, s * 0.74)]), 8, 0.03, 6, false); h(ram, M.brass, 0, 0, 0); }
        h(new THREE.CircleGeometry(0.075, 20).rotateY(Math.PI / 2), M.sky, xb + 0.028, FY + 0.88, 0.3);
        h(new THREE.TorusGeometry(0.085, 0.016, 6, 20).rotateY(Math.PI / 2), M.brass, xb + 0.03, FY + 0.88, 0.3);
        for (const s of [-1, 1]) { h(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 14).rotateZ(Math.PI / 2), M.brass, xb + 0.06, FY + 1.05, s * 0.92); h(new THREE.SphereGeometry(0.055, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), M.bulb, xb + 0.1, FY + 1.05, s * 0.92); }
        h(new THREE.BoxGeometry(0.02, 0.05, 0.05), M.warnR, xb + 0.06, FY + 1.43, -0.32); h(new THREE.BoxGeometry(0.02, 0.05, 0.05), M.green, xb + 0.06, FY + 1.43, -0.2); }
      /* the main load: crates on a pallet, under a net, strapped down; to starboard of the aisle */
      { const px = -0.8, pz = 0.44, pf = FY + 0.1;
        h(new THREE.BoxGeometry(1.06, 0.1, 0.82), M.pallet, px, FY + 0.05, pz);
        const crate = (w, hh, d, x, y, z, ry) => { const m = h(new THREE.BoxGeometry(w, hh, d), M.crate, x, y + hh / 2, z); m.rotation.y = ry || 0; return m; };
        crate(0.56, 0.5, 0.62, px - 0.22, pf, pz - 0.03, 0.03); crate(0.44, 0.42, 0.56, px + 0.29, pf, pz + 0.04, -0.06);
        crate(0.48, 0.36, 0.5, px - 0.2, pf + 0.5, pz, -0.08); crate(0.34, 0.28, 0.4, px + 0.27, pf + 0.42, pz + 0.02, 0.1);
        /* straps over the top and down the sides */
        for (const dx of [-0.3, 0.12]) { h(new THREE.BoxGeometry(0.05, 0.012, 0.66), M.strap, px + dx, pf + 0.87, pz); for (const s of [-1, 1]) h(new THREE.BoxGeometry(0.05, 0.95, 0.012), M.strap, px + dx, pf + 0.4, pz + s * 0.335); }
        /* the net: a loose box of mesh over the stack */
        const nw = 1.1, nh = 0.92, nd = 0.74, nx0 = px, ny = pf + nh / 2, nz = pz;
        h(new THREE.PlaneGeometry(nw, nd).rotateX(-Math.PI / 2), M.net, nx0, pf + nh, nz);
        for (const s of [-1, 1]) { h(new THREE.PlaneGeometry(nw, nh), M.net, nx0, ny, nz + s * nd / 2); h(new THREE.PlaneGeometry(nd, nh).rotateY(Math.PI / 2), M.net, nx0 + s * nw / 2, ny, nz); }
        M.net.map.repeat.set(7, 6); }
      /* water drums to port */
      for (const [x, z] of [[-0.42, -0.52], [-0.86, -0.56], [-0.64, -0.9], [-1.5, -0.7]]) {
        h(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 18), M.drum, x, FY + 0.28, z);
        for (const y of [0.12, 0.44]) h(new THREE.TorusGeometry(0.202, 0.012, 4, 18).rotateX(Math.PI / 2), M.drumRim, x, FY + y, z);
        h(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), M.drumRim, x + 0.08, FY + 0.565, z + 0.05);
      }
      /* jerrycans by the door, and a crate set aside */
      for (const [x, z, r] of [[0.42, -0.85, 0.1], [0.42, -0.6, -0.05]]) { const j = h(new THREE.BoxGeometry(0.34, 0.44, 0.17), M.jerry, x, FY + 0.22, z); j.rotation.y = r; }
      { const m = h(new THREE.BoxGeometry(0.42, 0.36, 0.42), M.crate, -1.75, FY + 0.18, 0.75); m.rotation.y = 0.35; }
      /* rolled tarps on a wall shelf to port, a coil of rope on a hook to starboard */
      h(new THREE.BoxGeometry(1.3, 0.03, 0.26), M.gun, -0.75, 0.12, -(HW - 0.14));
      for (const s of [-1, 1]) h(new THREE.BoxGeometry(0.03, 0.18, 0.24), M.gun, -0.75 + s * 0.55, 0.04, -(HW - 0.14));
      h(new THREE.CylinderGeometry(0.1, 0.1, 1.15, 14).rotateZ(Math.PI / 2), M.tarpA, -0.75, 0.235, -(HW - 0.16));
      h(new THREE.CylinderGeometry(0.085, 0.085, 1.0, 14).rotateZ(Math.PI / 2), M.tarpB, -0.72, 0.235, -(HW - 0.36));
      h(new THREE.TorusGeometry(0.15, 0.03, 6, 22), M.rope, 0.25, 0.12, HW - 0.12);
      h(new THREE.TorusGeometry(0.12, 0.028, 6, 20), M.rope, 0.25, 0.1, HW - 0.15);
      h(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6).rotateX(Math.PI / 2), M.brass, 0.25, 0.25, HW - 0.1);
      /* a cage lamp hanging over the aisle */
      { const lx = -0.15, ly = 0.78;
        h(new THREE.CylinderGeometry(0.008, 0.008, HT - ly - 0.1, 5), M.gun, lx, (HT + ly + 0.1) / 2, 0);
        h(new THREE.CylinderGeometry(0.05, 0.07, 0.05, 12), M.brass, lx, ly + 0.08, 0);
        h(new THREE.SphereGeometry(0.06, 14, 10), M.bulb, lx, ly, 0);
        for (const y of [0.0, -0.06]) h(new THREE.TorusGeometry(0.075, 0.006, 4, 16).rotateX(Math.PI / 2), M.brass, lx, ly + y, 0);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; h(new THREE.BoxGeometry(0.008, 0.16, 0.008), M.brass, lx + Math.cos(a) * 0.075, ly + 0.0, Math.sin(a) * 0.075); } }
      /* lockers by the door to starboard */
      h(new THREE.BoxGeometry(0.4, 0.8, 0.22), M.gun, 0.4, FY + 0.4, HW - 0.2); h(new THREE.BoxGeometry(0.012, 0.75, 0.005), M.floor, 0.4, FY + 0.4, HW - 0.088);
    }

    /* ---------- fewer draw calls: everything fixed to the bulkhead or the corridor is merged, one mesh per material ---------- */
    const merge = (grp) => { const groups = new Map();
      for (const m of grp.children.slice()) { if (!m.isMesh) continue; if (!groups.has(m.material)) groups.set(m.material, []); groups.get(m.material).push(m); }
      for (const [mat, list] of groups) {
        if (list.length < 2) continue;
        const withUV = list.every((m) => m.geometry.attributes.uv), P = [], N = [], UV = [], I = [];
        for (const m of list) {
          m.updateMatrix(); const g = m.geometry.applyMatrix4(m.matrix), pos = g.attributes.position.array, nor = g.attributes.normal.array, base = P.length / 3;
          for (let i = 0; i < pos.length; i++) { P.push(pos[i]); N.push(nor[i]); }
          if (withUV) { const uv = g.attributes.uv.array; for (let i = 0; i < uv.length; i++) UV.push(uv[i]); }
          const idx = g.index ? g.index.array : null, n = pos.length / 3;
          if (idx) for (let i = 0; i < idx.length; i++) I.push(idx[i] + base); else for (let i = 0; i < n; i++) I.push(i + base);
          grp.remove(m); g.dispose();
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        if (withUV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
        g.setIndex(I);
        const mm = new THREE.Mesh(g, mat); mm.receiveShadow = true; grp.add(mm);
      } };
    merge(root); merge(hold);
    /* the render modes and part picking see every remaining mesh, the hatch's and the hold's included */
    root.traverse((m) => { if (m.isMesh) reg(m, m.material); });

    /* ---------- open and shut, and the lights ---------- */
    const spillAt = (x, y) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(64, 0, 4, 64, 0, 120);
      gr.addColorStop(0, 'rgba(255, 196, 120, 1)'); gr.addColorStop(0.45, 'rgba(255, 170, 90, 0.4)'); gr.addColorStop(1, 'rgba(255, 150, 70, 0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7).rotateX(-Math.PI / 2).rotateY(Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: SW.C.srgb(new THREE.CanvasTexture(c)), color: 0xffc890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
      m.position.set(x, y, 0); m.renderOrder = 1; root.add(m); return m;
    };
    const spill = spillAt(BX + 0.35, FY + 0.012), spill2 = withHold ? spillAt(CX1 + 0.36, FY + 0.05) : null;
    let ang = 0, want = 0, wasWant = null, hd = 0, hdWant = 0;
    const OPEN = -1.62;
    function update(u) {
      want = u.open ? OPEN : 0;
      if (wasWant !== null && want !== wasWant && !u.instant && SW.sfx && SW.sfx.hatch) SW.sfx.hatch(!!u.open);
      wasWant = want;
      ang = u.instant ? want : ang + (want - ang) * (1 - Math.exp(-(u.dt || 0) * 2.4));
      hinge.rotation.y = ang;
      const night = SW.clamp(u.night || 0, 0, 1), k = (u.hdr ? 1.6 : 1) * (SW.tune ? SW.tune.interior : 1);
      for (const L of lit) L.m.color.copy(L.c).multiplyScalar((L.day + (L.night - L.day) * night) * k);
      /* the corridor's own glow on its walls */
      /* night exposure is high, so the walls' own glow stays modest */
      const tk = SW.tune ? SW.tune.interior : 1;
      M.wall.emissiveIntensity = (0.12 + 0.06 * night) * (u.hdr ? 1.3 : 1) * tk; M.ceil.emissiveIntensity = (0.2 + 0.1 * night) * (u.hdr ? 1.3 : 1) * tk;
      /* light from the corridor spills onto the cockpit floor through the open hatch */
      const op = SW.clamp(ang / OPEN, 0, 1); spill.visible = op > 0.02; spill.material.opacity = op * (0.55 + 0.35 * night);
      /* once the hatch is most of the way open, the hold door slides aside; it shuts first when the hatch closes */
      if (withHold) {
        const hw = u.open && op > 0.7 ? 1 : 0;
        if (hw !== hdWant) { if (hw && !u.instant && SW.sfx && SW.sfx.slide) SW.sfx.slide(); hdWant = hw; }
        hd = u.instant ? hw : hd + (hw - hd) * (1 - Math.exp(-(u.dt || 0) * (hw ? 1.8 : 3.2)));
        hdoor.position.z = hd * 0.52; hold.visible = hd > 0.003;
        spill2.visible = hd > 0.02; spill2.material.opacity = hd * (0.5 + 0.35 * night);
        M.deck.emissiveIntensity = (0.07 + 0.05 * night) * (u.hdr ? 1.3 : 1) * tk; M.ramp.emissiveIntensity = (0.16 + 0.08 * night) * (u.hdr ? 1.3 : 1) * tk;
      }
    }
    update({ open: !!o.open, instant: true, night: 0 });
    return { group: root, update, open: () => ang < OPEN * 0.5, holdOpen: () => hd > 0.5 };
  };
})();
