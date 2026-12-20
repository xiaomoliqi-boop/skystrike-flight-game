// audio.js — all sound is synthesised with WebAudio: the engine hum
// that follows throttle and airspeed, gunfire, explosions, ring chimes,
// warnings and a small menu music loop. No audio files, no network.

let ctx = null;
let masterGain = null;
let engineOsc = null;
let engineSub = null;
let engineGain = null;
let engineFilter = null;
let noiseBuffer = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const LEAD = [440, 0, 523, 659, 0, 523, 440, 392, 440, 0, 523, 784, 659, 523, 587, 0];
const BASS = [110, 110, 0, 110, 131, 0, 98, 98, 110, 110, 0, 110, 165, 147, 131, 0];

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
  } catch (err) {
    return false;
  }
  masterGain = ctx.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(ctx.destination);
  const len = ctx.sampleRate;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return true;
}

export function setMuted(value) {
  muted = !!value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(Math.max(20, freq), start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
  gain.gain.setValueAtTime(vol || 0.05, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noise(dur, vol, filterFreq, delay) {
  if (!ctx || muted || !noiseBuffer) return;
  const start = ctx.currentTime + (delay || 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq || 1200, start);
  filter.frequency.exponentialRampToValueAtTime(90, start + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.1, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(start);
  src.stop(start + dur + 0.02);
}

export function startEngine() {
  if (!ctx || engineOsc) return;
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineSub = ctx.createOscillator();
  engineSub.type = 'square';
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.5;
  engineOsc.connect(engineFilter);
  engineSub.connect(subGain);
  subGain.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(masterGain);
  engineOsc.start();
  engineSub.start();
}

export function updateEngine(throttle, speedKt, stalled, engineOut) {
  if (!ctx || !engineOsc) return;
  const now = ctx.currentTime;
  const sputter = engineOut ? (Math.sin(now * 31) > 0.2 ? 1 : 0.15) : 1;
  const freq = (44 + throttle * 58 + speedKt * 0.16) * sputter;
  engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
  engineSub.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
  engineFilter.frequency.setTargetAtTime(300 + throttle * 900, now, 0.08);
  const vol = muted ? 0 : (0.028 + throttle * 0.075) * sputter;
  engineGain.gain.setTargetAtTime(stalled ? vol * 0.8 : vol, now, 0.07);
}

export function stopEngine() {
  if (!engineOsc) return;
  try {
    engineOsc.stop();
    engineSub.stop();
  } catch (err) { /* already stopped */ }
  engineOsc = null;
  engineSub = null;
  engineGain = null;
}

export function sfx(name, opts) {
  if (!ctx || muted) return;
  const combo = (opts && opts.combo) || 0;
  switch (name) {
    case 'shoot':
      noise(0.07, 0.05, 2600);
      tone(760, 0.05, 'square', 0.02, 180);
      break;
    case 'enemyShoot':
      tone(320, 0.08, 'sawtooth', 0.012, 140);
      break;
    case 'explosion':
      noise(0.5, 0.16, 900);
      tone(110, 0.4, 'sawtooth', 0.1, 32);
      break;
    case 'bigExplosion':
      noise(0.9, 0.22, 700);
      tone(70, 0.8, 'sawtooth', 0.14, 24);
      tone(46, 0.9, 'triangle', 0.12, 20, 0.05);
      break;
    case 'ring': {
      const base = 660 * Math.pow(1.059, Math.min(combo, 10));
      tone(base, 0.12, 'sine', 0.08);
      tone(base * 1.5, 0.18, 'sine', 0.06, null, 0.05);
      break;
    }
    case 'ringMiss':
      tone(220, 0.16, 'sine', 0.05, 160);
      break;
    case 'hit':
      noise(0.16, 0.12, 1400);
      tone(180, 0.14, 'sawtooth', 0.07, 60);
      break;
    case 'thud':
      noise(0.22, 0.14, 500);
      tone(72, 0.22, 'sine', 0.12, 38);
      break;
    case 'warning':
      tone(196, 0.2, 'sawtooth', 0.07);
      tone(196, 0.2, 'sawtooth', 0.07, null, 0.24);
      break;
    case 'beep':
      tone(980, 0.08, 'sine', 0.045);
      break;
    case 'buffet':
      noise(0.09, 0.07, 700);
      break;
    case 'phase':
      tone(392, 0.12, 'square', 0.05);
      tone(587, 0.18, 'square', 0.05, null, 0.1);
      break;
    case 'landed':
      tone(523, 0.12, 'sine', 0.07);
      tone(659, 0.12, 'sine', 0.07, null, 0.1);
      tone(784, 0.22, 'sine', 0.07, null, 0.2);
      break;
    default:
      break;
  }
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicStep = 0;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const lead = LEAD[musicStep % 16];
    const bass = BASS[musicStep % 16];
    if (lead) tone(lead, 0.16, 'square', 0.022);
    if (bass) tone(bass, 0.18, 'triangle', 0.04);
    if (musicStep % 4 === 0) noise(0.03, 0.008, 5000);
    musicStep += 1;
  }, 175);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
