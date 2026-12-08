// Neon Comet Pinball — entry point: the game loop, the wiring
// between input, state, sound and rendering, and the deterministic
// ?shot= staging. Exposes window.__neon for the automated playtest.

import { CANVAS_H, CANVAS_W } from './config.js';
import { attachInput } from './input.js';
import { render } from './render.js';
import { applyShot, parseShotQuery } from './shots.js';
import { launchBall, newGameState, startGame, update } from './state.js';
import { setMuted, sfx, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const state = newGameState();
let paused = false;
let lastFrame = performance.now();

// The shot query stages a frozen moment before the first frame.
const shot = parseShotQuery();
if (shot) {
  applyShot(state, shot);
}

function setFlipper(side, down) {
  if (state.screen !== 'play' || state.phase !== 'playing') {
    // Flippers still animate on the title screen's live table.
    if (state.screen === 'title') {
      const f = side === 'left' ? state.flipperLeft : state.flipperRight;
      f.pressed = down;
    }
    return;
  }
  const f = side === 'left' ? state.flipperLeft : state.flipperRight;
  if (down && !f.pressed) sfx.flipper();
  f.pressed = down;
}

function setPlungerHeld(held) {
  if (state.screen !== 'play') return;
  if (state.phase === 'ready') {
    if (!held && state.plungerHeld && state.plunger > 0.05) {
      sfx.launch();
      launchBall(state, state.plunger);
    }
    state.plungerHeld = held;
    if (!held) state.plunger = 0;
  } else {
    state.plungerHeld = false;
  }
}

function onPointerDown() {
  unlockAudio();
  if (state.screen === 'title') {
    startGame(state);
  }
}

function onKeyDown(key) {
  unlockAudio();
  if (key === 'Enter' || key === ' ') {
    if (state.screen === 'title') {
      startGame(state);
      return;
    }
  }
  if (key === 'p') {
    paused = !paused;
    return;
  }
  if (key === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (key === 'r') {
    if (state.screen === 'gameover' || state.screen === 'play') {
      startGame(state);
    }
    return;
  }
  if (key === ' ') {
    // Space on the title screen starts; in play it charges the plunger.
    if (state.screen === 'title') startGame(state);
  }
}

attachInput(canvas, {
  setFlipper,
  setPlungerHeld,
  setMouseSide: () => {},
  onPointerDown,
  onKeyDown,
});

// Keep the previous frame's scoring totals so the loop can play the
// right sound for each new event without the state knowing about audio.
let lastStats = { ...state.stats };
let lastScore = 0;
let lastPhase = state.phase;
let lastScreen = state.screen;

function playNewEventSounds() {
  if (state.stats.bumpers > lastStats.bumpers) sfx.bumper();
  if (state.stats.spinners > lastStats.spinners) sfx.spinner();
  if (state.stats.targets > lastStats.targets) sfx.target();
  if (state.stats.ramps > lastStats.ramps) sfx.ramp();
  if (state.stats.drains > lastStats.drains) {
    if (state.phase === 'ready') sfx.saved();
    else sfx.drain();
  }
  if (state.score > lastScore && state.messages.length > 0
    && /NEON COMPLETE|JACKPOT|COMBO|EXTRA BALL/.test(state.messages[0].text)) {
    sfx.fanfare();
  }
  if (state.screen === 'gameover' && lastScreen !== 'gameover') sfx.gameOver();
  lastStats = { ...state.stats };
  lastScore = state.score;
  lastPhase = state.phase;
  lastScreen = state.screen;
}

function frame(now) {
  const dtMs = Math.min(50, now - lastFrame);
  lastFrame = now;
  if (!paused && !state.frozen) {
    update(state, dtMs);
    playNewEventSounds();
  }
  render(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Test hook: the playtest drives and inspects the game through this.
window.__neon = {
  state,
  startGame: () => startGame(state),
  launchBall: (power) => launchBall(state, power),
  setFlipper,
  setPlungerHeld,
};
