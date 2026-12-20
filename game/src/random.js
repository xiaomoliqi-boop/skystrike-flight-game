// random.js — seeded pseudo-random numbers for reproducible worlds.
// A mulberry32 generator plus small helpers; screenshot scenes and the
// Node test rely on the same seed producing the same course every time.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text == null ? '1' : text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let state = (typeof seed === 'number' ? seed >>> 0 : hashSeed(seed)) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length) % list.length];
    },
    chance(p) {
      return next() < p;
    },
    get state() {
      return state;
    },
  };
}

export function valueNoise1d(x, seed) {
  // Smooth deterministic 1-D noise in [-1, 1] for coastlines and ridges.
  const xi = Math.floor(x);
  const xf = x - xi;
  const smooth = xf * xf * (3 - 2 * xf);
  const a = hashUnit(xi, seed);
  const b = hashUnit(xi + 1, seed);
  return (a + (b - a) * smooth) * 2 - 1;
}

function hashUnit(n, seed) {
  let h = (n * 374761393 + (seed | 0) * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
