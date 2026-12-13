# DDR5 RUN: Escape Sam Altman

A 3D WebGL endless runner built with **Three.js + TypeScript + Vite** (and packaged for Android with **Capacitor**).

You are a **64GB DDR5-6400 stick of RAM** sprinting for your life down a vibrant hyperscale datacenter highway while **Sam Altman** tries to scoop you up for the next training cluster.
this might be the funniest idea i've had 

## Download Android APK

Grab the latest Android APK directly from the [GitHub Releases page](https://github.com/whisperingabysss/ddr5-run/releases).

## Features

- **3-Lane Subway-Surfers-Style 3D Action** — Dodge towering H100 GPU racks, jump over cooling server blades, slide under `$7 TRILLION` training laser gates, and weave past rolling server trolleys.
- **Procedural 3D DDR5 Stick** — Matte-black aluminum heatspreader, gold 288-pin contact edge with off-center DDR5 key notch, cycling RGB light bar, and animated sprinting limbs.
- **Sam Altman & SAMCOINS** — Sam bursts into chase right at the start before falling behind once you break free (and surges back if you trip!). If he catches you, watch the **Stargate Cluster Insertion Cutscene** as he slams you into a server DIMM slot. Collect spinning golden **SAMCOINS** stamped with Sam's face along the track.
- **10k Point Boss Fights** — Reach 10,000 points to face a **Senior OpenAI Developer** (and stronger tiers every +10k). A **Fiber Optic Laser Cable** attaches to your DDR5 stick so you can blast him while dodging sudden jukes, Merge Conflict walls, Stack Overflow sweeps, and OOM beams.
- **7-Tier RAM Evolution Shop** — Start as a humble green `2GB DDR3` PCB stick and spend collected **SAMCOINS** to evolve through `8GB DDR4` → `16GB DDR5` → `64GB DDR5 RGB` → `128GB ECC` → `256GB HBM3E` → **FULL DATACENTER** (unlocking higher score multipliers, starting shields, passive coin magnet, and up to 5x Fiber Optic Laser damage!).
- **Goofy Illustrated Obstacles** — High-contrast NVIDIA H100 GPUs (`$40,000 — NO GAMERS`), sweating `99°C` server blades, `$7 Trillion` cash-stack laser gates, and angry Stargate Express trolleys.
- **Sam's "People Don't Need RAM" BGM** — Viral DRAM speech loop with live subtitle ticker + procedural Web Audio synth SFX.
- **Power-Ups**:
  - **XMP Overclock** — Rainbow strobe overdrive, turbo speed, and smash right through obstacles for bonus points.
  - **Thermal Paste Shield** — Absorbs one fatal collision.
  - **Dual-Channel Magnet** — Pulls SAMCOINS from all three lanes.
- **Web Audio Synth SFX** — Procedural sound effects and bassline with zero external audio files.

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

## Android APK Build (Capacitor)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

An automated GitHub Actions workflow (`.github/workflows/android-apk.yml`) builds and publishes `ddr5-run.apk` on every push to `main`.

## Credits

- Sam Altman portrait (`public/sam-face.png`) adapted from [TechCrunch Disrupt SF 2019](https://commons.wikimedia.org/wiki/File:Sam_Altman_TechCrunch_SF_2019_Day_2_Oct_3_(cropped).jpg) via Wikimedia Commons (CC BY 2.0).

## License

MIT
