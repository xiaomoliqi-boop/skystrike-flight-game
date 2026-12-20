// input.js — keyboard, mouse and touch state for the pilot.
// Translates raw device events into the normalised control input the
// flight model consumes: pitch, bank, throttle and fire.

import { clamp } from './config.js';

export function createInputState() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseSeen: false,
    wheelDelta: 0,
    touchSteer: null,
    touchFire: false,
    touchThrottle: 0,
    width: 1280,
    height: 720,
  };
}

export function attachInput(state, canvas, callbacks) {
  const onKeyDown = (event) => {
    state.keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
    if (callbacks && callbacks.onKey) callbacks.onKey(event.code);
  };
  const onKeyUp = (event) => state.keys.delete(event.code);
  const onMouseMove = (event) => {
    state.mouseX = event.clientX;
    state.mouseY = event.clientY;
    state.mouseSeen = true;
  };
  const onWheel = (event) => {
    state.wheelDelta += event.deltaY < 0 ? 0.07 : -0.07;
    event.preventDefault();
  };
  const onPointerDown = (event) => {
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      state.touchSteer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  };
  const onPointerMove = (event) => {
    if (state.touchSteer && event.pointerId === state.touchSteer.id) {
      state.touchSteer.x = event.clientX;
      state.touchSteer.y = event.clientY;
    }
  };
  const onPointerEnd = (event) => {
    if (state.touchSteer && event.pointerId === state.touchSteer.id) state.touchSteer = null;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  return function detachInput() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerEnd);
    canvas.removeEventListener('pointercancel', onPointerEnd);
  };
}

export function readControls(state) {
  const keys = state.keys;
  let pitchInput = 0;
  let bankInput = 0;
  let throttleInput = 0;
  if (keys.has('ArrowUp') || keys.has('KeyW')) pitchInput += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) pitchInput -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) bankInput += 1;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) bankInput -= 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) throttleInput += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ')) throttleInput -= 1;

  // The mouse steers too: offset from screen centre becomes stick input.
  if (state.mouseSeen && pitchInput === 0 && bankInput === 0) {
    const nx = (state.mouseX / Math.max(state.width, 1)) * 2 - 1;
    const ny = (state.mouseY / Math.max(state.height, 1)) * 2 - 1;
    if (Math.abs(nx) > 0.07) bankInput = clamp(nx * 1.35, -1, 1);
    if (Math.abs(ny) > 0.07) pitchInput = clamp(-ny * 1.35, -1, 1);
  }

  // Touch drag steers from the touch point relative to screen centre.
  if (state.touchSteer) {
    const nx = (state.touchSteer.x / Math.max(state.width, 1)) * 2 - 1;
    const ny = (state.touchSteer.y / Math.max(state.height, 1)) * 2 - 1;
    bankInput = clamp(nx * 1.5, -1, 1);
    pitchInput = clamp(-ny * 1.5, -1, 1);
  }

  let throttleSet = null;
  if (state.wheelDelta !== 0) {
    throttleSet = state.wheelDelta; // consumed by main as a delta
    state.wheelDelta = 0;
  }
  throttleInput += state.touchThrottle;

  const fire = keys.has('Space') || keys.has('KeyJ') || state.touchFire;
  return {
    pitchInput: clamp(pitchInput, -1, 1),
    bankInput: clamp(bankInput, -1, 1),
    throttleInput: clamp(throttleInput, -1, 1),
    throttleDelta: throttleSet,
    fire,
  };
}
