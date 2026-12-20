// world.js — everything that exists outside the player's plane:
// terrain patches, clouds, the town, rings, the runway, enemy aircraft,
// bullets and particles. Owns their motion and hit tests; drawing is
// left to render.js. Pure logic, safe to import in Node.

import { MISSION, WORLD, DAMAGE, clamp } from './config.js';
import { createRng, valueNoise1d } from './random.js';
import { speedMs } from './flight.js';

const FT_TO_M = 0.3048;

export function coastXM(distM) {
  return WORLD.coastBaseM + valueNoise1d(distM * 0.00045, 7) * 190;
}

export function riverXM(distM) {
  return 320 + valueNoise1d(distM * 0.0008, 23) * 160;
}

export function createWorld(seed) {
  const rng = createRng(seed == null ? 1 : seed);
  const world = {
    seed: seed == null ? 1 : seed,
    rng,
    time: 0,
    fields: [],
    clouds: [],
    town: { distM: 3600, houses: [] },
    rings: [],
    nextRingIndex: 0,
    runway: { active: false, startDistM: 0, lengthM: MISSION.runwayLengthM, widthM: MISSION.runwayWidthM, xM: 0 },
    enemies: [],
    bullets: [],
    enemyBullets: [],
    particles: [],
    fireCooldown: 0,
    smokeTimer: 0,
    hull: 100,
    enemySeq: 0,
  };
  seedTerrain(world, 0);
  return world;
}

function makeField(world, distM) {
  const rng = world.rng;
  const xM = rng.range(-1500, 1500);
  const toneRoll = rng.next();
  return {
    distM,
    xM,
    wM: rng.range(180, 460),
    dM: rng.range(150, 340),
    tone: toneRoll < 0.62 ? 'green' : toneRoll < 0.88 ? 'brown' : 'gold',
    shade: rng.int(0, 3),
  };
}

function makeCloud(world, distM) {
  const rng = world.rng;
  return {
    distM,
    xM: rng.range(-1300, 1300),
    altFt: rng.range(2400, 4600),
    scale: rng.range(0.7, 1.7),
    puffs: Array.from({ length: 5 }, () => ({
      dx: rng.range(-46, 46), dy: rng.range(-9, 9), r: rng.range(15, 30),
    })),
  };
}

function seedTerrain(world, fromDistM) {
  world.fields = [];
  for (let i = 0; i < WORLD.fieldCount; i++) {
    world.fields.push(makeField(world, fromDistM + world.rng.range(-300, WORLD.viewFarM + 600)));
  }
  world.clouds = [];
  for (let i = 0; i < WORLD.cloudCount; i++) {
    world.clouds.push(makeCloud(world, fromDistM + world.rng.range(-200, WORLD.viewFarM + 800)));
  }
  world.town = { distM: fromDistM + 3600, houses: [] };
  for (let i = 0; i < WORLD.townHouseCount; i++) {
    world.town.houses.push({
      dx: world.rng.range(-190, 190),
      dd: world.rng.range(-160, 160),
      wM: world.rng.range(14, 30),
      hM: world.rng.range(8, 22),
      lit: world.rng.chance(0.75),
      roof: world.rng.int(0, 2),
    });
  }
}

function recycleTerrain(world, flight) {
  const behind = flight.distanceM - 350;
  const ahead = flight.distanceM + WORLD.viewFarM + 700;
  for (const field of world.fields) {
    if (field.distM + field.dM < behind) {
      Object.assign(field, makeField(world, ahead + world.rng.range(0, 500)));
    }
  }
  for (const cloud of world.clouds) {
    if (cloud.distM < behind) Object.assign(cloud, makeCloud(world, ahead + world.rng.range(0, 600)));
  }
  if (world.town.distM + 220 < behind) {
    world.town.distM = ahead + world.rng.range(400, 1400);
    world.town.xM = world.rng.range(-350, 450);
  }
  if (world.town.xM == null) world.town.xM = 140;
}

export function generateRings(world, flight, difficulty) {
  const rng = world.rng;
  world.rings = [];
  world.nextRingIndex = 0;
  let xM = rng.range(-60, 60);
  let altFt = clamp(flight.altitudeFt + rng.range(-150, 250), MISSION.ringAltMinFt, MISSION.ringAltMaxFt);
  const lateralReach = MISSION.ringLateralBaseM * (1 + 0.14 * (difficulty - 1));
  for (let i = 0; i < MISSION.ringsPerSortie; i++) {
    if (i > 0) {
      xM = clamp(xM + rng.range(-lateralReach, lateralReach), -420, 420);
      altFt = clamp(altFt + rng.range(-520, 520), MISSION.ringAltMinFt, MISSION.ringAltMaxFt);
    }
    world.rings.push({
      distM: flight.distanceM + MISSION.ringFirstDistM + i * MISSION.ringSpacingM,
      xM,
      altFt,
      radiusM: MISSION.ringRadiusM,
      resolved: false,
      passed: false,
    });
  }
  return world.rings;
}

