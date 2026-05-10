# NEON DASH 3000

A polished, juice-packed HTML5 endless runner. Tap, jump, dash, dive, grind, and rack up combo chains across 8 biomes and 11 game modes. No build step — just open `index.html`.

**Play it now:** https://djkdjkm.github.io/funrun/

---

## Highlights

- **11 game modes** — Zen · Coin Rush · Classic Dash · Marathon · Disco · Speedrun · Boss Rush · Chaos · Blitz · Hardcore · Nightmare
- **29 unlockable skins** with cosmetic perks (jump, hover, dash, coin value, score multiplier)
- **16 achievements** that unlock exclusive achievement-only skins
- **3 daily quests** that refresh every day, plus a 7-day login reward streak
- **8 biomes** that auto-rotate during play — Neon City, Cyber Forest, Sunset Highway, Deep Space, Lava Rush, Candy Dream, Underwater, Frozen Tundra
- **Boss fights** (THE OVERSEER) every 1500m in Classic, every 300m in Boss Rush
- **Mega events** — Rocket Mode, Coin Storm, Giant Mode, plus a Mystery Box `?` powerup that rolls one
- **Stunt vocabulary** — air dash, dive bomb, ground pound, stomp, spin attack, wall bounce, triple jump, slide jump, charge jump, hover, rail grind, coin chain, super-stunt slow-mo
- **Persistent wallet** — coins survive across sessions; spend on skins
- **Cinematic feel** — screen shake, hit-stop, chromatic vignettes, particle bursts, milestone fireworks, achievement toasts

## Controls

| Input | Action |
|---|---|
| `SPACE` / `↑` | Tap — Jump (×2). Hold on ground — **Charge Jump**. Hold in air — **Hover**. |
| `↓` / `SHIFT` | Slide. In air — **Fast-fall** → **Ground Pound** on landing. |
| `F` | **Air Dash** (forward). `F` + `↓` — **Dive Bomb**. |
| `Click` / `Tap` | Same as Space |
| `P` | Pause |
| `M` | Mute |
| `ESC` | Back to dashboard |

Implicit stunts: stomp drones, spin-hit during double-jump, wall-bounce off tall walls, full-rotation triple jump, grind yellow rails, coin chains.

## Run locally

Clone and open `index.html` in any modern browser. No server needed.

```
git clone https://github.com/DJKDJKM/funrun.git
cd funrun
start index.html       # Windows
open  index.html       # macOS
xdg-open index.html    # Linux
```

## Project structure

```
.
├── index.html       # entry point — dashboard hub + game canvas
├── styles.css       # all styling
└── js/
    ├── storage.js     # wallet, skins, achievements, quests, daily streak
    ├── skins.js       # 29 skin definitions + perk modifiers
    ├── modes.js       # 11 mode configs
    ├── achievements.js # 16 milestone achievements
    ├── quests.js      # daily quest pool
    ├── dashboard.js   # hub UI: tile grid, modals, toasts
    └── game.js        # main engine: state, render, update, input
```

## License

© 2026 DJKDJKM. All rights reserved.

This source is published for visibility but is **not** licensed for reuse, redistribution, or modification. Please don't republish or rehost without permission.
