// missions.js — sortie structure and scoring: the ring course, the
// intercept (with the DREADNOUGHT boss every third sortie), the graded
// landing, fuel and hull bookkeeping, and the difficulty ramp.
// Pure logic over flight + world state; safe to import in Node.

import { MISSION, SCORE, DAMAGE, clamp } from './config.js';
import {
  generateRings, placeRunway, spawnInterceptWave, bossEnemy,
  nextRing, stepWorld, touchdownSmoke,
} from './world.js';
import { resetFlightForSortie } from './flight.js';

export const PHASE = {
  RING: 'ring',
  INTERCEPT: 'intercept',
  LANDING: 'landing',
  LANDED: 'landed',
  CRASHED: 'crashed',
};

export function createMissionState() {
  return {
    phase: PHASE.RING,
    sortie: 1,
    score: 0,
    bestCombo: 1,
    comboChain: 0,
    comboTimer: 0,
    ringsPassed: 0,
    ringsResolved: 0,
    ringsPassedTotal: 0,
    kills: 0,
    killsTotal: 0,
    killsNeeded: MISSION.interceptsBase,
    landings: 0,
    fuel: MISSION.fuelStart,
    hull: MISSION.hullMax,
    phaseTime: 0,
    landedTimer: 0,
    lastLandingGrade: null,
    crashReason: null,
    fuelEmptyWarned: false,
    banner: '',
    bannerTimer: 0,
    objective: '',
  };
}

export function comboMultiplier(mission) {
  return Math.min(1 + mission.comboChain * SCORE.comboStep, SCORE.comboMaxMult);
}

export function getThrustScale(mission) {
  return mission.fuel > 0 ? 1 : 0.1;
}

export function isBossSortie(sortie) {
  return sortie % MISSION.bossEverySorties === 0;
}

function setBanner(mission, text, seconds) {
  mission.banner = text;
  mission.bannerTimer = seconds == null ? 2.4 : seconds;
}

export function startSortie(mission, world, flight, sortie) {
  mission.sortie = sortie;
  mission.phase = PHASE.RING;
  mission.phaseTime = 0;
  mission.ringsPassed = 0;
  mission.ringsResolved = 0;
  mission.kills = 0;
  mission.fuelEmptyWarned = false;
  mission.crashReason = null;
  mission.lastLandingGrade = null;
  mission.fuel = Math.max(68, MISSION.fuelStart - (sortie - 1) * 4);
  mission.hull = sortie === 1 ? MISSION.hullMax : clamp(mission.hull + MISSION.hullRepairOnLanding, 1, MISSION.hullMax);
  world.runway.active = false;
  world.enemies = [];
  world.enemyBullets = [];
  world.bullets = [];
  generateRings(world, flight, sortie);
  setBanner(mission, `SORTIE ${sortie} — RING COURSE`, 2.6);
  updateObjective(mission, world, flight);
  return mission;
}

export function gradeLanding(touchdown) {
  const lateral = Math.abs(touchdown.lateralOffsetM || 0);
  const descent = Math.abs(touchdown.descentRateFpm || 0);
  const speed = touchdown.speedKt || 0;
  if (!touchdown.onRunway) return { grade: 'CRASH', score: 0, hullDamage: 100, reason: 'Touched down off the runway' };
  if (descent > 1150 || speed > 175 || lateral > 42) {
    return { grade: 'CRASH', score: 0, hullDamage: 100, reason: 'Arrival too fast, steep or off-centre' };
  }
  if (lateral <= 8 && descent <= 260 && speed >= 72 && speed <= 118) {
    return { grade: 'GREASED', score: SCORE.landingGreased, hullDamage: 0, reason: 'Textbook touchdown' };
  }
  if (lateral <= 18 && descent <= 460 && speed <= 138) {
    return { grade: 'SMOOTH', score: SCORE.landingSmooth, hullDamage: 0, reason: 'Firm but tidy arrival' };
  }
  if (descent <= 820 && speed <= 162) {
    return { grade: 'HARD', score: SCORE.landingHard, hullDamage: DAMAGE.hardLanding, reason: 'Heavy arrival — airframe stressed' };
  }
  return { grade: 'CRASH', score: 0, hullDamage: 100, reason: 'The runway ran out of forgiveness' };
}

export function finalGrade(mission) {
  const score = mission.score;
  if (score >= 14000) return 'S';
  if (score >= 9000) return 'A';
  if (score >= 5500) return 'B';
  if (score >= 2600) return 'C';
  return 'D';
}

function addScore(mission, base, events, label) {
  const value = Math.round(base * comboMultiplier(mission));
  mission.score += value;
  events.push({ type: 'score', value, label: label || '' });
  return value;
}

function bumpCombo(mission) {
  mission.comboChain += 1;
  mission.comboTimer = MISSION.comboWindowSec;
  mission.bestCombo = Math.max(mission.bestCombo, comboMultiplier(mission));
}

