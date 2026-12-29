const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (mod, path) => mod._compile(ts.transpileModule(
  fs.readFileSync(path, 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
).outputText, path);

const { advance, release, moveHeld, MAX_PIECES } = require('../src/physics.ts');
const { getScene, surfaceY } = require('../src/scene.ts');
const s = getScene(420, 800);
const pieces = [];
const pile = Array(70).fill(0);
const ball = (x, y, r) => ({ x, y, r, vy: 0 });
function run(balls, ticks, check = () => {}) {
  for (let i = 0; i < ticks; i++) {
    advance(s, pile, balls, { held: -1 }, 1 / 120, pieces);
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
  b.restoring = true; // Exercise the full rebound trajectory without breakage.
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
advance(s, pile, [slow], { held: -1 }, 60, pieces);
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

assert.equal(pieces.length, 0);
const gentle = ball(40, 590, 15);
run([gentle], 180);
assert.equal(gentle.r, 15);
release(gentle, 1600, 0);
run([gentle], 30);
assert.equal(gentle.r, 15);
assert.equal(pieces.length, 0);

const chipped = ball(40, 390, 15);
run([chipped], 96);
assert(chipped.r < 15 && chipped.r > 11);
assert(pieces.length > 0 && pieces.length < 10);
const remaining = chipped.r;
run([chipped], 180);
assert.equal(chipped.r, remaining);
assert.equal(pieces.length, 0);

for (const x of [40, 165, 255]) {
  const falling = [ball(x, 320, 10)];
  release(falling[0], 0, 2200);
  run(falling, 30);
  assert.equal(falling.length, 0);
  assert(pieces.length >= 10);
  const piece = pieces[0];
  const vy = piece.vy, life = piece.life;
  run([], 5);
  assert(piece.vy > vy && piece.life < life);
  run([], 120);
  assert.equal(pieces.length, 0);
}

const bottom = ball(40, 660, 20);
const top = ball(40, 604, 10);
const landing = [bottom, top];
release(top, 0, 1600);
run(landing, 5);
assert.deepEqual(landing, [bottom]);
assert.equal(bottom.r, 20);
run(landing, 120);
assert.equal(pieces.length, 0);

for (const resumed of [false, true]) {
  const saved = { ...ball(40, 220, 14), vy: 1900, restoring: !resumed };
  const restored = [saved];
  if (resumed) advance(s, pile, restored, { held: -1 }, 5, pieces);
  run(restored, 240);
  assert.equal(restored.length, 1);
  assert.equal(saved.r, 14);
  assert(saved.sleeping && !saved.restoring);
  release(saved, 0, 1700);
  run(restored, 2);
  assert.equal(restored.length, 0);
  run([], 120);
}

const selected = ball(370, 450, 12);
const batch = Array.from({ length: 6 }, (_, i) => ball(20 + i * 36, 668, 10));
for (const b of batch) release(b, 0, 1600);
const touch = { held: batch.length };
batch.push(selected);
advance(s, pile, batch, touch, 1 / 120, pieces);
assert.equal(batch.length, 1);
assert.equal(batch[touch.held], selected);
assert.equal(pieces.length, MAX_PIECES);
run([], 120);
assert.equal(pieces.length, 0);
console.log('Physics and breakage checks passed');
