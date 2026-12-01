// NEON REEF — the game loop and the screens around it.
// One clear job: own the canvas, run the fixed-step loop, switch between
// title / playing / paused / game-over, and stage the three screenshots
// (?shot=start|play|end) with a deterministic autopilot.

import { ARENA } from './config.js';
import { createWorld } from './world.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeRandom, seedFromUrl } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot'); // start | play | end — staging for screenshots
const seed = seedFromUrl();
const random = makeRandom(seed);
const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(random, audio);

// Best score survives a session in local storage; the game plays fine without it.
try {
  const saved = Number(window.localStorage.getItem('neon-reef-best'));
  if (Number.isFinite(saved) && saved > 0) world.best = saved;
} catch {
  // Storage unavailable (private mode, hosted sandbox): play on regardless.
}
function saveBest() {
  try {
    window.localStorage.setItem('neon-reef-best', String(world.best));
  } catch {
    // See above.
  }
}

// ---- autopilot: a steady but beatable diver, for staged screenshots ----
// It swims at the nearest glow-core, keeps a little distance from enemies,
// fires at the closest fish and dashes out of a tight spot. It plays well
// enough to look alive and badly enough that the reef eventually wins.
function autopilot(worldState, inputState) {
  const player = worldState.player;
  if (!player || !player.alive) return;
  let mx = 0;
  let my = 0;
  // Nearest core first; otherwise drift toward the middle and hunt.
  let target = null;
  let targetD = Infinity;
  for (const core of worldState.cores) {
    const d = (core.x - player.x) ** 2 + (core.y - player.y) ** 2;
    if (d < targetD) {
      targetD = d;
      target = core;
    }
  }
  if (!target && worldState.enemies.length > 0) {
    let nearestD = Infinity;
    for (const e of worldState.enemies) {
      const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
      if (d < nearestD) {
        nearestD = d;
        target = e;
      }
    }
  }
  if (target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    mx = dx / len;
    my = dy / len;
  }
  // Flee anything about to touch us.
  for (const e of worldState.enemies) {
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 110) {
      mx += (dx / d) * 1.6;
      my += (dy / d) * 1.6;
    }
  }
  // Dash when boxed in.
  let close = 0;
  for (const e of worldState.enemies) {
    if (Math.hypot(e.x - player.x, e.y - player.y) < 90) close++;
  }
  if (close >= 2 && player.dashCooldown <= 0) inputState.pressedDash = true;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    inputState.moveX = mx / len;
    inputState.moveY = my / len;
  } else {
    inputState.moveX = 0;
    inputState.moveY = 0;
  }
  inputState.usingMouse = false;
  inputState.firing = true;
}

// ---- state switching ----
function startPlaying() {
  audio.unlock();
  audio.startPad();
  world.startGame();
}

function togglePause() {
  if (world.state === 'playing') world.state = 'paused';
  else if (world.state === 'paused') world.state = 'playing';
}

// ---- the fixed-step loop ----
const STEP = 1 / 60;
let accumulator = 0;
let lastTime = 0;

function frame(timeMs) {
  requestAnimationFrame(frame);
  const now = timeMs / 1000;
  if (lastTime === 0) lastTime = now;
  let delta = now - lastTime;
  lastTime = now;
  if (delta > 0.25) delta = 0.25; // a tab that slept does not fast-forward the reef
  accumulator += delta;

  // Edge-triggered actions.
  if (input.pressedMute) {
    input.pressedMute = false;
    audio.toggleMute();
  }
  if (input.pressedPause) {
    input.pressedPause = false;
    togglePause();
  }
  if (input.pressedRestart) {
    input.pressedRestart = false;
    if (world.state === 'playing' || world.state === 'paused' || world.state === 'over') {
      saveBest();
      startPlaying();
    }
  }
  if (input.pressedStart) {
    input.pressedStart = false;
    if (world.state === 'title') {
      startPlaying();
    } else if (world.state === 'over') {
      saveBest();
      startPlaying();
    }
  }

  if (shot === 'play' || shot === 'end') autopilot(world, input);

  while (accumulator >= STEP) {
    world.update(STEP, input);
    accumulator -= STEP;
  }
  if (world.state === 'over') saveBest();
  drawWorld(ctx, world);
}

// ---- staged screenshots ----
// ?shot=start shows the title over the live reef.
// ?shot=play starts a seeded game under the autopilot and plays it live.
// ?shot=end fast-forwards a seeded autopilot game to its real game over.
if (shot === 'play') {
  world.startGame();
} else if (shot === 'end') {
  world.startGame();
  const reached = world.fastForwardToGameOver(autopilot, input, 240);
  if (!reached) {
    // A stubbornly lucky pilot: the swarm closes in and finishes the run.
    world.lives = 1;
    world.player.invuln = 0;
    for (let i = 0; i < 6; i++) {
      world.enemies.push({
        kind: 'darter',
        x: world.player.x + (i % 2 === 0 ? -140 : 140),
        y: world.player.y - 120 + i * 40,
        vx: 0, vy: 0, hp: 1, radius: 14,
        angle: 0, wobble: 0, wobbleSpeed: 1.5,
        state: 'charge', stateTimer: 0.5, fireTimer: 0, flash: 0,
      });
    }
    world.fastForwardToGameOver(autopilot, input, 30);
  }
  input.firing = false;
  input.moveX = 0;
  input.moveY = 0;
}

requestAnimationFrame(frame);

// A hook for the screenshot tooling (and for curious players): the live state.
window.__neonReef = { world, seed, shot };
