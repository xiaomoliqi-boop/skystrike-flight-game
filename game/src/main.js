// main.js — boot, the fixed-timestep game loop and the screen state
// machine (menu, flying, pause, debrief). Wires input, flight, world,
// missions, rendering, instruments and audio together, and stages the
// deterministic ?shot= scenes used for the entry screenshots.

import { createFlightState, stepFlight } from './flight.js';
import { createWorld, nextRing, addBurst } from './world.js';
import {
  createMissionState, startSortie, stepMissions, getThrustScale,
  finalGrade, PHASE,
} from './missions.js';
import { createView, updateView, drawScene, drawMenuBackdrop } from './render.js';
import { drawInstruments, drawRingDirectionArrow } from './instruments.js';
import { createInputState, attachInput, readControls } from './input.js';
import {
  initAudio, startEngine, updateEngine, stopEngine, sfx,
  startMusic, stopMusic, setMuted, isMuted,
} from './audio.js';
import { setupShot, autopilotToPoint } from './shots.js';
import { clamp } from './config.js';

const STEP = 1 / 60;
const BEST_KEY = 'skystrike_v2_best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const menuPanel = document.getElementById('menu');
const debriefPanel = document.getElementById('debrief');
const pausePanel = document.getElementById('pauseOverlay');
const menuBest = document.getElementById('menuBest');

let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY)) || 0;
} catch (err) {
  best = 0;
}

const view = createView(1280, 720);
const inputState = createInputState();
let flight = createFlightState();
let world = createWorld(1);
let mission = createMissionState();
mission.firingFlash = 0;
startSortie(mission, world, flight, 1);

let screen = 'menu'; // menu | play | pause | debrief
let shotFrozen = false;
let shotTime = 0;
let elapsed = 0;
let accumulator = 0;
let lastTimestamp = performance.now();
let crashTimer = -1;
let buffetTimer = 0;
let warningBeepTimer = 0;
let resizePending = true;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.W = w;
  view.H = h;
  view.cx = w / 2;
  view.focal = h * 1.06;
  inputState.width = w;
  inputState.height = h;
  resizePending = false;
}

function refreshMenuBest() {
  menuBest.textContent = best > 0
    ? `Best score: ${best.toLocaleString('en-US')} — beat it, pilot.`
    : 'No flight record yet — set one.';
}

function showPanel(panel) {
  menuPanel.classList.toggle('hidden', panel !== menuPanel);
  debriefPanel.classList.toggle('hidden', panel !== debriefPanel);
  pausePanel.classList.toggle('hidden', panel !== pausePanel);
}

function startRun() {
  initAudio();
  flight = createFlightState();
  world = createWorld((Date.now() % 100000) + 1);
  mission = createMissionState();
  mission.firingFlash = 0;
  startSortie(mission, world, flight, 1);
  updateView(view, flight, 1);
  view.camXM = flight.lateralM;
  view.camAltM = flight.altitudeFt * 0.3048 + 11;
  view.camBankDeg = 0;
  screen = 'play';
  crashTimer = -1;
  shotFrozen = false;
  showPanel(null);
  stopMusic();
  startEngine();
}

function endRun() {
  screen = 'debrief';
  stopEngine();
  stopMusic();
  best = Math.max(best, mission.score);
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch (err) { /* storage unavailable: best simply will not persist */ }
  const grade = finalGrade(mission);
  document.getElementById('grade').textContent = grade;
  document.getElementById('debriefTitle').textContent = mission.phase === PHASE.CRASHED
    ? (mission.crashReason || 'AIRCRAFT LOST')
    : 'MISSION COMPLETE';
  document.getElementById('finalScore').textContent = mission.score.toLocaleString('en-US');
  document.getElementById('finalBest').textContent = best.toLocaleString('en-US');
  document.getElementById('finalRings').textContent = String(mission.ringsPassedTotal);
  document.getElementById('finalKills').textContent = String(mission.killsTotal);
  document.getElementById('finalLandings').textContent = String(mission.landings);
  document.getElementById('finalSorties').textContent = String(mission.sortie);
  document.getElementById('finalCombo').textContent = `×${mission.bestCombo.toFixed(2).replace(/0$/, '')}`;
  document.getElementById('finalGradeNote').textContent = grade === 'S'
    ? 'Ace of the skies.'
    : grade === 'A' ? 'Outstanding flying.'
      : grade === 'B' ? 'Solid sortie work.'
        : grade === 'C' ? 'The runway believes in you.' : 'Every ace started somewhere.';
  refreshMenuBest();
  showPanel(debriefPanel);
}

