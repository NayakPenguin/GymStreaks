import { Text, View } from 'react-native';
import ExerciseThumb from '../components/ExerciseThumb';
import { font, makeStyles, useTheme } from '../theme';

const PHOTOS: Record<'journal' | 'profile', string[]> = {
  journal: ['squat', 'bench', 'deadlift'],
  profile: ['pull-up', 'ohp', 'barbell-curl'],
};

export default function ComingSoon({ kind, title, body }: { kind: 'journal' | 'profile'; title: string; body: string }) {
  const { kicker } = useTheme();
  const styles = useStyles();
  const [a, b, c] = PHOTOS[kind];
  return (
    <View style={styles.wrap}>
      {/* Small tilted "polaroid" stack */}
      <View style={styles.stack}>
        <View style={[styles.polaroid, { transform: [{ rotate: '-10deg' }], left: 0, top: 14 }]}>
          <ExerciseThumb exId={a} size={86} radius={8} />
        </View>
        <View style={[styles.polaroid, { transform: [{ rotate: '9deg' }], right: 0, top: 14 }]}>
          <ExerciseThumb exId={c} size={86} radius={8} />
        </View>
        <View style={[styles.polaroid, { left: 52, top: 0, zIndex: 2 }]}>
          <ExerciseThumb exId={b} size={96} radius={8} />
        </View>
      </View>
      <Text style={kicker}>COMING SOON</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 6 },
  stack: { width: 210, height: 140, marginBottom: 18 },
  polaroid: {
    position: 'absolute',
    padding: 5,
    paddingBottom: 14,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  title: { fontFamily: font.black, fontSize: 28, color: colors.text, letterSpacing: -0.8 },
  body: { fontFamily: font.regular, fontSize: 14, color: colors.text2, textAlign: 'center', lineHeight: 20 },
}));
