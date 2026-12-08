// Neon Comet Pinball — everything the player sees, drawn on one
// Canvas 2D context: the starfield, the table, the side panels and
// the overlays. Rendering is a pure function of state, so a frozen
// state renders the same frame every time (which is what the
// deterministic screenshots rely on).

import {
  BALLS_PER_GAME,
  BUMPERS,
  CANVAS_H,
  CANVAS_W,
  COLORS,
  DROP_TARGETS,
  LANE,
  LETTERS,
  RAMPS,
  mulberry32,
} from './config.js';
import { flipperTip } from './physics.js';

const STAR_COUNT = 110;
const stars = (() => {
  const rand = mulberry32(20261209);
  const list = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    list.push({
      x: rand() * CANVAS_W,
      y: rand() * CANVAS_H,
      r: 0.6 + rand() * 1.7,
      a: 0.25 + rand() * 0.65,
      tw: rand() * Math.PI * 2,
    });
  }
  return list;
})();

function fmt(n) {
  return n.toLocaleString('en-US');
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

function drawSpace(ctx, time) {
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, COLORS.spaceTop);
  bg.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Two soft nebulae, fixed in place.
  const nebulae = [
    { x: 180, y: 120, r: 260, c: 'rgba(34, 211, 238, 0.10)' },
    { x: 1120, y: 600, r: 300, c: 'rgba(244, 114, 182, 0.09)' },
    { x: 640, y: 360, r: 420, c: 'rgba(99, 102, 241, 0.07)' },
  ];
  for (const n of nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  // Stars, gently twinkling.
  for (const s of stars) {
    const a = s.a * (0.75 + 0.25 * Math.sin(time * 1.4 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTableShell(ctx) {
  // Playfield fill: arch top, straight sides, flat bottom.
  ctx.beginPath();
  ctx.moveTo(292, 700);
  ctx.lineTo(292, 200);
  const cx = 640;
  const cy = 200;
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (Math.PI * i) / 24;
    ctx.lineTo(cx + 348 * Math.cos(a), cy + 176 * Math.sin(a));
  }
  ctx.lineTo(988, 700);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, 0, 0, 720);
  fill.addColorStop(0, '#141a44');
  fill.addColorStop(1, COLORS.tableFill);
  ctx.fillStyle = fill;
  ctx.fill();
  // Neon edge.
  ctx.strokeStyle = COLORS.tableEdge;
  ctx.lineWidth = 3;
  ctx.shadowColor = COLORS.tableEdge;
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Faint orbit rings as table art.
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.10)';
  ctx.lineWidth = 1;
  for (const r of [120, 190, 260]) {
    ctx.beginPath();
    ctx.arc(640, 380, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWalls(ctx, state) {
  ctx.lineCap = 'round';
  for (const seg of state.table.walls) {
    if (!seg.active) continue;
    if (seg.kind === 'ramp') continue; // ramps get their own glow pass
    if (seg.kind === 'target') continue; // drop targets drawn below
    const isSling = seg.kind === 'sling';
    ctx.strokeStyle = isSling ? COLORS.gold : '#7dd3fc';
    ctx.lineWidth = isSling ? 7 : 5;
    ctx.shadowColor = isSling ? COLORS.gold : '#38bdf8';
    ctx.shadowBlur = isSling ? 12 : 8;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawRamps(ctx, state) {
  for (const ramp of RAMPS) {
    const flash = state.rampFlash[ramp.id] > 0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // The raised band.
    ctx.strokeStyle = ramp.color;
    ctx.globalAlpha = flash ? 1 : 0.85;
    ctx.lineWidth = 30;
    ctx.shadowColor = ramp.color;
    ctx.shadowBlur = flash ? 26 : 14;
    ctx.beginPath();
    ramp.path.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    // The lane line down the middle of the band.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ramp.path.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Mouth marker + label.
    const mouth = ramp.mouth;
    ctx.fillStyle = ramp.color;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ramp.name, mouth.x, mouth.y + 44);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('+500', mouth.x, mouth.y + 60);
  }
  ctx.shadowBlur = 0;
}

function drawBumpers(ctx, state) {
  for (const b of BUMPERS) {
    const circle = state.table.circles.find((c) => c.id === b.id);
    const flash = state.bumperFlash[b.id] > 0;
    const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r);
    if (flash) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#fde68a');
      g.addColorStop(1, '#f59e0b');
    } else {
      g.addColorStop(0, '#fef3c7');
      g.addColorStop(0.45, '#f59e0b');
      g.addColorStop(1, '#92400e');
    }
    ctx.fillStyle = g;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = flash ? 30 : 16;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100', b.x, b.y);
  }
}

function drawRollovers(ctx, state) {
  for (const roll of state.table.sensors.rollovers) {
    const lit = roll.lit;
    ctx.beginPath();
    ctx.arc(roll.x, roll.y, roll.r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? 'rgba(52, 211, 153, 0.35)' : 'rgba(52, 211, 153, 0.08)';
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.green : 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.green;
    ctx.shadowBlur = lit ? 16 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#d1fae5' : 'rgba(52, 211, 153, 0.7)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(roll.letter, roll.x, roll.y + 1);
  }
  // Skill-shot star at the top centre.
  const sk = state.table.sensors.skillShot;
  ctx.fillStyle = state.skillShotArmed ? COLORS.gold : 'rgba(251, 191, 36, 0.35)';
  ctx.shadowColor = COLORS.gold;
  ctx.shadowBlur = state.skillShotArmed ? 14 : 0;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('★ SKILL', sk.x, sk.y);
  ctx.shadowBlur = 0;
}

function drawDropTargets(ctx, state) {
  for (const t of DROP_TARGETS) {
    const seg = state.table.walls.find((w) => w.id === t.id);
    const up = seg && seg.active;
    ctx.fillStyle = up ? COLORS.magenta : 'rgba(244, 114, 182, 0.18)';
    ctx.shadowColor = COLORS.magenta;
    ctx.shadowBlur = up ? 12 : 0;
    roundRect(ctx, t.x - 9, t.y - 22, 18, 44, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, t.x - 9, t.y - 22, 18, 44, 5);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DROP', DROP_TARGETS[0].x - 2, DROP_TARGETS[0].y - 34);
  ctx.fillText('TARGETS', DROP_TARGETS[0].x - 2, DROP_TARGETS[2].y + 38);
}

function drawSpinnerAndCentre(ctx, state) {
  const s = state.table.sensors.spinner;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#e0f2fe';
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 10;
  roundRect(ctx, -4, -s.halfLen, 8, s.halfLen * 2, 4);
  ctx.fill();
  ctx.restore();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPINNER', s.x, s.y + s.halfLen + 16);

  // Centre standup target: the jackpot target.
  const c = state.table.circles.find((cc) => cc.id === 'centre-target');
  const jackpot = state.jackpotLit && state.now < state.jackpotUntil;
  const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.r);
  if (jackpot) {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#fbbf24');
    g.addColorStop(1, '#b45309');
  } else {
    g.addColorStop(0, '#fda4af');
    g.addColorStop(0.5, '#e11d48');
    g.addColorStop(1, '#881337');
  }
  ctx.fillStyle = g;
  ctx.shadowColor = jackpot ? COLORS.gold : '#e11d48';
  ctx.shadowBlur = jackpot ? 26 : 12;
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(jackpot ? 'JACKPOT' : 'COMET', c.x, c.y);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(jackpot ? '5,000' : '250', c.x, c.y + c.r + 14);
}

function drawFlippers(ctx, state) {
  for (const flipper of [state.flipperLeft, state.flipperRight]) {
    const tip = flipperTip(flipper);
    ctx.strokeStyle = COLORS.flipper;
    ctx.lineCap = 'round';
    ctx.lineWidth = flipper.radius * 2;
    ctx.shadowColor = COLORS.flipper;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    // Pivot cap.
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(flipper.pivot.x, flipper.pivot.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The drain: label the gap so it reads at a glance.
  ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ DRAIN ▼', 640, 706);
}

function drawPlunger(ctx, state) {
  // Plunger spring + handle at the bottom of the lane.
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const y = LANE.floorY + 4 + i * 5;
    ctx.moveTo(962, y);
    ctx.lineTo(974, y + 3);
  }
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  roundRect(ctx, 958, LANE.floorY + 30, 20, 10, 3);
  ctx.fill();
  // Charge meter while Space is held.
  if (state.phase === 'ready' && state.plunger > 0.02) {
    const h = 120 * state.plunger;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    roundRect(ctx, 992, 560, 14, 120, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    roundRect(ctx, 992, 560 + 120 - h, 14, h, 4);
    ctx.fill();
  }
  if (state.phase === 'ready') {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', 640, 600);
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // On the title screen the ball waits in the plunger lane; once the
  // game is over there is no ball left to draw.
  if (state.screen === 'gameover') return;
  // Trail.
  for (let i = 0; i < ball.trail.length; i++) {
    const p = ball.trail[i];
    const a = (i / ball.trail.length) * 0.35;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.r * (0.3 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(
    ball.x - 4, ball.y - 4, 1, ball.x, ball.y, ball.r + 2,
  );
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#e2e8f0');
  g.addColorStop(1, '#64748b');
  ctx.fillStyle = g;
  ctx.shadowColor = '#bae6fd';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawLeftPanel(ctx, state) {
  ctx.fillStyle = COLORS.panelFill;
  roundRect(ctx, 8, 8, 264, 704, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 8, 8, 264, 704, 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('NEON', 28, 52);
  ctx.fillStyle = COLORS.magenta;
  ctx.fillText('COMET', 28, 88);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('PINBALL', 28, 108);

  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SCORE', 28, 150);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(fmt(state.score), 28, 188);

  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('MULTIPLIER', 28, 224);
  ctx.fillStyle = state.multiplier > 1 ? COLORS.gold : COLORS.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${state.multiplier}x`, 28, 254);

  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BALLS', 28, 292);
  // One slot per ball in a standard game; an extra ball earns a slot.
  const slots = Math.max(BALLS_PER_GAME, state.ballsLeft);
  for (let i = 0; i < slots; i++) {
    const cx = 40 + i * 30;
    const cy = 312;
    const lit = i < state.ballsLeft;
    ctx.fillStyle = lit ? COLORS.ball : 'rgba(248, 250, 252, 0.15)';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(state.screen === 'play' ? `Ball ${state.ballsPlayed} in play` : `${BALLS_PER_GAME} balls per game`, 28, 340);

  // NEON letters.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LIGHT THE LETTERS', 28, 380);
  const keys = ['N', 'E', 'O', 'N2'];
  keys.forEach((key, i) => {
    const x = 28 + i * 58;
    const lit = state.letters[key];
    ctx.fillStyle = lit ? 'rgba(52, 211, 153, 0.25)' : 'rgba(52, 211, 153, 0.06)';
    roundRect(ctx, x, 392, 48, 48, 8);
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.green : 'rgba(52, 211, 153, 0.4)';
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.green;
    ctx.shadowBlur = lit ? 12 : 0;
    roundRect(ctx, x, 392, 48, 48, 8);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#d1fae5' : 'rgba(52, 211, 153, 0.7)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(LETTERS[i], x + 24, 426);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('All four lit: multiplier +1', 28, 462);

  // Jackpot status.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('JACKPOT', 28, 498);
  const jackpot = state.jackpotLit && state.now < state.jackpotUntil;
  ctx.fillStyle = jackpot ? COLORS.gold : 'rgba(251, 191, 36, 0.4)';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(jackpot ? 'LIT — hit COMET for 5,000' : 'Clear the drop targets', 28, 520);

  // Recent scoring events.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LAST HITS', 28, 556);
  ctx.font = '13px system-ui, sans-serif';
  state.events.slice(0, 5).forEach((e, i) => {
    ctx.fillStyle = i === 0 ? COLORS.text : COLORS.textDim;
    ctx.fillText(`${e.label}  +${fmt(e.points)}`, 28, 580 + i * 22);
  });
  if (state.events.length === 0) {
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('Nothing scored yet — launch!', 28, 580);
  }

  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`HIGH SCORE  ${fmt(state.highScore)}`, 28, 700);
}

function drawRightPanel(ctx, state) {
  ctx.fillStyle = COLORS.panelFill;
  roundRect(ctx, 1008, 8, 264, 704, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 1008, 8, 264, 704, 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 1028, 44);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px system-ui, sans-serif';
  const lines = [
    'Z / ←  — left flipper',
    '/ / →  — right flipper',
    'Click table sides — flippers',
    'SPACE hold — charge plunger',
    'SPACE release — launch',
    'P — pause · M — mute · R — restart',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 1028, 72 + i * 22));

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('WORTH CHASING', 1028, 224);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px system-ui, sans-serif';
  const scores = [
    ['Bumper', '100'],
    ['Slingshot', '50'],
    ['Rollover letter', '150'],
    ['Drop target', '250'],
    ['Spinner', '100'],
    ['Comet / Nova loop', '500'],
    ['Both loops, one run', '+2,000'],
    ['NEON complete', '+1,000 & ×+1'],
    ['Skill shot', '1,000'],
    ['Jackpot (COMET lit)', '5,000'],
    ['Extra ball at', '50,000'],
  ];
  scores.forEach(([name, pts], i) => {
    ctx.fillText(name, 1028, 250 + i * 21);
    ctx.textAlign = 'right';
    ctx.fillText(pts, 1252, 250 + i * 21);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('BALL SAVE', 1028, 506);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Drain within 6 s of launch', 1028, 530);
  ctx.fillText('and the comet pulls it back.', 1028, 552);

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('TABLE', 1028, 592);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Bumpers hit  ${state.stats.bumpers}`, 1028, 616);
  ctx.fillText(`Loops run  ${state.stats.ramps}`, 1028, 638);
  ctx.fillText(`Targets down  ${state.stats.targets}`, 1028, 660);
  ctx.fillText(`Spins  ${state.stats.spinners} · Drains  ${state.stats.drains}`, 1028, 682);
}

function drawMessages(ctx, state) {
  for (const m of state.messages) {
    const remain = m.until - state.now;
    const total = 2000;
    const alpha = Math.min(1, remain / 500, (total - remain) / 200 + 0.4);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 18;
    ctx.fillText(m.text, 640, 400);
    ctx.shadowBlur = 0;
    if (m.sub) {
      ctx.fillStyle = COLORS.text;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(m.sub, 640, 428);
    }
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(4, 8, 24, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (state.screen === 'title') {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 30;
    ctx.fillText('NEON COMET', 640, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.magenta;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('P I N B A L L', 640, 300);
    ctx.fillStyle = COLORS.text;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Light NEON · Run both loops · Clear the drop targets · Hit the jackpot', 640, 350);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO START', 640, 420);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Z / ← and / / → flip  ·  hold SPACE to launch  ·  3 balls  ·  ball save 6 s', 640, 460);
  } else if (state.screen === 'gameover') {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('GAME OVER', 640, 250);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(fmt(state.score), 640, 320);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '18px system-ui, sans-serif';
    const best = state.score >= state.highScore && state.score > 0
      ? 'NEW HIGH SCORE!'
      : `High score ${fmt(state.highScore)}`;
    ctx.fillText(best, 640, 366);
    ctx.fillStyle = COLORS.text;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Bumpers ${state.stats.bumpers}  ·  Loops ${state.stats.ramps}  ·  Targets ${state.stats.targets}  ·  Drains ${state.stats.drains}`, 640, 410);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', 640, 470);
  }
  ctx.textBaseline = 'alphabetic';
}

export function render(ctx, state) {
  drawSpace(ctx, state.time);
  drawLeftPanel(ctx, state);
  drawTableShell(ctx);
  drawWalls(ctx, state);
  drawRamps(ctx, state);
  drawBumpers(ctx, state);
  drawRollovers(ctx, state);
  drawDropTargets(ctx, state);
  drawSpinnerAndCentre(ctx, state);
  drawFlippers(ctx, state);
  drawPlunger(ctx, state);
  drawBall(ctx, state);
  drawRightPanel(ctx, state);
  drawMessages(ctx, state);
  if (state.screen !== 'play') drawOverlay(ctx, state);
}
