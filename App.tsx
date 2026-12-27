import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { PromptBox } from './src/components/PromptBox';
import { Stars } from './src/components/Stars';
import { colors } from './src/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <Stars />
        <KeyboardAvoidingView style={styles.content} behavior="padding">
          <Text style={styles.title}>✦ Hello, night owl</Text>
          <PromptBox />
        </KeyboardAvoidingView>
      </SafeAreaView>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sky },
  content: { flex: 1, justifyContent: 'center', padding: 20, gap: 24 },
  title: { color: colors.text, fontSize: 30, textAlign: 'center' },
});