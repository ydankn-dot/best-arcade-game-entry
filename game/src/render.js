// NEON REEF — drawing.
// One clear job: everything the player sees — the reef, the fish, the
// enemies, the particles and every screen (title, HUD, pause, game over).
// It reads the world and never changes it.

import { ARENA, PALETTE, PLAYER, HUD } from './config.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  grad.addColorStop(0, PALETTE.deepTop);
  grad.addColorStop(1, PALETTE.deepBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // God rays from the surface.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#9ff3ff';
  for (let i = 0; i < 4; i++) {
    const x = 120 + i * 230 + Math.sin(world.time * 0.12 + i * 1.7) * 26;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 70, 0);
    ctx.lineTo(x + 190, ARENA.height);
    ctx.lineTo(x + 60, ARENA.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Ambient bubbles.
  ctx.save();
  for (const b of world.bubbles) {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#8ff4ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Ambient fish drift through the mid-water, faint and far away.
  ctx.save();
  ctx.globalAlpha = 0.22;
  for (const fish of world.ambient) {
    const angle = fish.speed > 0 ? 0 : Math.PI;
    ctx.fillStyle = fish.color;
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, fish.size, fish.size * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-fish.size * 0.7, 0);
    ctx.lineTo(-fish.size * 1.4, -fish.size * 0.55);
    ctx.lineTo(-fish.size * 1.4, fish.size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Reef floor: rocks, corals, swaying kelp.
  const reef = world.reef;
  ctx.save();
  for (const rock of reef.rocks) {
    ctx.fillStyle = PALETTE.reefDark;
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y, rock.rx, rock.ry, 0, Math.PI, TAU);
    ctx.fill();
  }
  for (const coral of reef.corals) {
    const pulse = 1 + Math.sin(world.time * 1.4 + coral.phase) * 0.08;
    ctx.fillStyle = coral.hue;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(coral.x, coral.y, coral.r * pulse, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(coral.x, coral.y - coral.r * 0.35, coral.r * 0.45 * pulse, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const kelp of reef.kelp) {
    const sway = Math.sin(world.time * kelp.sway + kelp.phase) * 14;
    ctx.strokeStyle = PALETTE.kelpDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kelp.x, kelp.y);
    ctx.quadraticCurveTo(kelp.x + sway * 0.4, kelp.y - kelp.h * 0.55, kelp.x + sway, kelp.y - kelp.h);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.kelp;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kelp.x, kelp.y);
    ctx.quadraticCurveTo(kelp.x + sway * 0.4, kelp.y - kelp.h * 0.55, kelp.x + sway, kelp.y - kelp.h);
    ctx.stroke();
  }
  ctx.restore();

  // Vignette: the eye stays on the middle of the reef.
  const vig = ctx.createRadialGradient(
    ARENA.width / 2, ARENA.height / 2, ARENA.height * 0.42,
    ARENA.width / 2, ARENA.height / 2, ARENA.height * 0.95,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
}

function drawFish(ctx, x, y, angle, radius, bodyColor, glowColor, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  // Tail.
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.55, 0);
  ctx.lineTo(-radius * 1.25, -radius * 0.62);
  ctx.lineTo(-radius * 1.25, radius * 0.62);
  ctx.closePath();
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.68, 0, 0, TAU);
  ctx.fill();
  // Belly light.
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(radius * 0.15, radius * 0.28, radius * 0.55, radius * 0.3, 0, 0, TAU);
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#06222e';
  ctx.beginPath();
  ctx.arc(radius * 0.45, -radius * 0.2, radius * 0.16, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(radius * 0.5, -radius * 0.26, radius * 0.06, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDrifter(ctx, enemy) {
  const pulse = 1 + Math.sin(enemy.wobble * 2) * 0.1;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.shadowColor = '#ff5d8f';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ff5d8f';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * pulse, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Tentacles.
  ctx.strokeStyle = '#ff8fb0';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    const wave = Math.sin(enemy.wobble * 2 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(i * 6, enemy.radius * 0.55);
    ctx.quadraticCurveTo(i * 6 + wave, enemy.radius * 1.1, i * 6 - wave, enemy.radius * 1.45);
    ctx.stroke();
  }
  // Eyes.
  ctx.fillStyle = '#2b0a18';
  ctx.beginPath();
  ctx.arc(-6, -4, 2.6, 0, TAU);
  ctx.arc(6, -4, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDarter(ctx, enemy) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.angle);
  const telegraph = enemy.state === 'telegraph';
  if (telegraph && Math.floor(enemy.stateTimer * 14) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }
  ctx.shadowColor = '#ff7a3d';
  ctx.shadowBlur = telegraph ? 26 : 14;
  ctx.fillStyle = '#ff7a3d';
  // Arrow body.
  ctx.beginPath();
  ctx.moveTo(enemy.radius * 1.4, 0);
  ctx.lineTo(-enemy.radius * 0.7, -enemy.radius * 0.85);
  ctx.lineTo(-enemy.radius * 0.3, 0);
  ctx.lineTo(-enemy.radius * 0.7, enemy.radius * 0.85);
  ctx.closePath();
  ctx.fill();
  // Fin stripe.
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(enemy.radius * 0.9, 0);
  ctx.lineTo(-enemy.radius * 0.2, -enemy.radius * 0.3);
  ctx.lineTo(-enemy.radius * 0.2, enemy.radius * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (telegraph) {
    // A thin warning line shows exactly where the charge is going.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ff7a3d';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(enemy.angle) * 260, enemy.y + Math.sin(enemy.angle) * 260);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSpitter(ctx, enemy) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.shadowColor = '#b388ff';
  ctx.shadowBlur = 16;
  // Spikes.
  ctx.strokeStyle = '#b388ff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + enemy.wobble * 0.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * enemy.radius * 0.7, Math.sin(a) * enemy.radius * 0.7);
    ctx.lineTo(Math.cos(a) * enemy.radius * 1.35, Math.sin(a) * enemy.radius * 1.35);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = '#7c5cff';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.85, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e6dcff';
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b0a18';
  ctx.beginPath();
  ctx.arc(-4, -3, 2.4, 0, TAU);
  ctx.arc(5, -3, 2.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, enemy) {
  if (enemy.flash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius + 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (enemy.kind === 'drifter') drawDrifter(ctx, enemy);
  else if (enemy.kind === 'darter') drawDarter(ctx, enemy);
  else drawSpitter(ctx, enemy);
}

function drawCore(ctx, core, time) {
  const blink = core.life < 2 && Math.floor(core.life * 8) % 2 === 0;
  if (blink) return;
  const pulse = 1 + Math.sin(time * 5 + core.phase) * 0.15;
  ctx.save();
  ctx.translate(core.x, core.y);
  ctx.rotate(Math.PI / 4 + Math.sin(time * 2 + core.phase) * 0.2);
  ctx.shadowColor = PALETTE.glow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.glow;
  const r = core.radius * pulse;
  ctx.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafcff';
  ctx.fillRect(-r * 0.32, -r * 0.32, r * 0.64, r * 0.64);
  ctx.restore();
}

function drawHud(ctx, world) {
  const pad = 16;
  ctx.save();
  ctx.textBaseline = 'top';

  // Top bar: a dark ribbon so the score reads on any background.
  ctx.fillStyle = 'rgba(2, 13, 22, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, 52);

  // Lives, top-left, as little glow-fish.
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', pad, 6);
  for (let i = 0; i < PLAYER.lives; i++) {
    const x = pad + 58 + i * 26;
    const y = 34;
    if (i < world.lives) {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = PALETTE.glow;
      ctx.shadowBlur = 8;
      ctx.fillStyle = PALETTE.glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 6, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-13, -5);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(127,184,196,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 6, 0, 0, TAU);
      ctx.stroke();
    }
  }

  // Score, top-centre: number above its label, never on top of it.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = HUD.font;
  ctx.shadowColor = PALETTE.glow;
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(6, '0'), ARENA.width / 2, 4);
  ctx.shadowBlur = 0;
  ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SCORE', ARENA.width / 2, 34);

  // Combo meter below the ribbon, under the score.
  if (world.combo > 1) {
    const w = 110;
    const x = ARENA.width / 2 - w / 2;
    const y = 58;
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    roundRect(ctx, x, y, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, x, y, w * (world.comboTimer / 4), 5, 2.5);
    ctx.fill();
    ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`COMBO x${world.combo}`, ARENA.width / 2, 66);
  }

  // Tide, top-right: number above its label.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = HUD.font;
  ctx.fillText(String(world.tide), ARENA.width - pad, 4);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('TIDE', ARENA.width - pad, 34);

  // Dash readiness, bottom-left.
  const player = world.player;
  if (player && player.alive) {
    const ready = player.dashCooldown <= 0;
    ctx.textAlign = 'left';
    ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = ready ? PALETTE.glow : PALETTE.dim;
    ctx.fillText(ready ? 'DASH READY  [SPACE]' : 'DASH …', pad, ARENA.height - 24);
  }

  // First-tide hint, bottom-centre.
  if (world.tide === 1 && world.state === 'playing' && world.playTime < 14) {
    ctx.textAlign = 'center';
    ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = 'rgba(234,252,255,0.75)';
    ctx.fillText('WASD swim  ·  MOUSE aim  ·  HOLD CLICK to fire  ·  SPACE dash', ARENA.width / 2, ARENA.height - 24);
  }

  // Tide banner.
  if (world.bannerTimer > 0) {
    const alpha = Math.min(1, world.bannerTimer);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = '800 40px "Trebuchet MS", Verdana, sans-serif';
    ctx.shadowColor = PALETTE.glow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(world.banner, ARENA.width / 2, ARENA.height / 2 - 110);
    ctx.restore();
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  // A few reef fish drift behind the title so the reef feels alive.
  const demo = [
    { x: 180, y: 300, r: 16, c: '#ff5d8f', dir: 1 },
    { x: 760, y: 250, r: 13, c: '#ff7a3d', dir: -1 },
    { x: 690, y: 420, r: 18, c: '#b388ff', dir: 1 },
  ];
  for (const d of demo) {
    const bob = Math.sin(world.time * 1.2 + d.x) * 8;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(d.x, d.y + bob);
    ctx.rotate(d.dir > 0 ? 0 : Math.PI);
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, d.r, d.r * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-d.r * 0.7, 0);
    ctx.lineTo(-d.r * 1.4, -d.r * 0.6);
    ctx.lineTo(-d.r * 1.4, d.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2, 13, 22, 0.6)';
  roundRect(ctx, ARENA.width / 2 - 330, 96, 660, 330, 18);
  ctx.fill();

  ctx.font = '800 72px "Trebuchet MS", Verdana, sans-serif';
  const grad = ctx.createLinearGradient(0, 130, 0, 210);
  grad.addColorStop(0, '#8ff4ff');
  grad.addColorStop(0.55, '#37e6ff');
  grad.addColorStop(1, '#2ee6a8');
  ctx.fillStyle = grad;
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 26;
  ctx.fillText('NEON REEF', ARENA.width / 2, 118);
  ctx.shadowBlur = 0;

  ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('A glow-fish arcade harvest', ARENA.width / 2, 196);

  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Blast the rogue spinefish. Catch their glow-cores before they fade.', ARENA.width / 2, 240);
  ctx.fillText('Chain cores for combos — a core grabbed in danger scores double.', ARENA.width / 2, 266);

  ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('WASD / ARROWS swim      MOUSE aim      HOLD CLICK fire      SPACE dash', ARENA.width / 2, 306);
  ctx.fillText('P pause      M mute      R restart', ARENA.width / 2, 330);

  const blink = Math.floor(world.time * 2.4) % 2 === 0;
  if (blink) {
    ctx.font = '800 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('CLICK OR PRESS ENTER TO DIVE', ARENA.width / 2, 372);
  }

  if (world.best > 0) {
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`BEST  ${world.best}`, ARENA.width / 2, 404);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 8, 14, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#160409';
  roundRect(ctx, ARENA.width / 2 - 300, 92, 600, 380, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,93,143,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '800 54px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ff5d8f';
  ctx.shadowColor = '#ff5d8f';
  ctx.shadowBlur = 20;
  ctx.fillText('GAME OVER', ARENA.width / 2, 118);
  ctx.shadowBlur = 0;

  ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffb3c8';
  ctx.fillText(world.deathCause || 'The reef claims another diver', ARENA.width / 2, 178);

  ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 206);
  ctx.font = '800 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 16;
  ctx.fillText(String(world.score), ARENA.width / 2, 272);
  ctx.shadowBlur = 0;

  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  const stats = `TIDE ${world.tide}   ·   CORES ${world.coresCollected}   ·   FISH DOWN ${world.enemiesDown}   ·   BEST ${world.best}`;
  ctx.fillText(stats, ARENA.width / 2, 336);

  const blink = Math.floor(world.time * 2.4) % 2 === 0;
  if (blink) {
    ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('PRESS R TO DIVE AGAIN', ARENA.width / 2, 396);
  }
  ctx.restore();
}

function drawPaused(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 8, 14, 0.6)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.font = '800 48px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 30);
  ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('P to resume  ·  R to restart', ARENA.width / 2, ARENA.height / 2 + 24);
  ctx.restore();
}

export function drawWorld(ctx, world) {
  ctx.save();
  if (world.shake > 0.3) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, world);

  for (const core of world.cores) drawCore(ctx, core, world.time);

  // Enemy orbs (venom) under the enemies.
  for (const orb of world.orbs) {
    ctx.save();
    ctx.shadowColor = '#b388ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#c9a6ff';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  for (const enemy of world.enemies) drawEnemy(ctx, enemy);

  // Player bubbles.
  for (const b of world.bullets) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#8ff4ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(234,252,255,0.85)';
    ctx.beginPath();
    ctx.arc(b.x - 1.5, b.y - 1.5, 1.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const player = world.player;
  if (player && player.alive && world.state !== 'title') {
    drawFish(ctx, player.x, player.y, player.angle, PLAYER.radius, '#37e6ff', '#37e6ff', Math.max(0, player.invuln));
  }

  // Particles.
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Floating score text.
  ctx.save();
  ctx.textAlign = 'center';
  for (const t of world.texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.font = `700 ${t.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.fillStyle = t.color;
    ctx.fillText(t.message, t.x, t.y);
  }
  ctx.restore();

  ctx.restore();

  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'playing' || world.state === 'paused' || world.state === 'over') drawHud(ctx, world);
  if (world.state === 'paused') drawPaused(ctx, world);
  if (world.state === 'over') drawGameOver(ctx, world);
}
