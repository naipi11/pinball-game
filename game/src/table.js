// Neon Comet Pinball — the table itself: every wall, bumper, target,
// ramp and lane, built once from the constants in config.js. The
// geometry is plain data so physics, rendering and the shot staging
// all read the same table.

import {
  BUMPERS,
  CENTRE_TARGET,
  DROP_TARGETS,
  LANE,
  RAMPS,
  ROLLOVERS,
  SKILL_SHOT,
  SPINNER,
  TABLE_LEFT,
  TABLE_RIGHT,
} from './config.js';
import { makeCircle, makeSegment } from './physics.js';

// Build the static walls: the outer arch, the plunger lane, the
// bottom guides and the two slingshots. Ramps and bumpers are walls
// too, added separately so their hits can be scored.
export function buildWalls() {
  const walls = [];

  // Top arch: a half-ellipse from the left wall over the top to the
  // right wall, cut into short segments the ball can bounce off.
  const cx = 640;
  const cy = 200;
  const rx = 348;
  const ry = 176;
  const steps = 24;
  let prev = { x: TABLE_LEFT, y: 200 };
  for (let i = 1; i <= steps; i++) {
    const a = Math.PI + (Math.PI * i) / steps; // 180deg -> 360deg
    const p = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
    walls.push(makeSegment(prev.x, prev.y, p.x, p.y, { rest: 0.5 }));
    prev = p;
  }

  // Left outer wall, down to the bottom guide.
  walls.push(makeSegment(TABLE_LEFT, 200, TABLE_LEFT, 600, { rest: 0.5 }));
  // Left bottom guide: slopes down to the left flipper pivot.
  walls.push(makeSegment(TABLE_LEFT, 600, 492, 666, { rest: 0.45 }));

  // Right outer wall (the plunger lane's outer wall) down to the lane floor.
  walls.push(makeSegment(TABLE_RIGHT, 200, TABLE_RIGHT, LANE.floorY, { rest: 0.5 }));
  // Plunger lane floor and inner wall.
  walls.push(makeSegment(LANE.inner, LANE.floorY, TABLE_RIGHT, LANE.floorY, { rest: 0.4 }));
  walls.push(makeSegment(LANE.inner, 200, LANE.inner, 600, { rest: 0.5 }));
  // Right bottom guide: from the lane wall down to the right flipper.
  walls.push(makeSegment(LANE.inner, 600, 788, 666, { rest: 0.45 }));

  // Slingshots: angled faces above the flippers that kick the ball.
  walls.push(makeSegment(360, 540, 470, 640, { kind: 'sling', id: 'sling-left', rest: 0.2 }));
  walls.push(makeSegment(920, 540, 810, 640, { kind: 'sling', id: 'sling-right', rest: 0.2 }));

  // Ramp bands: each ramp's raised lane is a wall the ball rolls
  // along. A polyline wall, cut at its joints.
  for (const ramp of RAMPS) {
    for (let i = 0; i < ramp.path.length - 1; i++) {
      const [x1, y1] = ramp.path[i];
      const [x2, y2] = ramp.path[i + 1];
      walls.push(makeSegment(x1, y1, x2, y2, { rest: 0.25, kind: 'ramp', id: ramp.id }));
    }
  }

  // Drop-target bank on the left wall: three short vertical faces
  // the ball knocks down one at a time.
  for (const t of DROP_TARGETS) {
    walls.push(makeSegment(t.x, t.y - 22, t.x, t.y + 22, {
      kind: 'target', id: t.id, rest: 0.3,
    }));
  }

  return walls;
}

// Pop bumpers as circles (they kick) and the centre standup target.
export function buildCircles() {
  const circles = [];
  for (const b of BUMPERS) {
    circles.push(makeCircle(b.x, b.y, b.r, {
      kind: 'bumper', id: b.id, rest: 0.55,
    }));
  }
  circles.push(makeCircle(CENTRE_TARGET.x, CENTRE_TARGET.y, CENTRE_TARGET.r, {
    kind: 'centre', id: 'centre-target', rest: 0.5,
  }));
  return circles;
}

// Rollover lane sensors, the skill-shot sensor and the ramp mouths:
// plain data, checked by the state update, not by physics.
export function buildSensors() {
  return {
    rollovers: ROLLOVERS.map((r) => ({ ...r, lit: false, armed: true })),
    skillShot: { ...SKILL_SHOT, armed: true },
    rampMouths: RAMPS.map((r) => ({ ...r.mouth, id: r.id, points: r.points, cooldown: 0 })),
    spinner: { ...SPINNER, angle: 0, spin: 0, cooldown: 0 },
  };
}

// The whole table, built once: walls, circles and sensors.
export function buildTable() {
  return {
    walls: buildWalls(),
    circles: buildCircles(),
    sensors: buildSensors(),
  };
}

// Where a freshly launched ball rests, and the plunger charge.
export function plungerBallPosition() {
  return { x: 968, y: 648 };
}
