/* vapor.js: wingtip vapour. At cruise speed each wingtip sheds a thin white ribbon that streams back with the
   air, widens and fades as it ages, and breaks into wisps. The ship stays put while the ground scrolls under
   it, so the trail's points are carried along by the ground's own movement each frame. Thicker in the damp
   air around dawn and dusk, thinner at midday, torn away by a sandstorm. */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  const N = 72, LIFE = 1.15, STEP = 0.35;
  const VERT = `
    attribute float aU, aV, aId; varying float vU, vV, vId;
    void main(){ vU = aU; vV = aV; vId = aId; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`;
  const FRAG = `
    uniform vec3 uCol; uniform float uA; varying float vU, vV, vId;
    float vh(float x){ return fract(sin(x*12.9898)*43758.5453); }
    float vn(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f); return mix(vh(i), vh(i + 1.0), f); }
    void main(){
      float edge = pow(max(1.0 - vV*vV, 0.0), 1.6);
      float life = smoothstep(0.0, 0.05, vU)*pow(1.0 - vU, 2.0);
      /* young vapour is a continuous thread; older vapour tears into wisps fixed to the air it was shed into */
      float wisp = smoothstep(0.22, 0.72, vn(vId*0.3 + vV*0.9)*0.7 + vn(vId*1.3 - vV*1.7)*0.3);
      float a = uA*edge*life*mix(1.0, wisp, smoothstep(0.06, 0.45, vU));
      if (a < 0.003) discard;
      gl_FragColor = vec4(uCol, a);
      #include <tonemapping_fragment>
      #include <${(SW.C && SW.C.chunkEncode) || 'encodings_fragment'}>
    }`;

  SW.buildVapor = function (scene, wings) {
    const trails = wings.map(() => ({ p: [], age: [], id: [], anchor: new THREE.Object3D(), tip: new V3(), n: 0 }));
    trails.forEach((t, i) => { t.anchor.position.set(-2.2, 6.7, 0); wings[i].add(t.anchor); });
    /* one mesh for both trails: N points each, two vertices per point */
    const V = trails.length * N * 2, pos = new Float32Array(V * 3), aU = new Float32Array(V), aV = new Float32Array(V), aId = new Float32Array(V), idx = [];
    for (let k = 0; k < trails.length; k++) for (let i = 0; i < N - 1; i++) {
      const a = (k * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    for (let v = 0; v < V; v++) aV[v] = v % 2 ? 1 : -1;
    const geo = new THREE.BufferGeometry();
    const P = new THREE.BufferAttribute(pos, 3), U = new THREE.BufferAttribute(aU, 1), I = new THREE.BufferAttribute(aId, 1);
    for (const at of [P, U, I]) if (at.setUsage) at.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', P); geo.setAttribute('aU', U); geo.setAttribute('aV', new THREE.BufferAttribute(aV, 1)); geo.setAttribute('aId', I);
    geo.setIndex(idx);
    const uni = { uCol: { value: new THREE.Color(1, 1, 1) }, uA: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);

    const gPrev = new V3(), d = new V3(), side = new V3(), toCam = new V3(), tan = new V3(), swirl = new V3();
    let started = false, ids = 0, strength = 0;
    /* damp air: most around dawn, again toward dusk */
    const humid = (h) => 0.55 + 0.45 * Math.max(Math.exp(-Math.pow((h - 6.8) / 1.6, 2)), 0.7 * Math.exp(-Math.pow((h - 18.8) / 1.5, 2)));

    function update(o) {
      const dt = o.dt;
      d.copy(o.ground).sub(gPrev); gPrev.copy(o.ground);
      /* the ground wraps round once a period: that jump is not movement */
      if (!started || d.lengthSq() > 900) d.set(0, 0, 0);
      started = true;
      const want = o.on ? SW.smooth(26, 44, o.speed) * (1 - 0.75 * (o.storm || 0)) * humid(o.hour) : 0;
      strength += (want - strength) * (1 - Math.exp(-dt * 3));
      let any = false;
      for (const t of trails) {
        /* carry, sink and age what is already in the air; let go of what has faded */
        for (let i = 0; i < t.n; i++) { t.p[i].add(d); t.p[i].y -= 0.35 * dt; t.age[i] += dt; }
        while (t.n && t.age[t.n - 1] > LIFE) t.n--;
        t.anchor.getWorldPosition(t.tip);
        if (strength > 0.01 && o.speed > 5) {
          /* a new point whenever the newest one has drifted a little way from the tip */
          if (!t.n || t.p[0].distanceTo(t.tip) > STEP) {
            if (t.n === N) t.n--;
            const last = t.p.length > t.n ? t.p.pop() : new V3();
            t.p.unshift(last.copy(t.tip)); t.age.unshift(0); t.id.unshift(ids = (ids + 1) % 4096);
            t.age.length = t.p.length; t.id.length = t.p.length;
            t.n++;
          }
        }
        if (t.n > 1) any = true;
      }
      mesh.visible = any && strength > 0.005;
      if (!mesh.visible) return;
      uni.uA.value = 0.45 * strength * (SW.tune ? SW.tune.vapor : 1);
      /* lit by the sun and the sky together */
      uni.uCol.value.copy(o.sun.color).multiplyScalar(o.sun.intensity * 0.12);
      tan.set(o.hemi.color.r, o.hemi.color.g, o.hemi.color.b).multiplyScalar(o.hemi.intensity * 0.35);
      uni.uCol.value.r += tan.x; uni.uCol.value.g += tan.y; uni.uCol.value.b += tan.z;

      const cam = o.camera.position;
      trails.forEach((t, k) => {
        const n = t.n;
        for (let i = 0; i < N; i++) {
          const v = (k * N + i) * 2;
          if (i >= n) { /* unused points collapse onto the last one, so they draw nothing */
            const q = n ? (i === 0 ? t.tip : t.p[n - 1]) : t.tip;
            pos.set([q.x, q.y, q.z, q.x, q.y, q.z], v * 3); aU[v] = aU[v + 1] = 1; continue;
          }
          /* the newest point is pinned to the tip, so the thread never leaves a gap behind the wing */
          const u = Math.min(1, t.age[i] / LIFE), sw = 0.13 * Math.pow(u, 0.6), ph = t.id[i] * 0.9 + t.age[i] * 16 * (k ? -1 : 1);
          const p = i === 0 ? t.tip : swirl.copy(t.p[i]).add(side.set(0, Math.sin(ph) * sw, Math.cos(ph) * sw));
          const a = t.p[Math.max(0, i - 1)], b = t.p[Math.min(n - 1, i + 1)];
          tan.copy(b).sub(i === 0 ? t.tip : a); if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0);
          toCam.copy(cam).sub(p);
          side.crossVectors(tan, toCam).normalize().multiplyScalar(0.05 + 0.6 * Math.pow(u, 0.8));
          pos.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], v * 3);
          aU[v] = aU[v + 1] = u; aId[v] = aId[v + 1] = t.id[i];
        }
      });
      P.needsUpdate = true; U.needsUpdate = true; I.needsUpdate = true;
    }
    return { mesh, update };
  };
})();
