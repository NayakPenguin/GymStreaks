import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { DAY_LABELS, DayStatus } from '../data';
import { colors, radius } from '../theme';

export type SessionSummary = { name: string; sets: number; duration: string };

type Props = {
  workoutDays: number;
  restDays: number;
  skipped: number;
  since: string;
  week: DayStatus[];
  weekLabel: string;
  todayIndex: number;
  todayStatus: DayStatus;
  lastSession: SessionSummary | null;
  onSelectWorkout: () => void;
  onMarkRest: () => void;
  onUndoToday: () => void;
};

export default function HomeScreen(p: Props) {
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logo}>
          <Feather name="trending-up" size={20} color={colors.lime} />
        </View>
        <Text style={styles.brand}>GymStreaks</Text>
        <View style={{ flex: 1 }} />
        <View style={styles.iconBtn}>
          <Feather name="bell" size={19} color={colors.text} />
          <View style={styles.bellDot} />
        </View>
      </View>

      {/* Hero counter */}
      <View style={styles.hero}>
        <Text style={styles.flame}>🔥</Text>
        <Text style={styles.count}>{p.workoutDays}</Text>
        <Text style={styles.countLabel}>workout days</Text>
        <View style={styles.since}>
          <Feather name="calendar" size={13} color={colors.muted} />
          <Text style={styles.sinceText}>Since {p.since}</Text>
        </View>
      </View>

      {/* Stats row */}
      <View style={[styles.card, styles.stats]}>
        <Stat icon="calendar" value={p.workoutDays + p.restDays} label="Total days" highlight />
        <View style={styles.divider} />
        <Stat icon="moon" value={p.restDays} label="Rest" />
        <View style={styles.divider} />
        <Stat icon="minus" value={p.skipped} label="Skipped" />
      </View>

      {/* This week */}
      <View style={styles.card}>
        <View style={styles.weekHead}>
          <Text style={styles.cardTitle}>This Week</Text>
          <Text style={styles.weekRange}>{p.weekLabel}</Text>
        </View>
        <View style={styles.weekRow}>
          {DAY_LABELS.map((d, i) => (
            <DayCell key={d} label={d} status={p.week[i]} isToday={i === p.todayIndex} />
          ))}
        </View>
      </View>

      {/* Today's workout */}
      <TodayCard {...p} />

      <View style={styles.note}>
        <Feather name="info" size={13} color={colors.olive} />
        <Text style={styles.noteText}>Rest days and breaks never reset your {p.workoutDays} workout days.</Text>
      </View>
    </ScrollView>
  );
}

function Stat({ icon, value, label, highlight }: { icon: 'calendar' | 'moon' | 'minus'; value: number; label: string; highlight?: boolean }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, highlight && { backgroundColor: colors.lime }]}>
        <Feather name={icon} size={15} color={colors.text} />
      </View>
      <View>
        <Text style={styles.statValue}>{String(value).padStart(2, '0')}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

function DayCell({ label, status, isToday }: { label: string; status: DayStatus; isToday: boolean }) {
  let mark;
  if (status === 'workout') {
    mark = (
      <View style={[styles.mark, styles.markDone, isToday && styles.markToday]}>
        <Feather name="check" size={15} color={colors.text} />
      </View>
    );
  } else if (status === 'rest') {
    mark = (
      <View style={styles.mark}>
        <Feather name="moon" size={14} color={colors.muted} />
      </View>
    );
  } else if (status === 'skipped') {
    mark = (
      <View style={styles.mark}>
        <Feather name="x" size={14} color={colors.faint} />
      </View>
    );
  } else {
    mark = (
      <View style={styles.mark}>
        <Text style={styles.dash}>—</Text>
      </View>
    );
  }
  return (
    <View style={[styles.day, isToday && styles.dayToday]}>
      <Text style={styles.dayLabel}>{label}</Text>
      {mark}
      {isToday && <Text style={styles.todayLabel}>Today</Text>}
    </View>
  );
}

