import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LibraryExercise, Muscle, MUSCLES } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Filter = Muscle | 'All';
type Props = {
  query: string;
  onQueryChange: (query: string) => void;
  muscle: Filter;
  onMuscleChange: (muscle: Filter) => void;
  horizontalInset?: number;
};

export const matchesExerciseSearch = (exercise: Pick<LibraryExercise, 'name' | 'muscle' | 'equipment'>, query: string, muscle: Filter) => {
  const text = query.trim().toLowerCase();
  return (muscle === 'All' || exercise.muscle === muscle) && (!text || [exercise.name, exercise.muscle, exercise.equipment].some((value) => value.toLowerCase().includes(text)));
};

// Shared by Add exercise and Progress so the search field and muscle chips stay identical.
export default function ExerciseSearchControls({ query, onQueryChange, muscle, onMuscleChange, horizontalInset = 16 }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View>
      <View style={[styles.search, { marginHorizontal: horizontalInset }]}>
        <Feather name="search" size={17} color={colors.text2} />
        <TextInput accessibilityLabel="Search exercises" value={query} onChangeText={onQueryChange} placeholder="Search bench press, squat, curl…" placeholderTextColor={colors.text3} style={styles.searchInput} autoCorrect={false} returnKeyType="search" />
        {!!query && <Pressable onPress={() => onQueryChange('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search"><Feather name="x-circle" size={16} color={colors.text3} /></Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={[styles.chips, { paddingHorizontal: horizontalInset }]} keyboardShouldPersistTaps="handled">
        {(['All', ...MUSCLES] as const).map((type) => {
          const on = muscle === type;
          return <Pressable key={type} onPress={() => onMuscleChange(type)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}><Text style={[styles.chipText, on && styles.chipTextOn]}>{type}</Text></Pressable>;
        })}
      </ScrollView>
    </View>
  );
}
const useStyles = makeStyles((colors) => ({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 50, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  searchInput: { flex: 1, fontFamily: font.medium, fontSize: 15, color: colors.text, height: 50, padding: 0 },
  chipsScroll: { flexGrow: 0, flexShrink: 0, height: 60 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.chipBorder, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.lime, borderColor: colors.ink },
  chipText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.text },
  chipTextOn: { fontFamily: font.bold, color: colors.ink },
}));
