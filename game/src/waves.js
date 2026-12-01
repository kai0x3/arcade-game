// Waves: each wave is a timed spawn schedule — a readable pattern that
// escalates. Later waves mix kinds, tighten the gaps and add prism walls
// (the breakout half of the game: stationary brick formations to blast
// through for power-ups).
import { PLAY_TOP, VIEW_W } from './config.js';
import { randRange } from './rng.js';

// One spawn event: at `t` seconds into the wave, spawn `count` drones of
// `kind` in a row or arc starting at x, spaced by `gap` px.
function spawn(t, kind, x, count = 1, gap = 64) {
  return { t, kind, x, count, gap };
}

// A prism wall: two staggered rows of brick drones across the playfield.
function prismWall(t, rng, cols) {
  const events = [];
  const width = Math.min(VIEW_W - 120, cols * 52);
  const startX = (VIEW_W - width) / 2 + 26;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      events.push({
        t: t + row * 0.4,
        kind: 'prism',
        x: startX + i * 52 + (row % 2 === 0 ? 0 : 26),
        y: PLAY_TOP + 30 + row * 44,
        count: 1,
        gap: 0,
      });
    }
  }
  void rng;
  return events;
}

// Build wave `n` (1-based). Returns { events, duration }.
export function buildWave(n, rng) {
  const events = [];
  let t = 0.6;
  const add = (ev) => events.push(ev);

  // Drifters open every wave — the readable baseline.
  const drifterRows = Math.min(2 + Math.floor(n / 2), 5);
  for (let r = 0; r < drifterRows; r++) {
    const count = Math.min(4 + n, 9);
    const x = randRange(rng, 90, VIEW_W - 90 - (count - 1) * 64);
    add(spawn(t, 'drifter', x, count));
    t += 1.5;
  }

  // Weavers join from wave 2, in fast zigzag pairs.
  if (n >= 2) {
    const pairs = Math.min(1 + Math.floor(n / 2), 5);
    for (let i = 0; i < pairs; i++) {
      add(spawn(t, 'weaver', randRange(rng, 80, VIEW_W - 160), 2, 70));
      t += 1.3;
    }
  }

  // Divers join from wave 3: they hover, then dive at the ship.
  if (n >= 3) {
    const divers = Math.min(1 + Math.floor((n - 1) / 2), 5);
    for (let i = 0; i < divers; i++) {
      add(spawn(t, 'diver', randRange(rng, 90, VIEW_W - 90)));
      t += 1.6;
    }
  }

  // Spitters join from wave 4: they park high and shoot aimed orbs.
  if (n >= 4) {
    const spitters = Math.min(1 + Math.floor((n - 2) / 2), 4);
    for (let i = 0; i < spitters; i++) {
      add(spawn(t, 'spitter', randRange(rng, 110, VIEW_W - 110)));
      t += 1.8;
    }
  }

  // A prism wall every wave from 2 on — blast through it for power-ups.
  if (n >= 2) {
    events.push(...prismWall(t, rng, Math.min(5 + Math.floor(n / 3), 9)));
    t += 2.2;
  }

  // Finale: a mixed rush so the wave ends on a high note.
  const rushKinds = ['drifter', 'weaver', 'diver'].slice(0, Math.min(n, 3));
  for (let i = 0; i < Math.min(3 + n, 8); i++) {
    add(spawn(t, rushKinds[i % rushKinds.length], randRange(rng, 80, VIEW_W - 80)));
    t += 0.55;
  }

  return { events, duration: t + 1 };
}

// How many drones a wave spawns in total (for the HUD's wave progress).
export function waveTotal(wave) {
  return wave.events.reduce((sum, e) => sum + e.count, 0);
}
