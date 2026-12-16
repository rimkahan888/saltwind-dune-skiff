/* compat.js: lets the same code run on three.js r147 (classic build) and r187 (module build).
   Loaded right after three.js, in the page and in the build worker. Checked against both releases:
   with colour management off, colours, textures and environment light come out identical;
   punctual and hemisphere lights need a factor of pi in r155+, and two shader chunks were renamed. */
(function () {
  const T = self.THREE, rev = parseInt(T.REVISION, 10) || 0, SC = T.ShaderChunk || {};
  /* keep hex colours raw, as r147 did; SW.col() converts explicitly */
  if (T.ColorManagement) {
    if ('enabled' in T.ColorManagement) T.ColorManagement.enabled = false;
    else if ('legacyMode' in T.ColorManagement) T.ColorManagement.legacyMode = true;
  }
  const physical = rev >= 155;
  self.SW_COMPAT = {
    rev, modern: rev >= 152,
    /* intensity factor for directional and hemisphere lights */
    LIGHT: physical ? Math.PI : 1,
    /* spot lights: physical falloff is 1/d^decay; decay 0.3 with this factor matches r147's look at 3 to 10 m */
    SPOT_DECAY: physical ? 0.3 : 1.4,
    SPOT: physical ? Math.PI * 1.168 : 1,
    chunkOutput: SC.opaque_fragment !== undefined ? 'opaque_fragment' : 'output_fragment',
    chunkEncode: SC.colorspace_fragment !== undefined ? 'colorspace_fragment' : 'encodings_fragment',
    shadowType: rev >= 182 ? T.PCFShadowMap : T.PCFSoftShadowMap,
    srgb(tex) { if ('colorSpace' in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; else tex.encoding = T.sRGBEncoding; return tex; },
    output(r) { if ('outputColorSpace' in r && T.SRGBColorSpace) r.outputColorSpace = T.SRGBColorSpace; else r.outputEncoding = T.sRGBEncoding; },
  };
})();
