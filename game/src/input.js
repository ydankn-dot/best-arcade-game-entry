// NEON REEF — keyboard and mouse.
// One clear job: turn raw DOM events into one tidy per-frame input state
// (move vector, aim point, firing, and edge-triggered actions).

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    firing: false,
    // Edge-triggered actions, consumed by the game loop once set.
    pressedStart: false,
    pressedRestart: false,
    pressedPause: false,
    pressedMute: false,
    pressedDash: false,
    usingMouse: false,
  };

  const MOVE_KEYS = {
    ArrowUp: [0, -1],
    KeyW: [0, -1],
    ArrowDown: [0, 1],
    KeyS: [0, 1],
    ArrowLeft: [-1, 0],
    KeyA: [-1, 0],
    ArrowRight: [1, 0],
    KeyD: [1, 0],
  };

  function recomputeMove() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    input.moveX = x;
    input.moveY = y;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (MOVE_KEYS[event.code]) event.preventDefault();
    if (event.code === 'Enter' || event.code === 'Space') {
      input.pressedStart = true;
      if (event.code === 'Space') {
        input.pressedDash = true;
        event.preventDefault();
      }
    }
    if (event.code === 'KeyR') input.pressedRestart = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pressedPause = true;
    if (event.code === 'KeyM') input.pressedMute = true;
    recomputeMove();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    recomputeMove();
  });

  function updateAim(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.aimX = (event.clientX - rect.left) * scaleX;
    input.aimY = (event.clientY - rect.top) * scaleY;
    input.usingMouse = true;
  }

  canvas.addEventListener('mousemove', updateAim);
  canvas.addEventListener('mousedown', (event) => {
    updateAim(event);
    if (event.button === 0) {
      input.firing = true;
      input.pressedStart = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.firing = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', () => {
    keys.clear();
    input.firing = false;
    recomputeMove();
  });

  // The autopilot (for staged screenshots) writes straight into this object.
  return input;
}
