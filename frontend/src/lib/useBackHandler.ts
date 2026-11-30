// Android hardware Back. Handlers registered later run first, so screens shown on top (an exercise detail, an
// onboarding step) get the press before the app-level handler. Return true when the press was handled.
import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

export function useBackHandler(handler: () => boolean) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current());
    return () => sub.remove();
  }, []);
}

// Keyboard avoidance: Android apps now draw edge-to-edge (the window no longer shrinks for the keyboard),
// so pad the content on both platforms.
export const KEYBOARD_BEHAVIOR = Platform.OS === 'web' ? undefined : ('padding' as const);
