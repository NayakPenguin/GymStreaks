import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { font, makeStyles, radius, useTheme } from '../theme';

// sticky: stays until the next message (with a spinner), e.g. while a file is being prepared.
type ToastData = { id: number; message: string; icon: keyof typeof Feather.glyphMap; undo?: () => void; sticky?: boolean };

// Small pop-up message that slides in, stays ~2.5 s, then fades away. Optional Undo button.
// Usage: const toast = useToast(); toast.show('Saved'); … render {toast.view} last inside the screen.
export function useToast() {
  const [data, setData] = useState<ToastData | null>(null);
  const counter = useRef(0);
  const show = (message: string, opts: { icon?: keyof typeof Feather.glyphMap; undo?: () => void; sticky?: boolean } = {}) => {
    counter.current += 1;
    setData({ id: counter.current, message, icon: opts.icon ?? 'check-circle', undo: opts.undo, sticky: opts.sticky });
  };
  const view = data ? <ToastView key={data.id} data={data} onDone={() => setData(null)} /> : null;
  return { show, view };
}

function ToastView({ data, onDone }: { data: ToastData; onDone: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [anim] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    Animated.spring(anim, { toValue: 1, damping: 18, stiffness: 220, useNativeDriver: true }).start();
    if (data.sticky) return;
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => done.current());
    }, data.undo ? 4000 : 2400);
    return () => clearTimeout(t);
  }, [anim, data.undo, data.sticky]);

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[
          styles.toast,
          { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] },
        ]}
      >
        {data.sticky ? <ActivityIndicator size="small" color={colors.lime} /> : <Feather name={data.icon} size={17} color={colors.lime} />}
        <Text style={styles.text} numberOfLines={2}>
          {data.message}
        </Text>
        {data.undo && (
          <Pressable
            onPress={() => {
              data.undo?.();
              onDone();
            }}
            hitSlop={8}
            style={styles.undo}
          >
            <Text style={styles.undoText}>Undo</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center', pointerEvents: 'box-none' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 420,
    alignSelf: 'stretch',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
    borderWidth: 1,
    borderColor: colors.ink3,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  text: { flex: 1, fontFamily: font.semibold, fontSize: 14, color: '#FFFFFF' },
  undo: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.lime },
  undoText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
}));
