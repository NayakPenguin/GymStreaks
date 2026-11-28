import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SetType } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';
import { setTypeStyle } from './SetTypeBadge';

const OPTIONS: { type: SetType; letter: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; hint: string }[] = [
  { type: 'warmup', letter: 'W', icon: 'fire', hint: 'Lighter set to prime the movement. Not counted as volume.' },
  { type: 'normal', letter: '1', icon: 'dumbbell', hint: 'A working set at your planned weight.' },
  { type: 'drop', letter: 'D', icon: 'trending-down', hint: 'Drop the weight straight after a set and keep going.' },
];

type Props = {
  visible: boolean;
  current: SetType | null;
  onSelect: (t: SetType) => void;
  onRemove: () => void;
  onClose: () => void;
};

// Bottom sheet to pick Warm-up / Normal / Drop for a set, or remove it.
export default function SetTypeSheet({ visible, current, onSelect, onRemove, onClose }: Props) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.grabber} />
          <Text style={kicker}>SET TYPE</Text>
          <Text style={styles.title}>What kind of set is this?</Text>

          {OPTIONS.map((o) => {
            const s = setTypeStyle(colors)[o.type];
            const on = current === o.type;
            return (
              <Pressable
                key={o.type}
                onPress={() => onSelect(o.type)}
                style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { opacity: 0.8 }]}
              >
                <View style={[styles.big, { backgroundColor: s.bg }]}>
                  <Text style={[styles.letter, { color: s.fg }]}>{o.letter}</Text>
                  <View style={[styles.icon, { backgroundColor: s.fg }]}>
                    <MaterialCommunityIcons name={o.icon} size={11} color={colors.card} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{s.name}</Text>
                  <Text style={styles.hint}>{o.hint}</Text>
                </View>
                {on && <Feather name="check" size={18} color={colors.text} />}
              </Pressable>
            );
          })}

          <Pressable onPress={onRemove} style={({ pressed }) => [styles.remove, pressed && { opacity: 0.8 }]}>
            <Feather name="trash-2" size={16} color={colors.danger} />
            <Text style={styles.removeText}>Remove this set</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,18,20,0.45)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 8 },
  title: { fontFamily: font.extrabold, fontSize: 20, color: colors.text, marginBottom: 6 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  optionOn: { borderColor: colors.text },
  big: { width: 46, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: font.extrabold, fontSize: 20 },
  icon: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.card,
  },
  name: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: colors.text2, marginTop: 2, lineHeight: 17 },
  remove: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    marginTop: 4,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  removeText: { fontFamily: font.bold, fontSize: 14, color: colors.danger },
}));
