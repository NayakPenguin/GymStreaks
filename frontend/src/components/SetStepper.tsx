import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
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
  min?: number;
  max?: number;
  width?: number; // shrinks on narrow screens (default STEPPER_WIDTH)
  size?: 'md' | 'lg' | 'lgCompact'; // lg: big number and buttons, fills its row; lgCompact: same for half a row
  unit?: string; // shown after the number in the lg size
  onFocus?: () => void;
};

// "− 80 +" control for a weight, reps, height… The number can also be typed:
// tapping it clears the field (the old value stays visible as a hint), so whatever you type replaces it.
// Values are kept between min and max: anything above max becomes max as you type; anything below min
// is fixed when you leave the field. Leaving it empty keeps the old value.
export default function SetStepper({ value, onChange, step, decimals, label, min = 0, max = 999, width, size = 'md', unit, onFocus }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const reveal = useRevealOnFocus();
  const [draft, setDraft] = useState<string | null>(null); // text while typing; null when not editing
  const [midW, setMidW] = useState(0); // room for the number, measured
  const editing = draft !== null;
  const num = parseFloat(value) || 0;
  const lg = size !== 'md';
  const half = size === 'lgCompact';
  const compact = !lg && !!width && width < 92; // narrow phones: smaller − / + buttons leave room for the number

  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  const bump = (d: number) => onChange(formatKg(clamp(num + d)));

  const type = (raw: string) => {
    let v = decimals ? cleanNumber(raw) : cleanNumber(raw).replace('.', '');
    const n = parseFloat(v);
    if (Number.isFinite(n) && n > max) v = formatKg(max);
    setDraft(v);
    const m = parseFloat(v);
    if (Number.isFinite(m) && m >= min && !v.endsWith('.')) onChange(formatKg(m)); // live update once it's valid
  };

  const finish = () => {
    if (draft !== null && draft !== '') {
      const n = parseFloat(draft);
      if (Number.isFinite(n)) onChange(formatKg(clamp(n)));
    }
    setDraft(null);
  };

  const icon = lg ? (half ? 15 : 20) : 13;
  // The number shrinks to fit its space, so long values (102.5, 69.5) are never cut off.
  const shown = (editing && draft ? draft : value) || ' ';
  const baseFont = lg ? (half ? 24 : 32) : compact ? 13.5 : 15;
  const DIGIT = 0.62; // average digit width, as a share of the font size
  const unitW = lg && unit ? unit.length * 9 + 4 : 0;
  const chars = Math.max(2, [...shown].reduce((n, c) => n + (c === '.' ? 0.45 : 1), 0)); // a "." is narrow
  const fitFont = midW ? Math.max(10, Math.min(baseFont, (midW - unitW - 2) / (chars * DIGIT))) : baseFont;
  return (
    <View style={[styles.wrap, lg && styles.wrapLg, half && styles.wrapHalf, width && !lg ? { width } : null, editing && styles.wrapEditing]}>
      <Pressable
        onPress={() => bump(-step)}
        disabled={num <= min}
        style={({ pressed }) => [styles.btn, compact && styles.btnSm, lg && styles.btnLg, half && styles.btnHalf, pressed && styles.pressed, num <= min && styles.btnOff]}
        hitSlop={4}
        accessibilityLabel={`Less ${label}`}
      >
        <Feather name="minus" size={icon} color={colors.text} />
      </Pressable>
      <View style={styles.middle} onLayout={(e) => setMidW(e.nativeEvent.layout.width)}>
        <TextInput
          value={editing ? draft : value}
          placeholder={editing ? value : undefined}
          placeholderTextColor={colors.text3}
          onChangeText={type}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          style={[styles.input, lg && styles.inputLg, { fontSize: fitFont }, lg && unit ? { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: chars * fitFont * DIGIT + 8 } : null]}
          maxLength={decimals ? 6 : 3}
          onFocus={() => {
            setDraft('');
            reveal();
            onFocus?.();
          }}
          onBlur={finish}
          onSubmitEditing={finish}
          returnKeyType="done"
          accessibilityLabel={label}
        />
        {lg && !!unit && <Text style={styles.unitLg}>{unit}</Text>}
      </View>
      <Pressable
        onPress={() => bump(step)}
        disabled={num >= max}
        style={({ pressed }) => [styles.btn, compact && styles.btnSm, lg && styles.btnLg, half && styles.btnHalf, pressed && styles.pressed, num >= max && styles.btnOff]}
        hitSlop={4}
        accessibilityLabel={`More ${label}`}
      >
        <Feather name="plus" size={icon} color={colors.text} />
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
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  wrapLg: { width: '100%', height: 68, borderRadius: 34, paddingHorizontal: 8, backgroundColor: colors.bg },
  wrapHalf: { height: 56, borderRadius: 28, paddingHorizontal: 5 },
  wrapEditing: { borderColor: colors.text, backgroundColor: colors.card },
  btn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  btnSm: { width: 22, height: 22, borderRadius: 11 },
  btnLg: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  btnHalf: { width: 34, height: 34, borderRadius: 17 },
  btnOff: { opacity: 0.35 },
  pressed: { backgroundColor: colors.lime },
  middle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  input: {
    flex: 1,
    height: 36,
    textAlign: 'center',
    fontFamily: font.bold,
    fontSize: 15,
    color: colors.text,
    padding: 0,
    minWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null), // web only: the field's own border shows focus
  },
  inputLg: { height: 60, fontFamily: font.black, fontSize: 32, letterSpacing: -0.8 },
  unitLg: { fontFamily: font.semibold, fontSize: 15, color: colors.text2, marginLeft: 2, marginTop: 8 },
}));
