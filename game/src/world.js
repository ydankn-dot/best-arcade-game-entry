// NEON REEF — the simulation.
// One clear job: everything that moves, collides and scores — the player,
// the three enemy kinds, bubbles, orbs, glow-cores, particles and tides.
// Drawing lives in render.js; this file only decides what happens.

import { ARENA, PLAY_TOP, PLAYER, ENEMIES, CORE, FX, tideComposition, tideClearBonus, tideSpeedMul, tideSpawnInterval } from './config.js';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function createWorld(random, audio) {
  const world = {
    time: 0,
    state: 'title', // title | playing | paused | over
    tide: 1,
    score: 0,
    best: 0,
    lives: PLAYER.lives,
    combo: 0,
    comboTimer: 0,
    coresCollected: 0,
    enemiesDown: 0,
    killsByKind: { drifter: 0, darter: 0, spitter: 0 },
    deathCause: '',
    shake: 0,
    banner: '',
    bannerTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    betweenTides: 0,
    player: null,
    enemies: [],
    bullets: [],
    orbs: [],
    cores: [],
    particles: [],
    texts: [],
    reef: null, // static scenery, seeded once
    bubbles: [], // ambient rising bubbles
  };

  // ---- scenery: corals, kelp and rocks, placed once per seed ----
  function buildReef() {
    const reef = { corals: [], kelp: [], rocks: [] };
    for (let i = 0; i < 9; i++) {
      reef.corals.push({
        x: random.range(30, ARENA.width - 30),
        y: ARENA.height - random.range(0, 26),
        r: random.range(16, 42),
        hue: random.pick(['#ff5d8f', '#ff8fb0', '#b388ff']),
        phase: random.range(0, TAU),
      });
    }
    for (let i = 0; i < 14; i++) {
      reef.kelp.push({
        x: random.range(10, ARENA.width - 10),
        y: ARENA.height,
        h: random.range(50, 150),
        sway: random.range(0.4, 1.1),
        phase: random.range(0, TAU),
      });
    }
    for (let i = 0; i < 7; i++) {
      reef.rocks.push({
        x: random.range(20, ARENA.width - 20),
        y: ARENA.height - random.range(0, 14),
        rx: random.range(18, 46),
        ry: random.range(8, 18),
      });
    }
    for (let i = 0; i < 26; i++) {
      world.bubbles.push({
        x: random.range(0, ARENA.width),
        y: random.range(0, ARENA.height),
        r: random.range(1.5, 5),
        speed: random.range(12, 42),
        wobble: random.range(0.5, 2),
        phase: random.range(0, TAU),
      });
    }
    return reef;
  }
  world.reef = buildReef();

  // Ambient background fish: decoration only, they never interact.
  world.ambient = [];
  for (let i = 0; i < 5; i++) {
    world.ambient.push({
      x: random.range(0, ARENA.width),
      y: random.range(90, ARENA.height - 120),
      size: random.range(7, 13),
      speed: random.range(12, 30) * (random.chance(0.5) ? 1 : -1),
      color: random.pick(['#2ee6a8', '#37e6ff', '#ff8fb0']),
      phase: random.range(0, TAU),
    });
  }

  function resetPlayer() {
    world.player = {
      x: ARENA.width / 2,
      y: ARENA.height / 2 + 60,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invuln: 0,
      alive: true,
      trail: 0,
    };
  }

  function startTide(tide) {
    world.tide = tide;
    world.spawnQueue = tideComposition(tide);
    world.spawnTimer = 0.4;
    world.betweenTides = 0;
    world.banner = `TIDE ${tide}`;
    world.bannerTimer = 1.6;
  }

  world.startGame = function startGame() {
    world.state = 'playing';
    world.playTime = 0;
    world.score = 0;
    world.lives = PLAYER.lives;
    world.combo = 0;
    world.comboTimer = 0;
    world.coresCollected = 0;
    world.enemiesDown = 0;
    world.killsByKind = { drifter: 0, darter: 0, spitter: 0 };
    world.deathCause = '';
    world.enemies = [];
    world.bullets = [];
    world.orbs = [];
    world.cores = [];
    world.particles = [];
    world.texts = [];
    world.shake = 0;
    resetPlayer();
    startTide(1);
    audio.startPad();
  };

  world.toTitle = function toTitle() {
    world.state = 'title';
    world.enemies = [];
    world.bullets = [];
    world.orbs = [];
    world.cores = [];
    world.particles = [];
    world.texts = [];
    resetPlayer();
  };

  // ---- spawning ----
  function edgeSpawnPoint() {
    const side = random.int(0, 3);
    const m = 30;
    if (side === 0) return { x: random.range(m, ARENA.width - m), y: PLAY_TOP + 4 };
    if (side === 1) return { x: random.range(m, ARENA.width - m), y: ARENA.height + 24 };
    if (side === 2) return { x: -24, y: random.range(PLAY_TOP + m, ARENA.height - m) };
    return { x: ARENA.width + 24, y: random.range(PLAY_TOP + m, ARENA.height - m) };
  }

  function spawnEnemy(kind) {
    const def = ENEMIES[kind];
    const at = edgeSpawnPoint();
    const enemy = {
      kind,
      x: at.x,
      y: at.y,
      vx: 0,
      vy: 0,
      hp: def.hp,
      radius: def.radius,
      // Later tides swim faster and spit sooner.
      speedMul: tideSpeedMul(world.tide),
      fireMul: 1 - Math.min(0.35, 0.03 * (world.tide - 1)),
      angle: random.range(0, TAU),
      wobble: random.range(0, TAU),
      wobbleSpeed: random.range(1.2, 2.4),
      state: 'enter',
      stateTimer: random.range(0.2, 0.8),
      fireTimer: random.range(1.2, 2.4),
      flash: 0,
    };
    world.enemies.push(enemy);
    burst(at.x, clamp(at.y, 10, ARENA.height - 10), def.color, 10, 90);
  }

  // ---- particles and floating text ----
  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      if (world.particles.length >= FX.particleCap) return;
      const a = random.range(0, TAU);
      const s = random.range(speed * 0.3, speed);
      world.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: random.range(0.3, 0.8),
        maxLife: 0.8,
        size: random.range(1.5, 4),
        color,
      });
    }
  }

  function addText(x, y, message, color, size = 15) {
    // Keep floating text inside the reef so it never clips at an edge.
    world.texts.push({ x: clamp(x, 80, ARENA.width - 80), y, message, color, size, life: 1.0 });
  }

  function addScore(points, x, y, label = '') {
    world.score += points;
    addText(x, y, `${label ? `${label} ` : ''}+${points}`, '#ffd166', label ? 17 : 15);
  }

  // ---- combat ----
  function fireBullet(player) {
    const angle = player.angle;
    world.bullets.push({
      x: player.x + Math.cos(angle) * (PLAYER.radius + 6),
      y: player.y + Math.sin(angle) * (PLAYER.radius + 6),
      vx: Math.cos(angle) * PLAYER.bulletSpeed,
      vy: Math.sin(angle) * PLAYER.bulletSpeed,
      life: PLAYER.bulletLife,
      radius: PLAYER.bulletRadius,
    });
    audio.shoot();
  }

  function dropCores(enemy) {
    const def = ENEMIES[enemy.kind];
    for (let i = 0; i < def.cores; i++) {
      const a = random.range(0, TAU);
      world.cores.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * random.range(20, 70),
        vy: Math.sin(a) * random.range(20, 70),
        life: CORE.life,
        radius: CORE.radius,
        phase: random.range(0, TAU),
      });
    }
  }

  function killEnemy(enemy, index) {
    const def = ENEMIES[enemy.kind];
    world.enemies.splice(index, 1);
    world.enemiesDown += 1;
    world.killsByKind[enemy.kind] += 1;
    addScore(def.score, enemy.x, enemy.y);
    burst(enemy.x, enemy.y, def.color, 18, 190);
    burst(enemy.x, enemy.y, '#ffffff', 6, 120);
    dropCores(enemy);
    audio.enemyDown();
  }

  function hurtPlayer(cause, x, y) {
    const player = world.player;
    if (!player.alive || player.invuln > 0 || player.dashTimer > 0) return;
    world.lives -= 1;
    world.combo = 0;
    world.comboTimer = 0;
    world.shake = Math.max(world.shake, FX.shakeOnHit);
    burst(player.x, player.y, '#ff5d5d', 26, 240);
    audio.hit();
    if (world.lives <= 0) {
      player.alive = false;
      world.deathCause = cause;
      world.state = 'over';
      if (world.score > world.best) world.best = world.score;
      audio.gameOver();
      addText(player.x, player.y - 30, cause, '#ff8f8f', 19);
    } else {
      player.invuln = PLAYER.hitInvuln;
      addText(player.x, player.y - 30, `${cause}!`, '#ff8f8f', 18);
      // Knock the player away from the blow.
      const a = angleTo(x, y, player.x, player.y);
      player.vx += Math.cos(a) * 340;
      player.vy += Math.sin(a) * 340;
    }
  }

  // ---- per-frame update ----
  function updatePlayer(dt, input) {
    const player = world.player;
    if (!player.alive) return;
    player.fireTimer -= dt;
    player.dashCooldown -= dt;
    player.invuln -= dt;
    player.trail -= dt;

    // Aim: the mouse when it has moved, else the nearest enemy, else travel.
    let aimX = player.x + Math.cos(player.angle) * 40;
    let aimY = player.y + Math.sin(player.angle) * 40;
    if (input.usingMouse) {
      aimX = input.aimX;
      aimY = input.aimY;
    } else {
      let nearest = null;
      let nearestD = Infinity;
      for (const e of world.enemies) {
        const d = dist2(player.x, player.y, e.x, e.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        aimX = nearest.x;
        aimY = nearest.y;
      }
    }
    player.angle = Math.atan2(aimY - player.y, aimX - player.x);

    // Dash: a short burst with a bubble trail, brief invulnerability.
    if (input.pressedDash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      player.invuln = Math.max(player.invuln, PLAYER.dashInvuln);
      audio.dash();
    }
    input.pressedDash = false;

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      const dir = input.moveX !== 0 || input.moveY !== 0
        ? Math.atan2(input.moveY, input.moveX)
        : player.angle;
      player.vx = Math.cos(dir) * PLAYER.dashSpeed;
      player.vy = Math.sin(dir) * PLAYER.dashSpeed;
      if (player.trail <= 0) {
        player.trail = 0.02;
        world.particles.push({
          x: player.x, y: player.y,
          vx: -player.vx * 0.08, vy: -player.vy * 0.08,
          life: 0.4, maxLife: 0.4, size: 5, color: '#37e6ff',
        });
      }
    } else {
      player.vx += input.moveX * PLAYER.accel * dt;
      player.vy += input.moveY * PLAYER.accel * dt;
      const drag = Math.max(0, 1 - PLAYER.drag * dt);
      player.vx *= drag;
      player.vy *= drag;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.maxSpeed) {
        player.vx = (player.vx / speed) * PLAYER.maxSpeed;
        player.vy = (player.vy / speed) * PLAYER.maxSpeed;
      }
    }

    player.x = clamp(player.x + player.vx * dt, PLAYER.radius, ARENA.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PLAY_TOP + PLAYER.radius, ARENA.height - PLAYER.radius);

    // Fire while the mouse (or Space-hold) says so; auto-fire at the
    // nearest enemy when the player never touched the mouse.
    const wantFire = input.firing || !input.usingMouse;
    if (wantFire && player.fireTimer <= 0 && world.enemies.length > 0) {
      player.fireTimer = PLAYER.fireInterval;
      fireBullet(player);
    }
  }

  function updateEnemies(dt) {
    const player = world.player;
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const enemy = world.enemies[i];
      const def = ENEMIES[enemy.kind];
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.wobble += enemy.wobbleSpeed * dt;

      if (enemy.kind === 'drifter') {
        const a = angleTo(enemy.x, enemy.y, player.x, player.y);
        const wob = Math.sin(enemy.wobble) * 0.9;
        enemy.vx = Math.cos(a + wob) * def.speed * enemy.speedMul;
        enemy.vy = Math.sin(a + wob) * def.speed * enemy.speedMul;
      } else if (enemy.kind === 'darter') {
        enemy.stateTimer -= dt;
        if (enemy.state === 'enter' && enemy.stateTimer <= 0) enemy.state = 'stalk';
        if (enemy.state === 'stalk') {
          const a = angleTo(enemy.x, enemy.y, player.x, player.y);
          enemy.vx = Math.cos(a) * def.speed * enemy.speedMul;
          enemy.vy = Math.sin(a) * def.speed * enemy.speedMul;
          if (enemy.stateTimer <= -def.chargeCooldown) {
            enemy.state = 'telegraph';
            enemy.stateTimer = def.telegraphTime;
            enemy.vx = 0;
            enemy.vy = 0;
          }
        } else if (enemy.state === 'telegraph') {
          enemy.angle = angleTo(enemy.x, enemy.y, player.x, player.y);
          if (enemy.stateTimer <= 0) {
            enemy.state = 'charge';
            enemy.stateTimer = 0.55;
            enemy.vx = Math.cos(enemy.angle) * def.chargeSpeed * enemy.speedMul;
            enemy.vy = Math.sin(enemy.angle) * def.chargeSpeed * enemy.speedMul;
          }
        } else if (enemy.state === 'charge') {
          if (enemy.stateTimer <= 0) {
            enemy.state = 'stalk';
            enemy.stateTimer = 0;
          }
        }
      } else if (enemy.kind === 'spitter') {
        const d = Math.hypot(player.x - enemy.x, player.y - enemy.y) || 1;
        const a = angleTo(enemy.x, enemy.y, player.x, player.y);
        const toward = d > def.holdRange + 30 ? 1 : d < def.holdRange - 30 ? -1 : 0;
        const strafe = Math.sin(enemy.wobble * 0.7) * 0.8;
        enemy.vx = Math.cos(a + Math.PI / 2) * strafe * def.speed * enemy.speedMul + Math.cos(a) * toward * def.speed * enemy.speedMul;
        enemy.vy = Math.sin(a + Math.PI / 2) * strafe * def.speed * enemy.speedMul + Math.sin(a) * toward * def.speed * enemy.speedMul;
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0 && player.alive && d < 520) {
          enemy.fireTimer = def.fireInterval * enemy.fireMul * random.range(0.9, 1.2);
          const fa = angleTo(enemy.x, enemy.y, player.x, player.y);
          world.orbs.push({
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(fa) * def.orbSpeed,
            vy: Math.sin(fa) * def.orbSpeed,
            life: 5,
            radius: 7,
          });
          burst(enemy.x, enemy.y, def.color, 4, 60);
        }
      }

      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      // Drifters and spitters stay in the reef, below the HUD ribbon;
      // darters may charge out and swim back.
      if (enemy.kind !== 'darter') {
        enemy.x = clamp(enemy.x, enemy.radius, ARENA.width - enemy.radius);
        enemy.y = clamp(enemy.y, PLAY_TOP + enemy.radius, ARENA.height - enemy.radius);
      } else {
        enemy.x = clamp(enemy.x, -60, ARENA.width + 60);
        enemy.y = clamp(enemy.y, PLAY_TOP - 40, ARENA.height + 60);
      }

      // Touching the player hurts — and the reason is always named.
      if (player.alive) {
        const rr = enemy.radius + PLAYER.radius - 2;
        if (dist2(enemy.x, enemy.y, player.x, player.y) < rr * rr) {
          hurtPlayer(`The ${def.name} got you`, enemy.x, enemy.y);
        }
      }
    }
  }

  function updateBullets(dt) {
    for (let i = world.bullets.length - 1; i >= 0; i--) {
      const b = world.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
        world.bullets.splice(i, 1);
        continue;
      }
      for (let j = world.enemies.length - 1; j >= 0; j--) {
        const enemy = world.enemies[j];
        const rr = enemy.radius + b.radius;
        if (dist2(b.x, b.y, enemy.x, enemy.y) < rr * rr) {
          world.bullets.splice(i, 1);
          enemy.hp -= 1;
          enemy.flash = 0.12;
          burst(b.x, b.y, '#8ff4ff', 5, 110);
          if (enemy.hp <= 0) killEnemy(enemy, j);
          break;
        }
      }
    }
  }

  function updateOrbs(dt) {
    const player = world.player;
    for (let i = world.orbs.length - 1; i >= 0; i--) {
      const orb = world.orbs[i];
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
      if (orb.life <= 0 || orb.x < -20 || orb.x > ARENA.width + 20 || orb.y < -20 || orb.y > ARENA.height + 20) {
        world.orbs.splice(i, 1);
        continue;
      }
      if (player.alive) {
        const rr = orb.radius + PLAYER.radius - 2;
        if (dist2(orb.x, orb.y, player.x, player.y) < rr * rr) {
          world.orbs.splice(i, 1);
          hurtPlayer('A venom orb got you', orb.x, orb.y);
        }
      }
    }
  }

  function updateCores(dt) {
    const player = world.player;
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
    for (let i = world.cores.length - 1; i >= 0; i--) {
      const core = world.cores[i];
      core.life -= dt;
      if (core.life <= 0) {
        world.cores.splice(i, 1);
        continue;
      }
      // Drift, then magnet in when the player swims close.
      core.x += core.vx * dt;
      core.y += core.vy * dt;
      core.vx *= Math.max(0, 1 - 2 * dt);
      core.vy *= Math.max(0, 1 - 2 * dt);
      if (player.alive) {
        const d = Math.hypot(player.x - core.x, player.y - core.y) || 1;
        if (d < CORE.magnetRange) {
          core.x += ((player.x - core.x) / d) * CORE.magnetSpeed * dt;
          core.y += ((player.y - core.y) / d) * CORE.magnetSpeed * dt;
        }
        const rr = core.radius + PLAYER.radius;
        if (d < rr) {
          world.cores.splice(i, 1);
          world.coresCollected += 1;
          // Risk pays: a core grabbed with an enemy breathing down your
          // neck scores double.
          let nearDanger = false;
          for (const e of world.enemies) {
            if (dist2(core.x, core.y, e.x, e.y) < 120 * 120) {
              nearDanger = true;
              break;
            }
          }
          world.combo = Math.min(CORE.comboMax, world.combo + 1);
          world.comboTimer = CORE.comboWindow;
          const points = CORE.baseScore * world.combo * (nearDanger ? 2 : 1);
          addScore(points, core.x, core.y, nearDanger ? 'DARING' : `COMBO x${world.combo}`);
          burst(core.x, core.y, '#37e6ff', 8, 130);
          audio.pop(world.combo);
        }
      }
    }
  }

  function updateFx(dt) {
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - 2.4 * dt);
      p.vy *= Math.max(0, 1 - 2.4 * dt);
      p.life -= dt;
      if (p.life <= 0) world.particles.splice(i, 1);
    }
    for (let i = world.texts.length - 1; i >= 0; i--) {
      const t = world.texts[i];
      t.y -= 34 * dt;
      t.life -= dt * 0.9;
      if (t.life <= 0) world.texts.splice(i, 1);
    }
    for (const b of world.bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(world.time * b.wobble + b.phase) * 12 * dt;
      if (b.y < -8) {
        b.y = ARENA.height + 8;
        b.x = random.range(0, ARENA.width);
      }
    }
    for (const fish of world.ambient) {
      fish.x += fish.speed * dt;
      fish.y += Math.sin(world.time * 0.8 + fish.phase) * 6 * dt;
      if (fish.speed > 0 && fish.x > ARENA.width + 30) fish.x = -30;
      if (fish.speed < 0 && fish.x < -30) fish.x = ARENA.width + 30;
    }
    world.shake = Math.max(0, world.shake - FX.shakeDecay * dt);
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  }

  function updateSpawning(dt) {
    if (world.spawnQueue.length > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        world.spawnTimer = tideSpawnInterval(world.tide);
        spawnEnemy(world.spawnQueue.shift());
      }
      return;
    }
    if (world.enemies.length === 0 && world.state === 'playing') {
      if (world.betweenTides <= 0) {
        const bonus = tideClearBonus(world.tide);
        addScore(bonus, ARENA.width / 2, ARENA.height / 2 - 40, 'TIDE CLEAR');
        audio.waveClear();
        world.betweenTides = 2.2;
        world.banner = `TIDE ${world.tide} CLEAR  +${bonus}`;
        world.bannerTimer = 2.0;
      }
      world.betweenTides -= dt;
      if (world.betweenTides <= 0) startTide(world.tide + 1);
    }
  }

  // One fixed step of simulation. Pure except for sound calls.
  world.update = function update(dt, input) {
    world.time += dt;
    if (world.state === 'playing') {
      world.playTime += dt;
      updatePlayer(dt, input);
      updateEnemies(dt);
      updateBullets(dt);
      updateOrbs(dt);
      updateCores(dt);
      updateSpawning(dt);
    }
    updateFx(dt);
  };

  // Used by the staged "end" screenshot: run the autopilot at full speed
  // until the reef claims the player, so the game-over screen shows a real
  // score earned by real play.
  world.fastForwardToGameOver = function fastForwardToGameOver(autopilot, input, maxSeconds) {
    const steps = Math.floor((maxSeconds || 240) * 60);
    for (let i = 0; i < steps; i++) {
      if (world.state === 'over') return true;
      autopilot(world, input);
      world.update(1 / 60, input);
    }
    return world.state === 'over';
  };

  resetPlayer();
  return world;
}
