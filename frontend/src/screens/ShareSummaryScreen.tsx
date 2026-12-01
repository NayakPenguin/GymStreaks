import { ComponentRef, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library/legacy';
import { LogoMark } from '../components/Decor';
import { SessionSummary } from '../data';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { summary: SessionSummary; onDone: () => void };

const RED = '#FF4A3D';
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Shareable workout card (shown after Finish). Save/Share turn the card into an image on the phone.
export default function ShareSummaryScreen({ summary, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [toast, setToast] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const textSummary =
    `${summary.name} done on GymStreaks — ${plural(summary.exercises, 'exercise')}, ${plural(summary.sets, 'set')}, ` +
    `${summary.volume.toLocaleString()} kg in ${summary.minutes} min.` +
    (summary.top ? ` Top set: ${summary.top.name} ${summary.top.kg} kg × ${summary.top.reps}${summary.top.isPR ? ' (PR)' : ''}.` : '');

  const capture = () => captureRef(cardRef.current, { format: 'png', quality: 1, result: 'tmpfile' });

  const shareText = async () => {
    try {
      await Share.share({ message: textSummary });
    } catch {
      flash('Sharing isn’t available here — try it in the phone app.');
    }
  };

  // Share the card image through the system sheet (Instagram, WhatsApp, etc. appear there).
  const shareImage = async () => {
    if (Platform.OS === 'web') return shareText();
    try {
      const uri = await capture();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share workout' });
      else await shareText();
    } catch {
      await shareText();
    }
  };

  const save = async () => {
    if (Platform.OS === 'web') return flash('Saving the card works in the phone app.');
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) return flash('Allow photo access to save the card.');
      const uri = await capture();
      await MediaLibrary.saveToLibraryAsync(uri);
      flash('Saved to your photos.');
    } catch {
      flash('Couldn’t save the card on this device.');
    }
  };

  const delta = summary.deltaPct;
  const deltaText = delta === null ? 'New' : `${delta > 0 ? '+' : ''}${delta}%`;
  const deltaColor = delta === null ? '#fff' : delta >= 0 ? '#5BE38A' : '#FF8A80';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onDone} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Back to home">
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>Share Summary</Text>
        <Pressable onPress={onDone} hitSlop={8} style={styles.doneBtn}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* The card — this exact view becomes the shared image */}
        <View ref={cardRef} collapsable={false} style={styles.card}>
          <CardBackground />
          <DumbbellArt />

          <View style={styles.cardHead}>
            <View style={styles.logo}>
              <LogoMark size={24} color="#D6FF00" />
              <Text style={styles.logoText}>GymStreaks</Text>
            </View>
            <View style={styles.dateChip}>
              <Text style={styles.dateText}>{summary.date}</Text>
            </View>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {summary.name}
          </Text>
          <Text style={styles.subtitle}>
            {plural(summary.exercises, 'exercise')} · {plural(summary.sets, 'set')}
          </Text>

          <View style={styles.tiles}>
            <Tile icon={<Feather name="clock" size={18} color="#fff" />} value={`${summary.minutes} min`} label="Duration" />
            <Tile
              icon={<Feather name="layers" size={18} color="#fff" />}
              value={`${summary.volume.toLocaleString()} kg`}
              label="Total Volume"
              wide
            />
            <Tile
              icon={<MaterialCommunityIcons name="fire" size={19} color="#fff" />}
              value={deltaText}
              valueColor={deltaColor}
              label="vs last time"
            />
          </View>

          {summary.top && (
            <>
              <Text style={styles.topLabel}>Top Exercise</Text>
              <View style={styles.topRow}>
                <View style={styles.trophy}>
                  <MaterialCommunityIcons name="trophy-outline" size={18} color="#FFD7D2" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.topName} numberOfLines={1}>
                    {summary.top.name}
                  </Text>
                  <Text style={styles.topSet}>
                    {summary.top.kg} kg × {summary.top.reps}
                    {summary.top.isPR ? ' · new personal record' : ''}
                  </Text>
                </View>
                {summary.top.isPR && (
                  <View style={styles.prTag}>
                    <Text style={styles.prText}>PR</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Action
            label="Instagram"
            onPress={shareImage}
            icon={<MaterialCommunityIcons name="instagram" size={28} color="#D62976" />}
          />
          <Action label="Save" onPress={save} icon={<Feather name="download" size={24} color={colors.text} />} />
          <Action label="Share" onPress={shareImage} icon={<Feather name="share" size={23} color={colors.text} />} />
          <Action label="More" onPress={shareText} icon={<Feather name="more-horizontal" size={24} color={colors.text} />} />
        </View>
        <Text style={styles.hint}>Instagram and Share open your phone’s share sheet with the card as an image.</Text>
      </ScrollView>

      {!!toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function Tile({ icon, value, label, valueColor = '#fff', wide }: { icon: React.ReactNode; value: string; label: string; valueColor?: string; wide?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.tile, wide && { flex: 1.35 }]}>
      {icon}
      <Text style={[styles.tileValue, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function Action({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]} accessibilityLabel={label}>
      <View style={styles.actionCircle}>{icon}</View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

// Deep crimson gradient with a glowing red wave along the bottom.
function CardBackground() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 340 460" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#8C1424" />
          <Stop offset="0.55" stopColor="#5A0B18" />
          <Stop offset="1" stopColor="#2E050C" />
        </LinearGradient>
        <LinearGradient id="wave" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#B3122B" stopOpacity="0.2" />
          <Stop offset="0.6" stopColor="#FF3B3B" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#FF6A4D" stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="340" height="460" fill="url(#bg)" />
      <Path d="M0 440 C90 430 170 410 240 380 C280 362 315 350 340 346 L340 460 L0 460 Z" fill="url(#wave)" opacity={0.55} />
      <Path d="M60 460 C140 440 220 410 340 372 L340 460 Z" fill="url(#wave)" />
    </Svg>
  );
}

// Stylised dark dumbbell for the card's top-right corner.
function DumbbellArt() {
  const styles = useStyles();
  return (
    <Svg style={styles.dumbbell} width={150} height={150} viewBox="0 0 150 150">
      <Defs>
        <LinearGradient id="plate" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4A4A4F" />
          <Stop offset="0.5" stopColor="#1C1C20" />
          <Stop offset="1" stopColor="#0B0B0D" />
        </LinearGradient>
        <LinearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E5E5E8" />
          <Stop offset="1" stopColor="#7C7C82" />
        </LinearGradient>
      </Defs>
      <G transform="rotate(-28 75 75)">
        <Rect x="30" y="70" width="100" height="12" rx="5" fill="url(#bar)" />
        <Rect x="18" y="38" width="24" height="76" rx="10" fill="url(#plate)" stroke="#5C5C62" strokeWidth={1.2} />
        <Rect x="40" y="46" width="14" height="60" rx="6" fill="url(#plate)" stroke="#5C5C62" strokeWidth={1.2} />
        <Rect x="104" y="46" width="14" height="60" rx="6" fill="url(#plate)" stroke="#5C5C62" strokeWidth={1.2} />
        <Rect x="116" y="38" width="24" height="76" rx="10" fill="url(#plate)" stroke="#5C5C62" strokeWidth={1.2} />
        <Rect x="21" y="42" width="5" height="68" rx="2.5" fill="#FFFFFF" opacity={0.12} />
        <Rect x="119" y="42" width="5" height="68" rx="2.5" fill="#FFFFFF" opacity={0.12} />
      </G>
    </Svg>
  );
}

const useStyles = makeStyles((colors, { shadow }) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  barTitle: { flex: 1, textAlign: 'center', fontFamily: font.bold, fontSize: 18, color: colors.text },
  doneBtn: { paddingHorizontal: 10, height: 40, justifyContent: 'center' },
  doneText: { fontFamily: font.bold, fontSize: 15, color: colors.text },

  content: { padding: 20, paddingTop: 12, paddingBottom: 32 },
  card: { borderRadius: 26, overflow: 'hidden', padding: 20, minHeight: 440, backgroundColor: '#5A0B18', ...shadow },
  dumbbell: { position: 'absolute', right: -26, top: 52 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logoText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  dateText: { fontFamily: font.semibold, fontSize: 13, color: '#fff' },
  title: { fontFamily: font.black, fontSize: 36, color: '#fff', marginTop: 30, letterSpacing: -1, maxWidth: '70%' },
  subtitle: { fontFamily: font.medium, fontSize: 15, color: 'rgba(255,255,255,0.75)', marginTop: 4 },

  tiles: { flexDirection: 'row', gap: 8, marginTop: 26 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  tileValue: { fontFamily: font.extrabold, fontSize: 18, color: '#fff' },
  tileLabel: { fontFamily: font.medium, fontSize: 11.5, color: 'rgba(255,255,255,0.72)' },

  topLabel: { fontFamily: font.semibold, fontSize: 14, color: 'rgba(255,255,255,0.9)', marginTop: 20, marginBottom: 8 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  trophy: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topName: { fontFamily: font.bold, fontSize: 15, color: '#fff' },
  topSet: { fontFamily: font.medium, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 1 },
  prTag: { backgroundColor: RED, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  prText: { fontFamily: font.extrabold, fontSize: 11, color: '#fff', letterSpacing: 0.5 },

  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 28 },
  action: { alignItems: 'center', gap: 8, width: 76 },
  actionCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  actionLabel: { fontFamily: font.semibold, fontSize: 13, color: colors.text },
  hint: { fontFamily: font.regular, fontSize: 12, color: colors.text3, textAlign: 'center', marginTop: 18 },

  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 40,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  toastText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.onPrimary, textAlign: 'center' },
}));
