import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { Scene, surfaceY } from '../scene';
import { getWind } from '../wind';
import { addSnow, COL, pilePath, smooth, snowTop } from '../snowPile';

export function Snowfall({ scene }: { scene: Scene }) {
  const [initial] = useState(() =>
    Array.from({ length: 150 }, () => ({
      x: Math.random() * scene.width,
      y: Math.random() * scene.height * 0.5,
      r: 1 + Math.random() * 2,
      vx: 0,
      phase: Math.random() * Math.PI * 2,
    }))
  );
  const flakes = useSharedValue(initial);
  const time = useSharedValue(0);
  const pile = useSharedValue<number[]>(new Array(Math.ceil(scene.width / COL)).fill(0));

  useFrameCallback((frame) => {
    const dt = Math.min(33, frame.timeSincePreviousFrame ?? 16) / 1000;
    const wind = getWind(time.value);

    for (const f of flakes.value) {
      // bigger flakes react to the wind a bit faster
      f.vx += (wind - f.vx) * dt * f.r * 0.8;
      f.x += (f.vx + Math.sin(time.value * 2 + f.phase) * 12) * dt;
      f.y += (25 + f.r * 20) * dt;

      // leave one side, come back on the other
      f.x = (f.x + scene.width) % scene.width;

      if (f.y >= snowTop(scene, pile.value, f.x)) {
        addSnow(scene, pile.value, f.x, f.r * 0.8);
        f.x = Math.random() * scene.width;
        f.y = -5;
      }
    }
    smooth(scene, pile.value);
    time.value += dt;
  });

  const path = useDerivedValue(() => {
    time.value; // redraw every frame
    return flakes.value
      .map(({ x, y, r }) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`)
      .join('');
  });
    const snow = useDerivedValue(() => {
    time.value; // redraw every frame
    return pilePath(scene, pile.value);
  });

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <Canvas style={{ flex: 1 }}>
                <Path path={snow} color="#eef4ff" />
        <Path path={path} color="white" />
      </Canvas>
    </View>
  );
}