function crash(mission, events, reason) {
  mission.phase = PHASE.CRASHED;
  mission.crashReason = reason;
  events.push({ type: 'crash', reason });
}

function updateObjective(mission, world, flight) {
  if (mission.phase === PHASE.RING) {
    const ring = nextRing(world);
    const dist = ring ? Math.max(0, Math.round(ring.distM - flight.distanceM)) : 0;
    mission.objective = `Fly through ring ${Math.min(mission.ringsResolved + 1, MISSION.ringsPerSortie)} of ${MISSION.ringsPerSortie} · ${dist} m`;
  } else if (mission.phase === PHASE.INTERCEPT) {
    const boss = bossEnemy(world);
    mission.objective = boss
      ? `Bring down the DREADNOUGHT · hull ${Math.max(0, Math.ceil((boss.hp / boss.maxHp) * 100))}%`
      : `Shoot down ${mission.killsNeeded - mission.kills} more hostile${mission.killsNeeded - mission.kills === 1 ? '' : 's'}`;
  } else if (mission.phase === PHASE.LANDING) {
    const dist = Math.max(0, Math.round(world.runway.startDistM - flight.distanceM));
    mission.objective = `Land on the runway · threshold ${dist} m · gear down`;
  } else if (mission.phase === PHASE.LANDED) {
    mission.objective = 'Touchdown confirmed — refuelling and repairing';
  } else if (mission.phase === PHASE.CRASHED) {
    mission.objective = mission.crashReason || 'Aircraft lost';
  }
}

function handleWorldEvents(mission, world, flight, worldEvents, events) {
  for (const event of worldEvents) {
    if (event.type === 'ringPass') {
      mission.ringsPassed += 1;
      mission.ringsPassedTotal += 1;
      mission.ringsResolved += 1;
      bumpCombo(mission);
      const gained = addScore(mission, SCORE.ringBase + event.accuracy * SCORE.ringAccuracyBonus, events, 'RING');
      events.push({ type: 'ringPass', accuracy: event.accuracy, gained });
    } else if (event.type === 'ringMiss') {
      mission.ringsResolved += 1;
      mission.comboChain = 0;
      mission.score = Math.max(0, mission.score - SCORE.ringMissPenalty);
      events.push({ type: 'ringMiss', errM: event.errM });
    } else if (event.type === 'kill') {
      mission.kills += 1;
      mission.killsTotal += 1;
      bumpCombo(mission);
      const base = event.kind === 'boss' ? SCORE.bossKill : event.kind === 'fighter' ? SCORE.fighterKill : SCORE.droneKill;
      const gained = addScore(mission, base, events, event.kind === 'boss' ? 'DREADNOUGHT DOWN' : 'KILL');
      events.push({ type: 'kill', kind: event.kind, gained });
    } else if (event.type === 'playerHit') {
      mission.hull -= event.damage;
      mission.comboChain = 0;
      events.push({ type: 'playerHit', damage: event.damage, source: event.source });
      if (mission.hull <= 0) {
        mission.hull = 0;
        crash(mission, events, event.source === 'collision' ? 'Mid-air collision' : 'Shot down by enemy fire');
      }
    } else if (event.type === 'enemyEscaped' && mission.phase === PHASE.INTERCEPT) {
      // Hostiles that slip past are replaced so the phase can finish.
      if (mission.kills < mission.killsNeeded && !bossEnemy(world)) {
        spawnInterceptWave(world, flight, mission.sortie, false);
      }
    } else if (event.type === 'shoot' || event.type === 'enemyShoot' || event.type === 'enemyHit') {
      events.push(event);
    }
  }
}

function checkPhaseTransitions(mission, world, flight, events) {
  if (mission.phase === PHASE.RING && mission.ringsResolved >= MISSION.ringsPerSortie) {
    mission.phase = PHASE.INTERCEPT;
    mission.phaseTime = 0;
    const withBoss = isBossSortie(mission.sortie);
    mission.kills = 0;
    mission.killsNeeded = withBoss ? 3 : MISSION.interceptsBase + Math.min(3, mission.sortie - 1);
    spawnInterceptWave(world, flight, mission.sortie, withBoss);
    if (withBoss) {
      setBanner(mission, 'WARNING — DREADNOUGHT AHEAD', 3);
      events.push({ type: 'bossWarning' });
    } else {
      setBanner(mission, 'INTERCEPT — HOSTILES AHEAD', 2.4);
    }
    events.push({ type: 'phaseChange', phase: PHASE.INTERCEPT });
  } else if (mission.phase === PHASE.INTERCEPT) {
    const boss = bossEnemy(world);
    const bossDone = !isBossSortie(mission.sortie) || !boss;
    if (bossDone && mission.kills >= mission.killsNeeded) {
      mission.phase = PHASE.LANDING;
      mission.phaseTime = 0;
      placeRunway(world, flight);
      flight.gearDown = true;
      world.enemies = [];
      world.enemyBullets = [];
      setBanner(mission, 'RUNWAY AHEAD — LAND THE AIRCRAFT', 2.6);
      events.push({ type: 'phaseChange', phase: PHASE.LANDING });
    } else if (!boss && world.enemies.length === 0 && mission.kills < mission.killsNeeded) {
      spawnInterceptWave(world, flight, mission.sortie, false);
    }
  }
}