export function nextRing(world) {
  return world.rings[world.nextRingIndex] || null;
}

export function placeRunway(world, flight) {
  world.runway.active = true;
  // Lead distance scales with altitude so the approach starts near a
  // flyable glidepath instead of demanding a dive at the threshold.
  const leadM = clamp(flight.altitudeFt * 4.6, MISSION.runwayLeadM, 5400);
  world.runway.startDistM = flight.distanceM + leadM;
  world.runway.xM = 0;
  return world.runway;
}

function makeEnemy(world, kind, flight, difficulty) {
  const rng = world.rng;
  const base = {
    id: ++world.enemySeq,
    kind,
    distAheadM: rng.range(950, 1450),
    xM: clamp(flight.lateralM + rng.range(-260, 260), -500, 500),
    altFt: clamp(flight.altitudeFt + rng.range(-450, 450), 500, 3200),
    t: rng.range(0, 9),
    fireT: rng.range(1.2, 2.4),
    flash: 0,
  };
  if (kind === 'drone') Object.assign(base, { hp: 2, maxHp: 2, speedMs: 42 + difficulty * 2, hitRadiusM: 11, widthM: 10 });
  if (kind === 'fighter') Object.assign(base, { hp: 5, maxHp: 5, speedMs: 52 + difficulty * 2.5, hitRadiusM: 13, widthM: 12 });
  if (kind === 'boss') {
    Object.assign(base, {
      hp: 90 + difficulty * 14, maxHp: 90 + difficulty * 14,
      speedMs: 30, hitRadiusM: 46, widthM: 128,
      distAheadM: 780, xM: 0, altFt: clamp(flight.altitudeFt + 120, 700, 3000),
      radialT: 2.2, aimedT: 1.0,
    });
  }
  return base;
}

export function spawnInterceptWave(world, flight, difficulty, withBoss) {
  world.enemies = world.enemies.filter((e) => e.kind === 'boss');
  if (withBoss) {
    if (!world.enemies.some((e) => e.kind === 'boss')) {
      world.enemies.push(makeEnemy(world, 'boss', flight, difficulty));
    }
    world.enemies.push(makeEnemy(world, 'drone', flight, difficulty));
    world.enemies.push(makeEnemy(world, 'drone', flight, difficulty));
    return world.enemies;
  }
  const count = 3 + Math.min(3, difficulty - 1);
  for (let i = 0; i < count; i++) {
    world.enemies.push(makeEnemy(world, i % 3 === 2 ? 'fighter' : 'drone', flight, difficulty));
  }
  return world.enemies;
}

export function bossEnemy(world) {
  return world.enemies.find((e) => e.kind === 'boss') || null;
}

export function addBurst(world, xM, altFt, distAheadM, type, count, spread) {
  for (let i = 0; i < count && world.particles.length < 420; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const sp = world.rng.range(4, spread || 26);
    world.particles.push({
      xM, altFt, distAheadM,
      vxMs: Math.cos(a) * sp,
      valtFpm: Math.sin(a) * sp * 9,
      vdistMs: world.rng.range(-14, 14),
      life: world.rng.range(0.35, 0.95),
      maxLife: 0.95,
      type,
      size: world.rng.range(1.6, 4.2),
    });
  }
}

export function addExplosion(world, enemy) {
  addBurst(world, enemy.xM, enemy.altFt, enemy.distAheadM, 'fire', enemy.kind === 'boss' ? 46 : 22, 34);
  addBurst(world, enemy.xM, enemy.altFt, enemy.distAheadM, 'smoke', 12, 12);
  addBurst(world, enemy.xM, enemy.altFt, enemy.distAheadM, 'spark', 14, 46);
}

function firePlayerGuns(world, flight) {
  const aimXM = flight.lateralM + Math.sin((flight.bankDeg * Math.PI) / 180) * 26;
  const aimAltFt = flight.altitudeFt + flight.pitchDeg * 7;
  for (const side of [-1, 1]) {
    const xM = flight.lateralM + side * 5.5;
    world.bullets.push({
      distAheadM: 6,
      xM,
      altFt: flight.altitudeFt - 4,
      vxMs: (aimXM - xM) * 1.6,
      valtFpm: (aimAltFt - flight.altitudeFt) * 2.4,
      life: 2.4,
    });
  }
}

