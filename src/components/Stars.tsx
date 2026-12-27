import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

export function Stars() {
  // useState with a function creates the stars only once
  const [stars] = useState(() =>
    Array.from({ length: 60 }, (_, id) => ({
      id,
      left: `${Math.random() * 100}%` as const,
      top: `${Math.random() * 100}%` as const,
      size: 1 + Math.random() * 2,
    }))
  );

  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      {stars.map(({ id, left, top, size }) => (
        <View
          key={id}
          style={{
            position: 'absolute', left, top,
            width: size, height: size, borderRadius: size,
            backgroundColor: 'white', opacity: 0.6,
          }}
        />
      ))}
    </View>
  );
}