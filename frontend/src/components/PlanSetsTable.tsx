import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { newSet, PlanSet, SetType } from '../data';
import { font, makeStyles, useTheme } from '../theme';

type Props = {
  exId: string;
  sets: PlanSet[];
  onChange: (sets: PlanSet[]) => void;
  doneIds?: Set<string>; // live workout: sets already completed in this session
  onRemoveDone?: (setId: string) => void; // asked instead of removing a completed set straight away
};

const KINDS: { type: SetType; label: string; max: number }[] = [
  { type: 'warmup', label: 'Warm-up', max: 5 },
  { type: 'normal', label: 'Sets', max: 12 },
  { type: 'drop', label: 'Drop', max: 5 },
];

// The plan's sets as three counts on one row, in workout order (warm-ups, working sets, drop sets). Weights and reps are entered
// during the live workout, so a plan only needs how many of each.
export default function PlanSetsTable({ exId, sets, onChange, doneIds, onRemoveDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();

  const add = (type: SetType) => {
    const { set, index } = newSet(sets, type, exId);
    const next = [...sets];
    next.splice(index, 0, set);
    onChange(next);
  };
  // Takes off the last set of that type, keeping completed ones while there's another to remove.
  const removeOne = (type: SetType) => {
    const ofType = sets.filter((s) => s.type === type);
    const target = [...ofType].reverse().find((s) => !doneIds?.has(s.id)) ?? ofType[ofType.length - 1];
    if (!target) return;
    if (doneIds?.has(target.id) && onRemoveDone) return onRemoveDone(target.id);
    onChange(sets.filter((s) => s.id !== target.id));
  };

  const tint = (type: SetType) => (type === 'warmup' ? colors.warmup : type === 'drop' ? colors.drop : colors.text);

  return (
    <View style={styles.row}>
      {KINDS.map(({ type, label, max }) => {
        const n = sets.filter((s) => s.type === type).length;
        const done = doneIds ? sets.filter((s) => s.type === type && doneIds.has(s.id)).length : 0;
        const active = n > 0;
        return (
          <View key={type} style={[styles.cell, active && type === 'warmup' && styles.cellWarm, active && type === 'drop' && styles.cellDrop]}>
            <Text style={[styles.label, active && { color: tint(type) }]} numberOfLines={1}>
              {label}
              {done ? ` · ${done} done` : ''}
            </Text>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => removeOne(type)}
                disabled={!n}
                hitSlop={6}
                style={({ pressed }) => [styles.btn, !n && styles.btnOff, pressed && styles.pressed]}
                accessibilityLabel={`Remove a ${label.toLowerCase()} set`}
              >
                <Feather name="minus" size={14} color={colors.text} />
              </Pressable>
              <Text style={[styles.count, !active && styles.countOff]}>{n}</Text>
              <Pressable
                onPress={() => add(type)}
                disabled={n >= max}
                hitSlop={6}
                style={({ pressed }) => [styles.btn, n >= max && styles.btnOff, pressed && styles.pressed]}
                accessibilityLabel={`Add a ${label.toLowerCase()} set`}
              >
                <Feather name="plus" size={14} color={colors.text} />
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: 6 },
  cell: { flex: 1, paddingVertical: 7, paddingHorizontal: 6, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', gap: 4 },
  cellWarm: { backgroundColor: colors.warmupRow },
  cellDrop: { backgroundColor: colors.dropRow },
  label: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.3, color: colors.text3, textTransform: 'uppercase' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  btnOff: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
  count: { minWidth: 18, textAlign: 'center', fontFamily: font.extrabold, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  countOff: { color: colors.text3 },
}));
