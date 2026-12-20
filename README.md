# SKYSTRIKE Courier — a mission flight game

[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An entry in make.fun's [best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

**SKYSTRIKE Courier** is a chase-view mission flight game that runs offline in a browser from a
single HTML file. You fly coastal mail routes in one little propeller plane: thread the
checkpoint rings, drop your cargo on the target (mind the wind drift — a live predicted-impact
marker shows where the crate will land), then grease the landing on a PAPI-lit runway, graded
S/A/B/C/D by descent rate, centreline and touchdown zone. Six routes, six weathers, one big job.

![SKYSTRIKE cargo drop in the rain](screenshots/1-delivery.jpg)

## The campaign

- **6 routes, rising difficulty** — Harbor Run (clear, 4 rings, 1 drop) → Coastal Mail
  (overcast, crosswind) → Rainy Valley (rain, 2 drops) → Dusk Delivery (gusty shear) →
  Night Freight (moonlit, runway edge lights) → Storm Line (storm, 7 rings, 3 drops).
  Finish a route to unlock the next; each route awards 0–3 stars by score, with best scores
  and campaign progress saved locally.
- **Three phases per route** — checkpoint rings scored by centring accuracy; cargo drops with
  parachute physics, wind drift and precision tiers (bullseye 500 down to a near-miss 20);
  and a graded landing with glidepath/centreline guidance, flare, go-around when unstable,
  and fuel-limited retries.
- **Weather that flies** — clear, overcast, rain, dusk shear, night and storm change
  visibility (fog), gusts and turbulence, and cargo drift; rain streaks, lightning and
  navigation lights sell the mood. Wind speed and direction are on the HUD and in the physics.
- **A real flight model** — throttle with lag, airspeed/altitude/vertical-speed/compass/fuel
  instruments, stall buffet and warnings, cargo weight that dulls handling and raises stall
  speed until you drop it, combo multipliers up to ×3, and time/fuel bonuses.
- **Sound** — synthesised WebAudio throughout: engine hum following throttle, wind noise,
  ring chimes, cargo release, bullseye and touchdown cues, thunder. No audio files.

## Controls

- **Pitch** — W/S or ↑/↓ (↑ climbs, arcade style)
- **Bank / turn** — A/D or ←/→, or drag (touch supported)
- **Throttle** — Shift/Ctrl, Q/E, or mouse wheel
- **Drop cargo** — Space / J, or the on-screen DROP button
- **Pause** — P or Esc · **Sound** — M · **Restart route** — R

## Play locally

Requires Node.js 22.18 or later (only for the local server; the game itself is one static file).

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` with any static HTTP server.

## Repository layout

- `game/index.html` — the whole game: flight model, missions, weather, rendering, instruments
  and audio in one self-contained file (screenshot hooks: `?shot=menu|brief|drop|storm|landing|debrief`, `?end` for the debrief)
- `screenshots/` — four screenshots (cargo delivery, storm run, route menu, landing debrief)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit
- `serve.ts` — a tiny static server for local play
- `shots.json` — how each screenshot is reproduced

## License

MIT — see [LICENSE](LICENSE).
