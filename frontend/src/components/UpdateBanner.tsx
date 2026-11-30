import { Platform, Pressable, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, makeStyles, radius, useTheme } from '../theme';

// Over-the-air updates download in the background when the app opens. Once one is ready, this offers a
// restart so it applies now instead of on the next cold start. Hidden in Expo Go, dev and web.
export default function UpdateBanner() {
  if (Platform.OS === 'web' || !Updates.isEnabled || __DEV__) return null;
  return <Banner />;
}

function Banner() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { isUpdatePending } = Updates.useUpdates();
  if (!isUpdatePending) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none">
      <View style={styles.banner}>
        <Feather name="download" size={16} color={colors.ink} />
        <Text style={styles.text}>New version ready</Text>
        <Pressable onPress={() => Updates.reloadAsync().catch(() => {})} style={styles.btn} hitSlop={6} accessibilityLabel="Restart to update">
          <Text style={styles.btnText}>Restart</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 2000, elevation: 2000 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.lime },
  text: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  btn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.ink },
  btnText: { fontFamily: font.bold, fontSize: 13, color: '#FFFFFF' },
}));
