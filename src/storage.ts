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
  AsyncStorage.setItem(KEY, JSON.stringify(balls)).catch(console.warn);
}