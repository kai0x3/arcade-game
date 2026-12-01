// NEON VOID — configuration: every tunable number lives here so the game
// can be balanced without touching gameplay code.
export const GAME_NAME = 'NEON VOID';
export const GAME_TAGLINE = 'Break the prisms. Outfly the swarm.';

// Playfield (internal canvas resolution; CSS scales it to the window).
export const VIEW_W = 960;
export const VIEW_H = 640;
export const PLAY_TOP = 72; // HUD strip height; enemies spawn below it.

// Neon palette — high contrast so the nearest threat is always readable.
export const COLORS = {
  bg: '#05010f',
  grid: 'rgba(64, 32, 160, 0.16)',
  player: '#39f5ff',
  playerCore: '#eaffff',
  bullet: '#7df9ff',
  enemyBullet: '#ff5d8f',
  drifter: '#ff9f1c',
  weaver: '#ff5d8f',
  diver: '#c77dff',
  spitter: '#5dff8f',
  prism: '#4cc9f0',
  prismCore: '#b8f1ff',
  powerSpread: '#ffd166',
  powerRapid: '#06d6a0',
  powerShield: '#4cc9f0',
  powerBomb: '#ef476f',
  powerLife: '#ff70a6',
  text: '#eaf6ff',
  dim: '#8fa8c8',
  gold: '#ffd166',
};

// Player tuning.
export const PLAYER = {
  radius: 14,
  speed: 460, // px per second
  fireInterval: 0.17, // seconds between shots
  rapidFireInterval: 0.085,
  bulletSpeed: 640,
  bulletRadius: 4,
  maxLives: 5,
  startLives: 3,
  invulnerableSeconds: 2.2,
  powerDuration: 12, // seconds a timed power-up lasts
};

// Scoring: base points per enemy kind, multiplied by the combo multiplier.
export const SCORES = {
  drifter: 100,
  weaver: 150,
  spitter: 200,
  diver: 250,
  prism: 50,
};
export const COMBO_STEP = 5; // every 5 chained kills raises the multiplier
export const COMBO_MAX_MULTIPLIER = 8;
export const WAVE_CLEAR_BONUS = 500; // times the wave number
export const ESCAPE_PENALTY = 0; // a drone that slips past costs the combo only

// Enemy tuning by kind: speed, hit points, radius, fire behaviour.
export const ENEMIES = {
  drifter: { speed: 84, hp: 1, radius: 16, swayAmp: 46, swayFreq: 1.4 },
  weaver: { speed: 96, hp: 1, radius: 14, swayAmp: 90, swayFreq: 3.1 },
  diver: { speed: 74, hp: 2, radius: 15, hoverY: 150, diveSpeed: 390 },
  spitter: { speed: 46, hp: 2, radius: 17, hoverY: 130, fireInterval: 1.7, orbSpeed: 210 },
  prism: { speed: 26, hp: 2, radius: 18, swayAmp: 12, swayFreq: 0.9 },
};

// Power-up drop chances (per kill) and fall speed.
export const POWERUPS = {
  dropChance: 0.12,
  prismDropChance: 0.38,
  fallSpeed: 110,
  radius: 13,
};

export const PARTICLE_COUNT = 26; // burst size on an enemy kill
export const SHAKE_MAX = 10; // px of screen shake on player death
