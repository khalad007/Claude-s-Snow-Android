import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { Scene, surfaceY } from '../scene';

export function Snowfall({ scene }: { scene: Scene }) {
  const [initial] = useState(() =>
    Array.from({ length: 150 }, () => ({
      x: Math.random() * scene.width,
      y: Math.random() * scene.height * 0.5,
      r: 1 + Math.random() * 2,
    }))
  );
  const flakes = useSharedValue(initial);
  const tick = useSharedValue(0);

  useFrameCallback((frame) => {
    const dt = Math.min(33, frame.timeSincePreviousFrame ?? 16) / 1000;
    for (const f of flakes.value) {
      f.y += (25 + f.r * 20) * dt;
      if (f.y >= surfaceY(scene, f.x)) {
        f.x = Math.random() * scene.width;
        f.y = -5;
      }
    }
    tick.value += 1;
  });

  const path = useDerivedValue(() => {
    tick.value; // redraw every frame
    return flakes.value
      .map(({ x, y, r }) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`)
      .join('');
  });

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <Canvas style={{ flex: 1 }}>
        <Path path={path} color="white" />
      </Canvas>
    </View>
  );
}