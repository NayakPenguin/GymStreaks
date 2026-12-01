import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { DAY_LABELS, DayStatus } from '../data';
import { calendarRange, CalendarMode, moveCalendar } from '../lib/activityCalendar';
import { font, makeStyles, useTheme } from '../theme';

type Props = { today: string; firstDate: string | null; statusForDate: (date: string) => DayStatus; loadRange?: (start: string, end: string) => Promise<void> };
export default function ActivityCalendar({ today, firstDate, statusForDate, loadRange }: Props) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [mode, setMode] = useState<CalendarMode>('week');
  const [anchor, setAnchor] = useState(today);
  const [result, setResult] = useState<{ key: string; failed: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const range = calendarRange(anchor, mode);
  const requestKey = `${range.start}:${range.end}:${retry}`;
  const loading = !!loadRange && result?.key !== requestKey;
  const failed = result?.key === requestKey && result.failed;
  useEffect(() => {
    if (!loadRange) return;
    let active = true;
    loadRange(range.start, range.end > today ? today : range.end)
      .then(() => { if (active) setResult({ key: requestKey, failed: false }); })
      .catch(() => { if (active) setResult({ key: requestKey, failed: true }); });
    return () => { active = false; };
  }, [loadRange, range.start, range.end, today, requestKey]);
  const current = today >= range.start && today <= range.end;
  const canBack = !firstDate || range.start > firstDate;
  const canForward = range.end < today;
  const cells = [...Array.from({ length: mode === 'month' ? range.offset : 0 }, () => null), ...range.days];
  while (cells.length % 7) cells.push(null);
  return <View style={[card, styles.card]}>
    <View style={styles.head}>
      <View style={styles.navigation}>
      <Feather name="calendar" size={18} color={colors.text} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Show ${mode === 'week' ? 'month' : 'week'}`} onPress={() => setMode(mode === 'week' ? 'month' : 'week')} hitSlop={8}>
        <Text style={styles.title}>{current ? 'This ' : ''}{mode === 'week' ? 'Week' : 'Month'}</Text>
      </Pressable>
      {(['left', 'right'] as const).map((dir) => {
        const enabled = dir === 'left' ? canBack : canForward;
        return <Pressable key={dir} accessibilityRole="button" accessibilityLabel={`${dir === 'left' ? 'Previous' : 'Next'} ${mode}`} disabled={!enabled} style={[styles.arrow, !enabled && { opacity: 0.3 }]} onPress={() => setAnchor(moveCalendar(anchor, mode, dir === 'left' ? -1 : 1))}>
          <Feather name={`chevron-${dir}`} size={20} color={colors.text} />
        </Pressable>;
      })}
      </View>
      <Text style={[styles.meta, styles.range]}>{mode === 'week' ? range.label.replace(/, \d{4}$/, '') : range.label}</Text>
    </View>
    {!current && <Pressable onPress={() => setAnchor(today)} accessibilityRole="button" style={{ alignSelf: 'flex-end' }}><Text style={styles.return}>Today</Text></Pressable>}
    <View style={styles.grid}>
      {DAY_LABELS.map((d) => <View key={d} style={styles.cell}><Text style={styles.meta}>{d}</Text></View>)}
      {cells.map((date, i) => {
        if (!date) return <View key={`empty-${i}`} style={styles.cell} />;
        const applicable = date <= today && (!firstDate || date >= firstDate);
        const status = applicable ? statusForDate(date) : 'none';
        return <View key={date} style={styles.cell} accessibilityLabel={`${date}: ${applicable ? status === 'workout' ? 'trained' : status === 'rest' ? 'rest day' : status === 'skipped' ? 'skipped' : 'no activity' : date > today ? 'future' : 'before you joined'}`}>
          {mode === 'month' && <Text style={[styles.meta, !applicable && { opacity: 0.35 }]}>{Number(date.slice(-2))}</Text>}
          <View style={[styles.day, status === 'workout' && { backgroundColor: colors.lime }, status === 'rest' && { backgroundColor: colors.lavender }, date === today && { borderColor: colors.text, borderWidth: 2 }, !applicable && { opacity: 0.35 }]}>
            {status === 'workout' ? <Feather name="check" size={18} color={colors.ink} />
              : status === 'rest' ? <MaterialCommunityIcons name="weather-night" size={17} color={colors.ink} />
              : status === 'skipped' ? <Feather name="x" size={15} color={colors.text3} />
              : firstDate && date < firstDate ? <Feather name="minus" size={14} color={colors.text3} />
              : date === today ? <Text style={styles.date}>{Number(date.slice(-2))}</Text> : null}
          </View>
        </View>;
      })}
    </View>
    {loading && <Text style={styles.meta} accessibilityLiveRegion="polite">Loading activity…</Text>}
    {failed && <Pressable onPress={() => setRetry(retry + 1)} accessibilityRole="button"><Text style={styles.return}>Couldn’t load activity. Tap to retry.</Text></Pressable>}
  </View>;
}
const useStyles = makeStyles((colors) => ({
  card: { padding: 16, gap: 10 }, head: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' },
  navigation: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  range: { marginLeft: 'auto', textAlign: 'right' },
  title: { fontFamily: font.bold, fontSize: 17, color: colors.text, textDecorationLine: 'underline' },
  arrow: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center' },
  meta: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  return: { fontFamily: font.bold, fontSize: 12, color: colors.text, textDecorationLine: 'underline' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }, cell: { width: '14.285714%', alignItems: 'center', justifyContent: 'center', gap: 4 },
  day: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  date: { fontFamily: font.bold, fontSize: 12, color: colors.text },
}));
