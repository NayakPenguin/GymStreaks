import { todayWorkoutId } from './src/lib/todayWorkout';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import type { Session as AuthSession } from '@supabase/supabase-js';
import TabBar, { Tab } from './src/components/TabBar';
import SelectWorkoutSheet from './src/components/SelectWorkoutSheet';
import { useToast } from './src/components/Toast';
import { LoadingOverlay, LoadingScreen } from './src/components/Loading';
import { HistoryProvider } from './src/components/HistoryButton';
import { exportProgress, exportWorkouts } from './src/exports/exportActions';
import type { SaveResult } from './src/exports/files';
import { DEFAULT_WORKOUT_NAME, dedupeNames, uniqueName } from './src/lib/workoutNames';
import UpdateBanner from './src/components/UpdateBanner';
import ConfirmDialog from './src/components/ConfirmDialog';
import HomeScreen from './src/screens/HomeScreen';
import DemoPeopleScreen from './src/screens/DemoPeopleScreen';
import { buildDemoPeople, DemoPerson } from './src/demoPeople';
import WorkoutsTab from './src/screens/WorkoutsTab';
import EditWorkoutScreen from './src/screens/EditWorkoutScreen';
import LiveWorkoutScreen from './src/screens/LiveWorkoutScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import ShareSummaryScreen from './src/screens/ShareSummaryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AuthScreen from './src/screens/AuthScreen';
import OnboardingScreen, { OnboardingAnswers } from './src/screens/OnboardingScreen';
import {
  baseStats,
  currentWeek,
  DEFAULT_REST,
  DayStatus,
  History,
  LiveExercise,
  linkToPlan,
  liveProgress,
  seedHistory,
  seedWorkouts,
  SessionSummary,
  uid,
  Workout,
} from './src/data';
import { isoDate, parseDate, Profile, seedProfile, seedSessions, Session, sessionFromLive } from './src/progress';
import { supabase } from './src/lib/supabase';
import * as api from './src/lib/api';
import { isSavable, registerCatalog, toBackendId } from './src/lib/catalog';
import { clearSnapshot, readSnapshot, writeSnapshot } from './src/lib/cache';
import { computeOverview, sexOf, StrengthOverview } from './src/strength';
import { personalizeWorkouts, setSuggestionContext } from './src/strength/suggest';
import { ageFromDob } from './src/lib/units';
import { materializeWorkouts, WorkoutFile } from './src/exports/workoutFormat';
import { useBackHandler } from './src/lib/useBackHandler';
import { font, makeStyles, ThemeMode, ThemeProvider, useTheme } from './src/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const longDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
const calendarStart = () => {
  const d = new Date();
  d.setDate(d.getDate() - 364);
  return isoDate(d);
};

// What Main starts from: the cached copy (fresh = false) until the network answers (fresh = true).
type BootData = api.Bootstrap & { fresh: boolean; liveSessionId?: string | null };

