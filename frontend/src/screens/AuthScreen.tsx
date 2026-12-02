import { ComponentRef, useEffect, useRef, useState } from 'react';
import { KEYBOARD_BEHAVIOR, useBackHandler } from '../lib/useBackHandler';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brand, FlameMascot } from '../components/Decor';
import KeyboardAwareScrollView from '../components/KeyboardAwareScrollView';
import * as api from '../lib/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchAuthSettings } from '../lib/supabase';
import { AuthFlowError } from '../lib/api';
import { font, makeStyles, radius, useTheme } from '../theme';

type Mode = 'signup' | 'signin';
type Step = 'form' | 'verify' | 'reset';
type Message = { kind: 'error' | 'info'; text: string; action?: { label: string; run: () => void } } | null;

const CODE_LENGTH = 6;
const GOOGLE_KEY = 'gymstreaks.googleEnabled';
const RESEND_SECONDS = 30;

// Plain-language versions of Supabase Auth errors.
function friendly(e: unknown): string {
  const raw = e instanceof Error ? e.message.replace(/^.*?: /, '') : '';
  const msg = raw.toLowerCase();
  if (msg.includes('rate limit') && msg.includes('email')) return 'We’ve sent too many emails in the last hour. Please try again a bit later.';
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Wait a minute and try again.';
  if (msg.includes('invalid login')) return 'Wrong email or password.';
  if (msg.includes('expired') || msg.includes('invalid') && msg.includes('token')) return 'That code is wrong or has expired. Check the latest email or send a new code.';
  if (msg.includes('same') && msg.includes('password')) return 'Choose a password you haven’t used before.';
  if (msg.includes('weak') || msg.includes('at least')) return 'That password is too weak. Use at least 8 characters.';
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) return 'Google sign-in isn’t switched on yet. Use email for now.';
  if (msg.includes('network') || msg.includes('fetch')) return 'Can’t reach GymStreaks. Check your internet connection and try again.';
  return raw || 'Something went wrong. Please try again.';
}

type Props = {
  onDemo: () => void;
  onDeveloperDemo: () => void;
  // Keeps this screen up after the reset code signs the user in, until the new password is saved.
  onHold: (hold: boolean) => void;
};

