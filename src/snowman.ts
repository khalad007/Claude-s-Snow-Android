import type { Ball } from './balls';

export const SNOWMAN_DELAY = 0.8;
const FORM_SPEED = 4;
const KEEP_SPEED = 22;

function above(top: Ball, bottom: Ball) {
  'worklet';
  return top.y < bottom.y && Math.abs(top.x - bottom.x) <= bottom.r * 0.45 &&
    bottom.y - top.y <= bottom.r + top.r + 1;
}

// Check complete columns, so a four-ball stack or an inverted size order
// cannot qualify by matching a smaller subset. Timers are transient.
export function updateSnowmen(balls: Ball[], held: number, dt: number, tolerance: number) {
  'worklet';
  for (const b of balls) b.inColumn = false;
  for (const base of balls) {
    if (balls.some(b => above(base, b))) continue;
    const middle = balls.find(b => above(b, base));
    if (!middle) continue;
    const third = balls.find(b => above(b, middle));
    if (third && balls.some(b => above(b, third))) continue;
    const column = third ? [base, middle, third] : [base, middle];
    const head = third ?? middle;
    const keeping = head.face && head.columnSize === column.length;
    let elapsed = SNOWMAN_DELAY;
    let valid = true;
    for (let i = 0; i < column.length; i++) {
      const b = column[i];
      const below = column[i - 1];
      if (b === balls[held] || b.squash || (!keeping && !b.supported) ||
          Math.hypot(b.vx ?? 0, b.vy) > (keeping ? KEEP_SPEED : FORM_SPEED) ||
          (below && (b.r > below.r ||
            Math.abs(b.x - below.x) > below.r * tolerance + (keeping ? 1 : 0)))) {
        valid = false;
        break;
      }
      const sameRole = b.columnSize === column.length && b.level === i;
      elapsed = Math.min(elapsed, sameRole ? b.stillTime ?? 0 : 0);
    }
    if (!valid) continue;
    elapsed = Math.min(SNOWMAN_DELAY, elapsed + dt);
    for (let i = 0; i < column.length; i++) {
      const b = column[i];
      b.inColumn = true;
      b.columnSize = column.length;
      b.level = i;
      b.stillTime = elapsed;
      b.face = b === head && elapsed >= SNOWMAN_DELAY - 1e-8;
    }
  }
  for (const b of balls) {
    if (b.inColumn) continue;
    b.stillTime = 0;
    b.face = false;
    b.columnSize = 0;
  }
}

export function snowmanPaths(balls: Ball[]) {
  'worklet';
  let eyes = '';
  let nose = '';
  let scarf = '';
  let arms = '';
  for (const head of balls) {
    if (!head.face) continue;
    const body = balls.find(b => above(head, b));
    if (!body) continue;
    // Use screen coordinates so facial features never inherit the roll angle.
    const { x, y, r } = head;
    const e = Math.max(0.8, r * 0.115);
    const w = body.r;
    for (const side of [-1, 1]) {
      const ex = x + side * r * 0.34;
      eyes += `M${ex - e} ${y - r * 0.22}a${e} ${e} 0 1 0 ${2 * e} 0a${e} ${e} 0 1 0 ${-2 * e} 0Z`;

      // Draw tapered twigs behind the body, including a short fork.
      const ax = body.x + side * w * 0.8;
      const ay = body.y - w * 0.08;
      const u = side * w;
      arms += `M${ax} ${ay}l${u * 1.02} ${-w * 0.61}l0 ${w * 0.12}l${-u * 1.02} ${w * 0.68}Z`;
      arms += `M${ax + u * 0.56} ${ay - w * 0.25}l${-u * 0.11} ${-w * 0.44}l${u * 0.1} 0l${u * 0.14} ${w * 0.4}Z`;
    }
    nose += `M${x - r * 0.1} ${y}L${x + r * 0.91} ${y + r * 0.14}L${x - r * 0.08} ${y + r * 0.29}Z`;
    const neck = y + r * 0.91;
    const cx = (x + body.x) / 2;
    const half = r * 0.76;
    const h = r * 0.32;
    scarf += `M${cx + half * 0.24} ${neck}l${r * 0.27} 0l${r * 0.24} ${r * 0.86}l${-r * 0.32} ${h * 0.22}Z`;
    scarf += `M${cx - half} ${neck - h * 0.6}q${half} ${h * 0.55} ${2 * half} 0q${h * 0.5} ${h * 0.5} 0 ${h}q${-half} ${h * 0.55} ${-2 * half} 0q${-h * 0.5} ${-h * 0.5} 0 ${-h}Z`;
  }
  return { eyes, nose, scarf, arms };
}
