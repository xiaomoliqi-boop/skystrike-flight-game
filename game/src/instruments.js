// instruments.js — the lit cockpit: round gauges with bezels and
// needles, the heading tape, big ALT/SPD/HDG numerals, objective and
// score readouts, warning banners and the crosshair. Everything is
// sized to stay legible in a 1280x720 screenshot.

import { PALETTE, MISSION, clamp } from './config.js';
import { comboMultiplier, warningState, PHASE } from './missions.js';
import { bossEnemy, nextRing } from './world.js';

export function panelHeight(H) {
  return clamp(H * 0.215, 118, 176);
}

function gaugeBezel(ctx, cx, cy, r) {
  const ring = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r * 1.12);
  ring.addColorStop(0, '#5b6472');
  ring.addColorStop(0.7, '#2c313a');
  ring.addColorStop(1, '#14181f');
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gaugeFace;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
}

function gaugeLabel(ctx, cx, cy, r, text) {
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `700 ${Math.max(9, r * 0.21)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + r * 0.52);
}

function needle(ctx, cx, cy, r, angle, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, r * 0.16);
  ctx.lineTo(0, -r * 0.84);
  ctx.lineTo(r * 0.1, r * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d7dde8';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#232833';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function arcBand(ctx, cx, cy, r, startAngle, endAngle, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, startAngle, endAngle);
  ctx.stroke();
}

function ticks(ctx, cx, cy, r, count, angleFor, labelFor) {
  ctx.fillStyle = '#e8eef8';
  ctx.strokeStyle = '#e8eef8';
  for (let i = 0; i <= count; i++) {
    const angle = angleFor(i);
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(angle) * r * 0.8, cy - Math.cos(angle) * r * 0.8);
    ctx.lineTo(cx + Math.sin(angle) * r * (major ? 0.68 : 0.73), cy - Math.cos(angle) * r * (major ? 0.68 : 0.73));
    ctx.stroke();
    if (labelFor && major) {
      ctx.font = `700 ${Math.max(8, r * 0.19)}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelFor(i), cx + Math.sin(angle) * r * 0.54, cy - Math.cos(angle) * r * 0.54);
    }
  }
}

function drawAirspeed(ctx, cx, cy, r, speedKt) {
  gaugeBezel(ctx, cx, cy, r);
  const angleFor = (kt) => (-135 + (kt / 260) * 270) * (Math.PI / 180);
  arcBand(ctx, cx, cy, r, angleFor(70) - Math.PI / 2, angleFor(200) - Math.PI / 2, '#3f9e4d', r * 0.09);
  arcBand(ctx, cx, cy, r, angleFor(200) - Math.PI / 2, angleFor(242) - Math.PI / 2, '#d9a441', r * 0.09);
  arcBand(ctx, cx, cy, r, angleFor(242) - Math.PI / 2, angleFor(260) - Math.PI / 2, '#d64545', r * 0.09);
  ticks(ctx, cx, cy, r, 13, (i) => angleFor(i * 20), (i) => String(i * 2));
  needle(ctx, cx, cy, r, angleFor(clamp(speedKt, 0, 260)), PALETTE.gaugeNeedle);
  gaugeLabel(ctx, cx, cy, r, 'AIRSPEED KT');
}

