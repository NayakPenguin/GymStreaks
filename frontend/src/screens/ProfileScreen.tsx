import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Brand } from '../components/Decor';
import ExerciseThumb from '../components/ExerciseThumb';
import { font, makeStyles, radius, ThemeMode, useTheme } from '../theme';

const MODES: { mode: ThemeMode; label: string; icon: 'smartphone' | 'sun' | 'moon' }[] = [
  { mode: 'system', label: 'System', icon: 'smartphone' },
  { mode: 'light', label: 'Light', icon: 'sun' },
  { mode: 'dark', label: 'Dark', icon: 'moon' },
];

// Profile: appearance setting for now; goals, units and records come later.
export default function ProfileScreen() {
  const { colors, kicker, card, mode, setMode, scheme } = useTheme();
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <Text style={styles.title}>Profile</Text>

      <View style={[card, styles.section]}>
        <Text style={kicker}>APPEARANCE</Text>
        <Text style={styles.sectionTitle}>Theme</Text>
        <Text style={styles.sub}>
          {mode === 'system' ? `Following your phone (currently ${scheme}).` : `Always ${mode}.`}
        </Text>
        <View style={styles.segment}>
          {MODES.map((m) => {
            const on = mode === m.mode;
            return (
              <Pressable
                key={m.mode}
                onPress={() => setMode(m.mode)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Feather name={m.icon} size={18} color={on ? colors.ink : colors.text} />
                <Text style={[styles.optionText, on && styles.optionTextOn]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[card, styles.soon]}>
        <View style={styles.thumbs}>
          {['pull-up', 'ohp', 'barbell-curl'].map((id) => (
            <ExerciseThumb key={id} exId={id} size={44} width={62} radius={10} />
          ))}
        </View>
        <Text style={kicker}>COMING SOON</Text>
        <Text style={styles.soonText}>Your goals, units and personal records will live here.</Text>
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32, gap: 14 },
  title: { fontFamily: font.black, fontSize: 34, color: colors.text, marginTop: 6, letterSpacing: -1.2 },
  section: { padding: 16 },
  sectionTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.text, marginTop: 4 },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 2 },
  segment: { flexDirection: 'row', gap: 8, marginTop: 14 },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  optionOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  optionText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.text },
  optionTextOn: { fontFamily: font.bold, color: colors.ink },
  soon: { padding: 16, gap: 6, alignItems: 'flex-start' },
  thumbs: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  soonText: { fontFamily: font.medium, fontSize: 14, color: colors.text, lineHeight: 20 },
}));
