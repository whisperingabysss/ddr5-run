# DDR5 RUN: Escape Sam Altman

A 3D WebGL endless runner built with **Three.js + TypeScript + Vite**.

You are a **64GB DDR5-6400 stick of RAM** sprinting for your life down an endless hyperscale datacenter highway while **Sam Altman** chases you down with a Compute Vacuum to feed you into the next training cluster.

## Features

- **3-Lane Subway-Surfers-Style 3D Action** — Dodge towering H100 GPU racks, jump over cooling server blades, slide under `$7 TRILLION` training laser gates, and weave past rolling server trolleys.
- **Procedural 3D DDR5 Stick** — Matte-black aluminum heatspreader, gold 288-pin contact edge with off-center DDR5 key notch, cycling RGB light bar, and animated sprinting limbs.
- **Relentless Pursuer** — Sam Altman runs behind you shouting cluster demands (`"NEED MORE COMPUTE"`, `"$7 TRILLION PLEASE"`, `"AGI IN 2 WEEKS"`). Stumble on an obstacle edge and he closes the gap.
- **Power-Ups**:
  - **XMP Overclock** — Rainbow strobe overdrive, turbo speed, and smash right through obstacles for bonus points.
  - **Thermal Paste Shield** — Absorbs one fatal collision.
  - **Dual-Channel Magnet** — Pulls MHz clock chips from all three lanes.
- **Zero External Assets** — 100% procedural Three.js geometry, dynamic CanvasTextures, and Web Audio API synth sound effects.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move Left / Right | `A` / `D` or `←` / `→` | Swipe Left / Right |
| Jump | `W` / `↑` / `Space` | Swipe Up |
| Slide / Fast-Fall | `S` / `↓` | Swipe Down |
| Pause / Resume | `P` or `Esc` | Pause button |
| Mute / Unmute Audio | `M` | Audio button |

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5175` in your browser.

## Production Build & GitHub Pages

```bash
npm run build
```

`vite.config.ts` uses `base: './'`, so the contents of `dist/` can be deployed directly to GitHub Pages or any static host.

## License

MIT
