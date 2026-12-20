# SKYSTRIKE — a browser flight game

[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An entry in make.fun's [best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

**SKYSTRIKE** is a chase-view arcade flight game that runs offline in a desktop browser from its
own files. You sit behind a propeller fighter over a scrolling coastline — field patches and a
river below, sea and shoreline to port, snow-capped ranges on both horizons, drifting cloud banks
and a lit coastal town for scale — and fly complete sorties: a seven-ring course, an intercept
against drones and fighters (every third sortie, the multi-turret DREADNOUGHT airship), and a
graded landing on a lit runway with PAPI glidepath lights. Manage the throttle, watch the fuel
and hull gauges, respect the stall, and chain rings and kills for combo multipliers. A good
landing refuels and repairs the aircraft and launches the next, harder sortie; a crash ends the
run with a graded debrief (S/A/B/C/D).

![SKYSTRIKE ring course](screenshots/1-ring.jpg)

## Flying

- **Chase camera** — the fighter fills the lower frame, banking and pitching against the horizon;
  the camera eases after it and never fights the pilot.
- **Flight model** — throttle with lag, speed bled by climbs and fed by descents, bank-driven
  turns that weaken at low speed, a full stall (nose drop, sink, buffet shake) and an overspeed
  warning. Heading, altitude and vertical speed are real numbers on real instruments.
- **Instruments** — a lit panel with round airspeed and altimeter gauges, an artificial horizon
  that pitches and rolls with the aircraft, a vertical-speed indicator, fuel gauge, throttle and
  hull bars, a heading tape, and big ALT / SPD / HDG numerals.
- **Missions** — ring course scored by centring accuracy, intercept with return fire, boss
  airship with radial and aimed barrages, and landings graded GREASED / SMOOTH / HARD / CRASH by
  alignment, descent rate and speed.
- **Resources** — fuel drains with throttle (empty means a sputtering glide), enemy fire and
  hard landings damage the hull, and combo chains multiply ring, kill and landing scores.
- **Sound** — synthesised engine hum that follows throttle and airspeed, gunfire, explosions,
  ring chimes that rise with the combo, stall buffet, warnings and a menu music loop (WebAudio,
  no audio files).

## Controls

- **Pitch** — W/S or ↑/↓ (↑ climbs, arcade style); the mouse also steers
- **Bank / turn** — A/D or ←/→; touch drag steers on mobile
- **Throttle** — Shift/Ctrl, Q/E, mouse wheel, or the on-screen THR ± buttons
- **Fire** — Space / J, or hold the on-screen FIRE button
- **Pause** — P or Esc · **Sound** — M · **Restart** — R after a debrief, Enter to launch

## Play locally

Requires Node.js 22.18 or later (only for the local server; the game itself is static files).

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`. ES modules need an
HTTP origin, so opening the file directly will not load the scripts.

## Repository layout

- `game/index.html` — page shell, menu/debrief panels and styles; loads the game module
- `game/src/config.js` — every tuning constant: flight, missions, scoring, palette
- `game/src/random.js` — seeded random generator for reproducible worlds and screenshots
- `game/src/input.js` — keyboard, mouse and touch controls
- `game/src/flight.js` — the flight model: throttle, pitch, bank, speed, stall, heading
- `game/src/world.js` — terrain, rings, runway, enemies, bullets and particles
- `game/src/missions.js` — sortie phases, objectives, scoring, landing grading, difficulty
- `game/src/render.js` — the 3-D scene: sky, terrain, rings, runway, aircraft, effects
- `game/src/instruments.js` — gauges, heading tape, HUD readouts and warning banners
- `game/src/audio.js` — synthesised engine, sound effects and music
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=ring|intercept|landing|menu`)
- `game/src/main.js` — boot, game loop and screen state machine
- `screenshots/` — four screenshots of the game (ring course, intercept, landing, menu)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit
- `serve.ts` — a tiny static server for local play
- `shots.json` — how each screenshot is reproduced

## License

MIT — see [LICENSE](LICENSE).
