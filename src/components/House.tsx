import { StyleSheet, View } from 'react-native';
import { Scene } from '../scene';

export function House({ scene: s }: { scene: Scene }) {
  const half = s.houseW / 2 + s.overhang;

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* roof: a triangle made from borders */}
      <View style={{
        position: 'absolute', left: s.width / 2 - half, top: s.eaveY - s.roofH,
        width: 0, height: 0,
        borderLeftWidth: half, borderRightWidth: half, borderBottomWidth: s.roofH,
        borderLeftColor: 'transparent', borderRightColor: 'transparent',
        borderBottomColor: '#a4493d',
      }} />
      {/* walls */}
      <View style={{
        position: 'absolute', left: s.houseX, top: s.eaveY,
        width: s.houseW, height: s.wallH, backgroundColor: '#d9a066',
      }}>
        <View style={styles.window} />
        <View style={styles.door} />
      </View>
      {/* ground */}
      <View style={{
        position: 'absolute', left: 0, right: 0, top: s.groundY, bottom: 0,
        backgroundColor: '#3d4a6b',
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    position: 'absolute', left: 24, top: 28, width: 40, height: 40,
    borderRadius: 6, backgroundColor: '#ffe08a',
  },
  door: {
    position: 'absolute', right: 32, bottom: 0, width: 44, height: 70,
    borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#6b3f2a',
  },
});