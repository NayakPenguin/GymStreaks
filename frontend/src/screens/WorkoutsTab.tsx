import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Brand, DumbbellMark } from '../components/Decor';
import { useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import WorkoutCard from '../components/WorkoutCard';
import WorkoutImport from '../components/WorkoutImport';
import OptionSheet from '../components/OptionSheet';
import { WorkoutFile } from '../exports/workoutFormat';
import { Session } from '../progress';
import { Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  workouts: Workout[];
  todayId: string | null;
  liveId?: string | null; // plan of the workout running right now
  completedToday?: boolean;
  sessions: Session[];
  onStart: (w: Workout) => void;
  onOpen: (w: Workout) => void;
  onNew: () => void;
  onDelete: (w: Workout) => void;
  onCreateStarters?: () => void; // signed-in accounts with no workouts yet
  loading?: boolean;
  onImport: (file: WorkoutFile) => Promise<void>;
  onExport: (format: 'json' | 'xlsx' | 'pdf') => void; // runs in the app (keeps going across tabs)
  exporting: boolean;
};

// The Workouts section: every saved workout. Tap one to edit it or start it.
export default function WorkoutsTab({ workouts, todayId, liveId = null, completedToday = false, sessions, onStart, onOpen, onNew, onDelete, onCreateStarters, loading, onImport, onExport, exporting }: Props) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [confirm, setConfirm] = useState<Workout | null>(null);
  const [openId, setOpenId] = useState<string | null>(null); // one plan's exercise list open at a time
  const [transfer, setTransfer] = useState<'export' | 'import' | null>(null);
  const lastDone = useMemo(() => {
    const dates = new Map<string, string>();
    for (const session of sessions) {
      if (!dates.has(session.workoutId) || session.date > dates.get(session.workoutId)!) dates.set(session.workoutId, session.date);
    }
    return dates;
  }, [sessions]);
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>Workouts</Text>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Export workouts" hitSlop={5} style={[styles.headerButton, (exporting || !workouts.length || loading) && { opacity: 0.4 }]} disabled={exporting || !workouts.length || loading} onPress={() => setTransfer('export')}>{exporting ? <ActivityIndicator size="small" color={colors.text} /> : <Feather name="download" size={18} color={colors.text} />}</Pressable>
          <Pressable onPress={onNew} style={styles.plus} hitSlop={5} accessibilityRole="button" accessibilityLabel="New workout" disabled={loading}><Feather name="plus" size={18} color={colors.ink} /></Pressable>
        </View>
      </View>
      <Text style={styles.sub}>{sessions.length === 0 ? 'Find your starting point. Make it your own.' : 'Tap a plan to see its exercises, then train or edit it.'}</Text>
      {!loading && sessions.length === 0 && workouts.length > 0 && (
        <View style={[card, styles.welcomeCard]}>
          <View style={styles.welcomeHead}>
            <View style={styles.welcomeIcon}><DumbbellMark size={25} color={colors.ink} /></View>
            <View style={{flex:1,gap:3}}><Text style={styles.welcomeKicker}>QUICK START</Text><Text style={styles.welcomeTitle}>Ready when you are.</Text></View>
          </View>
          <Text style={styles.welcomeDescription}>Pick a plan below. Use Edit to change the exercises, sets or reps, then start when you’re ready.</Text>
          <View style={styles.guideRow}>
            {[{icon:'list' as const,label:'Choose a plan'}, {icon:'sliders' as const,label:'Make it yours'}, {icon:'play' as const,label:'Start & log'}].map((item,index) => (
              <View key={item.label} style={styles.guideStep}>
                <View style={styles.guideIcon}><Feather name={item.icon} size={16} color={colors.text2} /></View>
                <Text style={styles.guideLabel}>{item.label}</Text>
                {index < 2 && <Feather name="chevron-right" size={13} color={colors.text3} style={styles.guideArrow} />}
              </View>
            ))}
          </View>
        </View>
      )}

      <OptionSheet visible={transfer === 'export'} kicker="YOUR PLANS" title="Export workouts" options={[
        { value: 'xlsx', label: 'Excel (.xlsx)', hint: 'Overview and every planned set', icon: 'grid' },
        { value: 'pdf', label: 'PDF (.pdf)', hint: 'A readable copy of your plans', icon: 'file-text' },
        { value: 'json', label: 'JSON (.json)', hint: 'Import these plans into GymStreaks', icon: 'code' },
      ]} onClose={() => setTransfer(null)} onSelect={(format) => {
        setTransfer(null);
        onExport(format as 'json' | 'xlsx' | 'pdf');
      }} />
      {transfer === 'import' && <WorkoutImport onClose={() => setTransfer(null)} onImport={onImport} />}

      {loading && workouts.length === 0 && (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.text2} />
          <Text style={styles.loadingText}>Loading your workouts…</Text>
        </View>
      )}

      {!loading && workouts.length === 0 && (
        <View style={[card, styles.empty]}>
          <DumbbellMark size={44} />
          <Text style={styles.emptyTitle}>No workouts yet</Text>
          <Text style={styles.emptySub}>Start from our Push / Pull / Legs plan or build your own.</Text>
          {onCreateStarters && (
            <Pressable onPress={onCreateStarters} style={styles.primary}>
              <Text style={styles.primaryText}>Restore starter plans</Text>
            </Pressable>
          )}
          <Pressable onPress={onNew} style={styles.secondary}>
            <Feather name="plus" size={16} color={colors.text} />
            <Text style={styles.secondaryText}>New workout</Text>
          </Pressable>
        </View>
      )}

      {workouts.length > 0 && (
        <View style={styles.section}>
          <View style={styles.plansHeading}><Text style={styles.sectionTitle}>{sessions.length === 0 ? 'Your starting lineup' : 'Your plans'}</Text><Text style={styles.planCount}>{workouts.length} {workouts.length === 1 ? 'plan' : 'plans'}</Text></View>
          {workouts.map((w) => (
            <WorkoutCard key={w.id} workout={w} completed={completedToday && w.id === todayId} live={w.id === liveId} onStart={() => onStart(w)} lastDone={lastDone.get(w.id)} disabled={loading} onPress={() => onOpen(w)} onDelete={() => setConfirm(w)} expanded={openId === w.id} onToggle={() => setOpenId((cur) => (cur === w.id ? null : w.id))} />
          ))}
          <Pressable onPress={onNew} style={styles.newRow}>
            <Feather name="plus" size={16} color={colors.text} />
            <Text style={styles.secondaryText}>New workout</Text>
          </Pressable>
        </View>
      )}

      <ConfirmDialog
        visible={!!confirm}
        title={`Delete ${confirm?.name ?? 'workout'}?`}
        body="The workout plan is removed. Workouts you already finished stay in your Progress."
        confirmLabel="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) onDelete(confirm);
          setConfirm(null);
        }}
      />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  title: { flex: 1, marginRight: 8, fontFamily: font.black, fontSize: 34, color: colors.text, letterSpacing: -1.2 },
  plus: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, marginTop: 4, lineHeight: 19 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  welcomeCard: { marginTop: 18, padding: 18, gap: 14, borderRadius: 22, backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  welcomeHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  welcomeIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  welcomeKicker: { fontFamily: font.bold, fontSize: 9.5, letterSpacing: 1.3, color: colors.text3 },
  welcomeTitle: { fontFamily: font.extrabold, fontSize: 21, letterSpacing: -0.4, color: colors.text },
  welcomeDescription: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.text2 },
  guideRow: { flexDirection: 'row', paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.lavender },
  guideStep: { flex: 1, alignItems: 'center', gap: 7 },
  guideIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  guideLabel: { fontFamily: font.semibold, fontSize: 10.5, color: colors.text2, textAlign: 'center' },
  guideArrow: { position: 'absolute', right: -7, top: 9 },
  plansHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  planCount: { fontFamily: font.medium, fontSize: 12, color: colors.text3 },
  message: { fontFamily: font.medium, fontSize: 12, color: colors.text2, lineHeight: 18 },
  section: { gap: 10, marginTop: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontFamily: font.bold, fontSize: 14, color: colors.text, borderRadius: radius.sm },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 30, alignSelf: 'center' },
  loadingText: { fontFamily: font.medium, fontSize: 14, color: colors.text2 },
  empty: { marginTop: 20, padding: 22, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: font.extrabold, fontSize: 20, color: colors.text, marginTop: 6 },
  emptySub: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, textAlign: 'center', lineHeight: 19 },
  primary: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 15, borderRadius: radius.pill, backgroundColor: colors.primary, marginTop: 8 },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
  secondary: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  secondaryText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },
  newRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.text3,
  },
}));
