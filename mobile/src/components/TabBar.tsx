import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';

export type Tab = 'home' | 'workouts' | 'journal' | 'profile';

const TABS: { key: Tab; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'workouts', label: 'Workouts' },
  { key: 'journal', label: 'Journal' },
  { key: 'profile', label: 'Profile' },
];

function TabIcon({ tab, color }: { tab: Tab; color: string }) {
  if (tab === 'workouts') return <MaterialCommunityIcons name="dumbbell" size={21} color={color} />;
  const name = tab === 'home' ? 'home' : tab === 'journal' ? 'book-open' : 'user';
  return <Feather name={name} size={20} color={color} />;
}

export default function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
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
            <TabIcon tab={t.key} color={on ? colors.text : colors.muted} />
            <Text style={[styles.label, on && styles.labelOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 8,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  itemOn: { backgroundColor: colors.lime },
  label: { fontSize: 12, fontWeight: '600', color: colors.muted },
  labelOn: { color: colors.text, fontWeight: '700' },
});
