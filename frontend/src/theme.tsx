// Design tokens + light/dark theming.
//
// Colour follows the 70-20-10 rule:
//   70% neutral  — background, cards, greys for text
//   20% ink      — text and main surfaces (black in light mode, cream text in dark mode)
//   10% lime     — what matters most: the active tab, ticks, "today", the streak
// Lavender marks rest days and tags. Amber/purple label warm-up and drop sets.
//
// Usage in a file:
//   const useStyles = makeStyles((colors, { card }) => ({ box: { ...card, color: colors.text } }));
//   function Thing() { const styles = useStyles(); const { colors } = useTheme(); ... }
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { ImageStyle, StyleSheet, TextStyle, useColorScheme, ViewStyle } from 'react-native';

const light = {
  // 70 — neutrals
  bg: '#F2EFE8',
  card: '#FBFAF7',
  soft: '#ECE8DF',
  line: '#E2DDD2',
  chipBorder: '#D3CDBF',
  text: '#0E0E0C',
  text2: '#6B675E',
  text3: '#A29D92',

  // 20 — ink: always near-black (used on lime and for the live-workout header)
  ink: '#0E0E0C',
  ink2: '#1E1E1B',
  ink3: '#34342F',
  inkText: '#BAB7AE',

  // main buttons
  primary: '#0E0E0C',
  onPrimary: '#FFFFFF',

  // 10 — lime
  lime: '#C8F135',
  limeSoft: '#EEF9C9',
  limeBorder: '#DCEFA0',
  limeDark: '#5C7A00', // lime-family text that stays readable on the background

  // secondary
  lavender: '#CDBFF7',
  lavenderSoft: '#EEE9FD',
  lavenderDark: '#5B45B8',

  // set types + states
  warmup: '#C27C00',
  warmupSoft: '#FFF1CF',
  warmupRow: '#FFF8E6',
  drop: '#6A4FD6',
  dropSoft: '#ECE6FF',
  dropRow: '#F4F0FF',
  danger: '#D93A2E',
  dangerSoft: '#FCE7E4',
  backdrop: 'rgba(17,18,20,0.45)',
};

export type Colors = typeof light;

const dark: Colors = {
  bg: '#0F0F0D',
  card: '#1A1A17',
  soft: '#26261F',
  line: '#2F2F29',
  chipBorder: '#3D3D35',
  text: '#F3F1EA',
  text2: '#AAA79D',
  text3: '#77746B',

  ink: '#0E0E0C',
  ink2: '#1E1E1B',
  ink3: '#34342F',
  inkText: '#BAB7AE',

  // In dark mode the main buttons turn lime so they still stand out.
  primary: '#C8F135',
  onPrimary: '#0E0E0C',

  lime: '#C8F135',
  limeSoft: '#252D10',
  limeBorder: '#3D4A17',
  limeDark: '#C8F135',

  lavender: '#B9A8F5',
  lavenderSoft: '#231E36',
  lavenderDark: '#CDBFF7',

  warmup: '#F2B13A',
  warmupSoft: '#3A2C10',
  warmupRow: '#221C0F',
  drop: '#A891FF',
  dropSoft: '#2A2342',
  dropRow: '#1D1A2B',
  danger: '#FF6B5E',
  dangerSoft: '#3A1A17',
  backdrop: 'rgba(0,0,0,0.6)',
};

export const palettes = { light, dark };

export const radius = {
  sm: 10,
  md: 14,
  lg: 22,
  xl: 28,
  pill: 999,
};

// Fonts (loaded in App.tsx). Use these instead of fontWeight so every platform shows the real weight.
//   Bricolage Grotesque — characterful display face for headings, numbers, buttons and tags.
//   DM Sans — clean text face for body copy and small labels.
export const font = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
  extrabold: 'BricolageGrotesque_800ExtraBold',
  black: 'BricolageGrotesque_800ExtraBold',
};

export type Scheme = 'light' | 'dark';
export type ThemeMode = 'system' | Scheme;

function build(scheme: Scheme) {
  const colors = palettes[scheme];
  const shadow = {
    shadowColor: scheme === 'dark' ? '#000000' : '#3A3320',
    shadowOpacity: scheme === 'dark' ? 0.3 : 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  } as const;
  // Standard card: off-white (or charcoal), thin border, soft shadow.
  const card = {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  } as const;
  // Small uppercase label used above titles.
  const kicker = { fontFamily: font.bold, fontSize: 11, letterSpacing: 0.9, color: colors.text3 } as const;
  return { scheme, colors, shadow, card, kicker };
}

const BUILT = { light: build('light'), dark: build('dark') };

export type Theme = ReturnType<typeof build> & { mode: ThemeMode; setMode: (m: ThemeMode) => void };

const ThemeContext = createContext<Theme>({ ...BUILT.light, mode: 'system', setMode: () => {} });

export function ThemeProvider({ mode, setMode, children }: { mode: ThemeMode; setMode: (m: ThemeMode) => void; children: ReactNode }) {
  const system = useColorScheme();
  const scheme: Scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo(() => ({ ...BUILT[scheme], mode, setMode }), [scheme, mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

// Creates a hook that returns StyleSheet styles for the current theme.
export function makeStyles<T extends NamedStyles>(fn: (colors: Colors, t: ReturnType<typeof build>) => T) {
  const cache: Partial<Record<Scheme, T>> = {};
  const get = (scheme: Scheme): T => {
    if (!cache[scheme]) cache[scheme] = StyleSheet.create(fn(BUILT[scheme].colors, BUILT[scheme])) as T;
    return cache[scheme] as T;
  };
  return function useStyles(): T {
    const { scheme } = useTheme();
    return get(scheme);
  };
}
