import { useRef, useState } from 'react';
import { GestureResponderEvent, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { font, makeStyles, useTheme } from '../theme';

type Point = { label: string; value: number };

type Props = {
  data: Point[];
  height?: number;
  min?: number; // y-axis floor (auto if omitted)
  max?: number; // y-axis ceiling (auto if omitted)
  unit?: string;
  dotRadius?: number;
  selectedIndex?: number;
  onSelect?: (index: number) => void;
  maxDots?: number; // Limit visible markers for dense local demo histories; line retains every point.
};

// Lime line + soft area fill, dots on each point, y labels on the left and a few date labels underneath.
export default function LineChart({ data, height = 150, min, max, dotRadius = 4.5, maxDots = Infinity, selectedIndex, onSelect }: Props) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const gestureStart = useRef({ x: 0, y: 0 });
  const scrubbing = useRef(false);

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

  const selected = selectedIndex != null && selectedIndex >= 0 && selectedIndex < data.length ? selectedIndex : null;
  const selectAt = (event: GestureResponderEvent) => {
    if (!onSelect || !data.length || !plotW) return;
    const fraction = Math.max(0, Math.min(1, event.nativeEvent.locationX / plotW));
    onSelect(Math.round(fraction * (data.length - 1)));
  };
  const dotStep = Math.max(1, Math.ceil(data.length / maxDots));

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
            {data.map((d, i) => (i % dotStep === 0 || i === data.length - 1) ? (
              <Circle key={i} cx={x(i)} cy={y(d.value)} r={dotRadius} fill={colors.lime} stroke={colors.ink} strokeWidth={dotRadius < 4 ? 1.2 : 1.8} />
            ) : null)}
            {selected !== null && <>
              <Line x1={x(selected)} x2={x(selected)} y1={top} y2={top + plotH} stroke={colors.text2} strokeWidth={1} strokeDasharray="3 3" />
              <Circle cx={x(selected)} cy={y(data[selected].value)} r={5} fill={colors.lime} stroke={colors.ink} strokeWidth={2} />

            </>}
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
          {onSelect && (
            <View
              style={{ position: 'absolute', left, top: 0, width: plotW, height: height - bottom }}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Explore strength history"
              accessibilityHint="Touch or drag horizontally to inspect a workout. Adjust to move between points."
              accessibilityValue={{ min: 0, max: data.length - 1, now: selected ?? data.length - 1, text: selected !== null ? `${data[selected].label}, ${data[selected].value}` : 'Touch to inspect' }}
              accessibilityActions={[{ name: 'increment', label: 'Next point' }, { name: 'decrement', label: 'Previous point' }]}
              onAccessibilityAction={(event) => onSelect(Math.max(0, Math.min(data.length - 1, (selected ?? data.length - 1) + (event.nativeEvent.actionName === 'increment' ? 1 : -1))))}
              onStartShouldSetResponder={() => true}
              onResponderGrant={(event) => {
                gestureStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
                scrubbing.current = false;
                selectAt(event);
              }}
              onResponderMove={(event) => {
                const dx = Math.abs(event.nativeEvent.pageX - gestureStart.current.x);
                const dy = Math.abs(event.nativeEvent.pageY - gestureStart.current.y);
                if (dx > 5 && dx > dy) scrubbing.current = true;
                if (scrubbing.current) selectAt(event);
              }}
              onResponderTerminationRequest={() => !scrubbing.current}
              onResponderRelease={(event) => { selectAt(event); scrubbing.current = false; }}
              onResponderTerminate={() => { scrubbing.current = false; }}
            />
          )}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  yLabel: { position: 'absolute', left: 0, width: 24, textAlign: 'right', fontFamily: font.medium, fontSize: 10.5, color: colors.text3 },
  xLabel: { position: 'absolute', width: 52, textAlign: 'center', fontFamily: font.medium, fontSize: 10.5, color: colors.text3 },
}));
