import { useEffect, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { exerciseFrames, exerciseImages } from '../exerciseImages';
import { makeStyles, useTheme } from '../theme';

type Props = { exId: string; size?: number; width?: number; radius?: number };

// Exercise photo. Pass `width` for a landscape box (photos are 3:2, so ~1.4× height shows the whole movement).
export default function ExerciseThumb({ exId, size = 48, width, radius = 12 }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const src = exerciseImages[exId];
  const box = { width: width ?? size, height: size, borderRadius: radius };
  if (!src) {
    return (
      <View style={[styles.fallback, box]}>
        <MaterialCommunityIcons name="dumbbell" size={size * 0.45} color={colors.text3} />
      </View>
    );
  }
  return <Image source={src} style={[styles.img, box]} resizeMode="cover" />;
}

// Looping demo: crossfades between the start and end position photos, like a slow GIF.
export function ExerciseDemo({ exId, radius = 18 }: { exId: string; radius?: number }) {
  const styles = useStyles();
  const frames = exerciseFrames[exId];
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!frames) return;
    const step = (to: number) =>
      Animated.timing(fade, { toValue: to, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([Animated.delay(700), step(1), Animated.delay(700), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [fade, frames]);

  if (!frames) return <ExerciseThumb exId={exId} size={220} width={330} radius={radius} />;
  return (
    <View style={[styles.demo, { borderRadius: radius }]}>
      <Image source={frames[0]} style={styles.frame} resizeMode="cover" />
      <Animated.Image source={frames[1]} style={[styles.frame, { opacity: fade }]} resizeMode="cover" />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  img: { backgroundColor: colors.soft },
  fallback: { backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  demo: { width: '100%', aspectRatio: 3 / 2, overflow: 'hidden', backgroundColor: colors.soft },
  frame: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
}));
