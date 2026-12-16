/* crew.js: the cockpit and the two people in it, at the same scale as the ground crew.
   fit: a floor under the glass, seat cushions, a tilted instrument panel with a glare shield, a centre pedestal
   with throttles, and a control yoke for each seat.
   crew: two pilots strapped in, with flight helmets (visor, brow housing, stripe, ear cups, oxygen mask and hose),
   harness and chest pack, jointed arms on the controls and legs to the floor. Their heads can be turned.
   The four round gauges have lit dials and needles that follow the flight (speed, altitude, thrust, engine heat),
   two lamps on the glare shield blink, and the pilots glance at the camera, the wingman or whatever look() is given.
   Everything is in ship coordinates: +x forward, +y up, seats at z = -0.45 and +0.45. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  /* four dials on one canvas: speed, altitude, thrust and engine heat, cream on black with a red arc where it matters */
  let dialTex = null;
  function dialTexture() {
    if (dialTex) return dialTex;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const labels = [['KM/H', '0', '200'], ['ALT M', '0', '12'], ['THR %', '0', '100'], ['HEAT', 'C', 'H']];
    labels.forEach(([lab, lo, hi], k) => {
      const cx = (k % 2) * 128 + 64, cy = (k < 2 ? 0 : 128) + 64;
      g.fillStyle = '#121416'; g.beginPath(); g.arc(cx, cy, 64, 0, 7); g.fill();
      g.strokeStyle = '#E9E0C8'; g.lineCap = 'butt';
      for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 - 2.36 + (i / 20) * 4.71, big = i % 5 === 0, r0 = big ? 42 : 49; g.lineWidth = big ? 3.5 : 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * 57, cy + Math.sin(a) * 57); g.stroke(); }
      if (k >= 2) { g.strokeStyle = '#D44A3A'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 53, -Math.PI / 2 + 2.36 - 0.9, -Math.PI / 2 + 2.36); g.stroke(); }
      g.fillStyle = '#E9E0C8'; g.textAlign = 'center'; g.font = 'bold 15px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(lab, cx, cy + 34);
      g.font = '13px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(lo, cx - 30, cy + 22); g.fillText(hi, cx + 30, cy + 22);
    });
    dialTex = SW.C.srgb(new THREE.CanvasTexture(c)); dialTex.anisotropy = 4; return dialTex;
  }
  SW.buildCrew = function (o) {
    o = o || {};
    const reg = o.reg || (() => {}), C = Object.assign({ suit: '#2E4A57', vest: '#1F2B33', helmet: '#ECE4D0', stripe: '#D44A3A', glove: '#1E1F22' }, o.colors || {});
    const std = (hex, rough, metal, side) => { const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, metalness: metal || 0, side: side || THREE.FrontSide }); m.onBeforeCompile = SW.fogUniforms; return m; };
    const M = { suit: std(C.suit, 0.85), vest: std(C.vest, 0.8), helmet: std(C.helmet, 0.78, 0), stripe: std(C.stripe, 0.7), visor: std('#3A2A12', 0.55, 0.35), mask: std('#2A2B2E', 0.6), glove: std(C.glove, 0.7), boot: std('#1B1C1F', 0.75),
      metal: std('#3A3632', 0.45, 0.8), brass: std('#A07C42', 0.4, 0.85), pad: std('#6E3328', 0.9), panel: std('#1D1F22', 0.7, 0.2), floor: std('#2B2925', 0.85, 0.3), strap: std('#C9BFA6', 0.8) };
    /* matt enough that the sun cannot put a blooming hot spot on a helmet */
    M.helmet.envMapIntensity = 0.5; M.visor.envMapIntensity = 0.7;
    const fit = new THREE.Group(), crew = new THREE.Group(), Y = new V3(0, 1, 0), d = new V3();
    const put = (grp, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; grp.add(m); reg(m, mat); return m; };
    const cap = (r, l) => (THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(r, l, 4, 10) : new THREE.CylinderGeometry(r, r, l + 2 * r, 10));
    /* a rounded limb between two points */
    const seg = (grp, a, b, r, mat) => { d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = d.length(), m = put(grp, cap(r, Math.max(0.01, len)), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(Y, d.normalize()); return m; };

    /* ---------- the cockpit itself ---------- */
    put(fit, new THREE.CylinderGeometry(0.98, 0.98, 0.04, 28, 1, false, 0, Math.PI), M.floor, 4.72, -0.62, 0);
    for (const z of [-0.45, 0.45]) {
      put(fit, new THREE.BoxGeometry(0.44, 0.08, 0.46), M.pad, 5.25, -0.28, z); put(fit, new THREE.BoxGeometry(0.06, 0.62, 0.42), M.pad, 5.05, 0.05, z).rotation.z = 0.06;
      for (const s of [-1, 1]) put(fit, new THREE.BoxGeometry(0.36, 0.1, 0.05), M.metal, 5.2, -0.2, z + s * 0.25);
      /* yoke: a column up from the floor and an open wheel */
      seg(fit, [5.54, -0.6, z], [5.47, -0.02, z], 0.018, M.metal);
      put(fit, new THREE.TorusGeometry(0.11, 0.017, 6, 18, Math.PI * 1.3).rotateZ(-Math.PI / 2 - Math.PI * 0.65).rotateY(Math.PI / 2), M.panel, 5.46, 0.0, z);
      put(fit, new THREE.BoxGeometry(0.03, 0.05, 0.1), M.metal, 5.465, -0.03, z);
      /* foot rests */
      put(fit, new THREE.BoxGeometry(0.2, 0.03, 0.34), M.metal, 5.52, -0.585, z).rotation.z = 0.25;
    }
    /* instrument panel, leaning away from the crew, with a glare shield over it */
    const needles = [], lamps = [];
    const dialMat = new THREE.MeshBasicMaterial({ map: dialTexture(), toneMapped: false }), needleMat = new THREE.MeshBasicMaterial({ color: SW.col('#F2A33A'), toneMapped: false });
    { const p = new THREE.Group(); p.position.set(5.6, -0.17, 0); p.rotation.z = -0.5; fit.add(p);
      put(p, new THREE.BoxGeometry(0.07, 0.2, 1.3), M.panel, 0, 0, 0); put(p, new THREE.BoxGeometry(0.15, 0.025, 1.34), M.panel, -0.045, 0.11, 0);
      [-0.5, -0.3, 0.3, 0.5].forEach((z, k) => {
        put(p, new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14).rotateZ(Math.PI / 2), M.brass, -0.04, 0.03, z * 1.16); put(p, new THREE.CylinderGeometry(0.036, 0.036, 0.022, 14).rotateZ(Math.PI / 2), M.floor, -0.042, 0.03, z * 1.16);
        /* a lit dial from a 2 x 2 atlas, and a needle on a pivot at its centre */
        const dg = new THREE.CircleGeometry(0.034, 24), uv = dg.attributes.uv;
        if (uv) { for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5 + (k % 2) * 0.5, uv.getY(i) * 0.5 + (k < 2 ? 0.5 : 0)); uv.needsUpdate = true; }
        dg.rotateY(-Math.PI / 2); put(p, dg, dialMat, -0.0535, 0.03, z * 1.16);
        const piv = new THREE.Group(); piv.position.set(-0.056, 0.03, z * 1.16); p.add(piv);
        put(piv, new THREE.BoxGeometry(0.003, 0.03, 0.004).translate(0, 0.011, 0), needleMat, 0, 0, 0); put(piv, new THREE.CylinderGeometry(0.005, 0.005, 0.004, 8).rotateZ(Math.PI / 2), M.metal, -0.001, 0, 0);
        needles.push(piv);
      });
      /* two lamps on the lip of the glare shield: a steady green and an amber that blinks */
      for (const [z, hex] of [[-0.12, '#5DCAA5'], [0.12, '#EF9F27']]) { const m = new THREE.MeshBasicMaterial({ color: SW.col(hex), toneMapped: false }); put(p, new THREE.BoxGeometry(0.006, 0.012, 0.03), m, -0.121, 0.11, z); lamps.push({ m, c: SW.col(hex) }); } }
    /* centre pedestal with a pair of throttles */
    put(fit, new THREE.BoxGeometry(0.46, 0.3, 0.2), M.panel, 5.36, -0.42, 0); put(fit, new THREE.BoxGeometry(0.4, 0.02, 0.16), M.metal, 5.36, -0.265, 0);
    for (const z of [-0.045, 0.045]) { seg(fit, [5.36, -0.27, z], [5.41, -0.13, z], 0.012, M.metal); put(fit, new THREE.SphereGeometry(0.028, 10, 8), M.stripe, 5.41, -0.12, z); }

    /* ---------- one pilot; s is +1 for the seat at +z, inboard is towards z = 0 ---------- */
    const heads = [];
    function pilot(z, hands) {
      const g = new THREE.Group(); crew.add(g);
      const P = (x, y, dz) => [x, y, z + dz], inb = z > 0 ? -1 : 1;
      /* hips and a torso that tapers to the waist, leaning back into the seat */
      const hips = put(g, new THREE.SphereGeometry(0.15, 14, 10), M.suit, 5.15, -0.16, z); hips.scale.set(1, 0.75, 1.15);
      const torso = put(g, new THREE.CylinderGeometry(0.165, 0.135, 0.42, 14), M.suit, 5.135, 0.06, z); torso.scale.set(0.74, 1, 1.02); torso.rotation.z = 0.07;
      seg(g, P(5.115, 0.265, -0.13), P(5.115, 0.265, 0.13), 0.078, M.suit);
      /* vest, harness straps to a central buckle, lap belt, chest pack */
      const vest = put(g, new THREE.CylinderGeometry(0.172, 0.15, 0.27, 14), M.vest, 5.14, 0.12, z); vest.scale.set(0.76, 1, 1.03); vest.rotation.z = 0.07;
      for (const s of [-1, 1]) { const st = put(g, new THREE.BoxGeometry(0.02, 0.36, 0.045), M.strap, 5.255, 0.11, z + s * 0.065); st.rotation.x = s * 0.2; st.rotation.z = 0.1; }
      put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10).rotateZ(Math.PI / 2), M.brass, 5.268, -0.04, z); put(g, new THREE.BoxGeometry(0.03, 0.04, 0.36), M.strap, 5.25, -0.1, z);
      put(g, new THREE.BoxGeometry(0.05, 0.1, 0.12), M.mask, 5.275, 0.13, z + inb * 0.02);
      put(g, new THREE.BoxGeometry(0.012, 0.07, 0.07), M.stripe, 5.118, 0.2, z - inb * 0.212);
      put(g, new THREE.CylinderGeometry(0.05, 0.058, 0.08, 10), M.suit, 5.125, 0.345, z); put(g, new THREE.TorusGeometry(0.066, 0.016, 6, 14).rotateX(Math.PI / 2), M.vest, 5.125, 0.325, z);
      /* legs: thigh along the seat, shin down to the foot rest, boot */
      for (const s of [-1, 1]) {
        const dz = s * 0.1; seg(g, P(5.18, -0.19, dz * 0.9), P(5.5, -0.13, dz * 1.15), 0.072, M.suit); seg(g, P(5.5, -0.13, dz * 1.15), P(5.5, -0.5, dz * 1.15), 0.058, M.suit);
        put(g, new THREE.SphereGeometry(0.066, 10, 8), M.vest, 5.5, -0.13, z + dz * 1.15); put(g, new THREE.BoxGeometry(0.2, 0.085, 0.1), M.boot, 5.53, -0.545, z + dz * 1.15).rotation.z = 0.25; put(g, new THREE.BoxGeometry(0.1, 0.12, 0.1), M.boot, 5.49, -0.49, z + dz * 1.15);
      }
      /* arms: shoulder, elbow, glove. hands[k] is where each hand rests, outboard first */
      [-inb, inb].forEach((s, k) => {
        const sh = P(5.115, 0.25, s * 0.205), h = hands[k], el = [(sh[0] + h[0]) / 2 - 0.02, Math.min(sh[1], h[1]) - 0.08, (sh[2] + h[2]) / 2 + s * 0.07];
        seg(g, sh, el, 0.055, M.suit); seg(g, el, h, 0.045, M.suit); put(g, new THREE.SphereGeometry(0.048, 10, 8), M.glove, h[0], h[1], h[2]); put(g, new THREE.CylinderGeometry(0.047, 0.05, 0.04, 10), M.strap, (el[0] + h[0] * 3) / 4, (el[1] + h[1] * 3) / 4, (el[2] + h[2] * 3) / 4);
      });
      /* helmet on its own pivot at the neck, so the head can turn */
      const H = new THREE.Group(); H.position.set(5.155, 0.36, z); g.add(H); heads.push(H);
      const shell = put(H, new THREE.SphereGeometry(0.125, 20, 14), M.helmet, 0, 0.115, 0); shell.scale.set(1.06, 1, 0.96);
      put(H, new THREE.SphereGeometry(0.129, 20, 12, Math.PI * 0.6, Math.PI * 0.8, Math.PI * 0.33, Math.PI * 0.27), M.visor, 0.006, 0.115, 0);
      put(H, new THREE.BoxGeometry(0.06, 0.035, 0.2), M.helmet, 0.1, 0.19, 0).rotation.z = -0.35;
      put(H, new THREE.TorusGeometry(0.129, 0.012, 5, 16, Math.PI * 0.86).rotateZ(Math.PI * 0.2), M.stripe, 0.004, 0.115, 0);
      for (const s of [-1, 1]) put(H, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12).rotateX(Math.PI / 2), M.mask, 0.0, 0.1, s * 0.118);
      put(H, new THREE.BoxGeometry(0.075, 0.085, 0.1), M.mask, 0.108, 0.055, 0); put(H, new THREE.CylinderGeometry(0.028, 0.034, 0.05, 10).rotateZ(Math.PI / 2), M.metal, 0.15, 0.045, 0);
      for (const s of [-1, 1]) put(H, new THREE.BoxGeometry(0.1, 0.014, 0.012), M.strap, 0.06, 0.07, s * 0.095);
      seg(H, [0.12, 0.02, 0], [0.135, -0.2, inb * 0.02], 0.017, M.mask);
      return g;
    }
    /* the pilot at +z flies with both hands; the one at -z has an inboard hand on the throttles */
    pilot(0.45, [[5.45, 0.03, 0.555], [5.45, 0.03, 0.345]]);
    /* a kneeboard checklist on the first pilot's outboard thigh; now and then a page flips and the pilot glances down at it */
    const KB = new V3(5.32, -0.04, 0.565), page = new THREE.Group();
    { const kb = put(crew.children[0], new THREE.BoxGeometry(0.19, 0.012, 0.14), M.boot, KB.x, KB.y, KB.z); kb.rotation.z = 0.18;
      const sheet = std('#EFE4CC', 0.9, 0, THREE.DoubleSide), ink = std('#3A3632', 0.9, 0, THREE.DoubleSide);
      put(crew.children[0], new THREE.BoxGeometry(0.17, 0.002, 0.12), sheet, KB.x, KB.y + 0.008, KB.z).rotation.z = 0.18;
      page.position.set(KB.x + 0.085, KB.y + 0.016 + 0.015, KB.z); page.rotation.z = 0.18; crew.children[0].add(page);
      put(page, new THREE.PlaneGeometry(0.165, 0.115).rotateX(-Math.PI / 2).translate(-0.0825, 0, 0), sheet, 0, 0, 0);
      for (let i = 0; i < 4; i++) put(page, new THREE.PlaneGeometry(0.09 - i * 0.012, 0.006).rotateX(-Math.PI / 2).translate(-0.06, 0.001, -0.035 + i * 0.022), ink, 0, 0, 0); }
    pilot(-0.45, [[5.45, 0.03, -0.555], [5.41, -0.1, -0.06]]);

    /* heads look about, each to its own slow rhythm; given something to look at (api.look, a point in ship space)
       they turn to it, the second pilot a beat later than the first */
    const api = { fit, crew, heads, look: null };
    let lastT = null;
    api.update = (t, still) => {
      const dt = lastT === null ? 0 : SW.clamp(t - lastT, 0, 0.1); lastT = t;
      /* the page turns over during the glance, forward one time and back the next */
      { const n = Math.floor(t / 23), f = SW.smooth(1.2, 2.0, t % 23); page.rotation.x = 0; page.rotation.z = 0.18 - Math.PI * (n % 2 ? 1 - f : f) * 0.97; }
      heads.forEach((H, i) => {
        if (still) { H.rotation.set(0, 0, 0); return; }
        const cyc = t % 23, chk = i === 0 && cyc > 0.3 && cyc < 3.2;
        const p = i * 2.3, iy = Math.sin(t * 0.37 + p) * 0.32 + Math.sin(t * 0.83 + p * 2) * 0.1 + (i ? 0.12 : -0.12), iz = Math.sin(t * 0.29 + p) * 0.05, L = api.look || (chk ? KB : null), u = H.userData;
        u.k = u.k || 0; u.wait = u.wait || 0;
        if (L) { u.wait += dt; const dx = L.x - H.position.x, dy = L.y - H.position.y - 0.1, dz = L.z - H.position.z;
          u.ly = SW.clamp(Math.atan2(-dz, dx), -1.25, 1.25); u.lz = SW.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.35, 0.35); }
        else u.wait = 0;
        const want = L && u.wait > i * 0.35 ? 1 : 0; u.k += (want - u.k) * (1 - Math.exp(-dt * (want ? 5 : 3)));
        H.rotation.y = iy + ((u.ly || 0) - iy) * u.k; H.rotation.z = iz + ((u.lz || 0) - iz) * u.k;
      });
    };
    /* u: spd, alt, thr, heat (0..1 each), t, night, hdr. Needles swing over 270 degrees with a little lag and shiver */
    const ang = [0, 0, 0, 0];
    api.instruments = (u) => {
      const v = [u.spd, u.alt, u.thr, u.heat], dt = u.dt || 0.016;
      needles.forEach((n, i) => { const tgt = -2.36 + SW.clamp(v[i], 0, 1) * 4.71 + (i === 2 ? Math.sin(u.t * 23 + i) * 0.015 * u.thr : 0); ang[i] += (tgt - ang[i]) * (1 - Math.exp(-dt * (i === 3 ? 0.6 : 4))); n.rotation.x = ang[i]; });
      const lit = SW.lerp(0.5, 1, u.night) * (u.hdr ? 1.4 : 1);
      dialMat.color.setScalar(lit * 0.9); needleMat.color.set(0xF2A33A).multiplyScalar(lit * 1.2);
      /* the amber lamp blinks twice every four seconds; brighter at night */
      const ph = u.t % 4, on = ph < 0.18 || (ph > 0.36 && ph < 0.54);
      lamps[0].m.color.copy(lamps[0].c).multiplyScalar(lit * 1.3); lamps[1].m.color.copy(lamps[1].c).multiplyScalar(on ? lit * 2.2 : lit * 0.15);
    };
    return api;
  };
})();
