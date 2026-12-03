import { ComponentRef, RefObject, useRef, useState } from 'react';
import { KEYBOARD_BEHAVIOR, useBackHandler } from '../lib/useBackHandler';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, FlameMascot } from '../components/Decor';
import KeyboardAwareScrollView, { useRevealOnFocus } from '../components/KeyboardAwareScrollView';
import { cleanNumber, formatKg } from '../data';
import { Gender } from '../progress';
import { ageFromDob, cmToFtIn, formatHeight, formatWeight, ftInToCm, HeightUnit, kgToLb, lbToKg, toIsoDate, WeightUnit } from '../lib/units';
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

const STEPS = 4;
const MIN_AGE = 13;
const MAX_AGE = 100;

type Props = { initialName?: string; saving?: boolean; error?: string; onDone: (a: OnboardingAnswers) => void };

// Short first-run setup: name → gender & date of birth → height & weight → experience. Starter workouts are always included.
export default function OnboardingScreen({ initialName = '', saving, error, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [step, setStep] = useState(0);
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
  const dobComplete = day.length > 0 && month.length > 0 && year.length === 4;
  const dobError = !dobComplete
    ? ''
    : !dob
      ? 'That date doesn’t exist — check the day and month.'
      : age! < MIN_AGE
        ? `You need to be at least ${MIN_AGE} to use GymStreaks.`
        : age! > MAX_AGE
          ? 'Check the year — that’s over 100 years ago.'
          : '';
  const dobOk = !!dob && !dobError;

  const canNext = [name.trim().length > 0, !!gender && dobOk, heightCm > 0 && weightKg > 0, !!experience][step];

  const next = () => {
    if (!canNext || saving) return;
    if (step < STEPS - 1) return setStep(step + 1);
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
  const bmi = weightKg / Math.pow(heightCm / 100, 2);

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
              <Avatar size={84} />
              <Text style={styles.title}>A bit about you</Text>
              <Text style={styles.sub}>Used to compare your lifts with others of your age and body type.</Text>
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
                <DateField inputRef={yearRef} value={year} placeholder="YYYY" maxLength={4} onChange={setYear} label="Year" wide />
              </View>
              {dobError ? (
                <Text style={styles.fieldError}>{dobError}</Text>
              ) : dobOk ? (
                <Text style={styles.note}>You’re {age}.</Text>
              ) : null}
            </>
          )}

          {step === 2 && (
            <>
              <MaterialCommunityIcons name="human-male-height" size={56} color={colors.text} />
              <Text style={styles.title}>Height & weight</Text>
              <Text style={styles.sub}>Your Strength Score compares your lifts to your bodyweight. You can change these any time.</Text>

              <View style={styles.measureCard}>
                <View style={styles.measureHead}>
                  <View>
                    <Text style={styles.measureLabel}>Height</Text>
                    <Text style={styles.measureHint}>{formatHeight(heightCm, heightUnit === 'cm' ? 'ft' : 'cm')}</Text>
                  </View>
                  <UnitToggle options={['cm', 'ft']} labels={['cm', 'ft / in']} value={heightUnit} onChange={(u) => setHeightUnit(u as HeightUnit)} />
                </View>
                {heightUnit === 'cm' ? (
                  <MeasurementInput unit="cm" value={String(heightCm)} onChange={(v) => setHeightCm(parseInt(v, 10) || heightCm)} label="height in centimetres" min={50} max={250} />
                ) : (
                  <View style={styles.measurePair}>
                    <View style={{ flex: 1 }}>
                      <MeasurementInput unit="ft" value={String(ft)} onChange={(v) => setHeightCm(ftInToCm(parseInt(v, 10) || ft, inch))} label="feet" min={2} max={8} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <MeasurementInput unit="in" value={String(inch)} onChange={(v) => setHeightCm(ftInToCm(ft, parseInt(v, 10) || 0))} label="inches" min={0} max={11} />
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.measureCard}>
                <View style={styles.measureHead}>
                  <View>
                    <Text style={styles.measureLabel}>Weight</Text>
                    <Text style={styles.measureHint}>{formatWeight(weightKg, weightUnit === 'kg' ? 'lb' : 'kg')}</Text>
                  </View>
                  <UnitToggle options={['kg', 'lb']} labels={['kg', 'lb']} value={weightUnit} onChange={(u) => setWeightUnit(u as WeightUnit)} />
                </View>
                {weightUnit === 'kg' ? (
                  <MeasurementInput
                    unit="kg"
                    value={formatKg(weightKg)}
                    onChange={(v) => setWeightKg(parseFloat(v) || weightKg)}
                    decimals
                    label="weight in kilograms"
                    min={20}
                    max={300}
                  />
                ) : (
                  <MeasurementInput
                    unit="lb"
                    value={String(Math.round(kgToLb(weightKg)))}
                    onChange={(v) => setWeightKg(lbToKg(parseInt(v, 10) || kgToLb(weightKg)))}

                    label="weight in pounds"
                    min={44}
                    max={660}
                  />
                )}
              </View>

              <View style={styles.bmi}>
                <Feather name="activity" size={14} color={colors.text2} />
                <Text style={styles.bmiText}>
                  BMI <Text style={styles.bmiNum}>{formatKg(Math.round(bmi * 10) / 10)}</Text>
                </Text>
                <Text style={styles.bmiNote}>Tap a value to edit</Text>
              </View>
            </>
          )}

          {step === 3 && (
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
        </KeyboardAwareScrollView>

        <View style={styles.footer}>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable onPress={next} disabled={!canNext || saving} style={({ pressed }) => [styles.next, (!canNext || saving) && styles.nextOff, pressed && { opacity: 0.85 }]}>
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


// A full-width numeric field avoids the intrinsic TextInput sizing used by set steppers.
function MeasurementInput({ value, unit, label, onChange, min, max, decimals = false }: {
  value: string; unit: string; label: string; onChange: (value: string) => void;
  min: number; max: number; decimals?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const reveal = useRevealOnFocus();
  const finish = () => {
    const number = Number(draft);
    if (draft !== null && draft !== '' && Number.isFinite(number)) {
      onChange(formatKg(Math.min(max, Math.max(min, number))));
    }
    setDraft(null);
  };
  return (
    <View style={[styles.measureField, draft !== null && { borderColor: colors.text }]}>
      <TextInput
        accessibilityLabel={label}
        value={draft ?? value}
        selectTextOnFocus
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        maxLength={6}
        onFocus={() => { setDraft(value); reveal(); }}
        onChangeText={raw => {
          const text = decimals ? cleanNumber(raw) : cleanNumber(raw).replace('.', '');
          setDraft(text);
          const number = Number(text);
          if (text !== '' && number >= min && number <= max) onChange(text);
        }}
        onBlur={finish}
        onSubmitEditing={finish}
        style={styles.measureInput}
      />
      <Text style={styles.measureUnit}>{unit}</Text>
      <Feather name="edit-2" size={16} color={colors.text3} />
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
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <TextInput
      ref={inputRef}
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
  big: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  bigOn: { borderColor: colors.text },
  bigIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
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
  footer: { padding: 18, paddingTop: 8 },
  error: { fontFamily: font.semibold, fontSize: 13, color: colors.danger, textAlign: 'center', marginBottom: 8 },
  next: { flexDirection: 'row', gap: 8, height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nextOff: { opacity: 0.4 },
  nextText: { fontFamily: font.bold, fontSize: 16.5, color: colors.onPrimary },
}));