// Theme mode (system / light / dark) wraps everything.
export default function App() {
  // Opens in the light cream look; dark mode is one tap away (sun/moon button on Home).
  const [mode, setMode] = useState<ThemeMode>('light');
  return (
    <SafeAreaProvider>
      <ThemeProvider mode={mode} setMode={setMode}>
        <Root />
        <UpdateBanner />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const profileFromAnswers = (a: OnboardingAnswers, base: Profile): Profile => ({
  ...base,
  name: a.name,
  handle: a.name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
  gender: a.gender,
  dateOfBirth: a.dateOfBirth,
  age: ageFromDob(a.dateOfBirth),
  height: a.height,
  weight: a.weight,
  heightUnit: a.heightUnit,
  weightUnit: a.weightUnit,
  experience: a.experience,
});

// Last logged sets per exercise ("Last time" numbers in a live workout).
const buildHistory = (list: Session[]): History => {
  const map: History = {};
  for (const s of list) for (const e of s.exercises) if (!map[e.exId]) map[e.exId] = e.sets.map((x) => ({ type: x.type, kg: String(x.kg), reps: String(x.reps) }));
  return map;
};

// Starter plans with real UUIDs (so they can be saved with save_routine_plan) and weights suited to the profile.
const starterRoutines = (p: Pick<Profile, 'gender' | 'weight' | 'experience'>) =>
  personalizeWorkouts(seedWorkouts, { sex: sexOf(p.gender), bodyweightKg: p.weight, experience: p.experience }).map((w) => ({
    ...w,
    id: api.uuid(),
    exercises: w.exercises.filter((e) => isSavable(e.exId)),
  }));

// Decides what to show: sign in → (loading account) → onboarding → the app. Without Supabase it's a demo.
function Root() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const [authReady, setAuthReady] = useState(!supabase);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [holdAuth, setHoldAuth] = useState(false); // password reset: stay on the auth screen until it's saved
  const [finishingLink, setFinishingLink] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [boot, setBoot] = useState<BootData | null>(null);
  const [accountError, setAccountError] = useState('');
  const [developerDemo, setDeveloperDemo] = useState(false);
  const [demo, setDemo] = useState(!supabase);
  const demoPeople = useMemo(() => buildDemoPeople(), []);
  const [demoPerson, setDemoPerson] = useState<DemoPerson | null>(null);
  const [demoProfile, setDemoProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [onboardError, setOnboardError] = useState('');
  const userId = session?.user.id;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Sign-in links that open the app directly (e.g. Google on Android, or a link from an email).
  const url = Linking.useLinkingURL();
  useEffect(() => {
    if (!supabase || !url || Platform.OS === 'web' || !/[?#&](code|access_token|error_description)=/.test(url)) return;
    setFinishingLink(true);
    setLinkError('');
    api
      .finishOAuthRedirect(url)
      .catch((e) => setLinkError(errorText(e)))
      .finally(() => setFinishingLink(false));
  }, [url]);

  // Load everything for the signed-in account in one parallel round (profile decides onboarding vs. the app).
  const hasData = useRef(false);
  const loadAccount = useCallback(async (s: AuthSession) => {
    setAccountError('');
    try {
      const fresh = await api.loadEverything(s.user, isoDate(new Date()), calendarStart());
      hasData.current = true;
      setBoot({ ...fresh, fresh: true });
      const { draft, ...snapshot } = fresh;
      void writeSnapshot(s.user.id, { ...snapshot, liveSessionId: draft?.id ?? null });
    } catch (e) {
      if (!hasData.current) setAccountError(errorText(e)); // with a cached copy on screen, stay quiet and keep it
    }
  }, []);

  useEffect(() => {
    setBoot(null);
    hasData.current = false;
    if (!session) return;
    let alive = true;
    // Show the last copy saved on this phone straight away, then refresh from the network.
    readSnapshot(session.user.id).then((snap) => {
      if (!alive || !snap || hasData.current) return;
      registerCatalog(snap.catalog);
      hasData.current = true;
      setBoot({ ...snap, draft: null, fresh: false });
    });
    loadAccount(session);
    return () => {
      alive = false;
    };
    // only when the user changes (token refreshes keep the same account)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  const account = boot?.profile ?? null;

  // No wordmark until the fonts are in: Android measures text once, so "GymStreaks" drawn in the fallback font
  // would be clipped when the wider brand font arrives ("GymStre…").
  if (!fontsLoaded && !fontError) return <LoadingScreen brand={false} />;
  if (!authReady) return <LoadingScreen />;
  if (finishingLink) return <LoadingScreen message="Signing you in…" />;

  // Signed in to Supabase
  if (session && !holdAuth) {
    if (accountError)
      return (
        <LoadingScreen
          error={`We couldn’t load your account.\n${accountError}`}
          onRetry={() => loadAccount(session)}
          onSecondary={() => api.signOut()}
          secondaryLabel="Log out"
        />
      );
    if (!account) return <LoadingScreen message="Loading your account…" />;
    if (!account.onboarded) {
      return (
        <OnboardingScreen
          initialName={account.suggestedName}
          saving={saving}
          error={onboardError}
          onDone={async (a) => {
            setSaving(true);
            setOnboardError('');
            try {
              if (a.starterWorkouts) {
                const existing = await api.fetchRoutines();
                if (existing.length === 0)
                  for (const w of starterRoutines({ gender: a.gender, weight: a.weight, experience: a.experience })) await api.saveRoutine(w);
              }
              await api.recordBody(isoDate(new Date()), a.weight, a.height);
              await api.saveProfile({
                display_name: a.name,
                gender: a.gender,
                date_of_birth: a.dateOfBirth,
                height_cm: a.height,
                weight_kg: Math.round(a.weight * 100) / 100,
                height_unit: a.heightUnit,
                weight_unit: a.weightUnit,
                experience: a.experience,
                onboarding_completed: true,
              });
              // Reload first (picks up the starter workouts) so Home doesn't flash without plans; the onboarding
              // button keeps its spinner meanwhile. If the reload fails, still move on with what we know.
              await loadAccount(session);
              setBoot((b) => (b && !b.profile.onboarded ? { ...b, profile: { ...b.profile, ...profileFromAnswers(a, b.profile), onboarded: true } } : b));
            } catch (e) {
              setOnboardError(`Couldn’t finish setting up. ${errorText(e)}`);
            } finally {
              setSaving(false);
            }
          }}
        />
      );
    }
    return (
      <Main
        key={session.user.id}
        account={session}
        initialProfile={account}
        data={boot}
        onSignOut={async () => {
          await clearSnapshot(session.user.id);
          await api.signOut();
        }}
      />
    );
  }

  if (__DEV__ && Platform.OS === 'web' && new URLSearchParams(window.location.search).has('onboarding-preview')) {
    if (!demoProfile) return <OnboardingScreen onDone={a => setDemoProfile(profileFromAnswers(a, seedProfile))} />;
    return <Main account={null} initialProfile={demoProfile} onSignOut={() => setDemoProfile(null)} />;
  }

  // Not signed in
  if (!demo || holdAuth)
    return (
      <>
        <AuthScreen onDeveloperDemo={() => {setDeveloperDemo(true); setDemo(true);}} onHold={setHoldAuth} />
        {!!linkError && (
          <ConfirmDialog visible icon="alert-circle" title="Sign-in didn’t finish" body={linkError} cancelLabel="OK" onCancel={() => setLinkError('')} onConfirm={() => setLinkError('')} />
        )}
      </>
    );
  // Development preview only. Release builds keep the existing demo and account onboarding.
  if (__DEV__ || developerDemo) {
    if (!demoPerson) return <DemoPeopleScreen people={demoPeople} onSelect={setDemoPerson} onExit={developerDemo ? () => {setDeveloperDemo(false); setDemo(false);} : undefined} />;
    return <Main key={`demo-${demoPerson.id}`} account={null} initialProfile={demoPerson.profile} demoPerson={demoPerson} onSwitchDemo={() => setDemoPerson(null)} onSignOut={() => setDemoPerson(null)} />;
  }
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

type MainProps = {
  account: AuthSession | null;
  initialProfile: Profile & { restSeconds?: number };
  data?: BootData | null; // signed-in accounts: everything loaded by Root
  demoPerson?: DemoPerson;
  onSwitchDemo?: () => void;
  onSignOut: () => void | Promise<void>;
};

// The live workout that's on screen: the plan it came from, its backend draft, and where to resume from.
type LiveState = { routineId: string; sessionId: string | null; startedAt: number; initial?: LiveExercise[] };

// The app itself. With an account, data comes from Supabase; in the demo it's sample data in memory.
function Main({ account, initialProfile, data, demoPerson, onSwitchDemo, onSignOut }: MainProps) {
  const { scheme } = useTheme();
  const styles = useStyles();
  const barStyle = scheme === 'dark' ? 'light' : 'dark';
  const online = !!account;
  const toast = useToast();

  const [tab, setTab] = useState<Tab>(demoPerson && ['new','day-one','c'].includes(demoPerson.id) ? 'home' : demoPerson ? 'progress' : 'home');
  const [workouts, setWorkouts] = useState<Workout[]>(() =>
    online
      ? (data?.workouts ?? [])
      : personalizeWorkouts(seedWorkouts, { sex: sexOf(initialProfile.gender), bodyweightKg: initialProfile.weight, experience: initialProfile.experience }),
  );
  const [sessions, setSessions] = useState<Session[]>(online ? (data?.sessions ?? []) : (demoPerson?.sessions ?? seedSessions)); // progress, newest first
  const [history, setHistory] = useState<History>(() => (online ? buildHistory(data?.sessions ?? []) : demoPerson ? buildHistory(demoPerson.sessions) : seedHistory));
  const [calendar, setCalendar] = useState<api.CalendarDay[]>(data?.calendar ?? []);
  const [stats, setStats] = useState<api.ProfileStats | null>(data?.stats ?? null);
  const [onlineStrength, setOnlineStrength] = useState<StrengthOverview | null>(data?.strength ?? null);
  const [busy, setBusy] = useState<string | null>(null); // blocking overlay message
  const [todayPlanId, setTodayPlanId] = useState<string | null>(null);
  const [demoToday, setDemoToday] = useState<DayStatus>(demoPerson?.id === 'c' ? 'workout' : 'none');
  const [lastSession, setLastSession] = useState<SessionSummary | null>(demoPerson?.id === 'c' ? {
    name: 'Push Day', date: new Date().toLocaleDateString('en-GB', {weekday:'short', day:'numeric', month:'short'}), duration:'1:22:00', minutes:82, exercises:1, sets:3, volume:1425, deltaPct:null,
    top:{name:'Barbell Bench Press',kg:'60',reps:'11',isPR:false},
  } : null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newWorkoutId, setNewWorkoutId] = useState<string | null>(null); // created this visit (asks for a name on leaving)
  const [live, setLive] = useState<LiveState | null>(null);
  const [liveEditing, setLiveEditing] = useState(false); // "Edit workout" opened from the live workout
  const [liveLogged, setLiveLogged] = useState<LiveExercise[]>([]); // latest sets in the live workout (for Edit plan warnings)
  const [dayDialog, setDayDialog] = useState<'undo' | 'blocked' | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [restSecs, setRestSecs] = useState(initialProfile.restSeconds ?? DEFAULT_REST);
  const [demoSessionId, setDemoSessionId] = useState<string | null>(demoPerson?.id === 'c' ? 'demo-c-today' : null);
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const busyRef = useRef(false);

  const week = useMemo(() => currentWeek(), []);
  const today = useMemo(() => isoDate(new Date()), []);


  const showError = useCallback((e: unknown) => toast.show(errorText(e), { icon: 'alert-circle' }), [toast]);

  // Runs one blocking action at a time behind a loading overlay, so nothing can be tapped twice.
  const withBusy = async <T,>(message: string, fn: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined;
    busyRef.current = true;
    setBusy(message);
    try {
      return await fn();
    } catch (e) {
      showError(e);
      return undefined;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  // ---------- Loading from Supabase ----------
  const refreshCalendar = useCallback(async () => {
    const start = new Date();
    start.setDate(start.getDate() - 364);
    const [cal, st] = await Promise.all([api.fetchCalendar(isoDate(start), today, today), api.fetchStats(today)]);
    setCalendar(cal);
    setStats(st);
  }, [today]);

  const loadCalendarRange = useCallback(async (start: string, end: string) => {
    const days = await api.fetchCalendar(start, end, today);
    setCalendar((previous) => {
      const merged = new Map(previous.map((day) => [day.local_date, day]));
      days.forEach((day) => merged.set(day.local_date, day));
      return [...merged.values()];
    });
  }, [today]);

  const refreshHistory = useCallback(async () => {
    const weights = await api.fetchBodyweights();
    const list = await api.fetchHistory(profile, weights);
    setSessions(list);
    setHistory(buildHistory(list));
    return list;
  }, [profile]);

  const refreshRoutines = useCallback(async () => setWorkouts(await api.fetchRoutines()), []);

  const refreshStrength = useCallback(async () => {
    if (!online) return;
    try {
      setOnlineStrength(await api.fetchStrength(today));
    } catch {
      // keep the last score; it refreshes next time
    }
  }, [online, today]);

  // Root hands over the cached copy first, then fresh data from the network: take whatever is newest.
  const seenData = useRef(data);
  useEffect(() => {
    if (!data || data === seenData.current) return;
    seenData.current = data;
    setWorkouts((prev) => (Object.keys(pendingSaves.current).length ? prev : data.workouts)); // don't drop unsaved edits
    setSessions(data.sessions);
    setHistory(buildHistory(data.sessions));
    setCalendar(data.calendar);
    setStats(data.stats);
    setOnlineStrength(data.strength);
  }, [data]);

  // Resume an unfinished workout found when the app opened.
  const resumed = useRef(false);
  useEffect(() => {
    const draft = data?.fresh ? data.draft : null;
    if (resumed.current || !draft || !draft.routineId || !data!.workouts.some((r) => r.id === draft.routineId)) return;
    resumed.current = true;
    // Re-link the saved sets to the plan so later edits in "Edit plan" keep them.
    const initial = linkToPlan(draft.exercises, data!.workouts.find((r) => r.id === draft.routineId)!);
    setLiveLogged(initial);
    setLive((cur) => cur ?? { routineId: draft.routineId!, sessionId: draft.id, startedAt: draft.startedAt, initial });
    toast.show('Picked up your workout where you left off', { icon: 'play-circle' });
  }, [data, toast]);

  // Keep the cached copy current so the next launch opens instantly.
  useEffect(() => {
    if (!online || !data) return;
    const t = setTimeout(() => {
      void writeSnapshot(account!.user.id, {
        profile: { ...data.profile, ...profile, restSeconds: restSecs },
        catalog: data.catalog,
        workouts,
        sessions,
        calendar,
        stats: stats ?? data.stats,
        strength: onlineStrength,
        liveSessionId: live?.sessionId ?? null,
      });
    }, live?.sessionId ? 0 : 1500); // save right away when a workout starts or ends
    return () => clearTimeout(t);
  }, [online, data, account, profile, restSecs, workouts, sessions, calendar, stats, onlineStrength, live?.sessionId]);

  // Reopening the app during a workout: the saved copy (or the fresh data) says a workout is open, but it isn't
  // on screen yet. Show a loader instead of flashing Home. Gives up after a few seconds if the network is slow.
  const [resumeWaitOver, setResumeWaitOver] = useState(false);
  const draftToResume = data?.fresh ? data.draft : null;
  const awaitingResume =
    online &&
    !live &&
    !resumed.current &&
    !resumeWaitOver &&
    (data?.fresh ? !!draftToResume?.routineId && data.workouts.some((r) => r.id === draftToResume.routineId) : !!data?.liveSessionId);
  useEffect(() => {
    if (!awaitingResume) return;
    const t = setTimeout(() => setResumeWaitOver(true), 8000);
    return () => clearTimeout(t);
  }, [awaitingResume]);

  // Starting weights for newly added exercises: last logged weight, otherwise a suggestion for this profile.
  useEffect(() => {
    const lastLogged: Record<string, number> = {};
    const lastReps: Record<string, number> = {};
    for (const [exId, sets] of Object.entries(history)) {
      const previous = sets.find(s => s.type !== 'warmup');
      if (previous) {lastLogged[exId] = Number(previous.kg); lastReps[exId] = Number(previous.reps);}
    }
    setSuggestionContext({ sex: sexOf(profile.gender), bodyweightKg: profile.weight, experience: profile.experience }, lastLogged, lastReps);
  }, [history, profile.gender, profile.weight, profile.experience]);

  // Demo: the same Strength Engine, computed on the phone.
  const demoStrength = useMemo(
    () =>
      online
        ? null
        : computeOverview(
            sessions.map((s) => ({
              id: s.id,
              date: s.date,
              bodyweightKg: s.bodyweight,
              exercises: s.exercises.map((e) => ({
                exerciseId: toBackendId(e.exId),
                sets: e.sets.map((x) => ({ kg: x.kg, reps: x.reps, warmup: x.type === 'warmup' })),
              })),
            })),
            { sex: sexOf(profile.gender), age: profile.age },
            today,
          ),
    [online, sessions, profile.gender, profile.age, today],
  );
  const strength = online ? onlineStrength : demoStrength;

  // Save routine edits shortly after the last change (one save at a time per routine).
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
  // Saves a routine's pending edits right away (before starting it).
  const flushSave = async (id: string) => {
    const p = pendingSaves.current[id];
    if (!p) return;
    clearTimeout(p.timer);
    delete pendingSaves.current[id];
    await api.saveRoutine(p.latest);
  };

  // Rest time is a per-account setting.
  const restTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeRest = (secs: number) => {
    setRestSecs(secs);
    if (!online) return;
    if (restTimer.current) clearTimeout(restTimer.current);
    restTimer.current = setTimeout(() => api.saveProfile({ rest_seconds: secs }).catch(showError), 800);
  };

  // While a workout is live, save progress as a draft a moment after each change.
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveProgress = (logged: LiveExercise[]) => {
    if (!online || !live?.sessionId) return;
    const sid = live.sessionId;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => api.saveWorkoutDraft(sid, logged).catch(() => {}), 1500);
  };
  const stopDraftTimer = () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = null;
  };

  // ---------- Stats ----------
  const calByDate = useMemo(() => new Map(calendar.map((d) => [d.local_date, d])), [calendar]);
  const todayStatus: DayStatus = online ? api.dayStatusOf(calByDate.get(today)) : demoToday;
  const demoDates = new Set(sessions.map((s) => s.date));
  const demoStart = sessions.length ? sessions[sessions.length - 1].date : today;
  const demoElapsed = Math.round((parseDate(today).getTime() - parseDate(demoStart).getTime()) / 86400000);
  const workoutDays = online ? (stats?.training_days ?? 0) : (demoPerson ? demoDates.size : baseStats.workoutDays + (demoToday === 'workout' ? 1 : 0));
  const restDays = online ? (stats?.first_local_date ? Math.max(0, Math.round((parseDate(today).getTime() - parseDate(stats.first_local_date).getTime()) / 86400000) - (stats.training_days - (todayStatus === 'workout' ? 1 : 0))) + (todayStatus === 'rest' ? 1 : 0) : 0) : (demoPerson ? Math.max(0, demoElapsed - [...demoDates].filter((date) => date < today).length) : baseStats.restDays) + (demoToday === 'rest' ? 1 : 0);
  // First week: days before the account was created don't count (shown as not applicable on Home).
  const startIso = online ? isoDate(new Date(account!.user.created_at)) : demoPerson ? demoStart : null;
  const since = online
    ? longDate(stats?.first_local_date ? parseDate(stats.first_local_date) : new Date(account!.user.created_at))
    : demoPerson ? longDate(parseDate(demoStart)) : baseStats.since;

  const editing = workouts.find((w) => w.id === editingId) ?? null;
  const listed = workouts.filter((w) => w.exercises.length > 0); // empty plans aren't shown in lists
  const liveWorkout = live ? (workouts.find((w) => w.id === live.routineId) ?? null) : null;
  const effectiveTodayId = todayWorkoutId(workouts, sessions, today, todayPlanId);
  const planned = workouts.find((w) => w.id === effectiveTodayId) ?? null;
  const todaySession = sessions.find((x) => x.date === today);

  // Android Back follows the navigation instead of closing the app. Screens on top (exercise detail, sheets) handle
  // it first; a live workout is never left by Back, so progress can't be dropped by accident.
  const lastBack = useRef(0);
  useBackHandler(() => {
    if (busyRef.current) return true;
    if (dayDialog) {
      setDayDialog(null);
      return true;
    }
    if (showSummary) {
      setShowSummary(false);
      return true;
    }
    if (live) {
      if (liveEditing) setLiveEditing(false);
      else toast.show('Finish or discard the workout to leave', { icon: 'info' });
      return true;
    }
    if (editingId) {
      closeEditor();
      return true;
    }
    if (sheetOpen) {
      setSheetOpen(false);
      return true;
    }
    if (tab !== 'home') {
      setTab('home');
      return true;
    }
    if (Date.now() - lastBack.current < 2000) return false; // second press on Home closes the app
    lastBack.current = Date.now();
    toast.show('Press back again to exit', { icon: 'log-out' });
    return true;
  });

  // ---------- Actions ----------
  const openWorkout = (id: string) => {
    setTab('workouts');
    setEditingId(id);
  };

  // One workout per day: if today already has a workout or a rest day, undo it first.
  const startWorkout = (id: string) => {
    if (todayStatus !== 'none') return setDayDialog('blocked');
    setLiveLogged([]);
    if (!online) return setLive({ routineId: id, sessionId: null, startedAt: Date.now() });
    return withBusy('Starting your workout…', async () => {
      await flushSave(id);
      const sessionId = api.uuid();
      await api.startWorkoutDraft(id, today, sessionId);
      setLive({ routineId: id, sessionId, startedAt: Date.now() });
    });
  };

  const discardWorkout = () => {
    stopDraftTimer();
    const sid = live?.sessionId;
    setLive(null);
    setLiveEditing(false);
    if (online && sid) api.discardWorkoutDraft(sid).catch(showError);
  };

  const finishWorkout = (summary: SessionSummary, logged: LiveExercise[]) =>
    withBusy('Saving your workout…', async () => {
      if (!liveWorkout || !live) return;
      stopDraftTimer();
      if (online && live.sessionId) {
        await api.saveWorkoutDraft(live.sessionId, logged, true);
        await Promise.all([refreshHistory(), refreshCalendar(), refreshStrength()]);
      } else {
        const session = sessionFromLive(liveWorkout, logged, summary, profile);
        setSessions((prev) => [session, ...prev.filter((x) => x.id !== demoSessionId)]);
        setDemoSessionId(session.id);
        setDemoToday('workout');
        setHistory((prev) => {
          const next = { ...prev };
          for (const e of logged) {
            const done = e.sets.filter((s) => s.done).map(({ type, kg, reps }) => ({ type, kg, reps }));
            if (done.length) next[e.exId] = done;
          }
          return next;
        });
      }
      setLastSession(summary);
      setLive(null);
      setLiveEditing(false);
      setEditingId(null);
      setTab('progress');
      setShowSummary(true);
    });

  const markRest = () => {
    if (!online) return setDemoToday('rest');
    return withBusy('Logging your rest day…', async () => {
      await api.markRestDay(today);
      await refreshCalendar();
    });
  };

  const undoToday = () => {
    if (!online) {
      setDemoToday('none');
      setLastSession(null);
      if (demoSessionId) setSessions((prev) => prev.filter((x) => x.id !== demoSessionId));
      setDemoSessionId(null);
      toast.show(todayStatus === 'rest' ? 'Rest day removed' : 'Today’s workout removed', { icon: 'rotate-ccw' });
      return;
    }
    return withBusy('Undoing today…', async () => {
      if (todayStatus === 'rest') await api.unmarkRestDay(today);
      else if (todaySession) await api.deleteWorkout(todaySession.id);
      await Promise.all([refreshHistory(), refreshCalendar(), refreshStrength()]);
      setLastSession(null);
      toast.show(todayStatus === 'rest' ? 'Rest day removed' : 'Today’s workout removed', { icon: 'rotate-ccw' });
    });
  };

  const changeWorkout = (w: Workout) => {
    setWorkouts((prev) => prev.map((x) => (x.id === w.id ? w : x)));
    queueSave(w);
  };

  const deleteWorkout = (w: Workout) => {
    const p = pendingSaves.current[w.id];
    if (p) clearTimeout(p.timer);
    delete pendingSaves.current[w.id];
    if (!online) {
      setWorkouts((prev) => prev.filter((x) => x.id !== w.id));
      if (todayPlanId === w.id) setTodayPlanId(null);
      if (editingId === w.id) setEditingId(null);
      toast.show(`${w.name} deleted`, { icon: 'trash-2' });
      return;
    }
    return withBusy('Deleting workout…', async () => {
      await api.deleteRoutine(w.id);
      setWorkouts((prev) => prev.filter((x) => x.id !== w.id));
      if (todayPlanId === w.id) setTodayPlanId(null);
      if (editingId === w.id) setEditingId(null);
      toast.show(`${w.name} deleted`, { icon: 'trash-2' });
    });
  };

  const newWorkout = () => {
    const name = uniqueName(DEFAULT_WORKOUT_NAME, workouts.map((w) => w.name));
    if (!online) {
      const draft: Workout = { id: uid(), name, focus: [], exercises: [] };
      setNewWorkoutId(draft.id);
      setWorkouts((prev) => [...prev, draft]);
      return setEditingId(draft.id);
    }
    return withBusy('Creating workout…', async () => {
      const draft: Workout = { id: api.uuid(), name, focus: [], exercises: [] };
      await api.saveRoutine(draft);
      setNewWorkoutId(draft.id);
      setWorkouts((prev) => [...prev, draft]);
      setEditingId(draft.id);
    });
  };

  const importWorkouts = async (file: WorkoutFile) => {
    if (busyRef.current) throw new Error('Please wait for the current action to finish.');
    const added = materializeWorkouts(file, api.uuid);
    if (online && added.some((workout) => workout.exercises.some((exercise) => !isSavable(exercise.exId)))) throw new Error('This file contains an exercise that is not available for this account.');
    busyRef.current = true;
    try {
      if (online) for (const workout of added) await api.saveRoutine(workout);
      setWorkouts((previous) => [...previous, ...added]);
      toast.show(`Added ${added.length} ${added.length === 1 ? 'workout' : 'workouts'}`, { icon: 'check' });
    } catch (error) {
      const cleanup = await Promise.allSettled(added.map((workout) => api.deleteRoutine(workout.id)));
      if (cleanup.some((result) => result.status === 'rejected')) {
        await refreshRoutines();
        throw new Error('Import was interrupted. Some new plans could not be rolled back; review your workouts before retrying.');
      }
      throw error;
    } finally { busyRef.current = false; }
  };

  // Leaving the plan editor: a plan with no exercises isn't kept (it would only clutter the lists).
  const closeEditor = () => {
    const w = editing;
    setEditingId(null);
    setNewWorkoutId(null);
    if (!w || w.exercises.length > 0) return;
    const p = pendingSaves.current[w.id];
    if (p) clearTimeout(p.timer);
    delete pendingSaves.current[w.id];
    setWorkouts((prev) => prev.filter((x) => x.id !== w.id));
    if (todayPlanId === w.id) setTodayPlanId(null);
    if (online) api.deleteRoutine(w.id).catch(() => {});
    toast.show('Empty workout removed', { icon: 'trash-2' });
  };

  // Plans saved with the same name (e.g. the app closed while a clash was on screen) get their own number:
  // "Push Day", "Push Day 2"… Checked whenever the editor is closed.
  useEffect(() => {
    if (editingId) return;
    const changed = dedupeNames(workouts);
    if (!changed.length) return;
    const byId = new Map(changed.map((w) => [w.id, w]));
    setWorkouts((prev) => prev.map((w) => byId.get(w.id) ?? w));
    changed.forEach(queueSave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workouts, editingId]);

  const createStarters = () =>
    withBusy('Adding starter workouts…', async () => {
      for (const w of starterRoutines(profile)) await api.saveRoutine(w);
      await refreshRoutines();
      toast.show('Starter workouts added', { icon: 'check-circle' });
    });

  const changeProfile = (p: Profile) => {
    const bodyChanged = p.weight !== profile.weight || p.height !== profile.height;
    // Sex and age pick the benchmark set, so past workouts are re-scored when they change.
    const rescore = p.gender !== profile.gender || p.dateOfBirth !== profile.dateOfBirth || (!p.dateOfBirth && p.age !== profile.age);
    setProfile(p);
    if (!online) return;
    api
      .saveProfile({
        display_name: p.name,
        gender: p.gender,
        height_cm: Math.round(p.height),
        weight_kg: Math.round(p.weight * 100) / 100,
        weight_unit: p.weightUnit ?? 'kg',
        height_unit: p.heightUnit ?? 'cm',
        ...(p.dateOfBirth ? {} : { age_years: p.age }),
      })
      .then(() => (bodyChanged ? api.recordBody(today, p.weight, p.height) : undefined))
      .then(() => (rescore ? api.recomputeStrength().then(refreshStrength) : undefined))
      .catch(showError);
  };

  // Downloads (progress report, workout plans) run here, not inside a tab: the "Preparing…" message stays up
  // until the file is ready, and you can keep moving between tabs meanwhile. One download at a time.
  const [exportJob, setExportJob] = useState<'progress' | 'workouts' | null>(null);
  const exportRef = useRef(false);
  const runExport = async (job: 'progress' | 'workouts', preparing: string, task: () => Promise<SaveResult>) => {
    if (exportRef.current) return toast.show('A download is already being prepared', { icon: 'clock' });
    exportRef.current = true;
    setExportJob(job);
    toast.show(preparing, { sticky: true });
    await new Promise((r) => setTimeout(r, 60)); // let the spinner show before the work starts
    try {
      const where = await task();
      if (where === 'saved') toast.show('Downloaded · saved to your chosen folder', { icon: 'check-circle' });
      else if (where === 'downloaded') toast.show('Download started · check your Downloads', { icon: 'check-circle' });
      else if (where === 'shared') toast.show('Choose “Save to Files” to keep it', { icon: 'info' });
      else toast.show('Download cancelled', { icon: 'x' });
    } catch (e) {
      toast.show(`Couldn’t download. ${errorText(e)}`, { icon: 'alert-circle' });
    } finally {
      exportRef.current = false;
      setExportJob(null);
    }
  };
  const downloadProgress = () => runExport('progress', 'Preparing your progress report…', () => exportProgress(profile, sessions, strength));
  const downloadWorkouts = (format: 'json' | 'xlsx' | 'pdf') =>
    runExport('workouts', `Preparing your workout plans (${format === 'xlsx' ? 'Excel' : format.toUpperCase()})…`, () => exportWorkouts(listed, format));

  const logOut = () => withBusy(online ? 'Signing out…' : 'Leaving the demo…', async () => onSignOut());

  const deleteAccount = () =>
    withBusy('Deleting your account…', async () => {
      await clearSnapshot(account!.user.id);
      await api.deleteAccount();
    });

  // ---------- Screens ----------
  const todayName = lastSession?.name ?? todaySession?.name ?? 'workout';
  const dayDialogView = (() => {
    if (!dayDialog) return null;
    const close = () => setDayDialog(null);
    const isRest = todayStatus === 'rest';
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
              : `This removes today’s ${todayName} and its sets from your days trained and Progress.`
        }
        confirmLabel={isRest ? 'Undo rest day' : 'Undo workout'}
        onCancel={close}
        onConfirm={() => {
          close();
          undoToday();
        }}
      />
    );
  })();

  if (awaitingResume) return <LoadingScreen message="Opening your workout…" />;

  if (showSummary && lastSession) {
    return (
      <View style={styles.root}>
        <StatusBar style={barStyle} />
        <ShareSummaryScreen workoutDays={__DEV__ && demoPerson ? 69 : workoutDays} summary={__DEV__ && demoPerson ? { ...lastSession, volume: 1425, minutes: 82, duration: '1:22:00' } : lastSession} onDone={() => { setShowSummary(false); setTab('progress'); }} />
        {toast.view}
      </View>
    );
  }

  if (live && liveWorkout) {
    return (
      <HistoryProvider sessions={sessions} strength={strength}>
      <View style={styles.root}>
        <StatusBar style={liveEditing ? barStyle : 'light'} />
        {/* Kept mounted (just hidden) while editing, so the duration, set timer and rest keep running. */}
        <View style={[styles.body, liveEditing && styles.hidden]}>
          <LiveWorkoutScreen
            sessions={sessions}
            strength={strength}
            workout={liveWorkout}
            history={history}
            startedAt={live.startedAt}
            initialExercises={live.initial}
            onProgress={(logged) => {
              setLiveLogged(logged);
              saveProgress(logged);
            }}
            onDiscard={discardWorkout}
            onEdit={() => setLiveEditing(true)}
            onNotesChange={(planId, notes) =>
              changeWorkout({ ...liveWorkout, exercises: liveWorkout.exercises.map((e) => (e.id === planId ? { ...e, notes: notes || undefined } : e)) })
            }
            onFinish={finishWorkout}
            restSecs={restSecs}
            onRestChange={changeRest}
          />
        </View>
        {liveEditing && (
          <View style={styles.body}>
            <EditWorkoutScreen
              mode="live"
              workout={liveWorkout}
              liveDone={liveProgress(liveLogged)}
              isToday={false}
              onChange={changeWorkout}
              onBack={() => setLiveEditing(false)}
              restSecs={restSecs}
              onRestChange={changeRest}
            />
          </View>
        )}
        <LoadingOverlay message={busy} />
        {toast.view}
      </View>
      </HistoryProvider>
    );
  }

  if (editing) {
    return (
      <HistoryProvider sessions={sessions} strength={strength}>
      <View style={styles.root}>
        <StatusBar style={barStyle} />
        <EditWorkoutScreen
          workout={editing}
          isToday={editing.id === effectiveTodayId}
          onChange={changeWorkout}
          onBack={closeEditor}
          onStart={() => startWorkout(editing.id)}
          isNew={editing.id === newWorkoutId}
          otherNames={workouts.filter((w) => w.id !== editing.id).map((w) => w.name)}
          onDelete={() => deleteWorkout(editing)}
          restSecs={restSecs}
          onRestChange={changeRest}
        />
        {dayDialogView}
        <LoadingOverlay message={busy} />
        {toast.view}
      </View>
      </HistoryProvider>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={barStyle} />
      <SafeAreaView edges={['top']} style={styles.safe}>
        {__DEV__ && !online && demoPerson && (
          <View style={styles.demoBar}>
            <Text style={styles.demoLabel}>LOCAL DEMO · {demoPerson.name}</Text>
            <Pressable onPress={onSwitchDemo} accessibilityRole="button" accessibilityLabel="Switch demo person" hitSlop={8}>
              <Text style={styles.demoSwitch}>Switch person</Text>
            </Pressable>
          </View>
        )}
        <View style={styles.body}>
          {tab === 'home' && (
            <HomeScreen
              profile={profile}
              onProfileChange={changeProfile}
              sessions={sessions}
              workoutDays={workoutDays}
              restDays={restDays}
              since={since}
              today={today}
              firstDate={startIso}
              statusForDate={(date) => online ? (date < today && stats?.first_local_date && date >= stats.first_local_date && api.dayStatusOf(calByDate.get(date)) !== 'workout' ? 'rest' : api.dayStatusOf(calByDate.get(date))) : date === today ? demoToday : demoDates.has(date) ? 'workout' : demoPerson && date >= demoStart && date < today ? 'rest' : 'none'}
              loadCalendarRange={online ? loadCalendarRange : undefined}
              todayLabel={week.todayLabel}
              todayStatus={todayStatus}
              plannedWorkout={planned}
              lastSession={lastSession}
              onChooseWorkout={() => setSheetOpen(true)}
              onOpenWorkout={() => planned && openWorkout(planned.id)}
              onMarkRest={markRest}
              onShare={() => setShowSummary(true)}
              onUndoToday={() => setDayDialog('undo')}
              onOpenWorkouts={() => setTab('workouts')}
              onOpenProgress={() => setTab('progress')}
            />
          )}
          {tab === 'workouts' && (
            <WorkoutsTab
              sessions={sessions}
              onStart={(workout) => startWorkout(workout.id)}
              workouts={listed}
              todayId={effectiveTodayId}
              completedToday={todayStatus === 'workout'}
              onOpen={(w) => setEditingId(w.id)}
              onNew={newWorkout}
              onDelete={deleteWorkout}
              onCreateStarters={online ? createStarters : undefined}
              loading={!!busy}
              onImport={importWorkouts}
              onExport={downloadWorkouts}
              exporting={exportJob === 'workouts'}
            />
          )}
          {tab === 'progress' && <ProgressScreen sessions={sessions} profile={profile} strength={strength} onProfileChange={changeProfile} onDownload={downloadProgress} downloading={exportJob === 'progress'} onOpenWorkouts={() => setTab('workouts')} />}
          {tab === 'profile' && (
            <ProfileScreen
              profile={profile}
              onProfileChange={changeProfile}
              workoutDays={workoutDays}
              since={since}
              planCount={listed.length}
              onExport={downloadProgress}
              exporting={exportJob === 'progress'}
              onOpenWorkouts={() => setTab('workouts')}
              email={account?.user.email}
              onLogOut={logOut}
              onDeleteAccount={online ? deleteAccount : undefined}
            />
          )}
        </View>
        <TabBar active={tab} onChange={setTab} />
      </SafeAreaView>
      <SelectWorkoutSheet
        visible={sheetOpen}
        workouts={listed}
        selectedId={effectiveTodayId}
        onClose={() => setSheetOpen(false)}
        onChoose={(w) => {
          setTodayPlanId(w.id);
          setSheetOpen(false);
        }}
      />
      {dayDialogView}
      <LoadingOverlay message={busy} />
      {toast.view}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  demoBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  demoLabel: { fontFamily: font.bold, fontSize: 11, color: colors.text2 },
  demoSwitch: { fontFamily: font.bold, fontSize: 12, color: colors.text },
  hidden: { display: 'none' },
}));
