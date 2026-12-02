import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Brand } from '../components/Decor';
import { DemoPerson } from '../demoPeople';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { people: DemoPerson[]; onSelect: (person: DemoPerson) => void; onExit?: () => void };

export default function DemoPeopleScreen({ people, onSelect, onExit }: Props) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Brand size={18} />
        <Text style={styles.kicker}>SAMPLE DATA</Text>
        {onExit && <Pressable accessibilityRole="button" onPress={onExit}><Text style={styles.name}>Back to sign in</Text></Pressable>}
        <Text style={styles.title}>Choose a person.</Text>
        <Text style={styles.intro}>Explore different training histories. Switch people any time to compare their progress.</Text>
        {people.map((person) => (
          <Pressable key={person.id} accessibilityRole="button" accessibilityLabel={`Open ${person.name}`} onPress={() => onSelect(person)} style={({ pressed }) => [card, styles.person, pressed && { opacity: 0.75 }]}>
            <View style={styles.avatar}><Text style={styles.initial}>{person.name.replace('Person ', '')}</Text></View>
            <View style={styles.details}>
              <Text style={styles.name}>{person.name}</Text>
              <Text style={styles.description}>{person.description}</Text>
              <Text style={styles.expectation}>{person.expectation}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.text2} />
          </Pressable>
        ))}
        <Text style={styles.note}>Sample data only. Switching people resets demo edits. Real account onboarding is unchanged.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 22, paddingTop: 26, gap: 14, maxWidth: 600, width: '100%', alignSelf: 'center' },
  kicker: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.5, color: colors.text2, marginTop: 20 },
  title: { fontFamily: font.black, fontSize: 34, letterSpacing: -1, color: colors.text },
  intro: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.text2, marginBottom: 6 },
  person: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.lg },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.limeSoft, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: font.black, fontSize: 21, color: colors.text },
  details: { flex: 1, gap: 3 },
  name: { fontFamily: font.extrabold, fontSize: 19, color: colors.text },
  description: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text2 },
  expectation: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: colors.text3 },
  note: { fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: colors.text3, marginTop: 4 },
}));
