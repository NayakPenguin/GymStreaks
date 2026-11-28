import { Modal, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatClock } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

const PRESETS = [0, 30, 60, 90, 120, 150, 180, 240, 300];

type Props = {
  visible: boolean;
  title: string;
  value: number; // seconds, 0 = off
  onChange: (secs: number) => void;
  onClose: () => void;
  onStartNow?: () => void; // live workout only
};

// Bottom sheet to choose the rest time after each set of an exercise.
export default function RestTimeSheet({ visible, title, value, onChange, onClose, onStartNow }: Props) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const bump = (d: number) => onChange(Math.min(600, Math.max(0, value + d)));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.grabber} />
          <Text style={kicker}>REST TIMER</Text>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.sub}>One rest time for every exercise. It starts each time you finish a set.</Text>

          <View style={styles.dial}>
            <Pressable onPress={() => bump(-15)} style={styles.round} accessibilityLabel="15 seconds less">
              <Text style={styles.roundText}>−15</Text>
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.value}>{value === 0 ? 'Off' : formatClock(value)}</Text>
              <Text style={styles.valueLabel}>{value === 0 ? 'no timer' : 'minutes'}</Text>
            </View>
            <Pressable onPress={() => bump(15)} style={styles.round} accessibilityLabel="15 seconds more">
              <Text style={styles.roundText}>+15</Text>
            </Pressable>
          </View>

          <View style={styles.grid}>
            {PRESETS.map((p) => {
              const on = p === value;
              return (
                <Pressable key={p} onPress={() => onChange(p)} style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{p === 0 ? 'Off' : formatClock(p)}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            {onStartNow && value > 0 && (
              <Pressable onPress={onStartNow} style={({ pressed }) => [styles.outline, pressed && { opacity: 0.8 }]}>
                <Feather name="play" size={15} color={colors.text} />
                <Text style={styles.outlineText}>Start rest now</Text>
              </Pressable>
            )}
            <Pressable onPress={onClose} style={({ pressed }) => [styles.done, pressed && { opacity: 0.85 }]}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 22, color: colors.text, marginTop: 4, letterSpacing: -0.5 },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 2 },
  dial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, paddingHorizontal: 8 },
  round: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  value: { fontFamily: font.black, fontSize: 48, color: colors.text, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  valueLabel: { fontFamily: font.medium, fontSize: 12, color: colors.text2, marginTop: -4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  chip: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  chipTextOn: { color: colors.ink },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  outline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  outlineText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },
  done: { flex: 1, alignItems: 'center', paddingVertical: 15, borderRadius: radius.pill, backgroundColor: colors.primary },
  doneText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
}));
