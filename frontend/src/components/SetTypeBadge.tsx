import { Pressable, Text } from 'react-native';
import { SetType } from '../data';
import { Colors, font, makeStyles, useTheme } from '../theme';

export const setTypeStyle = (colors: Colors): Record<SetType, { fg: string; bg: string; name: string }> => ({
  warmup: { fg: colors.warmup, bg: colors.warmupSoft, name: 'Warm-up' },
  normal: { fg: colors.text, bg: colors.soft, name: 'Normal' },
  drop: { fg: colors.drop, bg: colors.dropSoft, name: 'Drop set' },
});

type Props = {
  type: SetType;
  label: string; // "W", "D" or the set number
  onPress?: () => void;
  size?: number;
  dark?: boolean; // done state in a live workout
};

// The small square at the start of each set row. Tap it to change the set type.
export default function SetTypeBadge({ type, label, onPress, size = 30, dark }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const s = setTypeStyle(colors)[type];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${s.name} set ${label}. Change set type`}
      style={[
        styles.badge,
        { width: size, height: size, backgroundColor: dark ? colors.card : s.bg },
        type !== 'normal' && { borderColor: s.fg + '40' },
      ]}
    >
      <Text style={[styles.text, { color: s.fg, fontSize: size * 0.43 }]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  badge: {
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  text: { fontFamily: font.extrabold },
}));