function fireEnemyBullet(world, enemy, flight, spreadM, damage) {
  const dist = Math.max(enemy.distAheadM, 40);
  const tFlight = dist / WORLD.enemyBulletSpeedMs;
  world.enemyBullets.push({
    distAheadM: enemy.distAheadM,
    xM: enemy.xM,
    altFt: enemy.altFt,
    vxMs: ((flight.lateralM + world.rng.range(-spreadM, spreadM)) - enemy.xM) / tFlight,
    valtFpm: ((flight.altitudeFt + world.rng.range(-spreadM, spreadM) * 2.2) - enemy.altFt) / tFlight,
    damage,
    life: tFlight + 0.6,
  });
}

function stepRings(world, flight, events) {
  const ring = nextRing(world);
  if (!ring || ring.resolved) return;
  if (flight.distanceM < ring.distM) return;
  const dxM = flight.lateralM - ring.xM;
  const dyM = (flight.altitudeFt - ring.altFt) * FT_TO_M;
  const errM = Math.hypot(dxM, dyM);
  ring.resolved = true;
  if (errM <= ring.radiusM) {
    ring.passed = true;
    const accuracy = 1 - errM / ring.radiusM;
    addBurst(world, ring.xM, ring.altFt, 4, 'ringburst', 20, 30);
    events.push({ type: 'ringPass', accuracy, ringIndex: world.nextRingIndex });
  } else {
    events.push({ type: 'ringMiss', errM, ringIndex: world.nextRingIndex });
  }
  world.nextRingIndex += 1;
}

function stepEnemies(world, flight, dt, events) {
  const playerMs = speedMs(flight);
  for (const enemy of world.enemies) {
    enemy.t += dt;
    enemy.flash = Math.max(0, enemy.flash - dt);
    const closure = playerMs - enemy.speedMs;
    enemy.distAheadM -= closure * dt;
    if (enemy.kind === 'drone') {
      enemy.xM += clamp(flight.lateralM - enemy.xM, -1, 1) * 7 * dt + Math.sin(enemy.t * 2.1) * 9 * dt;
      enemy.altFt += clamp(flight.altitudeFt - enemy.altFt, -1, 1) * 46 * dt;
    } else if (enemy.kind === 'fighter') {
      enemy.xM += Math.sin(enemy.t * 1.6) * 20 * dt;
      enemy.altFt += Math.cos(enemy.t * 1.3) * 60 * dt;
      enemy.fireT -= dt;
      if (enemy.fireT <= 0 && enemy.distAheadM > 60 && enemy.distAheadM < 950) {
        fireEnemyBullet(world, enemy, flight, 26, DAMAGE.enemyBullet);
        enemy.fireT = world.rng.range(1.5, 2.5);
        events.push({ type: 'enemyShoot' });
      }
    } else if (enemy.kind === 'boss') {
      enemy.xM += Math.sin(enemy.t * 0.35) * 7 * dt;
      enemy.altFt += Math.sin(enemy.t * 0.5) * 14 * dt;
      enemy.distAheadM = clamp(enemy.distAheadM, 330, 900);
      enemy.aimedT -= dt;
      enemy.radialT -= dt;
      if (enemy.aimedT <= 0) {
        fireEnemyBullet(world, enemy, flight, 15, DAMAGE.bossBullet);
        enemy.aimedT = 0.95;
        events.push({ type: 'enemyShoot' });
      }
      if (enemy.radialT <= 0) {
        for (let i = 0; i < 7; i++) {
          fireEnemyBullet(world, enemy, flight, 90 + i * 14, DAMAGE.bossBullet);
        }
        enemy.radialT = 3.6;
        events.push({ type: 'enemyShoot' });
      }
    }
    enemy.altFt = clamp(enemy.altFt, 260, 4200);
    enemy.xM = clamp(enemy.xM, -620, 620);
    // Flying straight into an enemy wrecks both aircraft.
    if (enemy.distAheadM < 14 && enemy.distAheadM > -20) {
      const dxM = Math.abs(flight.lateralM - enemy.xM);
      const dyM = Math.abs(flight.altitudeFt - enemy.altFt) * FT_TO_M;
      if (dxM < enemy.hitRadiusM && dyM < enemy.hitRadiusM * 1.3) {
        enemy.hp = 0;
        events.push({ type: 'playerHit', damage: DAMAGE.collision, source: 'collision' });
      }
    }
  }
  const before = world.enemies.length;
  world.enemies = world.enemies.filter((e) => e.distAheadM > -60 && e.distAheadM < 2400);
  if (world.enemies.length < before) events.push({ type: 'enemyEscaped' });
}

