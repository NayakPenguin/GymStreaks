import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import type { Session as AuthSession } from '@supabase/supabase-js';
import TabBar, { Tab } from './src/components/TabBar';
import SelectWorkoutSheet from './src/components/SelectWorkoutSheet';
import { useToast } from './src/components/Toast';
import { FlameMascot } from './src/components/Decor';
import HomeScreen from './src/screens/HomeScreen';
import WorkoutsTab from './src/screens/WorkoutsTab';
import EditWorkoutScreen from './src/screens/EditWorkoutScreen';
import LiveWorkoutScreen from './src/screens/LiveWorkoutScreen';
import JournalScreen from './src/screens/JournalScreen';
import ShareSummaryScreen from './src/screens/ShareSummaryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AuthScreen from './src/screens/AuthScreen';
import ConfirmDialog from './src/components/ConfirmDialog';
import OnboardingScreen, { OnboardingAnswers } from './src/screens/OnboardingScreen';
import {
  baseStats,
  currentWeek,
  DEFAULT_REST,
  DayStatus,
  History,
  LiveExercise,
  seedHistory,
  seedWeek,
  seedWorkouts,
  SessionSummary,
  uid,
  Workout,
} from './src/data';
import { isoDate, Profile, seedProfile, seedSessions, Session, sessionFromLive } from './src/journal';
import { supabase } from './src/lib/supabase';
import * as api from './src/lib/api';
import { isSavable } from './src/lib/catalog';
import { makeStyles, ThemeMode, ThemeProvider, useTheme } from './src/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const longDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

