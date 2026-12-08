// Neon Comet Pinball — ball physics: gravity, segment and circle
// collisions, and the flipper as a rotating capsule that throws the
// ball. No library, no randomness: every step is a fixed 1/120 s.

import {
  BALL_RADIUS,
  BALL_RESTITUTION,
  FLIPPER,
  GRAVITY,
  MAX_SPEED,
} from './config.js';

// A wall segment: { x1, y1, x2, y2, rest, kind, id }.
// kind is 'wall' (plain bounce), 'sling' (kicks the ball away) or
// 'target' (a drop target: handled by the caller on hit).
export function makeSegment(x1, y1, x2, y2, options = {}) {
  return {
    x1, y1, x2, y2,
    rest: options.rest ?? BALL_RESTITUTION,
    kind: options.kind ?? 'wall',
    id: options.id ?? null,
    active: true,
  };
}

// A round bumper / standup target: { x, y, r, rest, kind, id }.
export function makeCircle(x, y, r, options = {}) {
  return {
    x, y, r,
    rest: options.rest ?? BALL_RESTITUTION,
    kind: options.kind ?? 'wall',
    id: options.id ?? null,
    active: true,
  };
}

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_RADIUS, trail: [] };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_SPEED) {
    const k = MAX_SPEED / speed;
    ball.vx *= k;
    ball.vy *= k;
  }
}

// One fixed step of the ball under gravity. Collisions are resolved
// by the caller afterwards (segments, circles, flippers).
export function stepBall(ball, dt) {
  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  clampSpeed(ball);
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
}

// Closest point on segment (ax,ay)-(bx,by) to (px,py).
function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + t * dx, y: ay + t * dy, t };
}

// Resolve ball vs one segment. Returns the collision normal and the
// approach speed, or null when there is no contact. `surfaceVelocity`
// lets a moving wall (a flipper) throw the ball.
export function collideSegment(ball, seg, surfaceVelocity = null) {
  if (!seg.active) return null;
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  let dist = Math.hypot(nx, ny);
  if (dist >= ball.r) return null;
  if (dist < 0.0001) {
    // Ball centre is exactly on the segment: push along the segment
    // normal (perpendicular, pointing away from the wall's underside).
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy) || 1;
    nx = -dy / len;
    ny = dx / len;
    dist = 0.0001;
  } else {
    nx /= dist;
    ny /= dist;
  }
  // Push the ball out of the wall.
  const overlap = ball.r - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  // Relative velocity along the normal, against the moving surface.
  const svx = surfaceVelocity ? surfaceVelocity.x : 0;
  const svy = surfaceVelocity ? surfaceVelocity.y : 0;
  const relVx = ball.vx - svx;
  const relVy = ball.vy - svy;
  const approach = relVx * nx + relVy * ny;
  if (approach < 0) {
    const bounce = -(1 + seg.rest) * approach;
    ball.vx += nx * bounce;
    ball.vy += ny * bounce;
    // A moving surface drags the ball with it a little along the
    // normal, so a rising flipper really throws the ball.
    if (surfaceVelocity) {
      ball.vx += svx * 0.35;
      ball.vy += svy * 0.35;
    }
    clampSpeed(ball);
  }
  return { nx, ny, approach: -approach, point: c };
}

// Resolve ball vs one circle (bumper or standup target). Returns the
// hit, or null. Bumpers kick: the ball leaves at at least kickSpeed.
export function collideCircle(ball, circle, kickSpeed = 0) {
  if (!circle.active) return null;
  let nx = ball.x - circle.x;
  let ny = ball.y - circle.y;
  let dist = Math.hypot(nx, ny);
  const minDist = ball.r + circle.r;
  if (dist >= minDist) return null;
  if (dist < 0.0001) {
    nx = 0;
    ny = -1;
    dist = 0.0001;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x = circle.x + nx * minDist;
  ball.y = circle.y + ny * minDist;
  const approach = ball.vx * nx + ball.vy * ny;
  if (approach < 0) {
    const bounce = -(1 + circle.rest) * approach;
    ball.vx += nx * bounce;
    ball.vy += ny * bounce;
  }
  if (kickSpeed > 0) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < kickSpeed) {
      // Keep the direction the ball is already leaving in, but make
      // sure it leaves with real pace.
      const k = kickSpeed / Math.max(speed, 1);
      ball.vx *= k;
      ball.vy *= k;
    }
    // Bumpers always add a little outward shove of their own.
    ball.vx += nx * 60;
    ball.vy += ny * 60;
  }
  clampSpeed(ball);
  return { nx, ny, approach: -approach };
}

