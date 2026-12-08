// Neon Comet Pinball — table constants, geometry and scoring rules.
// Every number the game uses lives here so the table can be tuned in
// one place. Canvas is 1280x720; the playfield is the middle band and
// the two side panels hold the scoreboard and the rules.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Playfield rectangle (the pinball table itself).
export const TABLE = { x: 280, y: 8, w: 720, h: 704 };
export const TABLE_LEFT = TABLE.x + 12; // 292
export const TABLE_RIGHT = TABLE.x + TABLE.w - 12; // 988
export const TABLE_TOP = TABLE.y + 8; // 16
export const TABLE_BOTTOM = TABLE.y + TABLE.h - 8; // 704

// The ball.
export const BALL_RADIUS = 11;
export const GRAVITY = 1500; // px / s^2
export const MAX_SPEED = 1700;
export const BALL_RESTITUTION = 0.42;

// Flippers: pivots, length, rest and raised angles (radians, y down).
// Left flipper points down-right at rest and snaps up-right; right
// flipper mirrors it. The gap between the tips at rest is the drain.
export const FLIPPER = {
  length: 88,
  radius: 12,
  leftPivot: { x: 505, y: 652 },
  rightPivot: { x: 775, y: 652 },
  leftRest: 0.49, // ~28 deg down-right
  leftUp: -0.52, // ~30 deg up-right
  rightRest: Math.PI - 0.49,
  rightUp: Math.PI + 0.52,
  snapSpeed: 26, // rad / s while swinging up
  returnSpeed: 9, // rad / s while falling back
};

// Plunger lane on the right edge of the table.
export const LANE = { inner: 948, outer: 988, floorY: 672 };
export const PLUNGER_REST = { x: 968, y: 648 };

// Pop bumpers: three, in a triangle across the upper table.
export const BUMPERS = [
  { id: 'bumper-left', x: 480, y: 250, r: 30 },
  { id: 'bumper-top', x: 640, y: 198, r: 32 },
  { id: 'bumper-right', x: 800, y: 250, r: 30 },
];
export const BUMPER_KICK = 560; // minimum speed away from a bumper hit
export const BUMPER_POINTS = 100;

// Rollover lanes across the top arch: light the letters N-E-O-N.
// They sit just inside the arch, on the path a launched ball rolls.
export const ROLLOVERS = [
  { id: 'roll-n1', letter: 'N', x: 430, y: 76, r: 16 },
  { id: 'roll-e', letter: 'E', x: 560, y: 45, r: 16 },
  { id: 'roll-o', letter: 'O', x: 700, y: 45, r: 16 },
  { id: 'roll-n2', letter: 'N', x: 850, y: 76, r: 16 },
];
export const ROLLOVER_POINTS = 150;
export const LETTERS = ['N', 'E', 'O', 'N'];

// Skill-shot sensor at the very top centre of the arch.
export const SKILL_SHOT = { x: 640, y: 62, r: 18 };
export const SKILL_SHOT_POINTS = 1000;

// Drop-target bank on the left wall: knock all three down to light
// the jackpot on the centre target.
export const DROP_TARGETS = [
  { id: 'drop-1', x: 330, y: 380 },
  { id: 'drop-2', x: 330, y: 430 },
  { id: 'drop-3', x: 330, y: 480 },
];
export const DROP_TARGET_POINTS = 250;
export const DROP_BANK_BONUS = 1500;

// Centre standup target: the jackpot target while JACKPOT is lit.
export const CENTRE_TARGET = { x: 640, y: 472, r: 20 };
export const CENTRE_TARGET_POINTS = 250;
export const JACKPOT_POINTS = 5000;
export const JACKPOT_WINDOW_MS = 20000;

// The spinner between the bumpers and the centre target.
export const SPINNER = { x: 640, y: 358, halfLen: 30 };
export const SPINNER_POINTS = 100;

// Ramps: raised curved lanes the ball rolls up. Each ramp is a
// polyline wall (drawn as a glowing band) with a mouth sensor at its
// lower tip; crossing the mouth fast, going up, scores the ramp.
export const RAMPS = [
  {
    id: 'ramp-left',
    name: 'COMET LOOP',
    color: '#22d3ee',
    mouth: { x: 360, y: 520, r: 26 },
    points: 500,
    path: [
      [360, 520], [350, 400], [390, 290], [470, 210], [560, 180],
    ],
  },
  {
    id: 'ramp-right',
    name: 'NOVA LOOP',
    color: '#f472b6',
    mouth: { x: 920, y: 520, r: 26 },
    points: 500,
    path: [
      [920, 520], [930, 400], [890, 290], [810, 210], [720, 180],
    ],
  },
];
export const RAMP_COMBO_WINDOW_MS = 8000;
export const RAMP_COMBO_POINTS = 2000;

// Slingshots above the flippers.
export const SLINGSHOT_POINTS = 50;
export const SLINGSHOT_KICK = 420;

// Game rules.
export const BALLS_PER_GAME = 3;
export const BALL_SAVE_MS = 6000; // drain inside this window: ball saved
export const MAX_MULTIPLIER = 5;
export const EXTRA_BALL_AT = 50000;
export const NEON_COMPLETE_POINTS = 1000;

// Colours.
export const COLORS = {
  spaceTop: '#070b1e',
  spaceBottom: '#12082b',
  tableFill: '#0d1233',
  tableEdge: '#22d3ee',
  tableEdgeDim: '#155e75',
  panelFill: 'rgba(10, 16, 44, 0.92)',
  panelEdge: '#1e3a5f',
  text: '#e8f6ff',
  textDim: '#8fb3d9',
  gold: '#fbbf24',
  cyan: '#22d3ee',
  magenta: '#f472b6',
  green: '#34d399',
  red: '#f87171',
  flipper: '#fb923c',
  ball: '#f8fafc',
};

// Deterministic seeded random (mulberry32) for the starfield and
// particles, so screenshots never depend on Math.random.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
