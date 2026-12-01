import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { strToU8 } from 'fflate';
import { JSON_EXAMPLE, parseWorkoutFile, WorkoutFile } from '../exports/workoutFormat';
import { downloadFile, pickWorkoutJson } from '../exports/files';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { onClose: () => void; onImport: (file: WorkoutFile) => Promise<void>; guide?: boolean };
export default function WorkoutImport({ onClose, onImport, guide = false }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [source, setSource] = useState('');
  const [preview, setPreview] = useState<WorkoutFile | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const review = (text: string) => {
    setError(''); setPreview(null);
    try { setPreview(parseWorkoutFile(text)); } catch (error) { setError(error instanceof Error ? error.message : 'Could not read this JSON file.'); }
  };
  const chooseFile = async () => {
    setError('');
    try { const text = await pickWorkoutJson(); if (text !== null) { setSource(text); review(text); } } catch (error) { setError(error instanceof Error ? error.message : 'Could not read the file.'); }
  };
  const add = async () => {
    if (!preview || busy) return;
    setBusy(true); setError('');
    try { await onImport(preview); onClose(); } catch (error) { setError(error instanceof Error ? error.message : 'Could not import the workouts.'); } finally { setBusy(false); }
  };
  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!busy) onClose(); }}>
      <SafeAreaView style={styles.root}>
        <View style={styles.header}><Text style={styles.title}>{guide ? 'How to import' : 'Import workouts'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close import" disabled={busy} onPress={onClose} style={styles.close}><Feather name="x" size={22} color={colors.text} /></Pressable></View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>How to import</Text>
          <Text style={styles.body}>Import a GymStreaks JSON export, or create a file using the example below. Workouts are added as new plans; your existing plans and workout history stay intact.</Text>
          {!guide && <>
            <Pressable style={styles.primary} onPress={chooseFile} disabled={busy} accessibilityRole="button"><Feather name="upload" size={17} color={colors.onPrimary} /><Text style={styles.primaryText}>Choose JSON file</Text></Pressable>
            <Text style={styles.label}>Or paste JSON</Text>
            <TextInput accessibilityLabel="Workout JSON" multiline value={source} onChangeText={(text) => { setSource(text); setPreview(null); setError(''); }} placeholder="Paste your workout JSON here" placeholderTextColor={colors.text3} style={styles.input} editable={!busy} autoCapitalize="none" autoCorrect={false} />
            <Pressable style={styles.secondary} onPress={() => review(source)} disabled={busy} accessibilityRole="button"><Text style={styles.secondaryText}>Review import</Text></Pressable>
          </>}
          {!!error && <View style={styles.error} accessibilityRole="alert"><Text style={styles.errorText}>{error}</Text><Text style={styles.errorText}>The required JSON format is shown below. Nothing from an invalid file is imported.</Text></View>}
          {preview && !guide && <View style={styles.preview}>
            <Text style={styles.label}>{preview.workouts.length} {preview.workouts.length === 1 ? 'workout' : 'workouts'} ready to add</Text>
            {preview.workouts.map((workout, i) => <Text key={i} style={styles.body}>{workout.name} · {workout.exercises.length} {workout.exercises.length === 1 ? 'exercise' : 'exercises'}</Text>)}
            <Pressable style={styles.primary} onPress={add} disabled={busy} accessibilityRole="button">{busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryText}>Add {preview.workouts.length} {preview.workouts.length === 1 ? 'workout' : 'workouts'}</Text>}</Pressable>
          </View>}
          <Text style={styles.label}>JSON format · version 1</Text>
          <Text selectable style={styles.example}>{JSON_EXAMPLE}</Text>
          <Text style={styles.body}>Use a supported exerciseId from a JSON export. Weights are in kilograms; reps are whole numbers. Set type is normal, warmup or drop. Maximum file size: 2 MB. PDF and Excel are export formats only.</Text>
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={async () => { try { await downloadFile(strToU8(JSON_EXAMPLE), 'gymstreaks-example.json', 'application/json'); } catch (error) { setError(String(error)); } }}><Text style={styles.secondaryText}>Download example JSON</Text></Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line },
  title: { fontFamily: font.black, fontSize: 26, color: colors.text }, close: { padding: 8 },
  content: { padding: 18, gap: 14, paddingBottom: 40, maxWidth: 650, width: '100%', alignSelf: 'center' },
  body: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.text2 },
  label: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  primary: { padding: 14, minHeight: 46, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.onPrimary },
  secondary: { padding: 13, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center' },
  secondaryText: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  input: { minHeight: 130, maxHeight: 250, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, color: colors.text, fontFamily: font.regular, fontSize: 12, textAlignVertical: 'top' },
  example: { fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: colors.text, backgroundColor: colors.soft, padding: 14, borderRadius: radius.md },
  error: { padding: 14, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.danger, gap: 6 },
  errorText: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 19, color: colors.danger },
  preview: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.limeSoft },
}));
