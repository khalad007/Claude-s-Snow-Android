import { updateSnowmen } from './snowman';
import type { Ball, Touch } from './balls';
import type { Scene } from './scene';
import { COL } from './snowPile';

export const CENTER_TOLERANCE = 0.15;
// Pre-collision speed into the landing surface, in points per second.
export const CHIP_SPEED = 600;
export const BURST_SPEED = 1050;
const CHIP_RADIUS_FACTOR = 0.84;
const CHIP_COUNT = 4;
const BURST_COUNT = 14;
export const MAX_PIECES = 48;
const RESUME_GAP = 0.25;
export const HEAVY_RATIO = 1.4;
export const CRUSH_DELAY = 0.38;
const MAX_COMPRESSION = 0.42;
const EJECT_SPEED = 230;
const GRAVITY = 1000;
const FRICTION = 115;
const BOUNCE = 0.08;
const MAX_SPEED = 2400;
const STEP = 1 / 120;
const MAX_STEPS = 4;
const PASSES = 8;
const REST_SPEED = 18;
const EPS = 0.001;

export type Piece = {
  x: number; y: number; vx: number; vy: number; r: number; life: number;
};

function scatter(b: Ball, pieces: Piece[], burst: boolean) {
  'worklet';
  const count = burst ? BURST_COUNT : CHIP_COUNT;
  const excess = pieces.length + count - MAX_PIECES;
  if (excess > 0) pieces.splice(0, excess);
  for (let i = 0; i < count; i++) {
    const side = 2 * (i + Math.random()) / count - 1;
    pieces.push({
      x: b.x + side * b.r,
      y: b.y + (Math.random() - 0.5) * b.r,
      vx: side * (burst ? 215 : 125) + (b.vx ?? 0) * 0.15,
      vy: -(80 + Math.random() * (burst ? 260 : 135)),
      r: Math.max(1.4, b.r * (burst ? 0.14 : 0.08) * (1 + Math.random())),
      life: 0.5 + Math.random() * 0.32,
    });
  }
}

function updatePieces(s: Scene, pieces: Piece[]) {
  'worklet';
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.life -= STEP;
    if (p.life <= 0) {
      pieces.splice(i, 1);
      continue;
    }
    p.vy += GRAVITY * STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    if (p.y > s.groundY - p.r) {
      p.y = s.groundY - p.r;
      p.vy *= -0.18;
      p.vx *= 0.8;
    }
  }
}

// Apply only the strongest landing per tick, after all solver passes.
function damage(balls: Ball[], t: Touch, pieces: Piece[]) {
  'worklet';
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    const speed = b.impact ?? 0;
    b.impact = 0;
    if (b.restoring) {
      if (b.sleeping) b.restoring = false;
      continue;
    }
    if (i === t.held || speed < CHIP_SPEED) continue;
    const burst = speed >= BURST_SPEED;
    scatter(b, pieces, burst);
    if (burst) {
      balls.splice(i, 1);
      if (t.held > i) t.held--;
    } else {
      b.r = Math.max(1.5, b.r * CHIP_RADIUS_FACTOR);
      b.sleeping = false;
    }
  }
}

// A flattened base stays planted. Lower the contact by the same amount
// that its top edge moves down in the renderer.
export function compression(b: Ball) {
  'worklet';
  return MAX_COMPRESSION * (b.squash ?? 0);
}

// Run once per fixed tick after impact damage, never per solver iteration.
function stackWeight(balls: Ball[], t: Touch, pieces: Piece[]) {
  'worklet';
  for (let i = balls.length - 1; i >= 0; i--) {
    const base = balls[i];
    let loaded = false;
    if (i !== t.held && base.supported && !base.restoring) {
      for (let j = 0; j < balls.length; j++) {
        const top = balls[j];
        if (j === t.held || top.y >= base.y || top.restoring || top.weightProtected ||
            top.r < HEAVY_RATIO * base.r) continue;
        const dx = top.x - base.x;
        const dy = base.y - top.y;
        const sum = top.r + base.r;
        if (dy < sum * 0.55 || Math.hypot(dx, dy) > sum + EPS) continue;
        if (Math.abs(dx) <= CENTER_TOLERANCE * base.r) {
          if (top.supported) loaded = true;
        } else {
          // Give a single outward kick, preserving a faster existing roll.
          const direction = -Math.sign(dx);
          if ((base.vx ?? 0) * direction < EJECT_SPEED * 0.5) {
            base.vx = direction * EJECT_SPEED;
            base.omega = base.vx / base.r;
            base.sleeping = false;
          }
        }
        break;
      }
    }
    base.squash = loaded ? (base.squash ?? 0) + STEP / CRUSH_DELAY : 0;
    if (base.squash < 1) continue;
    scatter(base, pieces, true);
    balls.splice(i, 1);
    if (t.held > i) t.held--;
  }
}

