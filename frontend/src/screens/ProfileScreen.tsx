import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
// MaterialCommunityIcons is used by the hidden member badge below.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import BodySheet from '../components/BodySheet';
import { Avatar, Brand, DumbbellMark } from '../components/Decor';
import ConfirmDialog from '../components/ConfirmDialog';
import NameSheet from '../components/NameSheet';
import OptionSheet from '../components/OptionSheet';
import { getExercise } from '../data';
import { Profile, Session, Visibility } from '../progress';
import { formatHeight, formatWeight } from '../lib/units';
import { font, makeStyles, radius, ThemeMode, useTheme } from '../theme';

type Props = {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  workoutDays: number;
  since: string;
  planCount: number;
  sessions: Session[];
  onOpenWorkouts: () => void;
  email?: string; // signed-in account (none in the demo)
  onLogOut: () => void;
  onDeleteAccount?: () => void; // signed-in accounts only
};

type Sheet = 'visibility' | 'units' | 'appearance' | null;

export default function ProfileScreen({ profile, onProfileChange, workoutDays, since, planCount, sessions, onOpenWorkouts, email, onLogOut, onDeleteAccount }: Props) {
  const { colors, card, mode, setMode, scheme } = useTheme();
  const styles = useStyles();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [bodyOpen, setBodyOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [confirm, setConfirm] = useState<'logout' | 'delete' | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  const shareProfile = async () => {
    try {
      await Share.share({
        message: `${profile.name} on GymStreaks — ${workoutDays} days trained since ${since}. ${profile.tagline}. 🔥`,
      });
    } catch {
      flash('Sharing isn’t available here — try it in the phone app.');
    }
  };

  // Full history as CSV, sent through the share sheet (save to Files, email it, etc.).
  const exportData = async () => {
    const rows = ['date,workout,exercise,set,type,kg,reps'];
    for (const s of [...sessions].reverse())
      for (const e of s.exercises) e.sets.forEach((x, i) => rows.push([s.date, s.name, getExercise(e.exId).name, i + 1, x.type, x.kg, x.reps].join(',')));
    try {
      await Share.share({ message: rows.join('\n'), title: 'GymStreaks workout history (CSV)' });
    } catch {
      flash('Export works through the share sheet in the phone app.');
    }
  };

  const soon = (what: string) => () => flash(`${what} is coming soon.`);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Brand size={15} />
        <View style={styles.titleRow}>
          <Text style={styles.title}>Profile</Text>
          <Pressable onPress={shareProfile} style={styles.shareBtn}>
            <Feather name="share-2" size={16} color={colors.text} />
            <Text style={styles.shareText}>Share</Text>
          </Pressable>
        </View>

        {/* Profile card */}
        <View style={[card, styles.hero]}>
          <View style={styles.heroTop}>
            <Avatar size={92} />
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {profile.name}
                </Text>
                <Pressable onPress={() => setNameOpen(true)} hitSlop={10} accessibilityLabel="Edit name">
                  <Feather name="edit-2" size={16} color={colors.text2} />
                </Pressable>
              </View>
              <Text style={styles.handle} numberOfLines={1}>
                {email ?? `@${profile.handle}`}
                {/* Hidden for now (change request 30 Nov, #6): tagline after the email. */}
                {/* · {profile.tagline} */}
              </Text>
              {/* Hidden for now (change request 30 Nov, #6): member badge.
              <View style={styles.badge}>
                <MaterialCommunityIcons name="crown-outline" size={14} color={colors.ink} />
                <Text style={styles.badgeText}>GymStreaks V1 Member</Text>
              </View>
              */}
            </View>
          </View>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Feather name="calendar" size={20} color={colors.text} />
              <View>
                <Text style={styles.heroStatLabel}>Fitness Start Date</Text>
                <Text style={styles.heroStatValue}>{since}</Text>
              </View>
            </View>
            <View style={styles.vline} />
            <View style={styles.heroStat}>
              <Feather name="bar-chart-2" size={20} color={colors.text} />
              <View>
                <Text style={styles.heroStatLabel}>Days Trained</Text>
                <View style={styles.daysPill}>
                  <Text style={styles.daysText}>{workoutDays} {workoutDays === 1 ? 'day' : 'days'}</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Body measurements */}
        <View style={styles.sectionHead}>
          <Text style={styles.section}>Body Measurements</Text>
          <Pressable onPress={() => setBodyOpen(true)} style={styles.editBtn}>
            <Feather name="edit-2" size={13} color={colors.text} />
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>
        <View style={[card, styles.body]}>
          <Measure icon="briefcase" label="Weight" value={formatWeight(profile.weight, profile.weightUnit)} />
          <View style={styles.vline} />
          <Measure icon="maximize-2" label="Height" value={formatHeight(profile.height, profile.heightUnit)} />
          <View style={styles.vline} />
          <Measure icon="user" label="Gender" value={profile.gender} />
          <View style={styles.vline} />
          <Measure icon="gift" label="Age" value={`${profile.age} yrs`} />
        </View>

        {/* Hidden for now (change request 30 Nov, #6). The setting itself is kept.
        <View style={[card, styles.visibility]}>
          <Feather name="lock" size={20} color={colors.text} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Profile Visibility</Text>
            <Text style={styles.rowSub}>Who can see your fitness profile and progress</Text>
          </View>
          <Pressable onPress={() => setSheet('visibility')} style={styles.visPill}>
            <Text style={styles.visText}>{profile.visibility}</Text>
            <Feather name="chevron-down" size={15} color={colors.ink} />
          </Pressable>
        </View>
        */}

        {/* Training & Preferences */}
        <Text style={styles.section}>Training & Preferences</Text>
        <View style={[card, styles.list]}>
          <Row icon={<DumbbellMark size={22} />} title="Workout Plans" value={`${planCount} plans`} onPress={onOpenWorkouts} />
          <Row icon={<Feather name="sliders" size={18} color={colors.text} />} title="Measurement Units" value={profile.weightUnit === 'lb' ? 'Pounds, feet' : 'Kilograms, cm'} onPress={() => setSheet('units')} />
          {/* Hidden for now (change request 30 Nov, #6):
          <Row icon={<Feather name="bell" size={18} color={colors.text} />} title="Workout Reminders" value="6:30 PM" onPress={soon('Reminders')} />
          */}
          <Row
            icon={<Feather name={scheme === 'dark' ? 'moon' : 'sun'} size={18} color={colors.text} />}
            title="Appearance"
            value={mode === 'system' ? `System (${scheme})` : mode === 'dark' ? 'Dark' : 'Light'}
            onPress={() => setSheet('appearance')}
            last
          />
        </View>

        {/* Data & Sharing */}
        <Text style={styles.section}>Data & Sharing</Text>
        <View style={[card, styles.list]}>
          <Row icon={<Feather name="download" size={18} color={colors.text} />} title="Export Workout Data" sub="Your full history as a CSV file" onPress={exportData} />
          <Row icon={<Feather name="share-2" size={18} color={colors.text} />} title="Share Fitness Profile" sub="A summary of your training and streak" onPress={shareProfile} last />
        </View>

        {/* Support & Legal */}
        <Text style={styles.section}>Support & Legal</Text>
        <View style={[card, styles.list]}>
          <Row icon={<Feather name="message-square" size={18} color={colors.text} />} title="Feedback & Feature Requests" sub="Suggest improvements or report an issue" onPress={soon('Feedback')} />
          <Row icon={<Feather name="help-circle" size={18} color={colors.text} />} title="Help & Support" sub="Guides, troubleshooting and FAQs" onPress={soon('Help & Support')} />
          <Row icon={<Feather name="shield" size={18} color={colors.text} />} title="Privacy & Terms" sub="Data ownership, privacy policy and terms of use" onPress={soon('Privacy & Terms')} last />
        </View>

        <View style={styles.accountRow}>
          <Pressable onPress={() => setConfirm('logout')} style={[styles.accountBtn, styles.logout]}>
            <Feather name="log-out" size={17} color={colors.text} />
            <Text style={styles.logoutText}>{email ? 'Log Out' : 'Exit demo'}</Text>
          </Pressable>
          <Pressable onPress={() => (onDeleteAccount ? setConfirm('delete') : flash('The demo has no account to delete.'))} style={[styles.accountBtn, styles.delete]}>
            <Feather name="trash-2" size={17} color={colors.danger} />
            <Text style={styles.deleteText}>Delete Account</Text>
          </Pressable>
        </View>
      </ScrollView>

      {nameOpen && (
        <NameSheet
          name={profile.name}
          onClose={() => setNameOpen(false)}
          onSave={(name) => {
            setNameOpen(false);
            onProfileChange({ ...profile, name });
            flash('Name updated');
          }}
        />
      )}
      <ConfirmDialog
        visible={confirm === 'logout'}
        icon="log-out"
        title={email ? 'Log out?' : 'Exit the demo?'}
        body={email ? `You can sign back in any time as ${email}.` : 'The demo data you added will be cleared.'}
        confirmLabel={email ? 'Log Out' : 'Exit demo'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onLogOut();
        }}
      />
      <ConfirmDialog
        visible={confirm === 'delete'}
        title="Delete your account?"
        body="This permanently deletes your account, workouts and history. It can’t be undone."
        confirmLabel="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          onDeleteAccount?.();
        }}
      />

      <OptionSheet<Visibility>
        visible={sheet === 'visibility'}
        kicker="PROFILE VISIBILITY"
        title="Who can see your profile?"
        selected={profile.visibility}
        options={[
          { value: 'Private', label: 'Private', hint: 'Only you', icon: 'lock' },
          { value: 'Friends', label: 'Friends', hint: 'People you follow back', icon: 'users' },
          { value: 'Public', label: 'Public', hint: 'Anyone with your link', icon: 'globe' },
        ]}
        onSelect={(v) => {
          onProfileChange({ ...profile, visibility: v });
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <OptionSheet<'metric' | 'imperial'>
        visible={sheet === 'units'}
        kicker="MEASUREMENT UNITS"
        title="Bodyweight & height"
        selected={profile.weightUnit === 'lb' ? 'imperial' : 'metric'}
        options={[
          { value: 'metric', label: 'Kilograms & centimetres', hint: 'e.g. 70 kg · 175 cm', icon: 'globe' },
          { value: 'imperial', label: 'Pounds & feet', hint: 'e.g. 154 lb · 5′ 9″', icon: 'flag' },
        ]}
        onSelect={(v) => {
          onProfileChange({ ...profile, weightUnit: v === 'imperial' ? 'lb' : 'kg', heightUnit: v === 'imperial' ? 'ft' : 'cm' });
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <OptionSheet<ThemeMode>
        visible={sheet === 'appearance'}
        kicker="APPEARANCE"
        title="Theme"
        selected={mode}
        options={[
          { value: 'system', label: 'System', hint: `Follow your phone (currently ${scheme})`, icon: 'smartphone' },
          { value: 'light', label: 'Light', icon: 'sun' },
          { value: 'dark', label: 'Dark', icon: 'moon' },
        ]}
        onSelect={(m) => {
          setMode(m);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      {bodyOpen && (
        <BodySheet
          profile={profile}
          onClose={() => setBodyOpen(false)}
          onSave={(p) => {
            onProfileChange(p);
            setBodyOpen(false);
          }}
        />
      )}
      {!!toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

function Measure({ icon, label, value }: { icon: keyof typeof Feather.glyphMap; label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.measure}>
      <View style={styles.measureHead}>
        <Feather name={icon} size={14} color={colors.text2} />
        <Text style={styles.measureLabel}>{label}</Text>
      </View>
      <Text style={styles.measureValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function Row({ icon, title, sub, value, onPress, last }: { icon: React.ReactNode; title: string; sub?: string; value?: string; onPress: () => void; last?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && { opacity: 0.7 }]}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {!!value && <Text style={styles.rowValue}>{value}</Text>}
      <Feather name="chevron-right" size={18} color={colors.text3} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.black, fontSize: 36, color: colors.text, letterSpacing: -1 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  shareText: { fontFamily: font.bold, fontSize: 14.5, color: colors.text },

  hero: { padding: 14, gap: 14, backgroundColor: colors.limeSoft, borderColor: colors.limeBorder },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: font.black, fontSize: 26, color: colors.text, letterSpacing: -0.6, flexShrink: 1 },
  handle: { fontFamily: font.medium, fontSize: 13, color: colors.text2, marginTop: 2 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.lime,
  },
  badgeText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  heroStats: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  heroStat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroStatLabel: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  heroStatValue: { fontFamily: font.extrabold, fontSize: 16, color: colors.text, marginTop: 2 },
  daysPill: { alignSelf: 'flex-start', marginTop: 3, paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.lime },
  daysText: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink },
  vline: { width: 1, alignSelf: 'stretch', backgroundColor: colors.line, marginHorizontal: 8 },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  section: { fontFamily: font.extrabold, fontSize: 20, color: colors.text, letterSpacing: -0.4, marginTop: 4 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  editText: { fontFamily: font.bold, fontSize: 13.5, color: colors.text },

  body: { flexDirection: 'row', padding: 12 },
  measure: { flex: 1, gap: 4 },
  measureHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  measureLabel: { fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  measureValue: { fontFamily: font.extrabold, fontSize: 17, color: colors.text },

  visibility: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  visPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.lime },
  visText: { fontFamily: font.bold, fontSize: 13.5, color: colors.ink },

  list: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.soft },
  rowIcon: { width: 28, alignItems: 'center' },
  rowTitle: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: font.regular, fontSize: 12.5, color: colors.text2, marginTop: 1 },
  rowValue: { fontFamily: font.medium, fontSize: 13, color: colors.text2 },

  accountRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  accountBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, borderRadius: radius.pill, borderWidth: 1 },
  logout: { backgroundColor: colors.card, borderColor: colors.line },
  logoutText: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  delete: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft },
  deleteText: { fontFamily: font.bold, fontSize: 15, color: colors.danger },

  toast: { position: 'absolute', left: 24, right: 24, bottom: 16, backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16 },
  toastText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.onPrimary, textAlign: 'center' },
}));