function togglePause() {
  if (screen === 'play') {
    screen = 'pause';
    showPanel(pausePanel);
    updateEngine(0, 0, false, false);
  } else if (screen === 'pause') {
    screen = 'play';
    showPanel(null);
  }
}

function handleEvents(events) {
  for (const event of events) {
    switch (event.type) {
      case 'shoot':
        mission.firingFlash = 0.05;
        sfx('shoot');
        break;
      case 'enemyShoot':
        sfx('enemyShoot');
        break;
      case 'ringPass':
        sfx('ring', { combo: mission.comboChain });
        break;
      case 'ringMiss':
        sfx('ringMiss');
        break;
      case 'kill':
        sfx(event.kind === 'boss' ? 'bigExplosion' : 'explosion');
        view.shake = Math.max(view.shake, event.kind === 'boss' ? 12 : 5);
        break;
      case 'enemyHit':
        break;
      case 'playerHit':
        sfx('hit');
        view.shake = Math.max(view.shake, 9);
        view.hitFlash = 1;
        break;
      case 'bossWarning':
        sfx('warning');
        break;
      case 'phaseChange':
        sfx('phase');
        break;
      case 'landed':
        sfx('thud');
        sfx('landed');
        view.shake = Math.max(view.shake, 3);
        break;
      case 'fuelEmpty':
        sfx('warning');
        break;
      case 'crash':
        sfx('bigExplosion');
        view.shake = 14;
        view.hitFlash = 1;
        crashTimer = 1.4;
        addBurst(world, flight.lateralM, Math.max(flight.altitudeFt, 30), 12, 'fire', 34, 30);
        addBurst(world, flight.lateralM, Math.max(flight.altitudeFt, 30), 12, 'smoke', 16, 12);
        break;
      default:
        break;
    }
  }
}

function stepPlay(dt) {
  if (mission.phase === PHASE.CRASHED) {
    // Wreckage settles while the debrief timer runs.
    updateView(view, flight, dt);
    if (crashTimer > 0) {
      crashTimer -= dt;
      if (crashTimer <= 0) endRun();
    }
    return;
  }
  const controls = readControls(inputState);
  const rollingOut = mission.phase === PHASE.LANDED;
  const input = {
    pitchInput: rollingOut ? 0 : controls.pitchInput,
    bankInput: rollingOut ? 0 : controls.bankInput,
    throttleInput: rollingOut ? 0 : controls.throttleInput,
    throttleSet: rollingOut ? 0 : null,
    fire: rollingOut ? false : controls.fire,
    thrustScale: getThrustScale(mission),
  };
  if (controls.throttleDelta != null && !rollingOut) {
    input.throttleSet = clamp(flight.throttle + controls.throttleDelta, 0, 1);
  }
  stepFlight(flight, input, dt);
  const events = stepMissions(mission, world, flight, input, dt);
  handleEvents(events);
  mission.firingFlash = Math.max(0, (mission.firingFlash || 0) - dt);
  updateView(view, flight, dt);
  updateEngine(flight.throttle, flight.speedKt, flight.stalled, mission.fuel <= 0);

  buffetTimer -= dt;
  if (flight.stalled && buffetTimer <= 0) {
    sfx('buffet');
    buffetTimer = 0.14;
  }
  warningBeepTimer -= dt;
  const lowFuel = mission.fuel > 0 && mission.fuel <= 22;
  if ((lowFuel || flight.overspeed) && warningBeepTimer <= 0) {
    sfx('beep');
    warningBeepTimer = 1.1;
  }
  if (crashTimer > 0) {
    crashTimer -= dt;
    if (crashTimer <= 0) endRun();
  }
}

function stepMenuDemo(dt) {
  const ring = nextRing(world);
  const input = autopilotToPoint(
    flight,
    ring ? ring.xM : 0,
    ring ? ring.altFt : 1400,
    0.6,
  );
  input.thrustScale = 1;
  stepFlight(flight, input, dt);
  const events = stepMissions(mission, world, flight, input, dt);
  // The menu demo is a backdrop, not a run: ignore its score events,
  // and quietly restart the demo if the autopilot ever bends the plane.
  void events;
  if (mission.phase === PHASE.CRASHED
    || (mission.phase === PHASE.LANDING && mission.phaseTime > 25)) {
    flight = createFlightState();
    world = createWorld(7);
    mission = createMissionState();
    mission.firingFlash = 0;
    startSortie(mission, world, flight, 1);
  }
  updateView(view, flight, dt);
}