function clamp(x: number, lo: number, hi: number) {
  'worklet';
  return Math.max(lo, Math.min(hi, x));
}

function ground(s: Scene, pile: number[], b: Ball) {
  'worklet';
  let floor = s.groundY - b.r;
  const half = s.houseW / 2 + s.overhang;
  const start = Math.max(0, Math.floor((b.x - b.r) / COL));
  for (let i = start; i < pile.length && i * COL <= b.x + b.r; i++) {
    if (!pile[i] || Math.abs((i + 0.5) * COL - s.width / 2) < half) continue;
    const dx = b.x - clamp(b.x, i * COL, (i + 1) * COL);
    floor = Math.min(floor, s.groundY - pile[i] - Math.sqrt(Math.max(0, b.r*b.r - dx*dx)));
  }
  return floor;
}

function wall(b: Ball, nx: number, ny: number, depth: number) {
  'worklet';
  b.x += nx * depth;
  b.y += ny * depth;
  const speed = (b.vx ?? 0) * nx + b.vy * ny;
  if (speed >= 0) return;
  if (ny < 0 && -speed >= CHIP_SPEED) b.impact = Math.max(b.impact ?? 0, -speed);
  // The pile resets on load. Let a saved stack land as a unit without
  // bouncing its base into the slightly offset balls above it.
  const impulse = -speed * (speed < -100 && !b.restoring ? 1 + BOUNCE : 1);
  b.vx = (b.vx ?? 0) + impulse * nx;
  b.vy += impulse * ny;
}

// Closest point on each finite roof segment, including ridge and eave caps.
// Snow extends the top only. A ball below the roof can travel under it.
function roof(s: Scene, pile: number[], b: Ball) {
  'worklet';
  const half = s.houseW / 2 + s.overhang;
  const dx = b.x - s.width / 2;
  const dy = b.y - (s.eaveY - s.roofH);
  if (Math.abs(dx) > half + b.r || dy > s.roofH + b.r || dy < -b.r - 18) return;
  const length = Math.hypot(half, s.roofH);
  const side = dx < 0 ? -1 : 1;
  const ux = side * half / length;
  const uy = s.roofH / length;
  const along = clamp(dx * ux + dy * uy, 0, length);
  const x = dx - ux * along;
  const y = dy - uy * along;
  const dist = Math.hypot(x, y);
  const above = x * uy * side - y * Math.abs(ux) >= 0;
  const i = Math.floor((s.width / 2 + ux * along) / COL);
  const snow = Math.abs((i + 0.5) * COL - s.width / 2) < half ? pile[i] ?? 0 : 0;
  const limit = b.r + (above ? snow * Math.abs(ux) : 0);
  if (dist > limit + EPS) return;
  const nx = dist > EPS ? x / dist : side * uy;
  const ny = dist > EPS ? y / dist : -Math.abs(ux);
  wall(b, nx, ny, Math.max(0, limit - dist));
  if (ny < 0) b.omega = ((b.vx ?? 0) * -ny + b.vy * nx) / b.r;
}

function terrain(s: Scene, pile: number[], b: Ball) {
  'worklet';
  roof(s, pile, b);
  if (b.x < b.r) wall(b, 1, 0, b.r - b.x);
  if (b.x > s.width - b.r) wall(b, -1, 0, b.x + b.r - s.width);
  if (b.y < b.r) wall(b, 0, 1, b.r - b.y);
  if (b.y >= s.groundY - 60 - b.r) {
    const floor = ground(s, pile, b);
    if (b.y >= floor - EPS) {
      wall(b, 0, -1, Math.max(0, b.y - floor));
      b.supported = Math.abs(b.vy) < REST_SPEED;
    }
  }
}

