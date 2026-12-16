# Saltwind Dune Skiff

An interactive, **100% procedural 3D desert skiff** built entirely in vanilla JavaScript and WebGL—**1,127 parts, ~114k triangles, and zero external image or `.glb` model files**. Fly, repaint, inspect under the armor, toggle six times of day, and watch a cinematic flyby directly in the browser.

**Live demo:** https://rimkahan888.github.io/saltwind-dune-skiff/

---

## Preview

![Saltwind Dune Skiff — Procedural 3D WebGL Scene](docs/screenshots/saltwind-hero.png)
*The factory-fresh red-and-white Saltwind Dune Skiff (starting at 0% wear) hovering at Saltwind Hangar 07 at dusk—complete with procedural dunes, floodlights, crew & ground vehicles, wing-mounted ordnance, glowing thrusters, live flight telemetry, and armor/wear sliders.*

---

## Key Features

- **100% Procedural Geometry & Materials:** Every hull panel, thruster, cockpit interior, hangar bay, dune ridge, and weathering scratch is synthesized in code (`js/ship-hull.js`, `js/ship-parts.js`, `js/ship05.js`, `js/materials.js`, `js/world.js`)—under **1 MB total**, zero build step.
- **Six Times of Day & Hangar Stage:** Switch lighting from bright desert noon to dusk floodlights at Hangar 07 with real-time post-processing (`js/scene.js`, `js/post.js`, `js/hangar.js`).
- **Interactive Paint Shop, Armor & Wear:** Repaint liveries, peel back armor plates (`0%–100%`) to inspect internal frames and cockpit details, and adjust hull weathering (`js/paint.js`, `js/interior.js`).
- **Flight Modes, Flyby, Wingman & Weapons:** Hover, cruise, trigger a cinematic flyby, fly with a wingman, or try the 60-second target challenge (`js/play.js`, `js/flyby.js`, `js/wingman.js`, `js/weapons.js`, `js/targets.js`).
- **Photo Mode & Controls:** Built-in camera presets, photo capture (`js/photo.js`), keyboard shortcuts (`js/keymap.js`), and `prefers-reduced-motion` support.

---

## Project Structure

```text
.
├── index.html                      # Full-bleed WebGL stage, HUD, telemetry & control dock
├── js/                             # 34 modular JS files (hull, interior, hangar, paint,
│                                   # flyby, weapons, wingman, world, post-processing, UI)
└── docs/screenshots/               # README preview screenshot
```

---

## Run Locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/`.

## Deploy

Zero build step—works straight out of the box on **GitHub Pages** (`main` → `/`) or **Cloudflare Pages** (output directory `/`).
