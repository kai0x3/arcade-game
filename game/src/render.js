// Rendering: every pixel the player sees. Canvas 2D with neon glow
// (shadowBlur), a parallax starfield, and a HUD drawn on the canvas itself
// so screenshots always show score, lives and wave together.
import { COLORS, GAME_NAME, GAME_TAGLINE, VIEW_W, VIEW_H, PLAY_TOP } from './config.js';
import { powerUpColor } from './entities.js';

// --- background -----------------------------------------------------------

export class Starfield {
  constructor(rng, count = 110) {
    this.stars = [];
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: rng() * VIEW_W,
        y: rng() * VIEW_H,
        z: 0.3 + rng() * 0.7, // depth: nearer stars fall faster and shine brighter
        size: 0.6 + rng() * 1.6,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }
  draw(ctx, dt, time) {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Faint perspective grid, drifting slowly downward.
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    const off = (time * 14) % 40;
    ctx.beginPath();
    for (let y = PLAY_TOP + off; y < VIEW_H; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
    }
    for (let x = 0; x <= VIEW_W; x += 80) {
      ctx.moveTo(x, PLAY_TOP);
      ctx.lineTo(x, VIEW_H);
    }
    ctx.stroke();
    // Stars.
    for (const s of this.stars) {
      s.y += s.z * 22 * dt;
      if (s.y > VIEW_H) {
        s.y = PLAY_TOP;
        s.x = Math.random() * VIEW_W;
      }
      const a = 0.35 + 0.55 * Math.abs(Math.sin(time * 1.5 + s.twinkle));
      ctx.globalAlpha = a * s.z;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }
}

// --- helpers --------------------------------------------------------------

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}
function noGlow(ctx) {
  ctx.shadowBlur = 0;
}
function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function text(ctx, str, x, y, font, color, align = 'center', blur = 0) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (blur > 0) glow(ctx, color, blur);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  noGlow(ctx);
}

// --- entities -------------------------------------------------------------

export function drawPlayer(ctx, p, time) {
  if (!p.alive) return;
  // Blink while invulnerable after a hit.
  if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return;
  const x = p.x;
  const y = p.y;
  // Engine flame.
  const flame = 10 + Math.random() * 8 + p.thrust * 14;
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, '#ff9f1c', 14);
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept neon arrow.
  glow(ctx, COLORS.player, 18);
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(5, 8);
  ctx.lineTo(-5, 8);
  ctx.closePath();
  ctx.fill();
  // Shield ring.
  if (p.shield) {
    glow(ctx, COLORS.powerShield, 16);
    ctx.strokeStyle = COLORS.powerShield;
    ctx.lineWidth = 2.5;
    circle(ctx, 0, 0, 26);
    ctx.stroke();
  }
  ctx.restore();
  noGlow(ctx);
}

