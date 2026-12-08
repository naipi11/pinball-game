// Neon Comet Pinball — game state and scoring rules: balls, the
// multiplier, the NEON letters, the jackpot, ramp combos, the skill
// shot, ball save and the extra ball. Physics lives in physics.js;
// this file only decides what a hit is worth.

import {
  BALLS_PER_GAME,
  BALL_SAVE_MS,
  BUMPER_KICK,
  BUMPER_POINTS,
  CENTRE_TARGET_POINTS,
  DROP_BANK_BONUS,
  DROP_TARGET_POINTS,
  EXTRA_BALL_AT,
  JACKPOT_POINTS,
  JACKPOT_WINDOW_MS,
  LANE,
  MAX_MULTIPLIER,
  NEON_COMPLETE_POINTS,
  RAMP_COMBO_POINTS,
  RAMP_COMBO_WINDOW_MS,
  ROLLOVER_POINTS,
  SKILL_SHOT_POINTS,
  SLINGSHOT_KICK,
  SLINGSHOT_POINTS,
  SPINNER_POINTS,
} from './config.js';
import {
  collideCircle,
  collideFlipper,
  collideSegment,
  makeBall,
  makeFlipper,
  stepBall,
  stepFlipper,
} from './physics.js';
import { buildTable, plungerBallPosition } from './table.js';

const STEP = 1 / 120; // fixed physics step

export function newGameState() {
  const table = buildTable();
  const state = {
    screen: 'title', // 'title' | 'play' | 'gameover'
    phase: 'ready', // 'ready' (in the lane) | 'playing' | 'lost'
    score: 0,
    highScore: 0,
    multiplier: 1,
    ballsLeft: BALLS_PER_GAME,
    ballsPlayed: 0,
    extraBallAwarded: false,
    letters: { N: false, E: false, O: false, N2: false },
    jackpotLit: false,
    jackpotUntil: 0,
    bankResetAt: 0,
    lastRampId: null,
    lastRampAt: 0,
    skillShotArmed: false,
    launchedAt: 0,
    ballSaveUntil: 0,
    slingCooldownUntil: 0, // slingshots recharge briefly after a kick
    phaseTimer: 0,
    time: 0, // seconds since the game started (frozen in shot mode)
    frozen: false,
    muted: false,
    plunger: 0, // 0..1 charge while Space is held
    plungerHeld: false,
    ball: makeBall(968, 648),
    flipperLeft: makeFlipper('left'),
    flipperRight: makeFlipper('right'),
    table,
    bumperFlash: {}, // bumper id -> ms left of its flash
    rampFlash: {}, // ramp id -> ms left of its flash
    messages: [], // floating centre texts { text, sub, until }
    events: [], // recent scoring log for the side panel
    stats: { bumpers: 0, ramps: 0, targets: 0, spinners: 0, drains: 0 },
    now: 0, // ms clock, advanced by update() (frozen in shot mode)
  };
  for (const b of table.circles) {
    if (b.kind === 'bumper') state.bumperFlash[b.id] = 0;
  }
  for (const r of state.table.sensors.rampMouths) state.rampFlash[r.id] = 0;
  return state;
}

function addScore(state, base, label) {
  const gained = base * state.multiplier;
  state.score += gained;
  state.events.unshift({ label, points: gained, at: state.now });
  if (state.events.length > 6) state.events.pop();
  if (!state.extraBallAwarded && state.score >= EXTRA_BALL_AT) {
    state.extraBallAwarded = true;
    state.ballsLeft += 1;
    showMessage(state, 'EXTRA BALL!', '50,000 points — one more ball', 2200);
  }
  return gained;
}

function showMessage(state, text, sub, ms) {
  state.messages = [{ text, sub: sub ?? '', until: state.now + (ms ?? 1600) }];
}

// ---- game flow ------------------------------------------------------

export function startGame(state) {
  Object.assign(state, newGameState(), { highScore: state.highScore });
  state.screen = 'play';
  state.phase = 'ready';
  state.ballsPlayed = 1;
  state.ball = makeBall(968, 648);
  showMessage(state, 'BALL 1', 'Hold SPACE to charge — release to launch', 2400);
}

export function launchBall(state, power) {
  if (state.screen !== 'play' || state.phase !== 'ready') return;
  const p = Math.max(0.15, Math.min(1, power));
  state.ball.vy = -(620 + 1250 * p);
  state.ball.vx = 0;
  state.phase = 'playing';
  state.launchedAt = state.now;
  state.ballSaveUntil = state.now + BALL_SAVE_MS;
  state.skillShotArmed = true;
  state.plunger = 0;
}

