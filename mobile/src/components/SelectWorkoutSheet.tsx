import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WorkoutTemplate } from '../data';
import { colors, radius } from '../theme';
import WorkoutList from './WorkoutList';

type Props = {
  visible: boolean;
  onClose: () => void;
  onStart: (t: WorkoutTemplate) => void;
};

// Bottom sheet: "Select Today's Workout".
export default function SelectWorkoutSheet({ visible, onClose, onStart }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>FLEXIBLE SCHEDULE</Text>
              <Text style={styles.title}>Select Today’s Workout</Text>
            </View>
            <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityLabel="Close">
              <Feather name="x" size={18} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <WorkoutList onStart={onStart} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: colors.muted },
  title: { fontSize: 21, fontWeight: '800', color: colors.text, marginTop: 4 },
  close: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
