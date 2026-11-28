import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, FlameMascot } from '../components/Decor';
import SetStepper from '../components/SetStepper';
import { formatKg } from '../data';
import { Gender } from '../journal';
import { font, makeStyles, radius, useTheme } from '../theme';

export type OnboardingAnswers = {
  name: string;
  gender: Gender;
  age: number;
  height: number;
  weight: number;
  goal: string;
  experience: string;
  weeklyGoal: number;
  starterWorkouts: boolean;
};

const GOALS: { label: string; hint: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { label: 'Build muscle', hint: 'Grow size with steady volume', icon: 'arm-flex-outline' },
  { label: 'Get stronger', hint: 'Lift heavier on the big lifts', icon: 'weight-lifter' },
  { label: 'Lose fat', hint: 'Train regularly, keep muscle', icon: 'fire' },
  { label: 'Stay consistent', hint: 'Build the gym habit first', icon: 'calendar-check-outline' },
];

const LEVELS: { label: string; hint: string }[] = [
  { label: 'Beginner', hint: 'Less than 6 months of lifting' },
  { label: 'Intermediate', hint: '6 months to 2 years' },
  { label: 'Advanced', hint: 'More than 2 years' },
];

const STEPS = 6;

// Short first-run setup: name → gender & age → height & weight → goal → experience → weekly goal.
export default function OnboardingScreen({ initialName = '', saving, error, onDone }: { initialName?: string; saving?: boolean; error?: string; onDone: (a: OnboardingAnswers) => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState('25');
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('70');
  const [goal, setGoal] = useState<string | null>(null);
  const [experience, setExperience] = useState<string | null>(null);
  const [weeklyGoal, setWeeklyGoal] = useState(4);
  const [starter, setStarter] = useState(true);

  const canNext = [name.trim().length > 0, !!gender, true, !!goal, !!experience, true][step];

  const next = () => {
    if (!canNext) return;
    if (step < STEPS - 1) return setStep(step + 1);
    onDone({
      name: name.trim(),
      gender: gender ?? 'Other',
      age: parseInt(age, 10) || 25,
      height: parseInt(height, 10) || 170,
      weight: parseFloat(weight) || 70,
      goal: goal ?? 'Stay consistent',
      experience: experience ?? 'Beginner',
      weeklyGoal,
      starterWorkouts: starter,
    });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      {/* Progress */}
      <View style={styles.top}>
        <Pressable onPress={() => setStep(Math.max(0, step - 1))} disabled={step === 0} style={[styles.back, step === 0 && { opacity: 0 }]} accessibilityLabel="Back">
          <Feather name="arrow-left" size={18} color={colors.text} />
        </Pressable>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${((step + 1) / STEPS) * 100}%` }]} />
        </View>
        <Text style={styles.count}>
          {step + 1}/{STEPS}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <>
              <FlameMascot size={96} />
              <Text style={styles.title}>Welcome! What should we call you?</Text>
              <Text style={styles.sub}>This shows on your profile and share cards.</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={colors.text3}
                style={styles.nameInput}
                autoFocus
                autoCapitalize="words"
                maxLength={30}
                onSubmitEditing={next}
              />
            </>
          )}

          {step === 1 && (
            <>
              <Avatar size={84} />
              <Text style={styles.title}>A bit about you</Text>
              <Text style={styles.sub}>Used to compare your lifts with others of your body type.</Text>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.row3}>
                {(['Male', 'Female', 'Other'] as Gender[]).map((g) => (
                  <Choice key={g} label={g} on={gender === g} onPress={() => setGender(g)} />
                ))}
              </View>
              <View style={styles.stepRow}>
                <Text style={styles.label}>Age</Text>
                <View style={{ flex: 1 }} />
                <SetStepper value={age} onChange={setAge} step={1} label="age" max={99} />
                <Text style={styles.unit}>years</Text>
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <MaterialCommunityIcons name="human-male-height" size={56} color={colors.text} />
              <Text style={styles.title}>Height & weight</Text>
              <Text style={styles.sub}>Your Strength Score compares your lifts to your bodyweight. You can change these any time.</Text>
              <View style={styles.stepRow}>
                <Text style={styles.label}>Height</Text>
                <View style={{ flex: 1 }} />
                <SetStepper value={height} onChange={setHeight} step={1} label="height" max={250} />
                <Text style={styles.unit}>cm</Text>
              </View>
              <View style={styles.stepRow}>
                <Text style={styles.label}>Weight</Text>
                <View style={{ flex: 1 }} />
                <SetStepper value={weight} onChange={(v) => setWeight(v)} step={0.5} decimals label="weight" max={300} />
                <Text style={styles.unit}>kg</Text>
              </View>
              <Text style={styles.note}>
                BMI ≈ {formatKg(Math.round(((parseFloat(weight) || 0) / Math.pow((parseInt(height, 10) || 1) / 100, 2)) * 10) / 10)}
              </Text>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.title}>What’s your main goal?</Text>
              <Text style={styles.sub}>We’ll tune your tips and starter plan around it.</Text>
              <View style={{ gap: 10, marginTop: 8 }}>
                {GOALS.map((g) => (
                  <BigChoice key={g.label} icon={g.icon} label={g.label} hint={g.hint} on={goal === g.label} onPress={() => setGoal(g.label)} />
                ))}
              </View>
            </>
          )}

          {step === 4 && (
            <>
              <Text style={styles.title}>How long have you been training?</Text>
              <Text style={styles.sub}>Helps us suggest sensible starting weights.</Text>
              <View style={{ gap: 10, marginTop: 8 }}>
                {LEVELS.map((l) => (
                  <BigChoice key={l.label} icon="dumbbell" label={l.label} hint={l.hint} on={experience === l.label} onPress={() => setExperience(l.label)} />
                ))}
              </View>
            </>
          )}

          {step === 5 && (
            <>
              <FlameMascot size={84} />
              <Text style={styles.title}>How many days a week?</Text>
              <Text style={styles.sub}>Your weekly goal. Rest days never break your progress.</Text>
              <View style={styles.days}>
                {[2, 3, 4, 5, 6].map((d) => (
                  <Pressable key={d} onPress={() => setWeeklyGoal(d)} style={[styles.day, weeklyGoal === d && styles.dayOn]}>
                    <Text style={[styles.dayNum, weeklyGoal === d && { color: colors.ink }]}>{d}</Text>
                    <Text style={[styles.dayLabel, weeklyGoal === d && { color: colors.ink }]}>days</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.starter}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.starterTitle}>Add starter workouts</Text>
                  <Text style={styles.starterSub}>Push, Pull, Legs, Back & Posterior and Conditioning — edit them any time.</Text>
                </View>
                <Switch
                  value={starter}
                  onValueChange={setStarter}
                  trackColor={{ false: colors.line, true: colors.lime }}
                  thumbColor="#FFFFFF"
                  {...({ activeThumbColor: '#FFFFFF' } as object)}
                />
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={next} disabled={!canNext || saving} style={({ pressed }) => [styles.next, (!canNext || saving) && styles.nextOff, pressed && { opacity: 0.85 }]}>
            {saving ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.nextText}>{step === STEPS - 1 ? 'Start training' : 'Continue'}</Text>
                <Feather name="arrow-right" size={18} color={colors.onPrimary} />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={[styles.choice, on && styles.choiceOn]}>
      <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{label}</Text>
    </Pressable>
  );
}

function BigChoice({ icon, label, hint, on, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; hint: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={[styles.big, on && styles.bigOn]}>
      <View style={[styles.bigIcon, on && { backgroundColor: colors.lime }]}>
        <MaterialCommunityIcons name={icon} size={22} color={on ? colors.ink : colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.bigLabel}>{label}</Text>
        <Text style={styles.bigHint}>{hint}</Text>
      </View>
      {on && <Feather name="check-circle" size={20} color={colors.text} />}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.soft, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.lime },
  count: { fontFamily: font.bold, fontSize: 13, color: colors.text2, width: 30, textAlign: 'right' },
  content: { padding: 22, gap: 10, paddingBottom: 24 },
  title: { fontFamily: font.black, fontSize: 32, lineHeight: 36, color: colors.text, letterSpacing: -1, marginTop: 10 },
  sub: { fontFamily: font.regular, fontSize: 15, color: colors.text2, lineHeight: 21, marginBottom: 6 },
  nameInput: {
    height: 60,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    fontFamily: font.bold,
    fontSize: 20,
    color: colors.text,
    marginTop: 8,
  },
  label: { fontFamily: font.bold, fontSize: 16, color: colors.text, marginTop: 8 },
  row3: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  choiceText: { fontFamily: font.semibold, fontSize: 15, color: colors.text },
  choiceTextOn: { fontFamily: font.bold, color: colors.ink },
  stepRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.soft },
  unit: { width: 46, marginLeft: 8, fontFamily: font.medium, fontSize: 13.5, color: colors.text2 },
  note: { fontFamily: font.medium, fontSize: 13, color: colors.text3, marginTop: 6 },
  big: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  bigOn: { borderColor: colors.text },
  bigIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  bigLabel: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  bigHint: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 1 },
  days: { flexDirection: 'row', gap: 8, marginTop: 8 },
  day: { flex: 1, height: 74, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  dayNum: { fontFamily: font.black, fontSize: 26, color: colors.text },
  dayLabel: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  starter: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  starterTitle: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  starterSub: { fontFamily: font.regular, fontSize: 12.5, color: colors.text2, marginTop: 2, lineHeight: 17 },
  footer: { padding: 18, paddingTop: 8 },
  error: { fontFamily: font.semibold, fontSize: 13, color: colors.danger, textAlign: 'center', marginBottom: 8 },
  next: { flexDirection: 'row', gap: 8, height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nextOff: { opacity: 0.4 },
  nextText: { fontFamily: font.bold, fontSize: 16.5, color: colors.onPrimary },
}));
