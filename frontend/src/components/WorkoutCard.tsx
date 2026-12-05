import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { countSets, estimateMinutes, getExercise, PlanExercise, Workout } from '../data';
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
  expanded?: boolean; // Workouts tab: the exercise list is open under the card
  onToggle?: () => void; // Workouts tab: tapping the card opens/closes the list (instead of a new page)
  live?: boolean; // this plan's workout is running right now
};

// "3 × 8 · 60 kg", "4 × 8–12 · 20–25 kg", "+1 warm-up"
function setsLine(e: PlanExercise) {
  const work = e.sets.filter((s) => s.type !== 'warmup');
  const warm = e.sets.length - work.length;
  const range = (vals: number[], unit = '') => {
    const v = vals.filter((x) => Number.isFinite(x) && x > 0);
    if (!v.length) return '';
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    return lo === hi ? `${lo}${unit}` : `${lo}–${hi}${unit}`;
  };
  const reps = range(work.map((s) => parseInt(s.reps, 10)));
  const kg = range(work.map((s) => parseFloat(s.kg)), ' kg');
  const parts = [`${work.length} ${work.length === 1 ? 'set' : 'sets'}${reps ? ` × ${reps}` : ''}`];
  if (kg) parts.push(kg);
  else if (work.length) parts.push('bodyweight');
  if (warm) parts.push(`+${warm} warm-up`);
  return parts.join(' · ');
}

// The plan's exercises, shown inside the card when it's opened.
function ExerciseList({ workout }: { workout: Workout }) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (!workout.exercises.length) return <Text style={styles.listEmpty}>No exercises yet. Tap Edit to add some.</Text>;
  return (
    <View style={styles.list}>
      {workout.exercises.map((e, i) => {
        const info = getExercise(e.exId);
        return (
          <View key={e.id} style={styles.listRow}>
            <Text style={styles.listNum}>{i + 1}</Text>
            <ExerciseThumb exId={e.exId} size={38} width={50} radius={10} />
            <View style={{ flex: 1 }}>
              <Text style={styles.listName} numberOfLines={1}>
                {info.name}
              </Text>
              <Text style={styles.listMeta} numberOfLines={1}>
                {setsLine(e)}
              </Text>
            </View>
            {!!e.notes && <Feather name="file-text" size={13} color={colors.text3} accessibilityLabel="Has notes" />}
          </View>
        );
      })}
    </View>
  );
}

export default function WorkoutCard({ workout, isToday, completed = false, action = 'open', onPress, onDelete, onStart, lastDone, disabled, expanded = false, onToggle, live = false }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  // Open/close: the list fades and slides in, the chevron turns.
  const [anim] = useState(() => new Animated.Value(expanded ? 1 : 0));
  useEffect(() => {
    Animated.timing(anim, { toValue: expanded ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [expanded, anim]);
  const details = <>
      <Collage workout={workout} />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {workout.name}
          </Text>
          {live ? (
            <View style={[styles.todayTag, styles.liveTag]}>
              <Text style={[styles.todayText, { color: colors.lime }]}>LIVE</Text>
            </View>
          ) : isToday && (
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
      {onStart && onToggle ? (
        <Pressable
          onPress={onToggle}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${workout.name}. ${expanded ? 'Hide' : 'Show'} exercises`}
        >
          {details}
        </Pressable>
      ) : onStart ? <View style={styles.details}>{details}</View> : (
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
      {onToggle && (
        <Pressable onPress={onToggle} style={styles.toggle} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${expanded ? 'Hide' : 'Show'} exercises in ${workout.name}`}>
          <Text style={styles.toggleText}>{expanded ? 'Hide exercises' : `Show ${workout.exercises.length} ${workout.exercises.length === 1 ? 'exercise' : 'exercises'}`}</Text>
          <Animated.View style={{ transform: [{ rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
            <Feather name="chevron-down" size={16} color={colors.text2} />
          </Animated.View>
        </Pressable>
      )}
      {onToggle && expanded && (
        <Animated.View style={{ opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] }}>
          <ExerciseList workout={workout} />
        </Animated.View>
      )}
      {onStart && <View style={styles.footer}>
        <View style={styles.lastRow}>
          <Feather name="clock" size={12} color={colors.text2} />
          <Text style={styles.lastText}>Last done: {lastDone ? parseDate(lastDone).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not yet'}</Text>
        </View>
        <View style={styles.actions}>
          <Pressable onPress={onPress} style={styles.edit} accessibilityRole="button" accessibilityLabel={`Edit ${workout.name}`}>
            <Feather name="edit-2" size={15} color={colors.text} /><Text style={styles.editText}>Edit</Text>
          </Pressable>
          <Pressable onPress={onStart} disabled={(completed && !live) || disabled || !workout.exercises.length} style={[styles.start, (disabled || !workout.exercises.length) && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel={completed ? `Completed ${workout.name}` : `Start ${workout.name}`}>
            <Feather name={live ? 'play-circle' : completed ? 'check' : 'play'} size={15} color={colors.ink} /><Text style={styles.startText}>{live ? 'Back to workout' : completed ? 'Completed today' : 'Start workout'}</Text>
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
  liveTag: { backgroundColor: colors.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.soft },
  toggleText: { fontFamily: font.bold, fontSize: 12.5, color: colors.text2 },
  list: { marginTop: 10, gap: 2 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  listNum: { width: 16, fontFamily: font.bold, fontSize: 12, color: colors.text3, textAlign: 'center' },
  listName: { fontFamily: font.bold, fontSize: 14, color: colors.text, letterSpacing: -0.2 },
  listMeta: { fontFamily: font.medium, fontSize: 12, color: colors.text2, marginTop: 1 },
  listEmpty: { marginTop: 10, fontFamily: font.medium, fontSize: 12.5, color: colors.text3, textAlign: 'center' },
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
