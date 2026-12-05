import { ComponentRef, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { KEYBOARD_BEHAVIOR, useBackHandler } from '../lib/useBackHandler';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  PanResponder,
  Pressable,
  ScrollView,
  Switch,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ConfirmDialog from '../components/ConfirmDialog';
import ExerciseInfoSheet from '../components/ExerciseInfoSheet';
import HistoryButton from '../components/HistoryButton';
import NameWorkoutDialog from '../components/NameWorkoutDialog';
import { isDefaultName, nameTaken } from '../lib/workoutNames';
import NotesSheet, { NotesPill } from '../components/NotesSheet';
import ExerciseModal from '../components/ExerciseModal';
import ExerciseThumb from '../components/ExerciseThumb';
import PlanSetsTable from '../components/PlanSetsTable';
import RestTimeSheet from '../components/RestTimeSheet';
import { useToast } from '../components/Toast';
import { countSets, estimateMinutes, formatClock, getExercise, PlanExercise, uid, Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  workout: Workout;
  isToday: boolean;
  onChange: (w: Workout) => void;
  onBack: () => void;
  onStart?: () => void; // not shown while a workout is live
  onDelete?: () => void;
  // 'live': opened from a running workout. Only a back button, no Start or Delete.
  mode?: 'plan' | 'live';
  restSecs: number; // shared rest time (used when the auto rest timer is on)
  onRestChange: (secs: number) => void;
  liveDone?: Map<string, Set<string>>; // live mode: completed set ids per plan exercise in the running workout
  isNew?: boolean; // just created: leaving with "New Workout" asks for a proper name
  otherNames?: string[]; // the user's other plan names (a clash must be renamed before leaving)
};

// While dragging, every exercise folds into a compact row of this height.
const ROW = 72;
const GAP = 10;
const STEP = ROW + GAP;

export default function EditWorkoutScreen({ workout, isToday, onChange, onBack, onStart, onDelete, mode = 'plan', restSecs, onRestChange, liveDone, isNew, otherNames = [] }: Props) {
  const isLive = mode === 'live';
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [adding, setAdding] = useState(false);
  const [restOpen, setRestOpen] = useState(false);
  const toast = useToast();
  const [infoId, setInfoId] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null); // plan exercise id
  // Live mode: removing something that already has completed sets asks first (that progress leaves this workout).
  const [confirmRemove, setConfirmRemove] = useState<{ planId: string; setId?: string } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [dragY] = useState(() => new Animated.Value(0));
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const wrapRef = useRef<ComponentRef<typeof View>>(null);
  // Geometry and live drag positions, used only inside gesture handlers.
  const geo = useRef({ pageY: 0, listY: 0 });
  const dragRef = useRef<{ from: number; to: number } | null>(null);

  const count = workout.exercises.length;

  // Leaving (Back / Start) a plan with a clashing name, or a new plan still called "New Workout", asks for a name
  // first. Saying "keep it" for the default name is remembered for this visit. An empty plan just leaves.
  const [naming, setNaming] = useState<null | (() => void)>(null);
  const [keptDefault, setKeptDefault] = useState(false);
  const leave = (action: () => void) => () => {
    const clash = nameTaken(workout.name, otherNames);
    const unnamed = !!isNew && !keptDefault && isDefaultName(workout.name);
    if (!isLive && count > 0 && (clash || unnamed)) return setNaming(() => action);
    action();
  };
  const goBack = leave(onBack);
  const goStart = onStart ? leave(onStart) : undefined;
  // Android Back in the plan editor goes through the same check (the live editor is handled by the app).
  useBackHandler(() => {
    if (isLive) return false;
    if (naming) setNaming(null);
    else goBack();
    return true;
  });

  const updateExercise = (planId: string, patch: Partial<PlanExercise>) =>
    onChange({ ...workout, exercises: workout.exercises.map((e) => (e.id === planId ? { ...e, ...patch } : e)) });

  const removeExercise = (planId: string, confirmed = false) => {
    if (!confirmed && liveDone?.get(planId)?.size) return setConfirmRemove({ planId });
    const before = workout;
    const ex = workout.exercises.find((e) => e.id === planId);
    onChange({ ...workout, exercises: workout.exercises.filter((e) => e.id !== planId) });
    if (ex) toast.show(`${getExercise(ex.exId).name} removed`, { icon: 'trash-2', undo: () => onChange(before) });
  };

  const toggleAutoRest = (on: boolean) => {
    onChange({ ...workout, autoRest: on });
    toast.show(on ? `Auto rest timer on · ${formatClock(restSecs)} after every set` : 'Auto rest timer off', { icon: 'clock' });
  };

  const measure = () => wrapRef.current?.measureInWindow((_x, y) => (geo.current.pageY = y));

  const startDrag = (index: number) => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    measure();
    dragRef.current = { from: index, to: index };
    dragY.setValue(0);
    setDrag({ from: index, to: index });
  };

  const moveDrag = (moveY: number) => {
    const d = dragRef.current;
    if (!d) return;
    // Keep the row centred under the finger, then work out which slot it's over.
    const rowTop = moveY - geo.current.pageY - geo.current.listY - ROW / 2;
    dragY.setValue(rowTop - d.from * STEP);
    const to = Math.max(0, Math.min(count - 1, Math.round(rowTop / STEP)));
    if (to !== d.to) {
      dragRef.current = { from: d.from, to };
      setDrag({ from: d.from, to });
    }
  };

  const endDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    dragY.setValue(0);
    if (d && d.from !== d.to) {
      const list = [...workout.exercises];
      const [moved] = list.splice(d.from, 1);
      list.splice(d.to, 0, moved);
      onChange({ ...workout, exercises: list });
      toast.show(`Order saved · ${getExercise(moved.exId).name} is now #${d.to + 1}`, { icon: 'move' });
    }
  };

  const shiftFor = (i: number) => {
    if (!drag || i === drag.from) return 0;
    const { from, to } = drag;
    if (from < to && i > from && i <= to) return -STEP;
    if (from > to && i >= to && i < from) return STEP;
    return 0;
  };

  const empty = count === 0;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.topBar}>
        {isLive ? (
          <Pressable onPress={onBack} style={styles.backLive} hitSlop={8} accessibilityLabel="Back to live workout">
            <Feather name="arrow-left" size={16} color={colors.ink} />
            <Text style={styles.backLiveText}>Back to workout</Text>
          </Pressable>
        ) : (
          <Pressable onPress={goBack} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Back to workouts">
            <Feather name="arrow-left" size={18} color={colors.text} />
          </Pressable>
        )}
        <View style={styles.modePill}>
          {isLive ? <View style={styles.liveDot} /> : <Feather name="edit-3" size={12} color={colors.text} />}
          <Text style={styles.modeText}>{isLive ? 'EDITING · LIVE' : 'EDITING PLAN'}</Text>
        </View>
        {!isLive && onDelete ? (
          <Pressable onPress={() => setConfirmDelete(true)} style={[styles.iconBtn, styles.deleteBtn]} hitSlop={8} accessibilityLabel="Delete workout">
            <Feather name="trash-2" size={17} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>
      {isLive && (
        <View style={styles.liveNote}>
          <Feather name="clock" size={14} color={colors.text} />
          <Text style={styles.liveNoteText}>Your workout timer keeps running. Changes show up in the live workout and are saved to this plan.</Text>
        </View>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <View ref={wrapRef} style={{ flex: 1 }} onLayout={measure}>
          <ScrollView
            ref={scrollRef}
            scrollEnabled={!drag}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {isToday && !isLive && (
              <View style={styles.todayTag}>
                <Text style={styles.todayTagText}>PLANNED FOR TODAY</Text>
              </View>
            )}
            <TextInput
              value={workout.name}
              onChangeText={(name) => onChange({ ...workout, name })}
              style={styles.nameInput}
              placeholder="Workout name"
              placeholderTextColor={colors.text3}
              maxLength={40}
            />
            <View style={styles.metaRow}>
              <Meta icon="layers" text={`${count} ${count === 1 ? 'exercise' : 'exercises'}`} />
              <Meta icon="repeat" text={`${countSets(workout)} ${countSets(workout) === 1 ? 'set' : 'sets'}`} />
              <Meta icon="clock" text={`~${estimateMinutes(workout)} min`} />
              <Text style={styles.autosave}>Saves automatically</Text>
            </View>


            {/* Auto rest timer — optional for this workout. Tap the time to change it. */}
            <View style={[card, styles.restRow]}>
              <Feather name="clock" size={18} color={colors.text} />
              <View style={{ flex: 1 }}>
                <View style={styles.restHead}>
                  <Text style={styles.restTitle}>Auto rest timer</Text>
                  <Pressable onPress={() => setRestOpen(true)} hitSlop={8} style={styles.restTime} accessibilityLabel={`Rest time ${formatClock(restSecs)}. Change`}>
                    <Text style={styles.restLink}>{formatClock(restSecs)}</Text>
                    <Feather name="edit-2" size={11} color={colors.text2} />
                  </Pressable>
                </View>
                {/* Same text on or off, so the row never changes size when toggled */}
                <Text style={styles.restSub} numberOfLines={1}>
                  Starts a rest countdown after every set
                </Text>
              </View>
              <Switch
                value={!!workout.autoRest}
                onValueChange={toggleAutoRest}
                trackColor={{ false: colors.line, true: colors.lime }}
                thumbColor="#FFFFFF"
                {...({ activeThumbColor: '#FFFFFF' } as object)} // web: keep the knob white when on
                accessibilityLabel="Auto rest timer"
              />
            </View>


            {count > 1 && (
              <Text style={styles.reorderHint}>{drag ? 'Drag to a new spot, then let go' : 'Hold an exercise to reorder'}</Text>
            )}

            <View onLayout={(e) => (geo.current.listY = e.nativeEvent.layout.y)} style={{ gap: GAP }}>
              {workout.exercises.map((ex, i) => {
                const info = getExercise(ex.exId);
                const isDragged = drag?.from === i;
                const compact = !!drag;
                return (
                  <HoldToReorder
                    key={ex.id}
                    index={i}
                    enabled={count > 1}
                    onStart={startDrag}
                    onMove={moveDrag}
                    onEnd={endDrag}
                    translateY={isDragged ? dragY : shiftFor(i)}
                    style={[card, styles.exCard, compact && styles.exCompact, isDragged && styles.exDragged]}
                  >
                    <View style={[styles.exHead, compact && { marginBottom: 0 }]}>
                      <ExerciseThumb exId={ex.exId} size={42} width={56} radius={10} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.exName} numberOfLines={compact ? 1 : 2}>
                          {info.name}
                        </Text>
                        <Text style={styles.exMeta}>
                          {compact ? `${ex.sets.length} ${ex.sets.length === 1 ? 'set' : 'sets'}` : `${info.muscle} · ${info.equipment}`}
                        </Text>
                      </View>
                      {!compact && (
                        <>
                          <Pressable onPress={() => removeExercise(ex.id)} style={styles.trash} hitSlop={6} accessibilityLabel="Remove exercise">
                            <Feather name="trash-2" size={16} color={colors.danger} />
                          </Pressable>
                        </>
                      )}
                    </View>

                    {/* Learn · Notes · History on one full-width row, so they never wrap on narrow phones */}
                    {!compact && (
                      <View style={styles.pillRow}>
                        <Pressable onPress={() => setInfoId(ex.exId)} style={[styles.howTo, styles.pillWide]} hitSlop={4} accessibilityLabel={`Learn about ${info.name}`}>
                          <Feather name="eye" size={13} color={colors.ink} />
                          <Text style={styles.howToText}>Learn</Text>
                        </Pressable>
                        <NotesPill hasNotes={!!ex.notes} onPress={() => setNotesFor(ex.id)} label={info.name} style={styles.pillWide} />
                        <HistoryButton exId={ex.exId} name={info.name} backLabel={isLive ? 'Back to editing' : 'Back to plan'} style={styles.pillWide} />
                      </View>
                    )}
                    {!compact && (
                      <PlanSetsTable
                        exId={ex.exId}
                        sets={ex.sets}
                        onChange={(sets) => updateExercise(ex.id, { sets })}
                        doneIds={liveDone?.get(ex.id)}
                        onRemoveDone={(setId) => setConfirmRemove({ planId: ex.id, setId })}
                      />
                    )}
                  </HoldToReorder>
                );
              })}
            </View>

          </ScrollView>
        </View>

        {/* Fixed bottom actions: Add exercise (secondary) + Start Workout (primary). Always reachable while scrolling. */}
        <SafeAreaView edges={['bottom']} style={[styles.footer, styles.footerRow]}>
          <Pressable
            onPress={() => setAdding(true)}
            disabled={!!drag}
            style={({ pressed }) => [styles.addBtn, isLive && { flex: 1 }, (pressed || !!drag) && { opacity: 0.7 }]}
            accessibilityLabel="Add exercise"
          >
            <Feather name="plus" size={18} color={colors.text} />
            <Text style={styles.addBtnText}>{isLive || empty ? 'Add exercise' : 'Add'}</Text>
          </Pressable>
          {!isLive && onStart && (
            <Pressable
              onPress={goStart}
              disabled={empty}
              style={({ pressed }) => [styles.startBtn, { flex: 1, height: 56, paddingVertical: 0, marginBottom: 0 }, empty && styles.startDisabled, pressed && { opacity: 0.85 }]}
            >
              <Feather name="play" size={17} color={colors.onPrimary} />
              <Text style={styles.startText} numberOfLines={1}>
                {empty ? 'Add exercises first' : isToday ? 'Start Today’s Workout' : 'Start Workout'}
              </Text>
            </Pressable>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Delete ${workout.name}?`}
        body="The workout plan is removed. Workouts you already finished stay in your Progress."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete?.();
        }}
      />

      {confirmRemove && (() => {
        const ex = workout.exercises.find((e) => e.id === confirmRemove.planId);
        const name = ex ? getExercise(ex.exId).name : 'this exercise';
        const done = liveDone?.get(confirmRemove.planId)?.size ?? 0;
        const isSet = !!confirmRemove.setId;
        return (
          <ConfirmDialog
            visible
            icon="alert-triangle"
            title={isSet ? 'Remove a completed set?' : `Remove ${name}?`}
            body={
              isSet
                ? `You already did this set of ${name} in this workout. Removing it drops it from this session.`
                : `You’ve completed ${done} ${done === 1 ? 'set' : 'sets'} of ${name} in this workout. Removing it drops ${done === 1 ? 'that set' : 'those sets'} from this session.`
            }
            confirmLabel={isSet ? 'Remove set' : 'Remove exercise'}
            onCancel={() => setConfirmRemove(null)}
            onConfirm={() => {
              const target = confirmRemove;
              setConfirmRemove(null);
              if (!target.setId) return removeExercise(target.planId, true);
              const before = workout;
              updateExercise(target.planId, { sets: (ex?.sets ?? []).filter((s) => s.id !== target.setId) });
              toast.show('Set removed', { icon: 'trash-2', undo: () => onChange(before) });
            }}
          />
        );
      })()}

      {naming && (
        <NameWorkoutDialog
          name={workout.name}
          otherNames={otherNames}
          onCancel={() => setNaming(null)}
          onDone={(name) => {
            const next = naming;
            setNaming(null);
            if (isDefaultName(name)) setKeptDefault(true);
            if (name !== workout.name) onChange({ ...workout, name });
            next();
          }}
        />
      )}

      <RestTimeSheet
        visible={restOpen}
        title="Rest between sets"
        value={restSecs}
        onChange={onRestChange}
        onClose={() => setRestOpen(false)}
      />

      {infoId && <ExerciseInfoSheet exId={infoId} onClose={() => setInfoId(null)} />}
      {notesFor && (
        <NotesSheet
          title={getExercise(workout.exercises.find((e) => e.id === notesFor)?.exId ?? '').name}
          notes={workout.exercises.find((e) => e.id === notesFor)?.notes ?? ''}
          onClose={() => setNotesFor(null)}
          onSave={(notes) => {
            updateExercise(notesFor, { notes: notes || undefined });
            setNotesFor(null);
            toast.show(notes ? 'Note saved' : 'Note removed', { icon: 'file-text' });
          }}
        />
      )}

      {adding && (
        <ExerciseModal
          mode={{ kind: 'add' }}
          existingIds={workout.exercises.map((e) => e.exId)}
          onClose={() => setAdding(false)}
          onSave={(exId, sets) => {
            onChange({ ...workout, exercises: [...workout.exercises, { id: uid(), exId, sets }] });
            setAdding(false);
            toast.show(`${getExercise(exId).name} added · ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`, { icon: 'plus-circle' });
          }}
        />
      )}
      {toast.view}
    </SafeAreaView>
  );
}

// An exercise card you can reorder: hold it anywhere (not on a button) for HOLD_MS — it presses in, then buzzes —
// and drag. Moving before the hold finishes is a normal scroll, so scrolling the list never moves an exercise.
const HOLD_MS = 250;
function HoldToReorder(props: {
  index: number;
  enabled: boolean;
  onStart: (i: number) => void;
  onMove: (y: number) => void;
  onEnd: () => void;
  translateY: Animated.Value | number;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const [press] = useState(() => new Animated.Value(0));
  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; armed: boolean }>({ timer: null, armed: false });
  // The ref is only read inside the gesture callbacks (never during render), so it always sees the latest props.
  /* eslint-disable react-hooks/refs */
  const responder = useMemo(() => {
    const cancel = () => {
      if (hold.current.timer) clearTimeout(hold.current.timer);
      hold.current.timer = null;
      press.stopAnimation();
      Animated.timing(press, { toValue: 0, duration: 120, useNativeDriver: false }).start();
    };
    const finish = () => {
      const wasArmed = hold.current.armed;
      cancel();
      hold.current.armed = false;
      if (wasArmed) latest.current.onEnd();
    };
    return PanResponder.create({
      // Buttons inside the card take their own touches first, so holding one never starts a reorder.
      onStartShouldSetPanResponder: () => latest.current.enabled,
      onMoveShouldSetPanResponder: () => false,
      onPanResponderTerminationRequest: () => !hold.current.armed,
      onShouldBlockNativeResponder: () => false,
      onPanResponderGrant: () => {
        hold.current.armed = false;
        Animated.timing(press, { toValue: 1, duration: HOLD_MS, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
        hold.current.timer = setTimeout(() => {
          hold.current.timer = null;
          hold.current.armed = true;
          Vibration.vibrate(30);
          latest.current.onStart(latest.current.index);
        }, HOLD_MS);
      },
      onPanResponderMove: (_e, g) => {
        if (hold.current.armed) return latest.current.onMove(g.moveY);
        if (Math.abs(g.dy) > 10 || Math.abs(g.dx) > 10) cancel(); // moved before the hold finished: a scroll
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, [press]);
  /* eslint-enable react-hooks/refs */
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] });
  return (
    <Animated.View {...responder.panHandlers} style={[props.style, { transform: [{ translateY: props.translateY }, { scale }] }]}>
      {props.children}
    </Animated.View>
  );
}

function Meta({ icon, text }: { icon: 'layers' | 'repeat' | 'clock'; text: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.meta}>
      <Feather name={icon} size={12} color={colors.text2} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors, { kicker }) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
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
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  modeText: { ...kicker, color: colors.text },
  deleteBtn: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft },
  backLive: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.lime },
  backLiveText: { fontFamily: font.bold, fontSize: 13.5, color: colors.ink },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger },
  liveNote: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginHorizontal: 16,
    marginBottom: 6,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.limeSoft,
  },
  liveNoteText: { flex: 1, fontFamily: font.medium, fontSize: 12.5, color: colors.text, lineHeight: 17 },

  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  todayTag: { alignSelf: 'flex-start', backgroundColor: colors.lime, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  todayTagText: { ...kicker, color: colors.ink, fontSize: 10.5 },
  nameInput: { fontFamily: font.black, fontSize: 32, color: colors.text, padding: 0, letterSpacing: -1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: -4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2 },
  autosave: { fontFamily: font.medium, fontSize: 12, color: colors.text3 },


  exCard: { padding: 12 },
  exCompact: { height: ROW, paddingVertical: 0, justifyContent: 'center' },
  exDragged: { zIndex: 10, borderColor: colors.text, borderWidth: 1.5, shadowOpacity: 0.18, shadowRadius: 18, elevation: 8 },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  exName: { fontFamily: font.extrabold, fontSize: 15.5, color: colors.text, letterSpacing: -0.3 },
  exMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 2 },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  restHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  restSub: { fontFamily: font.regular, fontSize: 12, color: colors.text2, marginTop: 2 },
  restTitle: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  restTime: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.soft },
  restLink: { fontFamily: font.bold, fontSize: 13, color: colors.text, fontVariant: ['tabular-nums'] },
  pillRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  pillWide: { flex: 1, justifyContent: 'center', alignSelf: 'stretch', paddingVertical: 5, paddingHorizontal: 6 },
  howTo: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.lime },
  howToText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  info: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  trash: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft },
  reorderHint: { fontFamily: font.medium, fontSize: 12, color: colors.text3, marginTop: -4, marginLeft: 2 },


  footer: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 17,
    marginBottom: 10,
  },
  startDisabled: { backgroundColor: colors.text3 },
  footerRow: { flexDirection: 'row', gap: 10, paddingBottom: 10 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  addBtnText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  startText: { fontFamily: font.bold, fontSize: 16, color: colors.onPrimary },
}));
