import { Scene, surfaceY } from './scene';
import { COL, snowTop } from './snowPile';

// Older saves have no angle.
export type Ball = { x: number; y: number; r: number; vy: number; angle?: number };
export type Touch = {
  x: number; y: number; held: number; rolling: boolean; area: number;
};

export function nearSnow(s: Scene, pile: number[], x: number, y: number) {
  'worklet';
  return x >= 0 && x < s.width && y >= snowTop(s, pile, x) - 24 &&
    y <= surfaceY(s, x) + 20;
}

// Integrate the swept strip column by column, even on fast swipes.
export function roll(s: Scene, pile: number[], balls: Ball[], t: Touch, x: number, y: number) {
  'worklet';
  const b = balls[t.held];
  const from = b ? b.x : t.x;
  if (!nearSnow(s, pile, x, y) ||
      (surfaceY(s, from) === s.groundY) !== (surfaceY(s, x) === s.groundY) ||
      (surfaceY(s, x) === s.groundY && (from < s.width / 2) !== (x < s.width / 2))) {
    t.rolling = false;
    return;
  }
  const left = Math.min(from, x);
  const right = Math.max(from, x);
  let area = b ? Math.PI * b.r * b.r : t.area;
  for (let i = Math.floor(left / COL); i * COL < right; i++) {
    const width = Math.min(right, (i + 1) * COL) - Math.max(left, i * COL);
    const center = (i + 0.5) * COL;
    if (Math.abs(surfaceY(s, center) - surfaceY(s, x)) > s.roofH) continue;
    const taken = Math.min(pile[i] * COL, width * 14, Math.max(0, Math.PI * 36 * 36 - area));
    pile[i] -= taken / COL;
    area += taken;
  }
  t.area = area;
  t.x = x;
  t.y = y;
  const r = Math.sqrt(area / Math.PI);
  const top = snowTop(s, pile, x);
  // Use the mean radius during growth and the distance along the roof slope.
  const slope = surfaceY(s, x) === s.groundY ? 0 : s.roofH / (s.houseW / 2 + s.overhang);
  const travel = (x - from) * Math.hypot(1, slope);
  if (b) {
    b.angle = (b.angle ?? 0) + 2 * travel / (b.r + r);
    b.r = r;
    b.x = x;
    b.y = top - r * 0.8;
  } else if (r >= 3) {
    t.held = balls.length;
    balls.push({ x, y: top - r * 0.8, r, vy: 0, angle: travel / r });
  }
}

export function updateBalls(s: Scene, pile: number[], balls: Ball[], t: Touch, dt: number) {
  'worklet';
  balls.forEach((b, n) => {
    if (n === t.held) {
      b.vy = 0;
      return;
    }
    b.vy += 900 * dt;
    b.y += b.vy * dt;

    // rest on another ball
    balls.forEach((o, m) => {
      const gap = (b.r + o.r) * 0.85;
      if (m !== n && m !== t.held && o.y > b.y && Math.abs(o.x - b.x) < o.r * 0.8 && b.y > o.y - gap) {
        b.y = o.y - gap;
        b.vy = 0;
      }
    });

    // rest on the roof or ground
    const floor = snowTop(s, pile, b.x) - b.r * 0.8;
    if (b.y > floor) {
      b.y = floor;
      b.vy = 0;
    }
  });
}
export function dragBall(scene: Scene, pile: number[], balls: Ball[], t: Touch, x: number, y: number) {
  'worklet';
  const b = balls[t.held];
  if (b && !t.rolling) {
    t.rolling = Math.abs(b.y + b.r * 0.8 - snowTop(scene, pile, b.x)) < 3 &&
      nearSnow(scene, pile, x, y) && Math.abs(x - t.x) > Math.abs(y - t.y);
  }
  if (t.rolling) {
    roll(scene, pile, balls, t, x, y);
    if (t.rolling) return true;
  }
  t.x = x;
  t.y = y;
  if (b) {
    b.x = x;
    b.y = y;
    return true;
  }
  return false;
}