function stepBullets(world, flight, dt, events) {
  for (const bullet of world.bullets) {
    bullet.distAheadM += WORLD.bulletSpeedMs * dt;
    bullet.xM += bullet.vxMs * dt;
    bullet.altFt += (bullet.valtFpm / 60) * dt;
    bullet.life -= dt;
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0) continue;
      if (bullet.distAheadM < enemy.distAheadM - 12 || bullet.distAheadM > enemy.distAheadM + 26) continue;
      const dxM = Math.abs(bullet.xM - enemy.xM);
      const dyM = Math.abs(bullet.altFt - enemy.altFt) * FT_TO_M;
      if (dxM < enemy.hitRadiusM + 3 && dyM < enemy.hitRadiusM * 1.25 + 3) {
        bullet.life = 0;
        enemy.hp -= 1;
        enemy.flash = 0.09;
        addBurst(world, enemy.xM, enemy.altFt, enemy.distAheadM, 'spark', 4, 18);
        if (enemy.hp <= 0) {
          addExplosion(world, enemy);
          events.push({ type: 'kill', kind: enemy.kind, xM: enemy.xM, altFt: enemy.altFt });
        } else {
          events.push({ type: 'enemyHit', kind: enemy.kind });
        }
        break;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => b.life > 0 && b.distAheadM < WORLD.bulletRangeM);
  world.enemies = world.enemies.filter((e) => e.hp > 0);

  for (const bullet of world.enemyBullets) {
    bullet.distAheadM -= WORLD.enemyBulletSpeedMs * dt;
    bullet.xM += bullet.vxMs * dt;
    bullet.altFt += (bullet.valtFpm / 60) * dt;
    bullet.life -= dt;
    if (bullet.distAheadM <= 2) {
      const dxM = Math.abs(bullet.xM - flight.lateralM);
      const dyM = Math.abs(bullet.altFt - flight.altitudeFt) * FT_TO_M;
      if (dxM < 17 && dyM < 17) {
        events.push({ type: 'playerHit', damage: bullet.damage, source: 'fire' });
        addBurst(world, flight.lateralM, flight.altitudeFt, 6, 'spark', 7, 20);
      }
      bullet.life = 0;
    }
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.life > 0 && b.distAheadM > -30);
}

function stepParticles(world, flight, dt) {
  const playerMs = speedMs(flight);
  for (const p of world.particles) {
    p.life -= dt;
    p.distAheadM += (p.vdistMs - playerMs) * dt;
    p.xM += p.vxMs * dt;
    p.altFt += (p.valtFpm / 60) * dt;
    if (p.type === 'smoke') p.size += dt * 5;
  }
  world.particles = world.particles.filter((p) => p.life > 0 && p.distAheadM > -40);
  // A damaged engine trails smoke the pilot can see in the mirror of
  // the screenshot: dark puffs peeling off the cowling.
  world.smokeTimer -= dt;
  if (world.hull < 48 && world.smokeTimer <= 0 && world.particles.length < 400) {
    world.particles.push({
      xM: flight.lateralM + world.rng.range(-3, 3),
      altFt: flight.altitudeFt - 6,
      distAheadM: 10,
      vxMs: world.rng.range(-3, 3),
      valtFpm: world.rng.range(20, 70),
      vdistMs: 0,
      life: world.rng.range(0.5, 1.0),
      maxLife: 1.0,
      type: 'smoke',
      size: world.rng.range(2.4, 4.4),
    });
    world.smokeTimer = 0.07;
  }
}

export function stepWorld(world, flight, input, dt) {
  const events = [];
  world.time += dt;
  recycleTerrain(world, flight);
  stepRings(world, flight, events);
  world.fireCooldown -= dt;
  if (input.fire && world.fireCooldown <= 0 && !flight.grounded) {
    firePlayerGuns(world, flight);
    world.fireCooldown = WORLD.fireCooldownSec;
    events.push({ type: 'shoot' });
  }
  stepEnemies(world, flight, dt, events);
  stepBullets(world, flight, dt, events);
  stepParticles(world, flight, dt);
  return events;
}

export function touchdownSmoke(world, flight) {
  addBurst(world, flight.lateralM, 12, 8, 'smoke', 16, 16);
  addBurst(world, flight.lateralM, 8, 8, 'spark', 6, 20);
}
