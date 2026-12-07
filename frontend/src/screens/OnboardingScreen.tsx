import { ComponentRef, RefObject, useEffect, useRef, useState } from 'react';
import { KEYBOARD_BEHAVIOR, useBackHandler } from '../lib/useBackHandler';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlameMascot } from '../components/Decor';
import KeyboardAwareScrollView, { useRevealOnFocus } from '../components/KeyboardAwareScrollView';
import { cleanNumber, formatKg } from '../data';
import { Gender } from '../progress';
import { ageFromDob, cmToFtIn, ftInToCm, HeightUnit, kgToLb, lbToKg, toIsoDate, WeightUnit } from '../lib/units';
import { font, makeStyles, radius, useTheme } from '../theme';

export type OnboardingAnswers = {
  name: string;
  gender: Gender;
  dateOfBirth: string; // YYYY-MM-DD
  height: number; // cm
  weight: number; // kg
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  experience: string;
  starterWorkouts: boolean;
};

const LEVELS: { label: string; hint: string }[] = [
  { label: 'Beginner', hint: 'Less than 6 months of lifting' },
  { label: 'Intermediate', hint: '6 months to 2 years' },
  { label: 'Advanced', hint: 'More than 2 years' },
];

const STEPS = 3;
const MIN_AGE = 13;
const MAX_AGE = 100;

type Props = { initialName?: string; saving?: boolean; error?: string; onDone: (a: OnboardingAnswers) => void };

