import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import BodySheet from '../components/BodySheet';
import { Brand, DumbbellMark } from '../components/Decor';
import ExerciseInfoSheet from '../components/ExerciseInfoSheet';
import ExerciseThumb from '../components/ExerciseThumb';
import ExerciseSearchControls, { matchesExerciseSearch } from '../components/ExerciseSearchControls';
import LineChart from '../components/LineChart';
import InteractiveStrengthChart from '../components/InteractiveStrengthChart';
import { formatKg, getExercise, Muscle } from '../data';
import {
  dayLabel,
  e1rm,
  exerciseHistory,
  progressExercises,
  longLabel,
  Profile,
  Session,
  sessionVolume,
  setsSummary,
  shortLabel,
} from '../progress';
import { toBackendId } from '../lib/catalog';
import { useBackHandler } from '../lib/useBackHandler';
import { exportProgress } from '../exports/exportActions';
import { benchmarks, calculateOverallScore, formatScore, GROUP_LABELS, GROUPS, StrengthOverview } from '../strength';
import { formatHeight, formatWeight } from '../lib/units';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { sessions: Session[]; profile: Profile; strength: StrengthOverview | null; onProfileChange: (p: Profile) => void };

export default function ProgressScreen({ sessions, profile, strength, onProfileChange }: Props) {
  const [view, setView] = useState<'daily' | 'exercise'>('daily');
  const [selected, setSelected] = useState<string | null>(null);
  const [bodyOpen, setBodyOpen] = useState(false);
  useBackHandler(() => {
    if (!selected) return false;
    setSelected(null);
    return true;
  });

  if (selected) return <ExerciseDetail exId={selected} sessions={sessions} strength={strength} onBack={() => setSelected(null)} />;

  return (
    <>
      <ProgressHome sessions={sessions} profile={profile} strength={strength} view={view} setView={setView} onOpen={setSelected} onEditBody={() => setBodyOpen(true)} />
      {bodyOpen && (
        <BodySheet
          profile={profile}
          bodyOnly
          onClose={() => setBodyOpen(false)}
          onSave={(p) => {
            onProfileChange(p);
            setBodyOpen(false);
          }}
        />
      )}
    </>
  );
}

