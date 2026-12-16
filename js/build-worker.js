/* build-worker.js: assembles the ship's geometry off the main thread and hands back typed arrays.
   Runs as a module worker for three.js r187 and as a classic worker for r147. The page falls back
   to building on the main thread if this worker cannot start or fails. */
self.window = self;
self.onmessage = async function (e) {
  const d = e.data || {}, send = (m, t) => self.postMessage(m, t || []);
  try {
    if (d.module) self.THREE = await import(d.three);
    else importScripts(d.three);
    for (const f of d.files) {
      const url = new URL(f, self.location.href).href;
      if (d.module) await import(url); else importScripts(url);
    }
    send({ type: 'progress', step: 'library' });
    const built = self.SW.buildShip((step) => send({ type: 'progress', step }));
    send({ type: 'progress', step: 'packing' });
    const out = self.SW.packShip(built);
    send({ type: 'done', ship: out.msg }, out.transfer);
  } catch (err) {
    send({ type: 'error', message: String((err && err.message) || err) });
  }
};
