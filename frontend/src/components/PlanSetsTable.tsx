import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { newSet, PlanSet, SetType, setLabels } from '../data';
import { font, makeStyles, useTheme } from '../theme';
import SetTypeBadge from './SetTypeBadge';
import SetStepper, { STEPPER_WIDTH } from './SetStepper';
import SetTypeSheet from './SetTypeSheet';

type Props = {
  exId: string;
  sets: PlanSet[];
  onChange: (sets: PlanSet[]) => void;
};

// Editable list of planned sets: type badge, kg, reps, remove — plus + Set / Warm-up / Drop buttons.
export default function PlanSetsTable({ exId, sets, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [typeTarget, setTypeTarget] = useState<string | null>(null);
  const labels = setLabels(sets);

  const update = (id: string, patch: Partial<PlanSet>) => onChange(sets.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const remove = (id: string) => onChange(sets.filter((s) => s.id !== id));
  const add = (type: SetType) => {
    const { set, index } = newSet(sets, type, exId);
    const next = [...sets];
    next.splice(index, 0, set);
    onChange(next);
  };

  return (
    <View>
      <View style={styles.head}>
        <Text style={[styles.th, styles.colSet]}>SET</Text>
        <View style={{ flex: 1 }} />
        <Text style={[styles.th, styles.colStep]}>KG</Text>
        <Text style={[styles.th, styles.colStep]}>REPS</Text>
        <View style={styles.colX} />
      </View>

      {sets.map((s, i) => (
        <View key={s.id} style={[styles.row, s.type === 'warmup' && styles.rowWarm, s.type === 'drop' && styles.rowDrop]}>
          <View style={styles.colSet}>
            <SetTypeBadge type={s.type} label={labels[i]} onPress={() => setTypeTarget(s.id)} />
          </View>
          <View style={{ flex: 1 }} />
          <SetStepper value={s.kg} onChange={(kg) => update(s.id, { kg })} step={2.5} decimals label="weight in kg" />
          <SetStepper value={s.reps} onChange={(reps) => update(s.id, { reps })} step={1} label="reps" max={100} />
          <Pressable onPress={() => remove(s.id)} hitSlop={8} style={[styles.remove, styles.colX]} accessibilityLabel="Remove set">
            <Feather name="x" size={15} color={colors.text3} />
          </Pressable>
        </View>
      ))}

      {sets.length === 0 && <Text style={styles.empty}>No sets yet — add one below.</Text>}

      <View style={styles.addRow}>
        <Pressable onPress={() => add('normal')} style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
          <Feather name="plus" size={14} color={colors.text} />
          <Text style={styles.addText}>Set</Text>
        </Pressable>
        <Pressable onPress={() => add('warmup')} style={({ pressed }) => [styles.addBtn, styles.addWarm, pressed && styles.pressed]}>
          <Text style={[styles.addLetter, { color: colors.warmup }]}>W</Text>
          <Text style={[styles.addText, { color: colors.warmup }]}>Warm-up</Text>
        </Pressable>
        <Pressable onPress={() => add('drop')} style={({ pressed }) => [styles.addBtn, styles.addDrop, pressed && styles.pressed]}>
          <Text style={[styles.addLetter, { color: colors.drop }]}>D</Text>
          <Text style={[styles.addText, { color: colors.drop }]}>Drop</Text>
        </Pressable>
      </View>

      <SetTypeSheet
        visible={!!typeTarget}
        current={sets.find((s) => s.id === typeTarget)?.type ?? null}
        onClose={() => setTypeTarget(null)}
        onSelect={(t) => {
          if (typeTarget) update(typeTarget, { type: t });
          setTypeTarget(null);
        }}
        onRemove={() => {
          if (typeTarget) remove(typeTarget);
          setTypeTarget(null);
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pressed: { opacity: 0.7 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, marginBottom: 6 },
  th: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.8, color: colors.text3 },
  colSet: { width: 34 },
  colStep: { width: STEPPER_WIDTH, textAlign: 'center' },
  colX: { width: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 6,
    marginBottom: 6,
    borderRadius: 14,
    backgroundColor: colors.bg,
  },
  rowWarm: { backgroundColor: colors.warmupRow },
  rowDrop: { backgroundColor: colors.dropRow },
  remove: { height: 28, alignItems: 'center', justifyContent: 'center' },
  empty: { fontFamily: font.medium, fontSize: 13, color: colors.text3, textAlign: 'center', paddingVertical: 12 },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.soft,
  },
  addWarm: { backgroundColor: colors.warmupSoft },
  addDrop: { backgroundColor: colors.dropSoft },
  addLetter: { fontFamily: font.extrabold, fontSize: 13 },
  addText: { fontFamily: font.bold, fontSize: 13, color: colors.text },
}));
