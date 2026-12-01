import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, makeStyles, radius, useTheme } from '../theme';
import { DumbbellMark } from './Decor';

export type Tab = 'home' | 'workouts' | 'progress' | 'profile';

const TABS: { key: Tab; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'workouts', label: 'Workouts' },
  { key: 'progress', label: 'Progress' },
  { key: 'profile', label: 'Profile' },
];

function TabIcon({ tab, on }: { tab: Tab; on: boolean }) {
  const { colors } = useTheme();
  const color = on ? colors.ink : colors.text; // dark on the lime pill in both modes
  if (tab === 'workouts') return <DumbbellMark size={22} color={color} />;
  const name = tab === 'home' ? 'home' : tab === 'progress' ? 'trending-up' : 'user';
  return <Feather name={name} size={19} color={color} />;
}

// Floating rounded bar; the active tab is a lime pill.
export default function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {TABS.map((t) => {
          const on = t.key === active;
          return (
            <Pressable
              key={t.key}
              onPress={() => onChange(t.key)}
              style={[styles.item, on && styles.itemOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <TabIcon tab={t.key} on={on} />
              <Text style={[styles.label, on && styles.labelOn]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors, { shadow }) => ({
  wrap: { paddingHorizontal: 14, paddingTop: 6, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: 54, borderRadius: radius.pill },
  itemOn: { backgroundColor: colors.lime },
  label: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2 },
  labelOn: { fontFamily: font.bold, color: colors.ink },
}));
