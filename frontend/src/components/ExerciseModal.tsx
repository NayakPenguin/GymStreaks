import { useMemo, useState } from 'react';
import { KEYBOARD_BEHAVIOR } from '../lib/useBackHandler';
import KeyboardAwareScrollView from './KeyboardAwareScrollView';
import { startingKg } from '../strength/suggest';
import { FlatList, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatKg, getExercise, isOfferedInSearch, LIBRARY, LibraryExercise, makeSets, Muscle, MUSCLES, PlanSet } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';
import ExerciseInfoSheet from './ExerciseInfoSheet';
import ExerciseThumb from './ExerciseThumb';
import PlanSetsTable from './PlanSetsTable';

export type ExerciseModalMode = { kind: 'add' } | { kind: 'edit'; exId: string; sets: PlanSet[] };

type Props = {
  mode: ExerciseModalMode;
  existingIds: string[];
  onClose: () => void;
  onSave: (exId: string, sets: PlanSet[]) => void;
  onRemove?: () => void;
};

// Add an exercise (search → set up its sets) or edit one already in the workout.
// Mount it only while open: it takes its starting state from props.
export default function ExerciseModal({ mode, existingIds, onClose, onSave, onRemove }: Props) {
  const { colors, card, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const isEdit = mode.kind === 'edit';
  const [step, setStep] = useState<'search' | 'sets'>(isEdit ? 'sets' : 'search');
  const [exId, setExId] = useState(isEdit ? mode.exId : '');
  const [sets, setSets] = useState<PlanSet[]>(isEdit ? mode.sets : []);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All');
  const [infoId, setInfoId] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LIBRARY.filter(
      (e) =>
        isOfferedInSearch(e) &&
        (muscle === 'All' || e.muscle === muscle) &&
        (!q || e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q) || e.equipment.toLowerCase().includes(q)),
    );
  }, [query, muscle]);

  const pick = (e: LibraryExercise) => {
    setExId(e.id);
    // Default sets: your last logged weight, otherwise a suggestion for your profile; heavy lifts get one warm-up.
    const kg = startingKg(e.id);
    setSets(makeSets({ kg, reps: e.reps, sets: e.sets, warmups: kg >= 40 ? 1 : 0 }));
    setStep('sets');
  };

  const info = exId ? getExercise(exId) : null;
  const working = sets.filter((s) => s.type !== 'warmup').length;
  const warm = sets.length - working;

  return (
    <Modal visible animationType="slide" onRequestClose={step === 'sets' && !isEdit ? () => setStep('search') : onClose}>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {step === 'search' ? (
          <>
            <View style={styles.topBar}>
              <View style={{ flex: 1 }}>
                <Text style={kicker}>EDIT WORKOUT</Text>
                <Text style={styles.title}>Add exercise</Text>
              </View>
              <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Close">
                <Feather name="x" size={18} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.search}>
              <Feather name="search" size={17} color={colors.text2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search bench press, squat, curl…"
                placeholderTextColor={colors.text3}
                style={styles.searchInput}
                autoCorrect={false}
                returnKeyType="search"
              />
              {!!query && (
                <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                  <Feather name="x-circle" size={16} color={colors.text3} />
                </Pressable>
              )}
            </View>

            {/* Muscle filters — one row that scrolls sideways. Fixed height + no shrink so it can't collapse on phones. */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroll}
              contentContainerStyle={styles.chips}
              keyboardShouldPersistTaps="handled"
            >
              {(['All', ...MUSCLES] as const).map((m) => {
                const on = muscle === m;
                return (
                  <Pressable key={m} onPress={() => setMuscle(m)} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{m}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <FlatList
              data={results}
              keyExtractor={(e) => e.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              ListEmptyComponent={<Text style={styles.empty}>No exercises match “{query}”.</Text>}
              renderItem={({ item }) => {
                const added = existingIds.includes(item.id);
                return (
                  <Pressable onPress={() => pick(item)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
                    <ExerciseThumb exId={item.id} size={50} width={70} radius={12} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName}>{item.name}</Text>
                      <Text style={styles.rowMeta}>
                        {item.muscle} · {item.equipment}
                      </Text>
                      {added && <Text style={styles.rowAdded}>Already in workout</Text>}
                    </View>
                    <Text style={styles.rowKg}>{item.kg > 0 ? `${formatKg(item.kg)} kg` : 'BW'}</Text>
                    <View style={styles.plus}>
                      <Feather name="plus" size={16} color={colors.ink} />
                    </View>
                  </Pressable>
                );
              }}
            />
          </>
        ) : (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
            <View style={styles.topBar}>
              <Pressable
                onPress={isEdit ? onClose : () => setStep('search')}
                style={styles.iconBtn}
                hitSlop={8}
                accessibilityLabel={isEdit ? 'Close' : 'Back to search'}
              >
                <Feather name={isEdit ? 'x' : 'arrow-left'} size={18} color={colors.text} />
              </Pressable>
              <Text style={styles.barTitle}>{isEdit ? 'Edit exercise' : 'Set up exercise'}</Text>
              <View style={{ width: 38 }} />
            </View>

            <KeyboardAwareScrollView contentContainerStyle={styles.setsContent} keyboardShouldPersistTaps="handled">
              {info && (
                <View style={[card, styles.exCard]}>
                  <ExerciseThumb exId={info.id} size={84} width={118} radius={16} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exName}>{info.name}</Text>
                    <View style={styles.exTags}>
                      <View style={[styles.tag, styles.tagLav]}>
                        <Text style={styles.tagText}>{info.muscle}</Text>
                      </View>
                      <View style={styles.tag}>
                        <Text style={styles.tagText}>{info.equipment}</Text>
                      </View>
                    </View>
                    <Text style={styles.exDefault}>
                      Default {info.kg > 0 ? `${formatKg(info.kg)} kg` : 'bodyweight'} × {info.reps}
                    </Text>
                    <Pressable onPress={() => setInfoId(info.id)} style={styles.howTo} hitSlop={6}>
                      <Feather name="info" size={13} color={colors.ink} />
                      <Text style={styles.howToText}>How to do it</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              <View style={[card, styles.setsCard]}>
                <View style={styles.setsHead}>
                  <Text style={styles.setsTitle}>Sets</Text>
                  <Text style={styles.setsMeta}>
                    {warm > 0 ? `${warm} warm-up · ` : ''}
                    {working} working
                  </Text>
                </View>
                <PlanSetsTable exId={exId} sets={sets} onChange={setSets} />
                <Text style={styles.help}>Pick how many sets of each type. Tap a set to switch it between Normal, Warm-up (W) and Drop (D). Weights and reps are entered during the workout.</Text>
              </View>

              {isEdit && onRemove && (
                <Pressable onPress={onRemove} style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.8 }]}>
                  <Feather name="trash-2" size={15} color={colors.danger} />
                  <Text style={styles.removeText}>Remove from workout</Text>
                </Pressable>
              )}
            </KeyboardAwareScrollView>

            <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
              <Pressable
                onPress={() => onSave(exId, sets)}
                disabled={sets.length === 0}
                style={({ pressed }) => [styles.saveBtn, sets.length === 0 && styles.saveDisabled, pressed && { opacity: 0.85 }]}
              >
                <Feather name={isEdit ? 'check' : 'plus'} size={18} color={colors.onPrimary} />
                <Text style={styles.saveText}>
                  {sets.length === 0 ? 'Add at least one set' : isEdit ? 'Save changes' : `Add to workout · ${sets.length} sets`}
                </Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        )}
        {infoId && <ExerciseInfoSheet exId={infoId} onClose={() => setInfoId(null)} />}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 10 },
  title: { fontFamily: font.black, fontSize: 28, color: colors.text, marginTop: 2, letterSpacing: -0.8 },
  barTitle: { flex: 1, textAlign: 'center', fontFamily: font.bold, fontSize: 17, color: colors.text },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: { flex: 1, fontFamily: font.medium, fontSize: 15, color: colors.text, height: 50, padding: 0 },
  chipsScroll: { flexGrow: 0, flexShrink: 0, height: 60 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.chipBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.ink },
  chipText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.text },
  chipTextOn: { fontFamily: font.bold, color: colors.ink },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  sep: { height: 1, backgroundColor: colors.line, marginLeft: 82 },
  rowName: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  rowMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 2 },
  rowAdded: { fontFamily: font.semibold, fontSize: 11.5, color: colors.limeDark, marginTop: 2 },
  rowKg: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text2 },
  plus: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  empty: { fontFamily: font.medium, fontSize: 14, color: colors.text2, textAlign: 'center', marginTop: 40 },

  setsContent: { padding: 16, paddingBottom: 24, gap: 12 },
  exCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 },
  exName: { fontFamily: font.extrabold, fontSize: 19, color: colors.text, letterSpacing: -0.4 },
  exTags: { flexDirection: 'row', gap: 6, marginTop: 6 },
  tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  tagLav: { backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  tagText: { fontFamily: font.semibold, fontSize: 11.5, color: colors.text },
  howTo: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.lime },
  howToText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  exDefault: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 6 },
  setsCard: { padding: 14 },
  setsHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  setsTitle: { fontFamily: font.extrabold, fontSize: 17, color: colors.text },
  setsMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2 },
  help: { fontFamily: font.regular, fontSize: 12, color: colors.text3, marginTop: 10, lineHeight: 17 },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
  },
  removeText: { fontFamily: font.bold, fontSize: 14, color: colors.danger },

  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: colors.bg },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 17,
  },
  saveDisabled: { backgroundColor: colors.text3 },
  saveText: { fontFamily: font.bold, fontSize: 15.5, color: colors.onPrimary },
}));
