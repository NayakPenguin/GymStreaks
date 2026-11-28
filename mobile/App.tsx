import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import TabBar, { Tab } from './src/components/TabBar';
import SelectWorkoutSheet from './src/components/SelectWorkoutSheet';
import HomeScreen, { SessionSummary } from './src/screens/HomeScreen';
import WorkoutScreen from './src/screens/WorkoutScreen';
import WorkoutsTab from './src/screens/WorkoutsTab';
import ComingSoon from './src/screens/ComingSoon';
import { baseStats, currentWeek, DayStatus, seedWeek, WorkoutTemplate } from './src/data';
import { colors } from './src/theme';

// All state lives here for now (no backend yet). It resets when the app reloads.
export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [active, setActive] = useState<WorkoutTemplate | null>(null);
  const [todayStatus, setTodayStatus] = useState<DayStatus>('none');
  const [lastSession, setLastSession] = useState<SessionSummary | null>(null);

  const { todayIndex, label: weekLabel } = useMemo(() => currentWeek(), []);

  // Earlier days come from sample data; today comes from what the user logged; later days are empty.
  const week: DayStatus[] = seedWeek.map((s, i) => (i < todayIndex ? s : i === todayIndex ? todayStatus : 'none'));

  const workoutDays = baseStats.workoutDays + (todayStatus === 'workout' ? 1 : 0);
  const restDays = baseStats.restDays + (todayStatus === 'rest' ? 1 : 0);

  const startWorkout = (t: WorkoutTemplate) => {
    setSheetOpen(false);
    setActive(t);
  };

  const finishWorkout = (summary: SessionSummary) => {
    setLastSession(summary);
    setTodayStatus('workout');
    setActive(null);
    setTab('home');
  };

  if (active) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <WorkoutScreen template={active} onCancel={() => setActive(null)} onFinish={finishWorkout} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.safe}>
        <View style={styles.body}>
          {tab === 'home' && (
            <HomeScreen
              workoutDays={workoutDays}
              restDays={restDays}
              skipped={baseStats.skipped}
              since={baseStats.since}
              week={week}
              weekLabel={weekLabel}
              todayIndex={todayIndex}
              todayStatus={todayStatus}
              lastSession={lastSession}
              onSelectWorkout={() => setSheetOpen(true)}
              onMarkRest={() => setTodayStatus('rest')}
              onUndoToday={() => {
                setTodayStatus('none');
                setLastSession(null);
              }}
            />
          )}
          {tab === 'workouts' && <WorkoutsTab onStart={startWorkout} />}
          {tab === 'journal' && <ComingSoon title="Journal" icon="book-open" />}
          {tab === 'profile' && <ComingSoon title="Profile" icon="user" />}
        </View>
        <TabBar active={tab} onChange={setTab} />
      </SafeAreaView>
      <SelectWorkoutSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} onStart={startWorkout} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
});