export function drawBullet(ctx, b) {
  glow(ctx, COLORS.bullet, 10);
  ctx.fillStyle = COLORS.bullet;
  ctx.fillRect(b.x - 2, b.y - 9, 4, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(b.x - 1, b.y - 6, 2, 12);
  noGlow(ctx);
}

export function drawOrb(ctx, o) {
  glow(ctx, COLORS.enemyBullet, 12);
  ctx.fillStyle = COLORS.enemyBullet;
  circle(ctx, o.x, o.y, o.radius);
  ctx.fill();
  ctx.fillStyle = '#ffd7e6';
  circle(ctx, o.x, o.y, 2.5);
  ctx.fill();
  noGlow(ctx);
}

// Each drone kind is a distinct geometric shape, so the threat reads at a glance.
export function drawDrone(ctx, d) {
  const color = {
    drifter: COLORS.drifter,
    weaver: COLORS.weaver,
    diver: COLORS.diver,
    spitter: COLORS.spitter,
    prism: COLORS.prism,
  }[d.kind];
  const flash = d.flash > 0;
  ctx.save();
  ctx.translate(d.x, d.y);
  glow(ctx, flash ? '#ffffff' : color, 16);
  ctx.fillStyle = flash ? '#ffffff' : color;
  ctx.strokeStyle = flash ? '#ffffff' : color;
  ctx.lineWidth = 2;
  const r = d.radius;
  if (d.kind === 'drifter') {
    // Triangle wedge.
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(r, -r * 0.6);
    ctx.lineTo(-r, -r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a0b00';
    circle(ctx, 0, 2, 4);
    ctx.fill();
  } else if (d.kind === 'weaver') {
    // Spinning diamond.
    ctx.rotate(d.spin);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b0012';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.32, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.32, 0);
    ctx.closePath();
    ctx.fill();
  } else if (d.kind === 'diver') {
    // Arrowhead that points at the ship while diving.
    ctx.rotate(d.state === 'dive' ? Math.atan2(0, 0) : 0);
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(r * 0.9, -r * 0.4);
    ctx.lineTo(0, -r * 0.1);
    ctx.lineTo(-r * 0.9, -r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 2, 3);
    ctx.fill();
  } else if (d.kind === 'spitter') {
    // Hexagon with a pulsing core.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#062b12';
    circle(ctx, 0, 0, 5 + Math.sin(d.age * 6) * 1.5);
    ctx.fill();
  } else {
    // Prism brick: a glowing rounded block with a bright core.
    ctx.fillStyle = flash ? '#ffffff' : color;
    roundRect(ctx, -r, -r * 0.72, r * 2, r * 1.44, 5);
    ctx.fill();
    ctx.fillStyle = COLORS.prismCore;
    roundRect(ctx, -r * 0.55, -r * 0.34, r * 1.1, r * 0.68, 3);
    ctx.fill();
  }
  ctx.restore();
  noGlow(ctx);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const POWER_GLYPHS = {
  spread: 'S',
  rapid: 'R',
  shield: 'H',
  bomb: 'B',
  life: '+',
};
const POWER_LABELS = {
  spread: 'SPREAD SHOT',
  rapid: 'RAPID FIRE',
  shield: 'SHIELD',
  bomb: 'NOVA BOMB',
  life: 'EXTRA LIFE',
};

export function drawPowerUp(ctx, p) {
  const color = powerUpColor(p.kind);
  const bob = Math.sin(p.age * 4) * 2;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  glow(ctx, color, 14);
  ctx.fillStyle = 'rgba(5, 1, 15, 0.9)';
  circle(ctx, 0, 0, p.radius + 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  circle(ctx, 0, 0, p.radius + 2);
  ctx.stroke();
  text(ctx, POWER_GLYPHS[p.kind], 0, 1, 'bold 15px monospace', color, 'center', 8);
  ctx.restore();
  noGlow(ctx);
}

export function drawParticle(ctx, p) {
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  ctx.globalAlpha = 1;
}

export function drawFloatingText(ctx, f) {
  ctx.globalAlpha = Math.max(0, f.life);
  text(ctx, f.text, f.x, f.y, 'bold 15px monospace', f.color, 'center', 8);
  ctx.globalAlpha = 1;
}

// --- HUD ------------------------------------------------------------------
// Score at the top, lives counted in a corner, wave number opposite — the
// arcade cabinet read, drawn on the canvas so every screenshot carries it.

export function drawHUD(ctx, game) {
  // Top strip divider.
  ctx.strokeStyle = 'rgba(57, 245, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, PLAY_TOP - 1);
  ctx.lineTo(VIEW_W, PLAY_TOP - 1);
  ctx.stroke();

  // Lives, top-left, as little ships plus a count.
  text(ctx, 'LIVES', 16, 20, 'bold 12px monospace', COLORS.dim, 'left');
  for (let i = 0; i < game.lives; i++) {
    const x = 24 + i * 24;
    ctx.save();
    ctx.translate(x, 44);
    ctx.fillStyle = COLORS.player;
    glow(ctx, COLORS.player, 8);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  text(ctx, `x ${game.lives}`, 24 + game.lives * 24 + 6, 44, 'bold 14px monospace', COLORS.text, 'left');

  // Score, top centre.
  text(ctx, 'SCORE', VIEW_W / 2, 18, 'bold 12px monospace', COLORS.dim);
  text(ctx, String(game.score).padStart(6, '0'), VIEW_W / 2, 42, 'bold 26px monospace', COLORS.text, 'center', 12);
  // Best score, small, under the score.
  text(ctx, `BEST ${String(game.best).padStart(6, '0')}`, VIEW_W / 2, 62, '11px monospace', COLORS.dim);

  // Wave number, top-right, with progress dots.
  text(ctx, 'WAVE', VIEW_W - 16, 20, 'bold 12px monospace', COLORS.dim, 'right');
  text(ctx, String(game.wave), VIEW_W - 16, 42, 'bold 26px monospace', COLORS.gold, 'right', 10);
  const remaining = game.enemiesLeft;
  if (remaining > 0) {
    text(ctx, `${remaining} LEFT`, VIEW_W - 16, 62, '11px monospace', COLORS.dim, 'right');
  }

  // Combo multiplier under the score when it pays off.
  if (game.multiplier > 1) {
    text(ctx, `COMBO x${game.multiplier}`, VIEW_W / 2, 84, 'bold 13px monospace', COLORS.gold, 'center', 10);
  }

  // Active power-up timers, bottom-left.
  let py = VIEW_H - 18;
  if (game.player.spreadActive) {
    text(ctx, `SPREAD ${Math.ceil(game.player.spreadUntil)}s`, 16, py, 'bold 12px monospace', COLORS.powerSpread, 'left');
    py -= 18;
  }
  if (game.player.rapidActive) {
    text(ctx, `RAPID ${Math.ceil(game.player.rapidUntil)}s`, 16, py, 'bold 12px monospace', COLORS.powerRapid, 'left');
    py -= 18;
  }
  if (game.player.shield) {
    text(ctx, 'SHIELD READY', 16, py, 'bold 12px monospace', COLORS.powerShield, 'left');
  }

  // Bomb hint, bottom-right.
  if (game.bombs > 0) {
    text(ctx, `BOMB [B] x${game.bombs}`, VIEW_W - 16, VIEW_H - 18, 'bold 12px monospace', COLORS.powerBomb, 'right');
  }
}

// --- screens --------------------------------------------------------------

export function drawBanner(ctx, msg, sub) {
  const y = VIEW_H / 2 - 40;
  text(ctx, msg, VIEW_W / 2, y, 'bold 44px monospace', COLORS.gold, 'center', 22);
  if (sub) text(ctx, sub, VIEW_W / 2, y + 44, 'bold 16px monospace', COLORS.text, 'center', 8);
}

export function drawTitle(ctx, game, time) {
  // Decorative drifting drones behind the title.
  for (const d of game.titleDrones) {
    drawDrone(ctx, d);
  }
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
  ctx.globalAlpha = pulse;
  text(ctx, GAME_NAME, VIEW_W / 2, 168, 'bold 84px monospace', COLORS.player, 'center', 30);
  ctx.globalAlpha = 1;
  text(ctx, GAME_TAGLINE, VIEW_W / 2, 224, 'bold 17px monospace', COLORS.gold, 'center', 8);

  const lines = [
    'Move: MOUSE or ARROW KEYS / A D',
    'Fire: HOLD SPACE or MOUSE BUTTON',
    'Bomb: B — clears the screen (when stocked)',
    'Pause: P — Mute: M — Restart: R',
    '',
    'Blast the drone swarm and smash the prism walls.',
    'Chain kills to raise your COMBO multiplier.',
    'Grab capsules: S spread — R rapid — H shield — B bomb — + life.',
    'One hit costs a life. Three lives. No second chances.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 292 + i * 26, line === '' ? '16px monospace' : 'bold 15px monospace', line === '' ? COLORS.text : COLORS.text);
  });

  text(ctx, '— CLICK OR PRESS ENTER TO START —', VIEW_W / 2, 566, 'bold 18px monospace', COLORS.text, 'center', 12);
  text(ctx, `BEST ${String(game.best).padStart(6, '0')}`, VIEW_W / 2, 600, '13px monospace', COLORS.dim);
}

export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(5, 1, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'GAME OVER', VIEW_W / 2, 170, 'bold 64px monospace', '#ff5d8f', 'center', 26);
  text(ctx, 'THE VOID CLAIMS ANOTHER PILOT', VIEW_W / 2, 222, 'bold 15px monospace', COLORS.dim, 'center');
  text(ctx, 'FINAL SCORE', VIEW_W / 2, 300, 'bold 14px monospace', COLORS.dim);
  text(ctx, String(game.score).padStart(6, '0'), VIEW_W / 2, 348, 'bold 56px monospace', COLORS.gold, 'center', 22);
  text(ctx, `WAVE REACHED ${game.wave}   •   BEST ${String(game.best).padStart(6, '0')}`, VIEW_W / 2, 404, 'bold 16px monospace', COLORS.text, 'center');
  if (game.score >= game.best && game.score > 0) {
    text(ctx, '★ NEW BEST SCORE ★', VIEW_W / 2, 444, 'bold 18px monospace', COLORS.gold, 'center', 12);
  }
  text(ctx, '— PRESS R OR CLICK TO FLY AGAIN —', VIEW_W / 2, 516, 'bold 18px monospace', COLORS.text, 'center', 12);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5, 1, 15, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 10, 'bold 48px monospace', COLORS.text, 'center', 18);
  text(ctx, 'P to resume — R to restart', VIEW_W / 2, VIEW_H / 2 + 36, 'bold 15px monospace', COLORS.dim, 'center');
}

export { POWER_LABELS };
