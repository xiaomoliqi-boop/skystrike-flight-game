// render.js — every pixel of the 3-D scene: sky and sun, snow-capped
// ranges, the coastal terrain with fields, river and town, rings, the
// runway with PAPI lights, enemy aircraft, the DREADNOUGHT airship,
// particles and the player's own fighter seen from behind.
// A simple perspective projection (scale = focal / distance) turns the
// world coordinates from world.js into screen space.

import { PALETTE, WORLD, clamp } from './config.js';
import { coastXM, riverXM, nextRing, bossEnemy } from './world.js';
import { altitudeM } from './flight.js';
import { panelHeight } from './instruments.js';
import { valueNoise1d } from './random.js';

const FT_TO_M = 0.3048;

export function createView(W, H) {
  return {
    W,
    H,
    cx: W / 2,
    horizonY: H * 0.44,
    focal: H * 1.06,
    camXM: 0,
    camAltM: 380,
    camBankDeg: 0,
    camPitchDeg: 0,
    shake: 0,
    hitFlash: 0,
  };
}

export function updateView(view, flight, dt) {
  const ease = Math.min(1, dt * 3.2);
  view.camXM += (flight.lateralM * 0.88 - view.camXM) * ease;
  view.camAltM += (altitudeM(flight) + 11 - view.camAltM) * ease;
  view.camBankDeg += (flight.bankDeg * 0.52 - view.camBankDeg) * Math.min(1, dt * 2.6);
  view.camPitchDeg += (flight.pitchDeg - view.camPitchDeg) * Math.min(1, dt * 3.4);
  view.horizonY = view.H * 0.44 + view.camPitchDeg * 3.4;
  view.shake = Math.max(0, view.shake - dt * 26);
  view.hitFlash = Math.max(0, view.hitFlash - dt * 2.2);
}

export function makeProjector(view) {
  return function project(xM, altFt, distAheadM) {
    const z = Math.max(distAheadM, 2);
    const scale = view.focal / z;
    return {
      sx: view.cx + (xM - view.camXM) * scale,
      sy: view.horizonY - (altFt * FT_TO_M - view.camAltM) * scale,
      scale,
      z,
    };
  };
}

function drawSky(ctx, view, time) {
  const { W, H } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, view.horizonY + 30);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.62, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Warm late-afternoon sun, upper right.
  const sx = W * 0.8;
  const sy = H * 0.15;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
  glow.addColorStop(0, 'rgba(255,246,190,0.95)');
  glow.addColorStop(0.16, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - H * 0.42, sy - H * 0.42, H * 0.84, H * 0.84);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sx, sy, H * 0.035, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountainRange(ctx, view, flight, seed, heightFrac, color, snowLine) {
  const { W, H } = view;
  const baseY = view.horizonY + 4;
  const maxH = H * heightFrac;
  const parallax = -flight.headingDeg * 1.6 - view.camXM * 0.05;
  ctx.beginPath();
  ctx.moveTo(-40, baseY);
  const steps = 26;
  const peaks = [];
  for (let i = 0; i <= steps; i++) {
    const nx = i / steps;
    const x = -40 + nx * (W + 80);
    const worldX = nx * 9 + parallax * 0.004;
    const ridge = 0.35 + 0.65 * Math.abs(valueNoise1d(worldX, seed));
    const valley = 0.3 + 0.7 * Math.abs(nx - 0.5) * 2;
    const h = maxH * ridge * valley;
    peaks.push({ x, y: baseY - h, h });
    ctx.lineTo(x, baseY - h);
  }
  ctx.lineTo(W + 40, baseY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // Snow caps on the tall peaks.
  ctx.fillStyle = PALETTE.snow;
  for (const peak of peaks) {
    if (peak.h < maxH * snowLine) continue;
    const capW = 14 + peak.h * 0.16;
    const capH = peak.h * 0.3;
    ctx.beginPath();
    ctx.moveTo(peak.x - capW, peak.y + capH);
    ctx.lineTo(peak.x, peak.y);
    ctx.lineTo(peak.x + capW, peak.y + capH);
    ctx.lineTo(peak.x + capW * 0.35, peak.y + capH * 0.72);
    ctx.lineTo(peak.x, peak.y + capH * 1.05);
    ctx.lineTo(peak.x - capW * 0.35, peak.y + capH * 0.72);
    ctx.closePath();
    ctx.fill();
  }
}

function groundPoint(project, xM, distAheadM) {
  return project(xM, 0, distAheadM);
}

function quad(ctx, a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
  ctx.fill();
}

function drawSea(ctx, view, flight, project) {
  const { W, H } = view;
  const dists = [4200, 3000, 2100, 1450, 1000, 680, 440, 270, 150, 70, 18];
  const coastPts = dists.map((d) => groundPoint(project, coastXM(flight.distanceM + d), d));
  const grad = ctx.createLinearGradient(0, view.horizonY, 0, H);
  grad.addColorStop(0, PALETTE.seaLight);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-60, H + 40);
  ctx.lineTo(-60, view.horizonY);
  for (const p of coastPts) ctx.lineTo(p.sx, p.sy);
  ctx.lineTo(coastPts[coastPts.length - 1].sx, H + 40);
  ctx.closePath();
  ctx.fill();
  // Sandy shoreline strip hugging the coast.
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = 5;
  ctx.beginPath();
  coastPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
  ctx.stroke();
  // Sun glitter on the water.
  ctx.strokeStyle = 'rgba(255,240,190,0.35)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const d = 120 + i * 260 + ((flight.distanceM * 0.7 + i * 97) % 180);
    const p = groundPoint(project, coastXM(flight.distanceM + d) - 160 - (i % 4) * 90, d);
    const len = 14 + p.scale * 22;
    ctx.beginPath();
    ctx.moveTo(p.sx - len, p.sy);
    ctx.lineTo(p.sx + len, p.sy);
    ctx.stroke();
  }
  void W;
}

