// shots.js — deterministic screenshot scenes for the make.fun dossier.
// Each scene steps the real simulation with a simple autopilot until
// the frame tells the story (banked at a gold ring, tracers flying at
// the DREADNOUGHT, on final approach, or the title over live terrain),
// then freezes so any capture moment shows the same composed frame.

import { clamp } from './config.js';
import { createFlightState, stepFlight } from './flight.js';
import { createWorld, nextRing, bossEnemy, spawnInterceptWave } from './world.js';
import {
  createMissionState, startSortie, stepMissions, getThrustScale, PHASE,
} from './missions.js';

const DT = 1 / 60;

export function autopilotToPoint(flight, targetXM, targetAltFt, throttleSet) {
  const desiredLatVel = clamp((targetXM - flight.lateralM) * 0.34, -24, 24);
  const bankInput = clamp((desiredLatVel - flight.lateralVelMs) * 0.055, -1, 1);
  const desiredVs = clamp((targetAltFt - flight.altitudeFt) * 2.1, -1900, 1500);
  const pitchInput = clamp((desiredVs - flight.verticalSpeedFpm) * 0.0012, -1, 1);
  return {
    pitchInput,
    bankInput,
    throttleInput: 0,
    throttleSet: throttleSet == null ? 0.6 : throttleSet,
    fire: false,
  };
}

function stepSim(game, input) {
  input.thrustScale = getThrustScale(game.mission);
  stepFlight(game.flight, input, DT);
  return stepMissions(game.mission, game.world, game.flight, input, DT);
}

function freshGame(seed) {
  const flight = createFlightState();
  const world = createWorld(seed);
  const mission = createMissionState();
  startSortie(mission, world, flight, 1);
  return { flight, world, mission };
}

function stageRing(seed) {
  const game = freshGame(seed);
  // Fly the course until the third ring is close, then settle into a
  // banked turn toward it so the frozen frame shows real flying.
  let guard = 0;
  while (guard++ < 60 * 90) {
    const ring = nextRing(game.world);
    if (!ring) break;
    const ahead = ring.distM - game.flight.distanceM;
    const isTargetRing = game.world.nextRingIndex === 2;
    if (isTargetRing && ahead < 300) break;
    stepSim(game, autopilotToPoint(game.flight, ring.xM, ring.altFt, 0.62));
  }
  const ring = nextRing(game.world);
  if (ring) {
    game.flight.lateralM = ring.xM - 95;
    game.flight.altitudeFt = ring.altFt - 130;
    game.flight.bankDeg = 26;
    game.flight.pitchDeg = 5;
    game.flight.speedKt = 148;
    game.flight.throttle = 0.66;
    game.flight.headingDeg = 104;
    game.flight.verticalSpeedFpm = 640;
    game.flight.lateralVelMs = 14;
    for (let i = 0; i < 10; i++) {
      stepSim(game, autopilotToPoint(game.flight, ring.xM, ring.altFt, 0.66));
    }
    game.flight.bankDeg = 27;
  }
  game.mission.fuel = 76;
  game.mission.hull = 92;
  game.mission.score = 1240;
  game.mission.comboChain = 3;
  game.mission.comboTimer = 4.2;
  game.mission.banner = '';
  game.mission.bannerTimer = 0;
  return game;
}

