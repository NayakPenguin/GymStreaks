import { createContext, ReactNode, useContext, useState } from 'react';
import { Modal, Pressable, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '../progress';
import type { StrengthOverview } from '../strength';
import { ExerciseDetail } from '../screens/ProgressScreen';
import { font, makeStyles, radius, useTheme } from '../theme';

// Past workouts and strength, shared with every "History" button (live workout, plan editor, exercise picker).
type HistoryData = { sessions: Session[]; strength: StrengthOverview | null };
const HistoryContext = createContext<HistoryData>({ sessions: [], strength: null });

export function HistoryProvider({ sessions, strength, children }: HistoryData & { children: ReactNode }) {
  return <HistoryContext.Provider value={{ sessions, strength }}>{children}</HistoryContext.Provider>;
}

// "History" pill shown next to Learn / Notes. Opens the exercise's history (sets, best lifts, chart) full screen.
export default function HistoryButton({ exId, name, backLabel = 'Back', style }: { exId: string; name: string; backLabel?: string; style?: object }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { sessions, strength } = useContext(HistoryContext);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.pill, style]} hitSlop={6} accessibilityRole="button" accessibilityLabel={`History for ${name}`}>
        <Feather name="clock" size={13} color={colors.ink} />
        <Text style={styles.text}>History</Text>
      </Pressable>
      {open && (
        <Modal visible animationType="slide" onRequestClose={() => setOpen(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
            <ExerciseDetail exId={exId} sessions={sessions} strength={strength} onBack={() => setOpen(false)} backLabel={backLabel} />
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.lime },
  text: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
}));
