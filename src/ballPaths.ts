import { compression } from './physics';
import type { Ball } from './balls';

// Quadratic control points in ball-local coordinates, shared across frames.
const rim = [
  [1.07, 0], [0.85, 0.49], [0.55, 0.96], [0, 1.01],
  [-0.48, 0.85], [-0.97, 0.54], [-1, 0], [-0.91, -0.52],
  [-0.49, -0.84], [0, -1.12], [0.53, -0.89], [0.84, -0.48],
];

export function ballPaths(balls: Ball[]) {
  'worklet';
  let body = '';
  let marks = '';
  for (const ball of balls) {
    const { x, y, r, angle = 0 } = ball;
    const flatten = compression(ball);
    const c = r * Math.cos(angle);
    const s = r * Math.sin(angle);
    function point(u: number, v: number) {
      const px = x + (c * u - s * v) * (1 + flatten * 0.6);
      const py = y + r * flatten + (s * u + c * v) * (1 - flatten);
      return `${px} ${py}`;
    }
    for (let i = 0; i <= rim.length; i++) {
      const a = rim[(i + rim.length - 1) % rim.length];
      const b = rim[i % rim.length];
      const mid = point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      body += i === 0 ? `M${mid}` : `Q${point(a[0], a[1])} ${mid}`;
    }
    body += 'Z';
    if (ball.face) continue;
    // A curved patch and two small flecks make rotation readable on white snow.
    marks += `M${point(-0.73, 0.06)}Q${point(-0.68, 0.64)} ${point(-0.13, 0.71)}Q${point(-0.51, 0.43)} ${point(-0.73, 0.06)}Z`;
    for (const [u, v, size] of [[0.43, -0.4, 0.105], [0.23, -0.56, 0.06]]) {
      const d = r * size;
      marks += `M${point(u, v)}m${-d} 0a${d} ${d} 0 1 0 ${2*d} 0a${d} ${d} 0 1 0 ${-2*d} 0Z`;
    }
  }
  return { body, marks };
}
