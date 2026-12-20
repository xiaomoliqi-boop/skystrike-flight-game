// config.js — every tuning constant for SKYSTRIKE v2 in one place.
// Flight model numbers, mission sizes, scoring values and the shared
// late-afternoon palette live here so other modules never hard-code them.

export const FLIGHT = {
  idleSpeedKt: 55,          // airspeed at zero throttle, level flight
  maxSpeedKt: 265,          // airspeed at full throttle, level flight
  stallSpeedKt: 68,         // below this the wing stalls
  stallRecoverKt: 80,       // speed needed to leave the stall
  overspeedKt: 242,         // above this the airframe shakes
  maxPitchDeg: 19,          // climb limit from pitch input
  minPitchDeg: -22,         // descent limit from pitch input
  maxBankDeg: 58,           // bank limit from turn input
  pitchRateDeg: 55,         // how fast pitch chases its target
  bankRateDeg: 95,          // how fast bank chases its target
  throttleRate: 0.85,       // throttle travel per second from keys
  speedLag: 0.32,           // how fast airspeed chases its target
  pitchBleedKt: 42,         // speed bled per second at full climb
  turnRateDeg: 21,          // heading change per second at full bank
  lateralFactor: 0.62,      // share of airspeed that becomes sideways drift
  startAltitudeFt: 1250,
  startSpeedKt: 142,
  startThrottle: 0.58,
  ceilingFt: 6500,
  lateralLimitM: 900,
};

export const MISSION = {
  ringsPerSortie: 7,
  ringRadiusM: 46,
  ringFirstDistM: 850,
  ringSpacingM: 680,
  ringAltMinFt: 750,
  ringAltMaxFt: 2400,
  ringLateralBaseM: 150,
  interceptsBase: 4,
  runwayLengthM: 1250,
  runwayWidthM: 46,
  runwayLeadM: 3000,
  fuelStart: 100,
  fuelDrainBase: 0.16,
  fuelDrainThrottle: 0.52,
  lowFuelAt: 22,
  hullMax: 100,
  hullRepairOnLanding: 38,
  comboWindowSec: 6,
  landedPauseSec: 2.6,
  bossEverySorties: 3,
};

export const SCORE = {
  ringBase: 100,
  ringAccuracyBonus: 160,
  ringMissPenalty: 25,
  droneKill: 150,
  fighterKill: 260,
  bossKill: 2200,
  landingGreased: 850,
  landingSmooth: 520,
  landingHard: 220,
  sortieBonus: 1000,
  comboStep: 0.25,
  comboMaxMult: 3,
};

export const DAMAGE = {
  enemyBullet: 7,
  bossBullet: 9,
  collision: 26,
  hardLanding: 14,
};

export const PALETTE = {
  skyTop: '#2e5aa8',
  skyMid: '#6fa8dc',
  skyLow: '#f6c177',
  sunCore: '#fff3b0',
  sunGlow: 'rgba(255,214,130,0.55)',
  seaDeep: '#14507e',
  seaLight: '#3d8bc2',
  sand: '#d9c08a',
  fieldGreens: ['#5d8a3c', '#6f9a44', '#4e7a34', '#7fa653'],
  fieldBrowns: ['#8a6a3b', '#9a7a44', '#7a5c33'],
  fieldGold: '#c2a24d',
  river: '#4a90c4',
  mountainFar: '#7d90bd',
  mountainNear: '#4d6391',
  snow: '#f4f8ff',
  cloud: 'rgba(255,250,240,0.92)',
  cloudShade: 'rgba(120,130,165,0.35)',
  ringNext: '#ffd166',
  ringIdle: '#67e8f9',
  ringPassed: '#7bf1a8',
  asphalt: '#33373d',
  panelBg: '#10141f',
  panelEdge: '#ffb703',
  gaugeFace: '#0a0e16',
  gaugeNeedle: '#ffb703',
  hudAmber: '#ffd166',
  hudGreen: '#7bf1a8',
  hudRed: '#fb7185',
  hudCyan: '#8be9ff',
  textMain: '#f2f7ff',
  textDim: '#bcd7ff',
};

export const WORLD = {
  viewFarM: 4200,
  fieldCount: 150,
  cloudCount: 26,
  townHouseCount: 26,
  coastBaseM: -540,
  bulletSpeedMs: 780,
  bulletRangeM: 1700,
  enemyBulletSpeedMs: 300,
  fireCooldownSec: 0.115,
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function approach(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep);
  return Math.max(target, value - maxStep);
}
