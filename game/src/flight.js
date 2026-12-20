// flight.js — the arcade flight model: throttle, pitch, bank, speed,
// stall, heading and altitude. Pure maths with no DOM access, so the
// same step function flies the game in the browser and in Node tests.

import { FLIGHT, clamp, approach } from './config.js';

const KT_TO_MS = 0.514444;
const MS_TO_FPM = 196.85;
const FT_TO_M = 0.3048;

export function createFlightState(overrides) {
  const state = {
    throttle: FLIGHT.startThrottle,
    pitchDeg: 0,
    bankDeg: 0,
    aileron: 0,
    elevator: 0,
    speedKt: FLIGHT.startSpeedKt,
    headingDeg: 90,
    altitudeFt: FLIGHT.startAltitudeFt,
    verticalSpeedFpm: 0,
    lateralM: 0,
    lateralVelMs: 0,
    distanceM: 0,
    stalled: false,
    overspeed: false,
    grounded: false,
    gearDown: false,
    propAngle: 0,
    buffet: 0,
  };
  if (overrides) Object.assign(state, overrides);
  return state;
}

export function resetFlightForSortie(state) {
  state.throttle = FLIGHT.startThrottle;
  state.pitchDeg = 0;
  state.bankDeg = 0;
  state.aileron = 0;
  state.elevator = 0;
  state.speedKt = FLIGHT.startSpeedKt;
  state.altitudeFt = FLIGHT.startAltitudeFt;
  state.verticalSpeedFpm = 0;
  state.lateralM = 0;
  state.lateralVelMs = 0;
  state.stalled = false;
  state.overspeed = false;
  state.grounded = false;
  state.gearDown = false;
  state.buffet = 0;
  return state;
}

export function speedMs(state) {
  return state.speedKt * KT_TO_MS;
}

export function altitudeM(state) {
  return state.altitudeFt * FT_TO_M;
}

// input: { pitchInput -1..1 (positive climbs), bankInput -1..1,
//          throttleInput -1..1 (rate), throttleSet number|null,
//          thrustScale 0..1 (0 when the engine is out of fuel) }
export function stepFlight(state, input, dt) {
  const pitchInput = clamp(input.pitchInput || 0, -1, 1);
  const bankInput = clamp(input.bankInput || 0, -1, 1);
  const thrustScale = input.thrustScale == null ? 1 : clamp(input.thrustScale, 0, 1);

  // Throttle: direct set wins, otherwise keys/wheel move it at a rate.
  if (typeof input.throttleSet === 'number') {
    state.throttle = clamp(input.throttleSet, 0, 1);
  } else if (input.throttleInput) {
    state.throttle = clamp(state.throttle + input.throttleInput * FLIGHT.throttleRate * dt, 0, 1);
  }
  state.aileron = approach(state.aileron, bankInput, dt * 6);
  state.elevator = approach(state.elevator, pitchInput, dt * 6);

  // Stall state latches until the speed recovers past the margin.
  if (!state.stalled && state.speedKt < FLIGHT.stallSpeedKt) state.stalled = true;
  if (state.stalled && state.speedKt > FLIGHT.stallRecoverKt) state.stalled = false;
  state.overspeed = state.speedKt > FLIGHT.overspeedKt;

  // Pitch and bank chase their targets; in a stall the nose drops on
  // its own and the controls go mushy until speed returns.
  let pitchTarget = pitchInput >= 0
    ? pitchInput * FLIGHT.maxPitchDeg
    : pitchInput * -FLIGHT.minPitchDeg;
  if (state.stalled) pitchTarget = -13;
  const controlAuthority = state.stalled ? 0.35 : clamp(state.speedKt / 120, 0.45, 1);
  state.pitchDeg = approach(state.pitchDeg, pitchTarget, FLIGHT.pitchRateDeg * controlAuthority * dt * 2.2);
  const bankTarget = bankInput * FLIGHT.maxBankDeg * (state.stalled ? 0.5 : 1);
  state.bankDeg = approach(state.bankDeg, bankTarget, FLIGHT.bankRateDeg * dt);

  // Airspeed chases the throttle target; climbing bleeds it, diving
  // feeds it. With no thrust the target collapses to a glide speed.
  const pitchRad = (state.pitchDeg * Math.PI) / 180;
  const levelTarget = FLIGHT.idleSpeedKt + state.throttle * (FLIGHT.maxSpeedKt - FLIGHT.idleSpeedKt);
  const thrustTarget = 62 + (levelTarget - 62) * thrustScale;
  let accel = (thrustTarget - state.speedKt) * FLIGHT.speedLag;
  accel -= Math.sin(pitchRad) * FLIGHT.pitchBleedKt;
  state.speedKt = clamp(state.speedKt + accel * dt, 28, 320);

  // Vertical speed comes from pitch and airspeed; a stall adds sink.
  const ms = speedMs(state);
  let vsFpm = Math.sin(pitchRad) * ms * MS_TO_FPM;
  if (state.stalled) vsFpm -= 750;
  // On the ground the plane cannot sink further, but a positive pitch
  // still lifts it off again (a gentle ground skim is recoverable).
  if (state.grounded && vsFpm < 0) vsFpm = 0;
  state.verticalSpeedFpm = vsFpm;
  state.altitudeFt += (vsFpm / 60) * dt;
  if (state.altitudeFt <= 0) {
    state.altitudeFt = 0;
    state.grounded = true;
  } else if (state.altitudeFt > 2) {
    state.grounded = false;
  }
  state.altitudeFt = Math.min(state.altitudeFt, FLIGHT.ceilingFt);

  // Bank turns the heading and drifts the plane sideways; both weaken
  // at very low speed so the plane feels heavy near the stall.
  const bankRad = (state.bankDeg * Math.PI) / 180;
  const turnFactor = clamp(state.speedKt / 150, 0.3, 1.2);
  state.headingDeg = (state.headingDeg + Math.sin(bankRad) * FLIGHT.turnRateDeg * turnFactor * dt + 360) % 360;
  state.lateralVelMs = Math.sin(bankRad) * ms * FLIGHT.lateralFactor;
  state.lateralM = clamp(state.lateralM + state.lateralVelMs * dt, -FLIGHT.lateralLimitM, FLIGHT.lateralLimitM);

  // Forward travel drives the world scroll and every distance check.
  state.distanceM += ms * Math.cos(pitchRad) * dt;
  state.propAngle = (state.propAngle + dt * (14 + state.throttle * 46)) % (Math.PI * 2);
  state.buffet = state.stalled ? Math.min(1, state.buffet + dt * 3) : Math.max(0, state.buffet - dt * 2.5);
  return state;
}

export function isFiniteFlight(state) {
  const fields = ['throttle', 'pitchDeg', 'bankDeg', 'speedKt', 'headingDeg',
    'altitudeFt', 'verticalSpeedFpm', 'lateralM', 'distanceM'];
  return fields.every((key) => Number.isFinite(state[key]));
}
