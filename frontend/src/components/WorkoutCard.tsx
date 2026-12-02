import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { countSets, estimateMinutes, Workout } from '../data';
import { parseDate } from '../progress';
import { font, makeStyles, radius, useTheme } from '../theme';
import ExerciseThumb from './ExerciseThumb';

// 2×2 collage of the workout's first exercise photos.
export function Collage({ workout, size = 64 }: { workout: Workout; size?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const ids = workout.exercises.slice(0, 4).map((e) => e.exId);
  const cell = (size - 3) / 2;
  if (ids.length < 2) return <ExerciseThumb exId={ids[0] ?? ''} size={size} radius={14} />;
  return (
    <View style={[styles.collage, { width: size, height: size }]}>
      {[0, 1, 2, 3].map((i) =>
        ids[i] ? (
          <ExerciseThumb key={i} exId={ids[i]} size={cell} radius={4} />
        ) : (
          <View key={i} style={{ width: cell, height: cell, borderRadius: 4, backgroundColor: colors.soft }} />
        ),
      )}
    </View>
  );
}

type Props = {
  workout: Workout;
  isToday?: boolean;
  completed?: boolean;
  action?: 'open' | 'choose';
  onPress: () => void;
  onStart?: () => void;
  lastDone?: string | null;
  disabled?: boolean;
  onDelete?: () => void; // shows a trash button (Workouts tab)
};

export default function WorkoutCard({ workout, isToday, completed = false, action = 'open', onPress, onDelete, onStart, lastDone, disabled }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const details = <>
      <Collage workout={workout} />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {workout.name}
          </Text>
          {isToday && (
            <View style={styles.todayTag}>
              <Text style={styles.todayText}>{completed ? 'DONE' : 'TODAY'}</Text>
            </View>
          )}
        </View>
        <View style={styles.tags}>
          {workout.focus.slice(0, 2).map((f, i) => (
            <View key={f} style={[styles.tag, i === 0 && styles.tagFirst]}>
              <Text style={styles.tagText}>{f}</Text>
            </View>
          ))}
        </View>
        <View style={styles.metaRow}>
          <Feather name="layers" size={11} color={colors.text2} />
          <Text style={styles.metaText} numberOfLines={1}>
            {workout.exercises.length} {workout.exercises.length === 1 ? 'exercise' : 'exercises'} · {countSets(workout)} {countSets(workout) === 1 ? 'set' : 'sets'} · ~{estimateMinutes(workout)} min
          </Text>
        </View>
      </View>
  </>;
  return (
    <View style={[styles.card, isToday && styles.cardToday]}>
      <View style={styles.mainRow}>
      {onStart ? <View style={styles.details}>{details}</View> : (
        <Pressable onPress={onPress} style={({ pressed }) => [styles.details, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Choose ${workout.name}`}>
          {details}
        </Pressable>
      )}
      {action === 'choose' ? (
<Pressable onPress={onPress} style={styles.choose} accessibilityRole="button" accessibilityLabel={`Choose ${workout.name}`}><Text style={styles.chooseText}>Choose</Text></Pressable>
      ) : (
        <>
          {onDelete ? (
            <Pressable onPress={onDelete} style={styles.trash} hitSlop={8} accessibilityLabel={`Delete ${workout.name}`}>
              <Feather name="trash-2" size={15} color={colors.danger} />
            </Pressable>
          ) : (
            <Feather name="chevron-right" size={20} color={colors.text3} />
          )}
        </>
      )}
      </View>
      {onStart && <View style={styles.footer}>
        <View style={styles.lastRow}>
          <Feather name="clock" size={12} color={colors.text2} />
          <Text style={styles.lastText}>Last done: {lastDone ? parseDate(lastDone).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not yet'}</Text>
        </View>
        <View style={styles.actions}>
          <Pressable onPress={onPress} style={styles.edit} accessibilityRole="button" accessibilityLabel={`Edit ${workout.name}`}>
            <Feather name="edit-2" size={15} color={colors.text} /><Text style={styles.editText}>Edit</Text>
          </Pressable>
          <Pressable onPress={onStart} disabled={completed || disabled || !workout.exercises.length} style={[styles.start, (disabled || !workout.exercises.length) && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel={completed ? `Completed ${workout.name}` : `Start ${workout.name}`}>
            <Feather name={completed ? "check" : "play"} size={15} color={colors.ink} /><Text style={styles.startText}>{completed ? 'Completed today' : 'Start workout'}</Text>
          </Pressable>
        </View>
      </View>}
    </View>
  );
}

const useStyles = makeStyles((colors, { card }) => ({
  card: { ...card, padding: 12 },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, gap: 10 },
  lastRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  lastText: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  actions: { flexDirection: 'row', gap: 8 },
  edit: { flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 13 },
  editText: { fontFamily: font.bold, fontSize: 13, color: colors.text },
  start: { flex: 1.5, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.lime, borderRadius: 13 },
  startText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  cardToday: { borderColor: colors.text, borderWidth: 1.5 },
  pressed: { opacity: 0.85 },
  collage: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, borderRadius: 14, overflow: 'hidden' },
  info: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: font.extrabold, fontSize: 17, color: colors.text, flexShrink: 1, letterSpacing: -0.3 },
  todayTag: { backgroundColor: colors.lime, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  todayText: { fontFamily: font.extrabold, fontSize: 9.5, letterSpacing: 0.6, color: colors.ink },
  tags: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginTop: 2 },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  tagFirst: { backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  tagText: { fontFamily: font.semibold, fontSize: 11, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaText: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2, flexShrink: 1 },
  choose: { backgroundColor: colors.primary, paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.pill },
  trash: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft },
  chooseText: { fontFamily: font.bold, fontSize: 12.5, color: colors.onPrimary },
}));
