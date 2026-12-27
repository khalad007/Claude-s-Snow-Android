import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { Scene } from '../scene';
import { addSnow, COL, dig, pilePath, smooth, snowTop } from '../snowPile';
import { getWind } from '../wind';

export function Snowfall({ scene }: { scene: Scene }) {
  const [initial] = useState(() =>
    Array.from({ length: 150 }, () => ({
      x: Math.random() * scene.width,
      y: Math.random() * scene.height * 0.5,
      r: 1 + Math.random() * 2,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
    }))
  );
  const flakes = useSharedValue(initial);
  const time = useSharedValue(0);
  const lastX = useSharedValue(0);
  const pile = useSharedValue<number[]>(new Array(Math.ceil(scene.width / COL)).fill(0));

  useFrameCallback((frame) => {
    const dt = Math.min(33, frame.timeSincePreviousFrame ?? 16) / 1000;
    const wind = getWind(time.value);

    for (const f of flakes.value) {
      f.vx += (wind - f.vx) * dt * f.r * 0.8;
      // thrown flakes slow down, then fall again
      f.vy += (25 + f.r * 20 - f.vy) * dt * 2;
      f.x += (f.vx + Math.sin(time.value * 2 + f.phase) * 12) * dt;
      f.y += f.vy * dt;
      f.x = (f.x + scene.width) % scene.width;

      if (f.vy > 0 && f.y >= snowTop(scene, pile.value, f.x)) {
        addSnow(scene, pile.value, f.x, f.r * 0.8);
        f.x = Math.random() * scene.width;
        f.y = -5;
      }
    }
    smooth(scene, pile.value);
    time.value += dt;
  });

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      lastX.value = e.x;
    })
    .onUpdate((e) => {
      const swipe = e.x - lastX.value;
      lastX.value = e.x;

      let puffs = Math.min(12, Math.floor(dig(scene, pile.value, e.x, e.y, 30) / 3));
      for (const f of flakes.value) {
        if (puffs <= 0) break;
        if (f.vy < 0) continue; // already flying
        f.x = e.x + (Math.random() - 0.5) * 40;
        f.y = snowTop(scene, pile.value, f.x) - 6;
        f.vx = swipe * 12 + (Math.random() - 0.5) * 100;
        f.vy = -80 - Math.random() * 180;
        puffs--;
      }
    });

  const path = useDerivedValue(() => {
    time.value; // redraw every frame
    return flakes.value
      .map(({ x, y, r }) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`)
      .join('');
  });

  const snow = useDerivedValue(() => {
    time.value;
    return pilePath(scene, pile.value);
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <Canvas style={{ flex: 1 }}>
          <Path path={snow} color="#eef4ff" />
          <Path path={path} color="white" />
        </Canvas>
      </View>
    </GestureDetector>
  );
}