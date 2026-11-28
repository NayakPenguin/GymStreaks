// Small hand-drawn style graphics: flame mascot, dumbbell logo, sparklines, doodle strokes.
import { Text, View } from 'react-native';
import Svg, { Ellipse, Line, Path, Polyline, Rect } from 'react-native-svg';
import { font, makeStyles, useTheme } from '../theme';

// Lime flame with a smiley face and doodle sparks — one self-contained drawing, no overlapping views.
export function FlameMascot({ size = 96 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* sparks */}
      <Line x1={33} y1={24} x2={39} y2={10} stroke={SPARK} strokeWidth={5} strokeLinecap="round" />
      <Line x1={24} y1={33} x2={11} y2={27} stroke={SPARK} strokeWidth={5} strokeLinecap="round" />
      <Line x1={24} y1={45} x2={12} y2={49} stroke={SPARK} strokeWidth={5} strokeLinecap="round" />
      {/* flame: one smooth outline with an S-curved tip */}
      <Path
        d="M58 8 C52 20 60 28 70 38 C80 48 86 56 86 68 C86 83 73 94 57 94 C41 94 28 83 28 67 C28 52 38 44 46 34 C50 28 52 20 58 8 Z"
        fill={colors.lime}
        stroke={colors.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      {/* inner flame */}
      <Path d="M57 46 C60 56 73 61 73 74 C73 84 66 90 57 90 C48 90 41 84 41 75 C41 63 53 58 57 46 Z" fill="#E4FA92" />
      {/* face */}
      <Ellipse cx={49} cy={70} rx={3.6} ry={4.4} fill={colors.ink} />
      <Ellipse cx={65} cy={70} rx={3.6} ry={4.4} fill={colors.ink} />
      <Path d="M48 79 Q57 86 66 79" stroke={colors.ink} strokeWidth={3.6} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const SPARK = '#B6E12A';

// Dumbbell with lime plates. The outline follows the text colour (black in light mode, cream in dark) unless `color` is set.
export function DumbbellMark({ size = 26, color: colorProp }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  const color = colorProp ?? colors.text;
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 40 25">
      <Line x1={8} y1={12.5} x2={32} y2={12.5} stroke={color} strokeWidth={3} strokeLinecap="round" />
      <Rect x={3} y={4} width={7} height={17} rx={2.5} fill={colors.lime} stroke={color} strokeWidth={2.6} />
      <Rect x={30} y={4} width={7} height={17} rx={2.5} fill={colors.lime} stroke={color} strokeWidth={2.6} />
    </Svg>
  );
}

// Logo: dumbbell + wordmark.
export function Brand({ size = 18 }: { size?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.brand}>
      <DumbbellMark size={size * 1.5} />
      <Text style={[styles.brandText, { fontSize: size }]}>GymStreaks</Text>
    </View>
  );
}

// Tiny line chart for stat cards.
export function Sparkline({ data, color, width = 80, height = 26 }: { data: number[]; color: string; width?: number; height?: number }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = 3;
  const points = data
    .map((v, i) => {
      const x = pad + (i / (data.length - 1)) * (width - pad * 2);
      const y = pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <Svg width={width} height={height}>
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontFamily: font.bold, color: colors.text, letterSpacing: -0.3 },
}));
