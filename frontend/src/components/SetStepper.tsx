import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { cleanNumber, formatKg } from '../data';
import { font, makeStyles, useTheme } from '../theme';
import { useRevealOnFocus } from './KeyboardAwareScrollView';

type Props = {
  value: string;
  onChange: (v: string) => void;
  step: number; // 2.5 for kg, 1 for reps
  decimals?: boolean;
  label: string; // for screen readers: "weight" / "reps"
  max?: number;
  width?: number; // shrinks on narrow screens (default STEPPER_WIDTH)
  onFocus?: () => void;
};

// Compact "− 80 +" control for a set's weight or reps. The number can still be typed.
export default function SetStepper({ value, onChange, step, decimals, label, max = 999, width, onFocus }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const num = parseFloat(value) || 0;
  const reveal = useRevealOnFocus();
  const compact = !!width && width < 92; // narrow phones: smaller − / + buttons leave room for the number
  const btnStyle = compact ? styles.btnSm : null;
  const bump = (d: number) => onChange(formatKg(Math.min(max, Math.max(0, Math.round((num + d) * 100) / 100))));
  return (
    <View style={[styles.wrap, width ? { width } : null]}>
      <Pressable onPress={() => bump(-step)} style={({ pressed }) => [styles.btn, btnStyle, pressed && styles.pressed]} hitSlop={4} accessibilityLabel={`Less ${label}`}>
        <Feather name="minus" size={13} color={colors.text} />
      </Pressable>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(decimals ? cleanNumber(v) : cleanNumber(v).replace('.', ''))}
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        style={[styles.input, compact && { fontSize: 13.5 }]}
        maxLength={decimals ? 6 : 3}
        selectTextOnFocus
        onFocus={() => {
          reveal();
          onFocus?.();
        }}
        accessibilityLabel={label}
      />
      <Pressable onPress={() => bump(step)} style={({ pressed }) => [styles.btn, btnStyle, pressed && styles.pressed]} hitSlop={4} accessibilityLabel={`More ${label}`}>
        <Feather name="plus" size={13} color={colors.text} />
      </Pressable>
    </View>
  );
}

export const STEPPER_WIDTH = 98;

const useStyles = makeStyles((colors) => ({
  wrap: {
    width: STEPPER_WIDTH,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  btn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  btnSm: { width: 22, height: 22, borderRadius: 11 },
  pressed: { backgroundColor: colors.lime },
  input: {
    flex: 1,
    height: 38,
    textAlign: 'center',
    fontFamily: font.bold,
    fontSize: 15,
    color: colors.text,
    padding: 0,
    minWidth: 0,
  },
}));
