import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { newSet, PlanSet, SetType, setLabels } from '../data';
import { font, makeStyles, useTheme } from '../theme';
import SetTypeBadge from './SetTypeBadge';
import SetTypeSheet from './SetTypeSheet';

type Props = {
  exId: string;
  sets: PlanSet[];
  onChange: (sets: PlanSet[]) => void;
  doneIds?: Set<string>; // live workout: sets already completed in this session
  onRemoveDone?: (setId: string) => void; // asked instead of removing a completed set straight away
};

// Planned sets by type only (Normal / Warm-up / Drop) — weights and reps are entered during the live workout.
export default function PlanSetsTable({ exId, sets, onChange, doneIds, onRemoveDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [typeTarget, setTypeTarget] = useState<string | null>(null);
  const labels = setLabels(sets);

  const update = (id: string, patch: Partial<PlanSet>) => onChange(sets.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const remove = (id: string) => {
    if (doneIds?.has(id) && onRemoveDone) return onRemoveDone(id);
    onChange(sets.filter((s) => s.id !== id));
  };
  const add = (type: SetType) => {
    const { set, index } = newSet(sets, type, exId);
    const next = [...sets];
    next.splice(index, 0, set);
    onChange(next);
  };

  return (
    <View>
      {sets.map((s, i) => (
        <View key={s.id} style={[styles.row, s.type === 'warmup' && styles.rowWarm, s.type === 'drop' && styles.rowDrop]}>
          <View style={styles.colSet}>
            <SetTypeBadge type={s.type} label={labels[i]} onPress={() => setTypeTarget(s.id)} />
          </View>
          <Pressable onPress={() => setTypeTarget(s.id)} style={{ flex: 1 }} accessibilityLabel="Change set type">
            <Text style={styles.setName}>
              {s.type === 'warmup' ? 'Warm-up set' : s.type === 'drop' ? 'Drop set' : `Working set ${labels[i]}`}
              {doneIds?.has(s.id) ? <Text style={styles.doneTag}>  · Done</Text> : null}
            </Text>
          </Pressable>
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
  doneTag: { fontFamily: font.bold, fontSize: 12, color: colors.text2 },
  pressed: { opacity: 0.7 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, marginBottom: 6 },
  th: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.8, color: colors.text3 },
  colSet: { width: 34 },
  setName: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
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
