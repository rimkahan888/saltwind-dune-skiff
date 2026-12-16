/* hangar.js: an arched metal hangar on the port side of the landing platform, joined to it by a short apron.
   Open front, a sign over the door, work lights, a service tug and crates inside, and a windsock outside. */
(function () {
  const SW = window.SW;
  SW.buildHangar = function (o) {
    /* everything goes in one group, so the whole hangar can be hidden for the clean side-on view */
    const root = new THREE.Group(); o.root.add(root);
    const H = o.H, R = o.R, std = o.std;
    const add = (geo, mat, x, y, z, parent) => o.add(geo, mat, x, y, z, parent || root), glow = (hex, x, y, z, parent) => o.glow(hex, x, y, z, parent || root);
    const W = 13, D = 17, Z0 = -(R + 6.2), ZC = Z0 - D / 2, HG = {}; SW.HANGAR_Z = ZC;
    const fog = (m) => { m.onBeforeCompile = SW.fogUniforms; return m; };
    const concrete = std('#857E72', 0.95), steel = std('#3A3632', 0.5, 0.7), coral = std('#D44A3A', 0.65), cream = std('#D6C7A4', 0.7), dark = std('#1B1C1F', 0.7), yellow = std('#E2B23C', 0.7);

    /* corrugated skin: ribs, a coral band, rust streaks and sand at the foot */
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const g = cv.getContext('2d'), rnd = SW.rng(77);
    g.fillStyle = '#B9B1A2'; g.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 16) { g.fillStyle = 'rgba(255,250,235,0.16)'; g.fillRect(x, 0, 5, 512); g.fillStyle = 'rgba(30,26,22,0.22)'; g.fillRect(x + 9, 0, 5, 512); }
    g.fillStyle = '#D44A3A'; g.fillRect(0, 300, 1024, 46); g.fillStyle = '#1B1C1F'; g.fillRect(0, 346, 1024, 10);
    for (let i = 0; i < 90; i++) { const x = rnd() * 1024, w = 3 + rnd() * 9, h = 60 + rnd() * 260, y = rnd() * 300, gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(110,60,25,' + (0.15 + rnd() * 0.3) + ')'); gr.addColorStop(1, 'rgba(110,60,25,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
    const sand = g.createLinearGradient(0, 420, 0, 512); sand.addColorStop(0, 'rgba(201,154,94,0)'); sand.addColorStop(1, 'rgba(201,154,94,0.9)'); g.fillStyle = sand; g.fillRect(0, 420, 1024, 92);
    const skinTex = SW.C.srgb(new THREE.CanvasTexture(cv)); skinTex.wrapS = THREE.RepeatWrapping; skinTex.repeat.set(1, 1); skinTex.anisotropy = 8;
    const skin = fog(new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.62, metalness: 0.35, side: THREE.DoubleSide }));
    const inner = fog(new THREE.MeshStandardMaterial({ color: SW.col('#4A463F'), roughness: 0.9, side: THREE.DoubleSide }));

    /* floor slab and apron to the platform */
    add(new THREE.BoxGeometry(W * 2 + 1.6, H + 0.8, D + 1.2), concrete, 0, (H - 0.8) / 2, ZC);
    add(new THREE.BoxGeometry(9, H + 0.8, 7.4), concrete, 0, (H - 0.8) / 2, -(R + 3));
    add(new THREE.BoxGeometry(0.22, 0.02, D + 6.4), yellow, 0, H + 0.012, ZC + 3.4).castShadow = false;
    /* arched shell: half a cylinder lying along Z; u runs over the arch, so the texture is turned to put the band low on both sides */
    const shell = new THREE.CylinderGeometry(W, W, D, 40, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2);
    { const uv = shell.attributes.uv; for (let i = 0; i < uv.count; i++) { const a = uv.getX(i), v = uv.getY(i); uv.setXY(i, v * 3, 0.86 - Math.abs(a - 0.5) * 2 * 0.72); } }
    add(shell, skin, 0, H, ZC);
    add(new THREE.CircleGeometry(W, 40, 0, Math.PI), inner, 0, H, Z0 - D + 0.02);
    /* front wall with the door opening cut out, and a header sign */
    const s = new THREE.Shape(); s.absarc(0, 0, W, 0, Math.PI, false); s.lineTo(-W, 0);
    const hole = new THREE.Path(); hole.moveTo(-8.7, 0); hole.lineTo(-8.7, 8.6); hole.lineTo(8.7, 8.6); hole.lineTo(8.7, 0); hole.lineTo(-8.7, 0); s.holes.push(hole);
    add(new THREE.ShapeGeometry(s, 40), skin, 0, H, Z0);
    for (const x of [-8.85, 8.85]) add(new THREE.BoxGeometry(0.3, 8.6, 0.3), steel, x, H + 4.3, Z0 + 0.1);
    add(new THREE.BoxGeometry(18, 0.3, 0.3), steel, 0, H + 8.75, Z0 + 0.1);
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 128; const sg = sc.getContext('2d');
    const sign = (face) => { sg.fillStyle = '#1B1C1F'; sg.fillRect(0, 0, 1024, 128); sg.fillStyle = '#D44A3A'; sg.fillRect(0, 0, 1024, 12); sg.fillRect(0, 116, 1024, 12); sg.fillStyle = '#EFE4CC'; sg.font = '84px ' + face; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('SALTWIND   HANGAR 07', 512, 68); };
    sign('Impact, "Arial Narrow", sans-serif'); const signTex = SW.C.srgb(new THREE.CanvasTexture(sc)); signTex.anisotropy = 8;
    if (document.fonts && document.fonts.load) document.fonts.load('400 84px Anton').then(() => { sign('Anton, Impact, sans-serif'); signTex.needsUpdate = true; }).catch(() => {});
    add(new THREE.PlaneGeometry(9.6, 1.2), fog(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.7 })), 0, H + 10.1, Z0 + 0.06);

    /* inside: work lights along the roof, a service tug, crates and shelving */
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    for (const z of [-3, -7, -11]) add(new THREE.BoxGeometry(5, 0.1, 0.5), lightMat, 0, H + W - 0.6, Z0 + z).castShadow = false;
    const red0 = () => std('#B8281E', 0.6);
    const tug = new THREE.Group(); tug.position.set(-10.6, H, Z0 - 12); tug.rotation.y = 0.5; root.add(tug);
    /* a low aircraft tug, nose towards +x: sloped bonnet, open cab under a canopy, seat and steering wheel, fenders
       over hubbed wheels, hazard-striped bumpers, headlights, an amber beacon and a tow bar with a hitch eye */
    { const T = (geo, mat, x, y, z, rz) => { const m = add(geo, mat, x, y, z, tug); if (rz) m.rotation.z = rz; return m; };
      const tyre = std('#17181B', 0.9), hub = std('#B9B1A2', 0.4, 0.7), lamp = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false }), amber = new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false });
      T(new THREE.BoxGeometry(2.7, 0.2, 1.3), steel, 0, 0.42, 0);
      T(new THREE.BoxGeometry(1.1, 0.5, 1.36), yellow, 0.72, 0.77, 0); T(new THREE.BoxGeometry(0.62, 0.3, 1.36), yellow, 0.68, 1.02, 0, -0.42); T(new THREE.BoxGeometry(0.5, 0.04, 0.9), dark, 0.74, 1.15, 0, -0.42);
      T(new THREE.BoxGeometry(1.25, 0.42, 1.36), yellow, -0.72, 0.73, 0); T(new THREE.BoxGeometry(0.5, 0.56, 1.36), yellow, -1.1, 1.0, 0);
      T(new THREE.BoxGeometry(0.62, 0.1, 1.0), dark, -0.42, 0.98, 0); T(new THREE.BoxGeometry(0.1, 0.52, 1.0), dark, -0.78, 1.26, 0, 0.14);
      T(new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6), steel, 0.2, 1.12, 0.22, -0.7); T(new THREE.TorusGeometry(0.15, 0.022, 6, 16).rotateY(Math.PI / 2), dark, 0.05, 1.28, 0.22, -0.7);
      for (const [x, z] of [[0.28, 0.62], [0.28, -0.62], [-1.28, 0.62], [-1.28, -0.62]]) T(new THREE.CylinderGeometry(0.028, 0.028, 1.0, 6), steel, x, 1.72, z);
      T(new THREE.BoxGeometry(1.76, 0.07, 1.42), cream, -0.5, 2.24, 0); T(new THREE.BoxGeometry(1.76, 0.03, 1.44), coral, -0.5, 2.19, 0);
      for (const [x, z] of [[0.85, 0.7], [0.85, -0.7], [-0.85, 0.7], [-0.85, -0.7]]) {
        T(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18).rotateX(Math.PI / 2), tyre, x, 0.36, z); T(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 12).rotateX(Math.PI / 2), hub, x, 0.36, z); T(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(Math.PI / 2), dark, x, 0.36, z);
        T(new THREE.BoxGeometry(0.86, 0.06, 0.3), yellow, x, 0.79, z); }
      for (const sx of [1, -1]) { T(new THREE.BoxGeometry(0.14, 0.24, 1.44), dark, sx * 1.4, 0.5, 0); for (let k = 0; k < 4; k++) T(new THREE.BoxGeometry(0.15, 0.25, 0.18), yellow, sx * 1.4, 0.5, -0.54 + k * 0.36); }
      for (const z of [-0.45, 0.45]) { T(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12).rotateZ(Math.PI / 2), lamp, 1.29, 0.82, z); T(new THREE.BoxGeometry(0.04, 0.1, 0.16), coral, -1.36, 0.86, z); }
      T(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), steel, -1.2, 2.34, 0.5); HG.tugBeacon = T(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), amber, -1.2, 2.46, 0.5);
      T(new THREE.BoxGeometry(1.1, 0.07, 0.07), steel, 2.0, 0.46, 0); T(new THREE.TorusGeometry(0.09, 0.028, 6, 12).rotateX(Math.PI / 2), steel, 2.62, 0.46, 0); T(new THREE.BoxGeometry(0.14, 0.2, 0.2), dark, 1.5, 0.46, 0);
      T(new THREE.BoxGeometry(0.3, 0.26, 0.4), coral, -1.05, 1.41, -0.4); T(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 10), red0(), -1.08, 1.45, 0.38);
      HG.tug = tug; tug.userData.dyn = true; }
    add(new THREE.BoxGeometry(1.4, 1.0, 1.2), cream, 10.2, H + 0.5, Z0 - 3); add(new THREE.BoxGeometry(1.1, 0.8, 1.0), coral, 10.4, H + 1.4, Z0 - 3.1); add(new THREE.BoxGeometry(1.2, 0.9, 1.2), steel, 11.2, H + 0.45, Z0 - 4.6);
    add(new THREE.BoxGeometry(0.5, 3.4, 5), steel, 11.7, H + 1.7, Z0 - 9.5); for (const y of [0.9, 1.9, 2.9]) add(new THREE.BoxGeometry(0.9, 0.08, 5), cream, 11.6, H + y, Z0 - 9.5);
    add(new THREE.CylinderGeometry(0.7, 0.55, 1.5, 16).rotateZ(Math.PI / 2), steel, -10.2, H + 0.75, Z0 - 15.6);
    const warm = glow(0xffb060, 0, H + 3.4, Z0 - 1.5); HG.lamps = [glow(0xffc060, -8.85, H + 9.0, Z0 + 0.5), glow(0xffc060, 8.85, H + 9.0, Z0 + 0.5)];
    /* light shafts: soft cones of dusty light under the high lamps inside the hangar, brighter at night. The cone's
       shader fades it along its length and toward its edges, with a slow drift of dust through it */
    const shaftMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(1.0, 0.82, 0.55) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float uA, uT; uniform vec3 uC; varying vec2 vUv; varying vec3 vN, vV;\n' +
        'float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*45758.5453); }\n' +
        'void main(){ float e = pow(abs(dot(normalize(vN), vV)), 1.6), len = smoothstep(0.0, 0.25, vUv.y)*(1.0 - smoothstep(0.8, 1.0, vUv.y))*(0.35 + 0.65*vUv.y);\n' +
        '  vec2 g = vec2(vUv.x*40.0, vUv.y*24.0 + uT*0.4); float dust = 0.75 + 0.25*h(floor(g)); gl_FragColor = vec4(uC*uA*e*len*dust, 1.0); }' });
    HG.shafts = shaftMat;
    for (const [x, z] of [[-8.85, Z0 + 0.5], [8.85, Z0 + 0.5], [-4.5, Z0 - 9], [4.5, Z0 - 9]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 3.6, 9.2, 24, 1, true), shaftMat); c.position.set(x, H + 4.6, z); c.renderOrder = 3; c.userData.dyn = true; c.castShadow = c.receiveShadow = false; root.add(c); }
    /* windsock on a pole by the corner */
    add(new THREE.CylinderGeometry(0.06, 0.09, 6.5, 8), steel, W + 2.2, H + 2.45, Z0 + 1.5);
    const sock = new THREE.Group(); sock.userData.dyn = true; sock.position.set(W + 2.2, H + 5.6, Z0 + 1.5); root.add(sock);
    for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.34 - k * 0.06, 0.28 - k * 0.06, 0.6, 12, 1, true).rotateZ(-Math.PI / 2), k % 2 ? cream : coral, -0.3 - k * 0.6, 0, 0, sock);

    /* ---------- finer details ---------- */
    const sandM = std('#C99A5E', 1), red = std('#B8281E', 0.6), glass = std('#26323C', 0.2, 0.6);
    /* outer hoop ribs and a curb along each side */
    for (const dz of [-0.4, -4.4, -8.5, -12.6, -16.6]) add(new THREE.TorusGeometry(W + 0.06, 0.09, 6, 40, Math.PI), steel, 0, H, Z0 + dz);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.5, 0.35, D), concrete, sx * (W + 0.15), H + 0.17, ZC);
    /* ridge vents, skylight strips, an antenna and a dish */
    for (const dz of [-3, -7, -11]) { add(new THREE.CylinderGeometry(0.42, 0.5, 0.5, 12), steel, 0, H + W + 0.2, Z0 + dz); add(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), steel, 0, H + W + 0.5, Z0 + dz); }
    for (const a of [0.96, Math.PI - 0.96]) for (const dz of [-4.5, -9.5]) add(new THREE.BoxGeometry(1.5, 0.06, 3.2), glass, Math.cos(a) * (W + 0.02), H + Math.sin(a) * (W + 0.02), Z0 + dz).rotation.z = a - Math.PI / 2;
    add(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), steel, 2.2, H + W + 1.0, Z0 - 15.2);
    add(new THREE.SphereGeometry(0.55, 14, 8, 0, 6.283, 0, 1.1).rotateX(-0.9), cream, -2.4, H + W + 0.35, Z0 - 15);
    /* crew door with a window, hazard-striped door posts, an extinguisher, floodlights over the door */
    add(new THREE.BoxGeometry(1.1, 2.2, 0.08), dark, 10.9, H + 1.1, Z0 + 0.05); add(new THREE.BoxGeometry(1.3, 0.1, 0.12), coral, 10.9, H + 2.25, Z0 + 0.06); add(new THREE.BoxGeometry(0.4, 0.28, 0.02), glass, 10.9, H + 1.7, Z0 + 0.1);
    for (const x of [-8.85, 8.85]) for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.34, 0.22, 0.34), k % 2 ? dark : yellow, x, H + 0.11 + k * 0.22, Z0 + 0.1);
    add(new THREE.BoxGeometry(0.3, 0.55, 0.2), red, -9.9, H + 1.3, Z0 + 0.12);
    for (const x of [-4, 4]) add(new THREE.BoxGeometry(0.5, 0.22, 0.3), steel, x, H + 9.05, Z0 + 0.28);
    /* threshold stripe and oil stains on the floor */
    for (let k = 0; k < 29; k++) add(new THREE.BoxGeometry(0.6, 0.02, 0.4), k % 2 ? dark : yellow, -8.4 + k * 0.6, H + 0.012, Z0 - 0.3).castShadow = false;
    const stain = new THREE.MeshBasicMaterial({ map: SW.glowTex(), color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const [x, z, s2] of [[-2.5, -4.2, 1.8], [1.8, -8, 2.6], [3.6, -2.5, 1.3], [-5.5, -9.5, 1.6], [0.6, 3.2, 1.5]]) { const m = add(new THREE.PlaneGeometry(s2, s2).rotateX(-Math.PI / 2), stain, x, H + 0.03, Z0 + z); m.castShadow = m.receiveShadow = false; }
    /* inside: a workbench with tool boxes and a chain hoist hanging from the roof */
    add(new THREE.BoxGeometry(0.9, 0.9, 4), steel, -11.5, H + 0.45, Z0 - 6); add(new THREE.BoxGeometry(1.0, 0.08, 4.2), cream, -11.5, H + 0.94, Z0 - 6);
    for (const [dz, c2] of [[-4.8, coral], [-6, yellow], [-7.1, dark]]) add(new THREE.BoxGeometry(0.4, 0.3, 0.5), c2, -11.5, H + 1.13, Z0 + dz);
    add(new THREE.CylinderGeometry(0.02, 0.02, 4.5, 6), steel, 4.6, H + W - 2.9, Z0 - 7); add(new THREE.BoxGeometry(0.5, 0.3, 0.3), yellow, 4.6, H + W - 0.75, Z0 - 7); add(new THREE.TorusGeometry(0.14, 0.035, 6, 12, 4.4), steel, 4.6, H + W - 5.3, Z0 - 7);
    /* on the apron: oil drums and a pallet of crates; a ladder against the front wall; sand drifted into the corners */
    /* a spare wing panel leaning against the back wall */
    { const sp = new THREE.Group(); sp.position.set(9.6, H + 2.6, Z0 - D + 1.1); sp.rotation.x = 0.2; root.add(sp); add(new THREE.BoxGeometry(2.8, 5.2, 0.14), coral, 0, 0, 0, sp); add(new THREE.BoxGeometry(0.42, 5.0, 0.16), dark, -0.5, 0, 0, sp); add(new THREE.BoxGeometry(0.16, 5.0, 0.16), dark, 0.1, 0, 0, sp); add(new THREE.BoxGeometry(2.8, 0.3, 0.16), cream, 0, 2.45, 0, sp); }
    const AZ = Z0 + 1.6;
    for (const [x, z, c2] of [[3.8, 0.4, coral], [3.9, -0.5, dark], [3.1, -0.3, cream]]) { add(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 14), c2, x, H + 0.5, AZ + z); add(new THREE.CylinderGeometry(0.375, 0.375, 0.06, 14), steel, x, H + 0.72, AZ + z); }
    add(new THREE.BoxGeometry(1.3, 0.12, 1.1), steel, -3.6, H + 0.06, AZ); add(new THREE.BoxGeometry(0.6, 0.5, 0.5), cream, -3.85, H + 0.37, AZ + 0.2); add(new THREE.BoxGeometry(0.55, 0.45, 0.5), coral, -3.25, H + 0.35, AZ - 0.2); add(new THREE.BoxGeometry(0.5, 0.4, 0.45), cream, -3.7, H + 0.82, AZ + 0.15);
    const ladder = new THREE.Group(); ladder.position.set(-11.3, H + 1.8, Z0 + 0.55); ladder.rotation.x = -0.24; root.add(ladder);
    for (const sx of [-0.25, 0.25]) add(new THREE.BoxGeometry(0.05, 3.7, 0.05), steel, sx, 0, 0, ladder);
    for (let k = 0; k < 8; k++) add(new THREE.BoxGeometry(0.5, 0.04, 0.04), steel, 0, -1.55 + k * 0.44, 0, ladder);
    for (const [x, z, sx, sz] of [[-(W + 0.3), 0.6, 2.6, 1.8], [W + 0.3, 0.6, 2.2, 1.6], [-(W + 0.5), -D + 0.5, 2.4, 2.0], [W + 0.5, -D + 0.5, 2.8, 2.2]]) { const m = add(new THREE.SphereGeometry(1, 16, 8), sandM, x, H - 0.25, Z0 + z); m.scale.set(sx, 0.55, sz); m.castShadow = false; }

    /* side apron: a second parking spot with a painted bay, a few cones and a chocked skiff */
    const PX = W + 10, PZ = ZC + 0.5;
    add(new THREE.BoxGeometry(18.4, H + 0.8, 14), concrete, W + 9.9, (H - 0.8) / 2, PZ);
    for (const [x, z, sx, sz] of [[PX, PZ - 5.6, 13, 0.16], [PX, PZ + 5.6, 13, 0.16], [PX - 6.5, PZ, 0.16, 11.36], [PX + 6.5, PZ, 0.16, 11.36]]) add(new THREE.BoxGeometry(sx, 0.02, sz), yellow, x, H + 0.012, z).castShadow = false;
    for (const [x, z] of [[PX - 6.5, PZ + 6.4], [PX + 6.5, PZ + 6.4], [PX, PZ + 6.4]]) { add(new THREE.ConeGeometry(0.2, 0.6, 10), coral, x, H + 0.3, z); add(new THREE.BoxGeometry(0.46, 0.05, 0.46), dark, x, H + 0.025, z); }
    { const m = add(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), stain, PX - 1.5, H + 0.03, PZ + 1); m.castShadow = m.receiveShadow = false; }
    { const m = add(new THREE.SphereGeometry(1, 16, 8), sandM, W + 19.3, H - 0.25, PZ - 6.6); m.scale.set(2.6, 0.55, 2.0); m.castShadow = false; }
    /* apron lighting: a floodlight mast at the outer corner that really lights the parked skiff after dark,
       and low marker lamps along the front edge with pools of light on the concrete */
    const MX = W + 18.2, MZ = PZ + 6.1, MH = 8.4;
    add(new THREE.CylinderGeometry(0.09, 0.14, MH, 8), steel, MX, H + MH / 2, MZ); add(new THREE.BoxGeometry(0.5, 0.3, 0.5), concrete, MX, H + 0.15, MZ);
    { const head = new THREE.Group(); head.position.set(MX, H + MH, MZ); head.rotation.y = Math.atan2(PX - MX, PZ - MZ); root.add(head);
      add(new THREE.BoxGeometry(1.5, 0.1, 0.1), steel, 0, 0, 0, head);
      for (const sx of [-0.5, 0.5]) { add(new THREE.BoxGeometry(0.55, 0.36, 0.3), dark, sx, -0.12, 0.12, head).rotation.x = 0.6; add(new THREE.BoxGeometry(0.44, 0.26, 0.02), lightMat, sx, -0.21, 0.25, head).rotation.x = 0.6; } }
    const flood = new THREE.SpotLight(0xffe2b8, 0, 40, 0.62, 0.7, SW.C.SPOT_DECAY || 1.4);
    flood.position.set(MX, H + MH - 0.2, MZ); flood.target.position.set(PX, H + 1.2, PZ); root.add(flood, flood.target);
    const floodGlow = glow(0xffd9a0, MX, H + MH - 0.15, MZ - 0.2); HG.lamps.push(floodGlow);
    const apronPool = new THREE.MeshBasicMaterial({ map: SW.glowTex(), color: 0xffb060, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false });
    for (const dx of [-6.5, 0, 6.5]) { add(new THREE.CylinderGeometry(0.13, 0.17, 0.26, 10), steel, PX + dx, H + 0.13, PZ + 5.6); HG.lamps.push(glow(0xffc060, PX + dx, H + 0.32, PZ + 5.6)); const pm = add(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), apronPool, PX + dx, H + 0.04, PZ + 4.6); pm.castShadow = pm.receiveShadow = false; }
    { const pm = add(new THREE.PlaneGeometry(15, 13).rotateX(-Math.PI / 2), apronPool, PX, H + 0.045, PZ); pm.castShadow = pm.receiveShadow = false; }
    HG.night = function (night) { flood.intensity = night * 3.4 * (SW.C.SPOT || 1); apronPool.opacity = 0.34 * night; };
    /* ---------- base life: a control tower, a fuel bowser on the apron, and marks worn into the concrete ---------- */
    { const TX = -(W + 8.5), TZ = Z0 - 5;
      add(new THREE.BoxGeometry(5.4, H + 0.8, 5.4), concrete, TX, (H - 0.8) / 2, TZ);
      add(new THREE.BoxGeometry(2.3, 7, 2.3), cream, TX, H + 3.5, TZ); add(new THREE.BoxGeometry(2.4, 0.5, 2.4), coral, TX, H + 6.1, TZ); add(new THREE.BoxGeometry(2.4, 0.14, 2.4), dark, TX, H + 5.78, TZ);
      add(new THREE.BoxGeometry(0.9, 1.9, 0.08), dark, TX, H + 0.95, TZ + 1.17);
      for (const y of [2.6, 4.4]) add(new THREE.BoxGeometry(0.5, 0.7, 0.06), glass, TX, H + y, TZ + 1.17);
      const cabMat = std('#26323C', 0.2, 0.6); cabMat.emissive = new THREE.Color(1.0, 0.72, 0.4); cabMat.emissiveIntensity = 0; HG.cabMat = cabMat;
      add(new THREE.CylinderGeometry(2.3, 1.75, 1.7, 8), cabMat, TX, H + 7.85, TZ); add(new THREE.CylinderGeometry(2.5, 2.5, 0.2, 8), steel, TX, H + 8.8, TZ); add(new THREE.CylinderGeometry(1.95, 2.05, 0.2, 8), steel, TX, H + 6.95, TZ);
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; add(new THREE.BoxGeometry(0.1, 1.7, 0.1), steel, TX + Math.cos(a) * 2.1, H + 7.85, TZ + Math.sin(a) * 2.1); }
      add(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 8), steel, TX, H + 9.4, TZ);
      const radar = new THREE.Group(); radar.userData.dyn = true; radar.position.set(TX, H + 9.95, TZ); root.add(radar); HG.radar = radar;
      add(new THREE.BoxGeometry(2.6, 0.7, 0.1), cream, 0, 0.1, 0.12, radar).rotation.x = -0.18; add(new THREE.BoxGeometry(2.6, 0.08, 0.1), coral, 0, 0.5, 0.06, radar); add(new THREE.BoxGeometry(0.1, 0.1, 0.5), steel, 0, 0.1, 0.38, radar);
      add(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 6), steel, TX + 1.6, H + 10.2, TZ - 1.2);
      HG.towerLamp = glow(0xff3020, TX + 1.6, H + 11.55, TZ - 1.2);
      { const m = add(new THREE.SphereGeometry(1, 16, 8), sandM, TX - 2.6, H - 0.25, TZ + 2.4); m.scale.set(2.4, 0.55, 2.0); m.castShadow = false; } }
    /* a fuel bowser, nose towards +x: cab with glazing, mirrors and a roof beacon; an oval tank with domed ends on
       saddles, a catwalk with hatches and a rear ladder; a pump cabinet with a hose reel; twin rear axles; chocks */
    { const truck = new THREE.Group(); truck.position.set(W + 2.55, H, PZ - 1.2); truck.rotation.y = Math.PI / 2 + 0.06; root.add(truck);
      const T = (geo, mat, x, y, z, rz) => { const m = add(geo, mat, x, y, z, truck); if (rz) m.rotation.z = rz; return m; };
      const tyre = std('#17181B', 0.9), hub = std('#B9B1A2', 0.4, 0.7), lamp = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false }), tank = std('#E4DCC6', 0.45, 0.25);
      T(new THREE.BoxGeometry(5.3, 0.16, 0.95), dark, -0.1, 0.66, 0);
      /* cab */
      T(new THREE.BoxGeometry(1.35, 0.85, 1.62), coral, 1.78, 1.12, 0); T(new THREE.BoxGeometry(1.12, 0.68, 1.58), coral, 1.68, 1.86, 0); T(new THREE.BoxGeometry(1.24, 0.07, 1.66), cream, 1.68, 2.23, 0);
      T(new THREE.BoxGeometry(0.04, 0.5, 1.36), glass, 2.25, 1.88, 0, -0.12); for (const z of [-0.8, 0.8]) { T(new THREE.BoxGeometry(0.72, 0.46, 0.02), glass, 1.72, 1.88, z); T(new THREE.BoxGeometry(0.02, 1.3, 0.02), dark, 1.2, 1.35, z * 1.016); T(new THREE.BoxGeometry(0.1, 0.03, 0.04), steel, 1.42, 1.38, z * 1.03); }
      for (const z of [-1, 1]) { T(new THREE.BoxGeometry(0.03, 0.03, 0.22), steel, 2.2, 1.78, z * 0.9); T(new THREE.BoxGeometry(0.03, 0.24, 0.14), dark, 2.2, 1.78, z * 1.02); }
      T(new THREE.BoxGeometry(0.04, 0.34, 0.95), dark, 2.46, 1.05, 0); for (let k = 0; k < 4; k++) T(new THREE.BoxGeometry(0.05, 0.03, 0.9), steel, 2.47, 0.94 + k * 0.075, 0);
      T(new THREE.BoxGeometry(0.2, 0.2, 1.74), steel, 2.5, 0.62, 0); for (const z of [-0.62, 0.62]) { T(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateZ(Math.PI / 2), lamp, 2.47, 1.06, z); T(new THREE.BoxGeometry(0.05, 0.07, 0.14), yellow, 2.47, 0.86, z); }
      T(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), steel, 1.5, 2.31, 0); HG.truckBeacon = T(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false }), 1.5, 2.4, 0);
      T(new THREE.BoxGeometry(0.1, 1.5, 1.5), steel, 0.98, 1.5, 0);
      /* tank */
      { const body = T(new THREE.CylinderGeometry(0.8, 0.8, 2.75, 22).rotateZ(Math.PI / 2), tank, -0.72, 1.6, 0); body.scale.set(1, 0.86, 1);
        for (const sx of [-1, 1]) { const cap2 = T(new THREE.SphereGeometry(0.8, 20, 12), tank, -0.72 + sx * 1.375, 1.6, 0); cap2.scale.set(0.24, 0.86, 1); }
        for (const x of [-1.85, -0.72, 0.42]) { const hoop = T(new THREE.TorusGeometry(0.805, 0.03, 6, 26).rotateY(Math.PI / 2), coral, x, 1.6, 0); hoop.scale.set(1, 0.86, 1); T(new THREE.BoxGeometry(0.3, 0.26, 1.0), dark, x, 0.86, 0); }
        for (const z of [-1, 1]) { T(new THREE.BoxGeometry(2.3, 0.2, 0.02), coral, -0.72, 1.56, z * 0.8); T(new THREE.BoxGeometry(0.26, 0.26, 0.015), yellow, -1.3, 1.92, z * 0.72, Math.PI / 4).rotation.x = -z * 0.42; }
        T(new THREE.BoxGeometry(2.5, 0.04, 0.5), steel, -0.72, 2.31, 0); for (const z of [-0.25, 0.25]) T(new THREE.BoxGeometry(2.5, 0.025, 0.025), steel, -0.72, 2.5, z); for (const x of [-1.95, -1.1, -0.3, 0.5]) for (const z of [-0.25, 0.25]) T(new THREE.BoxGeometry(0.025, 0.2, 0.025), steel, x, 2.41, z);
        for (const x of [-1.3, -0.15]) { T(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 14), steel, x, 2.36, 0); T(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14), coral, x, 2.43, 0); }
        for (const z of [-0.2, 0.2]) T(new THREE.BoxGeometry(0.03, 1.6, 0.03), steel, -2.34, 1.5, z); for (let k = 0; k < 6; k++) T(new THREE.BoxGeometry(0.03, 0.03, 0.4), steel, -2.34, 0.82 + k * 0.27, 0); }
      /* pump cabinet with a reel and a coil of hose, on the kerb side */
      T(new THREE.BoxGeometry(0.9, 0.5, 0.26), steel, -0.3, 0.98, 0.84); T(new THREE.BoxGeometry(0.84, 0.44, 0.02), cream, -0.3, 0.98, 0.98); T(new THREE.BoxGeometry(0.1, 0.1, 0.03), coral, -0.6, 1.08, 1.0); T(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10).rotateX(Math.PI / 2), yellow, -0.36, 1.08, 1.0);
      for (const r of [0.2, 0.15]) T(new THREE.TorusGeometry(r, 0.035, 6, 16), dark, -1.25, 1.0, 0.9); T(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10).rotateX(Math.PI / 2), steel, -1.25, 1.0, 0.86);
      /* wheels: one steering axle, two driven axles with twinned tyres; mudguards; chocks at the back */
      const wheel = (x, z, w) => { T(new THREE.CylinderGeometry(0.42, 0.42, w, 18).rotateX(Math.PI / 2), tyre, x, 0.42, z); T(new THREE.CylinderGeometry(0.24, 0.24, w + 0.02, 12).rotateX(Math.PI / 2), hub, x, 0.42, z); T(new THREE.CylinderGeometry(0.08, 0.08, w + 0.05, 8).rotateX(Math.PI / 2), dark, x, 0.42, z); };
      for (const z of [-0.72, 0.72]) { wheel(1.78, z, 0.28); wheel(-1.0, z * 0.94, 0.46); wheel(-1.9, z * 0.94, 0.46); T(new THREE.BoxGeometry(1.0, 0.05, 0.36), coral, 1.78, 0.92, z); T(new THREE.BoxGeometry(2.0, 0.05, 0.5), dark, -1.45, 0.92, z * 0.94); }
      for (const [x, rz] of [[-2.42, 0.5], [-1.45, -0.5]]) T(new THREE.BoxGeometry(0.26, 0.14, 0.3), yellow, x + (rz > 0 ? 0.02 : 0), 0.08, 0.68, rz * 0.5);
      T(new THREE.BoxGeometry(0.14, 0.18, 1.7), steel, -2.72, 0.66, 0); for (const z of [-0.6, 0.6]) T(new THREE.BoxGeometry(0.04, 0.1, 0.18), coral, -2.8, 0.7, z); }
    { const rub = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.17, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mark = (w, d, x, z, ry) => { const m = add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), rub, x, H + 0.022, z); m.rotation.y = ry || 0; m.castShadow = m.receiveShadow = false; };
      for (const sx of [-0.95, 0.95]) { mark(0.3, 15, sx, Z0 - 4.5); mark(0.3, 9, PX + sx - 0.4, PZ + 1.5, 0.22); mark(0.26, 6, W + 2.55 + sx * 0.75, PZ + 2.6, 0.06); }
      for (const [x, z, s2] of [[PX - 1.0, PZ - 4.4, 4.2], [PX + 0.6, PZ + 2.4, 1.6], [W + 2.5, PZ - 2.2, 1.5]]) { const m = add(new THREE.PlaneGeometry(s2, s2).rotateX(-Math.PI / 2), stain, x, H + 0.03, z); m.castShadow = m.receiveShadow = false; } }
    HG.bay = { x: PX, z: PZ };
    /* the bay's parking spot: an anchor that rides with the ground, which the second skiff homes on */
    HG.park = function (y) { const a = new THREE.Object3D(); a.position.set(PX, y, PZ); root.add(a); return a; };
    /* the tug's road: home in the hangar corner, out through the door, down the apron, round the ship's port side to
       a waiting spot by the nose, and last the tow point itself, which moves with the ship */
    const WP = [[-10.6, Z0 - 12], [-3.5, Z0 - 1.3], [-3.2, -13], [-7.5, -6], [-6.5, 8], [0, 6.9]], NOSE = 6.9; let tugAt = 0, tugTo = 0, hooked = false;
    HG.hooked = () => hooked; let beepT = 0, towZ = 0;
    HG.group = root;
    /* is a world point inside the shell (with a little margin)? used to keep the camera out of the walls */
    const tmp = new THREE.Vector3();
    HG.inside = function (p) {
      root.worldToLocal(tmp.copy(p)); const m = 1.2, rr = W + m;
      if (!root.visible) return false;
      if (Math.abs(tmp.x) < rr && tmp.z < Z0 + m && tmp.z > Z0 - D - m && tmp.y < H + Math.sqrt(Math.max(0, rr * rr - tmp.x * tmp.x))) return true;
      /* the tower, the fuel bowser and the tug are solid too */
      if (Math.abs(tmp.x + W + 8.5) < 3.4 && Math.abs(tmp.z - (Z0 - 5)) < 3.4 && tmp.y < H + 12) return true;
      if (Math.abs(tmp.x - (W + 2.55)) < 1.8 && Math.abs(tmp.z - (PZ - 1.2)) < 3.6 && tmp.y < H + 3.2) return true;
      return Math.hypot(tmp.x - tug.position.x, tmp.z - tug.position.z) < 2.4 && tmp.y < H + 3;
    };
    HG.update = function (u, night, hdr) {
      root.visible = u.view !== 'side' || u.mode === 'hangar';
      const k = (0.5 + 1.0 * night) * hdr; lightMat.color.setRGB(1.0 * k, 0.86 * k, 0.62 * k);
      /* the warm spill from the doorway: held well back when the ship is parked inside, so it is lit rather than washed out */
      warm.material.opacity = (0.1 + 0.2 * night) * (u.mode === 'hangar' ? 0.4 : 1); const z = 9 + 5 * night; warm.scale.set(z * 1.4, z, 1); warm.material.color.setHex(0xffb060);
      HG.night(night);
      HG.truckBeacon.material.color.setHex(0xffa020).multiplyScalar(0.25);
      HG.tugBeacon.material.color.setHex(0xffa020).multiplyScalar(((u.time * 1.6) % 1 < 0.35 ? 1 : 0.15) * (hdr > 1 ? 2 : 1));
      HG.radar.rotation.y = u.time * 0.9; HG.cabMat.emissiveIntensity = 0.9 * night * hdr;
      HG.towerLamp.material.opacity = (u.time * 0.7) % 1 < 0.5 ? 0.9 : 0.12; { const z2 = 0.7 + 0.8 * night; HG.towerLamp.scale.set(z2, z2, 1); }
      for (const l of HG.lamps) { const s2 = 0.6 + 1.0 * night; l.scale.set(s2, s2, 1); l.material.opacity = 0.3 + 0.7 * night; }
      HG.shafts.uniforms.uA.value = (0.05 + 0.17 * night) * (hdr > 1 ? 1.6 : 1) * (u.reduce ? 0.7 : 1); HG.shafts.uniforms.uT.value = u.time || 0;
      /* the tug waits by the nose while the ship is down, pushes it back into the hangar and pulls it out again
         (the ship does not move until the bar is on), and drives home when the ship is away or armed */
      { const inside = u.zoff < -0.8, towing = u.home && !u.arriving && (u.mode === 'hangar' || (inside && u.zoff > -45));
        const goal = !u.home ? 0 : towing ? 5 : u.mode === 'landed' && !u.armed ? 4 : 0;
        WP[5][1] = u.zoff + NOSE; let moved = false;
        if (tugTo !== tugAt && goal !== tugTo && Math.sign(goal - tugAt) !== Math.sign(tugTo - tugAt)) { const sw = tugAt; tugAt = tugTo; tugTo = sw; }
        if (tugTo === tugAt && goal !== tugAt) tugTo = tugAt + Math.sign(goal - tugAt);
        const tgt = WP[tugTo], dx = tgt[0] - tug.position.x, dz = tgt[1] - tug.position.z, d = Math.hypot(dx, dz), sp = (hooked ? 9 : 5.2) * u.dt;
        if (d <= sp + 0.02) { tug.position.x = tgt[0]; tug.position.z = tgt[1]; tugAt = tugTo; }
        else { tug.position.x += (dx / d) * sp; tug.position.z += (dz / d) * sp; moved = !hooked; }
        hooked = goal === 5 && tugAt === 5 && tugTo === 5;
        /* the tug's reversing beeper sounds while it is actually moving the ship */
        if (hooked && Math.abs(u.zoff - towZ) > 1e-4) { beepT -= u.dt; if (beepT <= 0) { beepT = 0.85; if (SW.sfx) SW.sfx.beep(); } } else beepT = 0.2; towZ = u.zoff;
        let want = tug.rotation.y;
        if (hooked) want = Math.PI / 2; else if (moved) want = Math.atan2(-dz, dx); else if (tugAt === 4) want = Math.atan2(tug.position.z - u.zoff, -tug.position.x);
        let dr = want - tug.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); tug.rotation.y += dr * (1 - Math.exp(-4 * u.dt));
        tug.position.y = H + (moved && !u.reduce ? Math.abs(Math.sin(u.time * 9)) * 0.015 : 0); }
      const t = u.time; sock.rotation.y = 0.5 + (u.reduce ? 0 : Math.sin(t * 0.6) * 0.25); sock.rotation.z = -0.22 + (u.reduce ? 0 : Math.sin(t * 2.3) * 0.07);
    };
    return HG;
  };
})();
