import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ball } from './balls';

const KEY = 'snow-night:balls';

export async function loadBalls(): Promise<Ball[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  } catch {
    return [];
  }
}

export function saveBalls(balls: Ball[]) {
  // Rebuild contacts and sleep state against the current pile after loading.
  const saved = balls.map(({ x, y, r, angle, vx, vy, omega }) => ({ x, y, r, angle, vx, vy, omega }));
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(console.warn);
}