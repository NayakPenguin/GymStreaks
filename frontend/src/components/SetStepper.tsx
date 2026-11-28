import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { cleanNumber, formatKg } from '../data';
import { font, makeStyles, useTheme } from '../theme';

type Props = {
  value: string;
  onChange: (v: string) => void;
  step: number; // 2.5 for kg, 1 for reps
  decimals?: boolean;
  label: string; // for screen readers: "weight" / "reps"
  max?: number;
};

// Compact "− 80 +" control for a set's weight or reps. The number can still be typed.
export default function SetStepper({ value, onChange, step, decimals, label, max = 999 }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const num = parseFloat(value) || 0;
  const bump = (d: number) => onChange(formatKg(Math.min(max, Math.max(0, Math.round((num + d) * 100) / 100))));
  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => bump(-step)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} hitSlop={4} accessibilityLabel={`Less ${label}`}>
        <Feather name="minus" size={13} color={colors.text} />
      </Pressable>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(decimals ? cleanNumber(v) : cleanNumber(v).replace('.', ''))}
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        style={styles.input}
        maxLength={decimals ? 6 : 3}
        selectTextOnFocus
        accessibilityLabel={label}
      />
      <Pressable onPress={() => bump(step)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]} hitSlop={4} accessibilityLabel={`More ${label}`}>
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
