import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { House } from './src/components/House';
import { Snowfall } from './src/components/Snowfall';
import { Stars } from './src/components/Stars';
import { getScene } from './src/scene';
import { colors } from './src/theme';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function App() {
  const { width, height } = useWindowDimensions();
  const scene = getScene(width, height);

  return (
    <GestureHandlerRootView style={styles.screen}>
      <Stars />
      <House scene={scene} />
      <Snowfall scene={scene} />
      <Text style={styles.title}>✦ Hello, night owl</Text>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sky },
  title: { color: colors.text, fontSize: 30, textAlign: 'center', marginTop: 100 },
});