// Welcome + create account / sign in. Email sign-up is confirmed with a 6-digit code sent by email.
export default function AuthScreen({ onDemo, onDeveloperDemo, onHold }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [mode, setMode] = useState<Mode>('signup');
  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState<null | 'submit' | 'google' | 'resend' | 'verify'>(null);
  const [message, setMessage] = useState<Message>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [resetVerified, setResetVerified] = useState(false);
  const lock = useRef(false); // stops double taps between the press and the re-render
  // Show "Continue with Google" straight away (it's enabled on the project); the settings check only hides it if
  // Google gets switched off, and the last answer is remembered so the next launch is right from the first frame.
  const [googleOn, setGoogleOn] = useState(true);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(GOOGLE_KEY).then((v) => alive && v === 'off' && setGoogleOn(false));
    fetchAuthSettings().then((s) => {
      if (!alive || !s) return;
      setGoogleOn(s.google);
      AsyncStorage.setItem(GOOGLE_KEY, s.google ? 'on' : 'off').catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (step === 'form') return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [step]);

  const cleanEmail = email.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail);
  const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const goVerify = (info: string | null, wait = RESEND_SECONDS) => {
    setCode('');
    setResendAt(Date.now() + wait * 1000);
    setNow(Date.now());
    setStep('verify');
    setMessage(info ? { kind: 'info', text: info } : null);
  };

  const submit = () => {
    if (cleanEmail === 'admin' && password === 'admin') { onHold(false); onDeveloperDemo(); return; }
    if (!validEmail) return setMessage({ kind: 'error', text: 'Enter a valid email address.' });
    if (password.length < 8) return setMessage({ kind: 'error', text: 'Passwords need at least 8 characters.' });
    setMessage(null);
    return run('submit', async () => {
      try {
        if (mode === 'signup') {
          const { signedIn } = await api.signUp(cleanEmail, password);
          if (!signedIn) goVerify(null);
        } else {
          await api.signIn(cleanEmail, password);
        }
      } catch (e) {
        if (e instanceof AuthFlowError && e.kind === 'exists') {
          setMessage({
            kind: 'error',
            text: 'That email already has an account.',
            action: { label: 'Sign in instead', run: () => switchMode('signin') },
          });
        } else if (e instanceof AuthFlowError && e.kind === 'cooldown') {
          goVerify(`We already sent a code to ${cleanEmail}. Check your inbox.`, e.waitSeconds);
        } else if (e instanceof AuthFlowError && e.kind === 'unconfirmed') {
          try {
            await api.resendSignupCode(cleanEmail);
            goVerify(`Your email isn’t confirmed yet. We sent a new code to ${cleanEmail}.`);
          } catch (err) {
            goVerify(`Your email isn’t confirmed yet. Enter the code we sent to ${cleanEmail}.`, err instanceof AuthFlowError ? err.waitSeconds : RESEND_SECONDS);
          }
        } else {
          setMessage({ kind: 'error', text: friendly(e) });
        }
      }
    });
  };

  const verify = (value: string) =>
    run('verify', async () => {
      try {
        await api.verifySignupCode(cleanEmail, value);
        // Signed in: the app takes over from here.
      } catch (e) {
        setCode('');
        setMessage({ kind: 'error', text: friendly(e) });
      }
    });

  const resend = () =>
    run('resend', async () => {
      try {
        if (step === 'reset') await api.sendPasswordResetCode(cleanEmail);
        else await api.resendSignupCode(cleanEmail);
        setResendAt(Date.now() + RESEND_SECONDS * 1000);
        setCode('');
        setMessage({ kind: 'info', text: `New code sent to ${cleanEmail}.` });
      } catch (e) {
        if (e instanceof AuthFlowError && e.kind === 'cooldown') setResendAt(Date.now() + e.waitSeconds * 1000);
        else setMessage({ kind: 'error', text: friendly(e) });
      }
    });

  const forgot = () => {
    if (!validEmail) return setMessage({ kind: 'error', text: 'Type your email above first, then tap “Forgot password?”.' });
    return run('submit', async () => {
      try {
        await api.sendPasswordResetCode(cleanEmail);
        setResetVerified(false);
        setCode('');
        setNewPassword('');
        setResendAt(Date.now() + RESEND_SECONDS * 1000);
        setStep('reset');
        setMessage({ kind: 'info', text: `If ${cleanEmail} has an account, we sent it a ${CODE_LENGTH}-digit code.` });
      } catch (e) {
        if (e instanceof AuthFlowError && e.kind === 'cooldown') {
          setResendAt(Date.now() + e.waitSeconds * 1000);
          setStep('reset');
          setMessage({ kind: 'info', text: `We already sent a code to ${cleanEmail}. Check your inbox.` });
        } else setMessage({ kind: 'error', text: friendly(e) });
      }
    });
  };

  const saveNewPassword = () => {
    if (code.length !== CODE_LENGTH && !resetVerified) return setMessage({ kind: 'error', text: `Enter the ${CODE_LENGTH}-digit code from the email.` });
    if (newPassword.length < 8) return setMessage({ kind: 'error', text: 'New passwords need at least 8 characters.' });
    setMessage(null);
    let verified = resetVerified;
    return run('verify', async () => {
      onHold(true);
      try {
        if (!verified) {
          await api.verifyResetCode(cleanEmail, code);
          verified = true;
          setResetVerified(true);
        }
        await api.updatePassword(newPassword);
        onHold(false); // signed in with the new password
      } catch (e) {
        if (!verified) {
          onHold(false);
          setCode('');
        }
        setMessage({ kind: 'error', text: friendly(e) });
      }
    });
  };

  const google = () =>
    run('google', async () => {
      setMessage(null);
      try {
        const done = await api.signInWithGoogle();
        if (!done) setMessage({ kind: 'info', text: 'Google sign-in was cancelled.' });
      } catch (e) {
        console.warn('[google] failed:', e instanceof Error ? e.message : e);
        setMessage({ kind: 'error', text: friendly(e) });
      }
    });

  const switchMode = (m: Mode) => {
    setMode(m);
    setMessage(null);
  };

  const backToForm = () => {
    if (busy) return;
    setStep('form');
    setCode('');
    setMessage(null);
  };

  const disabled = !!busy;
  useBackHandler(() => {
    if (step === 'form' || busy || resetVerified) return false;
    backToForm();
    return true;
  });

  // ---------- Enter the code (sign-up) ----------
  if (step === 'verify' || step === 'reset') {
    const isReset = step === 'reset';
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
          <KeyboardAwareScrollView contentContainerStyle={styles.content}>
            <Pressable onPress={backToForm} disabled={disabled || resetVerified} style={styles.back} accessibilityLabel="Back">
              <Feather name="arrow-left" size={18} color={colors.text} />
            </Pressable>
            <View style={styles.mailIcon}>
              <Feather name={isReset ? 'lock' : 'mail'} size={26} color={colors.ink} />
            </View>
            <Text style={styles.stepTitle}>{isReset ? 'Reset your password' : 'Check your email'}</Text>
            <Text style={styles.stepSub}>
              Enter the {CODE_LENGTH}-digit code we sent to <Text style={styles.bold}>{cleanEmail}</Text>.
            </Text>

            {!resetVerified && (
              <CodeInput
                value={code}
                onChange={(v) => {
                  setCode(v);
                  if (message?.kind === 'error') setMessage(null);
                  if (!isReset && v.length === CODE_LENGTH) verify(v);
                }}
                disabled={disabled}
              />
            )}

            {isReset && (
              <PasswordField value={newPassword} onChange={setNewPassword} placeholder="New password (8+ characters)" show={showPassword} onToggle={() => setShowPassword(!showPassword)} newPassword onSubmit={saveNewPassword} />
            )}

            {message && <MessageBox message={message} />}

            {isReset ? (
              <PrimaryButton label="Save new password" busy={busy === 'verify'} disabled={disabled} onPress={saveNewPassword} />
            ) : (
              busy === 'verify' && (
                <View style={styles.verifying}>
                  <ActivityIndicator color={colors.text2} />
                  <Text style={styles.verifyingText}>Checking your code…</Text>
                </View>
              )
            )}

            {!resetVerified && (
              <View style={styles.resendRow}>
                {resendIn > 0 ? (
                  <Text style={styles.resendWait}>Didn’t get it? You can resend in {resendIn}s</Text>
                ) : (
                  <Pressable onPress={resend} disabled={disabled} hitSlop={8}>
                    {busy === 'resend' ? <ActivityIndicator color={colors.text2} /> : <Text style={styles.link}>Resend code</Text>}
                  </Pressable>
                )}
              </View>
            )}

            <Text style={styles.help}>
              Not in your inbox? Check spam or promotions. Wrong email?{' '}
              <Text style={styles.linkInline} onPress={backToForm}>
                Change it
              </Text>
            </Text>
          </KeyboardAwareScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ---------- Sign up / sign in ----------
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <KeyboardAwareScrollView contentContainerStyle={styles.content}>
          <Brand />
          <View style={styles.hero}>
            <FlameMascot size={100} />
            <Text style={styles.title}>Show up.{'\n'}Log it.{'\n'}Keep the streak.</Text>
            <Text style={styles.sub}>Rest days never reset your progress.</Text>
          </View>

          {googleOn && (
          <>
          <Pressable onPress={google} disabled={disabled} style={({ pressed }) => [styles.google, (pressed || disabled) && { opacity: 0.7 }]}>
            {busy === 'google' ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <>
                <MaterialCommunityIcons name="google" size={20} color={colors.text} />
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </Pressable>

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.or}>or use email</Text>
            <View style={styles.line} />
          </View>
          </>
          )}

          <View style={styles.segment}>
            {(['signup', 'signin'] as const).map((m) => (
              <Pressable key={m} onPress={() => switchMode(m)} disabled={disabled} style={[styles.seg, mode === m && styles.segOn]}>
                <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === 'signup' ? 'Create account' : 'Sign in'}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.field}>
            <Feather name="mail" size={17} color={colors.text2} />
            <TextInput
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (message?.kind === 'error') setMessage(null);
              }}
              placeholder="Email"
              placeholderTextColor={colors.text3}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              editable={!disabled}
              style={styles.input}
            />
          </View>
          <PasswordField
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (message?.kind === 'error') setMessage(null);
            }}
            placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
            show={showPassword}
            onToggle={() => setShowPassword(!showPassword)}
            newPassword={mode === 'signup'}
            onSubmit={submit}
            editable={!disabled}
          />

          {message && <MessageBox message={message} />}

          <PrimaryButton label={mode === 'signup' ? 'Create account' : 'Sign in'} busy={busy === 'submit'} disabled={disabled} onPress={submit} />

          {mode === 'signin' && (
            <Pressable onPress={forgot} disabled={disabled} style={styles.linkBtn}>
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>
          )}

          <Pressable onPress={onDemo} disabled={disabled} style={({ pressed }) => [styles.demo, pressed && { opacity: 0.8 }]}>
            <Feather name="play-circle" size={17} color={colors.text} />
            <Text style={styles.demoText}>Explore the demo (no account)</Text>
          </Pressable>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Six boxes backed by one hidden input, so typing, deleting and pasting a code all work.
function CodeInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const styles = useStyles();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={styles.codeRow} accessibilityLabel="Enter the code">
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <View key={i} style={[styles.codeBox, i === value.length && styles.codeBoxActive, !!value[i] && styles.codeBoxFilled]}>
          <Text style={styles.codeDigit}>{value[i] ?? ''}</Text>
        </View>
      ))}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, '').slice(0, CODE_LENGTH))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus
        editable={!disabled}
        style={styles.codeHidden}
        caretHidden
      />
    </Pressable>
  );
}

function PasswordField(props: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  show: boolean;
  onToggle: () => void;
  newPassword?: boolean;
  onSubmit: () => void;
  editable?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <Feather name="lock" size={17} color={colors.text2} />
      <TextInput
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={colors.text3}
        secureTextEntry={!props.show}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={props.newPassword ? 'new-password' : 'current-password'}
        textContentType={props.newPassword ? 'newPassword' : 'password'}
        editable={props.editable ?? true}
        style={styles.input}
        onSubmitEditing={props.onSubmit}
      />
      <Pressable onPress={props.onToggle} hitSlop={10} accessibilityLabel={props.show ? 'Hide password' : 'Show password'}>
        <Feather name={props.show ? 'eye-off' : 'eye'} size={17} color={colors.text2} />
      </Pressable>
    </View>
  );
}

