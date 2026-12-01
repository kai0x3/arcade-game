// NEON VOID — game loop, state machine, collisions, scoring, waves and
// staged screenshots. The one file that knows the rules; drawing lives in
// render.js, spawning patterns in waves.js, entities in entities.js.
import {
  COLORS,
  COMBO_MAX_MULTIPLIER,
  COMBO_STEP,
  ENEMIES,
  PARTICLE_COUNT,
  PLAYER,
  POWERUPS,
  SCORES,
  VIEW_H,
  VIEW_W,
  WAVE_CLEAR_BONUS,
} from './config.js';
import { AudioEngine } from './audio.js';
import { Drone, EnemyOrb, FloatingText, PlayerShip, PowerUp, explosionParticles, powerUpColor } from './entities.js';
import { Input } from './input.js';
import { Starfield, drawBanner, drawBullet, drawDrone, drawFloatingText, drawGameOver, drawHUD, drawOrb, drawParticle, drawPaused, drawPlayer, drawPowerUp, drawTitle, POWER_LABELS } from './render.js';
import { createRng, chance, pick } from './rng.js';
import { buildWave, waveTotal } from './waves.js';

const POWER_WEIGHTS = [
  ['spread', 0.3],
  ['rapid', 0.25],
  ['shield', 0.2],
  ['bomb', 0.15],
  ['life', 0.1],
];

class NeonVoidGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.audio = new AudioEngine();
    this.state = 'title'; // title | playing | paused | gameover
    this.time = 0;
    this.best = 0;
    this.rng = createRng(1);
    this.stars = new Starfield(createRng(99));
    this.player = new PlayerShip();
    this.titleDrones = [];
    this.resetRun();
    this.buildTitleDrones();
  }

  resetRun() {
    this.score = 0;
    this.lives = PLAYER.startLives;
    this.wave = 1;
    this.combo = 0;
    this.multiplier = 1;
    this.bombs = 1;
    this.bullets = [];
    this.orbs = [];
    this.enemies = [];
    this.powerUps = [];
    this.particles = [];
    this.texts = [];
    this.banner = null;
    this.bannerTimer = 0;
    this.shake = 0;
    this.waveTime = 0;
    this.wavePlan = null;
    this.spawned = 0;
    this.waveClearTimer = 0;
    this.overAt = 0;
  }

  buildTitleDrones() {
    const rng = createRng(7);
    const kinds = ['drifter', 'weaver', 'diver', 'spitter', 'prism'];
    // Parked in the left/right margins so they never cross the centred text.
    const lanes = [84, 876, 132, 828, 60, 900];
    this.titleDrones = kinds.map((kind, i) => {
      const d = new Drone(kind, lanes[i % lanes.length] + rng() * 30, 0, rng);
      d.y = 260 + rng() * 300;
      return d;
    });
  }

  // --- scoring ------------------------------------------------------------

  get enemiesLeft() {
    const pending = this.wavePlan ? waveTotal(this.wavePlan) - this.spawned : 0;
    return pending + this.enemies.length;
  }

  addScore(base, x, y) {
    const gained = base * this.multiplier;
    this.score += gained;
    this.texts.push(new FloatingText(x, y, `+${gained}`, COLORS.gold));
  }

  registerKill() {
    this.combo += 1;
    this.multiplier = Math.min(1 + Math.floor(this.combo / COMBO_STEP), COMBO_MAX_MULTIPLIER);
  }

  loseCombo() {
    if (this.combo > 0) {
      this.combo = 0;
      this.multiplier = 1;
    }
  }

  // --- flow ---------------------------------------------------------------

  startGame() {
    this.resetRun();
    this.state = 'playing';
    this.startWave(1);
    this.audio.resume();
    this.audio.startMusic();
    this.showBanner('WAVE 1', 'BLAST THE SWARM');
  }

  startWave(n) {
    this.wave = n;
    this.wavePlan = buildWave(n, this.rng);
    this.spawned = 0;
    this.waveTime = 0;
    this.waveClearTimer = 0;
  }

  showBanner(msg, sub = '') {
    this.banner = { msg, sub };
    this.bannerTimer = 2.2;
  }

  enterGameOver() {
    this.state = 'gameover';
    this.overAt = this.time;
    if (this.score > this.best) this.best = this.score;
    this.audio.gameOver();
    this.audio.stopMusic();
    this.shake = 0;
  }

  // --- combat -------------------------------------------------------------

  spawnEnemy(kind, x, y) {
    const d = new Drone(kind, Math.max(40, Math.min(VIEW_W - 40, x)), y, this.rng);
    this.enemies.push(d);
    return d;
  }

  dropPowerUp(x, y, kind) {
    const p = new PowerUp(kind, x, y);
    this.powerUps.push(p);
  }

  rollDrop(x, y, isPrism) {
    const p = isPrism ? POWERUPS.prismDropChance : POWERUPS.dropChance;
    if (!chance(this.rng, p)) return;
    let kind = pick(this.rng, POWER_WEIGHTS.map(([k]) => k));
    // Weight the pick by the table (pick() above is uniform; re-roll weighted).
    const roll = this.rng();
    let acc = 0;
    for (const [k, w] of POWER_WEIGHTS) {
      acc += w;
      if (roll <= acc) {
        kind = k;
        break;
      }
    }
    if (kind === 'life' && this.lives >= PLAYER.maxLives) kind = 'spread';
    this.dropPowerUp(x, y, kind);
  }

  collectPowerUp(p) {
    const pl = this.player;
    if (p.kind === 'spread') pl.spreadUntil = PLAYER.powerDuration;
    else if (p.kind === 'rapid') pl.rapidUntil = PLAYER.powerDuration;
    else if (p.kind === 'shield') pl.shield = true;
    else if (p.kind === 'bomb') this.bombs += 1;
    else if (p.kind === 'life') this.lives = Math.min(PLAYER.maxLives, this.lives + 1);
    this.showBanner(POWER_LABELS[p.kind], p.kind === 'life' ? 'ONE MORE SHIP IN THE FIGHT' : 'POWER-UP ACTIVE');
    this.audio.powerUp();
    this.particles.push(...explosionParticles(p.x, p.y, powerUpColor(p.kind), 14));
  }

  detonateBomb() {
    if (this.bombs <= 0 || this.enemies.length === 0) return;
    this.bombs -= 1;
    this.shake = 12;
    this.audio.explode();
    for (const e of this.enemies) {
      this.particles.push(...explosionParticles(e.x, e.y, '#ffffff', 10));
      this.addScore(Math.floor(SCORES[e.kind] / 2), e.x, e.y);
      this.registerKill();
    }
    this.enemies = [];
    this.orbs = [];
  }

  hurtPlayer() {
    const pl = this.player;
    if (pl.invulnerable > 0 || this.state !== 'playing') return;
    if (pl.shield) {
      pl.shield = false;
      pl.invulnerable = 1.2;
      this.showBanner('SHIELD DOWN', 'THE RING ABSORBED THE HIT');
      this.audio.enemyHit();
      this.particles.push(...explosionParticles(pl.x, pl.y, COLORS.powerShield, 18));
      return;
    }
    this.lives -= 1;
    this.loseCombo();
    this.shake = 12;
    this.audio.playerDown();
    this.particles.push(...explosionParticles(pl.x, pl.y, COLORS.player, PARTICLE_COUNT));
    if (this.lives <= 0) {
      pl.alive = false;
      this.enterGameOver();
    } else {
      pl.invulnerable = PLAYER.invulnerableSeconds;
    }
  }

  killEnemy(e) {
    this.registerKill();
    this.addScore(SCORES[e.kind], e.x, e.y);
    this.audio.explode();
    const color = {
      drifter: COLORS.drifter,
      weaver: COLORS.weaver,
      diver: COLORS.diver,
      spitter: COLORS.spitter,
      prism: COLORS.prism,
    }[e.kind];
    this.particles.push(...explosionParticles(e.x, e.y, color, PARTICLE_COUNT));
    this.rollDrop(e.x, e.y, e.kind === 'prism');
  }

  // --- update -------------------------------------------------------------

  update(dt) {
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.state === 'title') {
      for (const d of this.titleDrones) {
        d.y += 18 * dt;
        d.age += dt;
        d.spin += dt * 0.8;
        if (d.y > VIEW_H + 40) d.y = -40;
      }
      return;
    }
    if (this.state !== 'playing') return;

    const input = this.input;
    const pl = this.player;

    // Wave spawning from the schedule.
    if (this.wavePlan) {
      this.waveTime += dt;
      for (const ev of this.wavePlan.events) {
        if (ev.t <= this.waveTime && !ev.done) {
          ev.done = true;
          for (let i = 0; i < ev.count; i++) {
            this.spawnEnemy(ev.kind, ev.x + i * ev.gap, ev.y !== undefined ? ev.y : -30);
            this.spawned += 1;
          }
        }
      }
      // Wave clear: schedule done and field empty.
      if (this.spawned >= waveTotal(this.wavePlan) && this.enemies.length === 0) {
        if (this.waveClearTimer === 0) {
          const bonus = WAVE_CLEAR_BONUS * this.wave;
          this.score += bonus;
          this.showBanner(`WAVE ${this.wave} CLEAR`, `BONUS +${bonus}`);
          this.audio.waveClear();
          this.waveClearTimer = 1.6;
        } else {
          this.waveClearTimer -= dt;
          if (this.waveClearTimer <= 0) this.startWave(this.wave + 1);
        }
      }
    }

    // Player.
    pl.update(dt, input, this.time);
    if (input.firing) {
      const shots = pl.tryFire();
      if (shots.length > 0) {
        this.bullets.push(...shots);
        this.audio.shoot();
      }
    }
    if (input.justPressed('b')) this.detonateBomb();

    // Enemies.
    for (const e of this.enemies) {
      e.update(dt, pl.x, pl.y);
      if (e.wantsToFire()) {
        e.resetFireTimer();
        const dx = pl.x - e.x;
        const dy = pl.y - e.y;
        const len = Math.hypot(dx, dy) || 1;
        this.orbs.push(new EnemyOrb(e.x, e.y + 10, (dx / len) * ENEMIES.spitter.orbSpeed, (dy / len) * ENEMIES.spitter.orbSpeed));
      }
      if (e.escaped) this.loseCombo();
    }

    // Bullets, orbs, power-ups, particles, texts.
    for (const b of this.bullets) b.update(dt);
    for (const o of this.orbs) o.update(dt);
    for (const p of this.powerUps) p.update(dt);
    for (const p of this.particles) p.update(dt);
    for (const t of this.texts) t.update(dt);

    this.collide();

    this.bullets = this.bullets.filter((b) => !b.dead);
    this.orbs = this.orbs.filter((o) => !o.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.powerUps = this.powerUps.filter((p) => !p.dead);
    this.particles = this.particles.filter((p) => !p.dead);
    this.texts = this.texts.filter((t) => !t.dead);
  }

  collide() {
    const pl = this.player;
    // Player bullets vs drones.
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy < rr * rr) {
          b.dead = true;
          if (e.hit()) this.killEnemy(e);
          else this.audio.enemyHit();
          break;
        }
      }
    }
    if (!pl.alive) return;
    // Enemy orbs vs player.
    for (const o of this.orbs) {
      if (o.dead) continue;
      const dx = o.x - pl.x;
      const dy = o.y - pl.y;
      const rr = o.radius + pl.radius * 0.8;
      if (dx * dx + dy * dy < rr * rr) {
        o.dead = true;
        this.hurtPlayer();
      }
    }
    // Drones vs player.
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - pl.x;
      const dy = e.y - pl.y;
      const rr = e.radius + pl.radius * 0.8;
      if (dx * dx + dy * dy < rr * rr) {
        if (e.hit()) this.killEnemy(e);
        this.hurtPlayer();
      }
    }
    // Power-ups vs player.
    for (const p of this.powerUps) {
      if (p.dead) continue;
      const dx = p.x - pl.x;
      const dy = p.y - pl.y;
      const rr = p.radius + pl.radius;
      if (dx * dx + dy * dy < rr * rr) {
        p.dead = true;
        this.collectPowerUp(p);
      }
    }
  }

  // --- autopilot: steers and fires for staged screenshots -----------------
  autopilot(dt) {
    const pl = this.player;
    let targetX = pl.x;
    let bestY = Infinity;
    for (const e of this.enemies) {
      if (e.y < bestY) {
        bestY = e.y;
        targetX = e.x;
      }
    }
    for (const p of this.powerUps) {
      if (p.y > 200 && p.y < bestY + 200) targetX = p.x;
    }
    const step = PLAYER.speed * dt;
    pl.x += Math.max(-step, Math.min(step, targetX - pl.x));
    pl.x = Math.max(PLAYER.radius, Math.min(VIEW_W - PLAYER.radius, pl.x));
    const shots = pl.tryFire();
    if (shots.length > 0) this.bullets.push(...shots);
  }

  // --- render -------------------------------------------------------------

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    this.stars.draw(ctx, 1 / 60, this.time);
    if (this.state === 'title') {
      drawTitle(ctx, this, this.time);
    } else {
      for (const e of this.enemies) drawDrone(ctx, e);
      for (const p of this.powerUps) drawPowerUp(ctx, p);
      for (const b of this.bullets) drawBullet(ctx, b);
      for (const o of this.orbs) drawOrb(ctx, o);
      for (const p of this.particles) drawParticle(ctx, p);
      for (const t of this.texts) drawFloatingText(ctx, t);
      drawPlayer(ctx, this.player, this.time);
      drawHUD(ctx, this);
      if (this.bannerTimer > 0 && this.banner) drawBanner(ctx, this.banner.msg, this.banner.sub);
      if (this.state === 'paused') drawPaused(ctx);
      if (this.state === 'gameover') drawGameOver(ctx, this);
    }
    ctx.restore();
  }

  // --- input edges --------------------------------------------------------

  handleEdges() {
    const input = this.input;
    if (input.justPressed('m')) this.audio.setMuted(!this.audio.muted);
    if (this.state === 'title') {
      if (input.justPressed('enter') || input.justClicked() || input.justPressed(' ')) {
        this.audio.click();
        this.startGame();
      }
    } else if (this.state === 'playing') {
      if (input.justPressed('p') || input.justPressed('escape')) {
        this.state = 'paused';
        this.audio.click();
      } else if (input.justPressed('r')) {
        this.startGame();
      }
    } else if (this.state === 'paused') {
      if (input.justPressed('p') || input.justPressed('escape') || input.justClicked()) {
        this.state = 'playing';
      } else if (input.justPressed('r')) {
        this.startGame();
      }
    } else if (this.state === 'gameover') {
      if ((input.justPressed('r') || input.justPressed('enter') || input.justClicked()) && this.time - this.overAt > 0.6) {
        this.audio.click();
        this.startGame();
      }
    }
    input.endFrame();
  }

  // --- main loop ----------------------------------------------------------

  frame(now) {
    const dt = Math.min(1 / 30, (now - (this.lastNow ?? now)) / 1000 || 1 / 60);
    this.lastNow = now;
    if (this.autopilotOn) this.autopilot(dt);
    this.update(dt);
    this.render();
    this.handleEdges();
  }

  run() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // --- staged screenshots: ?shot=start|play|power|end&seed=N -------------
  // Runs the real game headlessly for a fixed number of frames, then renders
  // one frozen frame for the screenshot. No audio, no animation loop.
  stageShot(shot, seed) {
    this.audio.enabled = false;
    this.rng = createRng(seed);
    this.autopilotOn = false;
    const step = () => this.update(1 / 60);
    if (shot === 'start') {
      this.time = 2.4;
      for (let i = 0; i < 144; i++) this.update(1 / 60);
    } else if (shot === 'play' || shot === 'power' || shot === 'end') {
      this.startGame();
      this.audio.enabled = false;
      this.autopilotOn = true;
      if (shot === 'play') {
        // Play until wave 2 is properly underway and the swarm is visibly
        // on screen: a dense mid-wave frame.
        for (let i = 0; i < 2400; i++) {
          this.autopilot(1 / 60);
          step();
          if (this.state !== 'playing') break;
          const deepest = this.enemies.reduce((m, e) => Math.max(m, e.y), -Infinity);
          if (this.wave >= 2 && this.enemies.length >= 5 && deepest > 220) break;
          if (this.wave >= 2 && this.waveTime > 8) break;
        }
      } else {
        const frames = shot === 'power' ? 360 : 700;
        for (let i = 0; i < frames; i++) {
          this.autopilot(1 / 60);
          step();
          if (this.state !== 'playing') break;
        }
      }
      this.autopilotOn = false;
      if (shot === 'power') {
        // Guarantee the power-up moment: drop a spread capsule on the ship.
        this.dropPowerUp(this.player.x, this.player.y - 30, 'spread');
        for (let i = 0; i < 30; i++) step();
        this.player.spreadUntil = PLAYER.powerDuration;
        this.showBanner('SPREAD SHOT', 'POWER-UP ACTIVE');
        this.bannerTimer = 2.2;
      }
      if (shot === 'end') {
        if (this.state === 'playing') {
          this.lives = 0;
          this.player.alive = false;
          this.enterGameOver();
        }
      }
    }
    this.render();
  }
}

// --- boot -----------------------------------------------------------------

const canvas = document.getElementById('game');
const game = new NeonVoidGame(canvas);
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? '1') || 1;
  game.stageShot(shot, seed);
} else {
  game.run();
}
