import { ScrollView, StyleSheet, Text } from 'react-native';
import WorkoutList from '../components/WorkoutList';
import { WorkoutTemplate } from '../data';
import { colors } from '../theme';

export default function WorkoutsTab({ onStart }: { onStart: (t: WorkoutTemplate) => void }) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>FLEXIBLE SCHEDULE</Text>
      <Text style={styles.title}>Workouts</Text>
      <Text style={styles.sub}>Pick any workout, any day. Every session adds to your total.</Text>
      <WorkoutList onStart={onStart} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 32 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: colors.muted, marginTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 4 },
  sub: { fontSize: 13.5, color: colors.muted, marginTop: 4, marginBottom: 16 },
});