// Short first-run setup: name → gender & date of birth → height, weight & experience. Starter workouts are always included.
export default function OnboardingScreen({ initialName = '', saving, error, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [step, setStep] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [dobTouched, setDobTouched] = useState(false);
  const [measurementErrors, setMeasurementErrors] = useState<Record<string,string>>({});
  const measurementError = (key: string, message: string) => setMeasurementErrors(previous => previous[key] === message ? previous : {...previous,[key]:message});
  const [name, setName] = useState(initialName);
  const [gender, setGender] = useState<Gender | null>(null);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(70);
  const [experience, setExperience] = useState<string | null>(null);
  const monthRef = useRef<ComponentRef<typeof TextInput>>(null);
  const yearRef = useRef<ComponentRef<typeof TextInput>>(null);

  useBackHandler(() => {
    if (step === 0 || saving) return false;
    setStep(step - 1);
    return true;
  });

  const dob = toIsoDate(day, month, year);
  const age = dob ? ageFromDob(dob) : null;
  const dobError = !day || !month || !year
    ? 'Enter your date of birth as day, month and four-digit year.'
    : year.length !== 4
      ? 'Enter a four-digit birth year, for example 1995.'
      : !dob
        ? 'Enter a valid date. Check the day, month and year.'
        : age! < MIN_AGE
          ? `You need to be at least ${MIN_AGE} to use GymStreaks.`
          : age! > MAX_AGE
            ? 'Check your birth year — that date is over 100 years ago.'
            : '';
  const dobOk = !!dob && !dobError;
  const blocker = [
    name.trim() ? '' : 'Enter your name to continue.',
    !gender ? 'Choose a gender category to continue.' : dobError,
    Object.values(measurementErrors).find(Boolean) || (experience ? '' : 'Choose your training experience to continue.'),
  ][step];
  const canNext = !blocker;

  const next = () => {
    if (saving) return;
    setAttempted(true);
    if (!canNext) return;
    if (step < STEPS - 1) {
      setAttempted(false);
      return setStep(step + 1);
    }
    onDone({
      name: name.trim(),
      gender: gender ?? 'Other',
      dateOfBirth: dob!,
      height: heightCm,
      weight: Math.round(weightKg * 100) / 100,
      heightUnit,
      weightUnit,
      experience: experience ?? 'Beginner',
      starterWorkouts: true,
    });
  };

  const { ft, inch } = cmToFtIn(heightCm);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      {/* Progress */}
      <View style={styles.top}>
        <Pressable
          onPress={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0 || saving}
          style={[styles.back, step === 0 && { opacity: 0 }]}
          accessibilityLabel="Back"
        >
          <Feather name="arrow-left" size={18} color={colors.text} />
        </Pressable>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${((step + 1) / STEPS) * 100}%` }]} />
        </View>
        <Text style={styles.count}>
          {step + 1}/{STEPS}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <KeyboardAwareScrollView contentContainerStyle={styles.content}>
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
                returnKeyType="next"
              />
            </>
          )}

          {step === 1 && (
            <>
              <View style={styles.stepIcon}><Feather name="user" size={28} color={colors.text} /></View>
              <Text style={styles.title}>A bit about you</Text>
              <Text style={styles.sub}>Your age and gender category help us interpret your training.</Text>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.row3}>
                {(['Male', 'Female', 'Other'] as Gender[]).map((g) => (
                  <Choice key={g} label={g} on={gender === g} onPress={() => setGender(g)} />
                ))}
              </View>
              <Text style={[styles.label, { marginTop: 18 }]}>Date of birth</Text>
              <View style={styles.dobRow}>
                <DateField
                  value={day}
                  placeholder="DD"
                  maxLength={2}
                  onChange={(v) => {
                    setDay(v);
                    if (v.length === 2) monthRef.current?.focus();
                  }}
                  label="Day"
                />
                <Text style={styles.dobSlash}>/</Text>
                <DateField
                  inputRef={monthRef}
                  value={month}
                  placeholder="MM"
                  maxLength={2}
                  onChange={(v) => {
                    setMonth(v);
                    if (v.length === 2) yearRef.current?.focus();
                  }}
                  label="Month"
                />
                <Text style={styles.dobSlash}>/</Text>
                <DateField inputRef={yearRef} value={year} placeholder="YYYY" maxLength={4} onChange={setYear} onBlur={() => setDobTouched(true)} label="Year" wide />
              </View>
              {dobError && (attempted || (dobTouched && year.length > 0)) ? (
                <Text style={styles.fieldError}>{dobError}</Text>
              ) : dobOk ? (
                <Text style={styles.note}>You’re {age}.</Text>
              ) : null}
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>Your body & training</Text>
              <Text style={styles.sub}>We use these to suggest sensible starting weights.</Text>
              <Text style={styles.label}>Height & weight</Text>
              <View style={styles.bodyCard}>
                <View style={styles.bodyHead}>
                  <Text style={styles.measureLabel}>Height</Text>
                  <UnitToggle options={['cm', 'ft']} labels={['cm', 'ft / in']} value={heightUnit} onChange={(u) => { setHeightUnit(u as HeightUnit); measurementError('height', ''); }} />
                </View>
                {heightUnit === 'cm' ? (
                  <Stepper
                    key="cm"
                    label="height in centimetres"
                    unit="cm"
                    value={heightCm}
                    min={120}
                    max={230}
                    step={1}
                    onSet={setHeightCm}
                    onValidation={(m) => measurementError('height', m)}
                  />
                ) : (
                  <Stepper
                    key="ft"
                    label="height in feet and inches"
                    value={heightCm}
                    display={`${ft}′ ${inch}″`}
                    min={120}
                    max={230}
                    onStep={(dir) => setHeightCm((cm) => { const f = cmToFtIn(cm); return Math.min(230, Math.max(120, ftInToCm(f.ft, f.inch + dir))); })}
                    onSet={setHeightCm}
                    onValidation={(m) => measurementError('height', m)}
                  />
                )}

                <View style={styles.bodyDivider} />

                <View style={styles.bodyHead}>
                  <Text style={styles.measureLabel}>Weight</Text>
                  <UnitToggle options={['kg', 'lb']} labels={['kg', 'lb']} value={weightUnit} onChange={(u) => { setWeightUnit(u as WeightUnit); measurementError('weight', ''); }} />
                </View>
                {weightUnit === 'kg' ? (
                  <Stepper
                    key="kg"
                    label="weight in kilograms"
                    unit="kg"
                    value={weightKg}
                    min={30}
                    max={250}
                    step={0.5}
                    decimals
                    onSet={setWeightKg}
                    onValidation={(m) => measurementError('weight', m)}
                  />
                ) : (
                  <Stepper
                    key="lb"
                    label="weight in pounds"
                    unit="lb"
                    value={Math.round(kgToLb(weightKg))}
                    min={66}
                    max={550}
                    step={1}
                    onSet={(lb) => setWeightKg(lbToKg(lb))}
                    onValidation={(m) => measurementError('weight', m)}
                  />
                )}
              </View>
              <Text style={styles.note}>Tap a number to type it. You can change these any time in Profile.</Text>
              <Text style={[styles.label, { marginTop: 18 }]}>How long have you been training?</Text>
              <View style={{ gap: 8, marginTop: 4 }}>
                {LEVELS.map((l) => (
                  <BigChoice key={l.label} icon="dumbbell" label={l.label} hint={l.hint} on={experience === l.label} onPress={() => setExperience(l.label)} />
                ))}
              </View>

            </>
          )}
        </KeyboardAwareScrollView>

        <View style={styles.footer}>
          {(error || (attempted && blocker)) ? <View accessibilityLiveRegion="polite" style={styles.validationNotice}><Feather name="alert-circle" size={16} color={colors.danger} /><Text style={styles.validationText}>{error || blocker}</Text></View> : null}
          <Pressable onPress={next} disabled={saving} accessibilityRole="button" accessibilityLabel={step === STEPS - 1 ? 'Start training' : 'Continue'} style={({ pressed }) => [styles.next, (!canNext || saving) && styles.nextOff, pressed && { opacity: 0.85 }]}>
            {saving ? (
              <>
                <ActivityIndicator color={colors.onPrimary} />
                <Text style={styles.nextText}>Setting up…</Text>
              </>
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


// A value you can nudge with − / + (hold to keep going) or tap to type. A typed value outside the range stays
// visible with an explanation, and Continue waits until it's fixed; it's never silently replaced.
function Stepper({ value, unit, label, min, max, step = 1, decimals = false, display, onSet, onStep, onValidation }: {
  value: number;
  unit?: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  decimals?: boolean;
  display?: string; // shown instead of a typeable number (feet and inches)
  onSet: (v: number) => void;
  onStep?: (dir: 1 | -1) => void; // custom step (feet and inches); otherwise ± step, kept in range
  onValidation: (message: string) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const reveal = useRevealOnFocus();
  const latest = useRef({ value, onSet, onStep });
  useEffect(() => {
    latest.current = { value, onSet, onStep };
  });
  const repeat = useRef<{ wait?: ReturnType<typeof setTimeout>; tick?: ReturnType<typeof setInterval>; held?: boolean }>({});

  const fmt = (n: number) => (decimals ? formatKg(n) : String(Math.round(n)));
  const setError = (m: string) => {
    setMessage(m);
    onValidation(m);
  };
  const nudge = (dir: 1 | -1) => {
    const cur = latest.current;
    if (cur.onStep) cur.onStep(dir);
    else cur.onSet(Math.min(max, Math.max(min, Math.round((cur.value + dir * step) / step) * step)));
    latest.current.value = Math.min(max, Math.max(min, cur.value + dir * step));
  };
  // A tap steps once (onPress); holding repeats until released.
  const hold = (dir: 1 | -1) => {
    repeat.current.held = false;
    repeat.current.wait = setTimeout(() => {
      repeat.current.held = true;
      setDraft(null);
      setError('');
      nudge(dir);
      repeat.current.tick = setInterval(() => nudge(dir), 70);
    }, 400);
  };
  const tap = (dir: 1 | -1) => {
    if (repeat.current.held) return;
    setDraft(null);
    setError('');
    nudge(dir);
  };
  const release = () => {
    clearTimeout(repeat.current.wait);
    clearInterval(repeat.current.tick);
  };
  useEffect(() => release, []);

  const typed = (raw: string) => {
    const text = decimals ? cleanNumber(raw) : cleanNumber(raw).replace('.', '');
    setDraft(text);
    const n = Number(text);
    if (text === '') return setError(`Enter your ${label}.`);
    if (!Number.isFinite(n) || n < min || n > max) return setError(`Enter a value from ${min} to ${max} ${unit ?? ''}`.trim() + '.');
    setError('');
    onSet(n);
  };

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.stepper}>
        <Pressable onPress={() => tap(-1)} onPressIn={() => hold(-1)} onPressOut={release} disabled={value <= min} hitSlop={6} style={({ pressed }) => [styles.stepBtn, value <= min && { opacity: 0.35 }, pressed && styles.stepBtnOn]} accessibilityLabel={`Decrease ${label}`}>
          <Feather name="minus" size={20} color={colors.text} />
        </Pressable>
        {display ? (
          <View style={styles.stepField}>
            <Text style={styles.stepValue} accessibilityLabel={`${label}: ${display}`}>{display}</Text>
          </View>
        ) : (
          <View style={[styles.stepField, !!message && { borderColor: colors.danger }]}>
            <TextInput
              accessibilityLabel={label}
              value={draft ?? fmt(value)}
              selectTextOnFocus
              keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
              returnKeyType="done"
              maxLength={5}
              onFocus={() => { setDraft(fmt(value)); reveal(); }}
              onChangeText={typed}
              onBlur={() => { if (!message) setDraft(null); }}
              style={[styles.stepInput, { width: Math.max(2, (draft ?? fmt(value)).length) * 17 + 6 }]}
            />
            {!!unit && <Text style={styles.stepUnit}>{unit}</Text>}
          </View>
        )}
        <Pressable onPress={() => tap(1)} onPressIn={() => hold(1)} onPressOut={release} disabled={value >= max} hitSlop={6} style={({ pressed }) => [styles.stepBtn, value >= max && { opacity: 0.35 }, pressed && styles.stepBtnOn]} accessibilityLabel={`Increase ${label}`}>
          <Feather name="plus" size={20} color={colors.text} />
        </Pressable>
      </View>
      {!!message && <Text accessibilityLiveRegion="polite" style={styles.fieldError}>{message}</Text>}
    </View>
  );
}

function DateField({ inputRef, ...props }: {
  value: string;
  placeholder: string;
  maxLength: number;
  onChange: (v: string) => void;
  label: string;
  wide?: boolean;
  onBlur?: () => void;
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <TextInput
      ref={inputRef}
      onBlur={props.onBlur}
      value={props.value}
      onChangeText={(v) => props.onChange(v.replace(/[^0-9]/g, ''))}
      placeholder={props.placeholder}
      placeholderTextColor={colors.text3}
      keyboardType="number-pad"
      maxLength={props.maxLength}
      style={[styles.dobInput, props.wide && { width: 104 }]}
      accessibilityLabel={`Birth ${props.label.toLowerCase()}`}
    />
  );
}

function UnitToggle({ options, labels, value, onChange }: { options: string[]; labels: string[]; value: string; onChange: (v: string) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.toggle}>
      {options.map((o, i) => (
        <Pressable key={o} onPress={() => onChange(o)} style={[styles.toggleBtn, value === o && styles.toggleOn]} accessibilityLabel={`Use ${labels[i]}`}>
          <Text style={[styles.toggleText, value === o && styles.toggleTextOn]}>{labels[i]}</Text>
        </Pressable>
      ))}
    </View>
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
  note: { fontFamily: font.medium, fontSize: 13, color: colors.text3, marginTop: 6 },
  big: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  bigOn: { borderColor: colors.text },
  bigIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  bigLabel: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  bigHint: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 1 },
  dobRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  dobInput: {
    width: 72,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    textAlign: 'center',
    fontFamily: font.bold,
    fontSize: 19,
    color: colors.text,
  },
  dobSlash: { fontFamily: font.bold, fontSize: 20, color: colors.text3 },
  fieldError: { fontFamily: font.semibold, fontSize: 13, color: colors.danger, marginTop: 6 },
  stepIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.lavenderSoft, alignItems: 'center', justifyContent: 'center' },
  measureTip: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.lavenderSoft, marginTop: 4 },
  measureTipText: { flex: 1, fontFamily: font.medium, fontSize: 12.5, lineHeight: 18, color: colors.text2 },
  validationNotice: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingBottom: 12 },
  validationText: { flex: 1, fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: colors.danger },
  measureCard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 14, marginTop: 6 },
  measureHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  measureLabel: { fontFamily: font.extrabold, fontSize: 17, color: colors.text },
  measureHint: { fontFamily: font.medium, fontSize: 12.5, color: colors.text3, marginTop: 2 },
  measureField: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 16, minHeight: 72 },
  measureInput: { flex: 1, minWidth: 40, height: 68, padding: 0, fontFamily: font.bold, fontSize: 32, color: colors.text },
  measureUnit: { fontFamily: font.semibold, fontSize: 17, color: colors.text2 },
  measurePair: { flexDirection: 'row', gap: 10 },
  bmi: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 4 },
  bmiText: { fontFamily: font.medium, fontSize: 13.5, color: colors.text2 },
  bmiNum: { fontFamily: font.bold, color: colors.text },
  bmiNote: { marginLeft: 'auto', fontFamily: font.medium, fontSize: 12.5, color: colors.text3 },
  toggle: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.soft },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },
  toggleOn: { backgroundColor: colors.lime },
  toggleText: { fontFamily: font.semibold, fontSize: 13, color: colors.text2 },
  toggleTextOn: { fontFamily: font.bold, color: colors.ink },
  bodyCard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10 },
  bodyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bodyDivider: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  stepBtnOn: { backgroundColor: colors.lime },
  stepField: { flex: 1, height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.bg },
  stepInput: { padding: 0, textAlign: 'center', fontFamily: font.extrabold, fontSize: 26, color: colors.text, fontVariant: ['tabular-nums'] },
  stepUnit: { fontFamily: font.semibold, fontSize: 15, color: colors.text2 },
  stepValue: { textAlign: 'center', fontFamily: font.extrabold, fontSize: 26, color: colors.text },
  footer: { padding: 18, paddingTop: 8 },
  error: { fontFamily: font.semibold, fontSize: 13, color: colors.danger, textAlign: 'center', marginBottom: 8 },
  next: { flexDirection: 'row', gap: 8, height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nextOff: { opacity: 0.4 },
  nextText: { fontFamily: font.bold, fontSize: 16.5, color: colors.onPrimary },
}));
