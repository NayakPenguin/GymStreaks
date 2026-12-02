import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { KEYBOARD_BEHAVIOR } from '../lib/useBackHandler';
import { isDefaultName, nameTaken, uniqueName } from '../lib/workoutNames';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  name: string; // current name in the editor
  otherNames: string[]; // names of the user's other workouts
  onDone: (name: string) => void; // the name to keep (always unique)
  onCancel: () => void; // stay in the editor
};

// Asks for a proper, unique name before leaving the editor or starting a new workout:
// "New Workout" gets a nudge to rename; a name that's already used must change (or take the next free "Name 2").
export default function NameWorkoutDialog({ name, otherNames, onDone, onCancel }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [value, setValue] = useState(name.trim());
  const trimmed = value.trim();
  const taken = nameTaken(trimmed, otherNames);
  const startedTaken = nameTaken(name, otherNames);
  const suggestion = uniqueName(trimmed || 'Workout', otherNames);
  const error = !trimmed ? 'Give your workout a name.' : taken ? `You already have a workout called “${trimmed}”.` : '';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <View style={styles.backdrop}>
          <Pressable style={styles.fill} onPress={onCancel} accessibilityLabel="Keep editing" />
          <View style={styles.card}>
            <Text style={styles.title}>{startedTaken ? 'This name is taken' : 'Name your workout'}</Text>
            <Text style={styles.body}>
              {startedTaken
                ? 'Each workout needs its own name so your history stays clear. Pick another one.'
                : 'A clear name (Push Day, Legs A…) makes it easy to pick the right plan later.'}
            </Text>
            <TextInput
              value={value}
              onChangeText={setValue}
              autoFocus
              selectTextOnFocus
              maxLength={40}
              placeholder="e.g. Push Day"
              placeholderTextColor={colors.text3}
              style={[styles.input, !!error && styles.inputError]}
              returnKeyType="done"
              onSubmitEditing={() => !error && onDone(trimmed)}
              accessibilityLabel="Workout name"
            />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable onPress={() => onDone(trimmed)} disabled={!!error} style={[styles.primary, !!error && { opacity: 0.4 }]} accessibilityRole="button">
              <Text style={styles.primaryText}>Save name</Text>
            </Pressable>
            {taken ? (
              <Pressable onPress={() => onDone(suggestion)} style={styles.secondary} accessibilityRole="button">
                <Text style={styles.secondaryText}>Use “{suggestion}”</Text>
              </Pressable>
            ) : (
              isDefaultName(trimmed) && (
                <Pressable onPress={() => onDone(trimmed)} style={styles.secondary} accessibilityRole="button">
                  <Text style={styles.secondaryText}>Keep “{trimmed}”</Text>
                </Pressable>
              )
            )}
            <Pressable onPress={onCancel} style={styles.secondary} hitSlop={6} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: colors.text2 }]}>Keep editing</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,10,8,0.55)', justifyContent: 'center', padding: 22 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  card: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 20, gap: 8, width: '100%', maxWidth: 460, alignSelf: 'center' },
  title: { fontFamily: font.extrabold, fontSize: 20, color: colors.text },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.text2 },
  input: { height: 52, marginTop: 6, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.bg, fontFamily: font.bold, fontSize: 17, color: colors.text },
  inputError: { borderColor: colors.danger },
  error: { fontFamily: font.semibold, fontSize: 12.5, color: colors.danger },
  primary: { marginTop: 8, height: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
  secondary: { height: 40, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: font.bold, fontSize: 14, color: colors.text },
}));
