import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';
import WorkoutCard from './WorkoutCard';

type Props = {
  visible: boolean;
  workouts: Workout[];
  selectedId: string | null;
  onClose: () => void;
  onChoose: (w: Workout) => void;
};

// Bottom sheet: pick which workout is planned for today.
export default function SelectWorkoutSheet({ visible, workouts, selectedId, onClose, onChoose }: Props) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={kicker}>FLEXIBLE SCHEDULE</Text>
              <Text style={styles.title}>Choose today’s workout</Text>
              <Text style={styles.sub}>You can edit it before you start.</Text>
            </View>
            <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityLabel="Close">
              <Feather name="x" size={18} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
            {workouts.map((w) => (
              <WorkoutCard key={w.id} workout={w} isToday={w.id === selectedId} action="choose" onPress={() => onChoose(w)} />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,18,20,0.45)' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  title: { fontFamily: font.black, fontSize: 24, color: colors.text, marginTop: 4, letterSpacing: -0.6 },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 2 },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
