import { moveHeld } from './physics';
import { Scene, surfaceY } from './scene';
import { COL, snowTop } from './snowPile';

// Older saves have no angle.
export type Ball = {
  x: number; y: number; r: number; vy: number; angle?: number; vx?: number; omega?: number;
  face?: boolean; stillTime?: number; columnSize?: number; level?: number; inColumn?: boolean;
  squash?: number; weightProtected?: boolean;
  impact?: number; restoring?: boolean;
  sleeping?: boolean; supported?: boolean; restX?: number; restY?: number;
  supportX?: number; supportY?: number; supportR?: number; supportChanged?: boolean;
};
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
    moveHeld(s, pile, balls, b, x, top - r * Math.hypot(1, slope));
  } else if (r >= 3) {
    t.held = balls.length;
    balls.push({ x, y: top - r * Math.hypot(1, slope), r, vy: 0, angle: travel / r });
    moveHeld(s, pile, balls, balls[t.held], x, top - r * Math.hypot(1, slope));
  }
}

export function dragBall(scene: Scene, pile: number[], balls: Ball[], t: Touch, x: number, y: number) {
  'worklet';
  const b = balls[t.held];
  if (b && !t.rolling) {
    t.rolling = Math.abs(b.y + b.r - snowTop(scene, pile, b.x)) < 3 &&
      nearSnow(scene, pile, x, y) && Math.abs(x - t.x) > Math.abs(y - t.y);
  }
  if (t.rolling) {
    roll(scene, pile, balls, t, x, y);
    if (t.rolling) return true;
  }
  t.x = x;
  t.y = y;
  if (b) {
    moveHeld(scene, pile, balls, b, x, y);
    return true;
  }
  return false;
}
