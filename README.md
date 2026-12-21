# SKYSTRIKE Courier — 72 routes, 10 ways to fly

[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xiaomoliqi-boop/skystrike-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An entry in make.fun's [best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

**SKYSTRIKE Courier** is a chase-view mission flight game in plain static files — no build step, no network requests.
Fly **72 routes across six regions** — Harbor Bay, Vermilion Canyon, Snowfield, Archipelago,
Dust Desert and Night Port — delivering cargo with a shifting center of gravity, winching
survivors from the sea, photographing landmarks in the frame, threading canyon arches under a
height limit, riding thermals with a dead engine, racing your own ghost — then grease the
landing, graded S/A/B/C/D. Earn 216 stars, unlock regions, refits and liveries, chase 20
achievements and a date-seeded daily challenge.

![Golden-hour chase view banking toward a checkpoint ring over the coast](screenshots/1-cover.jpg)
![Cockpit view on a PAPI-guided final](screenshots/2-cockpit.jpg)

## Mission types (10)

- **Delivery** — cargo sits fore/aft/port/starboard and shifts your trim; drop order changes
  how the plane handles. A live impact marker predicts the landing point, wind included.
- **Photo recon** — the shutter only counts inside a distance/altitude/alignment window;
  framing quality scores the shot.
- **Winch rescue** — hover low and slow over survivors, winch them up, ferry them to the
  hospital pad. Passengers change your stall speed.
- **Canyon run** — thread golden arches *below* the height line or they don't count;
  the walls are not forgiving.
- **Dead-stick** — engine out at altitude: glide home on thermals (watch the birds) and
  ridge lift, or land short.
- **Ghost race** — your best run flies beside you as a translucent ghost, split times at
  every ring.
- **Formation** — hold station on the leader; score ticks while you stay in the slot.
- **Weather front** — a storm wall drifts across the route; thread the moving gap or go around.
- **Carrier deck** — a pitching deck, steep approach, arrestor-wire touchdown zone.
- **Mixed ops** — routes that chain several of the above.

Eight weathers (clear, overcast, rain, fog, dusk, night, storm, snow) drive visibility,
gusts, turbulence and cargo drift. Every route ends with a graded landing — descent rate,
centreline, touchdown zone and speed — with go-arounds when unstable and fuel to manage.

## Systems

- **Campaign** — region tabs with per-route stars, best scores and locks; 10 stars in a
  region unlocks the next. Progress, ghosts and bests persist locally.
- **Hangar** — spend stars on engine, tank and cargo refits (three tiers each) and four liveries.
- **Achievements** — 20 of them, from First Delivery to Flawless.
- **Daily challenge** — a date-seeded route that changes every day.
- **Instruments** — airspeed, altimeter, vertical speed, fuel, wind, CG trim gauge,
  objective progress rail, heading tape; stall buffet and warnings included.
- **Cockpit view (C)** — a full instrument panel: attitude indicator, airspeed and
  altimeter dials, heading tape, gear lights, stall lamp and throttle quadrant,
  looking over the cowling and prop arc at PAPI glidepath lights on final.
- **Sound** — fully synthesised WebAudio: engine, wind, winch, shutter, thermal cues,
  thunder, touchdown. No audio files, no network requests, 60 fps.

## Controls

- **Pitch** — W/S or ↑/↓ (↑ climbs, arcade style)
- **Bank / turn** — A/D or ←/→, or drag (touch supported)
- **Throttle** — Shift/Ctrl, Q/E, or mouse wheel
- **Action** — Space / J: drop cargo, photo shutter, winch (context-sensitive)
- **Pause** — P or Esc · **Sound** — M · **Restart route** — R · **Cockpit view** — C

## Play locally

Requires Node.js 22.18 or later (only for the local server; the game itself is one static file).

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` with any static HTTP server.

## Repository layout

- `game/index.html` — page shell, styles and panels; the game code is split by job:
  `campaign.js` (72-route generator, saves), `flight-model.js` (physics, graded landings),
  `missions.js` (rings, drops, winch, photo), `input.js`, `audio.js`, `render.js` (sky,
  terrain, aircraft, cockpit), `hud.js` (instruments), `panels.js` (menus, debrief),
  `autopilot.js` (autopilot + screenshot scenes), `main-loop.js`
  (screenshot hooks: `?shot=cover|cockpit|winch|map&seed=1`)
- `screenshots/` — golden-hour chase cover, cockpit final, winch rescue, campaign map
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit
- `serve.ts` — a tiny static server for local play
- `shots.json` — how each screenshot is reproduced

## License

MIT — see [LICENSE](LICENSE).