function MessageBox({ message }: { message: NonNullable<Message> }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.message, message.kind === 'error' ? styles.messageError : styles.messageInfo]}>
      <Feather name={message.kind === 'error' ? 'alert-circle' : 'info'} size={15} color={message.kind === 'error' ? colors.danger : colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={styles.messageText}>{message.text}</Text>
        {message.action && (
          <Text style={styles.messageAction} onPress={message.action.run}>
            {message.action.label} →
          </Text>
        )}
      </View>
    </View>
  );
}

function PrimaryButton({ label, busy, disabled, onPress }: { label: string; busy: boolean; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.primary, (pressed || disabled) && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 22, gap: 12, paddingBottom: 32 },
  hero: { alignItems: 'flex-start', marginTop: 14, marginBottom: 8 },
  title: { fontFamily: font.black, fontSize: 40, lineHeight: 42, color: colors.text, letterSpacing: -1.5, marginTop: 6 },
  sub: { fontFamily: font.medium, fontSize: 15, color: colors.text2, marginTop: 10 },
  google: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  googleText: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  segment: { flexDirection: 'row', gap: 6, padding: 5, borderRadius: radius.pill, backgroundColor: colors.soft },
  seg: { flex: 1, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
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
  messageText: { fontFamily: font.medium, fontSize: 13.5, color: colors.text, lineHeight: 19 },
  messageAction: { fontFamily: font.bold, fontSize: 13.5, color: colors.text, marginTop: 4, textDecorationLine: 'underline' },
  primary: { height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontFamily: font.bold, fontSize: 16.5, color: colors.onPrimary },
  linkBtn: { alignSelf: 'center', padding: 6 },
  link: { fontFamily: font.semibold, fontSize: 14, color: colors.text2, textDecorationLine: 'underline' },
  linkInline: { fontFamily: font.semibold, color: colors.text, textDecorationLine: 'underline' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  line: { flex: 1, height: 1, backgroundColor: colors.line },
  or: { fontFamily: font.medium, fontSize: 13, color: colors.text3 },
  demo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, marginTop: 6 },
  demoText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text2 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  mailIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  stepTitle: { fontFamily: font.black, fontSize: 32, color: colors.text, letterSpacing: -1, marginTop: 6 },
  stepSub: { fontFamily: font.regular, fontSize: 15, color: colors.text2, lineHeight: 21 },
  bold: { fontFamily: font.bold, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 4 },
  codeBox: { flex: 1, height: 58, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  codeBoxActive: { borderColor: colors.text },
  codeBoxFilled: { borderColor: colors.text2 },
  codeDigit: { fontFamily: font.black, fontSize: 24, color: colors.text },
  codeHidden: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent' },
  verifying: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  verifyingText: { fontFamily: font.medium, fontSize: 14, color: colors.text2 },
  resendRow: { alignItems: 'center', paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
  resendWait: { fontFamily: font.medium, fontSize: 13.5, color: colors.text3 },
  help: { fontFamily: font.regular, fontSize: 13, color: colors.text2, textAlign: 'center', lineHeight: 19 },
}));
