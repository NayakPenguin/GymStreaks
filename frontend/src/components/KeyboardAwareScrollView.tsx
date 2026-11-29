import { ComponentRef, createContext, ReactNode, useCallback, useContext, useEffect, useRef } from 'react';
import { Keyboard, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, ScrollViewProps, TextInput } from 'react-native';

type HostView = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

// Inputs inside the scroll view call this when focused, so switching fields with the keyboard open also scrolls.
const RevealContext = createContext<() => void>(() => {});
export const useRevealOnFocus = () => useContext(RevealContext);

const MARGIN = 24; // space kept between the field and the keyboard

// A ScrollView that scrolls the focused text field into view above the keyboard (iOS and Android).
export default function KeyboardAwareScrollView({ children, onScroll, ...props }: ScrollViewProps & { children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);

  const reveal = useCallback(() => {
    if (Platform.OS === 'web' || keyboardTop.current == null) return;
    // Wait a frame so KeyboardAvoidingView / window resizing has settled.
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput?.() as unknown as HostView | null;
      const scroll = ref.current;
      const host = scroll?.getNativeScrollRef?.() as unknown as HostView | null;
      const kbTop = keyboardTop.current;
      if (!input?.measureInWindow || !host?.measureInWindow || !scroll || kbTop == null) return;
      input.measureInWindow((_ix, iy, _iw, ih) => {
        host.measureInWindow((_sx, sy, _sw, sh) => {
          const visibleTop = sy + MARGIN;
          const visibleBottom = Math.min(sy + sh, kbTop) - MARGIN;
          let delta = 0;
          if (iy + ih > visibleBottom) delta = iy + ih - visibleBottom;
          else if (iy < visibleTop) delta = iy - visibleTop;
          if (Math.abs(delta) > 1) scroll.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
        });
      });
    }, 60);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      reveal();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [reveal]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
    onScroll?.(e);
  };

  return (
    <RevealContext.Provider value={reveal}>
      <ScrollView ref={ref} keyboardShouldPersistTaps="handled" scrollEventThrottle={16} {...props} onScroll={handleScroll}>
        {children}
      </ScrollView>
    </RevealContext.Provider>
  );
}
