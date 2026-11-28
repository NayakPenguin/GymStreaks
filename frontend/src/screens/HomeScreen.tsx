import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Brand, DumbbellMark, FlameMascot, Sparkline } from '../components/Decor';
import ExerciseThumb from '../components/ExerciseThumb';
import { countSets, DAY_LABELS, DayStatus, estimateMinutes, SessionSummary, Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';


type Props = {
  workoutDays: number;
  restDays: number;
  skipped: number;
  since: string;
  weeklyGoal: number;
  week: DayStatus[];
  weekDates: number[];
  weekLabel: string;
  todayIndex: number;
  todayLabel: string;
  todayStatus: DayStatus;
  plannedWorkout: Workout | null;
  lastSession: SessionSummary | null;
  onChooseWorkout: () => void;
  onOpenWorkout: () => void;
  onMarkRest: () => void;
  onShare: () => void;
  onUndoToday: () => void;
};

// Sample trends for the stat sparklines (real history comes with the backend).
const TREND_TOTAL = [3, 4, 4, 6, 5, 7, 8, 8, 10];
const TREND_REST = [2, 3, 2, 4, 3, 5, 4, 6, 6];
const TREND_SKIP = [3, 2, 3, 2, 2, 3, 2, 2, 2];

const countSize = (n: number) => {
  const digits = String(n).length;
  const fontSize = digits <= 2 ? 120 : digits === 3 ? 100 : 80;
  return { fontSize, lineHeight: fontSize * 1.02 };
};

export default function HomeScreen(p: Props) {
  const { colors, card, scheme, setMode } = useTheme();
  const styles = useStyles();
  const weekWorkouts = p.week.filter((s) => s === 'workout').length;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Brand />
        <View style={styles.headerBtns}>
          <Pressable
            style={styles.bell}
            onPress={() => setMode(scheme === 'dark' ? 'light' : 'dark')}
            accessibilityLabel={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            hitSlop={6}
          >
            <Feather name={scheme === 'dark' ? 'sun' : 'moon'} size={18} color={colors.text} />
          </Pressable>
          <Pressable style={styles.bell} accessibilityLabel="Notifications" hitSlop={6}>
          <Feather name="bell" size={19} color={colors.text} />
          <View style={styles.bellDot} />
          </Pressable>
        </View>
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.heroRow}>
          {/* Smaller type for 3–4 digit counts so the number and flame always fit on one line */}
          <Text style={[styles.count, countSize(p.workoutDays)]} numberOfLines={1}>
            {p.workoutDays}
          </Text>
          <FlameMascot size={96} />
        </View>
        <Text style={styles.heroTitle}>days trained since {p.since}</Text>
        <Text style={styles.heroSub}>Rest days never reset your progress.</Text>
      </View>

      {/* Stats */}
      <View style={styles.stats}>
        <Stat icon={<DumbbellMark size={20} />} label={'Total\nDays'} value={p.workoutDays + p.restDays} trend={TREND_TOTAL} color="#8FCB1E" />
        <Stat
          icon={<MaterialCommunityIcons name="weather-night" size={20} color={colors.text} />}
          label={'Rest\nDays'}
          value={p.restDays}
          trend={TREND_REST}
          color="#9A85F0"
        />
        <Stat
          icon={<Feather name="minus-circle" size={18} color={colors.text} />}
          label={'Skipped\nDays'}
          value={p.skipped}
          trend={TREND_SKIP}
          color={colors.text3}
        />
      </View>

      {/* This week */}
      <View style={[card, styles.weekCard]}>
        <View style={styles.weekHead}>
          <Feather name="calendar" size={18} color={colors.text} />
          <Text style={styles.weekTitle}>This Week</Text>
          <View style={{ flex: 1 }} />
          <Text style={styles.weekMeta}>
            {weekWorkouts}/{p.weeklyGoal} · {p.weekLabel}
          </Text>
        </View>
        <View style={styles.weekRow}>
          {DAY_LABELS.map((d, i) => (
            <DayCell
              key={d}
              label={d}
              date={p.weekDates[i]}
              status={p.week[i]}
              isToday={i === p.todayIndex}
              isFuture={i > p.todayIndex}
            />
          ))}
        </View>
      </View>

      {/* Today */}
      <TodayCard {...p} />
    </ScrollView>
  );
}

