import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Brand, DumbbellMark } from '../components/Decor';
import { useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import WorkoutCard from '../components/WorkoutCard';
import WorkoutImport from '../components/WorkoutImport';
import OptionSheet from '../components/OptionSheet';
import { WorkoutFile } from '../exports/workoutFormat';
import { exportWorkouts } from '../exports/exportActions';
import { Session } from '../progress';
import { Workout } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  workouts: Workout[];
  todayId: string | null;
  sessions: Session[];
  onStart: (w: Workout) => void;
  onOpen: (w: Workout) => void;
  onNew: () => void;
  onDelete: (w: Workout) => void;
  onCreateStarters?: () => void; // signed-in accounts with no workouts yet
  loading?: boolean;
  onImport: (file: WorkoutFile) => Promise<void>;
};

// The Workouts section: every saved workout. Tap one to edit it or start it.
export default function WorkoutsTab({ workouts, todayId, sessions, onStart, onOpen, onNew, onDelete, onCreateStarters, loading, onImport }: Props) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [confirm, setConfirm] = useState<Workout | null>(null);
  const [transfer, setTransfer] = useState<'export' | 'import' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');
  const lastDone = useMemo(() => {
    const dates = new Map<string, string>();
    for (const session of sessions) {
      if (!dates.has(session.workoutId) || session.date > dates.get(session.workoutId)!) dates.set(session.workoutId, session.date);
    }
    return dates;
  }, [sessions]);
  const today = workouts.find((w) => w.id === todayId);
  const others = workouts.filter((w) => w.id !== todayId);
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>Workouts</Text>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Import workouts" hitSlop={5} style={[styles.headerButton, (exporting || loading) && { opacity: 0.4 }]} disabled={exporting || loading} onPress={() => setTransfer('import')}><Feather name="upload" size={18} color={colors.text} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Export workouts" hitSlop={5} style={[styles.headerButton, (exporting || !workouts.length || loading) && { opacity: 0.4 }]} disabled={exporting || !workouts.length || loading} onPress={() => setTransfer('export')}>{exporting ? <ActivityIndicator size="small" color={colors.text} /> : <Feather name="download" size={18} color={colors.text} />}</Pressable>
          <Pressable onPress={onNew} style={styles.plus} hitSlop={5} accessibilityRole="button" accessibilityLabel="New workout" disabled={loading}><Feather name="plus" size={18} color={colors.ink} /></Pressable>
        </View>
      </View>
      <Text style={styles.sub}>Choose a plan to start training, or edit it to make it yours.</Text>

      {!!message && <Text accessibilityRole="alert" style={styles.message}>{message}</Text>}
      <OptionSheet visible={transfer === 'export'} kicker="YOUR PLANS" title="Export workouts" selected="json" options={[
        { value: 'xlsx', label: 'Excel (.xlsx)', hint: 'Overview and every planned set', icon: 'grid' },
        { value: 'pdf', label: 'PDF (.pdf)', hint: 'A readable copy of your plans', icon: 'file-text' },
        { value: 'json', label: 'JSON (.json)', hint: 'Import these plans into GymStreaks', icon: 'code' },
      ]} onClose={() => setTransfer(null)} onSelect={async (format) => {
        setTransfer(null); setExporting(true); setMessage('');
        try { await exportWorkouts(workouts, format as 'json' | 'xlsx' | 'pdf'); setMessage('Export ready.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Export failed. Please try again.'); } finally { setExporting(false); }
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
              <Text style={styles.primaryText}>Add starter workouts</Text>
            </Pressable>
          )}
          <Pressable onPress={onNew} style={styles.secondary}>
            <Feather name="plus" size={16} color={colors.text} />
            <Text style={styles.secondaryText}>New workout</Text>
          </Pressable>
        </View>
      )}

      {today && (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <MaterialCommunityIcons name="fire" size={15} color={colors.limeDark} />
            <Text style={styles.sectionTitle}>Planned for today</Text>
          </View>
          <WorkoutCard workout={today} isToday onStart={() => onStart(today)} lastDone={lastDone.get(today.id)} disabled={loading} onPress={() => onOpen(today)} onDelete={() => setConfirm(today)} />
        </View>
      )}

      {others.length > 0 && (
        <View style={styles.section}>
          {today && <Text style={styles.sectionTitle}>All workouts</Text>}
          {others.map((w) => (
            <WorkoutCard key={w.id} workout={w} onStart={() => onStart(w)} lastDone={lastDone.get(w.id)} disabled={loading} onPress={() => onOpen(w)} onDelete={() => setConfirm(w)} />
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
