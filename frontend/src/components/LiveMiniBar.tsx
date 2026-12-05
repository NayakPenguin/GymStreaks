import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { name: string; startedAt: number; done: number; total: number; onOpen: () => void };

const clock = (secs: number) => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
};

// The live workout, minimized: sits just above the tab bar while you move around the app. Tap to go back to it.
export default function LiveMiniBar({ name, startedAt, done, total, onOpen }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onOpen}
        style={({ pressed }) => [styles.bar, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel={`Live workout ${name}, ${clock(elapsed)}, ${done} of ${total} sets done. Open workout`}
      >
        <View style={styles.dotWrap}>
          <View style={styles.dot} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            Live · {done}/{total} sets
          </Text>
        </View>
        <Text style={styles.time}>{clock(elapsed)}</Text>
        <View style={styles.open}>
          <Feather name="chevron-up" size={18} color={colors.ink} />
        </View>
      </Pressable>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${total ? (done / total) * 100 : 0}%` }]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { marginHorizontal: 12, marginBottom: 8, borderRadius: radius.lg, backgroundColor: colors.ink, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 14, paddingRight: 10 },
  dotWrap: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(200,241,53,0.18)', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime },
  name: { fontFamily: font.extrabold, fontSize: 14.5, color: '#fff', letterSpacing: -0.2 },
  meta: { fontFamily: font.medium, fontSize: 11.5, color: colors.inkText, marginTop: 1 },
  time: { fontFamily: font.black, fontSize: 17, color: '#fff', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  open: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, backgroundColor: colors.ink3 },
  fill: { height: 3, backgroundColor: colors.lime },
}));
