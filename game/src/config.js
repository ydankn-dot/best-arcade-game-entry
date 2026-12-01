// NEON REEF — tuning constants and palette.
// One clear job: every number that shapes how the game feels lives here,
// so balance can be tuned without touching the simulation or the drawing.

export const ARENA = { width: 960, height: 600 };

// The HUD ribbon sits across the top; nothing swims above this line, so the
// score, lives and tide are never covered by the game itself.
export const PLAY_TOP = 64;

export const PALETTE = {
  deepTop: '#06222e',
  deepBottom: '#020d16',
  reefDark: '#0a2e3a',
  reefMid: '#0f4a52',
  coral: '#ff5d8f',
  coralSoft: '#ff8fb0',
  kelp: '#2ee6a8',
  kelpDark: '#0f7a58',
  glow: '#37e6ff',
  glowSoft: '#8ff4ff',
  gold: '#ffd166',
  danger: '#ff7a3d',
  ink: '#eafcff',
  dim: '#7fb8c4',
};

// The player: a little glow-fish called Lumen.
export const PLAYER = {
  radius: 14,
  accel: 2100, // px/s^2
  maxSpeed: 265, // px/s
  drag: 3.2, // per second
  fireInterval: 0.13, // seconds between bubbles
  bulletSpeed: 540,
  bulletRadius: 5,
  bulletLife: 0.85,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 1.15,
  dashInvuln: 0.28,
  hitInvuln: 1.6,
  lives: 3,
};

// Enemy kinds. Each one reads differently at a glance: shape, colour, motion.
export const ENEMIES = {
  drifter: {
    name: 'Drifter',
    radius: 17,
    hp: 1,
    speed: 52,
    score: 50,
    cores: 1,
    color: '#ff5d8f',
    spawnFromWave: 1,
  },
  darter: {
    name: 'Darter',
    radius: 14,
    hp: 1,
    speed: 74,
    chargeSpeed: 430,
    telegraphTime: 0.55,
    chargeCooldown: 1.9,
    score: 100,
    cores: 1,
    color: '#ff7a3d',
    spawnFromWave: 2,
  },
  spitter: {
    name: 'Spitter',
    radius: 19,
    hp: 2,
    speed: 58,
    holdRange: 225,
    fireInterval: 2.3,
    orbSpeed: 135,
    score: 150,
    cores: 2,
    color: '#b388ff',
    spawnFromWave: 3,
  },
};

// Glow-cores: what dead enemies drop. Grab them fast — they fade.
export const CORE = {
  radius: 8,
  life: 7, // seconds before a core winks out
  blinkFrom: 2, // seconds left when it starts blinking
  magnetRange: 78,
  magnetSpeed: 320,
  baseScore: 25,
  comboWindow: 4, // seconds; each core inside the window raises the combo
  comboMax: 8,
};

// A tide is one wave. The budget buys enemies; the mix shifts as tides rise.
export function tideBudget(tide) {
  return 4 + 2 * tide;
}
export function tideComposition(tide) {
  const list = [];
  const budget = tideBudget(tide);
  for (let i = 0; i < budget; i++) {
    if (tide >= 3 && i % 4 === 3) list.push('spitter');
    else if (tide >= 2 && i % 3 === 2) list.push('darter');
    else list.push('drifter');
  }
  return list;
}
// Enemies get faster as the tides rise, and spawn in quicker succession.
export function tideSpeedMul(tide) {
  return 1 + Math.min(0.6, 0.05 * (tide - 1));
}
export function tideSpawnInterval(tide) {
  return Math.max(0.28, 0.55 - tide * 0.02);
}
export function tideClearBonus(tide) {
  return 100 * tide;
}

// Juice: particles, shake and floating score text.
export const FX = {
  particleCap: 420,
  shakeOnHit: 9,
  shakeOnDeath: 5,
  shakeDecay: 26,
};

export const HUD = {
  scoreTop: 34,
  font: '700 26px "Trebuchet MS", Verdana, sans-serif',
  bigFont: '800 64px "Trebuchet MS", Verdana, sans-serif',
};