function serveNextBall(state) {
  state.ballsLeft -= 1;
  if (state.ballsLeft <= 0) {
    state.screen = 'gameover';
    state.phase = 'lost';
    if (state.score > state.highScore) state.highScore = state.score;
    return;
  }
  state.ballsPlayed += 1;
  state.phase = 'ready';
  state.ball = makeBall(968, 648);
  state.multiplier = 1;
  resetLetters(state);
  showMessage(state, `BALL ${state.ballsPlayed}`, 'Hold SPACE to launch', 2000);
}

function drainBall(state) {
  state.stats.drains += 1;
  if (state.now < state.ballSaveUntil) {
    state.ball = makeBall(968, 648);
    state.phase = 'ready';
    state.skillShotArmed = false;
    showMessage(state, 'BALL SAVED', 'The comet pulls it back — launch again', 2000);
    return;
  }
  showMessage(state, 'DRAIN', '', 1200);
  state.phase = 'lost';
  state.phaseTimer = 0;
}

function resetLetters(state) {
  state.letters = { N: false, E: false, O: false, N2: false };
  for (const r of state.table.sensors.rollovers) r.lit = false;
}

function completeNeon(state) {
  state.multiplier = Math.min(MAX_MULTIPLIER, state.multiplier + 1);
  addScore(state, NEON_COMPLETE_POINTS, 'NEON COMPLETE');
  showMessage(state, 'NEON COMPLETE!', `Multiplier now ${state.multiplier}x`, 2200);
  resetLetters(state);
}

// ---- scoring hits ---------------------------------------------------

function onBumperHit(state, circle) {
  state.stats.bumpers += 1;
  state.bumperFlash[circle.id] = 180;
  addScore(state, BUMPER_POINTS, 'BUMPER');
  state.skillShotArmed = false;
}

function onCentreTargetHit(state) {
  if (state.jackpotLit && state.now < state.jackpotUntil) {
    addScore(state, JACKPOT_POINTS, 'JACKPOT');
    showMessage(state, 'JACKPOT!', `+${(JACKPOT_POINTS * state.multiplier).toLocaleString('en-US')}`, 2400);
    state.jackpotLit = false;
  } else {
    addScore(state, CENTRE_TARGET_POINTS, 'COMET TARGET');
  }
  state.skillShotArmed = false;
}

function onDropTargetHit(state, seg) {
  if (!seg.active) return;
  seg.active = false; // the target drops
  state.stats.targets += 1;
  addScore(state, DROP_TARGET_POINTS, 'DROP TARGET');
  state.skillShotArmed = false;
  const bank = state.table.walls.filter((w) => w.kind === 'target');
  if (bank.every((w) => !w.active)) {
    addScore(state, DROP_BANK_BONUS, 'BANK CLEAR');
    state.jackpotLit = true;
    state.jackpotUntil = state.now + JACKPOT_WINDOW_MS;
    showMessage(state, 'JACKPOT LIT!', 'Hit the COMET target for 5,000', 2400);
    // The bank pops back up after a beat so the targets stay in play.
    state.bankResetAt = state.now + 1500;
  }
}

function onSlingshotHit(state, seg) {
  addScore(state, SLINGSHOT_POINTS, 'SLINGSHOT');
}

function onRollover(state, roll) {
  const key = roll.id === 'roll-n2' ? 'N2' : roll.letter;
  if (state.letters[key]) return;
  state.letters[key] = true;
  roll.lit = true;
  addScore(state, ROLLOVER_POINTS, `LETTER ${roll.letter}`);
  if (state.letters.N && state.letters.E && state.letters.O && state.letters.N2) {
    completeNeon(state);
  }
}

function onRampMouth(state, mouth) {
  if (state.now < mouth.cooldown) return;
  if (state.ball.vy > -150) return; // must be travelling up, fast
  mouth.cooldown = state.now + 1200;
  state.stats.ramps += 1;
  state.rampFlash[mouth.id] = 300;
  addScore(state, mouth.points, mouth.id === 'ramp-left' ? 'COMET LOOP' : 'NOVA LOOP');
  if (state.lastRampId && state.lastRampId !== mouth.id
    && state.now - state.lastRampAt < RAMP_COMBO_WINDOW_MS) {
    addScore(state, RAMP_COMBO_POINTS, 'COMET COMBO');
    showMessage(state, 'COMET COMBO!', 'Both loops in one run', 2200);
    state.lastRampId = null;
  } else {
    state.lastRampId = mouth.id;
    state.lastRampAt = state.now;
  }
  state.skillShotArmed = false;
}

function onSpinnerPass(state) {
  const s = state.table.sensors.spinner;
  if (state.now < s.cooldown) return;
  s.cooldown = state.now + 350;
  s.spin = 14; // rad/s spin-up
  state.stats.spinners += 1;
  addScore(state, SPINNER_POINTS, 'SPINNER');
}

function onSkillShot(state) {
  if (!state.skillShotArmed) return;
  state.skillShotArmed = false;
  addScore(state, SKILL_SHOT_POINTS, 'SKILL SHOT');
  showMessage(state, 'SKILL SHOT!', `+${(SKILL_SHOT_POINTS * state.multiplier).toLocaleString('en-US')}`, 2000);
}

