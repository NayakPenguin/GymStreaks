import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatKg } from '../data';
import { Gender, Profile } from '../journal';
import { font, makeStyles, radius, useTheme } from '../theme';
import SetStepper from './SetStepper';

const GENDERS: Gender[] = ['Male', 'Female', 'Other'];

// Edit weight, height, gender and age. Mount it only while open (it copies the profile when it opens).
export default function BodySheet({ profile, onSave, onClose }: { profile: Profile; onSave: (p: Profile) => void; onClose: () => void }) {
  const { kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [weight, setWeight] = useState(formatKg(profile.weight));
  const [height, setHeight] = useState(String(profile.height));
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);

  const save = () =>
    onSave({
      ...profile,
      weight: parseFloat(weight) || profile.weight,
      height: parseInt(height, 10) || profile.height,
      age: parseInt(age, 10) || profile.age,
      gender,
    });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.grabber} />
          <Text style={kicker}>BODY MEASUREMENTS</Text>
          <Text style={styles.title}>Edit your details</Text>
          <Text style={styles.sub}>Used for your Strength Score and journal entries.</Text>

          <Row label="Weight" unit="kg">
            <SetStepper value={weight} onChange={setWeight} step={0.5} decimals label="weight" max={300} />
          </Row>
          <Row label="Height" unit="cm">
            <SetStepper value={height} onChange={setHeight} step={1} label="height" max={250} />
          </Row>
          <Row label="Age" unit="years">
            <SetStepper value={age} onChange={setAge} step={1} label="age" max={100} />
          </Row>

          <Text style={styles.label}>Gender</Text>
          <View style={styles.segment}>
            {GENDERS.map((g) => (
              <Pressable key={g} onPress={() => setGender(g)} style={[styles.seg, gender === g && styles.segOn]}>
                <Text style={[styles.segText, gender === g && styles.segTextOn]}>{g}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={save} style={({ pressed }) => [styles.save, pressed && { opacity: 0.85 }]}>
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, unit, children }: { label: string; unit: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={{ flex: 1 }} />
      {children}
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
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
