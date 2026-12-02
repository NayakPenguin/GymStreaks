import { secondaryCategory } from '../lib/exerciseCategory';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getExercise } from '../data';
import { exerciseInfo } from '../exerciseInfo';
import { font, makeStyles, radius, useTheme } from '../theme';
import { ExerciseDemo } from './ExerciseThumb';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Bottom sheet with a looping demo, the muscles worked and step-by-step instructions.
// Mount it only while open: it slides up on mount, and slides down (or follows a swipe) before calling onClose.
export default function ExerciseInfoSheet({ exId, onClose }: { exId: string; onClose: () => void }) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const ex = getExercise(exId);
  const info = exerciseInfo[exId];
  const hidden = Dimensions.get('window').height;
  const [y] = useState(() => new Animated.Value(hidden));
  const [fade] = useState(() => new Animated.Value(0));
  const closing = useRef(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(y, { toValue: 0, damping: 22, stiffness: 200, mass: 0.9, useNativeDriver: true }),
    ]).start();
  }, [fade, y]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }),
      Animated.timing(y, { toValue: hidden, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]).start(() => onClose());
  };

  // Drag the top of the sheet down to dismiss it.
  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  });
  /* eslint-disable react-hooks/refs -- refs are read only inside gesture callbacks */
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 120 || g.vy > 1) latestClose.current();
          else Animated.spring(y, { toValue: 0, damping: 22, stiffness: 220, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [y],
  );
  /* eslint-enable react-hooks/refs */

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: fade }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 12, transform: [{ translateY: y }] }]}>
          <View {...pan.panHandlers}>
            <View style={styles.grabber} />
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={kicker}>HOW TO</Text>
                <Text style={styles.title}>{ex.name}</Text>
              </View>
              <Pressable onPress={close} style={styles.close} hitSlop={8} accessibilityLabel="Close">
                <Feather name="x" size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
            <View>
              <ExerciseDemo exId={ex.id} />
              <View style={styles.demoChip}>
                <View style={styles.liveDot} />
                <Text style={styles.demoText}>DEMO</Text>
              </View>
            </View>

            <View style={styles.tags}>
              {(info?.primary ?? [ex.muscle.toLowerCase()]).map((m) => (
                <Tag key={`p-${m}`} text={cap(m)} strong />
              ))}
              {(info?.secondary ?? []).map((m) => (
                <Tag key={`s-${m}`} text={cap(m)} />
              ))}
            </View>

            <View style={styles.facts}>
              <Fact label="Category" value={secondaryCategory(exId)} />
              <Fact label="Equipment" value={ex.equipment} />
              {info?.level && <Fact label="Level" value={cap(info.level)} />}
              {info?.mechanic && <Fact label="Type" value={cap(info.mechanic)} />}
              {info?.force && <Fact label="Force" value={cap(info.force)} />}
            </View>

            {!!info?.steps.length && (
              <>
                <Text style={styles.section}>How to do it</Text>
                {info.steps.map((step, i) => (
                  <View key={i} style={styles.step}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.stepText}>{step}</Text>
                  </View>
                ))}
              </>
            )}
            <Text style={styles.credit}>Photos & steps: free-exercise-db (public domain)</Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Tag({ text, strong }: { text: string; strong?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.tag, strong && styles.tagStrong]}>
      <Text style={[styles.tagText, strong && styles.tagTextStrong]}>{text}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(17,18,20,0.45)' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 24, color: colors.text, marginTop: 4, letterSpacing: -0.6 },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoChip: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(14,14,12,0.75)',
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  demoText: { fontFamily: font.extrabold, fontSize: 10, letterSpacing: 1, color: '#fff' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  tagStrong: { backgroundColor: colors.lime, borderColor: colors.lime },
  tagTextStrong: { color: colors.ink },
  tagText: { fontFamily: font.semibold, fontSize: 12, color: colors.text },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  fact: { flexGrow: 1, minWidth: '45%', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 10 },
  factLabel: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2 },
  factValue: { fontFamily: font.bold, fontSize: 14.5, color: colors.text, marginTop: 2 },
  section: { fontFamily: font.extrabold, fontSize: 17, color: colors.text, marginTop: 18, marginBottom: 10 },
  step: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontFamily: font.bold, fontSize: 12.5, color: colors.onPrimary },
  stepText: { flex: 1, fontFamily: font.regular, fontSize: 14, color: colors.text, lineHeight: 20 },
  credit: { fontFamily: font.regular, fontSize: 11, color: colors.text3, marginTop: 6, textAlign: 'center' },
}));
