// Neon Comet Pinball — keyboard and mouse input. Left flipper: Z,
// Left arrow or Shift-Left; right flipper: Slash, Right arrow or
// Shift-Right. Mouse: click the left / right half of the table for
// the flippers, click LAUNCH (or hold Space) for the plunger.
// Enter starts, R restarts, P pauses, M mutes.

export function attachInput(canvas, handlers) {
  const keys = new Set();

  function pressLeft(down) {
    handlers.setFlipper('left', down);
  }
  function pressRight(down) {
    handlers.setFlipper('right', down);
  }

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    handlers.onKeyDown(k, e);
    if (k === 'z' || k === 'ArrowLeft') pressLeft(true);
    if (k === '/' || k === 'ArrowRight') pressRight(true);
    if (k === ' ') handlers.setPlungerHeld(true);
  });

  window.addEventListener('keyup', (e) => {
    const k = keyName(e);
    keys.delete(k);
    if (k === 'z' || k === 'ArrowLeft') pressLeft(false);
    if (k === '/' || k === 'ArrowRight') pressRight(false);
    if (k === ' ') handlers.setPlungerHeld(false);
  });

  window.addEventListener('blur', () => {
    pressLeft(false);
    pressRight(false);
    handlers.setPlungerHeld(false);
    keys.clear();
  });

  function tableSide(clientX) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    return x < 640 ? 'left' : 'right';
  }

  canvas.addEventListener('mousedown', (e) => {
    handlers.onPointerDown(e);
    const side = tableSide(e.clientX);
    if (side === 'left') pressLeft(true);
    else pressRight(true);
    handlers.setMouseSide(side, true);
  });

  window.addEventListener('mouseup', () => {
    pressLeft(false);
    pressRight(false);
    handlers.setMouseSide(null, false);
  });

  // Touch: same as mouse, one finger per side.
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handlers.onPointerDown(e);
    for (const t of e.changedTouches) {
      const side = tableSide(t.clientX);
      if (side === 'left') pressLeft(true);
      else pressRight(true);
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    pressLeft(false);
    pressRight(false);
  }, { passive: false });
}