function contact(a: Ball, b: Ball, held: Ball | undefined) {
  'worklet';
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const sum = a.r + b.r;
  if (Math.abs(dx) > sum || Math.abs(dy) > sum + EPS) return;
  const d = Math.hypot(dx, dy);
  if (d > sum + EPS) return;

  // Only the landing ball takes damage. Ignore sideways bumps and
  // the motion of a lower ball rising into a stationary upper one.
  if (d > EPS && dy < -0.25 * d && a.vy > 0 && a !== held) {
    const incoming = -((a.vx ?? 0) * dx + a.vy * dy) / d;
    const closing = incoming + ((b.vx ?? 0) * dx + b.vy * dy) / d;
    const landing = Math.min(incoming, closing);
    if (landing >= CHIP_SPEED) a.impact = Math.max(a.impact ?? 0, landing);
  }

  // Packed snow makes a small flat seat. Only a supported base can
  // carry a slow ball this way. Keep its actual offset, without snapping.
  if (b.supported && a !== held && Math.abs(dx) <= CENTER_TOLERANCE * b.r &&
      Math.abs((a.vx ?? 0) - (b.vx ?? 0)) < REST_SPEED && a.vy >= b.vy - EPS) {
    a.y = b.y - Math.sqrt(sum * sum - dx * dx) + 2 * b.r * compression(b);
    a.vy = b.vy;
    a.vx = b.vx ?? 0;
    a.omega = 0;
    if (a.supportX !== b.x || a.supportY !== b.y || a.supportR !== b.r) {
      a.sleeping = false;
      a.supportX = b.x;
      a.supportY = b.y;
      a.supportR = b.r;
      a.supportChanged = true;
    }
    a.supported = true;
    return;
  }
  const nx = d ? dx / d : 0;
  const ny = d ? dy / d : -1;
  const wa = a === held ? 0 : b === held ? 1 : b.r*b.r / (a.r*a.r + b.r*b.r);
  const wb = 1 - wa;
  const depth = Math.max(0, sum - d);
  a.x += nx * depth * wa;
  a.y += ny * depth * wa;
  b.x -= nx * depth * wb;
  b.y -= ny * depth * wb;
  const speed = ((a.vx ?? 0) - (b.vx ?? 0)) * nx + (a.vy - b.vy) * ny;
  if (speed >= 0) return;
  const impulse = -speed * (speed < -100 ? 1 + BOUNCE : 1);
  a.vx = (a.vx ?? 0) + nx * impulse * wa;
  a.vy += ny * impulse * wa;
  b.vx = (b.vx ?? 0) - nx * impulse * wb;
  b.vy -= ny * impulse * wb;
  if (ny < -0.2 && a !== held) a.omega = ((a.vx - b.vx) * -ny + (a.vy - b.vy) * nx) / a.r;
}

function solve(s: Scene, pile: number[], balls: Ball[], held: Ball | undefined) {
  'worklet';
  if (balls.length === 1) {
    balls[0].supported = false;
    terrain(s, pile, balls[0]);
    return;
  }
  // Resolve supports bottom-up without changing gesture indices.
  const ordered = balls.slice().sort((a, b) => b.y - a.y);
  for (let pass = 0; pass < PASSES; pass++) {
    for (const b of balls) {
      b.supported = false;
      terrain(s, pile, b);
    }
    if (held) held.supported = true;
    let overlap = false;
    for (let i = 0; i < balls.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = ordered[i], b = ordered[j];
        // A packed seat intentionally closes the gap during compression.
        const lower = a.y <= b.y ? b : a;
        const gap = a.r + b.r - 2 * lower.r * compression(lower);
        const dx = a.x - b.x, dy = a.y - b.y;
        if (dx*dx + dy*dy < (gap - EPS) * (gap - EPS)) overlap = true;
        if (a.y <= b.y) contact(a, b, held);
        else contact(b, a, held);
      }
    }
    if (!overlap) break;
  }
  for (const b of balls) terrain(s, pile, b);
}