function drawGround(ctx, view, world, flight, project) {
  const { W, H } = view;
  const baseGrad = ctx.createLinearGradient(0, view.horizonY, 0, H);
  baseGrad.addColorStop(0, '#7d9a52');
  baseGrad.addColorStop(0.5, '#66873f');
  baseGrad.addColorStop(1, '#4e6c30');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, view.horizonY, W, H - view.horizonY);

  // Field patches, far to near so near fields paint over far ones.
  const sorted = world.fields
    .map((f) => ({ f, ahead: f.distM - flight.distanceM }))
    .filter((item) => item.ahead > -380 && item.ahead < WORLD.viewFarM)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { f, ahead } of sorted) {
    const near = Math.max(ahead, 6);
    const far = ahead + f.dM;
    const a = groundPoint(project, f.xM - f.wM / 2, far);
    const b = groundPoint(project, f.xM + f.wM / 2, far);
    const c = groundPoint(project, f.xM + f.wM / 2, near);
    const d = groundPoint(project, f.xM - f.wM / 2, near);
    const color = f.tone === 'green'
      ? PALETTE.fieldGreens[f.shade % PALETTE.fieldGreens.length]
      : f.tone === 'brown'
        ? PALETTE.fieldBrowns[f.shade % PALETTE.fieldBrowns.length]
        : PALETTE.fieldGold;
    quad(ctx, a, b, c, d, color);
    ctx.strokeStyle = 'rgba(40,60,25,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // River ribbon winding through the fields.
  ctx.fillStyle = PALETTE.river;
  const riverDists = [4200, 3000, 2100, 1450, 1000, 680, 440, 270, 150, 70, 18];
  for (let i = 0; i < riverDists.length - 1; i++) {
    const dFar = riverDists[i];
    const dNear = riverDists[i + 1];
    const xFar = riverXM(flight.distanceM + dFar);
    const xNear = riverXM(flight.distanceM + dNear);
    const wFar = 34;
    const wNear = 34;
    quad(
      ctx,
      groundPoint(project, xFar - wFar, dFar),
      groundPoint(project, xFar + wFar, dFar),
      groundPoint(project, xNear + wNear, dNear),
      groundPoint(project, xNear - wNear, dNear),
      PALETTE.river,
    );
  }

  // Perspective grid: longitudinal furrows and scrolling cross lines.
  ctx.strokeStyle = 'rgba(30,50,20,0.22)';
  ctx.lineWidth = 1;
  for (let x = -1600; x <= 1600; x += 200) {
    const a = groundPoint(project, x, 4000);
    const b = groundPoint(project, x, 24);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  const scroll = flight.distanceM % 160;
  for (let d = 60; d < 4000; d = d * 1.32 + 30) {
    const dist = d - scroll * (d / 4000);
    if (dist < 20) continue;
    const a = groundPoint(project, -1700, dist);
    const b = groundPoint(project, 1700, dist);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
}

function drawTown(ctx, view, world, flight, project) {
  const townAhead = world.town.distM - flight.distanceM;
  if (townAhead < -300 || townAhead > WORLD.viewFarM) return;
  const townX = world.town.xM == null ? 140 : world.town.xM;
  const houses = world.town.houses
    .map((h) => ({ h, ahead: townAhead + h.dd }))
    .filter((item) => item.ahead > 10)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { h, ahead } of houses) {
    const base = groundPoint(project, townX + h.dx, ahead);
    const wPx = Math.max(2, h.wM * base.scale);
    const hPx = Math.max(2, h.hM * base.scale);
    if (base.sx < -80 || base.sx > view.W + 80) continue;
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(base.sx - wPx / 2, base.sy - hPx, wPx, hPx);
    ctx.fillStyle = h.roof === 0 ? '#a34a3a' : h.roof === 1 ? '#7a5c33' : '#5d6b7a';
    ctx.beginPath();
    ctx.moveTo(base.sx - wPx * 0.62, base.sy - hPx);
    ctx.lineTo(base.sx, base.sy - hPx * 1.45);
    ctx.lineTo(base.sx + wPx * 0.62, base.sy - hPx);
    ctx.closePath();
    ctx.fill();
    if (h.lit && wPx > 6) {
      ctx.fillStyle = 'rgba(255,209,102,0.95)';
      ctx.fillRect(base.sx - wPx * 0.22, base.sy - hPx * 0.62, Math.max(1.5, wPx * 0.14), Math.max(1.5, hPx * 0.2));
      ctx.fillRect(base.sx + wPx * 0.1, base.sy - hPx * 0.62, Math.max(1.5, wPx * 0.14), Math.max(1.5, hPx * 0.2));
    }
  }
}

function drawClouds(ctx, view, world, flight, project, behind) {
  const clouds = world.clouds
    .map((c) => ({ c, ahead: c.distM - flight.distanceM }))
    .filter((item) => item.ahead > 30 && item.ahead < WORLD.viewFarM + 600)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { c, ahead } of clouds) {
    const isBehindPlane = ahead > 900;
    if (behind !== isBehindPlane) continue;
    const p = project(c.xM, c.altFt, ahead);
    const s = p.scale * c.scale * 0.55;
    if (s < 0.04 || p.sx < -320 || p.sx > view.W + 320) continue;
    ctx.fillStyle = PALETTE.cloudShade;
    for (const puff of c.puffs) {
      ctx.beginPath();
      ctx.ellipse(p.sx + puff.dx * s, p.sy + puff.dy * s + 8 * s, puff.r * 1.3 * s, puff.r * 0.55 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.cloud;
    for (const puff of c.puffs) {
      ctx.beginPath();
      ctx.ellipse(p.sx + puff.dx * s, p.sy + puff.dy * s, puff.r * 1.3 * s, puff.r * 0.58 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRunway(ctx, view, world, flight, project) {
  const runway = world.runway;
  if (!runway.active) return;
  const near = runway.startDistM - flight.distanceM;
  const far = near + runway.lengthM;
  if (far < 8 || near > WORLD.viewFarM) return;
  const half = runway.widthM / 2;
  const a = groundPoint(project, runway.xM - half, far);
  const b = groundPoint(project, runway.xM + half, far);
  const c = groundPoint(project, runway.xM + half, Math.max(near, 6));
  const d = groundPoint(project, runway.xM - half, Math.max(near, 6));
  quad(ctx, a, b, c, d, PALETTE.asphalt);
  // Grass shoulders.
  ctx.strokeStyle = 'rgba(240,240,230,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.moveTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.stroke();
  // Threshold bars at the near end.
  if (near > 4) {
    const barFar = near + 46;
    for (let i = 0; i < 6; i++) {
      const bx = runway.xM - half + 4 + i * ((runway.widthM - 8) / 6);
      quad(
        ctx,
        groundPoint(project, bx, barFar),
        groundPoint(project, bx + 3.4, barFar),
        groundPoint(project, bx + 3.4, near + 6),
        groundPoint(project, bx, near + 6),
        '#f4f6f8',
      );
    }
  }
  // Centreline dashes.
  for (let dAlong = 70; dAlong < runway.lengthM - 40; dAlong += 90) {
    const d0 = near + dAlong;
    const d1 = d0 + 34;
    if (d1 < 6) continue;
    quad(
      ctx,
      groundPoint(project, runway.xM - 0.7, d1),
      groundPoint(project, runway.xM + 0.7, d1),
      groundPoint(project, runway.xM + 0.7, Math.max(d0, 6)),
      groundPoint(project, runway.xM - 0.7, Math.max(d0, 6)),
      'rgba(244,246,248,0.92)',
    );
  }
  // Edge lights and approach lights.
  const light = (xM, dist, color, rPx) => {
    if (dist < 6) return;
    const p = groundPoint(project, xM, dist);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(1.4, rPx * p.scale * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  for (let dAlong = 0; dAlong <= runway.lengthM; dAlong += 95) {
    light(runway.xM - half - 2.5, near + dAlong, '#ffe9a8', 3);
    light(runway.xM + half + 2.5, near + dAlong, '#ffe9a8', 3);
  }
  for (let dBack = 60; dBack <= 360; dBack += 60) {
    light(runway.xM, near - dBack, '#ffffff', 3.4);
  }
  // PAPI: four lights beside the threshold, white when on glidepath.
  if (near > 6 && near < 3200) {
    const idealAlt = Math.max(near, 0) * 0.172;
    const diff = flight.altitudeFt - idealAlt;
    const whites = clamp(2 + Math.round(diff / 45), 0, 4);
    const base = groundPoint(project, runway.xM - half - 9, near + 18);
    for (let i = 0; i < 4; i++) {
      const color = i < whites ? '#ffffff' : '#ff4d4d';
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      const size = clamp(base.scale * 1.6, 3, 11);
      ctx.fillRect(base.sx + i * (size + 3), base.sy - size, size, size);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 11px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('PAPI', base.sx, base.sy + 14);
  }
}

function drawRings(ctx, view, world, flight, project, time) {
  const active = nextRing(world);
  const rings = world.rings
    .map((ring) => ({ ring, ahead: ring.distM - flight.distanceM }))
    .filter((item) => !item.ring.resolved && item.ahead > 4 && item.ahead < WORLD.viewFarM)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { ring, ahead } of rings) {
    const p = project(ring.xM, ring.altFt, ahead);
    const rPx = Math.max(3, ring.radiusM * p.scale);
    const isNext = ring === active;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.05 : 1;
    const color = ring.passed ? PALETTE.ringPassed : isNext ? PALETTE.ringNext : PALETTE.ringIdle;
    ctx.save();
    ctx.globalAlpha = isNext ? 1 : 0.72;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = isNext ? 22 : 8;
    ctx.lineWidth = clamp(rPx * 0.09, 2, 13);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, rPx * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = clamp(rPx * 0.03, 1, 4);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, rPx * 0.93 * pulse, Math.PI * 1.15, Math.PI * 1.6);
    ctx.stroke();
    // Chevron studs around the rim so the ring reads as built hardware.
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * (isNext ? 0.6 : 0.15);
      const sx = p.sx + Math.cos(a) * rPx * pulse;
      const sy = p.sy + Math.sin(a) * rPx * pulse;
      ctx.beginPath();
      ctx.arc(sx, sy, clamp(rPx * 0.045, 1.2, 5), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext) {
      ctx.fillStyle = 'rgba(255,209,102,0.9)';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, clamp(rPx * 0.05, 1.5, 5), 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 13px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.ringNext;
      ctx.fillText(`${Math.round(ahead)} m`, p.sx, p.sy - rPx - 12);
    }
    ctx.restore();
  }
}

function drawDrone(ctx, p, enemy, time) {
  const w = Math.max(6, enemy.widthM * p.scale);
  const h = w * 0.52;
  ctx.save();
  ctx.translate(p.sx, p.sy + Math.sin(enemy.t * 3) * h * 0.08);
  if (enemy.flash > 0) ctx.globalAlpha = 0.65;
  ctx.strokeStyle = '#232a35';
  ctx.lineWidth = Math.max(1.4, w * 0.05);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.14, -h * 0.1);
    ctx.lineTo(side * w * 0.42, -h * 0.34);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,230,242,0.5)';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.46, -h * 0.4, w * 0.17, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, '#9aa7ba');
  grad.addColorStop(0.5, '#4b5769');
  grad.addColorStop(1, '#161c26');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.3, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f43f5e';
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, h * 0.05, Math.max(1.6, w * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (Math.floor(time * 2 + enemy.id) % 2 === 0) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(-w * 0.3, h * 0.3, Math.max(1.2, w * 0.035), 0, Math.PI * 2);
    ctx.arc(w * 0.3, h * 0.3, Math.max(1.2, w * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFighter(ctx, p, enemy, time) {
  const w = Math.max(8, enemy.widthM * p.scale);
  const h = w * 0.62;
  ctx.save();
  ctx.translate(p.sx, p.sy);
  ctx.rotate(Math.sin(enemy.t * 1.6) * 0.16);
  if (enemy.flash > 0) ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#3d3554';
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, h * 0.06);
  ctx.lineTo(-w * 0.1, -h * 0.08);
  ctx.lineTo(w * 0.1, -h * 0.08);
  ctx.lineTo(w * 0.5, h * 0.06);
  ctx.lineTo(w * 0.44, h * 0.2);
  ctx.lineTo(-w * 0.44, h * 0.2);
  ctx.closePath();
  ctx.fill();
  const grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.4);
  grad.addColorStop(0, '#8d99b5');
  grad.addColorStop(1, '#2a2438');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.08, w * 0.13, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b4a8a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.05, h * 0.22);
    ctx.lineTo(side * w * 0.2, h * 0.42);
    ctx.lineTo(side * w * 0.26, h * 0.42);
    ctx.lineTo(side * w * 0.12, h * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.2, w * 0.07, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  const flame = h * (0.16 + 0.06 * Math.sin(time * 31 + enemy.id));
  ctx.fillStyle = 'rgba(255,150,50,0.85)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, h * 0.3);
  ctx.lineTo(0, h * 0.3 + flame);
  ctx.lineTo(w * 0.05, h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBoss(ctx, p, enemy, time) {
  const w = Math.max(30, enemy.widthM * p.scale);
  const h = w * 0.3;
  ctx.save();
  ctx.translate(p.sx, p.sy + Math.sin(enemy.t * 0.5) * h * 0.05);
  if (enemy.flash > 0) ctx.globalAlpha = 0.7;
  // Fins.
  ctx.fillStyle = '#4a3a6e';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.38, 0);
    ctx.lineTo(side * w * 0.56, -h * 0.42);
    ctx.lineTo(side * w * 0.56, h * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  // Envelope.
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, '#a78bda');
  grad.addColorStop(0.45, '#6d5aa8');
  grad.addColorStop(1, '#2c2350');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Envelope ribs and stripe.
  ctx.strokeStyle = 'rgba(30,20,60,0.35)';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(i * w * 0.13, 0, w * 0.045, h * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(-w * 0.5, -h * 0.06, w, h * 0.1);
  // Gondola and turrets.
  ctx.fillStyle = '#1e2433';
  ctx.fillRect(-w * 0.3, h * 0.32, w * 0.6, h * 0.22);
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(-w * 0.26 + i * w * 0.09, h * 0.4, w * 0.035, h * 0.07);
  }
  for (const tx of [-0.34, 0, 0.34]) {
    ctx.fillStyle = '#39415a';
    ctx.beginPath();
    ctx.arc(tx * w, h * 0.3, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1.4, w * 0.008);
    ctx.beginPath();
    ctx.moveTo(tx * w, h * 0.3);
    ctx.lineTo(tx * w * 1.15, h * 0.52);
    ctx.stroke();
  }
  // Warning eye.
  ctx.fillStyle = '#f43f5e';
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, -h * 0.08, Math.max(2, w * 0.028), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (Math.floor(time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(-w * 0.5, 0, 2.4, 0, Math.PI * 2);
    ctx.arc(w * 0.5, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemies(ctx, view, world, flight, project, time) {
  const enemies = [...world.enemies].sort((a, b) => b.distAheadM - a.distAheadM);
  for (const enemy of enemies) {
    if (enemy.distAheadM < 4 || enemy.distAheadM > WORLD.viewFarM) continue;
    const p = project(enemy.xM, enemy.altFt, enemy.distAheadM);
    if (p.sx < -260 || p.sx > view.W + 260 || p.sy < -200 || p.sy > view.H + 120) continue;
    if (enemy.kind === 'drone') drawDrone(ctx, p, enemy, time);
    else if (enemy.kind === 'fighter') drawFighter(ctx, p, enemy, time);
    else if (enemy.kind === 'boss') drawBoss(ctx, p, enemy, time);
    if (enemy.kind !== 'boss' && enemy.hp < enemy.maxHp) {
      const w = clamp(enemy.widthM * p.scale, 18, 60);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.sx - w / 2, p.sy - enemy.widthM * p.scale * 0.42 - 10, w, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(p.sx - w / 2, p.sy - enemy.widthM * p.scale * 0.42 - 10, w * clamp(enemy.hp / enemy.maxHp, 0, 1), 4);
    }
  }
}

function drawBullets(ctx, view, world, project) {
  ctx.lineCap = 'round';
  for (const bullet of world.bullets) {
    const head = project(bullet.xM, bullet.altFt, bullet.distAheadM);
    const tail = project(bullet.xM - bullet.vxMs * 0.016, bullet.altFt, Math.max(bullet.distAheadM - 16, 3));
    ctx.strokeStyle = '#fff3ae';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 7;
    ctx.lineWidth = clamp(head.scale * 0.5, 1.4, 4);
    ctx.beginPath();
    ctx.moveTo(tail.sx, tail.sy);
    ctx.lineTo(head.sx, head.sy);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  for (const bullet of world.enemyBullets) {
    const p = project(bullet.xM, bullet.altFt, Math.max(bullet.distAheadM, 3));
    const r = clamp(2.6 * p.scale * 0.4, 2, 7);
    ctx.fillStyle = '#fb7185';
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  void view;
}

function drawParticles(ctx, view, world, project) {
  for (const p of world.particles) {
    if (p.distAheadM < 2) continue;
    const point = project(p.xM, p.altFt, p.distAheadM);
    const lifeFrac = clamp(p.life / (p.maxLife || 1), 0, 1);
    const size = clamp(p.size * point.scale * 0.5, 1, 26);
    if (p.type === 'fire') {
      ctx.fillStyle = `rgba(255,${Math.floor(120 + 110 * lifeFrac)},40,${lifeFrac})`;
      ctx.beginPath();
      ctx.arc(point.sx, point.sy, size * (1.7 - lifeFrac), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'smoke') {
      ctx.fillStyle = `rgba(70,72,84,${lifeFrac * 0.4})`;
      ctx.beginPath();
      ctx.arc(point.sx, point.sy, size * 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'ringburst') {
      ctx.fillStyle = `rgba(255,209,102,${lifeFrac})`;
      ctx.beginPath();
      ctx.arc(point.sx, point.sy, size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255,240,170,${lifeFrac})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(point.sx, point.sy);
      ctx.lineTo(point.sx - p.vxMs * point.scale * 0.06, point.sy + p.valtFpm * point.scale * 0.004);
      ctx.stroke();
    }
  }
  void view;
}

function drawSpeedLines(ctx, view, flight, time) {
  if (flight.speedKt < 185) return;
  const strength = clamp((flight.speedKt - 185) / 80, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.16 + strength * 0.3})`;
  ctx.lineWidth = 2;
  const cx = view.cx;
  const cy = view.H * 0.44;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.sin(time * 3 + i) * 0.1;
    const r0 = view.H * (0.34 + ((time * 1.7 + i * 0.37) % 0.3));
    const r1 = r0 + 30 + strength * 70;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.7);
    ctx.stroke();
  }
}

function drawPlayerPlane(ctx, view, flight, mission, time) {
  if (mission && mission.phase === 'crashed') return;
  const { W, H } = view;
  const pH = panelHeight(H);
  const span = W * 0.29;
  const cx = W / 2 + (flight.lateralM - view.camXM) * 0.6;
  const baseY = H - pH - H * 0.085 - flight.pitchDeg * 1.3;
  const buffetShake = flight.buffet * 3 + (flight.overspeed ? 1.6 : 0);
  const shakeX = buffetShake ? Math.sin(time * 47) * buffetShake : 0;
  const shakeY = buffetShake ? Math.cos(time * 39) * buffetShake * 0.7 : 0;

  ctx.save();
  ctx.translate(cx + shakeX, baseY + shakeY);
  ctx.rotate((flight.bankDeg * Math.PI) / 180 * 0.82);
  const u = span / 100; // one unit = 1% of wingspan

  // Propeller disc peeking around the nose, far end of the fuselage.
  ctx.fillStyle = 'rgba(220,230,242,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -34 * u, 17 * u, 7.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,38,52,0.55)';
  ctx.lineWidth = 2.2 * u;
  const propA = flight.propAngle;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propA) * 16 * u, -34 * u + Math.sin(propA) * 6.5 * u);
  ctx.lineTo(-Math.cos(propA) * 16 * u, -34 * u - Math.sin(propA) * 6.5 * u);
  ctx.stroke();

  // Exhaust flames scale with throttle.
  const flameLen = (4 + flight.throttle * 13) * (1 + Math.sin(time * 41) * 0.16);
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(side * 6 * u, -16 * u, side * 6 * u, -16 * u + flameLen * u);
    grad.addColorStop(0, 'rgba(255,240,170,0.95)');
    grad.addColorStop(0.45, 'rgba(255,140,40,0.8)');
    grad.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 4.6 * u, -17 * u);
    ctx.lineTo(side * 6.4 * u, -17 * u + flameLen * u);
    ctx.lineTo(side * 7.6 * u, -17 * u);
    ctx.closePath();
    ctx.fill();
  }

  // Main wings with ailerons deflecting against the bank input.
  const wingGrad = ctx.createLinearGradient(0, -14 * u, 0, 6 * u);
  wingGrad.addColorStop(0, '#7d9b6a');
  wingGrad.addColorStop(0.55, '#5d7a4a');
  wingGrad.addColorStop(1, '#3f5730');
  for (const side of [-1, 1]) {
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(side * 5 * u, -9 * u);
    ctx.lineTo(side * 49 * u, -13 * u);
    ctx.lineTo(side * 50 * u, -6 * u);
    ctx.lineTo(side * 8 * u, 2 * u);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,16,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Aileron.
    const deflect = flight.aileron * side * -3.2 * u;
    ctx.fillStyle = '#4c6639';
    ctx.beginPath();
    ctx.moveTo(side * 30 * u, -3.4 * u + deflect * 0.4);
    ctx.lineTo(side * 48 * u, -6.4 * u + deflect);
    ctx.lineTo(side * 48 * u, -3 * u + deflect);
    ctx.lineTo(side * 30 * u, -0.6 * u + deflect * 0.4);
    ctx.closePath();
    ctx.fill();
    // Roundel on each wing.
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath();
    ctx.arc(side * 36 * u, -7.5 * u, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33507a';
    ctx.beginPath();
    ctx.arc(side * 36 * u, -7.5 * u, 1.9 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fuselage tapering from the tail (nearest) to the nose.
  const fuseGrad = ctx.createLinearGradient(-8 * u, 0, 8 * u, 0);
  fuseGrad.addColorStop(0, '#4c6639');
  fuseGrad.addColorStop(0.5, '#87a96e');
  fuseGrad.addColorStop(1, '#425c31');
  ctx.fillStyle = fuseGrad;
  ctx.beginPath();
  ctx.moveTo(-3.2 * u, -36 * u);
  ctx.bezierCurveTo(-6.5 * u, -22 * u, -8 * u, -6 * u, -7.4 * u, 8 * u);
  ctx.bezierCurveTo(-7 * u, 17 * u, -4 * u, 21 * u, 0, 21 * u);
  ctx.bezierCurveTo(4 * u, 21 * u, 7 * u, 17 * u, 7.4 * u, 8 * u);
  ctx.bezierCurveTo(8 * u, -6 * u, 6.5 * u, -22 * u, 3.2 * u, -36 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,16,0.45)';
  ctx.stroke();
  // Gold cheatline and panel seams.
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(-7.6 * u, 2 * u);
  ctx.quadraticCurveTo(0, 5 * u, 7.6 * u, 2 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20,30,16,0.35)';
  ctx.lineWidth = 1;
  for (const yy of [-20, -8, 12]) {
    ctx.beginPath();
    ctx.moveTo(-7.4 * u, yy * u);
    ctx.quadraticCurveTo(0, (yy + 2.4) * u, 7.4 * u, yy * u);
    ctx.stroke();
  }
  // Canopy.
  const canopyGrad = ctx.createLinearGradient(0, -24 * u, 0, -8 * u);
  canopyGrad.addColorStop(0, '#dff6ff');
  canopyGrad.addColorStop(0.5, '#5fb6dd');
  canopyGrad.addColorStop(1, '#1d5f86');
  ctx.fillStyle = canopyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -15 * u, 4.4 * u, 8.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-1.6 * u, -19 * u, 1.5 * u, 3.4 * u, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane and fin, closest to the camera; the elevator deflects
  // with the pitch input so climbs and dives read on the airframe.
  const elevatorLift = flight.elevator * 1.8 * u;
  ctx.fillStyle = '#546f3e';
  ctx.beginPath();
  ctx.moveTo(-19 * u, 15 * u + elevatorLift);
  ctx.lineTo(19 * u, 15 * u + elevatorLift);
  ctx.lineTo(16 * u, 20 * u + elevatorLift);
  ctx.lineTo(-16 * u, 20 * u + elevatorLift);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#425c31';
  ctx.beginPath();
  ctx.moveTo(-2.2 * u, 20 * u);
  ctx.lineTo(0, 6 * u);
  ctx.lineTo(2.2 * u, 20 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(-2.2 * u, 16.5 * u, 4.4 * u, 1.6 * u);

  // Landing gear.
  if (flight.gearDown) {
    ctx.strokeStyle = '#2c313a';
    ctx.lineWidth = 1.8 * u;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 13 * u, 0);
      ctx.lineTo(side * 15 * u, 9 * u);
      ctx.stroke();
      ctx.fillStyle = '#14181f';
      ctx.beginPath();
      ctx.arc(side * 15.5 * u, 11.5 * u, 3.1 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8d99b5';
      ctx.beginPath();
      ctx.arc(side * 15.5 * u, 11.5 * u, 1.3 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -24 * u);
    ctx.lineTo(0, -17 * u);
    ctx.stroke();
    ctx.fillStyle = '#14181f';
    ctx.beginPath();
    ctx.arc(0, -15.5 * u, 2.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // Navigation lights: red left, green right, white tail strobe.
  const blink = Math.floor(time * 1.4) % 2 === 0;
  const navLight = (x, y, color, on) => {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = on ? 13 : 3;
    ctx.beginPath();
    ctx.arc(x, y, 1.7 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  navLight(-49.5 * u, -8 * u, '#ff4d4d', blink);
  navLight(49.5 * u, -8 * u, '#4dff88', blink);
  navLight(0, 20.5 * u, '#ffffff', Math.floor(time * 2.2) % 3 === 0);

  // Muzzle flashes while firing.
  if (mission && mission.firingFlash > 0) {
    ctx.fillStyle = 'rgba(255,240,170,0.9)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 22 * u, -8 * u, 2.6 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawScene(ctx, view, world, flight, mission, time) {
  const project = makeProjector(view);
  ctx.save();
  if (view.shake > 0.2) {
    ctx.translate(Math.sin(time * 61) * view.shake, Math.cos(time * 53) * view.shake);
  }
  // Roll the whole world a little with the bank; the camera lags the
  // plane so the pilot never fights it.
  ctx.translate(view.cx, view.H * 0.44);
  ctx.rotate((-view.camBankDeg * Math.PI) / 180 * 0.55);
  ctx.translate(-view.cx, -view.H * 0.44);

  drawSky(ctx, view, time);
  drawMountainRange(ctx, view, flight, 11, 0.3, PALETTE.mountainFar, 0.62);
  drawMountainRange(ctx, view, flight, 37, 0.21, PALETTE.mountainNear, 0.78);
  drawGround(ctx, view, world, flight, project);
  drawSea(ctx, view, flight, project);
  drawTown(ctx, view, world, flight, project);
  drawRunway(ctx, view, world, flight, project);
  drawClouds(ctx, view, world, flight, project, true);
  drawRings(ctx, view, world, flight, project, time);
  drawEnemies(ctx, view, world, flight, project, time);
  drawBullets(ctx, view, world, project);
  drawParticles(ctx, view, world, project);
  drawClouds(ctx, view, world, flight, project, false);
  ctx.restore();

  drawSpeedLines(ctx, view, flight, time);
  drawPlayerPlane(ctx, view, flight, mission, time);
  if (view.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,45,45,${view.hitFlash * 0.28})`;
    ctx.fillRect(0, 0, view.W, view.H);
  }
  return project;
}

export function drawMenuBackdrop(ctx, view, world, flight, time) {
  const project = makeProjector(view);
  ctx.save();
  ctx.translate(view.cx, view.H * 0.44);
  ctx.rotate((-view.camBankDeg * Math.PI) / 180 * 0.55);
  ctx.translate(-view.cx, -view.H * 0.44);
  drawSky(ctx, view, time);
  drawMountainRange(ctx, view, flight, 11, 0.3, PALETTE.mountainFar, 0.62);
  drawMountainRange(ctx, view, flight, 37, 0.21, PALETTE.mountainNear, 0.78);
  drawGround(ctx, view, world, flight, project);
  drawSea(ctx, view, flight, project);
  drawTown(ctx, view, world, flight, project);
  drawClouds(ctx, view, world, flight, project, true);
  drawRings(ctx, view, world, flight, project, time);
  ctx.restore();
  drawPlayerPlane(ctx, view, flight, null, time);
  return project;
}
