import { Modal, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, makeStyles, radius, useTheme } from '../theme';

export type Option<T extends string> = { value: T; label: string; hint?: string; icon?: keyof typeof Feather.glyphMap; disabled?: boolean };

type Props<T extends string> = {
  visible: boolean;
  kicker: string;
  title: string;
  options: Option<T>[];
  selected?: T; // leave out for a list of actions (nothing pre-ticked; each row shows a › instead)
  onSelect: (v: T) => void;
  onClose: () => void;
};

// Simple bottom sheet with a list of choices (visibility, units, appearance…).
export default function OptionSheet<T extends string>({ visible, kicker: kickerText, title, options, selected, onSelect, onClose }: Props<T>) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.grabber} />
          <Text style={kicker}>{kickerText}</Text>
          <Text style={styles.title}>{title}</Text>
          <View style={{ gap: 8, marginTop: 12 }}>
            {options.map((o) => {
              const on = o.value === selected;
              return (
                <Pressable
                  key={o.value}
                  disabled={o.disabled}
                  onPress={() => onSelect(o.value)}
                  style={[styles.option, on && styles.optionOn, o.disabled && { opacity: 0.45 }]}
                  accessibilityRole={selected === undefined ? 'button' : 'radio'}
                  accessibilityState={{ selected: on, disabled: o.disabled }}
                >
                  {o.icon && (
                    <View style={[styles.icon, on && { backgroundColor: colors.lime }]}>
                      <Feather name={o.icon} size={17} color={on ? colors.ink : colors.text} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{o.label}</Text>
                    {!!o.hint && <Text style={styles.hint}>{o.hint}</Text>}
                  </View>
                  {selected === undefined ? (
                    <Feather name="chevron-right" size={20} color={colors.text2} />
                  ) : (
                    on && <Feather name="check" size={18} color={colors.text} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: 18, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 22, color: colors.text, marginTop: 4, letterSpacing: -0.4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  optionOn: { borderColor: colors.text },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: colors.text2, marginTop: 1 },
}));