// ---- Flippers -------------------------------------------------------

// A flipper is a capsule pivoting at (pivot.x, pivot.y). `angle` is
// its current angle; `target` is where it is swinging to; `pressed`
// is true while its key / mouse side is held.
export function makeFlipper(side) {
  const isLeft = side === 'left';
  const pivot = isLeft ? FLIPPER.leftPivot : FLIPPER.rightPivot;
  return {
    side,
    pivot: { x: pivot.x, y: pivot.y },
    length: FLIPPER.length,
    radius: FLIPPER.radius,
    angle: isLeft ? FLIPPER.leftRest : FLIPPER.rightRest,
    restAngle: isLeft ? FLIPPER.leftRest : FLIPPER.rightRest,
    upAngle: isLeft ? FLIPPER.leftUp : FLIPPER.rightUp,
    angularVelocity: 0,
    pressed: false,
  };
}

export function flipperTip(flipper) {
  return {
    x: flipper.pivot.x + Math.cos(flipper.angle) * flipper.length,
    y: flipper.pivot.y + Math.sin(flipper.angle) * flipper.length,
  };
}

// Swing the flipper toward its target angle. Snapping up is fast
// (the flipper must feel snappy); falling back is slower.
export function stepFlipper(flipper, dt) {
  const target = flipper.pressed ? flipper.upAngle : flipper.restAngle;
  const speed = flipper.pressed ? FLIPPER.snapSpeed : FLIPPER.returnSpeed;
  const diff = target - flipper.angle;
  const step = speed * dt;
  if (Math.abs(diff) <= step) {
    flipper.angularVelocity = diff / dt;
    flipper.angle = target;
  } else {
    const dir = diff > 0 ? 1 : -1;
    flipper.angularVelocity = dir * speed;
    flipper.angle += dir * step;
  }
}

// Collide the ball with a flipper capsule. The contact point moves
// with the flipper's angular velocity, so a ball resting on a flipper
// that snaps up is thrown up the table.
export function collideFlipper(ball, flipper) {
  const tip = flipperTip(flipper);
  const c = closestOnSegment(
    ball.x, ball.y,
    flipper.pivot.x, flipper.pivot.y, tip.x, tip.y,
  );
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  let dist = Math.hypot(nx, ny);
  const minDist = ball.r + flipper.radius;
  if (dist >= minDist) return null;
  if (dist < 0.0001) {
    nx = 0;
    ny = -1;
    dist = 0.0001;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x += nx * (minDist - dist);
  ball.y += ny * (minDist - dist);
  // Surface velocity at the contact point: omega x r.
  const rx = c.x - flipper.pivot.x;
  const ry = c.y - flipper.pivot.y;
  const svx = -flipper.angularVelocity * ry;
  const svy = flipper.angularVelocity * rx;
  const relVx = ball.vx - svx;
  const relVy = ball.vy - svy;
  const approach = relVx * nx + relVy * ny;
  if (approach < 0) {
    const bounce = -(1 + 0.35) * approach;
    ball.vx += nx * bounce;
    ball.vy += ny * bounce;
    // The flipper's swing adds its own upward throw on top of the
    // bounce, strongest near the tip where the surface moves fastest.
    const throwStrength = Math.abs(flipper.angularVelocity) > 1 ? 0.55 : 0;
    ball.vx += svx * throwStrength;
    ball.vy += svy * throwStrength;
    clampSpeed(ball);
  }
  return { nx, ny, approach: -approach, point: c };
}
