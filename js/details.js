/* details.js: livery decals drawn in code, a two-person crew in the cockpit, and a dorsal sensor mast
   with a turning scanner and pennants that flutter faster with speed */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;

  /* ---------- decals: canvas textures on thin planes laid on flat painted faces ---------- */
  function decalCanvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), tex = SW.C.srgb(new THREE.CanvasTexture(c));
    tex.anisotropy = 8;
    const paint = (face) => {
      g.clearRect(0, 0, w, h); draw(g, w, h, face);
      /* wear: knock small chips out of the print, more toward the edges */
      const R = SW.rng(w * 7 + h); g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 520; i++) {
        const x = R() * w, y = R() * h, edge = Math.min(x, w - x, y, h - y) / Math.min(w, h), r = R() * (edge < 0.1 ? 3.2 : 1.6);
        g.globalAlpha = 0.35 + R() * 0.65; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; tex.needsUpdate = true;
    };
    return { tex, paint };
  }
  let INK = '#26221E'; const AMBER = '#E2B23C', CORAL = '#D44A3A', CREAM = '#EFE4CC';
  function hazard(g, x, y, w, h) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = AMBER; g.fillRect(x, y, w, h); g.fillStyle = INK;
    for (let i = -h; i < w + h; i += h * 0.7) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h * 0.35, y + h); g.lineTo(x + i + h * 0.35 + h, y); g.lineTo(x + i + h, y); g.fill(); }
    g.restore();
  }
  /* the Saltwind mark: an invented emblem, a ring round three dune lines and a small star */
  function emblem(g, cx, cy, r, ink, accent) {
    g.save(); g.lineWidth = r * 0.12; g.strokeStyle = ink; g.beginPath(); g.arc(cx, cy, r * 0.9, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.9, 0, Math.PI * 2); g.clip();
    g.lineWidth = r * 0.1;
    for (let k = 0; k < 3; k++) {
      const yy = cy + r * (0.05 + k * 0.28);
      g.beginPath(); g.moveTo(cx - r, yy);
      g.bezierCurveTo(cx - r * 0.45, yy - r * 0.35, cx - r * 0.1, yy - r * 0.32, cx + r * 0.2, yy - r * 0.05);
      g.bezierCurveTo(cx + r * 0.45, yy + r * 0.15, cx + r * 0.7, yy - r * 0.1, cx + r, yy - r * 0.25);
      g.strokeStyle = k === 0 ? accent : ink; g.stroke();
    }
    g.fillStyle = accent; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.09 : r * 0.22; g.lineTo(cx + r * 0.35 + Math.cos(a) * rr, cy - r * 0.42 + Math.sin(a) * rr); }
    g.fill(); g.restore();
  }

  SW.buildDetails = function (ship, o) {
    const D = { meshes: [], decals: [], update: null };
    const decalMat = (tex) => {
      const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      m.onBeforeCompile = SW.fogUniforms; return m;
    };
    const font = (px) => px + 'px Anton, Impact, "Arial Narrow", sans-serif';

    /* sponson livery: hazard ends, hull number, line name and the mark (symmetric, so it reads on both sides) */
    const sp = decalCanvas(1024, 170, (g, w, h) => {
      hazard(g, 0, 18, 92, h - 36); hazard(g, w - 92, 18, 92, h - 36);
      g.fillStyle = INK; g.font = font(112); g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillText('SK-07', 150, h * 0.54);
      const tw = g.measureText('SK-07').width;
      g.fillStyle = CORAL; g.fillRect(170 + tw, 40, 6, h - 80);
      g.fillStyle = INK; g.font = '600 30px "Barlow Condensed", "Arial Narrow", sans-serif';
      g.fillText('SALTWIND EXPEDITIONS', 196 + tw, h * 0.38); g.globalAlpha = 0.7; g.fillStyle = INK; g.fillText('DUNE SKIFF  /  LIGHT HAULER', 196 + tw, h * 0.66); g.globalAlpha = 1;
      emblem(g, w - 170, h / 2, 56, INK, CORAL);
    });
    /* wing mark, cream on the red wing paint */
    const wm = decalCanvas(256, 256, (g, w) => { emblem(g, w / 2, w / 2, w * 0.42, CREAM, AMBER); });
    const repaint = () => { sp.paint(); wm.paint(); };
    /* light ink for dark liveries */
    D.setInk = (light) => { const n = light ? CREAM : '#26221E'; if (n !== INK) { INK = n; repaint(); } };
    repaint();
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('400 112px Anton'), document.fonts.load('600 30px "Barlow Condensed"')]).then(repaint).catch(() => {});

    const spMat = decalMat(sp.tex), wmMat = decalMat(wm.tex);
    for (const s of [1, -1]) {
      const g = new THREE.PlaneGeometry(4.1, 0.68);
      if (s < 0) g.rotateY(Math.PI);
      const m = new THREE.Mesh(g, spMat); m.position.set(-2.3, -0.44, s * 3.566); m.renderOrder = 1; ship.add(m); D.decals.push(m);
    }
    for (const [wing, out] of [[o.wingL, 1], [o.wingR, -1]]) {
      for (const f of [1, -1]) {
        const g = new THREE.PlaneGeometry(0.56, 0.56);
        if (f < 0) g.rotateY(Math.PI);
        const m = new THREE.Mesh(g, wmMat); m.position.set(-2.36, 5.36, f * 0.061); m.renderOrder = 1; wing.add(m); D.decals.push(m);
      }
    }

    /* ---------- crew: two seated pilots facing forward ---------- */
    const std = (hex, rough, metal) => new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: rough, metalness: metal || 0 });
    /* built in crew.js: cockpit fittings and two pilots, registered here so render modes and part picking see them */
    const cockpit = SW.buildCrew ? SW.buildCrew({ reg: (m, mat) => { m.userData.mat = mat; m.userData.part = 'canopy'; D.meshes.push(m); } }) : null;
    if (cockpit) { ship.add(cockpit.fit, cockpit.crew); D.cockpit = cockpit; }
    /* refit pilots: Ship 05's rangers take the two seats (the crew figures stay for their yokes and panel) */
    D.rangers = [];
    { const CF = SW.skCfg ? SW.skCfg() : { pilot: 0 };
      if (CF.pilot && cockpit && SW.build05) for (const z of [0.45, -0.45]) {
        /* the skiff's own colours on the first two: teal flight suit, cream helmet; the night ranger keeps its charcoal */
        const RC = CF.pilot < 3 ? { '#3B3F45': '#2E4A57', '#33373C': '#28414D', '#E5A914': '#E4DAC2', '#4B5240': '#6B5A44', '#3C4234': '#57493A' } : {};
        let r = null; try { r = SW.build05({ rangerOnly: CF.pilot, rangerColors: RC }); } catch (e) { r = null; }
        if (!r) continue;
        r.group.position.set(5.12, -0.4, z); r.group.traverse((m) => { if (m.isMesh) { m.userData.mat = m.material; m.userData.part = 'canopy'; D.meshes.push(m); } });
        ship.add(r.group); D.rangers.push(r); }
      if (D.rangers.length) for (const p of cockpit.crew.children) if (p instanceof THREE.Group) p.visible = false; }

    /* ---------- dorsal sensor mast ---------- */
    const mast = new THREE.Group(); mast.position.set(-4.2, 0, 0); ship.add(mast);
    const metal = std('#3A3632', 0.45, 0.8), brass = std('#A07C42', 0.4, 0.85);
    const madd = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.userData.mat = mat; mast.add(m); D.meshes.push(m); return m; };
    madd(new THREE.CylinderGeometry(0.035, 0.05, 1.2, 10), metal, 0, 2.45, 0);
    madd(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6).rotateX(Math.PI / 2), brass, 0, 2.75, 0);
    const scanner = new THREE.Group(); scanner.position.set(0, 3.07, 0); mast.add(scanner);
    for (const [geo, mat, x, y] of [[new THREE.BoxGeometry(0.72, 0.05, 0.08), metal, 0, 0], [new THREE.CylinderGeometry(0.11, 0.02, 0.08, 16).rotateZ(Math.PI / 2), brass, 0.34, 0.03], [new THREE.SphereGeometry(0.03, 8, 6), brass, 0, 0.05]]) {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); m.castShadow = true; m.userData.mat = mat; scanner.add(m); D.meshes.push(m);
    }
    /* pennants: a vertex wave that runs down the cloth, stronger toward the free end */
    const flagU = { uT: { value: 0 }, uAmp: { value: 0.04 }, uSpd: { value: 6 } };
    const flagMat = (hex) => {
      const m = new THREE.MeshStandardMaterial({ color: SW.col(hex), roughness: 0.85, side: THREE.DoubleSide });
      m.onBeforeCompile = function (sh) {
        Object.assign(sh.uniforms, flagU); SW.fogUniforms(sh);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uAmp, uSpd;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float fu = clamp(-position.x/0.72, 0.0, 1.0);
            transformed.z += sin(fu*9.0 - uT*uSpd)*uAmp*fu + sin(fu*17.0 - uT*uSpd*1.7)*uAmp*0.35*fu;
            transformed.y -= fu*fu*0.05*(1.0 - clamp(uAmp*10.0 - 0.4, 0.0, 1.0));`);
      };
      m.customProgramCacheKey = () => 'swflag';
      return m;
    };
    [['#D44A3A', 2.83], ['#EFE4CC', 2.62]].forEach(([hex, y], i) => {
      const g = new THREE.PlaneGeometry(0.72, 0.15 - i * 0.03, 18, 2).translate(-0.36, 0, 0);
      const m = madd(g, flagMat(hex), -0.04, y, 0); m.castShadow = false;
    });

    /* pitot tubes under the nose and blade antennas off the spine and on the belly */
    { const hb = new THREE.Group(); ship.add(hb); const rad = (d) => (d * Math.PI) / 180, pt = (x, th, off) => SW.hull.pt(x, th, off, new THREE.Vector3(), new THREE.Vector3());
      const hadd = (geo, mat, p, rz) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); if (rz) m.rotation.z = rz; m.castShadow = true; m.userData.mat = mat; m.userData.part = 'hull'; hb.add(m); D.meshes.push(m); return m; };
      for (const s of [-1, 1]) { const th = s > 0 ? rad(-30) : Math.PI - rad(-30), p = pt(3.85, th, 0.2);
        hadd(new THREE.BoxGeometry(0.16, 0.06, 0.06), metal, p); hadd(new THREE.CylinderGeometry(0.012, 0.016, 0.6, 8).rotateZ(-Math.PI / 2), brass, p.clone().add(new THREE.Vector3(0.36, 0, 0)));
        const q = pt(2.4, s > 0 ? rad(68) : Math.PI - rad(68), 0.16); hadd(new THREE.BoxGeometry(0.3, 0.24, 0.02).translate(0, 0.12, 0), metal, q, 0.32);
        const r = pt(-3.4, s > 0 ? rad(12) : Math.PI - rad(12), 0.22); hadd(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 6).translate(0, 0.35, 0), metal, r, 0.5).rotation.x = s * 0.3; }
      hadd(new THREE.BoxGeometry(0.26, 0.2, 0.02).translate(0, -0.1, 0), metal, pt(1.0, -Math.PI / 2, 0.14), -0.3); }

    const baseY = mast.position.y;
    D.update = function (t, speed, ex, reduce) {
      if (cockpit) cockpit.update(t, reduce);
      /* the rangers look about, each on their own rhythm */
      D.rangers.forEach((r, i) => { if (!r.head) return; r.head.rotation.y = reduce ? 0 : Math.sin(t * 0.37 + i * 1.7) * 0.3 + Math.sin(t * 0.11 + i) * 0.16; r.head.rotation.z = reduce ? 0 : Math.sin(t * 0.23 + i) * 0.05; });
      scanner.rotation.y = reduce ? 0.6 : t * 1.4;
      flagU.uT.value = reduce ? 0 : t; flagU.uSpd.value = 6 + speed * 0.35; flagU.uAmp.value = reduce ? 0.02 : 0.035 + Math.min(1, speed / 46) * 0.06;
      mast.position.y = baseY + ex * 1.35;
      for (const d of D.decals) d.visible = D.decalsOn !== false;
    };
    return D;
  };
})();
