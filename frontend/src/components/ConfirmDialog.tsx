import { ComponentProps } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel?: string; // leave out for an info-only pop-up with a single button
  cancelLabel?: string;
  icon?: ComponentProps<typeof Feather>['name'];
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
};

// "Are you sure?" pop-up for important actions (finish, undo, delete, log out).
export default function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  icon = 'trash-2',
  tone = 'danger',
  onCancel,
  onConfirm,
}: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={[styles.icon, tone === 'primary' && { backgroundColor: colors.limeSoft }]}>
            <Feather name={icon} size={20} color={tone === 'primary' ? colors.text : colors.danger} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.actions}>
            <Pressable onPress={onCancel} style={[styles.btn, styles.cancel]}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            {confirmLabel && (
              <Pressable onPress={onConfirm} style={[styles.btn, styles.confirm, tone === 'primary' && { backgroundColor: colors.primary }]}>
                <Text style={[styles.confirmText, tone === 'primary' && { color: colors.onPrimary }]}>{confirmLabel}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,18,20,0.5)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: colors.card, borderRadius: radius.xl, padding: 22, alignItems: 'center' },
  icon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontFamily: font.extrabold, fontSize: 18, color: colors.text, textAlign: 'center' },
  body: { fontFamily: font.regular, fontSize: 13.5, color: colors.text2, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  btn: { flex: 1, paddingVertical: 13, borderRadius: radius.pill, alignItems: 'center' },
  cancel: { backgroundColor: colors.soft },
  cancelText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },
  confirm: { backgroundColor: colors.danger },
  confirmText: { fontFamily: font.extrabold, fontSize: 14.5, color: '#fff' },
}));