function checkTouchdown(mission, world, flight, events) {
  if (flight.altitudeFt > 1 || flight.verticalSpeedFpm >= -5) return;
  if (mission.phase === PHASE.LANDING) {
    const alongM = flight.distanceM - world.runway.startDistM;
    const lateralOffsetM = flight.lateralM - world.runway.xM;
    const onRunway = alongM >= -30 && alongM <= world.runway.lengthM
      && Math.abs(lateralOffsetM) <= world.runway.widthM / 2 + 8;
    const result = gradeLanding({
      lateralOffsetM,
      descentRateFpm: -flight.verticalSpeedFpm,
      speedKt: flight.speedKt,
      onRunway,
    });
    mission.lastLandingGrade = result.grade;
    touchdownSmoke(world, flight);
    if (result.grade === 'CRASH') {
      crash(mission, events, result.reason);
      return;
    }
    mission.landings += 1;
    mission.hull = clamp(mission.hull - result.hullDamage, 1, MISSION.hullMax);
    bumpCombo(mission);
    const gained = addScore(mission, result.score + SCORE.sortieBonus, events, result.grade);
    mission.phase = PHASE.LANDED;
    mission.landedTimer = MISSION.landedPauseSec;
    setBanner(mission, `${result.grade} LANDING · +${gained}`, 2.6);
    events.push({ type: 'landed', grade: result.grade, gained });
  } else if (mission.phase === PHASE.RING || mission.phase === PHASE.INTERCEPT) {
    crash(mission, events, 'Flew into the terrain');
  }
}

export function stepMissions(mission, world, flight, input, dt) {
  const events = [];
  if (mission.phase === PHASE.CRASHED) return events;
  mission.phaseTime += dt;
  mission.bannerTimer = Math.max(0, mission.bannerTimer - dt);
  mission.comboTimer -= dt;
  if (mission.comboTimer <= 0) mission.comboChain = 0;

  if (mission.phase === PHASE.LANDED) {
    // Roll out on the runway, then turn around for the next sortie.
    flight.throttle = 0;
    flight.speedKt = Math.max(0, flight.speedKt - 26 * dt);
    flight.altitudeFt = 0;
    flight.pitchDeg = Math.max(0, flight.pitchDeg - 20 * dt);
    flight.bankDeg *= Math.max(0, 1 - 3 * dt);
    flight.distanceM += flight.speedKt * 0.514444 * dt;
    mission.landedTimer -= dt;
    if (mission.landedTimer <= 0) {
      resetFlightForSortie(flight);
      startSortie(mission, world, flight, mission.sortie + 1);
      events.push({ type: 'phaseChange', phase: PHASE.RING });
    }
    updateObjective(mission, world, flight);
    return events;
  }

  // Fuel burns with throttle; empty tanks mean a sputtering glide.
  mission.fuel = Math.max(0, mission.fuel - (MISSION.fuelDrainBase + flight.throttle * MISSION.fuelDrainThrottle) * dt);
  if (mission.fuel <= 0 && !mission.fuelEmptyWarned) {
    mission.fuelEmptyWarned = true;
    setBanner(mission, 'ENGINE OUT — GLIDE TO THE RUNWAY', 3);
    events.push({ type: 'fuelEmpty' });
  }
  flight.gearDown = mission.phase === PHASE.LANDING || flight.altitudeFt < 420;
  world.hull = mission.hull;

  const worldEvents = stepWorld(world, flight, input, dt);
  handleWorldEvents(mission, world, flight, worldEvents, events);
  if (mission.phase !== PHASE.CRASHED) {
    checkPhaseTransitions(mission, world, flight, events);
    checkTouchdown(mission, world, flight, events);
  }
  updateObjective(mission, world, flight);
  return events;
}

export function warningState(mission, flight) {
  return {
    stall: flight.stalled,
    overspeed: flight.overspeed,
    lowFuel: mission.fuel > 0 && mission.fuel <= MISSION.lowFuelAt,
    engineOut: mission.fuel <= 0,
    pullUp: mission.phase !== PHASE.LANDING && mission.phase !== PHASE.LANDED
      && flight.altitudeFt < 360 && flight.verticalSpeedFpm < -520,
  };
}