function step(s: Scene, pile: number[], balls: Ball[], held: Ball | undefined) {
  'worklet';
  let speed = 0;
  let radius = Infinity;
  for (const b of balls) {
    if (b.restoring) b.weightProtected = true;
    b.supportChanged = false;
    radius = Math.min(radius, b.r);
    if (b === held) {
      b.vx = b.vy = b.omega = 0;
      b.sleeping = false;
      continue;
    }
    // Revalidate support even while sleeping. A changed contact wakes
    // the ball on this tick; a removed support restores gravity next tick.
    if (b.sleeping) {
      b.restX = b.x;
      b.restY = b.y;
    } else {
      b.vy += GRAVITY * STEP;
    }
    const v = Math.hypot(b.vx ?? 0, b.vy);
    if (v > MAX_SPEED) {
      b.vx = (b.vx ?? 0) * MAX_SPEED / v;
      b.vy *= MAX_SPEED / v;
    }
    speed = Math.max(speed, Math.min(v, MAX_SPEED));
  }
  const slices = Math.max(1, Math.ceil(speed * STEP / Math.max(1.5, radius * 0.5)));
  const dt = STEP / slices;
  for (let k = 0; k < slices; k++) {
    for (const b of balls) {
      if (b === held || b.sleeping) continue;
      b.x += (b.vx ?? 0) * dt;
      b.y += b.vy * dt;
    }
    solve(s, pile, balls, held);
    for (const b of balls) {
      if (b === held) continue;
      if (b.supported) {
        const vx = b.vx ?? 0;
        b.vx = Math.sign(vx) * Math.max(0, Math.abs(vx) - FRICTION * dt);
        b.omega = b.vx / b.r;
      }
      b.sleeping = !b.supportChanged && !!b.supported && !b.vx && !b.vy &&
        (!b.sleeping || (b.restX === b.x && b.restY === b.y));
      b.angle = (b.angle ?? 0) + (b.omega ?? 0) * dt;
    }
  }
}

export function advance(s: Scene, pile: number[], balls: Ball[], t: Touch, elapsed: number, pieces: Piece[]) {
  'worklet';
  if (elapsed > RESUME_GAP) {
    for (const b of balls) {
      b.restoring = true;
      b.squash = 0;
    }
  }
  let time = Math.min(elapsed, MAX_STEPS * STEP);
  for (let i = 0; i < MAX_STEPS && time >= STEP; i++) {
    if (pieces.length) updatePieces(s, pieces);
    if (balls.length) {
      step(s, pile, balls, balls[t.held]);
      damage(balls, t, pieces);
      stackWeight(balls, t, pieces);
      updateSnowmen(balls, t.held, STEP, CENTER_TOLERANCE);
    }
    time -= STEP;
  }
  return time;
}

export function release(b: Ball | undefined, vx: number, vy: number) {
  'worklet';
  if (!b) return;
  b.restoring = false;
  b.weightProtected = false;
  const v = Math.hypot(vx, vy);
  const scale = v < REST_SPEED ? 0 : Math.min(1, MAX_SPEED / v);
  b.vx = vx * scale;
  b.vy = vy * scale;
  b.omega = b.vx / b.r;
  b.sleeping = false;
}

// Sweep the held circle as well, including between widely spaced touch events.
export function moveHeld(s: Scene, pile: number[], balls: Ball[], b: Ball, x: number, y: number) {
  'worklet';
  const dx = clamp(x, b.r, s.width - b.r) - b.x;
  const dy = clamp(y, b.r, s.groundY - b.r) - b.y;
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (b.r * 0.5)));
  b.vx = b.vy = b.omega = 0;
  b.sleeping = false;
  for (let i = 0; i < count; i++) {
    b.x += dx / count;
    b.y += dy / count;
    terrain(s, pile, b);
    for (const o of balls) {
      if (o === b) continue;
      const gap = Math.hypot(b.x - o.x, b.y - o.y);
      if (gap < b.r + o.r) {
        const scale = (b.r + o.r) / (gap || 1);
        b.x = o.x + (b.x - o.x) * scale;
        b.y = o.y + (b.y - o.y) * scale;
      }
    }
    terrain(s, pile, b);
  }
}
