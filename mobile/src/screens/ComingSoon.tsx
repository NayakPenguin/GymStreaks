import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';

export default function ComingSoon({ title, icon }: { title: string; icon: 'book-open' | 'user' }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>
        <Feather name={icon} size={26} color={colors.text} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>Coming in a later version.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.muted },
});
