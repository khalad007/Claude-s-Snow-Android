import { advance, release, type Piece } from '../physics';
import { ballPaths } from '../ballPaths';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Canvas, Path } from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { Scene } from "../scene";
import { addSnow, COL, dig, pilePath, smooth, snowTop } from "../snowPile";
import { getWind } from "../wind";
import { Ball, nearSnow, dragBall, Touch } from "../balls";
import { snowmanPaths } from '../snowman';

import { scheduleOnRN } from 'react-native-worklets';
import { loadBalls, saveBalls } from '../storage';

export function Snowfall({ scene }: { scene: Scene }) {
  const [initial] = useState(() =>
    Array.from({ length: 150 }, () => ({
      x: Math.random() * scene.width,
      y: Math.random() * scene.height * 0.5,
      r: 1 + Math.random() * 2,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
    })),
  );
  const flakes = useSharedValue(initial);
  const remainder = useSharedValue(0);
  const time = useSharedValue(0);
  const lastX = useSharedValue(0);
  const pile = useSharedValue<number[]>(
    new Array(Math.ceil(scene.width / COL)).fill(0),
  );
  const pieces = useSharedValue<Piece[]>([]);
  const balls = useSharedValue<Ball[]>([]);
    const parts = useDerivedValue(() => {
    time.value;
    return snowmanPaths(balls.value);
  });
  const eyes = useDerivedValue(() => parts.value.eyes);
  const nose = useDerivedValue(() => parts.value.nose);
  const scarf = useDerivedValue(() => parts.value.scarf);
  const arms = useDerivedValue(() => parts.value.arms);
  const touch = useSharedValue<Touch>({
    x: 0, y: 0, held: -1, rolling: false, area: 0,
  });
    const ready = useSharedValue(false);
  const sinceSave = useSharedValue(0);

  useEffect(() => {
    loadBalls().then((saved) => {
      balls.value = saved;
      ready.value = true;
    });
  }, []);

  const reset = () => {
    touch.value = { x: 0, y: 0, rolling: false, area: 0, held: -1 };
    balls.value = [];
    pieces.value = [];
    pile.value = new Array(Math.ceil(scene.width / COL)).fill(0);
    saveBalls([]);
  };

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
    remainder.value = advance(scene, pile.value, balls.value, touch.value,
      remainder.value + (frame.timeSincePreviousFrame ?? 16) / 1000, pieces.value);
    // save every 3 seconds, after the old snowmen have loaded
    sinceSave.value += dt;
    if (ready.value && sinceSave.value > 3) {
      sinceSave.value = 0;
      scheduleOnRN(saveBalls, balls.value);
    }
    time.value += dt;
  });

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      lastX.value = e.x;
      const held = balls.value.findIndex(
        (b) => Math.hypot(b.x - e.x, b.y - e.y) < b.r + 10,
      );
      touch.value = {
        x: e.x, y: e.y, held, area: 0,
        rolling: held < 0 && balls.value.length < 12 &&
          nearSnow(scene, pile.value, e.x, e.y),
      };
    })
    .onUpdate((e) => {
      const swipe = e.x - lastX.value;
      lastX.value = e.x;
      const t = touch.value;
      if (Math.hypot(e.translationX, e.translationY) <= 8 &&
          t.area === 0 && t.held < 0) return;
      if (dragBall(scene, pile.value, balls.value, t, e.x, e.y)) return;

      let puffs = Math.min(
        12,
        Math.floor(dig(scene, pile.value, e.x, e.y, 30) / 3),
      );
      for (const f of flakes.value) {
        if (puffs <= 0) break;
        if (f.vy < 0) continue;
        f.x = e.x + (Math.random() - 0.5) * 40;
        f.y = snowTop(scene, pile.value, f.x) - 6;
        f.vx = swipe * 12 + (Math.random() - 0.5) * 100;
        f.vy = -80 - Math.random() * 180;
        puffs--;
      }
    })
    .onFinalize((e, success) => {
      release(balls.value[touch.value.held], success ? e.velocityX : 0, success ? e.velocityY : 0);
      touch.value.rolling = false;
      touch.value.held = -1;
    });

  const path = useDerivedValue(() => {
    time.value; // redraw every frame
    return flakes.value
      .map(
        ({ x, y, r }) =>
          `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
      )
      .join("");
  });

  const snow = useDerivedValue(() => {
    time.value;
    return pilePath(scene, pile.value);
  });
  const shapes = useDerivedValue(() => {
    time.value;
    return ballPaths(balls.value);
  });
  const snowballs = useDerivedValue(() => shapes.value.body);
  // Batch fragments into four opacity levels, independent of piece count.
  const debris = useDerivedValue(() => {
    void time.value;
    const paths = ['', '', '', ''];
    for (const { x, y, r, life } of pieces.value) {
      const level = Math.min(3, Math.floor(life * 10));
      const size = r * Math.min(1, life * 4);
      paths[level] += `M${x-size} ${y}l${size*0.7} ${-size} ${size*1.3} ${size*0.6} ${-size*0.4} ${size*1.3}Z`;
    }
    return paths;
  });
  const faint = useDerivedValue(() => debris.value[0]);
  const dim = useDerivedValue(() => debris.value[1]);
  const light = useDerivedValue(() => debris.value[2]);
  const fresh = useDerivedValue(() => debris.value[3]);
  const marks = useDerivedValue(() => shapes.value.marks);

  return (
    <>
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <Canvas style={{ flex: 1 }}>
          <Path path={snow} color="#eef4ff" />
          <Path path={path} color="white" />
          <Path path={snowballs} color="#ffffff" />
          <Path path={marks} color="#b6cce4" />
          <Path
            path={snowballs}
            color="#b8c7e0"
            style="stroke"
            strokeWidth={2}
            />
                    <Path path={arms} color="#6b3f2a" style="stroke" strokeWidth={3} strokeCap="round" />
          <Path path={scarf} color="#e07a5f" style="stroke" strokeWidth={6} strokeCap="round" />
          <Path path={eyes} color="#1b1b1b" />
          <Path path={nose} color="#f28c28" />
          <Path path={fresh} color="white" />
          <Path path={light} color="white" opacity={0.75} />
          <Path path={dim} color="white" opacity={0.5} />
          <Path path={faint} color="white" opacity={0.25} />
        </Canvas>
      </View>
    </GestureDetector>
          <Pressable style={styles.reset} onPress={reset}>
        <Text style={styles.resetText}>Reset</Text>
      </Pressable>
            </>
  );
}

const styles = StyleSheet.create({
  reset: {
    position: 'absolute', bottom: 48, alignSelf: 'center',
    paddingHorizontal: 24, paddingVertical: 10,
    borderRadius: 20, backgroundColor: '#e07a5f',
  },
  resetText: { color: 'white', fontSize: 16 },
});
