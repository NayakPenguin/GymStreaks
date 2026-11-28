import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { font, makeStyles, useTheme } from '../theme';

type Point = { label: string; value: number };

type Props = {
  data: Point[];
  height?: number;
  min?: number; // y-axis floor (auto if omitted)
  max?: number; // y-axis ceiling (auto if omitted)
  unit?: string;
};

// Lime line + soft area fill, dots on each point, y labels on the left and a few date labels underneath.
export default function LineChart({ data, height = 150, min, max }: Props) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);

  // Round-number axis: exactly 4 equal steps (5, 10, 20, 25…) that cover all the data.
  const values = data.map((d) => d.value);
  const vMin = Math.min(...values, min ?? Infinity);
  const vMax = Math.max(...values, max ?? -Infinity);
  let lo = 0;
  let hi = 4;
  for (const step of [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) {
    hi = max ?? Math.ceil(vMax / step) * step;
    lo = hi - 4 * step;
    if (lo <= (min ?? vMin - step / 4)) break;
  }
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((hi - ((hi - lo) * i) / 4) * 10) / 10);

  const left = 30;
  const top = 8;
  const bottom = 22;
  const plotW = Math.max(0, width - left - 8);
  const plotH = height - top - bottom;
  const x = (i: number) => left + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo || 1)) * plotH;

  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const area = data.length ? `${line} L${x(data.length - 1).toFixed(1)},${top + plotH} L${x(0).toFixed(1)},${top + plotH} Z` : '';
  const stroke = scheme === 'dark' ? colors.lime : '#8FCB1E';

  // Show at most 4 date labels, evenly spread.
  const labelIdx = data.length <= 4 ? data.map((_, i) => i) : [0, Math.round((data.length - 1) / 3), Math.round(((data.length - 1) * 2) / 3), data.length - 1];

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && data.length > 0 && (
        <>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.lime} stopOpacity={0.45} />
                <Stop offset="1" stopColor={colors.lime} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {ticks.map((t) => (
              <Line key={t} x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} stroke={colors.line} strokeWidth={1} strokeDasharray="3 4" />
            ))}
            <Path d={area} fill="url(#fill)" />
            <Path d={line} fill="none" stroke={stroke} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            {data.map((d, i) => (
              <Circle key={i} cx={x(i)} cy={y(d.value)} r={4.5} fill={colors.lime} stroke={colors.ink} strokeWidth={1.8} />
            ))}
          </Svg>
          {ticks.map((t) => (
            <Text key={t} style={[styles.yLabel, { top: y(t) - 7 }]}>
              {t}
            </Text>
          ))}
          {labelIdx.map((i) => (
            <Text
              key={i}
              numberOfLines={1}
              style={[
                styles.xLabel,
                { left: Math.min(Math.max(x(i) - 26, left - 6), width - 52), top: height - 16 },
              ]}
            >
              {data[i].label}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  yLabel: { position: 'absolute', left: 0, width: 24, textAlign: 'right', fontFamily: font.medium, fontSize: 10.5, color: colors.text3 },
  xLabel: { position: 'absolute', width: 52, textAlign: 'center', fontFamily: font.medium, fontSize: 10.5, color: colors.text3 },
}));
