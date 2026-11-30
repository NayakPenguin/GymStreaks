import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KEYBOARD_BEHAVIOR } from '../lib/useBackHandler';
import { font, makeStyles, radius, useTheme } from '../theme';

export const NOTES_MAX = 2000;
// https://… and www.… links, plus bare "site.com/path" or "site.com" pastes.
const LINK = /\b(?:https?:\/\/[^\s<>()]+|www\.[^\s<>()]+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s<>()]*)?)(?<![.,;:!?'")])/gi;

// Links found in a note ("www.…" gets https:// added so it opens).
export const linksIn = (text: string) =>
  [...new Set(text.match(LINK) ?? [])].map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`));

// Notes for one exercise: free text plus pasted links, which become tappable. Mount it only while open.
export default function NotesSheet({
  title,
  notes,
  onSave,
  onClose,
}: {
  title: string;
  notes: string;
  onSave: (notes: string) => void;
  onClose: () => void;
}) {
  const { colors, kicker } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(notes);
  const links = linksIn(value);
  const changed = value.trim() !== notes.trim();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <View style={styles.backdrop}>
          <Pressable style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} onPress={onClose} accessibilityLabel="Close" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
            <View style={styles.grabber} />
            <Text style={kicker}>EXERCISE NOTES</Text>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <TextInput
              value={value}
              onChangeText={(v) => setValue(v.slice(0, NOTES_MAX))}
              placeholder={'Cues, seat height, grip…\nPaste a video link too'}
              placeholderTextColor={colors.text3}
              multiline
              textAlignVertical="top"
              autoFocus={!notes}
              style={styles.input}
              accessibilityLabel={`Notes for ${title}`}
            />
            <Text style={styles.count}>
              {value.length}/{NOTES_MAX}
            </Text>
            {links.length > 0 && (
              <ScrollView style={{ maxHeight: 120 }} contentContainerStyle={{ gap: 6 }}>
                {links.map((l) => (
                  <Pressable key={l} onPress={() => Linking.openURL(l).catch(() => {})} style={styles.link} accessibilityRole="link">
                    <Feather name="external-link" size={14} color={colors.text} />
                    <Text style={styles.linkText} numberOfLines={1}>
                      {l.replace(/^https?:\/\//i, '')}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <View style={styles.actions}>
              <Pressable onPress={onClose} style={[styles.btn, styles.cancel]}>
                <Text style={styles.cancelText}>{changed ? 'Cancel' : 'Close'}</Text>
              </Pressable>
              <Pressable onPress={() => onSave(value.trim())} disabled={!changed} style={[styles.btn, styles.save, !changed && { opacity: 0.4 }]}>
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// "Notes" pill shown next to "How to do it" on exercise cards.
export function NotesPill({ hasNotes, onPress, label }: { hasNotes: boolean; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={[styles.pill, hasNotes && styles.pillOn]} hitSlop={6} accessibilityLabel={`Notes for ${label}`}>
      <Feather name={hasNotes ? 'file-text' : 'edit-3'} size={12} color={colors.text} />
      <Text style={styles.pillText}>{hasNotes ? 'Notes' : 'Add note'}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,18,20,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingTop: 10, gap: 8 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 10 },
  title: { fontFamily: font.black, fontSize: 22, color: colors.text, letterSpacing: -0.5 },
  input: {
    minHeight: 120,
    maxHeight: 220,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.line,
    fontFamily: font.medium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  count: { alignSelf: 'flex-end', fontFamily: font.medium, fontSize: 11.5, color: colors.text3 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.limeSoft },
  linkText: { flex: 1, fontFamily: font.semibold, fontSize: 13.5, color: colors.text, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, paddingVertical: 15, borderRadius: radius.pill, alignItems: 'center' },
  cancel: { backgroundColor: colors.soft },
  cancelText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  save: { backgroundColor: colors.primary },
  saveText: { fontFamily: font.bold, fontSize: 15, color: colors.onPrimary },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.soft },
  pillOn: { backgroundColor: colors.lavenderSoft },
  pillText: { fontFamily: font.bold, fontSize: 12, color: colors.text },
}));