function stageIntercept(seed) {
  const game = freshGame(seed);
  const { flight, world, mission } = game;
  // Jump straight to the boss sortie's intercept phase.
  startSortie(mission, world, flight, 3);
  for (const ring of world.rings) { ring.resolved = true; ring.passed = true; }
  world.nextRingIndex = world.rings.length;
  mission.phase = PHASE.INTERCEPT;
  mission.ringsResolved = 7;
  mission.ringsPassed = 6;
  mission.killsNeeded = 3;
  mission.kills = 1;
  mission.score = 4860;
  mission.comboChain = 2;
  mission.comboTimer = 3.4;
  mission.fuel = 47;
  mission.hull = 61;
  spawnInterceptWave(world, flight, mission.sortie, true);
  let guard = 0;
  while (guard++ < 60 * 40) {
    const boss = bossEnemy(world);
    if (!boss) break;
    const input = autopilotToPoint(flight, boss.xM, boss.altFt, 0.72);
    input.fire = boss.distAheadM < 700;
    stepSim(game, input);
    if (boss.distAheadM < 430 && world.bullets.length >= 4) break;
  }
  const boss = bossEnemy(world);
  if (boss) {
    boss.distAheadM = 415;
    boss.hp = Math.round(boss.maxHp * 0.68);
    flight.lateralM = boss.xM - 26;
    flight.altitudeFt = boss.altFt - 60;
    flight.bankDeg = -13;
    flight.pitchDeg = 3;
    flight.speedKt = 166;
    flight.throttle = 0.78;
    flight.headingDeg = 96;
    // A few fresh tracers and incoming fire frozen mid-flight.
    world.bullets.push(
      { distAheadM: 120, xM: flight.lateralM - 4, altFt: flight.altitudeFt + 12, vxMs: 2, valtFpm: 40, life: 2 },
      { distAheadM: 210, xM: flight.lateralM + 3, altFt: flight.altitudeFt + 26, vxMs: 1, valtFpm: 30, life: 2 },
      { distAheadM: 305, xM: flight.lateralM - 2, altFt: flight.altitudeFt + 40, vxMs: 1, valtFpm: 20, life: 2 },
    );
    world.enemyBullets.push(
      { distAheadM: 190, xM: flight.lateralM + 30, altFt: flight.altitudeFt + 90, vxMs: -4, valtFpm: -30, damage: 9, life: 2 },
      { distAheadM: 260, xM: flight.lateralM - 44, altFt: flight.altitudeFt + 150, vxMs: 5, valtFpm: -40, damage: 9, life: 2 },
    );
  }
  // The staging flight may have taken fire; present the composed
  // mid-fight state the screenshot is meant to show.
  mission.hull = 61;
  mission.fuel = 47;
  mission.phase = PHASE.INTERCEPT;
  mission.crashReason = null;
  mission.banner = '';
  mission.bannerTimer = 0;
  return game;
}

function stageLanding(seed) {
  const game = freshGame(seed);
  const { flight, world, mission } = game;
  startSortie(mission, world, flight, 2);
  for (const ring of world.rings) { ring.resolved = true; ring.passed = true; }
  world.nextRingIndex = world.rings.length;
  mission.phase = PHASE.LANDING;
  mission.ringsResolved = 7;
  mission.ringsPassed = 7;
  mission.kills = 5;
  mission.killsNeeded = 5;
  mission.score = 6930;
  mission.comboChain = 4;
  mission.comboTimer = 4.8;
  mission.fuel = 34;
  mission.hull = 78;
  world.runway.active = true;
  world.runway.startDistM = flight.distanceM + 880;
  world.runway.xM = 0;
  flight.lateralM = 7;
  flight.altitudeFt = 152;
  flight.speedKt = 97;
  flight.throttle = 0.34;
  flight.pitchDeg = -4;
  flight.bankDeg = 3;
  flight.verticalSpeedFpm = -320;
  flight.headingDeg = 90;
  flight.gearDown = true;
  for (let i = 0; i < 14; i++) {
    const input = autopilotToPoint(flight, 0, Math.max(60, flight.altitudeFt - 6), 0.34);
    input.pitchInput = clamp(input.pitchInput, -0.35, 0.2);
    stepSim(game, input);
    flight.gearDown = true;
  }
  // Re-centre for the composed final-approach frame.
  world.runway.startDistM = flight.distanceM + 840;
  flight.lateralM = 6;
  flight.altitudeFt = 148;
  flight.speedKt = 96;
  flight.verticalSpeedFpm = -310;
  flight.bankDeg = 2;
  flight.pitchDeg = -3;
  flight.gearDown = true;
  mission.banner = '';
  mission.bannerTimer = 0;
  return game;
}

function stageMenu(seed) {
  const game = freshGame(seed);
  for (let i = 0; i < 60 * 6; i++) {
    const ring = nextRing(game.world);
    const target = ring ? { x: ring.xM, alt: ring.altFt } : { x: 0, alt: 1400 };
    stepSim(game, autopilotToPoint(game.flight, target.x, target.alt, 0.6));
  }
  game.flight.bankDeg = 17;
  game.mission.banner = '';
  game.mission.bannerTimer = 0;
  return game;
}

export function setupShot(name, seed) {
  const numericSeed = seed == null ? 1 : seed;
  switch (name) {
    case 'ring':
      return { game: stageRing(numericSeed), screen: 'play', frozen: true };
    case 'intercept':
      return { game: stageIntercept(numericSeed), screen: 'play', frozen: true };
    case 'landing':
      return { game: stageLanding(numericSeed), screen: 'play', frozen: true };
    case 'menu':
      return { game: stageMenu(numericSeed), screen: 'menu', frozen: true };
    default:
      return null;
  }
}
