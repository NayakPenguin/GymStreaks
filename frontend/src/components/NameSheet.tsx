import { useState } from 'react';
import { KEYBOARD_BEHAVIOR } from '../lib/useBackHandler';
import { KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, makeStyles, radius, useTheme } from '../theme';
import ConfirmDialog from './ConfirmDialog';

// Edit your display name. Saving asks "Are you sure?" first. Mount it only while open.
export default function NameSheet({ name, onSave, onClose }: { name: string; onSave: (name: string) => void; onClose: () => void }) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(name);
  const [confirm, setConfirm] = useState(false);
  const clean = value.trim().replace(/\s+/g, ' ');
  const valid = clean.length >= 1 && clean.length <= 30;
  const changed = clean !== name;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <View style={styles.backdrop}>
          <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
            <View style={styles.grabber} />
            <Text style={kicker}>YOUR NAME</Text>
            <Text style={styles.title}>Edit your name</Text>
            <Text style={styles.sub}>Shown on your profile and share cards.</Text>
            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder="Your name"
              placeholderTextColor={colors.text3}
              autoFocus
              autoCapitalize="words"
              maxLength={30}
              style={styles.input}
              onSubmitEditing={() => valid && changed && setConfirm(true)}
              returnKeyType="done"
            />
            {!valid && <Text style={styles.error}>Your name can’t be empty.</Text>}
            <View style={styles.actions}>
              <Pressable onPress={onClose} style={[styles.btn, styles.cancel]}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => setConfirm(true)}
                disabled={!valid || !changed}
                style={[styles.btn, styles.save, (!valid || !changed) && { opacity: 0.4 }]}
              >
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirm}
        tone="primary"
        icon="edit-2"
        title="Change your name?"
        body={`Your name will change from “${name}” to “${clean}”.`}
        confirmLabel="Change name"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          onSave(clean);
        }}
      />
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,18,20,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingTop: 10, gap: 6 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 24, color: colors.text, letterSpacing: -0.6 },
  sub: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, marginBottom: 6 },
  input: {
    height: 56,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.line,
    fontFamily: font.bold,
    fontSize: 18,
    color: colors.text,
  },
  error: { fontFamily: font.semibold, fontSize: 12.5, color: colors.danger },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, paddingVertical: 15, borderRadius: radius.pill, alignItems: 'center' },
  cancel: { backgroundColor: colors.soft },
  cancelText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  save: { backgroundColor: colors.primary },
  saveText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
}));
