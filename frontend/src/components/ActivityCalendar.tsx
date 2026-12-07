import { useEffect, useRef, useState } from 'react';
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
  const failed = result?.key === requestKey && result.failed;
  // Weeks load quietly in the background (no loading text, so the card never jumps); a week already
  // loaded isn't fetched again.
  const loaded = useRef(new Set<string>());
  useEffect(() => {
    if (!loadRange) return;
    const rangeKey = `${range.start}:${range.end}`;
    if (loaded.current.has(rangeKey)) return;
    let active = true;
    loadRange(range.start, range.end > today ? today : range.end)
      .then(() => { loaded.current.add(rangeKey); if (active) setResult({ key: requestKey, failed: false }); })
      .catch(() => { if (active) setResult({ key: requestKey, failed: true }); });
    return () => { active = false; };
  }, [loadRange, range.start, range.end, today, requestKey]);
  const current = today >= range.start && today <= range.end;
  const canBack = !firstDate || range.start > firstDate;
  const canForward = range.end < today;
  const cells = [...Array.from({ length: mode === 'month' ? range.offset : 0 }, () => null), ...range.days];
  while (cells.length % 7) cells.push(null);
  return <View style={[card, styles.card]}>
    {/* Title on the left; date range and both arrows pinned to the right edge, so the arrows never move
        when the title changes (This Week / Week / This Month / Month) */}
    <View style={styles.head}>
      <Pressable style={styles.titleBtn} accessibilityRole="button" accessibilityLabel={`Show ${mode === 'week' ? 'month' : 'week'}`} onPress={() => setMode(mode === 'week' ? 'month' : 'week')} hitSlop={8}>
        <Feather name="calendar" size={18} color={colors.text} />
        <Text style={styles.title} numberOfLines={1}>{current ? 'This ' : ''}{mode === 'week' ? 'Week' : 'Month'}</Text>
        {/* Shows the title can be tapped to switch between the week and the whole month */}
        <View style={styles.expand}>
          <Feather name={mode === 'week' ? 'maximize-2' : 'minimize-2'} size={12} color={colors.text} />
        </View>
      </Pressable>
      <Text style={[styles.meta, styles.range]} numberOfLines={1}>{mode === 'week' ? range.label.replace(/, \d{4}$/, '') : range.label}</Text>
      {(['left', 'right'] as const).map((dir) => {
        const enabled = dir === 'left' ? canBack : canForward;
        return <Pressable key={dir} accessibilityRole="button" accessibilityLabel={`${dir === 'left' ? 'Previous' : 'Next'} ${mode}`} disabled={!enabled} style={[styles.arrow, !enabled && { opacity: 0.3 }]} onPress={() => setAnchor(moveCalendar(anchor, mode, dir === 'left' ? -1 : 1))}>
          <Feather name={`chevron-${dir}`} size={20} color={colors.text} />
        </Pressable>;
      })}
    </View>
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
    {failed && <Pressable onPress={() => setRetry(retry + 1)} accessibilityRole="button"><Text style={styles.return}>Couldn’t load activity. Tap to retry.</Text></Pressable>}
  </View>;
}
const useStyles = makeStyles((colors) => ({
  card: { padding: 16, gap: 10 }, head: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  titleBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  range: { flex: 1, textAlign: 'right', marginLeft: 8, marginRight: 2 },
  title: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  expand: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, marginLeft: -2 },
  arrow: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center' },
  meta: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  return: { fontFamily: font.bold, fontSize: 12, color: colors.text, textDecorationLine: 'underline' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }, cell: { width: '14.285714%', alignItems: 'center', justifyContent: 'center', gap: 4 },
  day: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  date: { fontFamily: font.bold, fontSize: 12, color: colors.text },
}));
