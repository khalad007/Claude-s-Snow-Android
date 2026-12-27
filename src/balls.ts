import { Scene } from './scene';
import { COL, dig, snowTop } from './snowPile';

export type Ball = { x: number; y: number; r: number; vy: number };
export type Touch = {
  down: boolean; moved: boolean; x: number; y: number; still: number; held: number;
};

export function updateBalls(s: Scene, pile: number[], balls: Ball[], t: Touch, dt: number) {
  'worklet';
  if (t.down && !t.moved) {
    t.still += dt;
    const top = snowTop(s, pile, t.x);
    const onSnow =
      (pile[Math.floor(t.x / COL)] ?? 0) > 3 &&
      t.y > top - 30 && (t.y < top + 40 || t.y > s.groundY - 30);

    // hold still on the snow to scoop a new ball
    if (t.held === -1 && t.still > 0.35 && onSnow && balls.length < 12) {
      balls.push({ x: t.x, y: top - 8, r: 8, vy: 0 });
      t.held = balls.length - 1;
    }
    // keep holding to grow it, as long as there is snow to take
    const b = balls[t.held];
    if (b && b.r < 36 && dig(s, pile, b.x, snowTop(s, pile, b.x), 24) > 0) {
      b.r += dt * 14;
    }
  }

  balls.forEach((b, n) => {
    if (n === t.held) {
      if (t.moved) {
        b.x = t.x;
        b.y = t.y;
      }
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