function render(time) {
  if (screen === 'menu') {
    drawMenuBackdrop(ctx, view, world, flight, time);
    return;
  }
  const project = drawScene(ctx, view, world, flight, mission, time);
  if (screen === 'play' || screen === 'pause' || shotFrozen) {
    drawInstruments(ctx, view.W, view.H, flight, mission, world, best, time);
    drawRingDirectionArrow(ctx, view.W, view.H, flight, world, project);
  }
}

function loop(timestamp) {
  requestAnimationFrame(loop);
  if (resizePending) resize();
  const frameDt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
  lastTimestamp = timestamp;
  if (shotFrozen) {
    render(shotTime);
    return;
  }
  accumulator += frameDt;
  let steps = 0;
  while (accumulator >= STEP && steps < 4) {
    elapsed += STEP;
    if (screen === 'play') stepPlay(STEP);
    else if (screen === 'menu') stepMenuDemo(STEP);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 4) accumulator = 0;
  render(elapsed);
}

function bindUi() {
  // Browsers need a gesture before audio: the first touch anywhere
  // wakes the synth and starts the menu loop.
  window.addEventListener('pointerdown', () => {
    if (initAudio() && screen === 'menu') startMusic();
  }, { once: true });
  document.getElementById('startBtn').addEventListener('click', startRun);
  document.getElementById('againBtn').addEventListener('click', startRun);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('pauseBtn').addEventListener('click', () => {
    initAudio();
    togglePause();
  });
  const soundBtn = document.getElementById('soundBtn');
  soundBtn.addEventListener('click', () => {
    initAudio();
    setMuted(!isMuted());
    soundBtn.textContent = isMuted() ? '×' : '♪';
    if (!isMuted() && screen === 'menu') startMusic();
  });
  const fireBtn = document.getElementById('fireBtn');
  const setFire = (value) => (event) => {
    event.preventDefault();
    inputState.touchFire = value;
  };
  fireBtn.addEventListener('pointerdown', setFire(true));
  fireBtn.addEventListener('pointerup', setFire(false));
  fireBtn.addEventListener('pointerleave', setFire(false));
  fireBtn.addEventListener('pointercancel', setFire(false));
  const bindThrottle = (id, value) => {
    const btn = document.getElementById(id);
    const on = (event) => { event.preventDefault(); inputState.touchThrottle = value; };
    const off = (event) => { event.preventDefault(); inputState.touchThrottle = 0; };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  };
  bindThrottle('thrUpBtn', 1);
  bindThrottle('thrDownBtn', -1);
}

function boot() {
  resize();
  window.addEventListener('resize', () => { resizePending = true; });
  attachInput(inputState, canvas, {
    onKey(code) {
      if (code === 'KeyP' || code === 'Escape') togglePause();
      if (code === 'KeyM') document.getElementById('soundBtn').click();
      if (code === 'Enter' && screen !== 'play') startRun();
      if (code === 'KeyR' && screen === 'debrief') startRun();
    },
  });
  bindUi();
  refreshMenuBest();

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  if (shotName) {
    const seed = Number(params.get('seed')) || 1;
    const staged = setupShot(shotName, seed);
    if (staged) {
      flight = staged.game.flight;
      world = staged.game.world;
      mission = staged.game.mission;
      mission.firingFlash = shotName === 'intercept' ? 0.05 : 0;
      screen = staged.screen;
      shotFrozen = staged.frozen;
      shotTime = 12.5;
      updateView(view, flight, 1);
      view.camXM = flight.lateralM * 0.88;
      view.camAltM = flight.altitudeFt * 0.3048 + 11;
      view.camBankDeg = flight.bankDeg * 0.52;
      view.camPitchDeg = flight.pitchDeg;
      view.horizonY = view.H * 0.44 + view.camPitchDeg * 3.4;
      showPanel(screen === 'menu' ? menuPanel : null);
      requestAnimationFrame(loop);
      return;
    }
  }
  screen = 'menu';
  showPanel(menuPanel);
  requestAnimationFrame(loop);
}

boot();