function drawAltimeter(ctx, cx, cy, r, altitudeFt) {
  gaugeBezel(ctx, cx, cy, r);
  const angleFor = (ft) => ((ft % 1000) / 1000) * Math.PI * 2;
  ticks(ctx, cx, cy, r, 10, (i) => (i / 10) * Math.PI * 2, (i) => String(i));
  // Thousands drum: a short fat needle for the 1000-ft count.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((altitudeFt % 10000) / 10000) * Math.PI * 2);
  ctx.fillStyle = '#8be9ff';
  ctx.beginPath();
  ctx.moveTo(-r * 0.07, r * 0.1);
  ctx.lineTo(0, -r * 0.5);
  ctx.lineTo(r * 0.07, r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  needle(ctx, cx, cy, r, angleFor(altitudeFt), PALETTE.gaugeNeedle);
  gaugeLabel(ctx, cx, cy, r, 'ALTIMETER FT');
}

function drawAttitude(ctx, cx, cy, r, pitchDeg, bankDeg) {
  gaugeBezel(ctx, cx, cy, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-bankDeg * Math.PI) / 180);
  const pitchPx = pitchDeg * r * 0.045;
  const sky = ctx.createLinearGradient(0, -r, 0, pitchPx);
  sky.addColorStop(0, '#3f7fd0');
  sky.addColorStop(1, '#9cc8ee');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6 + pitchPx);
  const ground = ctx.createLinearGradient(0, pitchPx, 0, r);
  ground.addColorStop(0, '#9a7a44');
  ground.addColorStop(1, '#5d4423');
  ctx.fillStyle = ground;
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  for (const deg of [-20, -10, 10, 20]) {
    const y = pitchPx - deg * r * 0.045;
    const w = deg % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = Math.max(2, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx - r * 0.2, cy + r * 0.12);
  ctx.moveTo(cx + r * 0.62, cy);
  ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.2, cy + r * 0.12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  gaugeLabel(ctx, cx, cy, r, 'ATTITUDE');
}

function drawVerticalSpeed(ctx, cx, cy, r, fpm) {
  gaugeBezel(ctx, cx, cy, r);
  const angleFor = (v) => (clamp(v, -2000, 2000) / 2000) * (Math.PI * 0.78);
  ticks(ctx, cx, cy, r, 8, (i) => angleFor(-2000 + i * 500), (i) => String(Math.abs(-2 + i * 0.5)).replace('.0', ''));
  needle(ctx, cx, cy, r, angleFor(fpm), PALETTE.hudCyan);
  gaugeLabel(ctx, cx, cy, r, 'VERT SPEED');
}

