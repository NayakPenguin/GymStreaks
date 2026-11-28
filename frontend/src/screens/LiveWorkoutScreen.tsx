import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExerciseModal from '../components/ExerciseModal';
import ExerciseInfoSheet from '../components/ExerciseInfoSheet';
import ExerciseThumb from '../components/ExerciseThumb';
import RestTimeSheet from '../components/RestTimeSheet';
import SetStepper, { STEPPER_WIDTH } from '../components/SetStepper';
import SetTypeBadge from '../components/SetTypeBadge';
import SetTypeSheet from '../components/SetTypeSheet';
import {
  buildSummary,
  formatClock,
  getExercise,
  History,
  LiveExercise,
  LiveSet,
  SessionSummary,
  newSet,
  SetType,
  setLabels,
  startSession,
  uid,
  Workout,
} from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  workout: Workout;
  history: History;
  onDiscard: () => void;
  onFinish: (summary: SessionSummary, logged: LiveExercise[]) => void;
  restSecs: number; // shared rest time between sets (0 = off)
  onRestChange: (secs: number) => void;
};

// The running rest countdown (one at a time). It stops by itself at zero.
type RestState = { exPlanId: string; name: string; total: number; endsAt: number; finished: boolean };

const formatTime = (secs: number) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
};

export default function LiveWorkoutScreen({ workout, history, onDiscard, onFinish, restSecs, onRestChange }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [exercises, setExercises] = useState<LiveExercise[]>(() => startSession(workout, history));
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [showDiscard, setShowDiscard] = useState(false);
  const [typeTarget, setTypeTarget] = useState<{ exId: string; setId: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [rest, setRest] = useState<RestState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [restSheet, setRestSheet] = useState(false); // shared rest time picker
  // The set whose timer is running (Start → Done). One at a time.
  const [setTimer, setSetTimer] = useState<{ setId: string; startedAt: number } | null>(null);
  const restRef = useRef<RestState | null>(null);

  const applyRest = (r: RestState | null) => {
    restRef.current = r;
    setRest(r);
  };

  // One clock for the workout duration and the rest countdown. When rest hits zero: stop, buzz, show "next set".
  useEffect(() => {
    const t = setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      setElapsed(Math.floor((ts - startedAt) / 1000));
      const r = restRef.current;
      if (r && !r.finished && ts >= r.endsAt) {
        restRef.current = { ...r, finished: true };
        setRest(restRef.current);
        Vibration.vibrate([0, 350, 150, 350]);
      }
    }, 250);
    return () => clearInterval(t);
  }, [startedAt]);

  const allSets = exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.done);
  const volume = Math.round(
    doneSets.filter((s) => s.type !== 'warmup').reduce((v, s) => v + (parseFloat(s.kg) || 0) * (parseInt(s.reps, 10) || 0), 0),
  );

  const updateExercise = (id: string, fn: (e: LiveExercise) => LiveExercise) =>
    setExercises((prev) => prev.map((e) => (e.id === id ? fn(e) : e)));

  const updateSet = (exId: string, setId: string, patch: Partial<LiveSet>) => {
    setHint('');
    updateExercise(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
  };

  const addSet = (exId: string, type: SetType) =>
    updateExercise(exId, (e) => {
      const { set, index } = newSet(e.sets, type, e.exId);
      const sets = [...e.sets];
      sets.splice(index, 0, { ...set, done: false, previous: '—' });
      return { ...e, sets };
    });

  const startRest = (ex: LiveExercise | null) => {
    if (restSecs <= 0) return applyRest(null);
    const name = ex ? getExercise(ex.exId).name : 'Between sets';
    applyRest({ exPlanId: ex?.id ?? '', name, total: restSecs, endsAt: now + restSecs * 1000, finished: false });
  };

  const adjustRest = (d: number) => {
    const r = restRef.current;
    if (!r || r.finished) return;
    applyRest({ ...r, total: Math.max(1, r.total + d), endsAt: Math.max(now + 1000, r.endsAt + d * 1000) });
  };

  // Start the timer for one set (stops any rest that's still running).
  const startSet = (setId: string) => {
    applyRest(null);
    setSetTimer({ setId, startedAt: now });
  };

  // Done: tick the set and save how long it took (if its timer ran). The rest timer starts by itself only if
  // "Auto rest timer" is on for this workout — otherwise use the floating rest button.
  const completeSet = (ex: LiveExercise, setId: string) => {
    const timed = setTimer?.setId === setId;
    updateSet(ex.id, setId, { done: true, duration: timed ? Math.max(1, Math.round((now - setTimer.startedAt) / 1000)) : undefined });
    if (timed) setSetTimer(null);
    const left = allSets.filter((x) => !x.done && x.id !== setId).length;
    if (workout.autoRest && left > 0) startRest(ex);
    else if (left === 0) applyRest(null);
  };

  const undoSet = (ex: LiveExercise, setId: string) => updateSet(ex.id, setId, { done: false, duration: undefined });

  // The next set still to do, starting from the exercise you just rested on.
  const nextUp = (() => {
    if (!rest) return null;
    const start = Math.max(0, exercises.findIndex((e) => e.id === rest.exPlanId));
    const order = [...exercises.slice(start), ...exercises.slice(0, start)];
    for (const e of order) {
      const labels = setLabels(e.sets);
      const i = e.sets.findIndex((x) => !x.done);
      if (i >= 0) {
        const set = e.sets[i];
        const kind = set.type === 'warmup' ? 'Warm-up' : set.type === 'drop' ? 'Drop set' : `Set ${labels[i]}`;
        return `${getExercise(e.exId).name} · ${kind} · ${set.kg} kg × ${set.reps}`;
      }
    }
    return 'All sets done — finish when ready';
  })();

  const restLeft = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const setSecs = setTimer ? Math.max(0, Math.floor((now - setTimer.startedAt) / 1000)) : 0;

  const removeSet = (exId: string, setId: string) =>
    updateExercise(exId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));

  const finish = () => {
    if (doneSets.length === 0) {
      setHint('Tick at least one set to save this workout.');
      return;
    }
    onFinish(buildSummary(workout.name, exercises, history, elapsed), exercises);
  };

  const currentType = typeTarget
    ? exercises.find((e) => e.id === typeTarget.exId)?.sets.find((s) => s.id === typeTarget.setId)?.type ?? null
    : null;

  return (
    <View style={styles.screen}>
      {/* Dark header — the live mode */}
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
          <Pressable onPress={() => setShowDiscard(true)} style={styles.discardBtn}>
            <Text style={styles.discardBtnText}>Discard</Text>
          </Pressable>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {workout.name}
        </Text>
        <View style={styles.statsRow}>
          <HeaderStat value={formatTime(elapsed)} label="Duration" mono />
          <HeaderStat value={`${doneSets.length}/${allSets.length}`} label="Sets done" />
          <HeaderStat value={`${volume.toLocaleString()}`} label="Volume (kg)" />
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${allSets.length ? (doneSets.length / allSets.length) * 100 : 0}%` }]} />
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {exercises.map((ex) => {
            const info = getExercise(ex.exId);
            const labels = setLabels(ex.sets);
            const exDone = ex.sets.length > 0 && ex.sets.every((s) => s.done);
            return (
              <View key={ex.id} style={styles.card}>
                <View style={styles.exHead}>
                  <ExerciseThumb exId={ex.exId} size={46} width={64} radius={12} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exName} numberOfLines={2}>
                      {info.name}
                    </Text>
                    <Text style={styles.exMeta}>
                      {info.muscle} · {ex.sets.filter((s) => s.type !== 'warmup').length} working sets
                    </Text>
                    <Pressable onPress={() => setInfoId(ex.exId)} style={styles.howTo} hitSlop={6} accessibilityLabel={`How to do ${info.name}`}>
                      <Feather name="info" size={13} color={colors.ink} />
                      <Text style={styles.howToText}>How to do it</Text>
                    </Pressable>
                  </View>
                  {exDone && (
                    <View style={styles.exDone}>
                      <Feather name="check" size={13} color={colors.ink} />
                    </View>
                  )}
                </View>

                <View style={styles.tableHead}>
                  <Text style={[styles.th, styles.colSet]}>SET</Text>
                  <Text style={[styles.th, styles.colStep]}>KG</Text>
                  <Text style={[styles.th, styles.colStep]}>REPS</Text>
                  <Text style={[styles.th, styles.colDone]}>TIMER</Text>
                </View>

                {ex.sets.map((s, i) => (
                  <View key={s.id} style={[styles.row, s.done && styles.rowDone, setTimer?.setId === s.id && styles.rowRunning]}>
                    <View style={styles.colSet}>
                      <SetTypeBadge
                        type={s.type}
                        label={labels[i]}
                        dark={s.done}
                        onPress={() => setTypeTarget({ exId: ex.id, setId: s.id })}
                      />
                    </View>
                    <View>
                      <View style={styles.steppers}>
                        <SetStepper value={s.kg} onChange={(kg) => updateSet(ex.id, s.id, { kg })} step={2.5} decimals label="weight in kg" />
                        <SetStepper value={s.reps} onChange={(reps) => updateSet(ex.id, s.id, { reps })} step={1} label="reps" max={100} />
                      </View>
                      <Text style={styles.prev} numberOfLines={1}>
                        {s.done && s.duration ? `Done in ${formatClock(s.duration)} · ` : ''}
                        {s.previous === '—' ? 'First time' : `Last time ${s.previous}`}
                      </Text>
                    </View>
                    <View style={styles.colDone}>
                      {s.done ? (
                        // Done — tap to undo
                        <Pressable onPress={() => undoSet(ex, s.id)} style={[styles.check, styles.checkOn]} hitSlop={6} accessibilityLabel="Set done. Tap to undo">
                          <Feather name="check" size={17} color={colors.ink} />
                        </Pressable>
                      ) : setTimer?.setId === s.id ? (
                        // Running — shows the set time; tap Done to finish the set
                        <Pressable onPress={() => completeSet(ex, s.id)} style={styles.runPill} accessibilityLabel="Finish this set">
                          <Text style={styles.runTime}>{formatClock(setSecs)}</Text>
                          <Text style={styles.runDone}>DONE</Text>
                        </Pressable>
                      ) : (
                        // Not started — Start the set timer, or tick it straight away
                        <View style={styles.idleBtns}>
                          <Pressable onPress={() => startSet(s.id)} style={styles.startBtn} hitSlop={4} accessibilityLabel="Start set timer">
                            <Feather name="play" size={13} color={colors.ink} />
                          </Pressable>
                          <Pressable onPress={() => completeSet(ex, s.id)} style={[styles.check, styles.checkSm]} hitSlop={4} accessibilityLabel="Mark set done">
                            <Feather name="check" size={15} color={colors.text3} />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </View>
                ))}

                <View style={styles.addRow}>
                  <Pressable onPress={() => addSet(ex.id, 'normal')} style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.7 }]}>
                    <Feather name="plus" size={14} color={colors.text} />
                    <Text style={styles.addText}>Set</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => addSet(ex.id, 'warmup')}
                    style={({ pressed }) => [styles.addBtn, { backgroundColor: colors.warmupSoft }, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.addLetter, { color: colors.warmup }]}>W</Text>
                    <Text style={[styles.addText, { color: colors.warmup }]}>Warm-up</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => addSet(ex.id, 'drop')}
                    style={({ pressed }) => [styles.addBtn, { backgroundColor: colors.dropSoft }, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.addLetter, { color: colors.drop }]}>D</Text>
                    <Text style={[styles.addText, { color: colors.drop }]}>Drop</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <Pressable onPress={() => setAdding(true)} style={({ pressed }) => [styles.addExercise, pressed && { opacity: 0.7 }]}>
            <Feather name="plus" size={16} color={colors.text} />
            <Text style={styles.addExerciseText}>Add exercise</Text>
          </Pressable>
          <Text style={styles.tip}>Tap a set’s badge to change it to Warm-up, Normal or Drop set.</Text>
        </ScrollView>

        {/* Floating rest timer: tap to start a rest now; the small button changes the rest time */}
        <View style={styles.fabWrap}>
          <Pressable onPress={() => setRestSheet(true)} style={styles.fabMini} accessibilityLabel="Change rest time">
            <Feather name="sliders" size={16} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => (restSecs > 0 ? startRest(null) : setRestSheet(true))}
            style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.96 }] }]}
            accessibilityLabel="Start rest timer"
          >
            <Feather name={restSecs > 0 ? 'play' : 'clock'} size={15} color={colors.onPrimary} />
            <Text style={styles.fabText}>{restSecs > 0 ? `Rest ${formatClock(restSecs)}` : 'Set rest'}</Text>
          </Pressable>
        </View>
        </View>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {rest &&
            (rest.finished ? (
              <View style={[styles.restBar, styles.restDone]}>
                <View style={styles.restDoneIcon}>
                  <Feather name="bell" size={16} color={colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.restDoneTitle}>Rest over — go!</Text>
                  <Text style={styles.restDoneNext} numberOfLines={1}>
                    Next: {nextUp}
                  </Text>
                </View>
                <Pressable onPress={() => applyRest(null)} style={styles.restDoneClose} hitSlop={8} accessibilityLabel="Dismiss">
                  <Feather name="x" size={16} color={colors.ink} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.restBar}>
                <View style={styles.restTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.restKicker}>REST</Text>
                    <Text style={styles.restName} numberOfLines={1}>
                      {rest.name}
                    </Text>
                  </View>
                  <Text style={styles.restClock}>{formatClock(restLeft)}</Text>
                  <View style={styles.restBtns}>
                    <Pressable onPress={() => adjustRest(-15)} style={styles.restBtn} accessibilityLabel="15 seconds less">
                      <Text style={styles.restBtnText}>−15</Text>
                    </Pressable>
                    <Pressable onPress={() => adjustRest(15)} style={styles.restBtn} accessibilityLabel="15 seconds more">
                      <Text style={styles.restBtnText}>+15</Text>
                    </Pressable>
                    <Pressable onPress={() => applyRest(null)} style={[styles.restBtn, styles.restSkip]} accessibilityLabel="Skip rest">
                      <Text style={[styles.restBtnText, { color: colors.ink }]}>Skip</Text>
                    </Pressable>
                  </View>
                </View>
                <View style={styles.restTrack}>
                  <View style={[styles.restFill, { width: `${Math.min(100, (1 - restLeft / rest.total) * 100)}%` }]} />
                </View>
              </View>
            ))}
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
          <Pressable onPress={finish} style={({ pressed }) => [styles.finish, pressed && { opacity: 0.85 }]}>
            <Feather name="flag" size={17} color={colors.onPrimary} />
            <Text style={styles.finishText}>Finish Workout · +1 day</Text>
          </Pressable>
        </SafeAreaView>
      </KeyboardAvoidingView>

      <SetTypeSheet
        visible={!!typeTarget}
        current={currentType}
        onClose={() => setTypeTarget(null)}
        onSelect={(t) => {
          if (typeTarget) updateSet(typeTarget.exId, typeTarget.setId, { type: t });
          setTypeTarget(null);
        }}
        onRemove={() => {
          if (typeTarget) removeSet(typeTarget.exId, typeTarget.setId);
          setTypeTarget(null);
        }}
      />

      {adding && (
        <ExerciseModal
          mode={{ kind: 'add' }}
          existingIds={exercises.map((e) => e.exId)}
          onClose={() => setAdding(false)}
          onSave={(exId, sets) => {
            setExercises((prev) => [...prev, { id: uid(), exId, sets: sets.map((s) => ({ ...s, done: false, previous: '—' })) }]);
            setAdding(false);
          }}
        />
      )}

      <RestTimeSheet
        visible={restSheet}
        title="Rest between sets"
        value={restSecs}
        onChange={onRestChange}
        onClose={() => setRestSheet(false)}
        onStartNow={() => {
          startRest(null);
          setRestSheet(false);
        }}
      />

      {infoId && <ExerciseInfoSheet exId={infoId} onClose={() => setInfoId(null)} />}

      {/* "Are you sure you want to discard?" pop-up */}
      <Modal visible={showDiscard} transparent animationType="fade" onRequestClose={() => setShowDiscard(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <View style={styles.dialogIcon}>
              <Feather name="trash-2" size={20} color={colors.danger} />
            </View>
            <Text style={styles.dialogTitle}>Are you sure you want to discard?</Text>
            <Text style={styles.dialogBody}>This {workout.name} session and the sets you logged won’t be saved.</Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowDiscard(false)} style={[styles.dialogBtn, styles.dialogKeep]}>
                <Text style={styles.dialogKeepText}>Keep going</Text>
              </Pressable>
              <Pressable onPress={onDiscard} style={[styles.dialogBtn, styles.dialogDiscard]}>
                <Text style={styles.dialogDiscardText}>Discard</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function HeaderStat({ value, label, mono }: { value: string; label: string; mono?: boolean }) {
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.hsValue, mono && { fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={styles.hsLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors, { card }) => ({
  screen: { flex: 1, backgroundColor: colors.bg },

  header: { backgroundColor: colors.ink, paddingHorizontal: 18, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(200,241,53,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  liveText: { fontFamily: font.extrabold, fontSize: 11, letterSpacing: 1.2, color: colors.lime },
  title: { fontFamily: font.black, fontSize: 30, color: '#fff', marginTop: 10, letterSpacing: -1 },
  statsRow: { flexDirection: 'row', marginTop: 14 },
  hsValue: { fontFamily: font.black, fontSize: 21, color: '#fff', letterSpacing: -0.5 },
  hsLabel: { fontFamily: font.medium, fontSize: 11.5, color: colors.inkText, marginTop: 1 },
  discardBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.ink3 },
  discardBtnText: { fontFamily: font.bold, fontSize: 13, color: '#fff' },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: colors.ink3, marginTop: 14, overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: colors.lime },

  list: { padding: 16, gap: 12, paddingBottom: 90 },
  card: { ...card, padding: 14 },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  exName: { fontFamily: font.extrabold, fontSize: 16.5, color: colors.text, letterSpacing: -0.3 },
  exMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 2 },
  exDone: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },

  tableHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, marginBottom: 6 },
  th: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.8, color: colors.text3 },
  colSet: { width: 34 },
  colStep: { width: STEPPER_WIDTH, textAlign: 'center' },
  colDone: { marginLeft: 'auto', alignItems: 'flex-end', textAlign: 'right' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 6,
    marginBottom: 6,
    borderRadius: 14,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowDone: { backgroundColor: colors.limeSoft, borderColor: colors.limeBorder },
  steppers: { flexDirection: 'row', gap: 8 },
  prev: { fontFamily: font.medium, fontSize: 11, color: colors.text3, marginTop: 4, marginLeft: 2 },
  restBar: { backgroundColor: colors.ink, borderRadius: 20, padding: 12, marginBottom: 10, overflow: 'hidden' },
  restTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  restKicker: { fontFamily: font.extrabold, fontSize: 10.5, letterSpacing: 1.2, color: colors.lime },
  restName: { fontFamily: font.semibold, fontSize: 12.5, color: colors.inkText, marginTop: 1 },
  restClock: { fontFamily: font.black, fontSize: 30, color: '#FFFFFF', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  restBtns: { flexDirection: 'row', gap: 6 },
  restBtn: { height: 34, minWidth: 40, paddingHorizontal: 8, borderRadius: 17, backgroundColor: colors.ink3, alignItems: 'center', justifyContent: 'center' },
  restSkip: { backgroundColor: colors.lime },
  restBtnText: { fontFamily: font.bold, fontSize: 12.5, color: '#FFFFFF' },
  restTrack: { height: 4, borderRadius: 2, backgroundColor: colors.ink3, marginTop: 10, overflow: 'hidden' },
  restFill: { height: 4, backgroundColor: colors.lime },
  restDone: { backgroundColor: colors.lime, flexDirection: 'row', alignItems: 'center', gap: 12 },
  restDoneIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(14,14,12,0.12)', alignItems: 'center', justifyContent: 'center' },
  restDoneTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink },
  restDoneNext: { fontFamily: font.medium, fontSize: 12.5, color: colors.ink, marginTop: 1 },
  restDoneClose: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rowRunning: { borderColor: colors.lime, borderWidth: 1.5 },
  idleBtns: { flexDirection: 'row', gap: 4 },
  startBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  runPill: { width: 62, height: 42, borderRadius: 14, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  runTime: { fontFamily: font.black, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  runDone: { fontFamily: font.extrabold, fontSize: 9, letterSpacing: 1, color: colors.ink, marginTop: -1 },
  fabWrap: { position: 'absolute', right: 16, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fabMini: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: colors.primary,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  fabText: { fontFamily: font.bold, fontSize: 14, color: colors.onPrimary },
  howTo: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.lime },
  howToText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  infoBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
  },
  check: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  checkSm: { width: 30, height: 30, borderRadius: 15 },

  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.soft,
  },
  addLetter: { fontFamily: font.extrabold, fontSize: 13 },
  addText: { fontFamily: font.bold, fontSize: 13, color: colors.text },
  addExercise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.text3,
  },
  addExerciseText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },
  tip: { fontFamily: font.regular, fontSize: 12, color: colors.text3, textAlign: 'center' },

  footer: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  hint: { fontFamily: font.semibold, fontSize: 12.5, color: colors.danger, textAlign: 'center', marginBottom: 8 },
  finish: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 17,
    marginBottom: 10,
  },
  finishText: { fontFamily: font.bold, fontSize: 16, color: colors.onPrimary },

  backdrop: { flex: 1, backgroundColor: 'rgba(17,18,20,0.5)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: colors.card, borderRadius: radius.xl, padding: 22, alignItems: 'center' },
  dialogIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dialogTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.text, textAlign: 'center' },
  dialogBody: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  dialogBtn: { flex: 1, paddingVertical: 13, borderRadius: radius.pill, alignItems: 'center' },
  dialogKeep: { backgroundColor: colors.soft },
  dialogKeepText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },
  dialogDiscard: { backgroundColor: colors.danger },
  dialogDiscardText: { fontFamily: font.extrabold, fontSize: 14.5, color: '#fff' },
}));
