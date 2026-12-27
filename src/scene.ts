export function getScene(width: number, height: number) {
  const groundY = height - 120;
  const houseW = Math.min(220, width * 0.6);
  const wallH = 110;
  return {
    width, height, groundY, houseW, wallH,
    houseX: (width - houseW) / 2,
    roofH: 80,
    overhang: 20,
    eaveY: groundY - wallH,
  };
}

export type Scene = ReturnType<typeof getScene>;

// Height where a flake at x lands: the roof or the ground
export function surfaceY(s: Scene, x: number) {
  'worklet';
  const half = s.houseW / 2 + s.overhang;
  const dist = Math.abs(x - s.width / 2);
  return dist < half ? s.eaveY - s.roofH * (1 - dist / half) : s.groundY;
}