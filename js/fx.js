/* fx.js: GPU dust (streaks + far sheets), thruster wash and touchdown puffs, navigation and landing lights,
   and a batched glow billboard used for engine flares and lamp halos (one draw call per batch) */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;

  /* one quad per particle, all motion computed on the GPU from a seed and a few uniforms */
  function quads(n, seedFn) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4), R = SW.rng(seedFn);
    for (let i = 0; i < s.length; i++) s[i] = R();
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = n;
    return g;
  }
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };
  const NOISE = `
    float fxH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float fxN(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(fxH(i), fxH(i+vec2(1,0)), f.x), mix(fxH(i+vec2(0,1)), fxH(i+vec2(1,1)), f.x), f.y); }`;

  /* ---- drifting sand: each grain is a capsule stretched along its own motion, so it streaks at speed ---- */
  const STREAK_V = `
    attribute vec4 aSeed;
    uniform float uDist, uT, uLen, uSize, uAsp, uAlpha; uniform vec3 uBox, uSun;
    varying vec2 vQ; varying float vL, vW, vA, vS;
    void main(){
      float dv = 0.6 + 0.9*aSeed.w;
      float x = mod(aSeed.x*2.0*uBox.x - uDist*dv, 2.0*uBox.x) - uBox.x;
      float y = pow(aSeed.y, 2.2)*uBox.y + 0.1 + sin(uT*0.7 + aSeed.z*40.0)*0.25*(0.3 + aSeed.y);
      vec3 p = vec3(x, y, (aSeed.z*2.0 - 1.0)*uBox.z), q = p + vec3(uLen*dv, 0.0, 0.0);
      vec4 a = projectionMatrix*viewMatrix*vec4(p, 1.0), b = projectionMatrix*viewMatrix*vec4(q, 1.0);
      if (b.w < 0.2) b = a;
      vec2 k = vec2(uAsp, 1.0), sa = a.xy/a.w*k, d = (b.xy/b.w)*k - sa;
      float L = length(d); vec2 dir = L > 1e-6 ? d/L : vec2(1.0, 0.0), nr = vec2(-dir.y, dir.x);
      float w = uSize*(0.5 + aSeed.w*0.8)*projectionMatrix[1][1]/max(a.w, 0.2);
      float s = mix(-w, L + w, position.x);
      vec2 o = sa + dir*s + nr*position.y*w;
      float zz = mix(a.z/a.w, b.z/b.w, position.x);
      gl_Position = a.w < 0.2 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(o/k*a.w, zz*a.w, a.w);
      vQ = vec2(s, position.y*w); vL = L; vW = w;
      float fx = 1.0 - smoothstep(uBox.x*0.66, uBox.x, abs(x));
      vA = uAlpha*fx*(0.1 + 0.3*max(0.0, 1.0 - y/9.0))*smoothstep(1.5, 5.0, a.w)*w/(w + L*0.5);
      vS = 0.8 + 1.4*pow(max(dot(normalize(p - cameraPosition), uSun), 0.0), 6.0);
    }`;
  const STREAK_F = `
    uniform vec3 uCol; varying vec2 vQ; varying float vL, vW, vA, vS;
    void main(){
      float d = length(vec2(max(-vQ.x, 0.0) + max(vQ.x - vL, 0.0), vQ.y))/vW;
      float a = vA*(1.0 - smoothstep(0.1, 1.0, d));
      if (a < 0.002) discard;
      gl_FragColor = vec4(uCol*vS, a);
    }`;

  /* ---- soft billboards: far dust sheets, thruster wash, touchdown puffs ---- */
  const PUFF_V = `
    attribute vec4 aSeed;
    uniform float uT, uDist, uWash, uSpeed, uAge, uAlpha; uniform vec3 uSun, uC0, uC1, uC2;
    varying vec2 vUv; varying float vA, vS; varying vec4 vSeed;
    void main(){
      vec3 p; float size, a;
      #if FX_KIND == 0
        /* far sheets: big slow veils standing off the corridor */
        float dv = 0.4 + 0.6*aSeed.w;
        float x = mod(aSeed.x*320.0 - uDist*dv*0.8, 320.0) - 160.0;
        float side = aSeed.z < 0.5 ? -1.0 : 1.0;
        p = vec3(x, 1.5 + aSeed.y*9.0, side*(45.0 + fract(aSeed.z*7.13)*110.0));
        size = 9.0 + aSeed.w*16.0;
        a = uAlpha*(1.0 - smoothstep(110.0, 160.0, abs(x)));
      #elif FX_KIND == 1
        /* wash: grains blown out in a ring under the hull; at speed they trail behind as a wake */
        float rate = 0.35 + 0.3*aSeed.y, ph = fract(aSeed.x + uT*rate), e = 1.0 - (1.0 - ph)*(1.0 - ph);
        float ang = aSeed.z*6.2832 + ph*0.6, sp = clamp(uSpeed/46.0, 0.0, 1.0);
        float rad = (1.6 + e*(4.5 + 4.0*aSeed.w))*(1.0 - 0.55*sp);
        p = vec3(cos(ang)*rad - ph/rate*uSpeed*0.8, 0.12 + sin(3.1416*ph)*(0.5 + aSeed.y*1.3)*(1.0 - 0.4*sp), sin(ang)*rad*(1.0 + sp*0.6));
        size = 0.7 + e*(2.6 + 2.0*aSeed.w) + sp*2.0;
        a = uWash*pow(sin(3.1416*ph), 1.2)*0.2;
      #else
        /* touchdown puff: one burst from each foot */
        int ci = int(mod(aSeed.x*300.0, 3.0));
        vec3 c = ci == 0 ? uC0 : (ci == 1 ? uC1 : uC2);
        float ph = clamp(uAge*(0.55 + 0.45*aSeed.y)/1.7, 0.0, 1.0), e = 1.0 - pow(1.0 - ph, 3.0);
        float ang = aSeed.z*6.2832;
        p = c + vec3(cos(ang), 0.0, sin(ang))*e*(1.2 + 2.6*aSeed.w) + vec3(0.0, 0.08 + e*(0.25 + aSeed.y*0.7), 0.0);
        size = 0.4 + e*(1.6 + aSeed.w*1.4);
        a = uWash*pow(1.0 - ph, 1.5)*smoothstep(0.0, 0.04, ph)*0.4;
      #endif
      vec4 mv = viewMatrix*vec4(p, 1.0);
      mv.xy += vec2(position.x*2.0 - 1.0, position.y)*size*0.5;
      gl_Position = projectionMatrix*mv;
      vUv = vec2(position.x, position.y*0.5 + 0.5); vSeed = aSeed;
      vA = a*smoothstep(1.0, 4.0, -mv.z);
      vS = 0.85 + 1.0*pow(max(dot(normalize(p - cameraPosition), uSun), 0.0), 5.0);
    }`;
  const PUFF_F = `
    uniform vec3 uCol; uniform float uT; varying vec2 vUv; varying float vA, vS; varying vec4 vSeed;
    ${NOISE}
    void main(){
      vec2 q = vUv*2.0 - 1.0; float r = dot(q, q);
      if (r > 1.0 || vA < 0.001) discard;
      vec2 np = vUv*2.6 + vSeed.xy*31.0 + vec2(uT*0.05, 0.0);
      float n = fxN(np)*0.6 + fxN(np*2.3)*0.4;
      float a = vA*pow(1.0 - r, 1.6)*(0.45 + 0.75*n);
      gl_FragColor = vec4(uCol*vS, a);
    }`;

  /* ---- glow billboards: many soft additive halos in one instanced draw ---- */
  const GLOW_V = `
    attribute vec4 aCol;
    varying vec2 vQ; varying vec4 vC;
    void main(){
      mat4 im = mat4(1.0);
      #ifdef USE_INSTANCING
        im = instanceMatrix;
      #endif
      vec4 mv = modelViewMatrix*im*vec4(0.0, 0.0, 0.0, 1.0);
      mv.xy += position.xy*length(im[0].xyz);
      vQ = position.xy*2.0; vC = aCol;
      gl_Position = projectionMatrix*mv;
    }`;
  const GLOW_F = `
    varying vec2 vQ; varying vec4 vC;
    void main(){
      float r = length(vQ);
      float g = r < 0.25 ? mix(1.0, 0.55, r/0.25) : (r < 0.6 ? mix(0.55, 0.12, (r - 0.25)/0.35) : mix(0.12, 0.0, clamp((r - 0.6)/0.4, 0.0, 1.0)));
      float a = g*vC.a;
      if (a < 0.002) discard;
      gl_FragColor = vec4(vC.rgb, a);
    }`;
  SW.makeGlowBatch = function (n) {
    const g = new THREE.PlaneGeometry(1, 1), col = new Float32Array(n * 4), attr = new THREE.InstancedBufferAttribute(col, 4);
    attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCol', attr);
    const m = new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const b = new THREE.InstancedMesh(g, m, n); b.frustumCulled = false; b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3();
    b.put = function (i, pos, size, r, gg, bb, a) {
      b.setMatrixAt(i, m4.compose(pos, q, sc.setScalar(Math.max(size, 1e-4))));
      col[i * 4] = r; col[i * 4 + 1] = gg; col[i * 4 + 2] = bb; col[i * 4 + 3] = a;
    };
    b.commit = function () { b.instanceMatrix.needsUpdate = true; attr.needsUpdate = true; };
    return b;
  };

  SW.buildFx = function (S, ship) {
    const scene = S.scene, F = { meshes: [] };
    const common = () => ({ uT: { value: 0 }, uDist: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uCol: { value: new THREE.Color(1, 1, 1) } });
    const mat = (vs, fs, u, defines) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, defines: defines || {}, transparent: true, depthWrite: false });

    const uS = Object.assign(common(), { uLen: { value: 0.05 }, uSize: { value: 0.085 }, uAsp: { value: 1 }, uAlpha: { value: 0.7 }, uBox: { value: new V3(50, 12, 34) } });
    const streaks = mesh(quads(window.SW_LOW ? 1100 : 2400, 77), mat(STREAK_V, STREAK_F, uS), 3);
    const uF = Object.assign(common(), { uWash: { value: 0 }, uSpeed: { value: 0 }, uAge: { value: 0 }, uAlpha: { value: 0.06 }, uC0: { value: new V3() }, uC1: { value: new V3() }, uC2: { value: new V3() } });
    const sheets = mesh(quads(40, 91), mat(PUFF_V, PUFF_F, uF, { FX_KIND: 0 }), 1);
    const uW = Object.assign({}, uF, { uWash: { value: 0 }, uSpeed: uF.uSpeed });
    const wash = mesh(quads(window.SW_LOW ? 180 : 300, 13), mat(PUFF_V, PUFF_F, uW, { FX_KIND: 1 }), 2);
    const uP = Object.assign({}, uF, { uWash: { value: 0 }, uAge: { value: 9 } });
    const puff = mesh(quads(160, 29), mat(PUFF_V, PUFF_F, uP, { FX_KIND: 2 }), 2);
    scene.add(sheets, wash, puff, streaks);
    F.particles = streaks.geometry.instanceCount + 40 + wash.geometry.instanceCount + 160;
    F.meshes.push(sheets, wash, puff, streaks);

    /* ---- lights on the ship: anchors on their parts, drawn as two batches (cores and halos) ---- */
    const LMAX = 12, lamps = [];
    const cores = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), LMAX);
    const halos = SW.makeGlowBatch(LMAX), black = new THREE.Color(0, 0, 0);
    for (let i = 0; i < LMAX; i++) cores.setColorAt(i, black);
    cores.frustumCulled = false; cores.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cores.count = 0; halos.count = 0;
    ship.add(cores, halos); F.meshes.push(halos);
    const lamp = (parent, pos, col, size) => {
      const anchor = new THREE.Object3D(); anchor.position.copy(pos); parent.add(anchor);
      const L = { anchor, base: col.clone(), size, core: 0, halo: 0 };
      lamps.push(L); cores.count = halos.count = lamps.length;
      return L;
    };
    F.lamp = lamp;
    F.nav = []; F.strobes = [];
    F.attachWings = function (wingStar, wingPort) {
      const tip = new V3(-1.85, 6.74, 0);
      F.nav.push(lamp(wingStar, tip, new THREE.Color(0.1, 1, 0.3), 1.1), lamp(wingPort, tip, new THREE.Color(1, 0.08, 0.05), 1.1));
      F.strobes.push(lamp(wingStar, new V3(-2.25, 6.72, 0), new THREE.Color(1, 1, 1), 2.2), lamp(wingPort, new V3(-2.25, 6.72, 0), new THREE.Color(1, 1, 1), 2.2));
    };
    for (const z of [-1.75, 1.75]) F.strobes.push(lamp(ship, new V3(-4.8, 0.87, z), new THREE.Color(1, 0.95, 0.9), 1.6));

    /* landing lights: two spots under the nose throwing pools on the sand */
    F.spots = [];
    const hp = new V3();
    for (const s of [-1, 1]) {
      SW.hull.pt(3.4, -Math.PI / 2 + s * 0.5, 0.17, hp);
      const L = new THREE.SpotLight(0xfff1dc, 0, 26, 0.5, 0.55, SW.C.SPOT_DECAY || 1.4);
      L.position.copy(hp); L.target.position.copy(hp).add(new V3(2.4, -2.2, s * 0.5));
      ship.add(L, L.target);
      const g = lamp(ship, hp.clone().add(new V3(0.02, -0.03, 0)), new THREE.Color(1, 0.94, 0.84), 1.4);
      F.spots.push({ L, g });
    }

    const wpos = new V3(), m4 = new THREE.Matrix4(), tc = new THREE.Color();
    F.update = function (o) {
      lastT = o.time;
      const t = o.time, sun = S.sunDir || wpos.set(0, 1, 0);
      const storm = o.storm || 0;
      F.dist = (F.dist || 0) + (3.5 + o.speed + storm * 16) * o.dt;
      for (const u of [uS, uF]) { u.uT.value = t; u.uDist.value = F.dist; u.uSun.value.copy(sun); u.uCol.value.copy(S.dustCol); }
      uW.uT.value = uP.uT.value = t; uW.uSun.value.copy(sun); uP.uSun.value.copy(sun); uW.uCol.value.copy(S.dustCol); uP.uCol.value.copy(S.dustCol);
      uS.uLen.value = 0.05 + o.speed * 0.05 + storm * 0.9; uS.uAsp.value = o.aspect; uF.uSpeed.value = o.speed;
      uS.uAlpha.value = 0.7 * (1 - 0.25 * S.duskK) * (1 + storm * 2.2);
      uF.uAlpha.value = 0.06 * (1 + storm * 5);
      /* a storm always gets the full grain count and the far veils, whatever the quality tier */
      streaks.geometry.instanceCount = Math.max(1, Math.round(NS * Math.max(qDust, storm * 0.85)));
      sheets.visible = qVeils || storm > 0.05;
      /* footprints fade over a minute */
      for (let i = 0; i < prints.length; i++) {
        const p = prints[i], w = p.born === null ? 0 : 1 - SW.smooth(30, 60, t - p.born);
        S.prints.value[i].set(p.x, p.z, p.r, w);
      }
      /* wash: strong in a hover close to the sand, a long wake at cruise speed */
      const hov = SW.smooth(0.25, 0.9, o.alt) * (1 - SW.smooth(4.5, 9, o.alt)) * Math.min(1, o.thr * 1.8);
      const wake = SW.smooth(6, 30, o.speed) * 0.85;
      uW.uWash.value = Math.max(hov, wake) * (1 - o.ex); wash.visible = uW.uWash.value > 0.005;
      S.wash.value.set(S.occ.value.x, hov * (1 - SW.smooth(0, 6, o.speed)), t, S.wash.value.w);
      /* touchdown puff */
      uP.uAge.value = Math.min(uP.uAge.value + o.dt, 9); puff.visible = uP.uAge.value < 3;
      /* lights: dim by day, bright at dusk; strobes double-flash */
      const k = SW.lerp(0.45, 1, S.duskK), hdr = o.hdr ? 3 : 1;
      for (const n of F.nav) { n.core = 1.6 * hdr * k; n.halo = 0.55 * k; }
      const cyc = (t * 0.75) % 1, flash = (cyc < 0.035 || (cyc > 0.1 && cyc < 0.135)) && !o.reduce ? 1 : 0;
      for (const s of F.strobes) { s.core = (0.15 + flash * 3) * hdr; s.halo = flash * 0.9 * k; }
      const on = o.lights;
      for (const s of F.spots) { s.L.intensity = on * SW.lerp(1.2, 3.2, S.duskK) * (SW.C.SPOT || 1); s.g.core = (0.25 + on * 2.2) * hdr; s.g.halo = on * 0.6 * k; }
      /* write the batches in the ship's own space */
      ship.updateWorldMatrix(true, false);
      for (let i = 0; i < lamps.length; i++) {
        const L = lamps[i];
        L.anchor.updateWorldMatrix(true, false);
        wpos.setFromMatrixPosition(L.anchor.matrixWorld); ship.worldToLocal(wpos);
        cores.setMatrixAt(i, m4.makeTranslation(wpos.x, wpos.y, wpos.z));
        cores.setColorAt(i, tc.copy(L.base).multiplyScalar(L.core));
        halos.put(i, wpos, L.size, L.base.r, L.base.g, L.base.b, L.halo);
      }
      cores.instanceMatrix.needsUpdate = true; if (cores.instanceColor) cores.instanceColor.needsUpdate = true; halos.commit();
    };
    /* quality tiers: fewer grains, no far veils */
    const NS = streaks.geometry.instanceCount, NW = wash.geometry.instanceCount;
    let qDust = 1, qVeils = true;
    F.setQuality = function (dust, veils) {
      qDust = dust; qVeils = !!veils;
      streaks.geometry.instanceCount = Math.max(1, Math.round(NS * dust));
      wash.geometry.instanceCount = Math.max(1, Math.round(NW * Math.min(1, dust + 0.2)));
      sheets.visible = qVeils;
    };
    /* footprints: a ring buffer of dents in the sand, in the ground's own coordinates so they scroll with it */
    const prints = []; let printNext = 0, lastT = 0;
    for (let i = 0; i < 6; i++) prints.push({ x: 0, z: 0, r: 0.6, born: null });
    F.touchdown = function (feet) {
      uP.uAge.value = 0; uP.uWash.value = 1;
      [uP.uC0, uP.uC1, uP.uC2].forEach((u, i) => {
        feet[i].getWorldPosition(u.value); u.value.y = 0.05;
        const p = prints[printNext]; printNext = (printNext + 1) % prints.length;
        p.x = u.value.x - S.ground.position.x; p.z = u.value.z - S.ground.position.z; p.r = i === 2 ? 0.5 : 0.62; p.born = lastT;
      });
    };
    return F;
  };
})();