function Stat({ icon, label, value, trend, color }: { icon: React.ReactNode; label: string; value: number; trend: number[]; color: string }) {
  const { card } = useTheme();
  const styles = useStyles();
  return (
    <View style={[card, styles.stat]}>
      <View style={styles.statHead}>
        {icon}
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Sparkline data={trend} color={color} width={78} height={24} />
    </View>
  );
}

function DayCell(props: { label: string; date: number; status: DayStatus; isToday: boolean; isFuture: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { label, date, status, isToday, isFuture } = props;
  let dot;
  if (status === 'workout') {
    dot = (
      <View style={[styles.dot, styles.dotDone]}>
        <Feather name="check" size={18} color={colors.ink} />
      </View>
    );
  } else if (status === 'rest') {
    dot = (
      <View style={[styles.dot, styles.dotRest]}>
        <MaterialCommunityIcons name="weather-night" size={17} color={colors.ink} />
      </View>
    );
  } else if (status === 'skipped') {
    dot = (
      <View style={[styles.dot, styles.dotRing]}>
        <Feather name="x" size={15} color={colors.text3} />
      </View>
    );
  } else {
    dot = (
      <View style={[styles.dot, isToday ? styles.dotToday : isFuture ? styles.dotRing : styles.dotRing]}>
        {isToday && <Text style={styles.dotDate}>{date}</Text>}
      </View>
    );
  }
  return (
    <View style={styles.day}>
      <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>{label}</Text>
      {dot}
    </View>
  );
}

function TodayCard(p: Props) {
  const { colors, card, kicker } = useTheme();
  const styles = useStyles();
  const w = p.plannedWorkout;

  if (p.todayStatus === 'workout' || p.todayStatus === 'rest') {
    const done = p.todayStatus === 'workout';
    return (
      <View style={[card, styles.today, !done && { backgroundColor: colors.lavenderSoft, borderColor: colors.lavender }]}>
        <View style={styles.todayTop}>
          <View style={[styles.statusIcon, { backgroundColor: done ? colors.lime : colors.lavender }]}>
            {done ? (
              <Feather name="check" size={18} color={colors.ink} />
            ) : (
              <MaterialCommunityIcons name="weather-night" size={18} color={colors.ink} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={kicker}>{done ? 'WORKOUT COMPLETE' : 'REST DAY'}</Text>
            <Text style={styles.todayTitle}>{done ? p.lastSession?.name ?? 'Workout done' : 'Recovery counts'}</Text>
          </View>
        </View>
        {done && p.lastSession ? (
          <View style={styles.summaryRow}>
            <Summary icon="repeat" value={String(p.lastSession.sets)} label="sets" />
            <Summary icon="clock" value={p.lastSession.duration} label="time" />
            <Summary icon="layers" value={`${p.lastSession.volume.toLocaleString()}`} label="kg moved" />
          </View>
        ) : (
          <Text style={styles.todayBody}>Rest day logged. Your days trained stay safe — come back stronger.</Text>
        )}
        <View style={styles.row2}>
          {done && (
            <Pressable onPress={p.onShare} style={({ pressed }) => [styles.shareBtn, { flex: 1 }, pressed && styles.pressed]}>
              <Feather name="share" size={15} color={colors.onPrimary} />
              <Text style={styles.shareText}>Share</Text>
            </Pressable>
          )}
          <Pressable onPress={p.onUndoToday} style={({ pressed }) => [styles.outlineBtn, done && { flex: 1 }, pressed && styles.pressed]}>
            <Feather name="rotate-ccw" size={14} color={colors.text} />
            <Text style={styles.outlineText}>Undo today</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (w) {
    return (
      <View style={[card, styles.today]}>
        <Text style={[kicker, { color: colors.limeDark }]}>TODAY’S PLAN</Text>
        <View style={styles.planRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.todayTitle}>{w.name}</Text>
            <Text style={styles.todayBody}>
              {w.exercises.length} exercises · {countSets(w)} sets · ~{estimateMinutes(w)} min
            </Text>
          </View>
          <View style={styles.thumbRow}>
            {w.exercises.slice(0, 3).map((e, i) => (
              <View key={e.id} style={[styles.thumbWrap, { marginLeft: i === 0 ? 0 : -12, zIndex: 10 - i }]}>
                <ExerciseThumb exId={e.exId} size={38} radius={19} />
              </View>
            ))}
          </View>
        </View>
        <Pressable onPress={p.onOpenWorkout} style={({ pressed }) => [styles.blackBtn, pressed && styles.pressed]}>
          <Feather name="play" size={17} color={colors.onPrimary} />
          <Text style={styles.blackText}>Open Today’s Workout</Text>
        </Pressable>
        <View style={styles.row2}>
          <Pressable onPress={p.onChooseWorkout} style={({ pressed }) => [styles.outlineBtn, { flex: 1 }, pressed && styles.pressed]}>
            <Feather name="shuffle" size={14} color={colors.text} />
            <Text style={styles.outlineText}>Change</Text>
          </Pressable>
          <Pressable onPress={p.onMarkRest} style={({ pressed }) => [styles.outlineBtn, styles.restBtn, { flex: 1 }, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="weather-night" size={15} color={colors.lavenderDark} />
            <Text style={styles.outlineText}>Rest day</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[card, styles.today]}>
      <Text style={kicker}>TODAY</Text>
      <Text style={styles.todayTitle}>What are we training?</Text>
      <Text style={styles.todayBody}>Pick a workout to keep the count going, or log a rest day.</Text>
      <Pressable onPress={p.onChooseWorkout} style={({ pressed }) => [styles.blackBtn, pressed && styles.pressed]}>
        <Feather name="play" size={17} color={colors.onPrimary} />
        <Text style={styles.blackText}>Choose Today’s Workout</Text>
      </Pressable>
      <Pressable onPress={p.onMarkRest} style={({ pressed }) => [styles.outlineBtn, styles.restBtn, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="weather-night" size={15} color={colors.lavenderDark} />
        <Text style={styles.outlineText}>Mark as rest day</Text>
      </Pressable>
    </View>
  );
}

function Summary({ icon, value, label }: { icon: 'repeat' | 'clock' | 'layers'; value: string; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.summary}>
      <Feather name={icon} size={13} color={colors.text2} />
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 28, gap: 14 },
  pressed: { opacity: 0.85 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBtns: { flexDirection: 'row', gap: 8 },
  bell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.lime,
    borderWidth: 1.5,
    borderColor: colors.card,
  },

  hero: { paddingTop: 2 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  count: { fontFamily: font.black, color: colors.text, letterSpacing: -3, paddingRight: 4 },
  heroTitle: { fontFamily: font.bold, fontSize: 20, color: colors.text, letterSpacing: -0.3, marginTop: 2 },
  heroSub: { fontFamily: font.regular, fontSize: 14, color: colors.text2, marginTop: 4 },

  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 12, borderRadius: 20 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { fontFamily: font.semibold, fontSize: 11.5, lineHeight: 13, color: colors.text },
  statValue: { fontFamily: font.black, fontSize: 30, color: colors.text, letterSpacing: -1, marginTop: 8 },

  weekCard: { padding: 16 },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  weekMeta: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  day: { alignItems: 'center', gap: 8, flex: 1 },
  dayLabel: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  dayLabelToday: { fontFamily: font.extrabold, color: colors.text },
  dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.lime },
  dotRest: { backgroundColor: colors.lavender },
  dotRing: { borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  dotToday: { borderWidth: 2.5, borderColor: colors.text, backgroundColor: colors.card },
  dotDate: { fontFamily: font.bold, fontSize: 13, color: colors.text },

  today: { padding: 18, gap: 4 },
  todayTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  statusIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  todayTitle: { fontFamily: font.extrabold, fontSize: 24, color: colors.text, letterSpacing: -0.5, marginTop: 2 },
  todayBody: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, lineHeight: 19, marginTop: 2 },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumbRow: { flexDirection: 'row' },
  thumbWrap: { borderRadius: 21, borderWidth: 2, borderColor: colors.card },
  blackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 17,
    marginTop: 14,
  },
  blackText: { fontFamily: font.bold, fontSize: 16, color: colors.onPrimary },
  row2: { flexDirection: 'row', gap: 10, marginTop: 10 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: 10,
  },
  restBtn: { backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginTop: 10,
  },
  shareText: { fontFamily: font.bold, fontSize: 14, color: colors.onPrimary },
  outlineText: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
  summaryRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  summary: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, padding: 10, gap: 2 },
  summaryValue: { fontFamily: font.extrabold, fontSize: 17, color: colors.text, marginTop: 2 },
  summaryLabel: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2 },
}));
