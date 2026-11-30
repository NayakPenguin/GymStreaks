import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, Text, View } from 'react-native';
import { font, makeStyles, radius, useTheme } from '../theme';
import { Brand, FlameMascot } from './Decor';

// The mascot gently bobbing, used on every loading state so waits look intentional.
function BobbingMascot({ size }: { size: number }) {
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -8, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y]);
  return (
    <Animated.View style={{ transform: [{ translateY: y }] }}>
      <FlameMascot size={size} />
    </Animated.View>
  );
}

type ScreenProps = { brand?: boolean; message?: string; error?: string; onRetry?: () => void; onSecondary?: () => void; secondaryLabel?: string };

// Full-screen loading (app start, loading an account, finishing sign-in). With `error` it offers Retry.
export function LoadingScreen({ brand = true, message, error, onRetry, onSecondary, secondaryLabel }: ScreenProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      <BobbingMascot size={96} />
      {/* Kept the same height while hidden so nothing jumps when it appears */}
      <View style={{ marginTop: 18, minHeight: 28, justifyContent: 'center' }}>{brand && <Brand />}</View>
      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          {onRetry && (
            <Pressable onPress={onRetry} style={({ pressed }) => [styles.retry, pressed && { opacity: 0.85 }]}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          )}
          {onSecondary && (
            <Pressable onPress={onSecondary} style={styles.secondary} hitSlop={8}>
              <Text style={styles.secondaryText}>{secondaryLabel ?? 'Cancel'}</Text>
            </Pressable>
          )}
        </>
      ) : (
        <View style={styles.row}>
          <ActivityIndicator color={colors.text2} />
          {!!message && <Text style={styles.message}>{message}</Text>}
        </View>
      )}
    </View>
  );
}

// Blocks the whole screen while something is saving, so nothing can be tapped twice.
// Drawn as a layer on top of the screen (not a separate iOS modal): opening a modal while another one
// (e.g. "Log out?") is still closing confuses iOS and can block the Google sign-in sheet afterwards.
export function LoadingOverlay({ message }: { message: string | null }) {
  const { colors } = useTheme();
  const styles = useStyles();
  if (!message) return null;
  return (
    <View style={styles.overlay} pointerEvents="auto">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <BobbingMascot size={64} />
          <View style={styles.row}>
            <ActivityIndicator color={colors.text2} />
            <Text style={styles.message}>{message}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  message: { fontFamily: font.medium, fontSize: 14.5, color: colors.text2 },
  error: { fontFamily: font.medium, fontSize: 14.5, color: colors.text, textAlign: 'center', marginTop: 20, lineHeight: 21 },
  retry: { marginTop: 18, paddingHorizontal: 28, paddingVertical: 14, borderRadius: radius.pill, backgroundColor: colors.primary },
  retryText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
  secondary: { marginTop: 14, padding: 6 },
  secondaryText: { fontFamily: font.semibold, fontSize: 14, color: colors.text2, textDecorationLine: 'underline' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000, elevation: 1000 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,18,20,0.35)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { minWidth: 220, alignItems: 'center', padding: 24, borderRadius: radius.xl, backgroundColor: colors.card },
}));
