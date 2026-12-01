// Seeded random numbers (mulberry32) so staged screenshots are deterministic:
// the same seed always deals the same waves, the same drops, the same play.
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll helpers that read from a supplied rng function.
export const randRange = (rng, min, max) => min + rng() * (max - min);
export const randInt = (rng, min, max) => Math.floor(randRange(rng, min, max + 1));
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const chance = (rng, p) => rng() < p;
