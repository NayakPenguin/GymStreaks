import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import * as Linking from 'expo-linking';
import Svg, { Line, Path } from 'react-native-svg';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Brand, FlameMascot } from '../components/Decor';
import ActivityCalendar from '../components/ActivityCalendar';
import BodySheet from '../components/BodySheet';
import InfoModal, { InfoText } from '../components/InfoModal';
import { Profile, Session, shortLabel, topLifts } from '../progress';
import { formatHeight, formatWeight } from '../lib/units';
import ExerciseThumb from '../components/ExerciseThumb';
import { countSets, DayStatus, estimateMinutes, formatKg, getExercise, SessionSummary, Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';


type Props = {
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  sessions: Session[]; // for the best lifts row
  workoutDays: number;
  restDays: number;
  since: string;
  today: string;
  firstDate: string | null;
  statusForDate: (date: string) => DayStatus;
  loadCalendarRange?: (start: string, end: string) => Promise<void>;
  todayLabel: string;
  todayStatus: DayStatus;
  plannedWorkout: Workout | null;
  lastSession: SessionSummary | null;
  onChooseWorkout: () => void;
  onStartWorkout: () => void;
  onEditWorkout: () => void;
  planLive?: boolean; // today's plan is the workout running right now
  onMarkRest: () => void;
  onShare: () => void;
  onUndoToday: () => void;
  onOpenWorkouts: () => void;
  onOpenProgress: () => void;
};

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

// Faint graph-paper grid behind the hero card (drawn in pixels so the squares stay square at any card size).
const GRID = 22;
function HeroGrid() {
  const { colors } = useTheme();
  const [size, setSize] = useState({width: 0, height: 0});
  return <View pointerEvents="none" style={{position:'absolute', top:0, bottom:0, left:0, right:0}} onLayout={e => setSize(e.nativeEvent.layout)}>
    <Svg width={size.width} height={size.height}>
      {Array.from({length: Math.ceil(size.width / GRID)}, (_,i) => <Line key={`x${i}`} x1={i*GRID} x2={i*GRID} y1={0} y2={size.height} stroke={colors.text} strokeOpacity={0.055} />)}
      {Array.from({length: Math.ceil(size.height / GRID)}, (_,i) => <Line key={`y${i}`} y1={i*GRID} y2={i*GRID} x1={0} x2={size.width} stroke={colors.text} strokeOpacity={0.055} />)}
    </Svg>
  </View>;
}

function GoldShine() {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    let mounted = true;
    const start = (reduced: boolean) => {
      animation?.stop(); progress.setValue(0);
      if (reduced || !mounted) return;
      animation = Animated.loop(Animated.sequence([Animated.delay(5000), Animated.timing(progress, {toValue:1, duration:1300, easing:Easing.inOut(Easing.ease), useNativeDriver:true}), Animated.timing(progress, {toValue:0, duration:0, useNativeDriver:true})]));
      animation.start();
    };
    AccessibilityInfo.isReduceMotionEnabled().then(start);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', start);
    return () => {mounted=false; animation?.stop(); listener.remove();};
  }, [progress]);
  return <View pointerEvents="none" style={{position:'absolute', top:0, bottom:0, left:0, right:0, overflow:'hidden', borderRadius:20}}>
    <Animated.View style={{position:'absolute', top:-40, bottom:-40, width:35, backgroundColor:'rgba(255,224,120,0.32)', opacity:progress.interpolate({inputRange:[0,0.1,0.8,1],outputRange:[0,1,1,0]}), transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[-60,300]})},{rotate:'-22deg'}]}} />
  </View>;
}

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
  const [bodyOpen, setBodyOpen] = useState(false);
  const [liftsInfo, setLiftsInfo] = useState(false);
  const measurementsDefault = p.profile.measurementsDefault || !(p.profile.weight > 0 && p.profile.height > 0);
  const bodyText = measurementsDefault ? 'Add your weight & height' : `${formatWeight(p.profile.weight, p.profile.weightUnit)} · ${formatHeight(p.profile.height, p.profile.heightUnit)}`;
  const lifts = topLifts(p.sessions, 3);
  const { width } = useWindowDimensions();
  const hero = heroSizes(p.workoutDays, Math.min(width, 600));

  return (
    <>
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
        <HeroGrid />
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
          {/* Supplied hand-drawn flame-and-kettlebell mascot. */}
          <View style={[styles.heroFlame, { width: hero.flame * 0.88, height: hero.flame * 0.68 }]}>
            <View style={{ marginLeft: -hero.flame * 0.12, marginTop: -hero.flame * 0.16 }}>
              <FlameMascot size={hero.flame} />
            </View>
          </View>
        </View>
        <Text style={styles.heroSince}>Since {p.since}</Text>
        <Text style={styles.heroStats}>
          {p.workoutDays + p.restDays} total {p.workoutDays + p.restDays === 1 ? 'day' : 'days'} · {p.restDays} rest {p.restDays === 1 ? 'day' : 'days'}
        </Text>
      </View>

      {/* Best lifts: the three heaviest lifts so far (by estimated one-rep max) */}
      <View style={styles.liftsHead}>
        <Text style={styles.liftsTitle}>Best lifts</Text>
        <Pressable onPress={() => setLiftsInfo(true)} hitSlop={10} style={styles.infoBtn} accessibilityRole="button" accessibilityLabel="How best lifts are worked out">
          <Feather name="info" size={15} color={colors.text2} />
        </Pressable>
      </View>
      <InfoModal visible={liftsInfo} title="How best lifts work" onClose={() => setLiftsInfo(false)}>
        <InfoText>
          Each lift is ranked by its estimated one-rep max: the most you could lift once, worked out from your best working set as weight × (1 + reps ÷ 30).
        </InfoText>
        <InfoText>Warm-up sets and bodyweight-only sets don’t count. The card shows the actual set behind the estimate.</InfoText>
      </InfoModal>
      {lifts.length ? (
        <View style={styles.lifts}>
          {lifts.map((l, i) => (
            <View key={l.exId} accessible style={[card, styles.lift, i === 0 && (scheme === 'dark' ? styles.liftTopDark : styles.liftTop)]} accessibilityLabel={`${getExercise(l.exId).name}: ${formatKg(l.kg)} kilograms for ${l.reps}`}>
              {i === 0 && <GoldShine />}
              <View style={[styles.liftRank, i === 0 && styles.liftRankTop]}>
                {i === 0 ? <MaterialCommunityIcons name="trophy-outline" size={13} color={colors.ink} /> : <Text style={styles.liftRankText}>{i + 1}</Text>}
              </View>
              <Text style={styles.liftName} numberOfLines={2}>{getExercise(l.exId).name}</Text>
              <Text style={styles.liftKg} numberOfLines={1}>
                {formatKg(l.kg)}<Text style={styles.liftUnit}> kg</Text>
              </Text>
              <Text style={styles.liftSub} numberOfLines={1}>× {l.reps} · {shortLabel(l.date)}</Text>
            </View>
          ))}
          {Array.from({length: 3 - lifts.length}, (_, index) => <View key={`empty-lift-${index}`} style={{flex:1}} accessible={false} />)}
        </View>
      ) : (
        <View style={[card, styles.liftsEmpty]}>
          <MaterialCommunityIcons name="trophy-outline" size={20} color={colors.text2} />
          <Text style={styles.liftsEmptyText}>Your best lifts show up here after your first workout.</Text>
        </View>
      )}

      <ActivityCalendar today={p.today} firstDate={p.firstDate} statusForDate={p.statusForDate} loadRange={p.loadCalendarRange} />

      {/* Today */}
      <TodayCard {...p} bodyText={bodyText} onEditBody={() => setBodyOpen(true)} />

      <View style={styles.exploreSection}>
        <Text style={styles.exploreKicker}>MAKE IT YOURS</Text>
        <View style={styles.exploreGrid}>
          <Pressable onPress={p.onOpenWorkouts} accessibilityRole="button" accessibilityLabel="Edit your workout plans" style={({pressed}) => [card, styles.exploreCard, pressed && styles.pressed]}>
            <View style={styles.exploreCardTop}><View style={styles.exploreIcon}><Feather name="sliders" size={20} color={colors.ink} /></View><Feather name="arrow-up-right" size={18} color={colors.text3} /></View>
            <Text style={styles.exploreTitle}>Your plans</Text>
            <Text style={styles.exploreSub}>Exercises, sets, reps. Make them yours.</Text>
            <Text style={styles.exploreAction}>Edit workouts</Text>
          </Pressable>
          <Pressable onPress={p.onOpenProgress} accessibilityRole="button" accessibilityLabel="Explore your progress" style={({pressed}) => [card, styles.exploreCard, pressed && styles.pressed]}>
            <View style={styles.exploreCardTop}><View style={[styles.exploreIcon,{backgroundColor:colors.soft}]}><Feather name="trending-up" size={20} color={colors.text} /></View><Feather name="arrow-up-right" size={18} color={colors.text3} /></View>
            <Text style={styles.exploreTitle}>Your progress</Text>
            <Text style={styles.exploreSub}>Every session, every personal best.</Text>
            <Text style={styles.exploreAction}>View your history</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.communityCard}>
        <View style={styles.communityHeader}>
          <View style={styles.openSourceIcon}><Feather name="github" size={24} color={colors.text} /></View>
          <View style={{flex:1,gap:3}}><Text style={styles.exploreKicker}>BUILT IN THE OPEN</Text><Text style={styles.linkTitle}>A little app. A shared effort.</Text></View>
        </View>
        <Text style={styles.communityDescription}>GymStreaks is open source. Explore the code, suggest an idea, or help make the next version better.</Text>
        <View style={styles.communityLinks}>
          <Pressable onPress={() => Linking.openURL('https://github.com/NayakPenguin/GymStreaks')} accessibilityRole="link" accessibilityLabel="View GymStreaks on GitHub" style={styles.communityLink}><Text style={styles.communityLinkText}>View source</Text><Feather name="arrow-up-right" size={14} color={colors.text} /></Pressable>
          <Pressable onPress={() => Linking.openURL('https://github.com/NayakPenguin/GymStreaks/issues')} accessibilityRole="link" accessibilityLabel="View feedback and issues on GitHub" style={styles.communityLink}><Text style={styles.communityLinkText}>Ideas & feedback</Text><Feather name="arrow-up-right" size={14} color={colors.text} /></Pressable>
        </View>
      </View>
    </ScrollView>
    {bodyOpen && <BodySheet profile={p.profile} bodyOnly onClose={() => setBodyOpen(false)} onSave={(profile) => { p.onProfileChange(profile); setBodyOpen(false); }} />}
    </>
  );
}