function ProgressHome(props: {
  sessions: Session[];
  profile: Profile;
  strength: StrengthOverview | null;
  view: 'daily' | 'exercise';
  setView: (v: 'daily' | 'exercise') => void;
  onOpen: (exId: string) => void;
  onEditBody: () => void;
}) {
  const { sessions, profile, strength, view, setView, onOpen, onEditBody } = props;
  const { colors, card, kicker } = useTheme();
  const styles = useStyles();
  const [showInfo, setShowInfo] = useState(false);
  const [limit, setLimit] = useState(8);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [selectedScoreDate, setSelectedScoreDate] = useState<string | null>(null);

  const overall = strength?.overall ?? null;
  const total = overall?.score ?? null;
  const measured = overall ? Math.round(overall.coveragePct / 25) : 0;
  const missing = GROUPS.filter((g) => overall?.categoryScores[g] == null).map((g) => GROUP_LABELS[g]);
  const series = (strength?.history ?? []).filter((h): h is typeof h & { score: number } => h.score !== null);
  const selectedPoint = series.find((point) => point.date === selectedScoreDate);
  const historicalGroups = useMemo(() => {
    if (!selectedPoint || !strength) return overall?.categoryScores;
    const byExercise = new Map<string, number[]>();
    for (const session of [...sessions].filter(s => s.date <= selectedPoint.date).sort((a,b) => a.date.localeCompare(b.date))) {
      for (const [id, score] of Object.entries(strength.sessionScores[session.id] ?? {})) {
        byExercise.set(id, [...(byExercise.get(id) ?? []), score].slice(-3));
      }
    }
    const scores = [...byExercise].filter(([id]) => benchmarks.has(id)).map(([exerciseId, values]) => {
      const sorted = [...values].sort((a,b) => a-b);
      const mid = Math.floor(sorted.length / 2);
      return { exerciseId, metric: benchmarks.get(exerciseId)!.metric, baseScore: 0, estimated1RM: null, normalizedPerformance: 0, qualifyingSets: 0, setMultiplier: 1, score: sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2, defaultFields: [] };
    });
    return calculateOverallScore(scores as Parameters<typeof calculateOverallScore>[0], benchmarks, {allowExperimental:true}).categoryScores;
  }, [selectedPoint, strength, sessions, overall]);
  const shown = total !== null ? selectedPoint?.score ?? total : null;
  const gain = series.length > 1 && shown !== null ? Math.round(shown - series[0].score) : null;
  const exerciseScore = useMemo(() => new Map((strength?.exercises ?? []).map((e) => [e.exerciseId, e])), [strength]);
  const exercises = useMemo(() => progressExercises(sessions), [sessions]);

  const filteredExercises = exercises.filter((id) => matchesExerciseSearch(getExercise(id), search, muscle));
  const downloadReport = async () => {
    if (exporting) return;
    setExporting(true); setExportError('');
    try { await exportProgress(profile, sessions, strength); } catch (error) { setExportError(error instanceof Error ? error.message : 'Could not download the PDF.'); } finally { setExporting(false); }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <View style={styles.titleRow}>
        <Text style={styles.title}>Progress</Text>
        <Pressable onPress={downloadReport} disabled={exporting} style={styles.circleBtn} accessibilityRole="button" accessibilityLabel="Download progress PDF">
          {exporting ? <ActivityIndicator size="small" color={colors.text} /> : <Feather name="download" size={18} color={colors.text} />}
        </Pressable>
      </View>

      {!!exportError && <Text style={styles.exportError} accessibilityRole="alert">{exportError}</Text>}
      {/* Strength score (Strength Engine V1, 1,000-point scale) */}
      <View style={[card, styles.scoreCard]}>
        <View style={styles.scoreHead}>
          <Pressable onPress={() => setShowInfo((v) => !v)} style={styles.scoreLabelRow} hitSlop={6}>
            <Text style={styles.scoreLabel}>Strength Score</Text>
            {overall?.experimental !== false && (
              <View style={styles.previewChip}>
                <Text style={styles.previewText}>PREVIEW</Text>
              </View>
            )}
            <Feather name="info" size={15} color={colors.text2} />
          </Pressable>
          {gain !== null && (
            <View style={{ alignItems: 'flex-end' }}>
              <View style={styles.gainChip}>
                <Feather name={gain >= 0 ? 'trending-up' : 'trending-down'} size={13} color={colors.ink} />
                <Text style={styles.gainText}>
                  {gain >= 0 ? '+' : ''}
                  {gain} pts
                </Text>
              </View>
              <Text style={styles.gainSub}>since your first score</Text>
            </View>
          )}
        </View>
        <View style={styles.scoreRow} accessibilityLiveRegion="polite">
          <Text style={styles.score}>{shown !== null ? Math.round(shown) : '—'}</Text>
          <Text style={styles.scoreOf}>/1000</Text>
          {total === null && measured > 0 && (
            <View style={styles.partialChip}>
              <Text style={styles.partialText}>PARTIAL · {measured} OF 4</Text>
            </View>
          )}
        </View>
        {total === null && (
          <Text style={styles.unlock}>
            {measured > 0
              ? `Train ${missing.join(", ")} and log at least one scored exercise in each missing group to unlock your strength graph.`
              : 'Train Chest, Back, Arms, and Legs. Log at least one scored exercise in each group to unlock your strength graph.'}
          </Text>
        )}
        {showInfo && (
          <Text style={styles.info}>
            Each lift gets a score (about 50 = typical trained lifter, 100+ = elite) from your best set, adjusted for bodyweight. Your
            overall score equally weights Chest, Back, Arms, and Legs on a nominal 1,000-point scale. Arms includes both shoulder and arm exercises. Each exercise counts toward one primary group. Completed working sets of 1–10 reps with a supported load can unlock a group; warm-ups and unweighted rep-only exercises do not. Current scores use the median of your last three
            sessions. Benchmarks are experimental, so treat this as a preview.
          </Text>
        )}
        {total !== null && series.length > 0 ? (
          <InteractiveStrengthChart data={series} selectedDate={selectedScoreDate} onSelectDate={setSelectedScoreDate} />
        ) : (
          <View style={styles.lockedGraph}>
            <Feather name="lock" size={22} color={colors.text3} />
            <Text style={styles.chartNote}>Strength graph locked · {measured} of 4 groups recorded</Text>
          </View>
        )}
        {total !== null && series.length === 1 && <Text style={styles.chartNote}>Your first complete score. Keep training to build your graph.</Text>}
        <View style={styles.groups}>
          {GROUPS.map((g) => {
            const v = historicalGroups?.[g] ?? null;
            return (
              <View key={g} style={[styles.group, v !== null && styles.groupOn]}>
                <Text style={styles.groupLabel}>{GROUP_LABELS[g]}</Text>
                <Text style={[styles.groupValue, v === null && styles.groupMissing]}>{v !== null ? formatScore(v) : 'Not yet'}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.bodyRow}>
          <Feather name="user" size={16} color={colors.text2} />
          <Text style={styles.bodyText}>
            {formatWeight(profile.weight, profile.weightUnit)} · {formatHeight(profile.height, profile.heightUnit)} · {profile.gender}
          </Text>
          <View style={styles.currentTag}>
            <Text style={styles.currentText}>Current</Text>
          </View>
          <View style={{ flex: 1 }} />
          <Pressable onPress={onEditBody} style={styles.editBtn} hitSlop={6}>
            <Feather name="edit-2" size={13} color={colors.text} />
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>
      </View>

      {/* View switch */}
      <View style={styles.segment}>
        {(['daily', 'exercise'] as const).map((v) => {
          const on = view === v;
          return (
            <Pressable key={v} onPress={() => setView(v)} style={[styles.segBtn, on && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              {v === 'daily' ? (
                <Feather name="bar-chart-2" size={16} color={on ? colors.ink : colors.text2} />
              ) : (
                <DumbbellMark size={22} color={on ? colors.ink : colors.text2} />
              )}
              <Text style={[styles.segText, on && styles.segTextOn]}>{v === 'daily' ? 'Daily View' : 'Exercise View'}</Text>
            </Pressable>
          );
        })}
      </View>

      {view === 'daily' ? (
        <>
          {sessions.slice(0, limit).map((s, idx) => (
            <View key={s.id} style={styles.day}>
              <View style={styles.dayHead}>
                <Text style={styles.dayTitle}>{dayLabel(s.date)}</Text>
                <View style={styles.dayBody}>
                  <Text style={styles.dayBodyText}>{formatKg(s.bodyweight)} kg · {s.height} cm</Text>
                </View>
              </View>
              <View style={styles.dayMeta}>
                <View style={styles.workoutTag}>
                  <Text style={styles.workoutTagText}>{s.name}</Text>
                </View>
                <Text style={styles.dayMetaText}>
                  · {s.exercises.length} {s.exercises.length === 1 ? 'exercise' : 'exercises'} · {s.minutes} min · {sessionVolume(s).toLocaleString()} kg
                </Text>
              </View>
              <View style={styles.exList}>
                {s.exercises.map((e) => {
                  const backendId = toBackendId(e.exId);
                  const score = strength?.sessionScores[s.id]?.[backendId];
                  const previous = sessions.slice(idx + 1).find((session) => strength?.sessionScores[session.id]?.[backendId] != null);
                  const previousScore = previous ? strength?.sessionScores[previous.id]?.[backendId] : undefined;
                  const delta = score != null && previousScore != null ? Math.round((score - previousScore) * 10) / 10 : null;
                  const d = delta !== null ? { up: delta >= 0, text: `${delta > 0 ? '+' : ''}${formatScore(delta)} pts` } : null;
                  return (
                    <Pressable key={e.exId} onPress={() => onOpen(e.exId)} style={styles.exRow}>
                      <Text style={styles.exName} numberOfLines={1}>
                        {getExercise(e.exId).name}
                      </Text>
                      <Text style={styles.exSets}>{setsSummary(e)}</Text>
                      <View style={styles.delta}>
                        {d ? (
                          <>
                            <Feather name={d.up ? 'trending-up' : 'trending-down'} size={12} color={d.up ? colors.limeDark : colors.danger} />
                            <Text style={[styles.deltaText, { color: d.up ? colors.limeDark : colors.danger }]}>{d.text}</Text>
                          </>
                        ) : (
                          <Text style={styles.deltaNone}>{score != null ? `${formatScore(score)} pts` : '—'}</Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          {limit < sessions.length && (
            <Pressable onPress={() => setLimit((l) => l + 8)} style={styles.more}>
              <Text style={styles.moreText}>Show older workouts</Text>
              <Feather name="chevron-down" size={16} color={colors.text} />
            </Pressable>
          )}
          {sessions.length === 0 && <Text style={styles.empty}>Finish a workout and it will show up here.</Text>}
        </>
      ) : (
        <>
          <Text style={styles.section}>Exercises</Text>
          <ExerciseSearchControls query={search} onQueryChange={setSearch} muscle={muscle} onMuscleChange={setMuscle} horizontalInset={0} />
          {!filteredExercises.length && <Text style={styles.empty}>No exercises match. Try another name or muscle group.</Text>}
          <View style={{ gap: 10 }}>
            {filteredExercises.map((exId) => {
              const hist = exerciseHistory(sessions, exId);
              const last = hist[hist.length - 1];
              const maxKg = Math.max(0, ...hist.map((session) => session.kg));
              const maxReps = Math.max(0, ...hist.map((session) => session.reps));
              const score = exerciseScore.get(toBackendId(exId));
              return (
                <Pressable key={exId} onPress={() => onOpen(exId)} style={({ pressed }) => [card, styles.exItem, pressed && { opacity: 0.8 }]}>
                  <ExerciseThumb exId={exId} size={66} width={76} radius={12} />
                  <View style={{ flex: 1, gap: 7 }}>
                    <Text style={styles.exItemName} numberOfLines={2}>{getExercise(exId).name}</Text>
                    <Text style={styles.exItemMeta}>{hist.length} sessions · last {last ? shortLabel(last.date) : '—'}</Text>
                    <View style={styles.exerciseStats}>
                      <View style={styles.scoreChip}><Text style={styles.scoreChipText}>Score {score ? formatScore(score.score) : '—'}</Text></View>
                      <Text style={styles.prText}>PR {maxKg > 0 ? `${formatKg(maxKg)} kg` : `${maxReps} reps`}</Text>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.text3} />
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <Text style={[kicker, { textAlign: 'center', marginTop: 8 }]}>{sessions.length} {sessions.length === 1 ? 'WORKOUT' : 'WORKOUTS'} LOGGED</Text>
    </ScrollView>
  );
}

export function ExerciseDetail({ exId, sessions, strength, onBack, backLabel = 'Back to progress' }: { exId: string; sessions: Session[]; strength: StrengthOverview | null; onBack: () => void; backLabel?: string }) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [infoOpen, setInfoOpen] = useState(false);
  const info = getExercise(exId);
  const hist = useMemo(() => exerciseHistory(sessions, exId), [sessions, exId]);
  const maxKg = Math.max(0, ...hist.map((h) => h.kg));
  const best1rm = Math.max(0, ...hist.map((h) => h.e1rm));
  const first = hist[0];
  const last = hist[hist.length - 1];
  const progress = first && last && first.kg > 0 ? Math.round(((last.kg - first.kg) / first.kg) * 100) : null;
  const chart = [...sessions].sort((a,b) => a.date.localeCompare(b.date)).flatMap(session => {
    const score = strength?.sessionScores[session.id]?.[toBackendId(exId)];
    return score == null ? [] : [{label: shortLabel(session.date), value: score}];
  });
  const current = strength?.exercises.find((e) => e.exerciseId === toBackendId(exId)) ?? null;

  const share = async () => {
    try {
      await Share.share({
        message: `${info.name} on GymStreaks: best ${formatKg(maxKg)} kg, est. 1RM ≈ ${Math.round(best1rm)} kg${progress !== null ? `, ${progress >= 0 ? '+' : ''}${progress}% since I started` : ''}.`,
      });
    } catch {
      // sharing not available
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <Pressable onPress={onBack} style={styles.circleBtn} accessibilityLabel={backLabel}>
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={share} style={styles.circleBtn} accessibilityLabel="Share">
            <Feather name="share" size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>
      <View style={styles.detailTitle}>
        <ExerciseThumb exId={exId} size={46} width={64} radius={12} />
        <View style={{ flex: 1 }}>
          <Text style={styles.detailName} numberOfLines={2}>
            {info.name}
          </Text>
          <Pressable onPress={() => setInfoOpen(true)} style={styles.howTo} hitSlop={6} accessibilityLabel={`Learn about ${info.name}`}>
            <Feather name="eye" size={13} color={colors.ink} />
            <Text style={styles.howToText}>Learn</Text>
          </Pressable>
        </View>
      </View>

      {current && (
        <View style={[card, styles.exScore]}>
          <Text style={styles.exScoreValue}>{formatScore(current.score)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.exScoreLabel}>Strength score · out of 100</Text>
            <Text style={styles.exScoreSub}>
              Median of your last {Math.min(3, current.sessions)} {current.sessions === 1 ? 'session' : 'sessions'}
              {current.stale ? ' · not trained for 90+ days' : ''}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.tiles}>
        <Tile label="Max Weight" value={maxKg > 0 ? formatKg(maxKg) : '—'} unit={maxKg > 0 ? 'kg' : ''} />
        <Tile label="Est. 1RM" value={best1rm > 0 ? `≈ ${Math.round(best1rm)}` : '—'} unit={best1rm > 0 ? 'kg' : ''} />
        <Tile
          label="Progress"
          value={progress === null ? '—' : `${progress >= 0 ? '+' : ''}${progress}%`}
          color={progress !== null && progress >= 0 ? colors.limeDark : undefined}
          icon={progress !== null}
        />
      </View>

      {chart.length > 1 && (
        <View style={[card, { padding: 14 }]}>
          <Text style={styles.chartLabel}>Strength score (points)</Text>
          <LineChart data={chart} height={170} />
        </View>
      )}

      <Text style={styles.section}>Workout History</Text>
      {!hist.length && <Text style={styles.chartNote}>No completed working sets yet. Your exercise history will appear here after you finish a workout.</Text>}
      <View style={{ gap: 8 }}>
        {[...hist].reverse().map((h) => (
          <View key={h.date} style={[card, styles.histRow]}>
            <View style={styles.histIcon}>
              <Feather name="calendar" size={16} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.histDate}>{longLabel(h.date)}</Text>
              <Text style={styles.histMeta}>
                {h.sets} {h.sets === 1 ? 'set' : 'sets'} × {h.reps} {h.reps === 1 ? 'rep' : 'reps'}
              </Text>
            </View>
            <Text style={styles.histKg}>{h.kg > 0 ? `${formatKg(h.kg)} kg` : 'BW'}</Text>
          </View>
        ))}
      </View>
      {hist.length > 0 && <Text style={styles.footnote}>Est. 1RM uses the Epley formula: weight × (1 + reps ÷ 30), from your heaviest set (e.g. {formatKg(last?.kg ?? 0)} kg × {last?.reps ?? 0} ≈ {Math.round(e1rm(last?.kg ?? 0, last?.reps ?? 0))} kg).</Text>}
      {infoOpen && <ExerciseInfoSheet exId={exId} onClose={() => setInfoOpen(false)} />}
    </ScrollView>
  );
}

function Tile({ label, value, unit, color, icon }: { label: string; value: string; unit?: string; color?: string; icon?: boolean }) {
  const { card, colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={[card, styles.tile]}>
      <Text style={styles.tileLabel}>{label}</Text>
      <View style={styles.tileRow}>
        {icon && <Feather name="trending-up" size={16} color={color ?? colors.text} />}
        <Text style={[styles.tileValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {!!unit && <Text style={styles.tileUnit}>{unit}</Text>}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.black, fontSize: 36, color: colors.text, letterSpacing: -1 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scoreCard: { padding: 16, gap: 6 },
  previewChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.lavenderSoft },
  previewText: { fontFamily: font.extrabold, fontSize: 9.5, letterSpacing: 0.6, color: colors.text },
  unlock: { fontFamily: font.medium, fontSize: 13, color: colors.text2, lineHeight: 18 },
  groups: { flexDirection: 'row', gap: 6, marginTop: 4 },
  group: { flex: 1, minWidth: 0, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.soft, alignItems: 'center' },
  groupOn: { backgroundColor: colors.limeSoft },
  groupLabel: { fontFamily: font.semibold, fontSize: 11.5, color: colors.text2 },
  groupValue: { fontFamily: font.black, fontSize: 17, color: colors.text, marginTop: 1 },
  groupMissing: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text3, marginTop: 4 },
  partialChip: { marginLeft: 10, marginBottom: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: colors.soft },
  partialText: { fontFamily: font.extrabold, fontSize: 10, letterSpacing: 0.6, color: colors.text2 },
  lockedGraph: { height: 170, alignItems: 'center', justifyContent: 'center', gap: 10 },
  chartNote: { fontFamily: font.medium, fontSize: 12, color: colors.text3, textAlign: 'center' },
  scoreChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.limeSoft, marginRight: 6 },
  scoreChipText: { fontFamily: font.extrabold, fontSize: 12.5, color: colors.text },
  exScore: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  exScoreValue: { fontFamily: font.black, fontSize: 34, color: colors.text, letterSpacing: -1 },
  exScoreLabel: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  exScoreSub: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 2 },
  scoreHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  scoreLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreLabel: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  gainChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.lime },
  gainText: { fontFamily: font.bold, fontSize: 12.5, color: colors.ink },
  gainSub: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2, marginTop: 3 },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6, flexWrap: 'wrap' },
  score: { fontFamily: font.black, fontSize: 56, color: colors.text, letterSpacing: -2, lineHeight: 60 },
  scoreOf: { fontFamily: font.bold, fontSize: 20, color: colors.text2, marginLeft: 4, marginBottom: 8 },
  info: { fontFamily: font.regular, fontSize: 12.5, color: colors.text2, lineHeight: 18, backgroundColor: colors.bg, padding: 10, borderRadius: radius.md },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.soft },
  bodyText: { fontFamily: font.semibold, fontSize: 13.5, color: colors.text },
  currentTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.lavenderSoft, borderWidth: 1, borderColor: colors.lavender },
  currentText: { fontFamily: font.semibold, fontSize: 11.5, color: colors.text },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  editText: { fontFamily: font.bold, fontSize: 13.5, color: colors.text },

  segment: { flexDirection: 'row', gap: 6, padding: 5, borderRadius: radius.pill, backgroundColor: colors.soft },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.lime },
  segText: { fontFamily: font.semibold, fontSize: 14, color: colors.text2 },
  segTextOn: { fontFamily: font.bold, color: colors.ink },

  day: { gap: 8, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTitle: { fontFamily: font.extrabold, fontSize: 21, color: colors.text, letterSpacing: -0.4 },
  dayBody: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dayBodyText: { fontFamily: font.medium, fontSize: 12, color: colors.text2, marginRight: 6 },
  dayMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  workoutTag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.lime },
  workoutTagText: { fontFamily: font.bold, fontSize: 12.5, color: colors.ink },
  dayMetaText: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2 },
  exList: { borderLeftWidth: 3, borderLeftColor: colors.lime, paddingLeft: 12, marginLeft: 4, gap: 2 },
  exRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, gap: 8 },
  exName: { flex: 1, fontFamily: font.semibold, fontSize: 14, color: colors.text },
  exSets: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, width: 104 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 3, width: 74, justifyContent: 'flex-end' },
  deltaText: { fontFamily: font.bold, fontSize: 12.5 },
  deltaNone: { fontFamily: font.medium, fontSize: 13, color: colors.text3 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  moreText: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  empty: { fontFamily: font.medium, fontSize: 14, color: colors.text2, textAlign: 'center', paddingVertical: 20 },

  exportError: { fontFamily: font.medium, fontSize: 12, color: colors.danger, lineHeight: 18 },
  exerciseStats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  prText: { fontFamily: font.bold, fontSize: 12.5, color: colors.text },
  section: { fontFamily: font.extrabold, fontSize: 21, color: colors.text, letterSpacing: -0.4, marginTop: 4 },
  exItem: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 124, borderRadius: 18 },
  exItemName: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  exItemMeta: { fontFamily: font.medium, fontSize: 12, color: colors.text2, marginTop: 1 },
  exItemKg: { fontFamily: font.bold, fontSize: 14, color: colors.text },

  detailTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailName: { fontFamily: font.black, fontSize: 30, color: colors.text, letterSpacing: -0.8 },
  howTo: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.lime },
  howToText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, padding: 12, borderRadius: 18 },
  tileLabel: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text2 },
  tileRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3, marginTop: 6 },
  tileValue: { fontFamily: font.black, fontSize: 24, color: colors.text, letterSpacing: -0.6, flexShrink: 1 },
  tileUnit: { fontFamily: font.semibold, fontSize: 13, color: colors.text2 },
  chartLabel: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text2, marginBottom: 6 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  histIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  histDate: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  histMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 1 },
  histKg: { fontFamily: font.extrabold, fontSize: 16, color: colors.text },
  footnote: { fontFamily: font.regular, fontSize: 11.5, color: colors.text3, lineHeight: 16 },
}));
