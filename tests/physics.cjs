const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (mod, path) => mod._compile(ts.transpileModule(
  fs.readFileSync(path, 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
).outputText, path);

const { advance, release, moveHeld } = require('../src/physics.ts');
const { getScene, surfaceY } = require('../src/scene.ts');
const s = getScene(420, 800);
const pile = Array(70).fill(0);
const ball = (x, y, r) => ({ x, y, r, vy: 0 });
function run(balls, ticks, check = () => {}) {
  for (let i = 0; i < ticks; i++) {
    advance(s, pile, balls, { held: -1 }, 1 / 120);
    for (const b of balls) {
      assert(b.x >= b.r - 0.001 && b.x <= s.width - b.r + 0.001);
      assert(b.y <= s.groundY - b.r + 0.001);
    }
    check();
  }
}

for (const reverse of [false, true]) {
  const base = ball(45, 660, 20);
  const mid = ball(48, 620, 15);
  const head = ball(50, 591, 10);
  const stack = reverse ? [head, mid, base] : [base, mid, head];
  run(stack, 240);
  assert(stack.every(b => b.sleeping));
  const positions = () => stack.map(b => [b.x, b.y, b.angle]);
  const rest = positions();
  run(stack, 1200, () => assert.deepEqual(positions(), rest));
  assert.equal(mid.x, 48);
  pile[7] = 5;
  const y = head.y;
  run(stack, 1);
  assert(head.y < y && !head.sleeping);
  pile[7] = 0;
  run(stack, 120);
  assert(Math.abs(head.y - y) < 0.001);
  run([head, base], 60);
  assert(head.y > y + 20);
}

const low = ball(36, 660, 20);
const high = ball(45, 628, 12);
run([low, high], 360);
assert(high.y > 665 && Math.abs(high.angle) > 0.5);
for (const side of [-1, 1]) {
  const x = 210 + side * 45;
  const b = ball(x, 320, 5);
  release(b, 0, 9000);
  let hit = false;
  run([b], 600, () => {
    if (Math.abs(b.x - 210) < 130) {
      assert(b.y <= surfaceY(s, b.x) - b.r + 0.01);
      if (side * b.vx > 50) hit = true;
    }
  });
  assert(hit && b.sleeping && b.y === 675);
}
const slow = ball(40, 100, 10);
advance(s, pile, [slow], { held: -1 }, 60);
assert(slow.y < 101);
const held = ball(165, 340, 12);
moveHeld(s, pile, [held], held, 165, 540);
assert(held.y < surfaceY(s, held.x) - 11);
const projectile = ball(30, 180, 3);
const target = ball(85, 180, 3);
release(projectile, 4000, 0);
run([projectile, target], 6, () => {
  assert(target.x - projectile.x >= 5.999);
});
assert(target.vx > 0);
for (const sign of [-1, 1]) {
  const edge = ball(210 + sign * 190, 240, 10);
  release(edge, sign * 2400, 0);
  run([edge], 5);
  assert(edge.vx * sign < 0);
}
console.log('Physics checks passed');
