import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import * as Linking from 'expo-linking';
import Svg, { Path } from 'react-native-svg';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Brand, DumbbellMark, FlameMascot, Sparkline } from '../components/Decor';
import ExerciseThumb from '../components/ExerciseThumb';
import { countSets, DAY_LABELS, DayStatus, estimateMinutes, SessionSummary, Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';


type Props = {
  workoutDays: number;
  restDays: number;
  since: string;
  weeklyGoal: number;
  week: DayStatus[];
  beforeStart?: boolean[]; // days before the account existed: shown as not applicable, never as missed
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
  onOpenWorkouts: () => void;
  onOpenProgress: () => void;
};

// Sample trends for the stat sparklines (real history comes with the backend).
const TREND_TOTAL = [3, 4, 4, 6, 5, 7, 8, 8, 10];
const TREND_REST = [2, 3, 2, 4, 3, 5, 4, 6, 6];

// Sizes the hero so the number, "Days trained." and the flame always fit on one row.
const heroSizes = (n: number, screenWidth: number) => {
  const avail = screenWidth - 36 - 40; // screen padding + card padding
  const flame = avail < 280 ? 78 : 100;
  const words = Math.max(22, Math.min(30, avail * 0.095));
  const wordsWidth = words * 0.55 * 8; // "trained."
  const digits = String(n).length;
  // The flame's sparks may reach into the gap beside the words, so only ~88% of its width is reserved.
  const count = Math.max(36, Math.min(88, (avail - flame * 0.88 - wordsWidth - 20) / (0.6 * digits)));
  return { flame, words, count };
};

// Loose lime pen strokes behind the hero card.
function HeroSquiggles() {
  const { colors } = useTheme();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 340 260" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
      <Path d="M-10 70 C 40 20, 80 120, 130 60 S 210 10, 250 40" stroke={colors.lime} strokeOpacity={0.45} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M250 20 C 300 0, 340 60, 300 90 S 330 150, 350 130" stroke={colors.lime} strokeOpacity={0.45} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M230 250 C 270 200, 320 230, 350 190" stroke={colors.lime} strokeOpacity={0.4} strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

// Hand-drawn underline under "trained."
function Underline({ width = 130 }: { width?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={width} height={10} viewBox="0 0 130 10" preserveAspectRatio="none">
      <Path d="M2 6 C 30 2, 70 3, 128 5" stroke={colors.text} strokeWidth={3.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export default function HomeScreen(p: Props) {
  const { colors, card, scheme, setMode } = useTheme();
  const styles = useStyles();
  const weekWorkouts = p.week.filter((s) => s === 'workout').length;
  const { width } = useWindowDimensions();
  const hero = heroSizes(p.workoutDays, Math.min(width, 600));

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
        </View>
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <HeroSquiggles />
        <Text style={styles.heroKicker}>YOUR TRAINING JOURNEY</Text>
        <View style={styles.heroRow}>
          {/* Smaller type for 3–4 digit counts so everything fits on one line */}
          <Text style={[styles.count, { fontSize: hero.count, lineHeight: hero.count * 1.05 }]} numberOfLines={1}>
            {p.workoutDays}
          </Text>
          <View style={styles.heroWords}>
            <Text style={[styles.heroDays, { fontSize: hero.words, lineHeight: hero.words * 1.08 }]} numberOfLines={1}>
              {p.workoutDays === 1 ? 'Day' : 'Days'}
            </Text>
            <Text style={[styles.heroDays, { fontSize: hero.words, lineHeight: hero.words * 1.08 }]} numberOfLines={1}>
              trained.
            </Text>
            <Underline width={hero.words * 4.2} />
          </View>
          {/* The box is smaller than the drawing: the sparks reach left into the gap and the flame overhangs the row */}
          <View style={[styles.heroFlame, { width: hero.flame * 0.88, height: hero.flame * 0.68 }]}>
            <View style={{ marginLeft: -hero.flame * 0.12, marginTop: -hero.flame * 0.16 }}>
              <FlameMascot size={hero.flame} />
            </View>
          </View>
        </View>
        <Text style={styles.heroSince}>Since {p.since}</Text>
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
        <View style={styles.quickLinks}>
          <Pressable onPress={p.onOpenWorkouts} style={[card, styles.quickLink]} accessibilityRole="button">
            <DumbbellMark size={19} /><Text style={styles.quickText}>Your workouts</Text>
          </Pressable>
          <Pressable onPress={p.onOpenProgress} style={[card, styles.quickLink]} accessibilityRole="button">
            <Feather name="trending-up" size={18} color={colors.text} /><Text style={styles.quickText}>Check progress</Text>
          </Pressable>
        </View>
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
              beforeStart={!!p.beforeStart?.[i]}
            />
          ))}
        </View>
      </View>

      {/* Today */}
      <TodayCard {...p} />
      <Pressable style={[card, styles.homeLink]} onPress={p.onOpenWorkouts} accessibilityRole="button">
        <Feather name="edit-3" size={22} color={colors.text} />
        <View style={{ flex: 1 }}><Text style={styles.linkTitle}>Make your workouts yours</Text><Text style={styles.linkSub}>Edit exercises, sets and reps in your plans.</Text></View>
        <Feather name="chevron-right" size={20} color={colors.text2} />
      </Pressable>
      <Pressable style={[card, styles.homeLink, styles.openSource]} onPress={() => Linking.openURL('https://github.com/NayakPenguin/GymStreaks')} accessibilityRole="link" accessibilityLabel="View GymStreaks on GitHub">
        <View style={styles.openSourceIcon}><Feather name="github" size={24} color="#DDEBFF" /></View>
        <View style={{ flex: 1 }}><Text style={[styles.linkTitle, styles.openSourceTitle]}>Built in the open</Text><Text style={[styles.linkSub, styles.openSourceSub]}>We’re open source. Explore the code or give us a star on GitHub.</Text></View>
        <Feather name="external-link" size={18} color="#B9D4FF" />
      </Pressable>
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

function DayCell(props: { label: string; date: number; status: DayStatus; isToday: boolean; isFuture: boolean; beforeStart: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { label, date, status, isToday, isFuture, beforeStart } = props;
  let dot;
  if (beforeStart && status === 'none') {
    // Before you joined: not counted (no missed-day penalty in your first week).
    dot = (
      <View style={[styles.dot, styles.dotNa]} accessibilityLabel={`${label}: before you joined`}>
        <Feather name="minus" size={14} color={colors.text3} />
      </View>
    );
    return (
      <View style={styles.day}>
        <Text style={[styles.dayLabel, { color: colors.text3 }]}>{label}</Text>
        {dot}
      </View>
    );
  }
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
        <Pressable onPress={done ? p.onShare : undefined} disabled={!done} style={styles.todayTop} accessibilityLabel={done ? 'Open workout summary' : undefined}>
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
          {done && <Feather name="chevron-right" size={22} color={colors.text} />}
        </Pressable>
        {done && p.lastSession ? (
          <View style={styles.summaryRow}>
            <Summary icon="repeat" value={String(p.lastSession.sets)} label="sets" />
            <View style={styles.summaryDivider} />
            <Summary icon="clock" value={p.lastSession.duration} label="time" />
            <View style={styles.summaryDivider} />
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
      <Feather name={icon} size={18} color={colors.text} />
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },


  hero: {
    overflow: 'hidden',
    borderRadius: 28,
    padding: 20,
    paddingTop: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  heroKicker: { fontFamily: font.bold, fontSize: 12.5, letterSpacing: 2.4, color: colors.text2 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  count: { fontFamily: font.black, color: colors.text, letterSpacing: -2 },
  heroWords: { marginTop: 6 },
  heroDays: { fontFamily: font.black, color: colors.text, letterSpacing: -0.8 },
  heroFlame: { marginLeft: 'auto' },
  heroSince: { fontFamily: font.semibold, fontSize: 16, color: colors.text, marginTop: 12 },
  heroSub: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, marginTop: 4 },

  quickLinks: { flex: 1, gap: 8 },
  quickLink: { flex: 1, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 17 },
  quickText: { fontFamily: font.bold, fontSize: 10.5, color: colors.text, textAlign: 'center' },
  openSource: { backgroundColor: '#0E0E0C', borderColor: '#30302C' },
  openSourceIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#252522', alignItems: 'center', justifyContent: 'center' },
  openSourceTitle: { color: '#FFFFFF' },
  openSourceSub: { color: '#D3E2F8' },
  homeLink: { padding: 18, flexDirection: 'row', gap: 12, alignItems: 'center' },
  linkTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.text },
  linkSub: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: colors.text2, marginTop: 4 },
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
  dotNa: { backgroundColor: colors.soft, opacity: 0.55 },
  dotRing: { borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  dotToday: { borderWidth: 2.5, borderColor: colors.text, backgroundColor: colors.card },
  dotDate: { fontFamily: font.bold, fontSize: 13, color: colors.text },

  today: { padding: 18, gap: 4 },
  todayTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  statusIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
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
  summaryRow: { flexDirection: 'row', marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  summary: { flex: 1, paddingHorizontal: 12, gap: 2 },
  summaryDivider: { width: 1, backgroundColor: colors.line, marginVertical: 2 },
  summaryValue: { fontFamily: font.black, fontSize: 24, color: colors.text, marginTop: 6, letterSpacing: -0.5 },
  summaryLabel: { fontFamily: font.medium, fontSize: 13, color: colors.text2 },
}));
