import { useEffect, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import TabBar, { Tab } from './src/components/TabBar';
import SelectWorkoutSheet from './src/components/SelectWorkoutSheet';
import HomeScreen from './src/screens/HomeScreen';
import WorkoutsTab from './src/screens/WorkoutsTab';
import EditWorkoutScreen from './src/screens/EditWorkoutScreen';
import LiveWorkoutScreen from './src/screens/LiveWorkoutScreen';
import JournalScreen from './src/screens/JournalScreen';
import ShareSummaryScreen from './src/screens/ShareSummaryScreen';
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
  Workout,
} from './src/data';
import ProfileScreen from './src/screens/ProfileScreen';
import { Profile, seedProfile, seedSessions, Session, sessionFromLive } from './src/journal';
import { makeStyles, ThemeMode, ThemeProvider, useTheme } from './src/theme';

// Theme mode (system / light / dark) wraps everything.
export default function App() {
  const [mode, setMode] = useState<ThemeMode>('system');
  return (
    <SafeAreaProvider>
      <ThemeProvider mode={mode} setMode={setMode}>
        <Main />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

// All state lives here for now (no backend yet). It resets when the app reloads.
function Main() {
  const { scheme } = useTheme();
  const styles = useStyles();
  const barStyle = scheme === 'dark' ? 'light' : 'dark';
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  const [tab, setTab] = useState<Tab>('home');
  const [workouts, setWorkouts] = useState<Workout[]>(seedWorkouts);
  const [history, setHistory] = useState<History>(seedHistory);
  const [todayPlanId, setTodayPlanId] = useState<string | null>(null);
  const [todayStatus, setTodayStatus] = useState<DayStatus>('none');
  const [lastSession, setLastSession] = useState<SessionSummary | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); // Edit workout screen
  const [liveId, setLiveId] = useState<string | null>(null); // Live workout screen
  const [showSummary, setShowSummary] = useState(false); // Share Summary screen
  const [restSecs, setRestSecs] = useState(DEFAULT_REST); // shared rest time between sets
  const [sessions, setSessions] = useState<Session[]>(seedSessions); // journal, newest first
  const [todaySessionId, setTodaySessionId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(seedProfile);

  const week = useMemo(() => currentWeek(), []);
  const weekStatus: DayStatus[] = seedWeek.map((s, i) =>
    i < week.todayIndex ? s : i === week.todayIndex ? todayStatus : 'none',
  );

  const editing = workouts.find((w) => w.id === editingId) ?? null;
  const live = workouts.find((w) => w.id === liveId) ?? null;
  const planned = workouts.find((w) => w.id === todayPlanId) ?? null;

  // Android back button: leave the edit screen. (The live screen handles its own discard pop-up.)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showSummary) {
        setShowSummary(false);
        return true;
      }
      if (liveId) return true; // stay in the live workout; use Discard or Finish
      if (editingId) {
        setEditingId(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [liveId, editingId, showSummary]);

  if (!fontsLoaded && !fontError) return null;

  const openWorkout = (id: string) => {
    setTab('workouts');
    setEditingId(id);
  };

  const finishWorkout = (summary: SessionSummary, logged: LiveExercise[]) => {
    // Remember what was lifted, for next time's "Previous" column.
    setHistory((prev) => {
      const next = { ...prev };
      for (const e of logged) {
        const done = e.sets.filter((s) => s.done).map(({ type, kg, reps }) => ({ type, kg, reps }));
        if (done.length) next[e.exId] = done;
      }
      return next;
    });
    // Log it in the journal.
    if (live) {
      const session = sessionFromLive(live, logged, summary, profile);
      setSessions((prev) => [session, ...prev.filter((x) => x.id !== todaySessionId)]);
      setTodaySessionId(session.id);
    }
    setLastSession(summary);
    setTodayStatus('workout');
    setLiveId(null);
    setEditingId(null);
    setTab('home');
    setShowSummary(true);
  };

  if (showSummary && lastSession) {
    return (
      <View style={styles.root}>
        <StatusBar style={barStyle} />
        <ShareSummaryScreen summary={lastSession} onDone={() => setShowSummary(false)} />
      </View>
    );
  }

  if (live) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <LiveWorkoutScreen
          workout={live}
          history={history}
          onDiscard={() => setLiveId(null)}
          onFinish={finishWorkout}
          restSecs={restSecs}
          onRestChange={setRestSecs}
        />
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
          onChange={(w) => setWorkouts((prev) => prev.map((x) => (x.id === w.id ? w : x)))}
          onBack={() => setEditingId(null)}
          onStart={() => setLiveId(editing.id)}
          restSecs={restSecs}
          onRestChange={setRestSecs}
        />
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
              workoutDays={baseStats.workoutDays + (todayStatus === 'workout' ? 1 : 0)}
              restDays={baseStats.restDays + (todayStatus === 'rest' ? 1 : 0)}
              skipped={baseStats.skipped}
              since={baseStats.since}
              weeklyGoal={baseStats.weeklyGoal}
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
              onMarkRest={() => setTodayStatus('rest')}
              onShare={() => setShowSummary(true)}
              onUndoToday={() => {
                setTodayStatus('none');
                setLastSession(null);
                if (todaySessionId) setSessions((prev) => prev.filter((x) => x.id !== todaySessionId));
                setTodaySessionId(null);
              }}
            />
          )}
          {tab === 'workouts' && <WorkoutsTab workouts={workouts} todayId={todayPlanId} onOpen={(w) => setEditingId(w.id)} />}
          {tab === 'journal' && <JournalScreen sessions={sessions} profile={profile} onProfileChange={setProfile} />}
          {tab === 'profile' && (
            <ProfileScreen
              profile={profile}
              onProfileChange={setProfile}
              workoutDays={baseStats.workoutDays + (todayStatus === 'workout' ? 1 : 0)}
              since={baseStats.since}
              planCount={workouts.length}
              sessions={sessions}
              onOpenWorkouts={() => setTab('workouts')}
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
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
}));
