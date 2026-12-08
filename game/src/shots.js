// Neon Comet Pinball — deterministic screenshot states.
// ?shot=start|play|ramp|end&seed=1 stages the real game at a fixed
// moment so every screenshot is a true render of the game's own
// code, reproducible run after run. In shot mode the clock is frozen:
// the ball never moves, the flashes never fade, the messages never
// expire, so the same URL always paints the same frame.
//
// Every shot shows the checklist at a glance: the table, the
// flippers, the ball, the bumpers and ramps, the drain and a score
// worth chasing.

import { newGameState } from './state.js';

export const SHOT_TIME = 1.5;

export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { name: shot, seed: Number(params.get('seed') || 1) };
}

export function applyShot(state, shot) {
  if (!shot) return false;
  state.started = true;
  state.frozen = true;
  state.time = SHOT_TIME;
  state.now = 12000; // fixed clock so message alphas are stable
  state.screen = 'play';
  state.phase = 'playing';
  state.highScore = 48200;

  switch (shot.name) {
    case 'start': {
      // Title card over the live table: the ball waiting in the
      // plunger lane, 3 balls, score 0.
      state.screen = 'title';
      state.phase = 'ready';
      state.score = 0;
      state.ballsLeft = 3;
      state.ballsPlayed = 1;
      state.ball.x = 968;
      state.ball.y = 648;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.trail = [];
      break;
    }
    case 'play': {
      // Mid-game: 12,450 points, 2x multiplier, N and E lit, the
      // ball bouncing off the top bumper with its trail behind it,
      // a bumper flashing.
      state.score = 12450;
      state.multiplier = 2;
      state.ballsLeft = 2;
      state.ballsPlayed = 2;
      state.letters = { N: true, E: true, O: false, N2: false };
      state.table.sensors.rollovers[0].lit = true;
      state.table.sensors.rollovers[1].lit = true;
      state.ball.x = 640;
      state.ball.y = 250;
      state.ball.vx = 120;
      state.ball.vy = 260;
      state.ball.trail = [];
      for (let i = 0; i < 12; i++) {
        state.ball.trail.push({ x: 640 - i * 8, y: 250 - i * 14 });
      }
      state.bumperFlash['bumper-top'] = 180;
      state.stats = { bumpers: 14, ramps: 1, targets: 2, spinners: 3, drains: 1 };
      state.events = [
        { label: 'BUMPER', points: 200, at: 12000 },
        { label: 'LETTER E', points: 300, at: 11900 },
        { label: 'SPINNER', points: 200, at: 11800 },
      ];
      break;
    }
    case 'ramp': {
      // The jackpot moment: 34,800 points, 3x multiplier, JACKPOT
      // lit on the COMET target, the ball high on the Nova Loop
      // with the ramp flashing, both loops already run once.
      state.score = 34800;
      state.multiplier = 3;
      state.ballsLeft = 1;
      state.ballsPlayed = 3;
      state.letters = { N: true, E: true, O: true, N2: false };
      state.table.sensors.rollovers[0].lit = true;
      state.table.sensors.rollovers[1].lit = true;
      state.table.sensors.rollovers[2].lit = true;
      state.jackpotLit = true;
      state.jackpotUntil = state.now + 12000;
      // One drop target already down.
      state.table.walls.find((w) => w.id === 'drop-2').active = false;
      state.ball.x = 880;
      state.ball.y = 260;
      state.ball.vx = -260;
      state.ball.vy = -320;
      state.ball.trail = [];
      for (let i = 0; i < 12; i++) {
        state.ball.trail.push({ x: 880 + i * 10, y: 260 + i * 16 });
      }
      state.rampFlash['ramp-right'] = 300;
      state.stats = { bumpers: 31, ramps: 4, targets: 5, spinners: 6, drains: 2 };
      state.events = [
        { label: 'NOVA LOOP', points: 1500, at: 12000 },
        { label: 'COMET COMBO', points: 6000, at: 11900 },
        { label: 'DROP TARGET', points: 750, at: 11800 },
      ];
      state.messages = [{
        text: 'COMET COMBO!',
        sub: 'Both loops in one run',
        until: state.now + 1500,
      }];
      break;
    }
    case 'end': {
      // Game over: a finished game at 48,200 — a new high score,
      // the table quiet behind the overlay.
      state.screen = 'gameover';
      state.phase = 'lost';
      state.score = 48200;
      state.highScore = 48200;
      state.multiplier = 3;
      state.ballsLeft = 0;
      state.ballsPlayed = 3;
      state.stats = { bumpers: 47, ramps: 6, targets: 8, spinners: 9, drains: 3 };
      state.ball.x = 640;
      state.ball.y = 700;
      state.ball.trail = [];
      break;
    }
    default:
      return false;
  }
  return true;
}

// A fresh state staged for a shot, for the playtest to reuse.
export function stateForShot(name, seed = 1) {
  const state = newGameState();
  applyShot(state, { name, seed });
  return state;
}
