import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatKg } from '../data';
import { cmToFtIn, ftInToCm, HeightUnit, kgToLb, lbToKg, WeightUnit } from '../lib/units';
import { Gender, Profile } from '../progress';
import { font, makeStyles, radius, useTheme } from '../theme';
import SetStepper from './SetStepper';

const GENDERS: Gender[] = ['Male', 'Female', 'Other'];

// Edit weight, height, gender (and age if there's no date of birth), in kg/lb and cm/ft.
// Mount it only while open (it copies the profile when it opens).
// bodyOnly: just weight and height (Progress and Home), without age and gender (those stay on Profile).
export default function BodySheet({ profile, onSave, onClose, bodyOnly }: { profile: Profile; onSave: (p: Profile) => void; onClose: () => void; bodyOnly?: boolean }) {
  const { kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(profile.weightUnit ?? 'kg');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>(profile.heightUnit ?? 'cm');
  const [kg, setKg] = useState(profile.weight);
  const [cm, setCm] = useState(profile.height);
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);
  const { ft, inch } = cmToFtIn(cm);

  const save = () =>
    onSave({
      ...profile,
      measurementsDefault: false,
      weight: Math.round(kg * 100) / 100,
      height: cm,
      age: profile.dateOfBirth ? profile.age : parseInt(age, 10) || profile.age,
      gender,
      weightUnit,
      heightUnit,
    });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.grabber} />
          <Text style={kicker}>BODY MEASUREMENTS</Text>
          <Text style={styles.title}>{bodyOnly ? 'Today’s weight & height' : 'Edit your details'}</Text>
          <Text style={styles.sub}>{bodyOnly ? 'Saved for today. Your Strength Score uses the weight on each workout’s day.' : 'Used for your Strength Score and progress entries.'}</Text>

          <Row label="Weight" unit={<Units options={['kg', 'lb']} value={weightUnit} onChange={(u) => setWeightUnit(u as WeightUnit)} />}>
            {weightUnit === 'kg' ? (
              <SetStepper value={formatKg(Math.round(kg * 2) / 2)} onChange={(v) => setKg(Math.min(300, Math.max(20, parseFloat(v) || 0)))} step={0.5} decimals label="weight in kilograms" min={20} max={300} />
            ) : (
              <SetStepper value={String(Math.round(kgToLb(kg)))} onChange={(v) => setKg(lbToKg(Math.min(660, Math.max(44, parseInt(v, 10) || 0))))} step={1} label="weight in pounds" min={44} max={660} />
            )}
          </Row>
          <Row label="Height" unit={<Units options={['cm', 'ft']} value={heightUnit} onChange={(u) => setHeightUnit(u as HeightUnit)} />}>
            {heightUnit === 'cm' ? (
              <SetStepper value={String(cm)} onChange={(v) => setCm(Math.min(250, Math.max(50, parseInt(v, 10) || 0)))} step={1} label="height in centimetres" min={50} max={250} />
            ) : (
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <SetStepper value={String(ft)} onChange={(v) => setCm(ftInToCm(Math.min(8, Math.max(2, parseInt(v, 10) || 0)), inch))} step={1} label="feet" min={2} max={8} />
                <SetStepper value={String(inch)} onChange={(v) => setCm(ftInToCm(ft, Math.min(11, Math.max(0, parseInt(v, 10) || 0))))} step={1} label="inches" max={11} />
              </View>
            )}
          </Row>
          {!bodyOnly && !profile.dateOfBirth && (
            <Row label="Age" unit="years">
              <SetStepper value={age} onChange={setAge} step={1} label="age" min={13} max={100} />
            </Row>
          )}

          {!bodyOnly && (
            <>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.segment}>
                {GENDERS.map((g) => (
                  <Pressable key={g} onPress={() => setGender(g)} style={[styles.seg, gender === g && styles.segOn]}>
                    <Text style={[styles.segText, gender === g && styles.segTextOn]}>{g}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <Pressable onPress={save} style={({ pressed }) => [styles.save, pressed && { opacity: 0.85 }]}>
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, unit, children }: { label: string; unit: React.ReactNode; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={{ flex: 1 }} />
      {children}
      {typeof unit === 'string' ? <Text style={styles.unit}>{unit}</Text> : <View style={{ marginLeft: 8 }}>{unit}</View>}
    </View>
  );
}

// Tiny kg|lb or cm|ft switch.
function Units({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.units}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={[styles.unitBtn, value === o && styles.segOn]} accessibilityLabel={`Use ${o}`}>
          <Text style={[styles.unitText, value === o && styles.segTextOn]}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  units: { borderRadius: radius.pill, backgroundColor: colors.soft, padding: 2, gap: 2 },
  unitBtn: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignItems: 'center' },
  unitText: { fontFamily: font.semibold, fontSize: 11.5, color: colors.text2 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: 18, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 22, color: colors.text, marginTop: 4, letterSpacing: -0.4 },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.text2, marginTop: 2, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.soft },
  rowLabel: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  unit: { width: 44, marginLeft: 8, fontFamily: font.medium, fontSize: 13, color: colors.text2 },
  label: { fontFamily: font.bold, fontSize: 15.5, color: colors.text, marginTop: 14 },
  segment: { flexDirection: 'row', gap: 8, marginTop: 8 },
  seg: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  segOn: { backgroundColor: colors.lime, borderColor: colors.lime },
  segText: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
  segTextOn: { fontFamily: font.bold, color: colors.ink },
  save: { marginTop: 18, alignItems: 'center', paddingVertical: 16, borderRadius: radius.pill, backgroundColor: colors.primary },
  saveText: { fontFamily: font.bold, fontSize: 16, color: colors.onPrimary },
}));
