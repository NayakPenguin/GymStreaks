// Small hand-drawn style graphics: flame mascot, dumbbell logo, sparklines, doodle strokes.
import { BRAND_PATH, BRAND_VIEWBOX } from './brandPath';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polyline, Rect } from 'react-native-svg';
import { font, makeStyles, useTheme } from '../theme';

// Brand mark for the launcher and wordmark; the mascot remains separate.
export function LogoMark({ size = 28, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  return <Svg width={size * 455 / 605} height={size} viewBox={BRAND_VIEWBOX}>
    <Path d={BRAND_PATH} fill={color ?? colors.text} fillRule="evenodd" />
  </Svg>;
}

// Use the supplied artwork unchanged. Display it larger inside the mascot box
// to compensate for the transparent padding in the source image.
export function FlameMascot({ size = 96 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Image
        source={require('../../assets/brand/flame-mascot.png')}
        resizeMode="contain"
        accessible={false}
        style={{ position: 'absolute', width: size * 1.45, height: size * 1.45, left: -size * 0.175, top: -size * 0.22 }}
      />
    </View>
  );
}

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

// Doodle avatar: friendly face on a lime tile (placeholder until profile photos exist).
export function Avatar({ size = 96 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x={0} y={0} width={100} height={100} rx={22} fill={colors.lime} />
      {/* shirt */}
      <Path d="M18 100 C20 80 34 72 50 72 C66 72 80 80 82 100 Z" fill={colors.ink} />
      {/* neck + face */}
      <Rect x={43} y={60} width={14} height={14} rx={5} fill="#F6D7BE" stroke={colors.ink} strokeWidth={2.5} />
      <Ellipse cx={50} cy={46} rx={19} ry={21} fill="#F6D7BE" stroke={colors.ink} strokeWidth={3} />
      {/* hair */}
      <Path d="M30 44 C28 26 40 18 52 19 C64 19 73 27 70 42 C66 34 58 31 50 34 C43 36 36 37 30 44 Z" fill={colors.ink} />
      {/* face */}
      <Circle cx={43} cy={48} r={2.4} fill={colors.ink} />
      <Circle cx={58} cy={48} r={2.4} fill={colors.ink} />
      <Path d="M43 56 Q50.5 62 58 56" stroke={colors.ink} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      {/* sparks */}
      <Line x1={82} y1={22} x2={88} y2={14} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
      <Line x1={84} y1={32} x2={93} y2={30} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

// Logo: flame mark + wordmark.
export function Brand({ size = 18 }: { size?: number }) {
  const styles = useStyles();
  const { scheme } = useTheme();
  const brandColor = scheme === 'dark' ? '#FF8177' : '#E2513C'; // coral in both themes; deeper on the light cream background
  return (
    <View style={styles.brand}>
      <LogoMark size={size * 1.55} color={brandColor} />
      {/* One line, never scaled by the system font size, with a little end room so no glyph gets clipped */}
      <Text style={[styles.brandText, { fontSize: size, color: brandColor }]} numberOfLines={1} allowFontScaling={false}>
        GymStreaks
      </Text>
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
  brandText: { fontFamily: font.bold, color: colors.text, letterSpacing: -0.3, paddingRight: 2, flexShrink: 0 },
}));