// Today's card, with a weight & height row at the bottom so it can be updated any day.
function TodayCard(p: Props & { bodyText: string; onEditBody: () => void }) {
  const { colors, card, kicker } = useTheme();
  const styles = useStyles();
  const w = p.plannedWorkout;
  const bodyRow = (
    <Pressable onPress={p.onEditBody} style={({ pressed }) => [styles.bodyRow, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Update today’s weight and height">
      <MaterialCommunityIcons name="scale-bathroom" size={18} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={styles.bodyLabel}>Weight & height</Text>
        <Text style={styles.bodyValue} numberOfLines={1}>{p.bodyText}</Text>
      </View>
      <View style={styles.bodyBtn}>
        <Feather name="edit-2" size={13} color={colors.text} />
        <Text style={styles.bodyBtnText}>Update</Text>
      </View>
    </Pressable>
  );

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
            <Text style={styles.todayTitle}>{done ? p.lastSession?.name ?? p.plannedWorkout?.name ?? 'Workout done' : 'Recovery counts'}</Text>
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
        {bodyRow}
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
              {w.exercises.length} {w.exercises.length === 1 ? 'exercise' : 'exercises'} · {countSets(w)} {countSets(w) === 1 ? 'set' : 'sets'} · ~{estimateMinutes(w)} min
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
        <Pressable onPress={w.exercises.length ? p.onStartWorkout : p.onEditWorkout} style={({ pressed }) => [styles.blackBtn, pressed && styles.pressed]}>
          <Feather name={p.planLive ? 'play-circle' : w.exercises.length ? 'play' : 'plus'} size={17} color={colors.onPrimary} />
          <Text style={styles.blackText}>{p.planLive ? 'Back to Workout' : w.exercises.length ? 'Start Today’s Workout' : 'Add Exercises'}</Text>
        </Pressable>
        <View style={[styles.row2, styles.row3]}>
          <Pressable onPress={p.onEditWorkout} style={({ pressed }) => [styles.outlineBtn, styles.btn3, pressed && styles.pressed]} accessibilityLabel={`Edit ${w.name}`}>
            <Feather name="edit-2" size={14} color={colors.text} />
            <Text style={styles.outlineText}>Edit</Text>
          </Pressable>
          <Pressable onPress={p.onChooseWorkout} style={({ pressed }) => [styles.outlineBtn, styles.btn3, pressed && styles.pressed]} accessibilityLabel="Change today’s workout">
            <Feather name="shuffle" size={14} color={colors.text} />
            <Text style={styles.outlineText}>Change</Text>
          </Pressable>
          <Pressable onPress={p.onMarkRest} style={({ pressed }) => [styles.outlineBtn, styles.restBtn, styles.btn3, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="weather-night" size={15} color={colors.lavenderDark} />
            <Text style={styles.outlineText}>Rest day</Text>
          </Pressable>
        </View>
        {bodyRow}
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
      {bodyRow}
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
  heroStats: { fontFamily: font.semibold, fontSize: 13.5, color: colors.text, marginTop: 6 },

  liftsHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: -4, paddingHorizontal: 2 },
  infoBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  liftsTitle: { fontFamily: font.extrabold, fontSize: 17, color: colors.text },
  liftsLink: { fontFamily: font.bold, fontSize: 12.5, color: colors.text2, textDecorationLine: 'underline' },
  lifts: { flexDirection: 'row', gap: 10 },
  lift: { flex: 1, padding: 12, borderRadius: 18, gap: 2, minHeight: 124 },
  liftRank: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, marginBottom: 6 },
  // Top lift: light gold card with a gold badge.
  liftTop: { backgroundColor: '#FFF4D6', borderColor: '#F0D58C' },
  liftTopDark: { backgroundColor: '#2E2716', borderColor: '#6B5524' },
  liftRankTop: { backgroundColor: '#F2C14E' },
  liftRankText: { fontFamily: font.bold, fontSize: 12, color: colors.text },
  liftName: { fontFamily: font.semibold, fontSize: 12.5, lineHeight: 16, color: colors.text2, minHeight: 32 },
  liftKg: { fontFamily: font.black, fontSize: 22, color: colors.text, letterSpacing: -0.5, marginTop: 'auto' },
  liftUnit: { fontFamily: font.semibold, fontSize: 12, color: colors.text2, letterSpacing: 0 },
  liftSub: { fontFamily: font.medium, fontSize: 11.5, color: colors.text3 },
  liftsEmpty: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 18 },
  liftsEmptyText: { flex: 1, fontFamily: font.medium, fontSize: 13, color: colors.text2, lineHeight: 18 },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  bodyLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.text2 },
  bodyValue: { fontFamily: font.bold, fontSize: 15, color: colors.text, marginTop: 1 },
  bodyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.soft },
  bodyBtnText: { fontFamily: font.bold, fontSize: 13, color: colors.text },
  quickLinks: { flexDirection: 'row', gap: 10 },
  quickLink: { flex: 1, height: 64, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 17 },
  shortcutLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, maxWidth: '100%' },
  quickText: { fontFamily: font.bold, fontSize: 12, flexShrink: 1, color: colors.text, textAlign: 'center' },
  exploreSection: { gap: 10, marginTop: 6 },
  exploreKicker: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.4, color: colors.text3 },
  exploreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  exploreCard: { flex: 1, minWidth: 130, padding: 16, gap: 8 },
  exploreCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  exploreIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  exploreTitle: { fontFamily: font.extrabold, fontSize: 19, color: colors.text, letterSpacing: -0.3 },
  exploreSub: { fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: colors.text2 },
  exploreAction: { fontFamily: font.bold, fontSize: 12, color: colors.text, marginTop: 'auto', paddingTop: 10 },
  communityCard: { padding: 18, gap: 14, borderWidth: 1.5, borderStyle: 'dotted', borderColor: colors.line, borderRadius: 24 },
  communityHeader: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  openSourceIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  linkTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.text },
  communityDescription: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.text2 },
  communityLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  communityLink: { flexDirection: 'row', gap: 5, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.soft, borderRadius: radius.pill },
  communityLinkText: { fontFamily: font.semibold, fontSize: 12, color: colors.text },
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
  row3: { gap: 8 },
  btn3: { flex: 1, paddingHorizontal: 6, gap: 6 },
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
