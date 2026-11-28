import { ScrollView, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Brand } from '../components/Decor';
import WorkoutCard from '../components/WorkoutCard';
import { Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  workouts: Workout[];
  todayId: string | null;
  onOpen: (w: Workout) => void;
};

// The Workouts section: every saved workout. Tap one to edit it or start it.
export default function WorkoutsTab({ workouts, todayId, onOpen }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const today = workouts.find((w) => w.id === todayId);
  const others = workouts.filter((w) => w.id !== todayId);
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <Text style={styles.title}>Workouts</Text>
      <Text style={styles.sub}>Open a workout to edit it, then start it when you’re at the gym.</Text>

      {today && (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <MaterialCommunityIcons name="fire" size={15} color={colors.limeDark} />
            <Text style={styles.sectionTitle}>Planned for today</Text>
          </View>
          <WorkoutCard workout={today} isToday onPress={() => onOpen(today)} />
        </View>
      )}

      <View style={styles.section}>
        {today && <Text style={styles.sectionTitle}>All workouts</Text>}
        {others.map((w) => (
          <WorkoutCard key={w.id} workout={w} onPress={() => onOpen(w)} />
        ))}
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32 },
  title: { fontFamily: font.black, fontSize: 34, color: colors.text, marginTop: 10, letterSpacing: -1.2 },
  sub: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, marginTop: 4, lineHeight: 19 },
  section: { gap: 10, marginTop: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontFamily: font.bold, fontSize: 14, color: colors.text, borderRadius: radius.sm },
}));
