import { ComponentRef, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library/legacy';
import { SessionSummary } from '../data';
// import { compareWeight } from '../lib/weightCompare';
import { font, makeStyles, radius, useTheme } from '../theme';

// showDone: after finishing a workout. Opened from Home to share, there's only the back button.
type Props = { summary: SessionSummary; workoutDays: number; onDone: () => void; showDone?: boolean };


const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Shareable workout card (shown after Finish). Save/Share turn the card into an image on the phone.
export default function ShareSummaryScreen({ summary, workoutDays, onDone, showDone = true }: Props) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [darkCard, setDarkCard] = useState(scheme === 'dark');
  const ink = darkCard ? '#fafafa' : '#101010';
  const [cardSize, setCardSize] = useState({width:0,height:0});
  const [weightWidth, setWeightWidth] = useState(0);
  const weightFontSize = weightWidth > 0 ? Math.max(1, (cardSize.width - 64) * 100 / weightWidth) : 72;
  const durationLabel = summary.minutes >= 60 ? `${Math.floor(summary.minutes / 60)} hr${summary.minutes % 60 ? ` ${summary.minutes % 60} min` : ''}` : `${summary.minutes} min`;
  const [toast, setToast] = useState('');
  // const [fun] = useState(() => compareWeight(summary.volume)); // one "that's like lifting…" line per card
  // The card is laid out at full Story size (what Save/Share capture as 1080×1920); on screen it's shown smaller.
  const { width: screenW, height: screenH } = useWindowDimensions();
  const CARD_W = Math.min(screenW - 40, 360);
  const CARD_H = (CARD_W * 16) / 9;
  const previewH = Math.min(CARD_H, Math.max(320, screenH * 0.5));
  const scale = previewH / CARD_H;
  const previewW = CARD_W * scale;

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const textSummary =
    `${summary.name} done on GymStreaks — ${plural(summary.exercises, 'exercise')}, ${plural(summary.sets, 'set')}, ` +
    `${summary.volume.toLocaleString()} kg in ${durationLabel}.` +
    (summary.top ? ` Top set: ${summary.top.name} ${summary.top.kg} kg × ${summary.top.reps}${summary.top.isPR ? ' (PR)' : ''}.` : '');

  const capture = () => captureRef(cardRef.current, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });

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

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onDone} style={styles.iconBtn} hitSlop={8} accessibilityLabel={showDone ? 'Back to progress' : 'Back'}>
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>Share Summary</Text>
        {showDone ? (
          <Pressable onPress={onDone} hitSlop={8} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={{width:previewW,height:previewH,alignSelf:'center',borderRadius:20,overflow:'hidden'}}>
        {/* Scaled for display only; the card inside keeps its full size so the saved image stays sharp */}
        <View style={{position:'absolute',width:CARD_W,height:CARD_H,left:(previewW - CARD_W) / 2,top:(previewH - CARD_H) / 2,transform:[{scale}]}}>
        <View ref={cardRef} collapsable={false} onLayout={e => setCardSize(e.nativeEvent.layout)} style={{width:CARD_W,height:CARD_H,backgroundColor:darkCard ? '#101010' : '#fafafa',paddingHorizontal:32,paddingVertical:32,overflow:'hidden',justifyContent:'center'}}>
          <Svg width={cardSize.width} height={cardSize.height} style={StyleSheet.absoluteFill}>
            {Array.from({length:Math.ceil(cardSize.width/24)},(_,i) => <Line key={`x${i}`} x1={i*24} x2={i*24} y1={0} y2={cardSize.height} stroke={ink} strokeOpacity={0.09} />)}
            {Array.from({length:Math.ceil(cardSize.height/24)},(_,i) => <Line key={`y${i}`} y1={i*24} y2={i*24} x1={0} x2={cardSize.width} stroke={ink} strokeOpacity={0.09} />)}
          </Svg>
          <View style={styles.cardHead}><Text style={[styles.logoText,{color:ink}]}>GymStreaks</Text><Text style={[styles.dateText,{color:ink}]}>{summary.date}</Text></View>
          <Text style={{fontFamily:font.bold,color:ink,marginTop:26,letterSpacing:1}}>WORKOUT COMPLETE</Text>
          <Text style={[styles.title,{color:ink,maxWidth:'100%',marginTop:6}]}>{summary.name}</Text>
          <Text style={[styles.subtitle,{color:ink}]}>{plural(summary.exercises,'exercise')} · {plural(summary.sets,'set')}</Text>
          <View style={{marginTop:12, width:'100%'}}>
            <View pointerEvents="none" accessible={false} style={{position:'absolute',opacity:0,width:10000,alignItems:'flex-start'}}>
              <Text accessible={false} onLayout={event => {
                const width = event.nativeEvent.layout.width;
                if (width > 0 && width !== weightWidth) setWeightWidth(width);
              }} style={{fontFamily:font.black,fontSize:100,includeFontPadding:false}} numberOfLines={1}>{summary.volume.toLocaleString()}<Text style={{fontSize:50}}> kg</Text></Text>
            </View>
            <Text accessibilityLabel={`${summary.volume.toLocaleString()} kilograms`} numberOfLines={1} adjustsFontSizeToFit style={{fontFamily:font.black,fontSize:weightFontSize,lineHeight:weightFontSize * 0.95,includeFontPadding:false,color:darkCard ? '#deff00' : '#a4b500'}}>{summary.volume.toLocaleString()}<Text style={{color:ink,fontSize:weightFontSize * 0.5}}> kg</Text></Text>
          </View>
          <Text style={{fontFamily:font.medium,color:ink,marginTop:0}}>TOTAL WEIGHT LIFTED</Text>
          {/* Lifting comparisons are temporarily hidden.
          {fun && (
            <View style={{flexDirection:'row',alignItems:'center',gap:10,marginTop:12,paddingVertical:8,paddingHorizontal:10,borderRadius:12,backgroundColor:darkCard ? '#ffffff12' : '#10101009'}}>
              <View style={{width:38,height:38,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:darkCard ? '#deff001f' : '#a4b5001a'}}>
                <Text style={{fontSize:22}}>{fun.emoji}</Text>
              </View>
              <Text style={{flex:1,fontFamily:font.bold,fontSize:14.5,lineHeight:19,color:ink}}>{fun.text}</Text>
            </View>
          )}
          */}
          <View style={{borderTopWidth:1,borderColor:ink,marginTop:18,paddingTop:18,flexDirection:'row',gap:12}}>
            <View style={{flex:1,borderWidth:1,borderColor:darkCard ? '#deff0033' : '#a4b50033',backgroundColor:darkCard ? '#deff001a' : '#a4b50014',borderRadius:8,paddingHorizontal:10,paddingVertical:6}}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileValue,{color:ink,textAlign:'center'}]}>{durationLabel}</Text>
            </View>
            <View style={{flex:1,borderWidth:1,borderColor:darkCard ? '#deff0033' : '#a4b50033',backgroundColor:darkCard ? '#deff001a' : '#a4b50014',borderRadius:8,paddingHorizontal:10,paddingVertical:6}}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileValue,{color:ink,textAlign:'center'}]}>Day {workoutDays}<Text style={{fontFamily:font.medium,fontSize:12}}> of training</Text></Text>
            </View>
          </View>
          {summary.top && <View style={{marginTop:24,gap:12}}>
            <Text style={{fontFamily:font.bold,color:ink}}>🏆 TODAY’S BEST</Text>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
              <Text style={[styles.topName,{color:ink,flex:1}]}>{summary.top.name}</Text>
              <View style={{alignItems:'flex-end',flexShrink:0}}>
                <Text style={{fontFamily:font.extrabold,fontSize:15,color:ink}}>{summary.top.kg} kg<Text style={{fontFamily:font.medium}}> × {plural(Number(summary.top.reps),'rep')}</Text></Text>
              </View>
            </View>
          </View>}
        </View>
        </View>

        <View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:20,borderWidth:2,borderColor:darkCard ? '#deded8' : '#55554e'}]} />
        </View>

        <View accessibilityRole="radiogroup" accessibilityLabel="Summary color" style={{flexDirection:'row', justifyContent:'center', gap:12, marginTop:18}}>
          {[false, true].map(dark => (
            <Pressable key={String(dark)} hitSlop={6} accessibilityRole="radio" accessibilityLabel={dark ? 'Dark summary' : 'Light summary'} accessibilityState={{checked:darkCard === dark}} onPress={() => setDarkCard(dark)} style={{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:darkCard === dark ? colors.text : colors.line,padding:3}}>
              <View style={{width:22,height:22,borderRadius:11,backgroundColor:dark ? '#101010' : '#fafafa',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:colors.line}}>
                {darkCard === dark && <Feather name="check" size={14} color={dark ? '#fafafa' : '#101010'} />}
              </View>
            </Pressable>
          ))}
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
          <Action label="Share text" onPress={shareText} icon={<Feather name="message-square" size={23} color={colors.text} />} />
        </View>
        <Text style={styles.hint}>Instagram, Save and Share use the full Story-size image (1080 × 1920). Share text sends a short message instead.</Text>
      </ScrollView>

      {!!toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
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

const useStyles = makeStyles((colors, { shadow }) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  barTitle: { flex: 1, textAlign: 'center', fontFamily: font.bold, fontSize: 18, color: colors.text },
  doneBtn: { paddingHorizontal: 10, height: 40, justifyContent: 'center' },
  doneText: { fontFamily: font.bold, fontSize: 15, color: colors.text },

  content: { padding: 20, paddingTop: 12, paddingBottom: 32 },
  card: { borderRadius: 26, overflow: 'hidden', padding: 20, backgroundColor: '#5A0B18', ...shadow },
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
  prTag: { backgroundColor: '#FF4A3D', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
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
