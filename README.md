# Friendsy Snake — Cozy Couch Edition (PWA)

A lightweight, coffeehouse-vibe Snake game with obstacles, power-ups, and speed boosts. Works offline, includes installable PWA bits (manifest, service worker, icons), and uses procedural WebAudio for background music and SFX (so no external audio files).

## Features
- Classic Snake with grid-based movement
- Obstacles that increase over time
- Power-ups:
  - **Boost** (faster)
  - **Slow-mo** (safer, slower)
  - **Ghost** (wrap-through walls, no obstacle collisions)
  - **Multiplier** (x2 score)
- Smooth keyboard and touch controls (swipe)
- Installable PWA with offline caching
- Minimalist icon set included (PNG 64–512)
- No copyrighted media used

## Run locally
Open `index.html` with a static file server (required for service worker). For example:

```bash
# Python 3
python -m http.server 8080
# then open http://localhost:8080
```

Or use any static host (Netlify, Vercel, GitHub Pages).

## Deploy
Upload the entire folder to a static host. That's it. The service worker pre-caches core assets for offline play.

## Controls
- **WASD / Arrow Keys** — Move
- **Space / Play button** — Start / Pause
- **Touch** — Swipe to move

Enjoy!