// ---- per-frame update -------------------------------------------------

function updateSensors(state) {
  const ball = state.ball;
  const sensors = state.table.sensors;

  for (const roll of sensors.rollovers) {
    const d = Math.hypot(ball.x - roll.x, ball.y - roll.y);
    if (d < roll.r + ball.r) {
      if (roll.armed) {
        roll.armed = false;
        onRollover(state, roll);
      }
    } else if (d > roll.r + ball.r + 30) {
      roll.armed = true;
    }
  }

  const sk = sensors.skillShot;
  if (Math.hypot(ball.x - sk.x, ball.y - sk.y) < sk.r + ball.r) {
    onSkillShot(state);
  }

  for (const mouth of sensors.rampMouths) {
    if (Math.hypot(ball.x - mouth.x, ball.y - mouth.y) < mouth.r + ball.r) {
      onRampMouth(state, mouth);
    }
  }

  // Spinner: the ball crossing the spinner bar, moving sideways.
  const s = sensors.spinner;
  const dx = ball.x - s.x;
  const dy = ball.y - s.y;
  if (Math.abs(dx) < 34 && Math.abs(dy) < 30 && Math.abs(ball.vx) > 60) {
    onSpinnerPass(state);
  }
  s.angle += s.spin * STEP;
  s.spin *= 0.985;
  if (Math.abs(s.spin) < 0.2) s.spin = 0;
}

function updatePhysics(state, dtMs) {
  const ball = state.ball;

  // Plunger: while the ball waits in the lane, Space charges it.
  if (state.phase === 'ready') {
    if (state.plungerHeld) {
      state.plunger = Math.min(1, state.plunger + (dtMs / 1000) * 1.1);
    }
    ball.x = 968;
    ball.y = 648 - state.plunger * 14;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  if (state.phase !== 'playing') return;

  for (let i = 0; i < 2; i++) {
    stepBall(ball, STEP / 2);
    for (const seg of state.table.walls) {
      const hit = collideSegment(ball, seg);
      if (!hit) continue;
      if (seg.kind === 'sling') {
        // Slingshots throw the ball back toward the centre, but they
        // recharge briefly after a kick so a rattling ball cannot
        // farm them.
        if (state.now >= state.slingCooldownUntil) {
          state.slingCooldownUntil = state.now + 150;
          const dir = ball.x < 640 ? 1 : -1;
          ball.vx += dir * SLINGSHOT_KICK;
          ball.vy -= 160;
          onSlingshotHit(state, seg);
        }
      } else if (seg.kind === 'target') {
        onDropTargetHit(state, seg);
      }
    }
    for (const circle of state.table.circles) {
      const kick = circle.kind === 'bumper' ? BUMPER_KICK : 0;
      const hit = collideCircle(ball, circle, kick);
      if (!hit) continue;
      if (circle.kind === 'bumper') onBumperHit(state, circle);
      else if (circle.kind === 'centre') onCentreTargetHit(state);
    }
    collideFlipper(ball, state.flipperLeft);
    collideFlipper(ball, state.flipperRight);
  }

  stepFlipper(state.flipperLeft, STEP);
  stepFlipper(state.flipperRight, STEP);

  updateSensors(state);

  // Drain: the ball fell past the flippers.
  if (ball.y > 712) {
    drainBall(state);
    return;
  }

  // The ball fell back into the plunger lane and came to rest there:
  // let the player launch it again instead of leaving it stuck.
  if (ball.x > LANE.inner + 4 && ball.y > 590 && Math.hypot(ball.vx, ball.vy) < 40) {
    state.phase = 'ready';
    state.ball = makeBall(968, 648);
    state.skillShotArmed = false;
  }
}

export function update(state, dtMs) {
  if (state.frozen) return;
  state.now += dtMs;
  state.time += dtMs / 1000;
  if (state.screen !== 'play') return;

  for (const id of Object.keys(state.bumperFlash)) {
    state.bumperFlash[id] = Math.max(0, state.bumperFlash[id] - dtMs);
  }
  for (const id of Object.keys(state.rampFlash)) {
    state.rampFlash[id] = Math.max(0, state.rampFlash[id] - dtMs);
  }
  state.messages = state.messages.filter((m) => state.now < m.until);

  // A cleared drop-target bank pops back up after its beat.
  if (state.bankResetAt && state.now >= state.bankResetAt) {
    state.bankResetAt = 0;
    for (const w of state.table.walls) {
      if (w.kind === 'target') w.active = true;
    }
  }

  if (state.phase === 'lost') {
    state.phaseTimer += dtMs;
    if (state.phaseTimer > 900) serveNextBall(state);
    return;
  }

  updatePhysics(state, dtMs);
}
