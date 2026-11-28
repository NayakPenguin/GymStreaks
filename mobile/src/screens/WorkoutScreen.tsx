import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { buildSession, Exercise, uid, WorkoutTemplate } from '../data';
import { colors, radius } from '../theme';
import { SessionSummary } from './HomeScreen';

type Props = {
  template: WorkoutTemplate;
  onCancel: () => void;
  onFinish: (summary: SessionSummary) => void;
};

const formatTime = (secs: number) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
};

// Keeps only digits and a single decimal point.
const cleanNumber = (v: string) => {
  const digits = v.replace(',', '.').replace(/[^0-9.]/g, '');
  const [whole, ...rest] = digits.split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

export default function WorkoutScreen({ template, onCancel, onFinish }: Props) {
  const [exercises, setExercises] = useState<Exercise[]>(() => buildSession(template));
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [showDiscard, setShowDiscard] = useState(false);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const doneCount = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const totalCount = exercises.reduce((n, e) => n + e.sets.length, 0);

  const updateSet = (exId: string, setId: string, patch: Partial<Exercise['sets'][number]>) => {
    setHint('');
    setExercises((prev) =>
      prev.map((e) =>
        e.id !== exId ? e : { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) },
      ),
    );
  };

  const addSet = (exId: string) => {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.id !== exId) return e;
        const last = e.sets[e.sets.length - 1];
        return {
          ...e,
          sets: [...e.sets, { id: uid(), previous: '—', kg: last?.kg ?? '', reps: last?.reps ?? '', done: false }],
        };
      }),
    );
  };

  const removeSet = (exId: string, setId: string) => {
    setExercises((prev) => prev.map((e) => (e.id !== exId ? e : { ...e, sets: e.sets.filter((s) => s.id !== setId) })));
  };

  const finish = () => {
    if (doneCount === 0) {
      setHint('Tick at least one set to save this workout.');
      return;
    }
    onFinish({ name: template.name, sets: doneCount, duration: formatTime(elapsed) });
  };

  return (
    <View style={styles.screen}>
      {/* Dark header */}
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.sessionRow}>
              <View style={styles.liveDot} />
              <Text style={styles.sessionText}>ACTIVE SESSION</Text>
              <Feather name="clock" size={12} color="#BDBDB5" style={{ marginLeft: 8 }} />
              <Text style={styles.timer}>{formatTime(elapsed)}</Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {template.name}
            </Text>
          </View>
          <Pressable onPress={() => setShowDiscard(true)} style={styles.discardBtn}>
            <Text style={styles.discardBtnText}>Discard</Text>
          </Pressable>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${totalCount ? (doneCount / totalCount) * 100 : 0}%` }]} />
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {exercises.map((ex) => (
            <View key={ex.id} style={styles.card}>
              <Text style={styles.exName}>{ex.name}</Text>
              <Text style={styles.exTarget}>Target: {ex.target}</Text>

              <View style={styles.tableHead}>
                <Text style={[styles.th, styles.colSet]}>SET</Text>
                <Text style={[styles.th, styles.colPrev]}>PREVIOUS</Text>
                <Text style={[styles.th, styles.colInput]}>KG</Text>
                <Text style={[styles.th, styles.colInput]}>REPS</Text>
                <Text style={[styles.th, styles.colDone]}>DONE</Text>
              </View>

              {ex.sets.map((s, i) => (
                <View key={s.id} style={[styles.row, s.done && styles.rowDone]}>
                  <Pressable
                    style={styles.colSet}
                    onLongPress={() => removeSet(ex.id, s.id)}
                    accessibilityHint="Long press to remove this set"
                  >
                    <Text style={styles.setNum}>{i + 1}</Text>
                  </Pressable>
                  <Text style={[styles.prev, styles.colPrev]}>{s.previous}</Text>
                  <View style={styles.colInput}>
                    <TextInput
                      value={s.kg}
                      onChangeText={(v) => updateSet(ex.id, s.id, { kg: cleanNumber(v) })}
                      keyboardType="decimal-pad"
                      style={styles.input}
                      maxLength={6}
                      selectTextOnFocus
                    />
                  </View>
                  <View style={styles.colInput}>
                    <TextInput
                      value={s.reps}
                      onChangeText={(v) => updateSet(ex.id, s.id, { reps: cleanNumber(v).replace('.', '') })}
                      keyboardType="number-pad"
                      style={styles.input}
                      maxLength={3}
                      selectTextOnFocus
                    />
                  </View>
                  <View style={styles.colDone}>
                    <Pressable
                      onPress={() => updateSet(ex.id, s.id, { done: !s.done })}
                      style={[styles.check, s.done && styles.checkOn]}
                      hitSlop={6}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: s.done }}
                    >
                      <Feather name="check" size={15} color={s.done ? colors.lime : colors.muted} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <Pressable onPress={() => addSet(ex.id)} style={({ pressed }) => [styles.addSet, pressed && { opacity: 0.7 }]}>
                <Feather name="plus" size={14} color={colors.text} />
                <Text style={styles.addSetText}>Add Set</Text>
              </Pressable>
            </View>
          ))}
          <Text style={styles.tip}>Tip: long-press a set number to remove that set.</Text>
        </ScrollView>

        {/* Footer */}
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
          <Pressable onPress={finish} style={({ pressed }) => [styles.finish, pressed && { opacity: 0.85 }]}>
            <Text style={styles.finishText}>Finish & Save Workout (+1 Workout Day)</Text>
          </Pressable>
        </SafeAreaView>
      </KeyboardAvoidingView>

      {/* "Are you sure you want to discard?" pop-up */}
      <Modal visible={showDiscard} transparent animationType="fade" onRequestClose={() => setShowDiscard(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <View style={styles.dialogIcon}>
              <Feather name="trash-2" size={20} color={colors.danger} />
            </View>
            <Text style={styles.dialogTitle}>Are you sure you want to discard?</Text>
            <Text style={styles.dialogBody}>
              This {template.name} session and the sets you logged won’t be saved.
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowDiscard(false)} style={[styles.dialogBtn, styles.dialogKeep]}>
                <Text style={styles.dialogKeepText}>Keep going</Text>
              </Pressable>
              <Pressable onPress={onCancel} style={[styles.dialogBtn, styles.dialogDiscard]}>
                <Text style={styles.dialogDiscardText}>Discard</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  header: { backgroundColor: colors.dark, paddingHorizontal: 18, paddingBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 10 },
  sessionRow: { flexDirection: 'row', alignItems: 'center' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime, marginRight: 6 },
  sessionText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: colors.lime },
  timer: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#E5E5DE',
    marginLeft: 4,
    fontVariant: ['tabular-nums'],
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 4 },
  discardBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.darkSoft },
  discardBtnText: { fontSize: 13.5, fontWeight: '700', color: '#fff' },

  // Discard confirmation pop-up
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: colors.card, borderRadius: radius.lg, padding: 22, alignItems: 'center' },
  dialogIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FBE7E4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dialogTitle: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  dialogBody: { fontSize: 13.5, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  dialogBtn: { flex: 1, paddingVertical: 13, borderRadius: radius.pill, alignItems: 'center' },
  dialogKeep: { backgroundColor: colors.soft },
  dialogKeepText: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  dialogDiscard: { backgroundColor: colors.danger },
  dialogDiscardText: { fontSize: 14.5, fontWeight: '800', color: '#fff' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: colors.darkSoft, marginTop: 14, overflow: 'hidden' },
  progressFill: { height: 4, backgroundColor: colors.lime },

  list: { padding: 16, gap: 14, paddingBottom: 24 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  exName: { fontSize: 17, fontWeight: '800', color: colors.text },
  exTarget: { fontSize: 12.5, color: colors.muted, marginTop: 3, marginBottom: 12 },

  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, marginBottom: 6 },
  th: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, color: colors.muted },
  colSet: { width: 44, paddingLeft: 8 },
  colPrev: { flex: 1 },
  colInput: { width: 52, alignItems: 'center', marginHorizontal: 3 },
  colDone: { width: 48, alignItems: 'flex-end', paddingRight: 4 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    marginBottom: 7,
    borderRadius: 12,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowDone: { backgroundColor: colors.limeSoft, borderColor: colors.lime },
  setNum: { fontSize: 14, fontWeight: '800', color: colors.text },
  prev: { fontSize: 12.5, color: colors.muted },
  input: {
    width: 46,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    textAlign: 'center',
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.text,
    padding: 0,
  },
  check: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.dark, borderColor: colors.dark },

  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.soft,
  },
  addSetText: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  tip: { fontSize: 12, color: colors.faint, textAlign: 'center' },

  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  hint: { fontSize: 12.5, color: colors.danger, textAlign: 'center', marginBottom: 8 },
  finish: {
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 10,
  },
  finishText: { fontSize: 15, fontWeight: '800', color: colors.text },
});