function TodayCard(p: Props) {
  const logged = p.todayStatus === 'workout' || p.todayStatus === 'rest';
  let title = 'Today’s Workout';
  let body = 'Choose a workout to keep building your total.';
  if (p.todayStatus === 'workout') {
    title = 'Workout done 💪';
    body = p.lastSession
      ? `${p.lastSession.name} · ${p.lastSession.sets} sets · ${p.lastSession.duration}. +1 workout day.`
      : '+1 workout day.';
  } else if (p.todayStatus === 'rest') {
    title = 'Rest day logged';
    body = 'Recovery counts. Your workout days stay safe.';
  }

  return (
    <View style={styles.today}>
      {/* Decorative waves, standing in for the prototype's green mountain graphic */}
      <View style={styles.waveLayer}>
        <View style={[styles.wave, styles.waveBack]} />
        <View style={[styles.wave, styles.waveFront]} />
      </View>

      <Text style={styles.todayTitle}>{title}</Text>
      <Text style={styles.todayBody}>{body}</Text>

      {logged ? (
        <Pressable onPress={p.onUndoToday} style={[styles.ghostBtn, { alignSelf: 'flex-start' }]}>
          <Feather name="rotate-ccw" size={14} color="#fff" />
          <Text style={styles.ghostText}>Undo today</Text>
        </Pressable>
      ) : (
        <View style={styles.todayActions}>
          <Pressable onPress={p.onSelectWorkout} style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.primaryText}>Select Workout</Text>
            <Feather name="chevron-right" size={16} color={colors.text} />
          </Pressable>
          <Pressable onPress={p.onMarkRest} style={({ pressed }) => [styles.ghostBtn, pressed && { opacity: 0.85 }]}>
            <Feather name="moon" size={14} color="#fff" />
            <Text style={styles.ghostText}>Mark Rest</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 32, gap: 14 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontSize: 21, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.lime,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },

  hero: { alignItems: 'center', paddingTop: 6 },
  flame: { fontSize: 38 },
  count: { fontSize: 64, fontWeight: '900', color: colors.text, letterSpacing: -2, lineHeight: 72 },
  countLabel: { fontSize: 17, fontWeight: '700', color: colors.muted, marginTop: -2 },
  since: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sinceText: { fontSize: 13, fontWeight: '600', color: colors.text },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.text },

  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 12 },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: 17, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 11.5, color: colors.muted },
  divider: { width: 1, height: 30, backgroundColor: colors.border },

  weekHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  weekRange: { fontSize: 13, color: colors.muted },
  weekRow: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingTop: 9,
    paddingBottom: 9,
    borderRadius: 12,
    backgroundColor: colors.soft,
    borderWidth: 1.5,
    borderColor: 'transparent',
    minHeight: 78,
  },
  dayToday: { backgroundColor: colors.card, borderColor: colors.lime },
  dayLabel: { fontSize: 11.5, fontWeight: '600', color: colors.muted },
  mark: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  markDone: { backgroundColor: colors.lime },
  markToday: { borderRadius: 14 },
  dash: { fontSize: 12, color: colors.faint },
  todayLabel: { fontSize: 10.5, fontWeight: '800', color: colors.text, marginTop: -4 },

  today: {
    backgroundColor: colors.dark,
    borderRadius: radius.lg,
    padding: 18,
    gap: 6,
  },
  // Clipped on its own layer so focusing a button can't scroll the card sideways on web.
  waveLayer: { pointerEvents: 'none', position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.lg, overflow: 'hidden' },
  wave: { position: 'absolute', width: 260, height: 260, borderRadius: 130 },
  waveBack: { right: -120, top: 10, backgroundColor: '#3C4E12', opacity: 0.9 },
  waveFront: { right: -150, top: 70, backgroundColor: '#5E7A1A', opacity: 0.55 },
  todayTitle: { fontSize: 21, fontWeight: '800', color: '#fff' },
  todayBody: { fontSize: 13.5, color: '#CFCFC8', marginBottom: 10, lineHeight: 19 },
  todayActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.pill,
  },
  primaryText: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  ghostText: { fontSize: 14.5, fontWeight: '700', color: '#fff' },

  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  noteText: { fontSize: 12.5, color: colors.muted },
});
