import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brand, FlameMascot } from '../components/Decor';
import { sendPasswordReset, signIn, signUp } from '../lib/api';
import { font, makeStyles, radius, useTheme } from '../theme';

type Mode = 'signup' | 'signin';

// Turns Supabase Auth errors into plain-language messages.
function friendly(e: unknown, mode: Mode): string {
  const raw = e instanceof Error ? e.message.replace(/^.*?: /, '') : '';
  const msg = raw.toLowerCase();
  if (msg.includes('rate limit') && msg.includes('email'))
    return mode === 'signup'
      ? 'Too many confirmation emails were sent in the last hour, so we couldn’t send yours. Please try again in about an hour.'
      : 'Too many emails were sent in the last hour. Please try again in about an hour.';
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Wait a few minutes and try again.';
  if (msg.includes('invalid login')) return 'Wrong email or password.';
  if (msg.includes('email not confirmed')) return 'Please confirm your email first — check your inbox for the link.';
  if (msg.includes('already registered')) return 'That email already has an account. Switch to Sign in.';
  return raw || 'Something went wrong. Please try again.';
}

// Welcome + sign up / sign in (Supabase Auth, email and password). "Explore the demo" skips the account.
export default function AuthScreen({ onDemo }: { onDemo: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());
  const validPassword = password.length >= 8;

  const submit = async () => {
    if (!validEmail) return setMessage({ kind: 'error', text: 'Enter a valid email address.' });
    if (!validPassword) return setMessage({ kind: 'error', text: 'Passwords need at least 8 characters.' });
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'signup') {
        const { needsConfirmation } = await signUp(email.trim(), password);
        if (needsConfirmation) {
          setMode('signin');
          setMessage({ kind: 'info', text: 'Check your inbox and tap the confirmation link, then sign in here.' });
        }
      } else {
        await signIn(email.trim(), password);
      }
    } catch (e) {
      setMessage({ kind: 'error', text: friendly(e, mode) });
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!validEmail) return setMessage({ kind: 'error', text: 'Type your email above first.' });
    try {
      await sendPasswordReset(email.trim());
      setMessage({ kind: 'info', text: 'We sent a password reset link to your email.' });
    } catch (e) {
      setMessage({ kind: 'error', text: friendly(e, 'signin') });
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Brand />
          <View style={styles.hero}>
            <FlameMascot size={110} />
            <Text style={styles.title}>Show up.{'\n'}Log it.{'\n'}Keep the streak.</Text>
            <Text style={styles.sub}>Rest days never reset your progress.</Text>
          </View>

          <View style={styles.segment}>
            {(['signup', 'signin'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  setMode(m);
                  setMessage(null);
                }}
                style={[styles.seg, mode === m && styles.segOn]}
              >
                <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === 'signup' ? 'Create account' : 'Sign in'}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.field}>
            <Feather name="mail" size={17} color={colors.text2} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={colors.text3}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Feather name="lock" size={17} color={colors.text2} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
              placeholderTextColor={colors.text3}
              secureTextEntry
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              textContentType={mode === 'signup' ? 'newPassword' : 'password'}
              style={styles.input}
              onSubmitEditing={submit}
            />
          </View>

          {message && (
            <View style={[styles.message, message.kind === 'error' ? styles.messageError : styles.messageInfo]}>
              <Feather name={message.kind === 'error' ? 'alert-circle' : 'mail'} size={15} color={message.kind === 'error' ? colors.danger : colors.text} />
              <Text style={styles.messageText}>{message.text}</Text>
            </View>
          )}

          <Pressable onPress={submit} disabled={busy} style={({ pressed }) => [styles.primary, (pressed || busy) && { opacity: 0.85 }]}>
            {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryText}>{mode === 'signup' ? 'Create account' : 'Sign in'}</Text>}
          </Pressable>

          {mode === 'signin' && (
            <Pressable onPress={forgot} style={styles.linkBtn}>
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>
          )}

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.or}>or</Text>
            <View style={styles.line} />
          </View>
          <Pressable onPress={onDemo} style={({ pressed }) => [styles.demo, pressed && { opacity: 0.8 }]}>
            <Feather name="play-circle" size={17} color={colors.text} />
            <Text style={styles.demoText}>Explore the demo (no account)</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 22, gap: 12, paddingBottom: 32 },
  hero: { alignItems: 'flex-start', marginTop: 18, marginBottom: 12 },
  title: { fontFamily: font.black, fontSize: 42, lineHeight: 44, color: colors.text, letterSpacing: -1.5, marginTop: 6 },
  sub: { fontFamily: font.medium, fontSize: 15, color: colors.text2, marginTop: 10 },
  segment: { flexDirection: 'row', gap: 6, padding: 5, borderRadius: radius.pill, backgroundColor: colors.soft },
  seg: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.lime },
  segText: { fontFamily: font.semibold, fontSize: 14.5, color: colors.text2 },
  segTextOn: { fontFamily: font.bold, color: colors.ink },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: { flex: 1, height: 54, fontFamily: font.medium, fontSize: 15.5, color: colors.text, padding: 0 },
  message: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: radius.md },
  messageError: { backgroundColor: colors.dangerSoft },
  messageInfo: { backgroundColor: colors.limeSoft },
  messageText: { flex: 1, fontFamily: font.medium, fontSize: 13.5, color: colors.text, lineHeight: 19 },
  primary: { height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontFamily: font.bold, fontSize: 16.5, color: colors.onPrimary },
  linkBtn: { alignSelf: 'center', padding: 6 },
  link: { fontFamily: font.semibold, fontSize: 14, color: colors.text2, textDecorationLine: 'underline' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  line: { flex: 1, height: 1, backgroundColor: colors.line },
  or: { fontFamily: font.medium, fontSize: 13, color: colors.text3 },
  demo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  demoText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
}));
