/* materials.js: procedural weathering (chipped paint, rust, cracks, sand dust) injected into the standard PBR shader */
(function () {
  const SW = window.SW;
  SW.uni = { gDew: { value: 0 }, gDust: { value: 0 }, gLit: { value: 1 }, soot: { value: [new THREE.Vector4(), new THREE.Vector4()] }, blast: { value: 0 }, wear: { value: 0.55 }, marks: { value: null }, explode: { value: 0 }, sand: { value: SW.col('#C99A5E') }, bump: { value: 0.014 },
    fogSun: { value: new THREE.Vector3(0, 1, 0) }, dust: { value: 0 }, fogGlowDir: { value: new THREE.Vector3(1, 0, 0) }, fogGlowCol: { value: new THREE.Color(0, 0, 0) },
    livA: { value: new THREE.Color(1, 1, 1) }, livB: { value: new THREE.Color(1, 0, 0) }, livOn: { value: 0 }, livRef: { value: new THREE.Vector2(0.578, 0.192) }, finish: { value: new THREE.Vector4(0, 0, 1, 0) }, fogSunCol: { value: new THREE.Color(0, 0, 0) } };
  /* hand these to any material whose shader is patched, so the fog can glow toward the sun */
  SW.fogUniforms = function (sh) { sh.uniforms.swFogSun = SW.uni.fogSun; sh.uniforms.swFogSunCol = SW.uni.fogSunCol; sh.uniforms.swFogGlowDir = SW.uni.fogGlowDir; sh.uniforms.swFogGlowCol = SW.uni.fogGlowCol; };

  /* Exponential height fog. scene.fog stays a THREE.Fog so three switches fog on and feeds the uniforms,
     but fogNear now carries the density and fogFar the height falloff. The colour is the sky's horizon haze
     plus the same forward glow the sky draws round the sun, so distant dunes melt into the sky with no seam. */
  const SC = THREE.ShaderChunk;
  SC.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogRay;\n#endif';
  SC.fog_vertex = `#ifdef USE_FOG
    vFogDepth = -mvPosition.z;
    vFogRay = vec3(dot(viewMatrix[0].xyz, mvPosition.xyz), dot(viewMatrix[1].xyz, mvPosition.xyz), dot(viewMatrix[2].xyz, mvPosition.xyz));
  #endif`;
  SC.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; uniform float fogNear, fogFar; uniform vec3 swFogSun, swFogSunCol, swFogGlowDir, swFogGlowCol;
    varying float vFogDepth; varying vec3 vFogRay;
  #endif`;
  SC.fog_fragment = `#ifdef USE_FOG
    { float fD = length(vFogRay); vec3 fR = vFogRay/max(fD, 1e-4);
      float fK = fR.y*fogFar, fL = max(fD - 30.0, 0.0);
      float fI = abs(fK) > 1e-4 ? (1.0 - exp(-fL*fK))/fK : fL;
      float fA = 1.0 - exp(-fogNear*exp(-max(cameraPosition.y, 0.0)*fogFar)*fI);
      fA = max(fA, smoothstep(380.0, 590.0, fD));
      float fS = max(dot(fR, swFogSun), 0.0);
      vec3 fC = fogColor + swFogSunCol*(pow(fS, 60.0)*0.25 + pow(fS, 8.0)*0.08);
      { vec2 fH = fR.xz/max(length(fR.xz), 1e-4); float fG = max(dot(fH, normalize(swFogGlowDir.xz + vec2(1e-5))), 0.0);
        fC += swFogGlowCol*pow(1.0 - max(fR.y, 0.0), mix(14.0, 3.5, fG*fG))*(0.1 + 0.9*fG*fG*fG); }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, fA); }
  #endif`;

  const NOISE = `
  varying vec3 vOP; varying float vEdge; varying vec3 vWN; varying float vWY; varying vec3 vUpO; varying vec2 vLiv;
  uniform vec4 uSoot[2]; uniform float uBlast; uniform vec3 uSand, uLivA, uLivB; uniform float uBump, uDust, uLivOn, uWear; uniform vec2 uLivRef; uniform sampler2D uMarks; uniform vec4 uFinish;
  float swH(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  vec3 swH3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float swN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(swH(i),swH(i+vec3(1,0,0)),f.x), mix(swH(i+vec3(0,1,0)),swH(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(swH(i+vec3(0,0,1)),swH(i+vec3(1,0,1)),f.x), mix(swH(i+vec3(0,1,1)),swH(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float swF(vec3 p, float w){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*mix(.5, swN(p), 1.-smoothstep(.22,.6,w)); p=p*2.03+vec3(17.1,3.7,9.2); w*=2.03; a*=.5; } return s/.875; }
  float swF2(vec3 p){ return swN(p)*.65 + swN(p*2.1+vec3(5.2,1.3,8.7))*.35; }
  float swCrack(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8., d2=8.;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
      vec3 g=vec3(float(x),float(y),float(z)); vec3 r=g+swH3(i+g)-f; float d=dot(r,r);
      if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; } }
    return sqrt(d2)-sqrt(d1); }
  /* surface height for the bump, as a function of position so it can be sampled one pixel over */
  float swHc(vec3 p, float fw, float cf, float thr, float aa){
    float b = swF(p*4.3+11., fw*4.3), c = mix(.5, swN(p*19.), cf);
    #if SW_MODE == 0
      return c*.07 - smoothstep(thr-aa, thr+.035+aa, b*.55 + c*.45);
    #else
      return c*.16 - smoothstep(.5, .7, b*.6 + c*.4 + vEdge*.08 + (uWear-.55)*.3)*.3;
    #endif
  }
  `;
  const WEAR = `
  vec3 swP = vOP;
  float swFw = length(fwidth(swP));
  float swFar = 1.0 - smoothstep(0.03, 0.09, swFw);
  float swCf = 1.0 - smoothstep(0.014, 0.045, swFw);
  float swA = swF2(swP*1.1), swB = swF(swP*4.3+11., swFw*4.3), swC = mix(0.5, swN(swP*19.), swCf);
  vec3 swPx = dFdx(swP), swPy = dFdy(swP);
  float swHx = 0.0, swHy = 0.0;
  /* sky occlusion: faces that look down, close to the ground */
  float swAO = 1.0 - 0.55*(1.0 - smoothstep(-0.7, 0.3, vWN.y))*(1.0 - smoothstep(0.4, 5.5, vWY));
  vec3 swBase = diffuseColor.rgb;
  float swUp = smoothstep(0.35, 1.0, vWN.y);
  float swRough, swMetal;
  #if SW_MODE == 0
    float swIsRed = smoothstep(0.12, 0.3, swBase.r - swBase.g);
    /* livery: repaint the cream and red families, keeping each panel's own lightness */
    if (uLivOn > 0.5) {
      float swL = dot(swBase, vec3(0.2126, 0.7152, 0.0722));
      float swCr = smoothstep(0.15, 0.25, swBase.r - swBase.b)*(1.0 - swIsRed);
      swBase = mix(swBase, uLivB*(swL/uLivRef.y), swIsRed);
      swBase = mix(swBase, uLivA*(swL/uLivRef.x), swCr);
    }
    /* hull markings: stripes and lettering that wrap the armor, drawn in the livery's colours and worn like the paint */
    { vec4 swMk = texture2D(uMarks, max(vLiv, vec2(0.0)))*step(0.0, vLiv.x);
      float swMl = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))/mix(uLivRef.x, uLivRef.y, swIsRed), 0.6, 1.25);
      swBase = mix(swBase, swMk.rgb*swMl, swMk.a); }
    float swGr = clamp(uWear*1.7, 0.0, 1.0);
    swBase *= mix(1.0, mix(1.04, 0.78, smoothstep(0.3, 0.75, swA)), swGr);
    swBase = mix(swBase, swBase*vec3(1.0,0.85,0.64), smoothstep(0.5, 0.85, swB)*0.45*swGr);
    /* grime streaks: noise stretched along the direction that is down in the world */
    vec3 swU = normalize(vUpO); float swAl = dot(swP, swU);
    float swSt = swN((swP - swU*swAl)*7.0 + swU*(swAl*0.32 + swN(swP*1.7)*0.7) + 3.1);
    float swStreak = smoothstep(0.56, 0.86, swSt) * (1.0 - smoothstep(0.5, 0.85, abs(vWN.y))) * smoothstep(0.15, 0.6, swA) * mix(0.4, 1.0, swFar);
    swBase = mix(swBase, swBase*vec3(0.66, 0.58, 0.5), swStreak*0.5*swGr);
    float swCr = swCrack(swP*2.4 + swA*0.6);
    float swLine = (1.0 - smoothstep(0.006, 0.02 + swFw*3.0, swCr)) * swFar * smoothstep(0.3, 0.6, swB) * smoothstep(0.08, 0.5, uWear);
    float swField = swB*0.55 + swC*0.45;
    float swThr = mix(0.83, 0.56, vEdge) + (0.55 - uWear)*0.44;
    float swAA = min(fwidth(swField)*0.7, 0.12);
    float swChip = smoothstep(swThr-swAA, swThr+0.035+swAA, swField + swLine*0.08);
    float swDeep = smoothstep(swThr+0.07-swAA, swThr+0.10+swAA, swField);
    float swSpN = swN(swP*13.+5.3), swSpA = min(fwidth(swSpN)*0.7, 0.1);
    float swSpeck = smoothstep(0.86-swSpA, 0.9+swSpA, swSpN) * smoothstep(0.35, 0.6, swA+0.15) * swCf * swGr;
    vec3 swRust = mix(vec3(0.15,0.065,0.028), vec3(0.34,0.15,0.05), swC);
    vec3 swUnder = mix(swRust, mix(vec3(0.62,0.52,0.36), swRust, swDeep), swIsRed);
    float swWear = max(swChip, swSpeck);
    swBase = mix(swBase, swBase*0.5, swLine*0.6);
    swBase = mix(swBase, swBase*vec3(0.95,0.7,0.48), smoothstep(swThr-0.1, swThr, swField)*0.4*(1.-swWear));
    swBase = mix(swBase, swUnder, swWear);
    swBase = mix(swBase, uSand, swUp*(0.1+0.3*swA));
    swRough = mix(0.52, 0.88, max(swWear, swUp*0.5));
    swRough = mix(swRough, 0.36, (1.-swWear)*(1.-smoothstep(0.2, 0.5, swA))*0.5);
    swMetal = swWear*0.3*(1.-swIsRed*(1.-swDeep));
    /* finish. Matte: flat and no clear coat. Metallic: the intact paint turns half metal with a fine glitter of flakes. */
    swRough = mix(swRough, max(swRough, 0.82), uFinish.x);
    { float swIn = 1.0 - swWear, swFl = step(0.9, swN(swP*70.0 + 3.7))*swCf;
      swMetal = mix(swMetal, 0.72, uFinish.y*swIn);
      swRough = mix(swRough, 0.3 - 0.13*swFl, uFinish.y*swIn); }
    float swCoat = (1.0 - swWear)*(1.0 - swUp*0.7)*(1.0 - swStreak*0.6)*(1.0 - 0.5*smoothstep(0.5, 0.9, swA))*uFinish.z;
    { float h0 = swC*0.07 - smoothstep(swThr-swAA, swThr+0.035+swAA, swField);
      float hr = -max(swSpeck - swChip, 0.0) - swLine*0.6;
      swHx = swHc(swP+swPx, swFw, swCf, swThr, swAA) - h0 + dFdx(hr);
      swHy = swHc(swP+swPy, swFw, swCf, swThr, swAA) - h0 + dFdy(hr); }
  #else
    swBase *= mix(1.2, 0.6, smoothstep(0.25, 0.8, swA));
    float swR = smoothstep(0.5, 0.7, swB*0.6+swC*0.4+vEdge*0.08 + (uWear-0.55)*0.3);
    swBase = mix(swBase, mix(vec3(0.2,0.08,0.03), vec3(0.42,0.2,0.07), swC), swR*0.8);
    swBase = mix(swBase, uSand, swUp*(0.08+0.25*swA));
    swRough = clamp(mix(0.36, 0.9, swR) + swC*0.12 + swUp*0.2, 0.0, 1.0);
    swMetal = mix(0.92, 0.15, max(swR, swUp*0.4));
    { float h0 = swC*0.16 - swR*0.3;
      swHx = swHc(swP+swPx, swFw, swCf, 0.0, 0.0) - h0;
      swHy = swHc(swP+swPy, swFw, swCf, 0.0, 0.0) - h0; }
  #endif
  /* settled dust: on upward faces, patchy, matte */
  float swDust = uDust*smoothstep(0.25, 0.75, vWN.y)*smoothstep(0.2, 0.6, swA + swC*0.25);
  swBase = mix(swBase, uSand*1.08, swDust*0.75);
  swRough = mix(swRough, 0.95, swDust*0.8);
  swMetal *= 1.0 - swDust*0.8;
  /* battle wear: soot fanned back from the guns after firing, fading slowly */
  { float swSo = 0.0;
    for (int i = 0; i < 2; i++) { vec4 s = uSoot[i]; if (s.w > 0.001) { vec3 d = vOP - s.xyz; float r = length(d*vec3(0.55, 1.0, 1.0) + vec3(max(d.x, 0.0)*0.6, 0.0, 0.0));
      swSo = max(swSo, s.w*(1.0 - smoothstep(0.12, 0.95 + 0.5*swA, r))*(0.45 + 0.55*swB)); } }
    swBase = mix(swBase, vec3(0.028, 0.026, 0.024), swSo*0.88); swRough = mix(swRough, 0.92, swSo*0.7); swMetal *= 1.0 - swSo*0.7; }
  /* sand-blast after a storm: faces into the wind go pale and matte, wearing off over a few minutes */
  { float swBl = uBlast*smoothstep(-0.1, 0.7, vWN.x)*(0.45 + 0.55*swC)*(0.7 + 0.3*swA);
    swBase = mix(swBase, mix(swBase, uSand*1.12, 0.55), swBl); swRough = mix(swRough, 0.9, swBl*0.8); swMetal *= 1.0 - swBl*0.5; }
  diffuseColor.rgb = swBase;
  `;
  const BUMP = `
  { vec3 swDx = dFdx(-vViewPosition), swDy = dFdy(-vViewPosition);
    vec3 swR1 = cross(swDy, normal), swR2 = cross(normal, swDx);
    float swDet = dot(swDx, swR1);
    vec3 swG = sign(swDet)*(swHx*swR1 + swHy*swR2);
    normal = normalize(abs(swDet)*normal - uBump*swFar*swG);
    /* widen the highlight where the bumped normal changes faster than a pixel, so it cannot sparkle */
    vec3 swNw = fwidth(normal); roughnessFactor = min(1.0, roughnessFactor + 0.6*max(swNw.x, max(swNw.y, swNw.z))); }
  /* pearl: the colour drifts through a soft rainbow as the surface turns away from the eye */
  #if SW_MODE == 0
    if (uFinish.w > 0.001) {
      float swPf = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      vec3 swPt = 0.5 + 0.5*cos(6.2832*(swPf*0.85 + vec3(0.0, 0.33, 0.67)) + 2.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*(0.55 + 0.9*swPt), uFinish.w*smoothstep(0.1, 0.9, swPf)*(1.0 - swWear)*(1.0 - swDust));
    }
  #endif
  `;
  const VERT_HEAD = 'attribute float aEdge; attribute vec3 aEx; attribute vec3 aSeed; attribute vec2 aLiv; uniform float uExplode; varying vec3 vOP; varying float vEdge; varying vec3 vWN; varying float vWY; varying vec3 vUpO; varying vec2 vLiv;\n';

  SW.makeWear = function (mode, over) {
    /* over: uniforms of its own for a second ship (livery, markings, wear, dust, no exploded view) */
    const U = Object.assign({}, SW.uni, over || {});
    const o = { vertexColors: true, roughness: 0.6, metalness: mode ? 0.85 : 0, envMapIntensity: mode ? 1.15 : 0.9 };
    /* paint gets a clear coat that the wear strips away; bare metal stays standard */
    const mat = mode ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial(Object.assign(o, { clearcoat: 0.5, clearcoatRoughness: 0.24 }));
    mat.defines = Object.assign({}, mat.defines, { SW_MODE: mode });
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uExplode = U.explode; sh.uniforms.uSand = U.sand; sh.uniforms.uBump = U.bump; sh.uniforms.uDust = U.dust; sh.uniforms.uLivA = U.livA; sh.uniforms.uLivB = U.livB; sh.uniforms.uLivOn = U.livOn; sh.uniforms.uLivRef = U.livRef; sh.uniforms.uWear = U.wear; sh.uniforms.uMarks = U.marks; sh.uniforms.uFinish = U.finish; sh.uniforms.uSoot = U.soot; sh.uniforms.uBlast = U.blast; SW.fogUniforms(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aEx*uExplode; vOP = position + aSeed; vEdge = aEdge; vLiv = aLiv; vWN = normalize(mat3(modelMatrix)*normal); vWY = (modelMatrix*vec4(transformed, 1.0)).y; vUpO = vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + NOISE)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + WEAR)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = swRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = swMetal;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= swAO; reflectedLight.indirectSpecular *= swAO;');
      if (!mode) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= swCoat*(1.0 - swDust);\n #endif');
    };
    mat.customProgramCacheKey = () => 'swwear7' + mode;
    return mat;
  };
  /* any material that should follow the exploded plates (render modes: clay, wireframe, normals) */
  SW.withExplode = function (mat, key) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uExplode = SW.uni.explode; SW.fogUniforms(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aEx; uniform float uExplode;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aEx*uExplode;');
    };
    mat.customProgramCacheKey = () => 'swx-' + key;
    return mat;
  };
  /* shadow pass must follow exploded plates */
  SW.makeDepth = function () {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = function (sh) {
      sh.uniforms.uExplode = SW.uni.explode;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aEx; uniform float uExplode;\n')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aEx*uExplode;');
    };
    return d;
  };
  SW.makeGlass = function () {
    const m = new THREE.MeshPhysicalMaterial({ color: SW.col('#1C2A33'), metalness: 0, roughness: 0.04, ior: 1.5, transparent: true, envMapIntensity: 1.6 });
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.onBeforeCompile = function (sh) {
      SW.fogUniforms(sh); sh.uniforms.uGDew = SW.uni.gDew; sh.uniforms.uGDust = SW.uni.gDust; sh.uniforms.uGLit = SW.uni.gLit;
      const OUT = '#include <' + (SW.C.chunkOutput || 'output_fragment') + '>';
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uGDew, uGDust, uGLit;
        float swGH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
        float swGN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
          float a = mix(mix(swGH(i), swGH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(swGH(i + vec3(0.0, 1.0, 0.0)), swGH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
          float b = mix(mix(swGH(i + vec3(0.0, 0.0, 1.0)), swGH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(swGH(i + vec3(0.0, 1.0, 1.0)), swGH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
          return mix(a, b, f.z); }`).replace(OUT, OUT + `
        { float gF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
          float gA = mix(0.2, 0.9, gF); /* tint over what is behind; the reflection itself is added in full */
          /* wear on the glass, fixed to it through the world-space normal: fine wiper-arc scratches, dew beading at
             dawn, and sandy grime low on the steep sides */
          vec3 gW = normalize((vec4(normal, 0.0)*viewMatrix).xyz);
          float scr = smoothstep(0.94, 0.99, swGN(vec3(gW.x*70.0, gW.y*6.0, gW.z*70.0)))*(0.4 + 0.6*swGN(gW*5.0));
          float dew = uGDew*smoothstep(0.42, 0.78, swGN(gW*16.0)*0.55 + swGN(gW*47.0)*0.45);
          float dst = uGDust*(1.0 - smoothstep(0.05, 0.55, gW.y))*(0.45 + 0.55*swGN(gW*7.0));
          vec3 haze = (vec3(0.78, 0.78, 0.76)*(scr*0.3 + dew*0.6) + vec3(0.66, 0.53, 0.38)*dst*0.7)*uGLit;
          float hA = clamp(scr*0.1 + dew*0.45 + dst*0.4, 0.0, 0.75);
          gl_FragColor = vec4(outgoingLight + diffuseColor.rgb*0.06*gA + haze*hA, max(gA, hA)); }`);
    };
    m.customProgramCacheKey = () => 'swglass3';
    return m;
  };

  SW.makePlume = function () {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uPow: { value: 0 }, uDia: { value: 0 }, uCol: { value: new THREE.Color(0.35, 0.75, 1.0) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 lp = vec4(position, 1.0); vec3 ln = normal;
          #ifdef USE_INSTANCING
            lp = instanceMatrix*lp; ln = mat3(instanceMatrix)*ln;
          #endif
          vec4 mv = modelViewMatrix*lp; vN = normalize(normalMatrix*ln); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uT, uPow, uDia; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float along = vUv.y; float ndv = abs(dot(normalize(vN), normalize(vV)));
          float rim = pow(ndv, 1.6), core = pow(ndv, 5.0);
          float fl = 0.8 + 0.2*sin(uT*37.0 + along*24.0) * sin(uT*23.0 + along*9.0);
          float a = pow(1.0-along, 1.5) * (0.2 + 0.8*rim) * fl * uPow * 1.3;
          /* shock diamonds: bright knots that stand still in the stream */
          float dia = pow(0.5 + 0.5*cos(along*44.0), 10.0) * smoothstep(0.03, 0.1, along) * (1.0 - smoothstep(0.3, 0.62, along)) * core * uDia;
          float hot = pow(1.0-along, 5.0)*core;
          vec3 c = mix(uCol, vec3(1.0, 0.97, 0.92), clamp(hot*1.2 + dia*0.8, 0.0, 1.0));
          a += dia*uPow*0.9;
          gl_FragColor = vec4(c*a*(2.4 + hot*3.0 + dia*4.0), clamp(a, 0.0, 1.0)); }`,
    });
  };
  SW.glowTex = function () {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  };
})();