function drawFuel(ctx, cx, cy, r, fuel) {
  gaugeBezel(ctx, cx, cy, r);
  const angleFor = (f) => (-120 + (clamp(f, 0, 100) / 100) * 240) * (Math.PI / 180);
  arcBand(ctx, cx, cy, r, angleFor(0) - Math.PI / 2, angleFor(22) - Math.PI / 2, '#d64545', r * 0.1);
  arcBand(ctx, cx, cy, r, angleFor(22) - Math.PI / 2, angleFor(100) - Math.PI / 2, '#3f9e4d', r * 0.1);
  ctx.fillStyle = '#e8eef8';
  ctx.font = `800 ${Math.max(10, r * 0.26)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', cx + Math.sin(angleFor(0)) * r * 0.58, cy - Math.cos(angleFor(0)) * r * 0.58);
  ctx.fillText('F', cx + Math.sin(angleFor(100)) * r * 0.58, cy - Math.cos(angleFor(100)) * r * 0.58);
  needle(ctx, cx, cy, r, angleFor(fuel), fuel <= MISSION.lowFuelAt ? PALETTE.hudRed : PALETTE.gaugeNeedle);
  gaugeLabel(ctx, cx, cy, r, 'FUEL');
}

function drawBar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(6,10,18,0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '700 11px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 11);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 11);
}

function drawPanel(ctx, W, H, flight, mission) {
  const pH = panelHeight(H);
  const top = H - pH;
  const grad = ctx.createLinearGradient(0, top, 0, H);
  grad.addColorStop(0, '#1a2030');
  grad.addColorStop(0.12, PALETTE.panelBg);
  grad.addColorStop(1, '#0a0d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, W, pH);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, top, W, 2);
  ctx.fillStyle = 'rgba(255,183,3,0.18)';
  ctx.fillRect(0, top + 2, W, 5);
  // Panel screws for that flown-instrument feel.
  ctx.fillStyle = '#454e5e';
  for (const sx of [10, W - 10]) {
    for (const sy of [top + 10, H - 10]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const cy = top + pH * 0.56;
  const r = Math.min(pH * 0.36, W * 0.052);
  const gap = r * 2.45;
  const centerX = W / 2;
  drawAirspeed(ctx, centerX - gap * 2, cy, r, flight.speedKt);
  drawAltimeter(ctx, centerX - gap, cy, r, flight.altitudeFt);
  drawAttitude(ctx, centerX, cy, r * 1.08, flight.pitchDeg, flight.bankDeg);
  drawVerticalSpeed(ctx, centerX + gap, cy, r, flight.verticalSpeedFpm);
  drawFuel(ctx, centerX + gap * 2, cy, r, mission.fuel);

  // Throttle lever (vertical) on the far right, hull bar far left.
  const barW = clamp(W * 0.13, 90, 170);
  drawBar(ctx, 22, top + pH * 0.34, barW, 13, mission.hull / MISSION.hullMax,
    mission.hull > 45 ? '#3f9e4d' : mission.hull > 20 ? '#d9a441' : '#d64545',
    'HULL', `${Math.ceil(mission.hull)}%`);
  drawBar(ctx, 22, top + pH * 0.62, barW, 13, mission.fuel / MISSION.fuelStart,
    mission.fuel > MISSION.lowFuelAt ? '#3d8bc2' : '#d64545',
    'FUEL', `${Math.ceil(mission.fuel)}%`);
  const thrX = W - 22 - barW;
  drawBar(ctx, thrX, top + pH * 0.34, barW, 13, flight.throttle, '#d9a441',
    'THROTTLE', `${Math.round(flight.throttle * 100)}%`);
  const vsText = `${flight.verticalSpeedFpm >= 0 ? '+' : ''}${Math.round(flight.verticalSpeedFpm)} FPM`;
  drawBar(ctx, thrX, top + pH * 0.62, barW, 13, clamp(Math.abs(flight.verticalSpeedFpm) / 2400, 0, 1),
    '#67e8f9', 'CLIMB', vsText);

  // Big readable numerals above the gauges.
  const numY = top + 17;
  ctx.textBaseline = 'middle';
  const numerals = [
    { label: 'SPD', value: `${Math.round(flight.speedKt)} KT`, x: centerX - gap * 2 },
    { label: 'ALT', value: `${Math.round(flight.altitudeFt)} FT`, x: centerX },
    { label: 'HDG', value: `${String(Math.round(flight.headingDeg)).padStart(3, '0')}°`, x: centerX + gap * 2 },
  ];
  for (const item of numerals) {
    ctx.fillStyle = 'rgba(6,10,18,0.88)';
    const w = 118;
    ctx.fillRect(item.x - w / 2, numY - 13, w, 26);
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.strokeRect(item.x - w / 2, numY - 13, w, 26);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = '700 11px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, item.x - w / 2 + 7, numY);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(item.value, item.x + w / 2 - 7, numY);
  }
}

function drawHeadingTape(ctx, W, headingDeg) {
  const w = Math.min(360, W * 0.42);
  const x = W / 2 - w / 2;
  const y = 12;
  const h = 34;
  ctx.fillStyle = 'rgba(6,10,18,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.strokeRect(x, y, w, h);
  const pxPerDeg = w / 90;
  ctx.fillStyle = '#e8eef8';
  ctx.font = '700 11px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = -50; d <= 50; d += 5) {
    const heading = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((heading - headingDeg + 540) % 360) - 180;
    const tx = W / 2 + offset * pxPerDeg;
    if (tx < x + 4 || tx > x + w - 4) continue;
    const major = heading % 30 === 0;
    ctx.fillRect(tx, y + h - (major ? 12 : 7), 1.6, major ? 12 : 7);
    if (major) {
      const label = heading === 0 ? 'N' : heading === 90 ? 'E' : heading === 180 ? 'S' : heading === 270 ? 'W' : String(heading / 10);
      ctx.fillText(label, tx, y + 10);
    }
  }
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, y + h);
  ctx.lineTo(W / 2 + 7, y + h);
  ctx.lineTo(W / 2, y + h + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(6,10,18,0.9)';
  ctx.fillRect(W / 2 - 26, y + h + 9, 52, 20);
  ctx.strokeStyle = 'rgba(255,209,102,0.6)';
  ctx.strokeRect(W / 2 - 26, y + h + 9, 52, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Arial';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, W / 2, y + h + 20);
}

function drawObjective(ctx, mission, world, flight) {
  const x = 16;
  const y = 14;
  const w = 330;
  ctx.fillStyle = 'rgba(6,10,18,0.68)';
  ctx.fillRect(x, y, w, 62);
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.strokeRect(x, y, w, 62);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = '800 13px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const phaseName = mission.phase === PHASE.RING ? 'RING COURSE'
    : mission.phase === PHASE.INTERCEPT ? 'INTERCEPT'
      : mission.phase === PHASE.LANDING ? 'LANDING'
        : mission.phase === PHASE.LANDED ? 'TOUCHDOWN' : 'MISSION';
  ctx.fillText(`SORTIE ${mission.sortie} · ${phaseName}`, x + 12, y + 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px Arial';
  ctx.fillText(mission.objective, x + 12, y + 37);
  // Progress pips for the ring course.
  if (mission.phase === PHASE.RING) {
    for (let i = 0; i < MISSION.ringsPerSortie; i++) {
      const ring = world.rings[i];
      ctx.fillStyle = ring && ring.passed ? PALETTE.hudGreen : ring && ring.resolved ? PALETTE.hudRed : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(x + 16 + i * 18, y + 54, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (mission.phase === PHASE.LANDING) {
    const distM = Math.max(0, world.runway.startDistM - flight.distanceM);
    const idealAlt = distM * 0.172;
    const diff = Math.round(flight.altitudeFt - idealAlt);
    ctx.fillStyle = Math.abs(diff) < 60 ? PALETTE.hudGreen : PALETTE.hudAmber;
    ctx.font = '700 12px Arial';
    ctx.fillText(`GLIDE ${diff >= 0 ? '+' : ''}${diff} FT`, x + 190, y + 54);
  }
}

function drawScore(ctx, W, mission, best) {
  const w = 216;
  const x = W - w - 16;
  const y = 14;
  ctx.fillStyle = 'rgba(6,10,18,0.68)';
  ctx.fillRect(x, y, w, 62);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.strokeRect(x, y, w, 62);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px Arial';
  ctx.fillText(`SCORE ${mission.score.toLocaleString('en-US')}`, x + w - 12, y + 17);
  const mult = comboMultiplier(mission);
  ctx.fillStyle = mult > 1 ? PALETTE.hudAmber : PALETTE.textDim;
  ctx.font = '700 13px Arial';
  ctx.fillText(`COMBO ×${mult.toFixed(2).replace(/0$/, '')} · BEST ${Math.max(best, mission.score).toLocaleString('en-US')}`, x + w - 12, y + 38);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 12, y + 50, w - 24, 5);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillRect(x + 12, y + 50, (w - 24) * clamp(mission.comboTimer / MISSION.comboWindowSec, 0, 1), 5);
}

function drawWarnings(ctx, W, H, flight, mission, time) {
  const warnings = warningState(mission, flight);
  const active = [];
  if (warnings.stall) active.push({ text: 'STALL', color: PALETTE.hudRed });
  if (warnings.pullUp) active.push({ text: 'PULL UP', color: PALETTE.hudRed });
  if (warnings.engineOut) active.push({ text: 'ENGINE OUT', color: PALETTE.hudRed });
  else if (warnings.lowFuel) active.push({ text: 'LOW FUEL', color: PALETTE.hudAmber });
  if (warnings.overspeed) active.push({ text: 'OVERSPEED', color: PALETTE.hudAmber });
  const flashOn = Math.floor(time * 2.4) % 2 === 0;
  active.forEach((warning, i) => {
    if (!flashOn && warning.color === PALETTE.hudRed) return;
    const y = H * 0.3 + i * 40;
    ctx.fillStyle = 'rgba(40,4,10,0.62)';
    const w = 210;
    ctx.fillRect(W / 2 - w / 2, y - 17, w, 34);
    ctx.strokeStyle = warning.color;
    ctx.strokeRect(W / 2 - w / 2, y - 17, w, 34);
    ctx.fillStyle = warning.color;
    ctx.font = '900 22px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(warning.text, W / 2, y);
  });
  if (mission.bannerTimer > 0 && mission.banner) {
    const y = H * 0.2;
    ctx.fillStyle = 'rgba(6,10,18,0.55)';
    const w = Math.min(W * 0.7, 560);
    ctx.fillRect(W / 2 - w / 2, y - 22, w, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(mission.banner, W / 2, y);
    ctx.shadowBlur = 0;
  }
}

function drawBossBar(ctx, W, world) {
  const boss = bossEnemy(world);
  if (!boss) return;
  const w = Math.min(380, W * 0.44);
  const x = W / 2 - w / 2;
  const y = 84;
  ctx.fillStyle = 'rgba(6,10,18,0.7)';
  ctx.fillRect(x, y, w, 15);
  ctx.fillStyle = '#d64545';
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(boss.hp / boss.maxHp, 0, 1), 11);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DREADNOUGHT', W / 2, y + 26);
}

function drawCrosshair(ctx, W, H, flight, mission) {
  const cx = W / 2;
  const cy = H * 0.44;
  ctx.strokeStyle = 'rgba(123,241,168,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 26);
  ctx.lineTo(cx, cy - 8);
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx, cy + 26);
  ctx.stroke();
  ctx.fillStyle = 'rgba(123,241,168,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();
  // Flight-path marker: where the plane is actually going.
  const fpmX = cx + flight.lateralVelMs * 1.1;
  const fpmY = cy - flight.verticalSpeedFpm * 0.012;
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(fpmX, fpmY, 7, 0, Math.PI * 2);
  ctx.moveTo(fpmX - 13, fpmY);
  ctx.lineTo(fpmX - 7, fpmY);
  ctx.moveTo(fpmX + 7, fpmY);
  ctx.lineTo(fpmX + 13, fpmY);
  ctx.stroke();
  if (mission.phase === PHASE.LANDING) {
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.font = '800 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(flight.gearDown ? 'GEAR DOWN' : 'GEAR UP', cx, cy + 44);
  }
}

export function drawInstruments(ctx, W, H, flight, mission, world, best, time) {
  drawPanel(ctx, W, H, flight, mission);
  drawHeadingTape(ctx, W, flight.headingDeg);
  drawObjective(ctx, mission, world, flight);
  drawScore(ctx, W, mission, best);
  drawBossBar(ctx, W, world);
  drawCrosshair(ctx, W, H, flight, mission);
  drawWarnings(ctx, W, H, flight, mission, time);
}

export function drawRingDirectionArrow(ctx, W, H, flight, world, project) {
  const ring = nextRing(world);
  if (!ring) return;
  const distAhead = ring.distM - flight.distanceM;
  if (distAhead <= 0) return;
  const point = project(ring.xM, ring.altFt, distAhead);
  const margin = 54;
  const offX = point.sx < margin || point.sx > W - margin;
  const offY = point.sy < 110 || point.sy > H - panelHeight(H) - 30;
  if (!offX && !offY) return;
  const cx = W / 2;
  const cy = H * 0.44;
  const angle = Math.atan2(point.sy - cy, point.sx - cx);
  const ax = clamp(point.sx, margin, W - margin);
  const ay = clamp(point.sy, 110, H - panelHeight(H) - 30);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.ringNext;
  ctx.shadowColor = PALETTE.ringNext;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.ringNext;
  ctx.font = '800 13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(distAhead)} m`, ax, ay + 26);
}
