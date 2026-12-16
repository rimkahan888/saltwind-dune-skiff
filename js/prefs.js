/* prefs.js: remembers quality, sound and the time of day between visits, in this browser only. A shared link
   that names a time still wins. Browsers will not start audio before the visitor has clicked or pressed a key,
   so remembered sound comes back on with the first click or key press. */
window.SW.whenReady(function () {
  const SW = window.SW, api = SW.api, $ = (s) => document.querySelector(s), body = document.body;
  const KEY = 'sw-prefs';
  let P = {};
  try { P = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { P = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage blocked */ } };

  /* ---------- restore ---------- */
  if (P.quality === 'full' || P.quality === 'light') api.setQuality(P.quality);
  const hashTime = location.hash.slice(1).toLowerCase().split('-').some((t) => SW.TIME_NAMES[t] !== undefined || /^t\d{4}$/.test(t));
  if (!hashTime && typeof P.hour === 'number' && P.hour >= SW.HOUR_MIN && P.hour <= SW.HOUR_MAX) api.setHour(P.hour);
  const soundBtn = $('#sound');
  if (P.sound && soundBtn) {
    const wake = (e) => {
      ['pointerdown', 'keydown'].forEach((ev) => window.removeEventListener(ev, wake, true));
      /* a click on the sound button itself is the visitor's own choice */
      if (e.target && e.target.closest && e.target.closest('#sound')) return;
      if (e.type === 'keydown' && e.key.toLowerCase() === 'm') return;
      if (soundBtn.getAttribute('aria-pressed') !== 'true') soundBtn.click();
    };
    ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, wake, true));
  }

  /* ---------- save ---------- */
  document.querySelectorAll('[data-quality]').forEach((b) => b.addEventListener('click', () => { P.quality = b.dataset.quality; save(); }));
  if (soundBtn) new MutationObserver(() => { P.sound = soundBtn.getAttribute('aria-pressed') === 'true'; save(); }).observe(soundBtn, { attributes: true, attributeFilter: ['aria-pressed'] });
  /* the time of day, but not the hours the guided tour or the flyby pass through on their own */
  const prev = SW.onTime;
  SW.onTime = function () {
    if (prev) prev();
    if (/\b(touring|flyby)\b/.test(body.className)) return;
    const h = api.hour();
    if (typeof h === 'number' && h !== P.hour) { P.hour = h; save(); }
  };
});
