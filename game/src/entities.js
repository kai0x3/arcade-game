// Entities: the player ship, bullets, the five drone kinds, the falling
// power-ups, particles and floating score text. Each one knows how to move
// itself; collisions live in main.js.
import { COLORS, ENEMIES, PLAYER, POWERUPS, VIEW_W, VIEW_H, PLAY_TOP } from './config.js';

export class PlayerShip {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = VIEW_W / 2;
    this.y = VIEW_H - 56;
    this.radius = PLAYER.radius;
    this.fireCooldown = 0;
    this.invulnerable = 0;
    this.spreadUntil = 0;
    this.rapidUntil = 0;
    this.shield = false;
    this.alive = true;
    this.thrust = 0;
  }

  get spreadActive() {
    return this.spreadUntil > 0;
  }
  get rapidActive() {
    return this.rapidUntil > 0;
  }

  update(dt, input, now) {
    // Steering: the mouse leads when it moved recently, keys always work.
    let targetX = this.x;
    if (input.mouseActive && input.mouseX !== null) targetX = input.mouseX;
    if (input.down('arrowleft') || input.down('a')) targetX = this.x - PLAYER.speed * dt;
    if (input.down('arrowright') || input.down('d')) targetX = this.x + PLAYER.speed * dt;
    // Mouse steering glides; key steering is instant.
    if (input.mouseActive && !input.down('arrowleft') && !input.down('a') && !input.down('arrowright') && !input.down('d')) {
      this.x += (targetX - this.x) * Math.min(1, dt * 18);
    } else {
      this.x = targetX;
    }
    this.x = Math.max(PLAYER.radius, Math.min(VIEW_W - PLAYER.radius, this.x));
    this.thrust = Math.max(0, this.thrust - dt * 3);

    this.fireCooldown -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.spreadUntil > 0) this.spreadUntil -= dt;
    if (this.rapidUntil > 0) this.rapidUntil -= dt;
    void now;
  }

  // Fires when the trigger is held and the cooldown has run out.
  // Returns the bullets to spawn (one, or three while spread shot lasts).
  tryFire() {
    if (this.fireCooldown > 0) return [];
    this.fireCooldown = this.rapidActive ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
    this.thrust = 1;
    const bullets = [new PlayerBullet(this.x, this.y - 18, 0)];
    if (this.spreadActive) {
      bullets.push(new PlayerBullet(this.x - 12, this.y - 10, -140));
      bullets.push(new PlayerBullet(this.x + 12, this.y - 10, 140));
    }
    return bullets;
  }
}

export class PlayerBullet {
  constructor(x, y, vx) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = -PLAYER.bulletSpeed;
    this.radius = PLAYER.bulletRadius;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y < PLAY_TOP - 20 || this.x < -20 || this.x > VIEW_W + 20) this.dead = true;
  }
}

export class EnemyOrb {
  constructor(x, y, vx, vy) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = 6;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > VIEW_H + 20 || this.x < -20 || this.x > VIEW_W + 20) this.dead = true;
  }
}

// One drone. `kind` picks its behaviour from ENEMIES; every kind moves,
// sways, hovers or dives differently so each wave reads at a glance.
export class Drone {
  constructor(kind, x, y, rng) {
    this.kind = kind;
    this.cfg = ENEMIES[kind];
    this.x = x;
    this.y = y;
    this.baseX = x;
    this.hp = this.cfg.hp;
    this.radius = this.cfg.radius;
    this.age = 0;
    this.rng = rng;
    this.phase = rng() * Math.PI * 2;
    this.state = 'enter'; // enter -> hover -> dive (divers only)
    this.fireTimer = this.cfg.fireInterval ? this.cfg.fireInterval * (0.5 + rng()) : 0;
    this.flash = 0; // white flash frames after a hit
    this.dead = false;
    this.escaped = false;
    this.spin = rng() * Math.PI * 2;
  }

  update(dt, playerX, playerY) {
    this.age += dt;
    if (this.flash > 0) this.flash -= dt;
    this.spin += dt * 2.2;
    const c = this.cfg;
    if (this.kind === 'drifter' || this.kind === 'prism') {
      this.y += c.speed * dt;
      this.x = this.baseX + Math.sin(this.age * c.swayFreq + this.phase) * c.swayAmp;
    } else if (this.kind === 'weaver') {
      this.y += c.speed * dt;
      this.x = this.baseX + Math.sin(this.age * c.swayFreq + this.phase) * c.swayAmp;
    } else if (this.kind === 'diver') {
      if (this.state === 'enter') {
        this.y += c.speed * dt;
        if (this.y >= c.hoverY) this.state = 'hover';
      } else if (this.state === 'hover') {
        this.y += 12 * dt;
        this.x += Math.sin(this.age * 2 + this.phase) * 30 * dt;
        if (this.age > 1.1 + this.phase * 0.1) this.state = 'dive';
      } else {
        const dx = playerX - this.x;
        const dy = playerY - this.y;
        const len = Math.hypot(dx, dy) || 1;
        this.x += (dx / len) * c.diveSpeed * dt;
        this.y += (dy / len) * c.diveSpeed * dt;
      }
    } else if (this.kind === 'spitter') {
      if (this.y < c.hoverY) {
        this.y += c.speed * dt;
      } else {
        this.x = this.baseX + Math.sin(this.age * 0.8 + this.phase) * 60;
      }
      this.fireTimer -= dt;
    }
    if (this.y > VIEW_H + 50) {
      this.escaped = true;
      this.dead = true;
    }
  }

  // Spitters ask for an orb when their timer runs out; main.js aims it.
  wantsToFire() {
    return this.kind === 'spitter' && this.y >= this.cfg.hoverY && this.fireTimer <= 0;
  }
  resetFireTimer() {
    this.fireTimer = this.cfg.fireInterval * (0.85 + this.rng() * 0.4);
  }

  hit() {
    this.hp -= 1;
    this.flash = 0.12;
    if (this.hp <= 0) this.dead = true;
    return this.dead;
  }
}

// A falling power-up capsule. `kind`: spread | rapid | shield | bomb | life.
export class PowerUp {
  constructor(kind, x, y) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.radius = POWERUPS.radius;
    this.age = 0;
    this.dead = false;
  }
  update(dt) {
    this.age += dt;
    this.y += POWERUPS.fallSpeed * dt;
    this.x += Math.sin(this.age * 2.4) * 22 * dt;
    if (this.y > VIEW_H + 30) this.dead = true;
  }
}

export class Particle {
  constructor(x, y, color, speed, size, life) {
    const a = Math.random() * Math.PI * 2;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(a) * speed;
    this.vy = Math.sin(a) * speed;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 1 - 1.6 * dt;
    this.vy *= 1 - 1.6 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
}

export class FloatingText {
  constructor(x, y, text, color) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 1.1;
    this.dead = false;
  }
  update(dt) {
    this.y -= 34 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
}

// Explosion burst: `count` sparks in the enemy's colour plus white core.
export function explosionParticles(x, y, color, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(new Particle(x, y, i % 3 === 0 ? '#ffffff' : color, 60 + Math.random() * 260, 1.5 + Math.random() * 2.5, 0.4 + Math.random() * 0.5));
  }
  return out;
}

// The colour a power-up kind shows in.
export function powerUpColor(kind) {
  return {
    spread: COLORS.powerSpread,
    rapid: COLORS.powerRapid,
    shield: COLORS.powerShield,
    bomb: COLORS.powerBomb,
    life: COLORS.powerLife,
  }[kind];
}
