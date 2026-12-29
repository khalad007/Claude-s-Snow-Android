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

const { ballPaths } = require('../src/ballPaths.ts');
function pair(radius, offset = 0) {
  const base = ball(55, 670, 10);
  const top = ball(55 + offset, 670 - Math.sqrt((radius + 10)**2 - offset**2), radius);
  return [base, top];
}

for (const radius of [7, 10, 13.99]) {
  const stack = pair(radius);
  run(stack, 360);
  assert.equal(stack.length, 2);
  assert(stack.every(b => b.sleeping && !b.squash));
  assert.equal(pieces.length, 0);
}

for (const reverse of [true, false]) {
  const stack = pair(14, 1.5);
  const [base, top] = stack;
  const before = ballPaths([base]).body;
  const startY = top.y;
  if (reverse) stack.reverse();
  run(stack, 24);
  assert.equal(stack.length, 2);
  assert(base.squash > 0.4 && base.squash < 0.7);
  assert.notEqual(ballPaths([base]).body, before);
  assert(top.y > startY && top.r === 14);
  assert.equal(pieces.length, 0);
  run(stack, 24);
  assert.equal(stack.length, 1);
  assert.equal(stack[0], top);
  assert(pieces.length > 0);
  run(stack, 120);
  assert.equal(top.y, 666);
  assert.equal(pieces.length, 0);
}

for (const side of [-1, 1]) {
  const stack = pair(18, 6 * side);
  const [base] = stack;
  run(stack, 2);
  assert(base.vx * side < -100);
  run(stack, 60);
  assert.equal(stack.length, 2);
  assert.equal(pieces.length, 0);
}

const fallingStack = pair(18, 6);
fallingStack[1].y -= 50;
let peakSpeed = 0;
run(fallingStack, 80, () => {
  peakSpeed = Math.max(peakSpeed, -(fallingStack[0].vx ?? 0));
});
assert(peakSpeed > 100 && fallingStack.length === 2);
assert.equal(pieces.length, 0);

const picked = pair(18);
run(picked, 20);
assert(picked[0].squash > 0);
for (let i = 0; i < 120; i++) {
  advance(s, pile, picked, { held: 1 }, 1 / 120, pieces);
}
assert.equal(picked.length, 2);
assert.equal(picked[0].squash, 0);
release(picked[1], 0, 0);
run(picked, 20);
assert.equal(picked.length, 2);
run(picked, 30);
assert.equal(picked.length, 1);
run(picked, 120);

for (const resume of [true, false]) {
  const saved = pair(20);
  if (resume) advance(s, pile, saved, { held: -1 }, 10, pieces);
  else for (const b of saved) b.restoring = true;
  run(saved, 600);
  assert.equal(saved.length, 2);
  assert.equal(saved[0].squash, 0);
  release(saved[1], 0, 0);
  run(saved, 60);
  assert.equal(saved.length, 1);
  run(saved, 120);
}

const { snowmanPaths, updateSnowmen } = require('../src/snowman.ts');
const { CENTER_TOLERANCE } = require('../src/physics.ts');
const blank = { eyes: '', nose: '', scarf: '', arms: '' };
function column(radii) {
  let y = s.groundY;
  return radii.map(r => {
    const b = ball(45, y - r, r);
    y -= r * 2;
    return b;
  });
}

for (const radii of [[14, 14], [20, 14, 10]]) {
  const stack = column(radii);
  const head = stack.at(-1);
  stack.reverse();
  run(stack, 95);
  assert.deepEqual(snowmanPaths(stack), blank);
  run(stack, 1);
  const paths = snowmanPaths(stack);
  assert(Object.values(paths).every(path => path && !/NaN|undefined/.test(path)));
  assert.equal(stack.filter(b => b.face).length, 1);
  assert(head.face);
  assert.equal(ballPaths([head]).marks, '');
  head.angle = Math.PI;
  assert.deepEqual(snowmanPaths(stack), paths);

  // Minor jitter and a temporary support change do not erase the face.
  head.x += 0.4;
  head.supported = false;
  head.vx = 6;
  updateSnowmen(stack, -1, 1 / 120, CENTER_TOLERANCE);
  assert(head.face);
  assert.notEqual(snowmanPaths(stack).eyes, paths.eyes);
  head.x -= 0.4;
  head.vx = 0;
  run(stack, 4);
  assert(head.face);

  const saved = stack.map(({ x, y, r, angle }) =>
    ({ x, y: y - 40, r, angle, vy: 0, restoring: true }));
  run(saved, 240);
  assert(saved[0].face);
  assert.equal(saved.length, radii.length);
  for (let held = 0; held < stack.length; held++) {
    updateSnowmen(stack, held, 0, CENTER_TOLERANCE);
    assert.deepEqual(snowmanPaths(stack), blank);
    assert(ballPaths([head]).marks);
    run(stack, 95);
    assert(!head.face);
    run(stack, 1);
    assert(head.face);
  }
  head.vx = 150;
  run(stack, 1);
  assert.deepEqual(snowmanPaths(stack), blank);
}

for (const radii of [[12], [10, 11], [14, 10, 11], [16, 14, 12, 10]]) {
  const invalid = column(radii);
  run(invalid, 240);
  assert.deepEqual(snowmanPaths(invalid), blank);
}
const shrinking = column([20, 15, 10]);
run(shrinking, 120);
assert(shrinking[2].face);
shrinking[1].squash = 0.1;
updateSnowmen(shrinking, -1, 1 / 120, CENTER_TOLERANCE);
assert.deepEqual(snowmanPaths(shrinking), blank);
shrinking[1].squash = 0;
run(shrinking, 120);
assert(shrinking[2].face);
release(shrinking[2], 0, 1600);
run(shrinking, 1);
assert.equal(shrinking.length, 2);
assert.deepEqual(snowmanPaths(shrinking), blank);
run(shrinking, 100);
assert(shrinking[1].face);
const offsetStack = column([20, 15, 10]);
offsetStack[1].x += 2;
offsetStack[2].x += 4;
run(offsetStack, 120);
assert(offsetStack[2].face);
const reloaded = offsetStack.map(({ x, y, r }) => ({ x, y: y - 40, r, vy: 0, restoring: true }));
run(reloaded, 240);
assert(reloaded[2].face);
console.log('Physics, breakage, stack weight and snowman checks passed');
