import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { templates, WorkoutTemplate } from '../data';
import { colors, radius } from '../theme';

// The list of workout cards with a Start button. Used in the picker sheet and on the Workouts tab.
export default function WorkoutList({ onStart }: { onStart: (t: WorkoutTemplate) => void }) {
  return (
    <View style={styles.list}>
      {templates.map((t) => (
        <Pressable key={t.id} onPress={() => onStart(t)} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
          <View style={styles.info}>
            <Text style={styles.name}>{t.name}</Text>
            <Text style={styles.meta} numberOfLines={2}>
              {[...t.focus, `${t.exercises.length} exercises`].join(' • ')}
            </Text>
          </View>
          <View style={styles.start}>
            <Text style={styles.startText}>Start</Text>
            <Feather name="chevron-right" size={14} color={colors.text} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPressed: { borderColor: colors.text },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12.5, color: colors.muted },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.lime,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  startText: { fontSize: 13, fontWeight: '700', color: colors.text },
});
