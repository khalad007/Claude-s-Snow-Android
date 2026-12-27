import { Ball } from './balls';

function isOn(a: Ball, b: Ball) {
  'worklet';
  return b.y > a.y && Math.abs(a.x - b.x) < b.r * 0.8 && b.y - a.y <= (a.r + b.r) * 0.85 + 2;
}

export function snowmanPaths(balls: Ball[]) {
  'worklet';
  let eyes = '';
  let nose = '';
  let scarf = '';
  let arms = '';

  for (const head of balls) {
    const body = balls.find((b) => b !== head && isOn(head, b));
    const covered = balls.some((b) => b !== head && isOn(b, head));
    if (!body || covered) continue;

    const { x, y, r } = head;
    for (const side of [-1, 1]) {
      const ex = x + side * r * 0.3;
      const e = Math.max(1.5, r * 0.1);
      eyes += `M${ex - e} ${y - r * 0.2}a${e} ${e} 0 1 0 ${2 * e} 0a${e} ${e} 0 1 0 ${-2 * e} 0Z`;

      const ax = body.x + side * body.r * 0.9;
      const tip = ax + side * body.r * 0.9;
      arms += `M${ax} ${body.y}L${tip} ${body.y - body.r * 0.5}`;
      arms += `M${ax + side * body.r * 0.5} ${body.y - body.r * 0.28}l${side * body.r * 0.1} ${-body.r * 0.35}`;
    }
    nose += `M${x} ${y}L${x + r * 0.9} ${y + r * 0.15}L${x} ${y + r * 0.28}Z`;
    scarf += `M${x - r * 0.7} ${y + r * 0.7}Q${x} ${y + r * 1.1} ${x + r * 0.7} ${y + r * 0.7}`;
    scarf += `M${x + r * 0.35} ${y + r * 0.9}l${r * 0.15} ${r * 0.8}`;
  }
  return { eyes, nose, scarf, arms };
}