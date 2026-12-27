// Sideways wind speed (pixels per second) at a given time
export function getWind(time: number) {
  'worklet';
  const breeze = Math.sin(time * 0.3) * 15;
  // the power of 8 keeps gusts short, with calm in between
  const gust = Math.pow(Math.max(0, Math.sin(time * 0.45)), 8) * 130;
  return breeze + gust;
}