// Theme mode (system / light / dark) wraps everything.
export default function App() {
  const [mode, setMode] = useState<ThemeMode>('system');
  return (
    <SafeAreaProvider>
      <ThemeProvider mode={mode} setMode={setMode}>
        <Root />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const profileFromAnswers = (a: OnboardingAnswers, base: Profile): Profile => ({
  ...base,
  name: a.name,
  handle: a.name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
  tagline: a.goal,
  gender: a.gender,
  age: a.age,
  height: a.height,
  weight: a.weight,
  goal: a.goal,
  experience: a.experience,
  weeklyGoal: a.weeklyGoal,
});

// Decides what to show: sign in → onboarding → the app. Without Supabase settings the app runs as a demo.
function Root() {
  const styles = useStyles();
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const [authReady, setAuthReady] = useState(!supabase);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [demo, setDemo] = useState(!supabase);
  const [demoProfile, setDemoProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [onboardError, setOnboardError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if ((!fontsLoaded && !fontError) || !authReady) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <FlameMascot size={96} />
      </View>
    );
  }

  // Signed in to Supabase
  if (session) {
    const meta = (session.user.user_metadata ?? {}) as api.ProfileMeta;
    if (!meta.onboarding_completed) {
      return (
        <OnboardingScreen
          initialName={meta.display_name ?? ''}
          saving={saving}
          onDone={async (a) => {
            setSaving(true);
            setOnboardError('');
            try {
              if (a.starterWorkouts) {
                const existing = await api.fetchRoutines();
                if (existing.length === 0) {
                  for (const [i, w] of seedWorkouts.entries()) {
                    await api.createRoutine({ ...w, exercises: w.exercises.filter((e) => isSavable(e.exId)) }, i + 1);
                  }
                }
              }
              await api.saveProfileMeta({
                onboarding_completed: true,
                display_name: a.name,
                gender: a.gender,
                age_years: a.age,
                height_cm: a.height,
                weight_kg: a.weight,
                goal: a.goal,
                experience: a.experience,
                weekly_goal: a.weeklyGoal,
              });
            } catch (e) {
              setOnboardError(e instanceof Error ? e.message : 'Could not save');
            } finally {
              setSaving(false);
            }
          }}
          error={onboardError}
        />
      );
    }
    return <Main key={session.user.id} account={session} initialProfile={api.profileFromUser(session.user)} onSignOut={() => api.signOut()} />;
  }

  // Not signed in
  if (!demo) return <AuthScreen onDemo={() => setDemo(true)} />;
  if (!demoProfile) return <OnboardingScreen onDone={(a) => setDemoProfile(profileFromAnswers(a, seedProfile))} />;
  return (
    <Main
      key="demo"
      account={null}
      initialProfile={demoProfile}
      onSignOut={() => {
        setDemoProfile(null);
        if (supabase) setDemo(false);
      }}
    />
  );
}

type MainProps = { account: AuthSession | null; initialProfile: Profile; onSignOut: () => void };

// The app itself. With an account, data comes from Supabase; in the demo it's sample data in memory.
function Main({ account, initialProfile, onSignOut }: MainProps) {
  const { scheme } = useTheme();
  const styles = useStyles();
  const barStyle = scheme === 'dark' ? 'light' : 'dark';
  const online = !!account;
  const toast = useToast();

  const [tab, setTab] = useState<Tab>('home');
  const [workouts, setWorkouts] = useState<Workout[]>(online ? [] : seedWorkouts);
  const [history, setHistory] = useState<History>(online ? {} : seedHistory);
  const [sessions, setSessions] = useState<Session[]>(online ? [] : seedSessions); // journal, newest first
  const [calendar, setCalendar] = useState<api.CalendarDay[]>([]);
  const [loading, setLoading] = useState(online);
  const [todayPlanId, setTodayPlanId] = useState<string | null>(null);
  const [demoToday, setDemoToday] = useState<DayStatus>('none');
  const [lastSession, setLastSession] = useState<SessionSummary | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [liveId, setLiveId] = useState<string | null>(null);
  const [liveEditing, setLiveEditing] = useState(false);
  // Pop-ups: "Undo today?" and "You already logged today" (only one workout or rest day per day).
  const [dayDialog, setDayDialog] = useState<'undo' | 'blocked' | null>(null); // "Edit workout" opened from the live workout
  const [showSummary, setShowSummary] = useState(false);
  const [restSecs, setRestSecs] = useState(DEFAULT_REST);
  const [demoSessionId, setDemoSessionId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(initialProfile);

  const week = useMemo(() => currentWeek(), []);
  const today = useMemo(() => isoDate(new Date()), []);
  const weekIsos = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - week.todayIndex + i)));
  }, [week.todayIndex]);

  const showError = useCallback((e: unknown) => toast.show(e instanceof Error ? e.message : 'Something went wrong', { icon: 'alert-circle' }), [toast]);

  // ---------- Loading from Supabase ----------
  const buildHistory = (list: Session[]): History => {
    const map: History = {};
    for (const s of list) for (const e of s.exercises) if (!map[e.exId]) map[e.exId] = e.sets.map((x) => ({ type: x.type, kg: String(x.kg), reps: String(x.reps) }));
    return map;
  };

  const refreshCalendar = useCallback(async () => {
    const start = new Date();
    start.setDate(start.getDate() - 364);
    setCalendar(await api.fetchCalendar(isoDate(start), today, today));
  }, [today]);

  const refreshHistory = useCallback(async () => {
    const list = await api.fetchHistory(profile);
    setSessions(list);
    setHistory(buildHistory(list));
  }, [profile]);

  const refreshRoutines = useCallback(async () => setWorkouts(await api.fetchRoutines()), []);

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    (async () => {
      try {
        await api.loadCatalog();
        const [routines, list] = await Promise.all([api.fetchRoutines(), api.fetchHistory(initialProfile)]);
        if (cancelled) return;
        setWorkouts(routines);
        setSessions(list);
        setHistory(buildHistory(list));
        await refreshCalendar();
      } catch (e) {
        showError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // load once per account
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  // Save routine edits to Supabase shortly after the last change (one save at a time per routine).
  const pendingSaves = useRef<Record<string, { timer: ReturnType<typeof setTimeout>; latest: Workout }>>({});
  const queueSave = (w: Workout) => {
    if (!online) return;
    const p = pendingSaves.current[w.id];
    if (p) clearTimeout(p.timer);
    const timer = setTimeout(() => {
      const latest = pendingSaves.current[w.id]?.latest ?? w;
      delete pendingSaves.current[w.id];
      api.saveRoutine(latest).catch(showError);
    }, 900);
    pendingSaves.current[w.id] = { timer, latest: w };
  };

  // ---------- Stats ----------
  const calByDate = useMemo(() => new Map(calendar.map((d) => [d.local_date, d])), [calendar]);
  const todayStatus: DayStatus = online ? api.dayStatusOf(calByDate.get(today)) : demoToday;
  const weekStatus: DayStatus[] = online
    ? weekIsos.map((iso, i) => (i > week.todayIndex ? 'none' : api.dayStatusOf(calByDate.get(iso))))
    : seedWeek.map((s, i) => (i < week.todayIndex ? s : i === week.todayIndex ? demoToday : 'none'));
  const workoutDays = online ? calendar.filter((d) => d.workout_count > 0).length : baseStats.workoutDays + (demoToday === 'workout' ? 1 : 0);
  const restDays = online ? calendar.filter((d) => d.is_rest_day).length : baseStats.restDays + (demoToday === 'rest' ? 1 : 0);
  const skipped = online ? calendar.filter((d) => d.day_status === 'skipped').length : baseStats.skipped;
  const since = online ? longDate(new Date(account!.user.created_at)) : baseStats.since;

  const editing = workouts.find((w) => w.id === editingId) ?? null;
  const live = workouts.find((w) => w.id === liveId) ?? null;
  const planned = workouts.find((w) => w.id === todayPlanId) ?? null;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showSummary) {
        setShowSummary(false);
        return true;
      }
      if (liveId) {
        setLiveEditing(false); // back from Edit workout to the live workout; never leave a live workout
        return true;
      }
      if (editingId) {
        setEditingId(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [liveId, editingId, showSummary]);

  // ---------- Actions ----------
  const openWorkout = (id: string) => {
    setTab('workouts');
    setEditingId(id);
  };

  const finishWorkout = (summary: SessionSummary, logged: LiveExercise[]) => {
    setHistory((prev) => {
      const next = { ...prev };
      for (const e of logged) {
        const done = e.sets.filter((s) => s.done).map(({ type, kg, reps }) => ({ type, kg, reps }));
        if (done.length) next[e.exId] = done;
      }
      return next;
    });
    if (live) {
      const session = sessionFromLive(live, logged, summary, profile);
      setSessions((prev) => [session, ...prev.filter((x) => x.id !== demoSessionId)]);
      if (online) {
        api
          .logWorkout(live.id, logged, today)
          .then(() => Promise.all([refreshHistory(), refreshCalendar()]))
          .catch(showError);
      } else {
        setDemoSessionId(session.id);
        setDemoToday('workout');
      }
    }
    setLastSession(summary);
    setLiveId(null);
    setLiveEditing(false);
    setEditingId(null);
    setTab('home');
    setShowSummary(true);
  };

  const markRest = () => {
    if (!online) return setDemoToday('rest');
    setCalendar((prev) => prev.map((d) => (d.local_date === today ? { ...d, is_rest_day: true, day_status: 'rest' } : d)));
    api.markRestDay(today).then(refreshCalendar).catch(showError);
  };

  const undoToday = () => {
    if (!online) {
      setDemoToday('none');
      setLastSession(null);
      if (demoSessionId) setSessions((prev) => prev.filter((x) => x.id !== demoSessionId));
      setDemoSessionId(null);
      return;
    }
    if (todayStatus === 'rest') {
      api.unmarkRestDay(today).then(refreshCalendar).catch(showError);
    } else {
      toast.show('Finished workouts can’t be removed yet — coming with the next backend update.', { icon: 'info' });
    }
  };

  // One workout per day: if today already has a workout or a rest day, undo it first.
  const startWorkout = (id: string) => {
    if (todayStatus !== 'none') return setDayDialog('blocked');
    setLiveId(id);
  };

  // Finished workouts can only be undone in the demo for now (the backend can't delete a finished session yet).
  const canUndoToday = !online || todayStatus === 'rest';

  const changeWorkout = (w: Workout) => {
    setWorkouts((prev) => prev.map((x) => (x.id === w.id ? w : x)));
    queueSave(w);
  };

  const deleteWorkout = (w: Workout) => {
    const p = pendingSaves.current[w.id];
    if (p) clearTimeout(p.timer);
    delete pendingSaves.current[w.id];
    setWorkouts((prev) => prev.filter((x) => x.id !== w.id));
    if (todayPlanId === w.id) setTodayPlanId(null);
    if (editingId === w.id) setEditingId(null);
    toast.show(`${w.name} deleted`, { icon: 'trash-2' });
    if (online) api.deleteRoutine(w.id).catch((e) => {
      showError(e);
      refreshRoutines().catch(() => {});
    });
  };

  const newWorkout = async () => {
    const draft: Workout = { id: uid(), name: 'New Workout', focus: [], exercises: [] };
    if (!online) {
      setWorkouts((prev) => [...prev, draft]);
      return setEditingId(draft.id);
    }
    try {
      const id = await api.createRoutine(draft, workouts.length + 1);
      await refreshRoutines();
      setEditingId(id);
    } catch (e) {
      showError(e);
    }
  };

  const createStarters = async () => {
    try {
      setLoading(true);
      for (const [i, w] of seedWorkouts.entries()) {
        await api.createRoutine({ ...w, exercises: w.exercises.filter((e) => isSavable(e.exId)) }, workouts.length + i + 1);
      }
      await refreshRoutines();
      toast.show('Starter workouts added', { icon: 'check-circle' });
    } catch (e) {
      showError(e);
    } finally {
      setLoading(false);
    }
  };

  const changeProfile = (p: Profile) => {
    setProfile(p);
    if (online)
      api
        .saveProfileMeta({ display_name: p.name, gender: p.gender, age_years: p.age, height_cm: p.height, weight_kg: p.weight })
        .catch(showError);
  };

  // ---------- Screens ----------
  const todayName = lastSession?.name ?? sessions.find((x) => x.date === today)?.name ?? 'workout';
  const dayDialogView = (() => {
    if (!dayDialog) return null;
    const close = () => setDayDialog(null);
    const isRest = todayStatus === 'rest';
    const undo = () => {
      close();
      undoToday();
      toast.show(isRest ? 'Rest day removed' : 'Today’s workout removed', { icon: 'rotate-ccw' });
    };
    if (!canUndoToday)
      return (
        <ConfirmDialog
          visible
          icon="info"
          tone="primary"
          title={dayDialog === 'blocked' ? 'You’ve already trained today' : 'Can’t undo a finished workout yet'}
          body={
            dayDialog === 'blocked'
              ? `Only one workout counts per day, and today’s ${todayName} is already saved. Removing a finished workout needs a backend update, so come back tomorrow.`
              : 'Removing a finished workout needs a backend update. It’s on the list for the next release.'
          }
          cancelLabel="OK"
          onCancel={close}
          onConfirm={close}
        />
      );
    return (
      <ConfirmDialog
        visible
        icon="rotate-ccw"
        title={dayDialog === 'blocked' ? (isRest ? 'Today is a rest day' : 'You’ve already trained today') : 'Undo today?'}
        body={
          dayDialog === 'blocked'
            ? isRest
              ? 'Only one entry counts per day. Undo today’s rest day to start this workout.'
              : `Only one workout counts per day. Undo today’s ${todayName} first — its sets will be removed.`
            : isRest
              ? 'This removes today’s rest day.'
              : `This removes today’s ${todayName} and its sets from your days trained and Journal.`
        }
        confirmLabel={isRest ? 'Undo rest day' : 'Undo workout'}
        onCancel={close}
        onConfirm={undo}
      />
    );
  })();

  if (showSummary && lastSession) {
    return (
      <View style={styles.root}>
        <StatusBar style={barStyle} />
        <ShareSummaryScreen summary={lastSession} onDone={() => setShowSummary(false)} />
        {toast.view}
      </View>
    );
  }

  if (live) {
    return (
      <View style={styles.root}>
        <StatusBar style={liveEditing ? barStyle : 'light'} />
        {/* Kept mounted (just hidden) while editing, so the duration, set timer and rest keep running. */}
        <View style={[styles.body, liveEditing && styles.hidden]}>
          <LiveWorkoutScreen
            workout={live}
            history={history}
            onDiscard={() => setLiveId(null)}
            onEdit={() => setLiveEditing(true)}
            onFinish={finishWorkout}
            restSecs={restSecs}
            onRestChange={setRestSecs}
          />
        </View>
        {liveEditing && (
          <View style={styles.body}>
            <EditWorkoutScreen
              mode="live"
              workout={live}
              isToday={false}
              onChange={changeWorkout}
              onBack={() => setLiveEditing(false)}
              restSecs={restSecs}
              onRestChange={setRestSecs}
            />
          </View>
        )}
        {toast.view}
      </View>
    );
  }

  if (editing) {
    return (
      <View style={styles.root}>
        <StatusBar style={barStyle} />
        <EditWorkoutScreen
          workout={editing}
          isToday={editing.id === todayPlanId}
          onChange={changeWorkout}
          onBack={() => setEditingId(null)}
          onStart={() => startWorkout(editing.id)}
          onDelete={() => deleteWorkout(editing)}
          restSecs={restSecs}
          onRestChange={setRestSecs}
        />
        {dayDialogView}
        {toast.view}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={barStyle} />
      <SafeAreaView edges={['top']} style={styles.safe}>
        <View style={styles.body}>
          {tab === 'home' && (
            <HomeScreen
              workoutDays={workoutDays}
              restDays={restDays}
              skipped={skipped}
              since={since}
              weeklyGoal={profile.weeklyGoal ?? 4}
              week={weekStatus}
              weekDates={week.dates}
              weekLabel={week.label}
              todayIndex={week.todayIndex}
              todayLabel={week.todayLabel}
              todayStatus={todayStatus}
              plannedWorkout={planned}
              lastSession={lastSession}
              onChooseWorkout={() => setSheetOpen(true)}
              onOpenWorkout={() => planned && openWorkout(planned.id)}
              onMarkRest={markRest}
              onShare={() => setShowSummary(true)}
              onUndoToday={() => setDayDialog('undo')}
            />
          )}
          {tab === 'workouts' && (
            <WorkoutsTab
              workouts={workouts}
              todayId={todayPlanId}
              onOpen={(w) => setEditingId(w.id)}
              onNew={newWorkout}
              onDelete={deleteWorkout}
              onCreateStarters={online ? createStarters : undefined}
              loading={loading}
            />
          )}
          {tab === 'journal' && <JournalScreen sessions={sessions} profile={profile} onProfileChange={changeProfile} />}
          {tab === 'profile' && (
            <ProfileScreen
              profile={profile}
              onProfileChange={changeProfile}
              workoutDays={workoutDays}
              since={since}
              planCount={workouts.length}
              sessions={sessions}
              onOpenWorkouts={() => setTab('workouts')}
              email={account?.user.email}
              onLogOut={onSignOut}
            />
          )}
        </View>
        <TabBar active={tab} onChange={setTab} />
      </SafeAreaView>
      <SelectWorkoutSheet
        visible={sheetOpen}
        workouts={workouts}
        selectedId={todayPlanId}
        onClose={() => setSheetOpen(false)}
        onChoose={(w) => {
          setTodayPlanId(w.id);
          setSheetOpen(false);
        }}
      />
      {dayDialogView}
      {toast.view}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  hidden: { display: 'none' },
}));
