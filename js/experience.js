/* experience.js: click-to-inspect cards, guided tour, photo mode, compare wipe */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, UI = SW.ui, $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const V3 = THREE.Vector3, rad = SW.rad, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  /* camera framing that looks at a point given in ship space */
  function frameOn(local, r, extra) {
    const w = api.shipToWorld(local), base = -SW.GROUND + api.st.alt + api.st.terrain;
    return Object.assign({ tx: w.x, tz: w.z, ty: w.y - base + 0.8, r }, extra || {});
  }

  /* ================= click to inspect ================= */
  const PARTS = {
    s05cabin: { name: 'Hauler 05: Faceted Armour cabin', text: 'The cabin built from angled flat panels that meet the Chamfer Nose without a step: a flat roof, sides folded once along their length, charcoal shoulders under NO STEP stripes, and the body behind the fans broken into triangles. It wears the Reversed Spec livery: a charcoal sweep with a cream data plate and station ruler, and SALTWIND in italics.' },
    s05canopy: { name: 'Hauler 05: cockpit and nose', text: 'The Chamfer Nose: flat sides, roof and bonnet with big bevelled edges, a three-pane windscreen and flat side windows in black frames, and Blade Shards (layered grey wedge plates) beside the glass. Inside, a Heavy Ranger pilot sits in front of an avionics rack with live screens. Up front: a bull bar with a winch and pod lamps.' },
    s05fans: { name: 'Hauler 05: Contra-Rotor fans', text: 'Two Chamfer fan casings of angled flat panels, their flat tops level with the roof and carrying solar panels. Inside each, two rows of broad swept blades spin opposite ways round a silver spinner with a cyan ring, behind a sawtooth intake ring. They tilt up to carry the ship in a hover.' },
    s05tail: { name: 'Hauler 05: tail thruster assembly', text: 'Twin Mixer Can burners (straight sleeves with three cooling fins, rings of cooling holes and a saw-tooth edge, an eight-lobed mixer round a centre plug inside) in a Stepped Wedge housing of angled panels, under the Serrated Fins: diamond-section fins with charcoal caps and leading edges, sawtooth teeth down their back edges and along the planks, and ZK-SW05 on the end covers.' },
    s05legs: { name: 'Hauler 05: landing gear', text: 'Three "Armoured Sled" skids: two at the rear and a smaller one under the nose. Each has struts inside a faceted yellow spat with a charcoal band, on a bevelled ski with charcoal side armour. They fold up into the floor as the ship lifts off, and yellow bay doors close under them.', specs: [['Rear skids', '2 × armoured sled'], ['Struts', 'Shock + coil spring'], ['Stowed', 'In the floor, bay doors shut']], at: [-0.6, -3.0, 0], r: 9, ph: 4 },
    s05machinery: { name: 'Hauler 05: main sub-frame', text: 'The chassis: a cage of charcoal tubes, six hoops joined by longerons and diagonals, round a machinery core with tanks, blowers and cable runs in red and orange. Everything else bolts to it.', specs: [['Hoops', '6'], ['Tubes', '70'], ['Cables', 'Red and orange']], at: [-0.5, -1.6, 0], r: 9, ph: 14 },
    cockpit: { name: 'Cockpit and corridor', text: 'Behind the pilots, a quilted bulkhead with a breaker panel, an extinguisher and a dome light. The oval pressure hatch stands open on the ground and seals for flight; through it a corridor runs back to the cargo hold, whose door slides aside once the hatch is open: crates under a net, water drums and the rear ramp. Press Q and turn round to look down it.', specs: [['Corridor', '3.8 m'], ['Hold', '3 m, 2.4 m wide'], ['Hatch', 'Opens when landed']], at: [4.7, 0.2, 0], r: 8, ph: 8 },
    canopy: { name: 'Faceted canopy', text: 'Two Night Rangers sit under ten-sided faceted glass in a gunmetal frame, on a faceted red collar with a hazard edge, the instrument console in front of them: live gauges for speed, height, thrust and heat, and a screen with an attitude ball, heading tape, engine bars and radar. The glass tints toward its edges and stays clear in the middle.', specs: [['Crew', '2 Night Rangers'], ['Panes', '10 a ring, 4 rings'], ['Dome', '2.4 m across']], at: [5.2, 0.3, 0], r: 9, ph: 9 },
    armor: { name: 'Armor plating', text: 'Six bands of plates wrap the hull, each a chamfered slab with a crease down its length: cream above, charcoal below, with layered shards on the nose shoulders. Each plate is its own patch lifted off the hull surface, which is why the set can separate along their normals.', specs: [['Bands', '6, mirrored'], ['Lift', 'about 2 m'], ['Finish', 'paint, clear coat, wear']], r: 12, ph: 16 },
    hull: { name: 'Pressure hull', text: 'The inner skin and belly machinery. It shows through every gap between plates and fully when the armor is lifted.', specs: [['Section', 'superellipse loft'], ['Finish', 'bare metal, rust']], r: 12, ph: 10 },
    wing: { name: 'Sail wing', text: 'Broad wings that stand almost upright when landed and fold out for cruising. They carry the Saltwind mark near the tips.', specs: [['Span', '6.7 m'], ['Fold', '8° to 74°'], ['Roundels', '3 a side']], r: 14, ph: 12 },
    winglet: { name: 'Landing winglet', text: 'Lower winglets swing down to carry the landing feet and tuck up for speed. Each foot is a Talon: a faceted charcoal knuckle with three angled toes, two forward and one back, red-tipped with rubber soles.', specs: [['Span', '2.5 m'], ['Angle', '145° landed, 106° cruise'], ['Feet', '1 Talon each']], r: 11, ph: 6 },
    gear: { name: 'Nose gear', text: 'A single faceted charcoal nose leg on its own Talon foot, folded flat against the belly in a hover and at speed.', specs: [['Fold', '100°'], ['Stowed', 'in hover and cruise'], ['Foot', 'Talon, 3 toes']], r: 8, ph: 4 },
    engines: { name: 'Engine cluster', text: 'Seven main nozzles at the stern, inside a stepped, eight-sided charcoal housing with a red lip; each bell has an angled charcoal collar and a red ring. At full thrust the exhaust shows shock diamonds, and the air behind it shimmers.', specs: [['Main nozzles', '7'], ['Sponson engines', '3 a side'], ['Plumes', '9']], at: [-6.4, 0.4, 0], r: 12, ph: 10, th: 152 },
    sponson: { name: 'Sponson', text: 'Side beams that carry the pod engines, the wings and the winglets, and wear the hull number.', specs: [['Length', '5.9 m'], ['Engines', '3'], ['Hull number', 'SK-07']], r: 12, ph: 6 },
    weapons: { name: 'Weapons', text: 'A twin cannon turret under the nose, a pulse turret on the roof, and twelve missiles. Each wing carries a long lance that overshoots its leading edge, a standard missile, a rocket pod and two darts; each flank carries two more. The wing stores end up under the wings when they fold for cruise.', specs: [['Cannon', 'twin, chin turret'], ['Pulse turret', 'twin, roof'], ['Missiles', '12, three kinds']], r: 12, ph: 8 },
    mast: { name: 'Sensor mast', text: 'A dorsal mast with a turning scanner and two pennants that stream harder as speed builds.', specs: [['Scanner', 'one turn in 4.5 s'], ['Pennants', '2']], at: [-4.2, 2.9, 0], r: 9, ph: 14 },
  };
  /* a line of lore for each part, from the Saltwind Expeditions logbook */
  const LORE = {
    canopy: 'Pilots still call it the goldfish bowl, facets or not. On the Ghadames run in 2391 it took a hailstone the size of a fist and kept the cabin dry.',
    cockpit: 'The corridor lamps are wired to their own battery: when everything else goes dark, the way to the hold stays lit.',
    armor: 'Every plate is numbered. Crews swap the dented ones between ships, so most skiffs fly with a patchwork of other hulls.',
    hull: 'The inner hull is pressure-tight to 3,000 m, though no skiff has needed it below the clouds.',
    engines: 'Seven main nozzles, lit one after another on start-up so the bus never sees the whole load at once.',
    wing: 'The sail wings fold almost upright for a hover; in cruise they lie back to 74° and the skiff gains 30 km/h.',
    winglet: 'The foot pads are sized for soft sand: a landed skiff sinks less than a person standing.',
    gear: 'The nose gear is the one part no crew has ever had to replace.',
    weapons: 'Expedition ships are armed for the scavenger drones that follow the salt caravans, not for each other.',
    mast: 'The red pennant is the expedition colour; the cream one is added once a ship has crossed the Saltwind flats.',
    sponson: 'The side beams carry fuel as well as engines, which is why the crew never stands under them in a storm.',
    s05cabin: 'Hauler 05 was built for lifting whole well-pumps out of the dunes; the angled panels are flat so a field crew can cut a new one from sheet and bolt it on.',
    s05canopy: 'Ana Reyes had the nose rebuilt in flat glass after a season of sand: a cracked pane is one bolt-in sheet, not a whole curved screen.',
    s05fans: 'The second row of blades turns the other way to cancel the swirl, so the hover stays straight without a tail rotor.',
    s05tail: 'ZK-SW05 is painted big on each tail cover so the relay station can read the ship through a sandstorm.',
    s05legs: 'Skids, not wheels: they spread the load on soft sand, and they fold away so the hover stays clean.',
    s05machinery: 'The cage is bolted, not welded: a crew with the right spanners can strip 05 to the frame in a day.',
  };
  const card = $('#card');
  function showCard(key) {
    const P = PARTS[key]; if (!P) return;
    $('#cardTitle').textContent = P.name; $('#cardText').textContent = P.text; $('#cardLore').textContent = LORE[key] || ''; card.dataset.part = key;
    const dl = $('#cardSpecs'); dl.textContent = '';
    for (const [k, v] of P.specs) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
    card.hidden = false;
  }
  const closeCard = () => { card.hidden = true; };
  $('#cardClose').addEventListener('click', closeCard);
  $('#cardBack').addEventListener('click', () => { closeCard(); api.resetView(); });
  /* pull it apart: lift the armor (or, on 05, every assembly) to see the part in its place */
  $('#cardApart').addEventListener('click', () => { const a = $('#armor'); const on = +a.value < 50; setArmor(on ? 100 : 0); $('#cardApart').textContent = on ? 'Put it back together' : 'Pull it apart'; });
  function inspect(cx, cy) {
    const hit = api.pick(cx, cy);
    if (!hit) { closeCard(); return; }
    const P = PARTS[hit.part]; if (!P) return;
    const local = P.at ? new V3().fromArray(P.at) : hit.local;
    const to = frameOn(local, P.r, { ph: rad(P.ph), fov: 32 });
    if (P.th !== undefined) to.th = rad(P.th);
    api.flyTo(to, 1.3, 0.4); api.setOrbit(false); $('#orbit').setAttribute('aria-pressed', 'false');
    showCard(hit.part);
  }

  /* ================= photo mode ================= */
  const photo = $('#photo'), P = () => api.S.post;
  const ph = { on: false, keep: null };
  const lens = $('#lens'), ev = $('#ev'), focusBtn = $('#focusBtn');
  const fovFor = (mm) => (2 * Math.atan(12 / mm) * 180) / Math.PI;
  /* warmth, black and white, faded; then teal-orange, contrast, saturation */
  const LOOKS = { none: [0, 0, 0, 0, 0, 0], warm: [1, 0, 0.1, 0, 0, 0], vivid: [0.2, 0, 0, 0, 0.12, 0.35], teal: [0, 0, 0, 1, 0.15, 0.1],
    film: [0.4, 0, 1, 0, 0, 0], bleach: [0, 0, 0, 0, 0.4, -0.5], mono: [0, 1, 0, 0, 0, 0], noir: [0, 1, 0, 0, 0.6, 0] };
  const lookSel = $('#phLook');
  function setLook(name) {
    if (!LOOKS[name]) name = 'none'; lookSel.value = name;
    if (P()) { const L = LOOKS[name]; P().photo.y = L[0]; P().photo.z = L[1]; P().photo.w = L[2]; if (P().photo2) P().photo2.set(L[3], L[4], L[5], 0); }
  }
  function enterPhoto() {
    if (ph.on) return; ph.on = true; closeCard(); closeMenus();
    ph.keep = { fov: api.goal.fov, orbit: api.isOrbit() };
    api.setOrbit(false);
    const mm = Math.round(12 / Math.tan(rad(api.cam.fov) / 2));
    lens.value = SW.clamp(mm, 18, 135); $('#lensOut').textContent = lens.value + ' mm';
    ev.value = 0; $('#evOut').textContent = '0.0'; setLook('none');
    for (const el of [ev, lookSel, $('#phVig'), $('#phGrain'), focusBtn]) el.disabled = !P();
    body.classList.add('photo-on'); photo.hidden = false;
    UI.toast(P() ? 'Photo mode: drag to frame, tap to focus when focus is on' : 'Photo mode');
  }
  function exitPhoto() {
    if (!ph.on) return; ph.on = false;
    body.classList.remove('photo-on'); photo.hidden = true;
    api.goal.fov = ph.keep.fov; api.setOrbit(ph.keep.orbit);
    api.photoDof.on = false; focusBtn.setAttribute('aria-pressed', 'false');
    if (P()) { P().photo.set(1, 0, 0, 0); if (P().photo2) P().photo2.set(0, 0, 0, 0); }
  }
  SW.photo = { toggle: () => (ph.on ? exitPhoto() : enterPhoto()), on: () => ph.on };
  lens.addEventListener('input', () => { $('#lensOut').textContent = lens.value + ' mm'; api.goal.fov = fovFor(+lens.value); });
  ev.addEventListener('input', () => { $('#evOut').textContent = (+ev.value).toFixed(1); if (P()) P().photo.x = Math.pow(2, +ev.value); });
  lookSel.addEventListener('change', () => setLook(lookSel.value));
  focusBtn.addEventListener('click', () => {
    const on = focusBtn.getAttribute('aria-pressed') !== 'true';
    focusBtn.setAttribute('aria-pressed', on); api.photoDof.on = on;
    if (on) { api.photoDof.focus = api.camera.position.distanceTo(api.shipToWorld(new V3(0, 0, 0))); UI.toast('Tap the scene to set the focus'); }
  });
  $('#captureBtn').addEventListener('click', () => {
    let url = '';
    try { url = api.capture(2); } catch (e) { url = ''; }
    if (!(url && url.length > 100)) { UI.toast('The capture could not be made'); return; }
    /* photo.js cuts it to the chosen frame */
    if (SW.photoCrop) SW.photoCrop(url, (u) => UI.showShot(u)); else UI.showShot(url);
  });
  $('#photoExit').addEventListener('click', exitPhoto);

  /* ================= scene clicks ================= */
  SW.onPick = function (cx, cy) {
    if (ph.on) {
      if (!api.photoDof.on) return;
      const hit = api.pick(cx, cy);
      api.photoDof.focus = hit ? hit.distance : 120;
      UI.toast(hit ? 'Focused on the ' + (PARTS[hit.part] ? PARTS[hit.part].name.toLowerCase() : 'ship') : 'Focused on the distance');
      return;
    }
    if (tour.on || api.introOn()) return;
    inspect(cx, cy);
  };

  /* ================= compare wipe ================= */
  const wipe = $('#wipe'), handle = $('#wipeHandle'), cmpBtn = $('#compareBtn');
  function setCompare(on) {
    if (on && !P()) { UI.toast('Compare needs the full renderer'); on = false; }
    api.compare.on = on; api.compare.mode = api.renderMode() !== 'final' ? api.renderMode() : 'clay';
    if (on && api.renderMode() !== 'final') (SW.renderUI || api.setRender)('final');
    $('.wipe .wl').textContent = { clay: 'Clay', wire: 'Wireframe', normals: 'Normals' }[api.compare.mode];
    wipe.hidden = !on; cmpBtn.setAttribute('aria-checked', on); placeWipe();
  }
  function placeWipe() { handle.style.left = api.compare.split * 100 + '%'; $('.wipe .wl').style.right = (1 - api.compare.split) * 100 + '%'; $('.wipe .wl').style.marginRight = '30px'; $('.wipe .wr').style.left = api.compare.split * 100 + '%'; $('.wipe .wr').style.marginLeft = '30px'; }
  cmpBtn.addEventListener('click', () => { setCompare(!api.compare.on); $('#renderMenu').hidden = true; $('#render').setAttribute('aria-expanded', 'false'); });
  let dragging = false;
  handle.addEventListener('pointerdown', (e) => { dragging = true; handle.setPointerCapture(e.pointerId); e.stopPropagation(); });
  handle.addEventListener('pointermove', (e) => { if (!dragging) return; api.compare.split = SW.clamp(e.clientX / window.innerWidth, 0.04, 0.96); placeWipe(); });
  handle.addEventListener('pointerup', () => { dragging = false; });
  handle.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { api.compare.split = SW.clamp(api.compare.split + (e.key === 'ArrowLeft' ? -0.05 : 0.05), 0.04, 0.96); placeWipe(); e.preventDefault(); } });

  /* the paint shop lives in paint.js */
  const livBtn = $('#livery');
  function closeMenus() { if (SW.paint) SW.paint.close(); }

  /* ================= guided tour ================= */
  /* view: a named camera view instead of cam; paint: a paint job to show (put back when the tour ends) */
  const TOUR = [
    { text: 'The Saltwind dune skiff: a light hauler for open sand, built entirely in code. No model files, no textures.', mode: 'hover', hour: 7.2, cam: { th: 38, ph: 5, r: 26, ty: 1.3 }, dur: 7 },
    { text: 'Two Night Rangers ride under the faceted canopy, ten flat panes to a ring in a gunmetal frame.', cam: { at: [5.2, 0.3, 0], th: 22, ph: 9, r: 9 }, dur: 6 },
    { text: 'Step inside: from the jump seat behind the pilots you look out through the glass. Drag to look around; press Q to come back here any time.', view: 'cockpit', dur: 8 },
    { text: 'On the ground the pressure hatch swings open behind the seats. Turn round: down the corridor the hold door slides aside on crates, water drums and the rear ramp. It all seals again for flight.', mode: 'landed', hour: 9, view: 'cockpit', look: [180, -8], dur: 11 },
    { text: 'The armor is six bands of separate plates. Lifted, they show the pressure hull underneath.', armor: 100, cam: { th: 55, ph: 18, r: 30, ty: 1.6 }, dur: 7 },
    { text: 'In cruise the sail wings fold from almost upright to 74 degrees, the gear tucks away, and the wingman lifts off to join in formation.', armor: 0, mode: 'cruise', hour: 12.5, cam: { th: 70, ph: 7, r: 40, ty: 1.2 }, dur: 9 },
    { text: 'Nine exhaust plumes, with shock diamonds at full thrust and heat haze behind them.', cam: { th: 152, ph: 11, r: 22, ty: 0.5 }, dur: 6 },
    { text: 'Golden hour: the sun low and warm, the sand at its most orange, and vapour trailing from the wingtips in the cooling air.', hour: 17.2, cam: { th: 128, ph: 6, r: 28, ty: 1.2 }, dur: 8 },
    { text: 'Every livery is yours to change in the paint shop: your own two colours, camo, stripes or chevrons, and a matte, metallic or pearl finish.', mode: 'hover', paint: { preset: 'glacier', a: '#E6EAEC', b: '#2E6DB0', pattern: 'chevron', finish: 'pearl' }, cam: { th: 34, ph: 8, r: 24, ty: 1.3 }, dur: 8 },
    { text: 'At dusk the sun drops behind the dunes and throws shafts through the sand.', paint: 'back', hour: 18.6, cam: { th: 32, ph: 6, r: 34, ty: 1.4 }, dur: 7 },
    { text: 'Touchdown: the feet press prints into the sand, and dust starts to settle on the hull.', mode: 'landed', cam: { th: 62, ph: 14, r: 22, ty: 1.0 }, dur: 7 },
    { text: 'Night: the Milky Way overhead, the moon in its real phase, and the corridor glowing behind the pilots. Now it’s yours: drag to look around, click a part to inspect it, or tune the look from the More menu.', hour: 21.5, cam: { th: 20, ph: 10, r: 26, ty: 1.3 }, dur: 9 },
  ];
  const tourEl = $('#tour'), tour = { on: false, i: 0, t0: 0, keep: null, timer: 0 };
  function snapshotState() { return { mode: api.st.mode, hour: api.hour(), armor: +$('#armor').value, render: api.renderMode(), orbit: api.isOrbit(), view: api.view() }; }
  function setArmor(v) { const a = $('#armor'); a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); }
  function playStep(i) {
    tour.i = SW.clamp(i, 0, TOUR.length - 1); const s = TOUR[tour.i];
    if (s.mode) api.setMode(s.mode);
    if (s.hour !== undefined) api.setHour(s.hour);
    if (s.armor !== undefined) setArmor(s.armor);
    if (s.paint && SW.paint) {
      if (s.paint === 'back') { if (tour.paint) { Object.assign(SW.paint.state, tour.paint); SW.paint.apply(true); } }
      else { Object.assign(SW.paint.state, s.paint); SW.paint.apply(true); } /* quiet: shown, not saved */
    }
    if (s.view) { api.setView(s.view); if (s.look && api.cockpitLook) setTimeout(() => { if (tour.on) api.cockpitLook(s.look[0], s.look[1]); }, 1500); }
    else { const c = s.cam, to = c.at ? frameOn(new V3().fromArray(c.at), c.r, {}) : { tx: 0.2, tz: 0, ty: c.ty, r: c.r };
      Object.assign(to, { th: rad(c.th), ph: rad(c.ph), fov: 32 });
      api.flyTo(to, reduce ? 0.01 : 2.2, 0.3); }
    $('#tourText').textContent = s.text; $('#tourN').textContent = tour.i + 1 + ' / ' + TOUR.length;
    $('#tourPrev').disabled = tour.i === 0; $('#tourNext').textContent = tour.i === TOUR.length - 1 ? 'Finish' : 'Next';
    tour.t0 = performance.now(); tour.dur = s.dur * 1000;
  }
  function startTour() {
    if (tour.on) return;
    if (api.introOn()) api.endIntro();
    if (ph.on) exitPhoto(); closeCard(); if (api.compare.on) setCompare(false);
    tour.ship = api.ship ? api.ship() : 'skiff'; if (tour.ship === '05' && api.setShip) api.setShip('skiff'); /* the tour is the skiff's */
    tour.keep = snapshotState(); tour.on = true; tour.paint = SW.paint ? Object.assign({}, SW.paint.state) : null;
    api.setOrbit(false); (SW.renderUI || api.setRender)('final');
    body.classList.add('touring'); tourEl.hidden = false; playStep(0);
    $('#tourNext').focus();
  }
  function endTour(restore) {
    if (!tour.on) return; tour.on = false;
    if (tour.ship === '05' && api.setShip) api.setShip('05');
    body.classList.remove('touring'); tourEl.hidden = true;
    /* the paint job shown on the tour is never kept: the visitor's own comes back */
    if (tour.paint && SW.paint) { Object.assign(SW.paint.state, tour.paint); SW.paint.apply(); }
    if (restore && tour.keep) {
      const k = tour.keep; api.setMode(k.mode); api.setHour(k.hour); setArmor(k.armor); (SW.renderUI || api.setRender)(k.render);
      api.setView(['hero', 'side', 'top', 'front', 'engines', 'cockpit', 'drone'].includes(k.view) ? k.view : 'hero');
    }
    api.setOrbit(tour.keep ? tour.keep.orbit : true);
    $('#orbit').setAttribute('aria-pressed', api.isOrbit());
  }
  $('#tourBtn').addEventListener('click', () => (tour.on ? endTour(true) : startTour()));
  $('#tourNext').addEventListener('click', () => (tour.i >= TOUR.length - 1 ? endTour(false) : playStep(tour.i + 1)));
  $('#tourPrev').addEventListener('click', () => playStep(tour.i - 1));
  $('#tourStop').addEventListener('click', () => endTour(true));

  /* ================= keys ================= */
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (UI.isOpen && UI.isOpen())) return;
    const tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === 'g') $('#tourBtn').click();
    else if (k === 'l') livBtn.click();
    else if (k === 'escape') {
      if (tour.on) endTour(true); else if (ph.on) exitPhoto(); else if (!card.hidden) closeCard(); else if (api.compare.on) setCompare(false);
    } else if (tour.on && (k === 'arrowright' || k === 'arrowleft')) playStep(tour.i + (k === 'arrowright' ? 1 : -1));
  });

  /* ================= frame: tour timing ================= */
  function loop(now) {
    if (tour.on) {
      const f = Math.min(1, (now - tour.t0) / tour.dur);
      $('#tourBar').style.width = ((tour.i + f) / TOUR.length) * 100 + '%';
      if (f >= 1 && tour.i < TOUR.length - 1) playStep(tour.i + 1);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

});
