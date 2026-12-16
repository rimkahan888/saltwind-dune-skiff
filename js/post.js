/* post.js: HDR scene target with MSAA, then ambient occlusion, light shafts, depth of field, heat haze, bloom,
   filmic tone map, grade, sharpen and grain */
(function () {
  const SW = window.SW;
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  /* 4 bilinear taps = a 4x4 box. With PP_PRE it also keeps only what is brighter than the threshold,
     and weights each tap by 1/(1+brightness) so one hot pixel cannot flicker the whole bloom. */
  const DOWN = `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr, uKnee; varying vec2 vUv;
    vec4 ppTap(vec2 o){
      vec3 c = max(texture2D(tSrc, vUv + o*uTexel).rgb, vec3(0.0));
      #ifdef PP_PRE
        c = min(c, vec3(48.0));
        float m = max(c.r, max(c.g, c.b));
        float s = clamp(m - uThr + uKnee, 0.0, 2.0*uKnee); s = s*s/(4.0*uKnee + 1e-4);
        c *= max(s, m - uThr)/max(m, 1e-4);
        return vec4(c, 1.0)/(1.0 + max(c.r, max(c.g, c.b)));
      #else
        return vec4(c, 1.0);
      #endif
    }
    void main(){
      vec4 a = ppTap(vec2(-1.0,-1.0)) + ppTap(vec2(1.0,-1.0)) + ppTap(vec2(-1.0,1.0)) + ppTap(vec2(1.0,1.0));
      gl_FragColor = vec4(a.rgb/max(a.a, 1e-4), 1.0);
    }`;
  /* 3x3 tent of the smaller level, added to the current one */
  const UP = `
    uniform sampler2D tLow, tCur; uniform vec2 uTexel; varying vec2 vUv;
    void main(){
      vec2 d = uTexel;
      vec3 s = texture2D(tLow, vUv).rgb*4.0;
      s += (texture2D(tLow, vUv+vec2(d.x,0.0)).rgb + texture2D(tLow, vUv-vec2(d.x,0.0)).rgb + texture2D(tLow, vUv+vec2(0.0,d.y)).rgb + texture2D(tLow, vUv-vec2(0.0,d.y)).rgb)*2.0;
      s += texture2D(tLow, vUv+d).rgb + texture2D(tLow, vUv-d).rgb + texture2D(tLow, vUv+vec2(d.x,-d.y)).rgb + texture2D(tLow, vUv+vec2(-d.x,d.y)).rgb;
      gl_FragColor = vec4(s/16.0 + texture2D(tCur, vUv).rgb, 1.0);
    }`;
  /* scene + bloom, ACES filmic (same curve three.js uses), small grade, sRGB encode */
  const COMP = `
    #include <packing>
    uniform sampler2D tScene, tBloom; uniform float uExpo, uBloom, uSat, uCon, uAsp, uT; varying vec2 vUv;
    uniform vec4 uHz[PP_HZ]; uniform vec2 uHzR[PP_HZ];
    uniform sampler2D tDepth, tBlur, tAO, tShaft; uniform float uDof, uFocus, uNear, uFar, uAO, uShaft; uniform vec3 uShaftCol; uniform vec4 uPhoto;
    uniform vec3 uShTint, uHiTint; uniform float uSplit; uniform vec4 uPhoto2;
    uniform sampler2D tSunMask; uniform vec2 uSun; uniform float uFlare; uniform vec3 uFlareCol;
    uniform float uShim, uDirt;
    uniform float uMB, uMBShip2; uniform vec3 uMBVel; uniform mat4 uMBInvProj, uMBCam, uMBVP, uMBShipInv, uMBShip2Inv;
    /* distance from the camera, unpacked with three's own functions (the packing changed in r16x) */
    float ppDist(vec2 uv){ return -perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tDepth, uv)), uNear, uFar); }
    /* heat haze: each exhaust is a capsule on screen (nozzle to tip, widening); inside it the scene is
       sampled through a rippling offset that streams away from the nozzle */
    vec2 ppHaze(vec2 uv){
      vec2 off = vec2(0.0), k = vec2(uAsp, 1.0);
      for (int i = 0; i < PP_HZ; i++) {
        if (uHzR[i].y <= 0.0) continue;
        vec2 pa = (uv - uHz[i].xy)*k, ba = (uHz[i].zw - uHz[i].xy)*k;
        float L = max(length(ba), 1e-5); vec2 dir = ba/L;
        float t = clamp(dot(pa, dir)/L, 0.0, 1.0), r0 = max(uHzR[i].x, 1e-4), r = r0*(1.0 + t*1.6);
        float m = (1.0 - smoothstep(0.0, r, length(pa - ba*t))) * smoothstep(0.0, 0.06, t) * (1.0 - t);
        if (m <= 0.0) continue;
        float a = dot(pa, dir)/r0, c = dot(pa, vec2(-dir.y, dir.x))/r0;
        vec2 w = vec2(sin(a*5.0 - uT*16.0 + sin(c*4.0 + uT*3.0)*1.4), cos(a*3.7 - uT*11.0 + c*3.1));
        off += w*m*uHzR[i].y*r0*0.05;
      }
      return off/k;
    }
    /* lens flare: soft ghosts on the line from the sun through the centre of the frame, and a faint ring
       round the sun. Scaled by how much open sky the shaft mask finds round the sun, so it fades as the ship
       or a dune covers it. */
    float ppGhost(vec2 uv, vec2 c, float r, vec2 k){ float d = length((uv - c)*k); return smoothstep(r, r*0.5, d)*(0.55 + 0.45*smoothstep(r*0.35, r*0.95, d)); }
    vec3 ppFlare(vec2 uv){
      vec2 k = vec2(uAsp, 1.0), o1 = vec2(0.012/uAsp, 0.0), o2 = vec2(0.0, 0.012);
      float open = texture2D(tSunMask, uSun).r*0.4 + (texture2D(tSunMask, uSun + o1).r + texture2D(tSunMask, uSun - o1).r + texture2D(tSunMask, uSun + o2).r + texture2D(tSunMask, uSun - o2).r)*0.15;
      if (open < 0.01) return vec3(0.0);
      vec2 sv = uSun - 0.5; vec3 f = vec3(0.0);
      f += vec3(1.0, 0.78, 0.5)*ppGhost(uv, 0.5 - sv*0.42, 0.03, k)*0.5;
      f += vec3(0.55, 0.8, 1.0)*ppGhost(uv, 0.5 - sv*0.85, 0.065, k)*0.22;
      f += vec3(0.7, 1.0, 0.75)*ppGhost(uv, 0.5 - sv*1.3, 0.02, k)*0.6;
      f += vec3(1.0, 0.62, 0.85)*ppGhost(uv, 0.5 - sv*1.85, 0.12, k)*0.12;
      float dr = length((uv - uSun)*k);
      f += vec3(0.6, 0.82, 1.0)*exp(-pow((dr - 0.3)/0.014, 2.0))*0.08;
      return f*uFlareCol*uFlare*open;
    }
    /* motion blur: in cruise the world streams past the ship. Each pixel's point in the world is rebuilt from
       depth, moved back by the ground's travel over the shutter time, and the scene is averaged along that path
       on screen. The ship's own box stays sharp, the sky does not move, and samples from anything much nearer
       than the pixel are skipped so the hull does not smear into what is behind it. */
    vec3 ppBlur(vec2 uv, vec3 c0){
      float d = unpackRGBAToDepth(texture2D(tDepth, vUv));
      if (d >= 0.9999) return c0;
      float vz = perspectiveDepthToViewZ(d, uNear, uFar);
      vec4 v = uMBInvProj*vec4(vUv*2.0 - 1.0, -1.0, 1.0); v.xyz /= v.w;
      vec3 w = (uMBCam*vec4(v.xyz*(vz/v.z), 1.0)).xyz;
      vec3 sp = (uMBShipInv*vec4(w, 1.0)).xyz - vec3(0.4, 0.3, 0.0);
      float keep = smoothstep(0.4, 2.5, length(max(abs(sp) - vec3(5.6, 2.4, 10.2), 0.0)));
      if (uMBShip2 > 0.5) { vec3 s2 = (uMBShip2Inv*vec4(w, 1.0)).xyz - vec3(0.4, 0.3, 0.0); keep *= smoothstep(0.4, 2.5, length(max(abs(s2) - vec3(5.6, 2.4, 10.2), 0.0))); }
      vec4 a = uMBVP*vec4(w, 1.0), b = uMBVP*vec4(w - uMBVel, 1.0);
      vec2 mv = (a.xy/a.w - b.xy/b.w)*0.5*keep*uMB;
      float l = length(mv);
      if (l < 0.0008) return c0;
      mv *= min(1.0, 0.022/l);
      vec3 s = vec3(0.0); float ws = 0.0;
      for (int i = 0; i < 8; i++) {
        vec2 tu = uv + mv*(float(i)/7.0 - 0.5);
        float k = step(-vz*0.75, ppDist(tu));
        s += max(texture2D(tScene, tu).rgb, vec3(0.0))*k; ws += k;
      }
      return ws > 0.5 ? s/ws : c0;
    }
    vec3 ppFit(vec3 v){ vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return a/b; }
    void main(){
      vec2 suv = vUv + ppHaze(vUv);
      /* noon heat shimmer: sand and props from about 50 m out ripple in a fine horizontal wave */
      if (uShim > 0.001) { float d0 = unpackRGBAToDepth(texture2D(tDepth, vUv));
        if (d0 < 0.9999) { float dd = -perspectiveDepthToViewZ(d0, uNear, uFar), m = smoothstep(45.0, 180.0, dd)*(1.0 - smoothstep(900.0, 1600.0, dd));
          suv.x += sin(vUv.y*720.0 + uT*7.0 + sin(vUv.x*31.0 + uT*1.3)*2.0)*0.0008*uShim*m; suv.y += sin(vUv.x*410.0 - uT*5.0 + vUv.y*90.0)*0.00045*uShim*m; } }
      vec3 c = max(texture2D(tScene, suv).rgb, vec3(0.0));
      if (uMB > 0.001) c = ppBlur(suv, c);
      if (uAO > 0.001) c *= mix(1.0, texture2D(tAO, vUv).r, uAO);
      if (uShaft > 0.001) c += texture2D(tShaft, vUv).r*uShaftCol*uShaft;
      if (uDof > 0.001) {
        /* far blur only: everything well behind the focus point melts into a soft background */
        float coc = smoothstep(uFocus*1.12, uFocus*2.4, ppDist(vUv))*uDof;
        c = mix(c, max(texture2D(tBlur, vUv).rgb, vec3(0.0)), coc);
      }
      /* lens dirt: the bloom catches smudges and specks on the lens, mostly when the sun is in view or at night */
      { vec3 bl = texture2D(tBloom, vUv).rgb*uBloom; float dirt = 0.0;
        if (uDirt > 0.001) { vec2 q = vUv*vec2(uAsp, 1.0); float sm = 0.0, a = 0.5; vec2 pp = q*2.3;
          for (int i = 0; i < 3; i++) { vec2 ii = floor(pp), ff = fract(pp); ff = ff*ff*(3.0 - 2.0*ff); float n = mix(mix(fract(sin(dot(ii, vec2(12.9, 78.2)))*43758.5), fract(sin(dot(ii + vec2(1.0, 0.0), vec2(12.9, 78.2)))*43758.5), ff.x), mix(fract(sin(dot(ii + vec2(0.0, 1.0), vec2(12.9, 78.2)))*43758.5), fract(sin(dot(ii + vec2(1.0, 1.0), vec2(12.9, 78.2)))*43758.5), ff.x), ff.y); sm += n*a; a *= 0.5; pp *= 2.1; }
          vec2 cell = floor(q*28.0), fc = fract(q*28.0) - 0.5; float rnd = fract(sin(dot(cell, vec2(91.7, 23.1)))*1731.3), sp = rnd > 0.93 ? 1.0 - smoothstep(0.05, 0.22 + 0.12*fract(rnd*7.0), length(fc)) : 0.0;
          dirt = (smoothstep(0.45, 0.85, sm)*0.8 + sp*0.9)*uDirt; }
        c += bl*(1.0 + dirt*4.0); }
      if (uFlare > 0.001) c += ppFlare(vUv);
      c *= uExpo/0.6*uPhoto.x;
      c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777)*c;
      c = ppFit(c);
      c = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602)*c;
      c = clamp(c, 0.0, 1.0);
      c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c));
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);
      c = mix(c, c*c*(3.0 - 2.0*c), uCon);
      /* the hour's grade: a tint into the shadows and another into the highlights, each with its brightness
         taken out so only the colour moves */
      if (uSplit > 0.001) {
        vec3 lw = vec3(0.299, 0.587, 0.114); float gl = clamp(dot(c, lw), 0.0, 1.0);
        vec3 tS = uShTint - dot(uShTint, lw), tH = uHiTint - dot(uHiTint, lw);
        c += (tS*(1.0 - gl)*(1.0 - gl)*1.2 + tH*gl*gl*0.8)*uSplit*0.5;
      }
      /* photo-mode looks: warmth, black and white, faded film */
      c *= vec3(1.0 + 0.09*uPhoto.y, 1.0 + 0.01*uPhoto.y, 1.0 - 0.1*uPhoto.y);
      c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), uPhoto.z);
      c = mix(c, c*0.84 + 0.07, uPhoto.w);
      /* more looks: teal shadows with orange highlights, extra contrast, saturation up or down */
      { float pl = dot(c, vec3(0.299, 0.587, 0.114));
        c += (vec3(-0.05, 0.01, 0.07)*(1.0 - pl) + vec3(0.07, 0.015, -0.07)*pl)*uPhoto2.x;
        c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.0 + uPhoto2.z);
        c = clamp(c, 0.0, 1.0); c = mix(c, c*c*(3.0 - 2.0*c), uPhoto2.y); }
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`;
  /* halo-free sharpen, vignette, grain (which also dithers away sky banding) */
  const FINAL = `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uSharp, uVig, uGrain, uTime, uAA; varying vec2 vUv;
    float ppH(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb;
      vec3 n = texture2D(tSrc, vUv + vec2(0.0, uTexel.y)).rgb, s = texture2D(tSrc, vUv - vec2(0.0, uTexel.y)).rgb;
      vec3 e = texture2D(tSrc, vUv + vec2(uTexel.x, 0.0)).rgb, w = texture2D(tSrc, vUv - vec2(uTexel.x, 0.0)).rgb;
      vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
      /* edge smoothing: where the neighbours differ a lot, blend along the edge (not across it), and sharpen less there.
         Calms the crawl on thin grates, wires and ribs that the multisampling alone leaves */
      const vec3 L = vec3(0.299, 0.587, 0.114); float lc = dot(c, L), ln = dot(n, L), ls = dot(s, L), le = dot(e, L), lw = dot(w, L);
      float range = max(max(lc, max(ln, ls)), max(le, lw)) - min(min(lc, min(ln, ls)), min(le, lw)), aa = 0.0;
      if (uAA > 0.001 && range > 0.05 + 0.15*max(lc, max(le, ln))) {
        vec2 dir = vec2(-(ln - ls), le - lw); float dl = length(dir);
        if (dl > 1e-4) { dir = dir/dl*uTexel;
          vec3 a1 = 0.5*(texture2D(tSrc, vUv + dir*0.5).rgb + texture2D(tSrc, vUv - dir*0.5).rgb), a2 = 0.5*a1 + 0.25*(texture2D(tSrc, vUv + dir*1.6).rgb + texture2D(tSrc, vUv - dir*1.6).rgb);
          aa = uAA*0.7*smoothstep(0.05, 0.25, range); c = mix(c, a2, aa); } }
      c = clamp(c + (c*4.0 - n - s - e - w)*uSharp*(1.0 - aa), lo, hi);
      c *= 1.0 - uVig*smoothstep(0.45, 1.0, length(vUv - 0.5)*1.4142);
      float g = ppH(gl_FragCoord.xy + fract(uTime)*vec2(61.7, 113.3)) - 0.5;
      c += g*uGrain*(1.0 - 0.6*dot(c, vec3(0.299, 0.587, 0.114)));
      gl_FragColor = vec4(c, 1.0);
    }`;

  /* ---- screen-space ambient occlusion, half resolution, from the packed depth pass ---- */
  const DEPTH_FN = `
    #include <packing>
    uniform sampler2D tDepth; uniform float uNear, uFar;
    float ppZ(vec2 uv){ return perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tDepth, uv)), uNear, uFar); }`;
  const AO = DEPTH_FN + `
    uniform vec2 uTexel; uniform mat4 uProj, uInvProj; uniform float uRadius; uniform vec3 uKernel[12]; varying vec2 vUv;
    vec3 ppPos(vec2 uv, float z){ vec4 v = uInvProj*vec4(uv*2.0 - 1.0, -1.0, 1.0); v.xyz /= v.w; return v.xyz*(z/v.z); }
    float ppH(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
    void main(){
      float d = unpackRGBAToDepth(texture2D(tDepth, vUv));
      if (d >= 0.9999) { gl_FragColor = vec4(1.0); return; }
      float z = perspectiveDepthToViewZ(d, uNear, uFar);
      vec3 p = ppPos(vUv, z);
      vec2 ox = vec2(uTexel.x, 0.0), oy = vec2(0.0, uTexel.y);
      vec3 pr = ppPos(vUv + ox, ppZ(vUv + ox)), pl = ppPos(vUv - ox, ppZ(vUv - ox));
      vec3 pu = ppPos(vUv + oy, ppZ(vUv + oy)), pd = ppPos(vUv - oy, ppZ(vUv - oy));
      vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl;
      vec3 dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;
      vec3 n = normalize(cross(dx, dy)); if (dot(n, -p) < 0.0) n = -n;
      float a = ppH(gl_FragCoord.xy)*6.2832; vec3 rv = vec3(cos(a), sin(a), 0.0);
      vec3 t = normalize(rv - n*dot(rv, n)); mat3 tbn = mat3(t, cross(n, t), n);
      float occ = 0.0;
      for (int i = 0; i < 12; i++) {
        vec3 s = p + tbn*uKernel[i]*uRadius;
        vec4 c = uProj*vec4(s, 1.0); vec2 su = c.xy/c.w*0.5 + 0.5;
        float sz = ppZ(su);
        occ += (sz >= s.z + 0.02 ? 1.0 : 0.0)*smoothstep(0.0, 1.0, uRadius/abs(p.z - sz));
      }
      float fade = 1.0 - smoothstep(35.0, 70.0, -z);
      gl_FragColor = vec4(vec3(1.0 - occ/12.0*fade), 1.0);
    }`;
  /* depth-aware 5x5 blur so the occlusion does not bleed across silhouettes */
  const AO_BLUR = DEPTH_FN + `
    uniform sampler2D tAO; uniform vec2 uTexel; varying vec2 vUv;
    void main(){
      float z0 = ppZ(vUv), s = 0.0, w = 0.0;
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec2 uv = vUv + vec2(float(x), float(y))*uTexel;
        float k = exp(-abs(ppZ(uv) - z0)*3.0);
        s += texture2D(tAO, uv).r*k; w += k;
      }
      gl_FragColor = vec4(vec3(s/max(w, 1e-4)), 1.0);
    }`;
  /* ---- light shafts: open sky round the sun, smeared toward it (quarter resolution) ---- */
  const SHAFT_MASK = `
    #include <packing>
    uniform sampler2D tDepth; uniform vec2 uSun; uniform float uAsp; varying vec2 vUv;
    void main(){
      float sky = step(0.9999, unpackRGBAToDepth(texture2D(tDepth, vUv)));
      float g = pow(max(0.0, 1.0 - length((vUv - uSun)*vec2(uAsp, 1.0))/0.65), 2.0);
      gl_FragColor = vec4(vec3(sky*g), 1.0);
    }`;
  const SHAFT = `
    uniform sampler2D tMask; uniform vec2 uSun; varying vec2 vUv;
    void main(){
      vec2 dir = (vUv - uSun)*0.9/40.0, uv = vUv; float s = 0.0, w = 1.0;
      for (int i = 0; i < 40; i++) { uv -= dir; s += texture2D(tMask, uv).r*w; w *= 0.962; }
      gl_FragColor = vec4(vec3(s*0.055), 1.0);
    }`;

  SW.POST = { threshold: 2.0, knee: 0.6, bloom: 0.16, sat: 1.05, contrast: 0.1, sharpen: 0.16, vignette: 0.2, grain: 0.022, levels: 5 };

  SW.buildPost = function (renderer) {
    const gl = renderer.getContext();
    if (renderer.capabilities.isWebGL2 === false || !(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext)) return null;
    const O = SW.POST, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    const mk = (frag, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false });
    const V2 = () => ({ value: new THREE.Vector2() }), T = () => ({ value: null });
    const mPre = mk(DOWN, { tSrc: T(), uTexel: V2(), uThr: { value: O.threshold }, uKnee: { value: O.knee } }, { PP_PRE: 1 });
    const mDown = mk(DOWN, { tSrc: T(), uTexel: V2(), uThr: { value: 0 }, uKnee: { value: 0 } });
    const mUp = mk(UP, { tLow: T(), tCur: T(), uTexel: V2() });
    const HZ = 9, hz = [], hzr = [];
    for (let i = 0; i < HZ; i++) { hz.push(new THREE.Vector4()); hzr.push(new THREE.Vector2()); }
    const mComp = mk(COMP, { tScene: T(), tBloom: T(), uExpo: { value: 1 }, uBloom: { value: O.bloom }, uSat: { value: O.sat }, uCon: { value: O.contrast },
      uAsp: { value: 1 }, uT: { value: 0 }, uHz: { value: hz }, uHzR: { value: hzr },
      tDepth: T(), tBlur: T(), uDof: { value: 0 }, uFocus: { value: 20 }, uNear: { value: 0.5 }, uFar: { value: 2000 },
      tAO: T(), uAO: { value: 0 }, uPhoto: { value: new THREE.Vector4(1, 0, 0, 0) }, tShaft: T(), uShaft: { value: 0 }, uShaftCol: { value: new THREE.Color(1, 0.8, 0.6) },
      uShTint: { value: new THREE.Color(0.5, 0.5, 0.5) }, uHiTint: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSplit: { value: 0 }, uPhoto2: { value: new THREE.Vector4(0, 0, 0, 0) },
      tSunMask: T(), uSun: V2(), uFlare: { value: 0 }, uFlareCol: { value: new THREE.Color(1, 0.85, 0.7) },
      uShim: { value: 0 }, uDirt: { value: 0 }, uMB: { value: 0 }, uMBVel: { value: new THREE.Vector3() }, uMBInvProj: { value: new THREE.Matrix4() }, uMBCam: { value: new THREE.Matrix4() }, uMBVP: { value: new THREE.Matrix4() }, uMBShipInv: { value: new THREE.Matrix4() }, uMBShip2: { value: 0 }, uMBShip2Inv: { value: new THREE.Matrix4() } }, { PP_HZ: HZ });
    const kernel = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * 2.399963) % (Math.PI * 2), zc = 0.15 + 0.85 * ((i * 0.618034) % 1), rr = Math.sqrt(1 - zc * zc), sc = 0.15 + 0.85 * Math.pow((i + 1) / 12, 2);
      kernel.push(new THREE.Vector3(Math.cos(a) * rr * sc, Math.sin(a) * rr * sc, zc * sc));
    }
    const depthU = () => ({ tDepth: T(), uNear: { value: 0.5 }, uFar: { value: 2000 } });
    const mAO = mk(AO, Object.assign(depthU(), { uTexel: V2(), uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uRadius: { value: 0.6 }, uKernel: { value: kernel } }));
    const mAOBlur = mk(AO_BLUR, Object.assign(depthU(), { tAO: T(), uTexel: V2() }));
    const mMask = mk(SHAFT_MASK, { tDepth: T(), uSun: V2(), uAsp: { value: 1 } });
    const mShaft = mk(SHAFT, { tMask: T(), uSun: V2() });
    const mFinal = mk(FINAL, { tSrc: T(), uTexel: V2(), uSharp: { value: O.sharpen }, uVig: { value: O.vignette }, uGrain: { value: O.grain }, uTime: { value: 0 }, uAA: { value: 1 } });

    const hdr = (w, h, o) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, o || {}));
    let rtScene = null, rtLDR = null, rtDepth = null, blurA = null, blurB = null, aoA = null, aoB = null, shA = null, shB = null, down = [], up = [], W = 0, H = 0;
    const free = () => { [rtScene, rtLDR, rtDepth, blurA, blurB, aoA, aoB, shA, shB].concat(down, up).forEach((t) => t && t.dispose()); down = []; up = []; };
    /* extra passes the app switches on per quality tier: occlusion strength, shaft strength and the sun on screen */
    const extra = { dirt: 0, shim: 0, ao: 0, shaft: 0, sunUV: new THREE.Vector2(0.5, 0.5), shaftCol: new THREE.Color(1, 0.8, 0.6), flare: 0, look: 1,
      /* motion blur: strength, the ground's travel over the shutter time, and the ship's inverse world matrix */
      mb: 0, mbVel: new THREE.Vector3(), mbShipInv: new THREE.Matrix4(), mbShip2: 0, mbShip2Inv: new THREE.Matrix4() };
    /* the hour's grade, written by scene.js; extra.look fades it out for the study render modes */
    const grade = { sat: O.sat, con: O.contrast, split: 0, sh: new THREE.Color(0.5, 0.5, 0.5), hi: new THREE.Color(0.5, 0.5, 0.5) }, FLARE_W = new THREE.Color(1, 1, 1);
    const dof = { amount: 0, focus: 20, hide: [] }, depthMat = SW.makeDepth(), cc = new THREE.Color();
    const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, cam); };

    const P = {};
    P.setSize = function (w, h) {
      w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
      if (w === W && h === H) return;
      free(); W = w; H = h;
      rtScene = hdr(w, h, { depthBuffer: true, samples: window.SW_LOW ? 2 : 4 });
      rtLDR = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      rtDepth = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      blurA = hdr(Math.max(2, w >> 1), Math.max(2, h >> 1)); blurB = hdr(Math.max(2, w >> 2), Math.max(2, h >> 2));
      const ld = (ww, hh) => new THREE.WebGLRenderTarget(Math.max(2, ww), Math.max(2, hh), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      aoA = ld(w >> 1, h >> 1); aoB = ld(w >> 1, h >> 1); shA = ld(w >> 2, h >> 2); shB = ld(w >> 2, h >> 2);
      let lw = w, lh = h;
      for (let i = 0; i < O.levels; i++) {
        lw = Math.max(2, lw >> 1); lh = Math.max(2, lh >> 1);
        down.push(hdr(lw, lh)); if (i < O.levels - 1) up.push(hdr(lw, lh));
        if (Math.min(lw, lh) <= 8) break;
      }
      up.length = Math.max(0, down.length - 1);
    };
    P.render = function (scene, camera, time, scissor) {
      /* no targets yet: draw straight to the screen until the chain has a size */
      if (!rtLDR) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      if (!rtScene) return;
      renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
      const useDof = dof.amount > 0.01, useAO = extra.ao > 0.01, useShaft = extra.shaft > 0.01, useMB = extra.mb > 0.01 && extra.mbVel.lengthSq() > 1e-4, useShim = extra.shim > 0.01;
      if (useDof || useAO || useShaft || useMB || useShim) {
        /* half-res depth of the solid scene (particles, glows and glass hidden), drawn without redoing shadows */
        const hidden = []; for (const o of dof.hide) if (o.visible) { o.visible = false; hidden.push(o); }
        const ov = scene.overrideMaterial, ca = renderer.getClearAlpha(), au = renderer.shadowMap.autoUpdate;
        renderer.getClearColor(cc); scene.overrideMaterial = depthMat; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0xffffff, 1);
        renderer.setRenderTarget(rtDepth); renderer.render(scene, camera);
        renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = au; scene.overrideMaterial = ov; for (const o of hidden) o.visible = true;
      }
      if (useDof) {
        mDown.uniforms.tSrc.value = rtScene.texture; mDown.uniforms.uTexel.value.set(1 / W, 1 / H); pass(mDown, blurA);
        mDown.uniforms.tSrc.value = blurA.texture; mDown.uniforms.uTexel.value.set(1 / blurA.width, 1 / blurA.height); pass(mDown, blurB);
      }
      for (const m of [mAO, mAOBlur]) { m.uniforms.tDepth.value = rtDepth.texture; m.uniforms.uNear.value = camera.near; m.uniforms.uFar.value = camera.far; m.uniforms.uTexel.value.set(1 / rtDepth.width, 1 / rtDepth.height); }
      if (useAO) {
        mAO.uniforms.uProj.value.copy(camera.projectionMatrix); mAO.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        pass(mAO, aoA); mAOBlur.uniforms.tAO.value = aoA.texture; pass(mAOBlur, aoB);
      }
      if (useShaft) {
        mMask.uniforms.tDepth.value = rtDepth.texture; mMask.uniforms.uSun.value.copy(extra.sunUV); mMask.uniforms.uAsp.value = W / H; pass(mMask, shA);
        mShaft.uniforms.tMask.value = shA.texture; mShaft.uniforms.uSun.value.copy(extra.sunUV); pass(mShaft, shB);
      }
      mComp.uniforms.uAO.value = useAO ? extra.ao : 0; mComp.uniforms.tAO.value = aoB.texture;
      mComp.uniforms.uShaft.value = useShaft ? extra.shaft : 0; mComp.uniforms.tShaft.value = shB.texture; mComp.uniforms.uShaftCol.value.copy(extra.shaftCol);
      { const U = mComp.uniforms, g = extra.look;
        /* SW.tune (tune.js) scales the look on top of the hour's grade */
        const TN = SW.tune || {};
        U.uSat.value = (O.sat + (grade.sat - O.sat) * g) * (TN.sat === undefined ? 1 : TN.sat); U.uCon.value = O.contrast + (grade.con - O.contrast) * g + (TN.con || 0);
        U.uSplit.value = grade.split * g * (TN.split === undefined ? 1 : TN.split); U.uBloom.value = O.bloom * (TN.bloom === undefined ? 1 : TN.bloom);
        U.uShTint.value.copy(grade.sh); U.uHiTint.value.copy(grade.hi);
        U.uMB.value = useMB ? extra.mb : 0; U.uShim.value = useShim ? extra.shim : 0;
        if (useMB) { U.uMBVel.value.copy(extra.mbVel); U.uMBInvProj.value.copy(camera.projectionMatrixInverse); U.uMBCam.value.copy(camera.matrixWorld);
          U.uMBVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.uMBShipInv.value.copy(extra.mbShipInv); U.uMBShip2.value = extra.mbShip2; U.uMBShip2Inv.value.copy(extra.mbShip2Inv); }
        U.uFlare.value = useShaft ? extra.flare : 0; U.tSunMask.value = shA.texture; U.uSun.value.copy(extra.sunUV); U.uFlareCol.value.copy(extra.shaftCol).multiplyScalar(1 / 0.6).lerp(FLARE_W, 0.35); }
      mComp.uniforms.uDof.value = useDof ? dof.amount : 0; mComp.uniforms.uFocus.value = dof.focus;
      mComp.uniforms.uNear.value = camera.near; mComp.uniforms.uFar.value = camera.far;
      mComp.uniforms.tDepth.value = rtDepth.texture; mComp.uniforms.tBlur.value = blurB.texture;
      mPre.uniforms.tSrc.value = rtScene.texture; mPre.uniforms.uTexel.value.set(1 / W, 1 / H); pass(mPre, down[0]);
      for (let i = 1; i < down.length; i++) {
        mDown.uniforms.tSrc.value = down[i - 1].texture; mDown.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]);
      }
      let low = down[down.length - 1];
      for (let i = down.length - 2; i >= 0; i--) {
        mUp.uniforms.tLow.value = low.texture; mUp.uniforms.tCur.value = down[i].texture; mUp.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
        pass(mUp, up[i]); low = up[i];
      }
      mComp.uniforms.tScene.value = rtScene.texture; mComp.uniforms.tBloom.value = low.texture; mComp.uniforms.uExpo.value = renderer.toneMappingExposure * Math.pow(2, (SW.tune && SW.tune.ev) || 0); mComp.uniforms.uAsp.value = W / H; mComp.uniforms.uT.value = time || 0; mComp.uniforms.uDirt.value = extra.dirt || 0; pass(mComp, rtLDR);
      mFinal.uniforms.tSrc.value = rtLDR.texture; mFinal.uniforms.uTexel.value.set(1 / W, 1 / H); mFinal.uniforms.uTime.value = time || 0; mFinal.uniforms.uAA.value = SW.tune && SW.tune.aa !== undefined ? SW.tune.aa : 1;
      if (scissor) { renderer.setScissor(scissor.x, scissor.y, scissor.w, scissor.h); renderer.setScissorTest(true); }
      pass(mFinal, null);
      if (scissor) renderer.setScissorTest(false);
    };
    /* true when the chain produced a picture; a driver that cannot do float MSAA leaves it black */
    P.healthy = function () {
      /* nothing to judge until the chain has been given a size (a page opened in a zero-sized window has none yet) */
      if (!rtLDR || W < 8 || H < 8) return null;
      if (renderer.info.programs && renderer.info.programs.some((p) => p.diagnostics && p.diagnostics.runnable === false)) return false;
      const px = new Uint8Array(4), spots = [[0.5, 0.5], [0.5, 0.92], [0.12, 0.8], [0.88, 0.8]]; let sum = 0;
      try { for (const [fx, fy] of spots) { renderer.readRenderTargetPixels(rtLDR, Math.floor(W * fx), Math.floor(H * fy), 1, 1, px); sum += px[0] + px[1] + px[2]; } } catch (e) { return false; }
      return sum > 0;
    };
    P.dispose = function () { free(); rtScene = rtLDR = null; [mPre, mDown, mUp, mComp, mFinal, mAO, mAOBlur, mMask, mShaft].forEach((m) => m.dispose()); };
    P.uniforms = { pre: mPre.uniforms, comp: mComp.uniforms, final: mFinal.uniforms };
    P.haze = { max: HZ, ends: hz, size: hzr };
    P.dof = dof;
    P.extra = extra;
    P.grade = grade;
    P.photo = mComp.uniforms.uPhoto.value; P.photo2 = mComp.uniforms.uPhoto2.value;
    P.depthMaterial = depthMat;
    /* compile every pass up front so the first frames do not stall */
    P.precompile = function () { for (const m of [mPre, mDown, mUp, mComp, mFinal, mAO, mAOBlur, mMask, mShaft]) { quad.material = m; try { renderer.compile(qs, cam); } catch (e) { /* compiled on first use instead */ } } };
    return P;
  };
})();
