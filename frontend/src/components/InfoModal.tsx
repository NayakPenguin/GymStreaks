import { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { font, makeStyles, radius, useTheme } from '../theme';

// A floating card over a dimmed screen, with a close button. Used for short explanations ("How is this worked
// out?") so the page underneath doesn't jump around. Tapping outside the card closes it too.
export default function InfoModal({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.head}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close">
              <Feather name="x" size={18} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// Paragraph text for InfoModal bodies.
export function InfoText({ children, strong }: { children: ReactNode; strong?: boolean }) {
  const styles = useStyles();
  return <Text style={[styles.text, strong && styles.strong]}>{children}</Text>;
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(10,10,8,0.55)', justifyContent: 'center', padding: 20 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  card: { maxHeight: '80%', width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: colors.card, borderRadius: radius.xl, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 6, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  title: { flex: 1, fontFamily: font.extrabold, fontSize: 19, color: colors.text, letterSpacing: -0.3 },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  body: { gap: 10, paddingBottom: 16 },
  text: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: colors.text2 },
  strong: { fontFamily: font.bold, color: colors.text },
}));
