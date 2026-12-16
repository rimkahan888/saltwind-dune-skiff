/* scene.js: sky, dunes, sun and moon, reflections, the time of day and the sandstorm */
(function () {
  const SW = window.SW, V3 = THREE.Vector3;
  const P = (SW.PERIOD = 300), K = (Math.PI * 2) / P;

  /* Time of day: five hand-tuned keyframes, blended by the hour. The light direction is the sun's,
     or the moon's at night (sunVis 0). lamp: how much the ship's own lights matter; shaft: light-shaft strength. */
  /* Each hour also carries its own look: glow (the band of colour on the horizon toward the sun, which stays
     after sunset), cum (cover of the low cloud layer), and a grade applied after tone mapping: saturation,
     contrast, a tint pushed into the shadows (sh) and one into the highlights (hi), split (how strongly),
     and flare (lens flare strength when the sun is in shot). */
  SW.TOD = {
    night: { h: 4.6, zen: '#060A1C', hor: '#1A2448', haze: '#2C3456', sun: '#9FB4E8', sunI: 0.45, dir: [0.35, 0.55, 0.62], hemS: '#3B4A7A', hemG: '#2A2420', hemI: 0.35, cloud: '#3A4262', cloudA: 0.35, sand: '#8C7462', expo: 1.7, stars: 1, sunVis: 0, lamp: 1, shaft: 0.12,
      glow: '#2A3A78', glowA: 0, cum: 0.22, sat: 0.94, con: 0.12, sh: '#1A2C66', hi: '#B4C4EE', split: 0.42, flare: 0 },
    dawn: { h: 6.8, zen: '#2E4A8A', hor: '#C59BB0', haze: '#F7C6A2', sun: '#FFB98A', sunI: 1.7, dir: [0.9, 0.14, 0.33], hemS: '#9C9CD0', hemG: '#9A6A50', hemI: 0.45, cloud: '#F0C2B4', cloudA: 0.5, sand: '#C49068', expo: 0.98, stars: 0.1, sunVis: 1, lamp: 0.55, shaft: 0.8,
      glow: '#FF9A6A', glowA: 0.55, cum: 0.42, sat: 1.06, con: 0.08, sh: '#3C2F6E', hi: '#FFC9A2', split: 0.36, flare: 0.7 },
    day: { h: 12.5, zen: '#1F4F93', hor: '#86B2DE', haze: '#F1DCC2', sun: '#FFEBD0', sunI: 2.3, dir: [0.5, 0.62, 0.6], hemS: '#A9CBF0', hemG: '#C08A50', hemI: 0.32, cloud: '#F6F0E8', cloudA: 0.38, sand: '#C98A48', expo: 0.86, stars: 0, sunVis: 1, lamp: 0, shaft: 0.15,
      glow: '#FFE2B8', glowA: 0, cum: 0.55, sat: 1.05, con: 0.1, sh: '#24406A', hi: '#FFF1DA', split: 0.16, flare: 0.3 },
    /* late afternoon: the sun low and warm, long shadows, the sand at its most orange */
    golden: { h: 17.2, zen: '#1E4688', hor: '#A2B4CC', haze: '#F6C894', sun: '#FFC27A', sunI: 2.2, dir: [-0.929, 0.292, -0.226], hemS: '#8FA8D8', hemG: '#B07440', hemI: 0.4, cloud: '#F7D9B8', cloudA: 0.45, sand: '#C88444', expo: 0.92, stars: 0, sunVis: 1, lamp: 0.15, shaft: 0.6,
      glow: '#FFB070', glowA: 0.3, cum: 0.6, sat: 1.12, con: 0.12, sh: '#36306A', hi: '#FFB874', split: 0.4, flare: 0.85 },
    dusk: { h: 18.6, zen: '#141A40', hor: '#6E5A96', haze: '#F2A478', sun: '#FFA060', sunI: 2.1, dir: [-0.72, 0.17, -0.52], hemS: '#6E70B4', hemG: '#7A4A38', hemI: 0.55, cloud: '#C98A8E', cloudA: 0.55, sand: '#B98460', expo: 1.05, stars: 1, sunVis: 1, lamp: 1, shaft: 1,
      glow: '#FF7A50', glowA: 0.7, cum: 0.62, sat: 1.1, con: 0.12, sh: '#2B2870', hi: '#FF9C6C', split: 0.46, flare: 0.75 },
    /* after sunset: deep blue overhead, an ember on the western horizon, the ship's lights taking over */
    blue: { h: 19.8, zen: '#0D1744', hor: '#34468A', haze: '#6A74AE', sun: '#9FB0E8', sunI: 0.32, dir: [0.35, 0.55, 0.62], hemS: '#4C5CA0', hemG: '#3A3040', hemI: 0.48, cloud: '#5A5E92', cloudA: 0.4, sand: '#8E7466', expo: 1.45, stars: 0.55, sunVis: 0, lamp: 1, shaft: 0.1,
      glow: '#FF8A50', glowA: 0.5, cum: 0.4, sat: 1.0, con: 0.1, sh: '#18286E', hi: '#B8BEFF', split: 0.5, flare: 0 },
    night2: { h: 21.5, same: 'night' },
  };
  SW.TIME_NAMES = { dawn: 6.8, day: 12.5, golden: 17.2, dusk: 18.6, blue: 19.8, night: 21.5 };
  SW.HOUR_MIN = 5; SW.HOUR_MAX = 22;

  SW.duneH = function (x, z) {
    const ss = SW.smooth;
    const cor = ss(22, 120, Math.abs(z + 8 * Math.sin(x * K * 2)));
    const pad = ss(0, 0.022, (1 - Math.cos(x * K)) / 2);
    const f1 = Math.sin(x * K * 3 + 1.9 * Math.sin(z * 0.021) + 0.8 * Math.sin(z * 0.0067 + 1));
    const tri = Math.asin(SW.clamp(f1, -1, 1)) / (Math.PI / 2);
    const big = SW.lerp(Math.pow(0.5 + 0.5 * f1, 2.2), Math.pow(0.5 + 0.5 * tri, 1.7), 0.6) * 13 * (0.55 + 0.45 * Math.sin(z * 0.013 + x * K + 2));
    const f2 = Math.sin(x * K * 8 + 2.3 * Math.sin(z * 0.05 + 1.3) + z * 0.02);
    const med = Math.pow(0.5 + 0.5 * f2, 1.8) * 2.2;
    const f3 = Math.sin(x * K * 5 + 1.4 * Math.sin(z * 0.09) + 0.7);
    const low = Math.pow(0.5 + 0.5 * f3, 2.0) * 1.0 * pad * (1 - cor);
    const far = ss(160, 420, Math.abs(z)) * 12 * (0.5 + 0.5 * Math.sin(x * K * 2 + z * 0.01));
    return cor * (big + med) + low + far;
  };

  const DUNE_GLSL = `
    float dSS(float a, float b, float x){ float t = clamp((x-a)/(b-a), 0.0, 1.0); return t*t*(3.0-2.0*t); }
    float duneH(float x, float z){
      const float K = ${(Math.PI * 2) / P};
      float cor = dSS(22.0, 120.0, abs(z + 8.0*sin(x*K*2.0)));
      float pad = dSS(0.0, 0.022, (1.0 - cos(x*K))/2.0);
      float f1 = sin(x*K*3.0 + 1.9*sin(z*0.021) + 0.8*sin(z*0.0067 + 1.0));
      float tri = asin(clamp(f1, -1.0, 1.0))/1.5707963;
      float big = mix(pow(max(0.5 + 0.5*f1, 1e-6), 2.2), pow(max(0.5 + 0.5*tri, 1e-6), 1.7), 0.6) * 13.0 * (0.55 + 0.45*sin(z*0.013 + x*K + 2.0));
      float f2 = sin(x*K*8.0 + 2.3*sin(z*0.05 + 1.3) + z*0.02);
      float med = pow(max(0.5 + 0.5*f2, 1e-6), 1.8)*2.2;
      float f3 = sin(x*K*5.0 + 1.4*sin(z*0.09) + 0.7);
      float low = pow(max(0.5 + 0.5*f3, 1e-6), 2.0)*pad*(1.0 - cor);
      float far = dSS(160.0, 420.0, abs(z))*12.0*(0.5 + 0.5*sin(x*K*2.0 + z*0.01));
      return cor*(big + med) + low + far;
    }`;

  const SKY_FRAG = `
    uniform vec3 uZen, uHor, uHaze, uSunDir, uSunCol, uGround, uCloudCol; uniform float uStars, uT, uCloud, uDisc, uSunVis, uStorm;
    uniform vec3 uGlowDir, uGlowCol, uMoonL; uniform float uCum, uMilky; varying vec3 vDir;
    vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
    float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float fb2(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*n2(p); p = mat2(1.6, 1.2, -1.2, 1.6)*p + 7.3; a *= 0.5; } return s/0.97; }
    float fb3(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a*n2(p); p = mat2(1.6, 1.2, -1.2, 1.6)*p + 7.3; a *= 0.5; } return s/0.875; }
    /* the Milky Way: a band round one great circle, clumped, with a dark rift down the middle */
    const vec3 MW_N = vec3(0.3171, 0.5153, -0.7962);
    vec3 skyMilky(vec3 d, float x){
      vec3 t1 = normalize(cross(MW_N, vec3(0.0, 1.0, 0.0))), t2 = cross(MW_N, t1);
      vec2 q = vec2(dot(d, t1), dot(d, t2));
      float core = exp(-x*x/0.010), wide = exp(-x*x/0.07);
      float cl = fb2(q*3.2 + x*7.0 + 3.1), fine = fb3(q*11.0 - x*19.0);
      float rift = smoothstep(0.42, 0.7, fb3(q*5.0 + vec2(x*26.0, 1.7))) * exp(-x*x/0.0035);
      float bulge = 0.45 + 0.75*smoothstep(-0.3, 0.9, dot(q, vec2(0.6, -0.8)));
      float m = (core*(0.35 + 0.95*cl*fine) + wide*0.22*cl) * (1.0 - 0.8*rift) * bulge;
      return mix(vec3(0.64, 0.72, 1.0), vec3(1.0, 0.88, 0.74), core*bulge*0.55) * m;
    }
    /* the moon's face: a lit sphere with darker seas, turned to the phase uMoonL (x right, y up, z toward us) */
    float skyMoon(vec3 d){
      vec3 L = uSunDir, e1 = normalize(cross(L, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, L);
      vec2 p = vec2(dot(d, e1), dot(d, e2))/0.0152;
      float r = length(p);
      if (r > 1.0 || dot(d, L) < 0.0) return 0.0;
      vec3 nrm = vec3(p, sqrt(max(1.0 - r*r, 0.0)));
      float alb = 0.84 - 0.34*smoothstep(0.42, 0.66, fb3(p*1.7 + 4.0)) - 0.07*n2(p*9.0 + 2.0);
      float lit = smoothstep(-0.05, 0.12, dot(nrm, uMoonL));
      return alb*(0.72 + 0.28*nrm.z)*(lit + 0.03)*(1.0 - smoothstep(0.9, 1.0, r));
    }
    /* now and then a meteor: one chance in every nine-second slot, a short streak falling across the dark */
    float skyMeteor(vec3 d, float fw){
      float slot = floor(uT/9.0), t = uT - slot*9.0;
      vec3 r = h33(vec3(slot, 3.7, 11.1));
      if (r.x > 0.4) return 0.0;
      float p = (t - 1.0 - r.y*6.0)/(0.5 + 0.45*r.z);
      if (p < 0.0 || p > 1.0) return 0.0;
      vec3 r2 = h33(vec3(slot, 17.3, 5.9));
      float az = r2.x*6.2832, el = 0.5 + 0.6*r2.y;
      vec3 P0 = vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az));
      vec3 T = normalize(cross(P0, vec3(cos(r2.z*6.2832), 0.0, sin(r2.z*6.2832))));
      if (T.y > 0.0) T = -T;
      vec3 N = normalize(cross(P0, T)), q = d - P0;
      float a = dot(q, T), b = dot(q, N), head = p*0.32, tail = 0.08;
      float along = clamp((a - head + tail)/tail, 0.0, 1.0)*step(a, head);
      float w = max(fw*0.9, 0.0004);
      return along*along*exp(-b*b/(w*w))*sin(3.1416*p)*step(0.0, dot(d, P0));
    }
    void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
      vec3 col = mix(uHor, uZen, pow(h, 0.42));
      col = mix(col, uHaze, pow(1.0-h, 14.0));
      float s = max(dot(d, uSunDir), 0.0);
      /* the glow that stays on the horizon toward the sun around sunrise and sunset */
      vec2 gH = normalize(uGlowDir.xz + vec2(1e-5)), dH = d.xz/max(length(d.xz), 1e-4);
      float ga = max(dot(dH, gH), 0.0);
      col += uGlowCol*pow(1.0 - h, mix(14.0, 3.5, ga*ga))*(0.1 + 0.9*ga*ga*ga);
      if (uStars > 0.0) {
        float fwd = max(length(fwidth(d)), 1e-5), mwx = dot(d, MW_N), core = exp(-mwx*mwx/0.010);
        vec3 g = d*170.0, ci = floor(g), j = h33(ci);
        float r = length(g - normalize(ci + 0.5 + 0.3*(j.zxy - 0.5))*170.0), fw = max(length(fwidth(g)), 1e-3);
        /* stars: one jittered point per cell, drawn as a soft dot of fixed screen size; denser along the Milky Way */
        float on = step(mix(0.993, 0.981, core), j.x) * (0.35 + 0.65*j.y);
        float tw = 0.7 + 0.3*sin(uT*(1.5 + 3.0*j.z) + j.y*40.0);
        float up = smoothstep(0.06, 0.4, d.y);
        col += mix(vec3(1.0, 0.86, 0.72), vec3(0.78, 0.88, 1.0), j.z) * on*tw*(1.0 - smoothstep(0.3*fw, 1.1*fw, r)) * uStars*up*2.2
          * (1.0 - (1.0 - uSunVis)*smoothstep(0.99985, 0.9999, s));
        col += skyMilky(d, mwx)*uStars*uStars*0.065*uMilky*smoothstep(0.03, 0.35, d.y);
        col += vec3(0.85, 0.92, 1.0)*skyMeteor(d, fwd)*smoothstep(0.5, 0.9, uStars)*up*2.5;
      }
      /* high cirrus: noise on a plane above, stretched along the wind */
      if (d.y > 0.0) {
        vec2 cp = d.xz/(d.y + 0.1);
        vec2 q = mat2(0.94, 0.34, -0.34, 0.94)*cp;
        float cl = fb2(q*vec2(0.3, 2.8) + vec2(uT*0.006, 0.0) + fb2(cp*0.6)*0.9);
        cl = smoothstep(0.58, 0.92, cl) * smoothstep(0.015, 0.2, d.y) * (1.0 - 0.6*smoothstep(0.55, 1.0, d.y));
        col = mix(col, uCloudCol + uSunCol*(pow(s, 8.0)*0.3 + pow(s, 60.0)*0.6) + uGlowCol*ga*ga*0.6, cl*uCloud);
      }
      /* low cloud: puffy banks on a nearer plane, lit on the side toward the sun and grey underneath */
      if (d.y > 0.0 && uCum > 0.01) {
        vec2 cp = d.xz/(d.y + 0.07)*0.8 + vec2(uT*0.01, uT*0.003);
        vec2 sd = normalize(uSunDir.xz + vec2(1e-5))*0.14;
        float cov = mix(0.7, 0.5, uCum);
        float n = fb2(cp*0.9)*0.62 + fb3(cp*2.9 + 13.0)*0.38;
        float den = smoothstep(cov, cov + 0.14, n);
        if (den > 0.0) {
          #ifdef SKY_LOW
            float lit = 1.0 - 0.5*smoothstep(cov, cov + 0.3, n);
          #else
            float nb = fb2((cp + sd)*0.9)*0.62 + fb3((cp + sd)*2.9 + 13.0)*0.38;
            float lit = 1.0 - 0.62*smoothstep(cov - 0.04, cov + 0.22, nb);
          #endif
          vec3 base = mix(uHaze, uZen, 0.4)*0.5 + uHor*0.18;
          vec3 top = uCloudCol*1.05 + uSunCol*uSunVis*(0.22*pow(s, 4.0) + 0.6*pow(s, 24.0)) + uGlowCol*ga*ga*0.9;
          vec3 cc = mix(base, top, lit);
          cc = mix(cc, uHaze, pow(1.0 - h, 7.0)*0.75);
          col = mix(col, cc, den*smoothstep(0.02, 0.15, d.y)*min(uCum*1.5, 0.92));
        }
      }
      float disc = smoothstep(0.99986, 0.99991, s);
      vec3 sunT = uSunCol*(disc*uDisc*14.0 + pow(s, 600.0)*1.0 + pow(s, 60.0)*0.25 + pow(s, 8.0)*0.08);
      /* the moon: a paler, smaller glow and its own face, in the same place the sun's disc would be */
      vec3 moonT = mix(uSunCol, vec3(dot(uSunCol, vec3(0.3333))), 0.5)*skyMoon(d)*uDisc*4.0 + uSunCol*(pow(s, 900.0)*0.5 + pow(s, 40.0)*0.05);
      col += mix(moonT, sunT, uSunVis)*(1.0 - uStorm*0.9);
      col = mix(col, uHaze, uStorm*0.85);
      if (d.y < 0.0) col = mix(uHaze, uGround, (1.0 - smoothstep(-0.12, 0.0, d.y)));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <${SW.C.chunkEncode || 'encodings_fragment'}>
    }`;

  /* the moon shows its real phase tonight, kept to at least a fat crescent so there is always a moon to see */
  SW.moonPhase = function (date) {
    const days = ((date || new Date()).getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
    const f = (((days / 29.530588) % 1) + 1) % 1, a = SW.clamp(f * Math.PI * 2, 0.95, Math.PI * 2 - 0.95);
    return new V3(Math.sin(a), 0, -Math.cos(a));
  };

  SW.buildScene = function (canvas) {
    const S = {};
    /* with WebGL2 the scene is drawn into a multisampled HDR target (post.js), so the canvas itself needs no MSAA */
    const gl2 = !!window.WebGL2RenderingContext;
    const renderer = (S.renderer = new THREE.WebGLRenderer({ canvas, antialias: !gl2, powerPreference: 'high-performance' }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (SW.C.output) SW.C.output(renderer); else renderer.outputEncoding = THREE.sRGBEncoding;
    S.post = SW.buildPost ? SW.buildPost(renderer) : null;
    renderer.toneMapping = S.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    S.dropPost = function () {
      if (!S.post) return;
      S.post.dispose(); S.post = null; renderer.setRenderTarget(null); renderer.toneMapping = THREE.ACESFilmicToneMapping;
      scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    };
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = SW.C.shadowType !== undefined ? SW.C.shadowType : THREE.PCFSoftShadowMap;
    const scene = (S.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(0xffffff, 0.0034, 0.045);
    S.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 2000);

    const skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSunDir: { value: new V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uStars: { value: 0 }, uT: { value: 0 }, uCloud: { value: 0 }, uCloudCol: { value: new THREE.Color() }, uDisc: { value: 1 }, uSunVis: { value: 1 }, uStorm: { value: 0 },
      uGlowDir: { value: new V3(1, 0, 0) }, uGlowCol: { value: new THREE.Color(0, 0, 0) }, uCum: { value: 0 }, uMilky: { value: 1 }, uMoonL: { value: SW.moonPhase() } };
    const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, defines: window.SW_LOW ? { SKY_LOW: 1 } : {},
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: SKY_FRAG });
    const sky = (S.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
    sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
    /* the reflections also carry the skyline: a ring of dune crests and a few mesas, lit from the sun's side and
       hazed into the horizon, so paint and glass show the desert rather than a plain gradient below the sky */
    { const N = 96, R = 90, pos = [], idx = [];
      const crest = (a) => 1.6 + 2.4 * Math.pow(0.5 + 0.5 * Math.sin(a * 7 + 1.3), 2) + 1.4 * Math.pow(0.5 + 0.5 * Math.sin(a * 17 + 0.4), 3)
        + 7.5 * Math.max(0, 1 - Math.abs(((a - 1.9 + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.16) + 5.5 * Math.max(0, 1 - Math.abs(((a - 4.4 + Math.PI) % (2 * Math.PI)) - Math.PI) / 0.12);
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a) * R, z = Math.sin(a) * R; pos.push(c, -6, z, c, Math.min(crest(a), 9.5), z); }
      for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const bandMat = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.DoubleSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uGround, uSunDir, uSunCol, uHaze; varying vec3 vP;
          void main(){ vec3 n = normalize(vec3(-vP.x, 55.0, -vP.z)); float lam = max(dot(n, normalize(uSunDir)), 0.0);
            vec3 c = uGround * (0.55 + 0.9 * lam * min(uSunCol, vec3(1.6))); float h = clamp((vP.y + 1.0) / 9.0, 0.0, 1.0);
            gl_FragColor = vec4(mix(c, uHaze, 0.45 - 0.25 * h), 1.0); }` });
      const band = new THREE.Mesh(g, bandMat); band.frustumCulled = false; envScene.add(band); }
    /* parked inside, the reflections come from the hangar: a dim shell, three lamp strips overhead and the bright door */
    const hangarEnv = new THREE.Scene();
    const hgShell = new THREE.MeshBasicMaterial({ color: 0x2c2823, side: THREE.BackSide }), hgDoor = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), hgLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.7) });
    hangarEnv.add(new THREE.Mesh(new THREE.BoxGeometry(44, 16, 44).translate(0, 4.5, 0), hgShell));
    { const d = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), hgDoor); d.position.set(0, 1.5, 21.8); hangarEnv.add(d);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a362f })); f.position.y = -3.4; hangarEnv.add(f);
      for (const z of [-8, 0, 8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 0.9), hgLamp); l.position.set(0, 12.2, z); hangarEnv.add(l); } }
    let indoor = false;
    S.setIndoor = function (on) { on = !!on; if (on === indoor) return; indoor = on; dirty = true; };
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envRT = null;

    const sun = (S.sun = new THREE.DirectionalLight(0xffffff, 3));
    sun.castShadow = true; sun.shadow.mapSize.setScalar(window.SW_LOW ? 1024 : 2048);
    const sc = sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 5; sc.far = 140;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const hemi = (S.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.8)); scene.add(hemi);

    /* dunes: one x-periodic height field so the ground can scroll forever in cruise */
    const geo = window.SW_LOW ? new THREE.PlaneGeometry(1500, 1200, 260, 210).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(1500, 1200, 380, 300).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = SW.duneH(x, z);
      pos.setY(i, h);
      const t = SW.clamp(h / 14, 0, 1), v = 0.9 + 0.16 * t + 0.05 * Math.sin(x * 0.7 + z * 0.3);
      colr[i * 3] = v; colr[i * 3 + 1] = v * (0.97 + 0.03 * t); colr[i * 3 + 2] = v * (0.92 + 0.08 * t);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.computeVertexNormals();
    S.prints = { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, 1, 0)) };
    S.wash = { value: new THREE.Vector4() }; /* x: ship in ground space, y: strength, z: time */
    S.occ = { value: new THREE.Vector4(0, 6, 3, 0) }; /* x: ship position in ground space, yz: half size, w: strength */
    S.cloudSh = { value: new THREE.Vector4(0, 0, 0, 0.6) }; /* xy: drift, z: strength, w: coverage threshold */
    const sandMat = (S.sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 }));
    sandMat.onBeforeCompile = function (sh) {
      sh.uniforms.uOcc = S.occ; sh.uniforms.uWash = S.wash; sh.uniforms.uCS = S.cloudSh; sh.uniforms.uPrints = S.prints; SW.fogUniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vOP; uniform vec4 uOcc, uWash, uCS; uniform vec4 uPrints[6];
        float sH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float sN(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1,0)),f.x), mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x), f.y); }
        float sRip(vec2 p){ float w = sN(p*0.07)*6.0 + sN(p*0.31)*1.5; return sin(p.x*2.6 + w + sin(p.y*0.5)*1.3)*0.5 + sN(p*3.0)*0.35; }
        vec3 sH3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
        ${DUNE_GLSL}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.2, sGl);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mat3(viewMatrix)*normalize(sNW + (sGv - 0.5)*0.9*sGl));
        { float fw = length(fwidth(vOP.xz)); float k = (1.0 - smoothstep(0.08, 0.5, fw))*mix(1.0, 0.3, sLee);
          float e = 0.06; float h0 = sRip(vOP.xz), hx = sRip(vOP.xz+vec2(e,0.0)), hz = sRip(vOP.xz+vec2(0.0,e));
          vec3 g = vec3((hx-h0)/e, 0.0, (hz-h0)/e) * 0.055 * k;
          normal = normalize(normal - mat3(viewMatrix)*g);
          /* rings pushed out across the sand by the thrusters */
          if (uWash.y > 0.001) {
            vec2 wd = vec2(vOP.x - uWash.x, vOP.z - uWash.w); float wr = length(wd);
            float wk = uWash.y*exp(-wr*0.2)*smoothstep(0.8, 2.6, wr)*(1.0 - smoothstep(0.1, 0.4, fw));
            vec2 wg = wd/max(wr, 1e-3)*cos(wr*5.0 - uWash.z*9.0)*0.16*wk;
            normal = normalize(normal - mat3(viewMatrix)*vec3(wg.x, 0.0, wg.y));
          }
          /* footprints: a shallow dish with a pushed-up rim */
          for (int i = 0; i < 6; i++) {
            vec4 pr = uPrints[i]; if (pr.w <= 0.0) continue;
            vec2 dv = vOP.xz - pr.xy; float d = length(dv)/pr.z; if (d > 1.6) continue;
            float e = d - 1.12, dh = (d < 1.0 ? 0.18*d : 0.0) - 2.5*e*exp(-e*e/0.04);
            vec2 pg = dv/max(length(dv), 1e-3)*dh/pr.z*pr.w*(1.0 - smoothstep(0.1, 0.4, fw));
            normal = normalize(normal - mat3(viewMatrix)*vec3(pg.x, 0.0, pg.y));
          } }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        /* exact dune normal from the height field */
        float sE = 0.12, sh0 = duneH(vOP.x, vOP.z);
        vec3 sNW = normalize(vec3(-(duneH(vOP.x + sE, vOP.z) - sh0)/sE, 1.0, -(duneH(vOP.x, vOP.z + sE) - sh0)/sE));
        /* lee side: the slip face away from the wind (wind runs toward -x) is smooth and a touch darker */
        float sLee = (1.0 - smoothstep(-0.3, 0.02, sNW.x))*(1.0 - smoothstep(0.93, 0.995, sNW.y));
        diffuseColor.rgb *= mix(1.0, 0.92, sLee);
        /* glints: a few grains per cell turned toward the sun, faded once a cell is smaller than a pixel */
        vec2 sGc = floor(vOP.xz*26.0); vec3 sGv = sH3(sGc + 0.37);
        float sGl = step(0.975, sGv.z) * (1.0 - smoothstep(0.012, 0.03, length(fwidth(vOP.xz)))) * (1.0 - sLee*0.7);
        diffuseColor.rgb *= 0.93 + 0.1*sN(vOP.xz*0.5) + 0.05*sN(vOP.xz*7.0);
        float sOcc = uOcc.w * pow(1.0 - smoothstep(0.0, 1.0, length(vec2(vOP.x - uOcc.x, vOP.z - uWash.w)/uOcc.yz)), 1.7);
        diffuseColor.rgb *= 1.0 - 0.3*sOcc;
        /* footprints: pressed sand is a little darker */
        for (int i = 0; i < 6; i++) {
          vec4 pr = uPrints[i]; if (pr.w <= 0.0) continue;
          float d = length(vOP.xz - pr.xy)/pr.z;
          diffuseColor.rgb *= 1.0 - 0.12*pr.w*(1.0 - smoothstep(0.55, 1.05, d));
        }`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= 1.0 - sOcc; reflectedLight.indirectSpecular *= 1.0 - sOcc;
        /* shadows of the low clouds drifting over the dunes; kept off the ground round the ship, which they would not shade */
        if (uCS.z > 0.001) {
          vec2 cq = vOP.xz*0.0055 + uCS.xy;
          float cn = sN(cq)*0.5 + sN(cq*2.13 + 7.0)*0.3 + sN(cq*4.37 + 3.0)*0.2;
          float csh = smoothstep(uCS.w, uCS.w + 0.1, cn)*uCS.z*smoothstep(35.0, 80.0, length(vOP.xz - vec2(uOcc.x, uWash.w)));
          reflectedLight.directDiffuse *= 1.0 - csh; reflectedLight.directSpecular *= 1.0 - csh;
        }`);
    };
    const ground = (S.ground = new THREE.Mesh(geo, sandMat));
    ground.receiveShadow = true; scene.add(ground);


    const C = (h) => SW.col(h);
    const KEYS = [], WHITE = new THREE.Color(1, 1, 1), STORM = C('#B07A4C'), STORM_HI = new THREE.Color('#E8B47C');
    for (const n in SW.TOD) {
      const t = SW.TOD[n].same ? Object.assign({}, SW.TOD[SW.TOD[n].same], { h: SW.TOD[n].h }) : SW.TOD[n];
      const d = new V3(t.dir[0], t.dir[1], t.dir[2]).normalize(), o = { h: t.h, az: Math.atan2(d.z, d.x), el: Math.asin(d.y) };
      for (const k of ['zen', 'hor', 'haze', 'sun', 'hemS', 'hemG', 'sand', 'cloud', 'glow']) o[k] = C(t[k]);
      for (const k of ['sunI', 'hemI', 'expo', 'stars', 'cloudA', 'sunVis', 'lamp', 'shaft', 'glowA', 'cum', 'sat', 'con', 'split', 'flare']) o[k] = t[k];
      /* grade tints are applied to the finished picture, so they stay in display (sRGB) values */
      o.sh = new THREE.Color(t.sh); o.hi = new THREE.Color(t.hi);
      KEYS.push(o);
    }
    KEYS.sort((a, b) => a.h - b.h);
    S.sunDir = new V3(); S.dustCol = new THREE.Color(); S.duskK = 0; S.sunVis = 1; S.shaftK = 0; S.storm = 0; S.shaftCol = new THREE.Color();
    S.flareK = 0; S.grade = { sat: 1.05, con: 0.1, split: 0, sh: new THREE.Color(0.5, 0.5, 0.5), hi: new THREE.Color(0.5, 0.5, 0.5) };
    const tmpC = new THREE.Color(), glowAnchor = { am: new V3(), pm: new V3() }, tmpV = new V3(), tmpV2 = new V3();
    { const dn = KEYS.find((k) => k.h > 6 && k.h < 9), dk = KEYS.find((k) => k.h > 18 && k.h < 19);
      glowAnchor.am.set(Math.cos(dn.az), 0, Math.sin(dn.az)); glowAnchor.pm.set(Math.cos(dk.az), 0, Math.sin(dk.az)); }
    function apply(hour, storm) {
      let i = 0; while (i < KEYS.length - 2 && hour > KEYS[i + 1].h) i++;
      const A = KEYS[i], B = KEYS[i + 1], k = SW.smooth(A.h, B.h, hour);
      const mc = (key, out) => out.copy(A[key]).lerp(B[key], k), mn = (key) => A[key] + (B[key] - A[key]) * k;
      let dAz = B.az - A.az; while (dAz > Math.PI) dAz -= Math.PI * 2; while (dAz < -Math.PI) dAz += Math.PI * 2;
      const az = A.az + dAz * k, el = A.el + (B.el - A.el) * k;
      S.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      /* when the sun hands over to the moon the light dims through the middle of the change */
      const swap = A.sunVis !== B.sunVis ? 1 - 0.85 * Math.sin(Math.PI * k) : 1;
      const sunVis = mn('sunVis'), LF = SW.C.LIGHT || 1;
      mc('haze', tmpC).lerp(STORM, storm * 0.55);
      skyU.uHaze.value.copy(tmpC); scene.fog.color.copy(tmpC);
      mc('zen', skyU.uZen.value); mc('hor', skyU.uHor.value); mc('sun', skyU.uSunCol.value); mc('cloud', skyU.uCloudCol.value);
      skyU.uSunDir.value.copy(S.sunDir); mc('sand', skyU.uGround.value).multiplyScalar(0.8);
      skyU.uStars.value = mn('stars') * (1 - storm); skyU.uCloud.value = mn('cloudA') * (1 - storm); skyU.uSunVis.value = sunVis; skyU.uStorm.value = storm;
      mc('sun', sun.color); sun.intensity = mn('sunI') * swap * (1 - 0.65 * storm) * LF;
      mc('hemS', hemi.color); mc('hemG', hemi.groundColor); hemi.intensity = mn('hemI') * (1 + 0.35 * storm) * LF;
      SW.uni.fogSun.value.copy(S.sunDir); mc('sun', SW.uni.fogSunCol.value).multiplyScalar((0.2 + 0.8 * sunVis) * (1 - 0.9 * storm));
      scene.fog.near = 0.0034 * (1 + storm * 7); scene.fog.far = 0.045 * (1 - storm * 0.6);
      mc('sand', sandMat.color); mc('sand', SW.uni.sand.value).multiplyScalar(0.85);
      renderer.toneMappingExposure = mn('expo') * (1 + 0.15 * storm); mc('sand', S.dustCol).lerp(WHITE, 0.35);
      S.duskK = mn('lamp'); S.sunVis = sunVis; S.shaftK = mn('shaft') * swap * (1 - 0.7 * storm); mc('sun', S.shaftCol);
      /* horizon glow: toward the sun while it is up, and toward where it rose or set once the moon takes over */
      tmpV.copy(hour < 12.5 ? glowAnchor.am : glowAnchor.pm).lerp(tmpV2.set(S.sunDir.x, 0, S.sunDir.z).normalize(), sunVis);
      skyU.uGlowDir.value.copy(tmpV); mc('glow', skyU.uGlowCol.value).multiplyScalar(mn('glowA') * (1 - storm));
      SW.uni.fogGlowDir.value.copy(tmpV); SW.uni.fogGlowCol.value.copy(skyU.uGlowCol.value);
      const cum = mn('cum') * (1 - storm); skyU.uCum.value = cum; S.cumBase = cum; S.glowBase.copy(skyU.uGlowCol.value);
      S.cloudSh.value.z = 0.42 * Math.min(cum * 1.5, 1) * (0.25 + 0.75 * sunVis) * swap; S.cloudSh.value.w = SW.lerp(0.66, 0.52, cum); S.csBase = S.cloudSh.value.z;
      const G = S.grade; G.sat = mn('sat') * (1 - 0.22 * storm); G.con = mn('con'); G.split = mn('split') * (1 - 0.6 * storm);
      G.sh.copy(A.sh).lerp(B.sh, k); G.hi.copy(A.hi).lerp(B.hi, k).lerp(STORM_HI, storm * 0.5);
      S.flareK = mn('flare') * sunVis * swap * (1 - storm);
      if (S.post && S.post.grade) { const P = S.post.grade; P.sat = G.sat; P.con = G.con; P.split = G.split; P.sh.copy(G.sh); P.hi.copy(G.hi); }
      S.hour = hour;
    }
    function bakeEnv() {
      if (envRT) envRT.dispose();
      if (indoor) {
        /* the door shows the sky's horizon colour; the shell and floor pick up a little of it by day */
        hgDoor.color.copy(skyU.uHaze.value).multiplyScalar(1.6); const day = Math.min(1, skyU.uHaze.value.r + skyU.uHaze.value.g + skyU.uHaze.value.b);
        hgShell.color.setRGB(0.09, 0.08, 0.07).lerp(hgDoor.color, 0.08 * day);
        envRT = pmrem.fromScene(hangarEnv, 0.02); scene.environment = envRT.texture; return;
      }
      skyU.uDisc.value = 0; envRT = pmrem.fromScene(envScene, 0.015); scene.environment = envRT.texture; skyU.uDisc.value = 1;
    }
    const nameOf = (h) => { let best = 'day', bd = 99; for (const n in SW.TIME_NAMES) { const d = Math.abs(SW.TIME_NAMES[n] - h); if (d < bd) { bd = d; best = n; } } return best; };
    let hFrom = 12.5, hTo = 12.5, hT = 1, stormT = 0, envClock = 0, dirty = true, live = 12.5, liveStorm = 0;
    /* time of day: by name (dawn, day, dusk, night) or by hour; changes ease over a couple of seconds */
    S.setHour = function (h, instant) {
      h = SW.clamp(h, SW.HOUR_MIN, SW.HOUR_MAX); hTo = h; S.time = nameOf(h); S.hourTarget = h;
      if (instant) { hT = 1; live = h; apply(live, liveStorm); bakeEnv(); } else { hFrom = live; hT = 0; }
    };
    S.setTime = function (name, instant) { S.setHour(SW.TIME_NAMES[name] !== undefined ? SW.TIME_NAMES[name] : 12.5, instant); };
    S.setStorm = function (on) { stormT = on ? 1 : 0; S.stormTarget = stormT; };
    /* called every frame; reflections are re-baked a few times a second while the sky moves */
    S.updateTime = function (dt) {
      let moved = false;
      if (hT < 1) {
        hT = Math.min(1, hT + dt / 2.6);
        const e = hT < 0.5 ? 4 * hT * hT * hT : 1 - Math.pow(-2 * hT + 2, 3) / 2;
        live = hFrom + (hTo - hFrom) * e; moved = true;
      }
      if (Math.abs(liveStorm - stormT) > 0.001) { liveStorm += (stormT - liveStorm) * (1 - Math.exp(-dt * 0.9)); if (Math.abs(liveStorm - stormT) < 0.002) liveStorm = stormT; moved = true; }
      S.storm = liveStorm;
      if (!moved && !dirty) return;
      apply(live, liveStorm); envClock += dt; dirty = moved;
      if (envClock > 0.25 || !moved) { envClock = 0; bakeEnv(); dirty = false; }
    };
    S.cumBase = 0; S.csBase = 0; S.glowBase = new THREE.Color();
    S.tickSky = function (t) {
      skyU.uT.value = t; S.cloudSh.value.x = t * 0.02; S.cloudSh.value.y = t * 0.007;
      /* the tuning panel's sky sliders, applied over what the hour set */
      const T = SW.tune; if (!T) return;
      S.cloudSh.value.z = S.csBase * T.cloudSh; skyU.uCum.value = Math.min(1, S.cumBase * T.clouds); skyU.uMilky.value = T.milky;
      skyU.uGlowCol.value.copy(S.glowBase).multiplyScalar(T.glow); SW.uni.fogGlowCol.value.copy(skyU.uGlowCol.value);
    };
    /* quality tiers can shrink the shadow map; three re-creates it at the next render */
    S.setShadowSize = function (n) {
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.setScalar(n);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    };
    /* half: half-width of the area that receives sun shadows. It widens when the camera pulls back,
       so the platform and hangar are shadowed in wide shots without costing sharpness up close. */
    S.placeSun = function (y, cz, half) {
      half = half || 15;
      sun.target.position.set(0, y, cz || 0); sun.position.copy(S.sunDir).multiplyScalar(60 + half).add(sun.target.position);
      if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.far = 140 + half * 2; sc.updateProjectionMatrix(); }
    };
    return S;
  };
})();
