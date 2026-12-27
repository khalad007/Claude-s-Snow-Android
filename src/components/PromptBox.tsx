import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';

export function PromptBox() {
  const [text, setText] = useState('');

  return (
    <View style={styles.box}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Write a winter wish..."
        placeholderTextColor={colors.muted}
        multiline
      />
      <Pressable style={styles.button} onPress={() => setText('')}>
        <Text style={styles.arrow}>↑</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.box, borderRadius: 16, padding: 12 },
  input: { color: colors.text, fontSize: 16, minHeight: 48 },
  button: {
    alignSelf: 'flex-end', width: 36, height: 36, borderRadius: 10,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  arrow: { color: colors.text, fontSize: 20 },
});