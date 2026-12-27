import { Scene, surfaceY } from './scene';

export const COL = 6; // width of one snow column

function isRoof(s: Scene, x: number) {
  'worklet';
  return Math.abs(x - s.width / 2) < s.houseW / 2 + s.overhang;
}

// Where a flake hits: the roof or ground, minus the snow already there
export function snowTop(s: Scene, pile: number[], x: number) {
  'worklet';
  return surfaceY(s, x) - (pile[Math.floor(x / COL)] ?? 0);
}

export function addSnow(s: Scene, pile: number[], x: number, amount: number) {
  'worklet';
  const i = Math.floor(x / COL);
  const max = isRoof(s, x) ? 18 : 60;
  if (i >= 0 && i < pile.length) pile[i] = Math.min(max, pile[i] + amount);
}

// Tall columns slide into their neighbours, so the pile looks soft
export function smooth(s: Scene, pile: number[]) {
  'worklet';
  for (let i = 0; i < pile.length - 1; i++) {
    // don't slide snow between the roof and the ground
    if (isRoof(s, i * COL + COL / 2) !== isRoof(s, (i + 1) * COL + COL / 2)) continue;
    const move = (pile[i] - pile[i + 1]) * 0.1;
    pile[i] -= move;
    pile[i + 1] += move;
  }
}

// Draw each section (ground, roof, ground) as its own shape
export function pilePath(s: Scene, pile: number[]) {
  'worklet';
  let d = '';
  let start = 0;
  for (let i = 1; i <= pile.length; i++) {
    const changed =
      i === pile.length ||
      isRoof(s, i * COL + COL / 2) !== isRoof(s, start * COL + COL / 2);
    if (!changed) continue;

    let top = '';
    let bottom = '';
    for (let j = start; j < i; j++) {
      const x = j * COL + COL / 2;
      const base = surfaceY(s, x);
      top += `${j === start ? 'M' : 'L'}${x} ${base - pile[j]}`;
      bottom = `L${x} ${base + 1}` + bottom;
    }
    d += top + bottom + 'Z';
    start = i;
  }
  return d;
}

// Remove snow under the finger and return how much was removed
export function dig(s: Scene, pile: number[], x: number, y: number, radius: number) {
  'worklet';
  let taken = 0;
  const from = Math.max(0, Math.floor((x - radius) / COL));
  const to = Math.min(pile.length - 1, Math.floor((x + radius) / COL));
  for (let i = from; i <= to; i++) {
    const top = surfaceY(s, i * COL + COL / 2) - pile[i];
    if (y + radius > top) {
      const cut = Math.min(pile[i], y + radius - top, 6);
      pile[i] -= cut;
      taken += cut;
    }
  }
  return taken;
}