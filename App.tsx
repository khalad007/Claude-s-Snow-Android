import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { House } from './src/components/House';
import { Snowfall } from './src/components/Snowfall';
import { Stars } from './src/components/Stars';
import { getScene } from './src/scene';
import { colors } from './src/theme';

export default function App() {
  const { width, height } = useWindowDimensions();
  const scene = getScene(width, height);

  return (
    <View style={styles.screen}>
      <Stars />
      <House scene={scene} />
      <Snowfall scene={scene} />
      <Text style={styles.title}>✦ Hello, night owl</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sky },
  title: { color: colors.text, fontSize: 30, textAlign: 'center', marginTop: 100 },
});