# SKYSTRIKE — a browser flight game

[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An entry in make.fun's [best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

**SKYSTRIKE** is a complete arcade flight game that runs offline in a desktop browser from its own
files. You pilot a propeller fighter over a scrolling coastline — snow-capped ranges, drifting cloud
banks and open sea — through escalating waves of drones, fighters and floating rocks. Chain kills to
raise your combo multiplier, graze enemy fire for near-miss bonuses, grab weapon, shield, boost and
repair pickups, and every 90 seconds face the Dreadnought, a multi-phase boss with radial barrages
and homing missiles. The HUD shows score, wave, weapon level and live flight instruments
(altitude, airspeed and heading), and each sortie ends with a graded debrief (S/A/B/C).

![SKYSTRIKE gameplay](screenshots/1-gameplay.jpg)

## Controls

- **Move** — WASD / arrow keys, mouse, or touch drag
- **Fire** — Space / J, or hold the on-screen FIRE button on touch screens
- **Pause** — P or Esc · **Sound** — M · **Restart** — R after a sortie, Enter to launch

## Features

- Four enemy types with distinct behaviour, wave formations every 30 seconds, and a three-phase boss
- Combo multiplier (×2/×4/×8), near-miss graze bonuses, five pickup types, four weapon levels
- Canvas-drawn art throughout: parallax terrain, day-cycle sky, particle explosions, screen shake
- Synthesised sound effects and a chiptune music loop (WebAudio, no audio files)
- Responsive layout for desktop and mobile portrait, local best-score saving
- Zero dependencies and zero network requests: one static page under `game/`

## Play locally

Requires Node.js 22.18 or later (only for the local server; the game itself is static files).

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Repository layout

- `game/` — the playable game (`index.html`, self-contained, no build step)
- `screenshots/` — four screenshots of the game (gameplay, boss, menu, debrief)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit
- `serve.ts` — a tiny static server for local play
- `shots.json` — how each screenshot is reproduced (`?autostart`, `?boss`, `?end` shot hooks)

## License

MIT — see [LICENSE](LICENSE).
