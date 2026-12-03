import OptionSheet from '../components/OptionSheet';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import BodySheet from '../components/BodySheet';
import { Brand, DumbbellMark } from '../components/Decor';
import ExerciseInfoSheet from '../components/ExerciseInfoSheet';
import ExerciseThumb from '../components/ExerciseThumb';
import ExerciseSearchControls, { matchesExerciseSearch } from '../components/ExerciseSearchControls';
import InteractiveStrengthChart from '../components/InteractiveStrengthChart';
import { formatKg, getExercise, Muscle } from '../data';
import {
  dayLabel,
  exerciseHistory,
  exercisePR,
  progressExercises,
  longLabel,
  Profile,
  Session,
  setsSummary,
  shortLabel,
} from '../progress';
import { toBackendId } from '../lib/catalog';
import { useBackHandler } from '../lib/useBackHandler';
import InfoModal from '../components/InfoModal';
import { benchmarks, calculateOverallScore, formatScore, GROUP_LABELS, GROUPS, StrengthOverview } from '../strength';
import { formatHeight, formatWeight } from '../lib/units';
import { font, makeStyles, radius, useTheme } from '../theme';

type Props = { sessions: Session[]; profile: Profile; strength: StrengthOverview | null; onProfileChange: (p: Profile) => void; onDownload?: () => void; downloading?: boolean; onOpenWorkouts?: () => void };

export default function ProgressScreen({ sessions, profile, strength, onProfileChange, onDownload, downloading, onOpenWorkouts }: Props) {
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
      <ProgressHome sessions={sessions} profile={profile} strength={strength} view={view} setView={setView} onOpen={setSelected} onEditBody={() => setBodyOpen(true)} onDownload={onDownload} downloading={!!downloading} onOpenWorkouts={onOpenWorkouts} />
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

type LogOrder = 'newest' | 'oldest' | 'gains' | 'drops';
const ORDER_LABEL: Record<LogOrder, string> = { newest: 'Newest first', oldest: 'Oldest first', gains: 'Biggest score gains', drops: 'Biggest score dips' };

function ProgressHome(props: {
  sessions: Session[];
  profile: Profile;
  strength: StrengthOverview | null;
  view: 'daily' | 'exercise';
  setView: (v: 'daily' | 'exercise') => void;
  onOpen: (exId: string) => void;
  onEditBody: () => void;
  onDownload?: () => void; // runs in the app, so it keeps going if you switch tabs
  downloading: boolean;
  onOpenWorkouts?: () => void;
}) {
  const { sessions, profile, strength, view, setView, onOpen, onEditBody, onDownload, downloading, onOpenWorkouts } = props;
  const { colors, card, kicker } = useTheme();
  const styles = useStyles();
  const [showInfo, setShowInfo] = useState(false);
  const [limit, setLimit] = useState(8);
  const [logOrder, setLogOrder] = useState<LogOrder>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const newestSessions = useMemo(() => [...sessions].sort((a,b) => b.date.localeCompare(a.date)), [sessions]);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'All'>('All');
  const [exerciseTextHeights, setExerciseTextHeights] = useState<Record<string, number>>({});
  const [selectedScoreDate, setSelectedScoreDate] = useState<string | null>(null);

  const overall = strength?.overall ?? null;
  const total = overall?.score ?? null;
  const measured = overall ? Math.round(overall.coveragePct / 25) : 0;
  const missing = GROUPS.filter((g) => overall?.categoryScores[g] == null).map((g) => GROUP_LABELS[g]);
  const series = (strength?.history ?? []).filter((h): h is typeof h & { score: number } => h.score !== null);
  const selectedPoint = series.find((point) => point.date === selectedScoreDate);
  const historicalGroups = (() => {
    if (!selectedPoint || !strength) return overall?.categoryScores;
    const byExercise = new Map<string, number[]>();
    for (const session of [...sessions].filter(s => s.date <= selectedPoint.date).sort((a,b) => a.date.localeCompare(b.date))) {
      for (const [id, score] of Object.entries(strength.sessionScores[session.id] ?? {})) {
        byExercise.set(id, [...(byExercise.get(id) ?? []), score].slice(-1));
      }
    }
    const scores = [...byExercise].filter(([id]) => benchmarks.has(id)).map(([exerciseId, values]) => {
      const sorted = [...values].sort((a,b) => a-b);
      const mid = Math.floor(sorted.length / 2);
      return { exerciseId, metric: benchmarks.get(exerciseId)!.metric, baseScore: 0, estimated1RM: null, normalizedPerformance: 0, qualifyingSets: 0, setMultiplier: 1, score: sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2, defaultFields: [] };
    });
    return calculateOverallScore(scores as Parameters<typeof calculateOverallScore>[0], benchmarks, {allowExperimental:true}).categoryScores;
  })();
  const shown = total !== null ? selectedPoint?.score ?? total : null;
  const gain = series.length > 1 && shown !== null ? Math.round(shown - series[0].score) : null;
  const exerciseScore = useMemo(() => new Map((strength?.exercises ?? []).map((e) => [e.exerciseId, e])), [strength]);
  const exercises = useMemo(() => progressExercises(sessions), [sessions]);

  const dailyScoreChanges = useMemo(() => {
    const points = [...(strength?.history ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    return new Map(sessions.map(session => {
      const point = points.filter(p => p.date <= session.date).at(-1);
      const previous = points.filter(p => p.date < session.date).at(-1)?.score;
      const delta = point?.score != null && previous != null ? Math.round((point.score - previous) * 10) / 10 : null;
      return [session.date, {delta, hasScore: point?.score != null}];
    }));
  }, [strength, sessions]);

  // Daily logs order: by date, or by how much the Strength Score moved that day (days without a change go last).
  const orderedLogs = useMemo(() => {
    if (logOrder === 'newest') return newestSessions;
    if (logOrder === 'oldest') return [...newestSessions].reverse();
    const sign = logOrder === 'gains' ? -1 : 1;
    const deltaOf = (date: string) => dailyScoreChanges.get(date)?.delta ?? null;
    return [...newestSessions].sort((a, b) => {
      const da = deltaOf(a.date), db = deltaOf(b.date);
      if (da === null || db === null) return da === null ? (db === null ? 0 : 1) : -1;
      return sign * (da - db) || b.date.localeCompare(a.date);
    });
  }, [logOrder, newestSessions, dailyScoreChanges]);

  const workingSets = sessions.reduce((sum, session) => sum + session.exercises.reduce((count, exercise) => count + exercise.sets.filter(set => set.type !== 'warmup').length, 0), 0);
  const filteredExercises = exercises.filter((id) => matchesExerciseSearch(getExercise(id), search, muscle));
  return (
    <>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Brand size={15} />
      <View style={styles.titleRow}>
        <Text style={styles.title}>Progress</Text>
        <Pressable onPress={onDownload} disabled={downloading || !onDownload} style={styles.circleBtn} accessibilityRole="button" accessibilityLabel="Download progress PDF" accessibilityState={{ busy: downloading }}>
          {downloading ? <ActivityIndicator size="small" color={colors.text} /> : <Feather name="download" size={18} color={colors.text} />}
        </Pressable>
      </View>

      <Text style={styles.pageIntro}>{sessions.length === 0 ? 'Every story starts with a first session.' : sessions.length === 1 ? 'First session logged. Your baseline starts here.' : 'Your training, turning into progress.'}</Text>
      {sessions.length > 0 && (
        <View style={styles.overviewRow}>
          {[{icon:'calendar' as const,value:sessions.length,label:sessions.length === 1 ? 'session' : 'sessions'}, {icon:'activity' as const,value:exercises.length,label:exercises.length === 1 ? 'exercise' : 'exercises'}, {icon:'layers' as const,value:workingSets,label:'working sets'}].map((stat, index) => (
            <View key={stat.icon} style={[styles.overviewStat, index > 0 && {borderLeftWidth:1,borderLeftColor:colors.line}]}>
              <Feather name={stat.icon} size={15} color={colors.text2} />
              <Text style={styles.overviewValue}>{stat.value}</Text>
              <Text style={styles.overviewLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      )}
      {sessions.length === 0 && (
        <View style={[card, styles.startCard]}>
          <View style={styles.startIcon}><Feather name="trending-up" size={26} color={colors.ink} /></View>
          <Text style={styles.startTitle}>Your first workout.
Your first milestone.</Text>
          <Text style={styles.startDescription}>Log the sets you finish. We’ll keep your history, celebrate your best sets, and help you see what changes.</Text>
          <View style={styles.startSteps}>
            {['Pick a workout plan', 'Log your weight and reps', 'Come back to see your progress'].map((label,index) => <View key={label} style={styles.startStep}><View style={styles.stepNumber}><Text style={styles.stepNumberText}>{index+1}</Text></View><Text style={styles.startStepText}>{label}</Text></View>)}
          </View>
          {onOpenWorkouts && <Pressable onPress={onOpenWorkouts} accessibilityRole="button" style={styles.startAction}><Text style={styles.startActionText}>Choose a workout</Text><Feather name="arrow-right" size={18} color={colors.ink} /></Pressable>}
        </View>
      )}
      {/* Strength score (Strength Engine V1, 1,000-point scale) */}
      {total === null ? (
        <View style={[card, styles.lockedScoreCard]}>
          <View style={styles.lockedScoreHeader}>
            <View style={styles.lockedScoreIcon}><Feather name="lock" size={20} color={colors.text2} /></View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.measureNoticeTitle}>{sessions.length === 0 ? 'Build your full-body score' : 'Your full-body score'}</Text>
              <Text style={styles.exScoreSub}>{measured} of 4 groups logged</Text>
            </View>
          </View>
          <Text style={styles.lockedScoreDescription}>
            {sessions.length > 0 ? 'Your workouts are saved. ' : ''}Log a scored exercise in each group to reveal your full-body score.
          </Text>
          <View style={styles.lockedScoreGroups}>
            {GROUPS.map(group => {
              const logged = !missing.includes(GROUP_LABELS[group]);
              return (
                <View key={group} accessibilityLabel={`${GROUP_LABELS[group]}: ${logged ? 'logged' : 'still needed'}`} style={[styles.lockedScoreGroup, logged && { backgroundColor: colors.lime, borderColor: colors.lime }]}>
                  <Feather name={logged ? 'check-circle' : 'lock'} size={12} color={logged ? colors.ink : colors.text3} />
                  <Text style={[styles.lockedScoreGroupText, logged && { color: colors.ink }]}>{GROUP_LABELS[group]}</Text>
                </View>
              );
            })}
          </View>
          <Pressable onPress={onEditBody} accessibilityRole="button" accessibilityLabel="Edit body measurements" style={styles.baselineRow}>
            <Feather name="user" size={14} color={colors.text2} /><Text style={styles.baselineText}>{formatWeight(profile.weight, profile.weightUnit)} · {formatHeight(profile.height, profile.heightUnit)}</Text><Feather name="edit-2" size={14} color={colors.text2} />
          </Pressable>
        </View>
      ) : (
      <View style={[card, styles.scoreCard]}>
        <View style={styles.scoreHead}>
          <Text style={styles.scoreLabel}>Strength Score</Text>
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
          {series.length > 0 && <Text style={{fontFamily:font.medium,fontSize:12,color:colors.text2,marginLeft:'auto',alignSelf:'center'}}>Max {formatScore(Math.max(...series.map(point => point.score)))}</Text>}
        </View>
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
        {/* One sentence that wraps naturally; "Learn more" opens the explanation in a floating card */}
        <Text style={[styles.exScoreSub,{fontStyle:'italic'}]}>
          Based on your body metrics and gender benchmarks.{' '}
          <Text onPress={() => setShowInfo(true)} accessibilityRole="button" suppressHighlighting style={{fontFamily:font.semibold,fontStyle:'normal',color:colors.text,textDecorationLine:'underline'}}>Learn more</Text>
        </Text>
        <InfoModal visible={showInfo} title="How your Strength Score works" onClose={() => setShowInfo(false)}>
          <Text style={[styles.info, styles.infoPlain]}>
          {'Scores are experimental performance estimates, not population percentiles or medical assessments. The formula uses logged weight and reps, bodyweight and sex-specific benchmark categories. Height is recorded but currently does not change the score; age under 18 is not scored. Missing inputs may use reference defaults.\n\nFor weighted exercises, completed working sets of 1–10 reps qualify; warm-ups are excluded. One rep uses the logged load. For 2–10 reps, estimated one-rep maximum = load × (1 + reps ÷ 30). Weighted pull-ups and dips include bodyweight plus added load. Dumbbell loads follow the per-hand convention.\n\nThe best estimate is converted to an eight-rep equivalent by dividing by (1 + 8 ÷ 30), then multiplied by (reference bodyweight ÷ your bodyweight)^0.67. It is mapped between experimental 15-, 50- and 85-point anchors for the benchmark category. These are points, not verified percentiles.\n\nA repeatability factor uses working sets within 85% of the best estimate: 1 set × 0.94, 2 × 0.97, 3 × 1.00, 4 × 1.02, 5 × 1.03, and 6 or more × 1.04. This factor is experimental.\n\nThe latest scored session is used for each exercise, including decreases. Exercises are averaged within Chest, Back, Arms and Legs; Arms includes shoulders. Overall score = 2.5 × the sum of the four group scores. All four groups are needed. Scores can exceed the nominal 100/1,000 scales. Unweighted rep-only exercises use a separate performance score and do not unlock the overall graph. Unsupported exercises remain unscored.\n\nPR is separate: the single working set with the highest weight × reps. Heaviest is the greatest working-set load. Dragging the graph shows historical scores using only information available on that date.'}
          </Text>
        </InfoModal>
        <View style={styles.bodyRow}>
          <Feather name="user" size={16} color={colors.text2} />
          <Text style={styles.bodyText}>
            {formatWeight(profile.weight, profile.weightUnit)} · {formatHeight(profile.height, profile.heightUnit)}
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

      )}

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
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
            <Text style={styles.section}>Daily logs</Text>
            {sessions.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`Sort daily logs: ${ORDER_LABEL[logOrder]}`} hitSlop={8} onPress={() => setSortOpen(true)} style={{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:6}}>
              <Feather name="filter" size={14} color={colors.text2} />
              <Text style={{fontFamily:font.medium,fontSize:12.5,color:colors.text2}}>{ORDER_LABEL[logOrder]}</Text>
              <Feather name="chevron-down" size={14} color={colors.text2} />
            </Pressable>}
          </View>
          <OptionSheet visible={sortOpen} kicker="DAILY LOGS" title="Sort by order" selected={logOrder} options={[
            {value:'newest',label:ORDER_LABEL.newest,icon:'arrow-down'},
            {value:'oldest',label:ORDER_LABEL.oldest,icon:'arrow-up'},
            {value:'gains',label:ORDER_LABEL.gains,hint:'Days your Strength Score went up the most',icon:'trending-up'},
            {value:'drops',label:ORDER_LABEL.drops,hint:'Days your Strength Score dipped the most',icon:'trending-down'},
          ]} onSelect={order => {setLogOrder(order);setLimit(8);setSortOpen(false);}} onClose={() => setSortOpen(false)} />
          {orderedLogs.slice(0, limit).map((s) => (
            <View key={s.id} style={styles.day}>
              <View style={styles.dayHead}>
                <Text style={styles.dayTitle}>{dayLabel(s.date)}</Text>
                <View style={styles.dayBody}>
                  <Text style={styles.dayBodyText}>{formatKg(s.bodyweight)} kg · {s.height} cm</Text>
                </View>
              </View>
              <View style={[styles.dayMeta, {justifyContent:'space-between'}]}>
                <View style={{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap',flex:1}}>
                <View style={styles.workoutTag}>
                  <Text style={styles.workoutTagText}>{s.name}</Text>
                </View>
                <Text style={styles.dayMetaText}>
                  {s.exercises.length} {s.exercises.length === 1 ? 'exercise' : 'exercises'} · {s.minutes} min
                </Text>
                </View>
                {(() => {
                  const change = dailyScoreChanges.get(s.date);
                  const delta = change?.delta;
                  const color = delta == null || delta === 0 ? colors.text2 : delta > 0 ? colors.limeDark : colors.danger;
                  const label = delta == null ? change?.hasScore ? 'Baseline' : 'Logged' : `${delta > 0 ? '+' : ''}${formatScore(delta)} pts`;
                  return <View accessibilityLabel={`Overall strength: ${label}`} style={{flexDirection:'row',alignItems:'center',gap:4}}>
                    {delta != null && <Feather name={delta > 0 ? 'trending-up' : delta < 0 ? 'trending-down' : 'minus'} size={13} color={color} />}
                    <Text style={[styles.deltaText,{color}]}>{label}</Text>
                  </View>;
                })()}
              </View>
              <View style={styles.exList}>
                {s.exercises.map((e, exerciseIndex) => {
                  const backendId = toBackendId(e.exId);
                  const score = strength?.sessionScores[s.id]?.[backendId];
                  const previous = newestSessions.find((session) => session.date < s.date && strength?.sessionScores[session.id]?.[backendId] != null);
                  const previousScore = previous ? strength?.sessionScores[previous.id]?.[backendId] : undefined;
                  const delta = score != null && previousScore != null ? Math.round((score - previousScore) * 10) / 10 : null;
                  const d = delta !== null ? { up: delta >= 0, text: `${delta > 0 ? '+' : ''}${formatScore(delta)} pts` } : null;
                  return (
                    <Pressable key={e.exId} onPress={() => onOpen(e.exId)} style={[styles.exRow, exerciseIndex > 0 && styles.exRowSeparator]}>
                      <View style={{flex:1,minWidth:0,gap:3}}>
                        <Text style={styles.exName} numberOfLines={1}>{getExercise(e.exId).name}</Text>
                        <Text style={styles.exSets}>{setsSummary(e)}</Text>
                      </View>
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
              <Text style={styles.moreText}>{logOrder === 'newest' ? 'Show older workouts' : logOrder === 'oldest' ? 'Show newer workouts' : 'Show more workouts'}</Text>
              <Feather name="chevron-down" size={16} color={colors.text} />
            </Pressable>
          )}
          {sessions.length === 0 && <View style={styles.emptyHistory}><Feather name="book-open" size={20} color={colors.text3} /><Text style={styles.emptyHistoryTitle}>A home for every session</Text><Text style={styles.emptyHistoryText}>Your completed workouts will appear here, with sets, reps and score changes. Nothing to catch up on—just a place to begin.</Text></View>}
        </>
      ) : (
        <>
          <Text style={styles.section}>Exercises</Text>
          {exercises.length > 0 && <ExerciseSearchControls query={search} onQueryChange={setSearch} muscle={muscle} onMuscleChange={setMuscle} horizontalInset={0} />}
          {!filteredExercises.length && (exercises.length > 0 ? <Text style={styles.empty}>No exercises match. Try another name or muscle group.</Text> : <View style={styles.emptyHistory}><Feather name="activity" size={20} color={colors.text3} /><Text style={styles.emptyHistoryTitle}>Your lifts, over time</Text><Text style={styles.emptyHistoryText}>Log an exercise to start its history. Your latest score, best set and heaviest set will live here.</Text></View>)}
          <View style={{ gap: 10 }}>
            {filteredExercises.map((exId) => {
              const hist = exerciseHistory(sessions, exId);
              const last = hist[hist.length - 1];
              const pr = exercisePR(sessions, exId);
              const heaviest = [...hist].sort((a,b) => b.kg - a.kg || b.reps - a.reps)[0];
              const score = exerciseScore.get(toBackendId(exId));
              return (
                <View key={exId}>
                <Pressable onPress={() => onOpen(exId)} style={({ pressed }) => [card, styles.exItem, pressed && { opacity: 0.8 }]}>
                  <ExerciseThumb exId={exId} size={exerciseTextHeights[exId] ?? 100} width={84} radius={12} />
                  <View onLayout={event => {
                    const height = event.nativeEvent.layout.height;
                    setExerciseTextHeights(previous => previous[exId] === height ? previous : {...previous, [exId]:height});
                  }} style={{ flex: 1, gap: 7 }}>
                    <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
                      <Text style={[styles.exItemName,{flexShrink:1}]} numberOfLines={2}>{getExercise(exId).name}</Text>

                    </View>
                    <Text style={styles.exItemMeta}>{hist.length} {hist.length === 1 ? 'session' : 'sessions'} · last {last ? shortLabel(last.date) : '—'}</Text>
                    <View style={styles.exerciseStats}>
                      {score && (
                  <View style={[styles.scoreChip, styles.exItemScore]} accessibilityLabel={`Strength score ${formatScore(score.score)} out of 100`}>
                    <Text style={styles.exItemScoreText}>{formatScore(score.score)}</Text>
                  </View>
                )}
                      <View accessibilityLabel={`Personal record: ${pr ? `${pr.kg} kilograms, ${pr.reps} reps` : 'none'}`} style={styles.scoreChip}><MaterialCommunityIcons name="trophy-outline" size={13} color={colors.text2} /><Text style={styles.scoreChipText}>{pr ? `${formatKg(pr.kg)} kg × ${pr.reps}` : '—'}</Text></View>
                      <View accessibilityLabel={`Heaviest set: ${heaviest ? `${heaviest.kg} kilograms, ${heaviest.reps} reps` : 'none'}`} style={styles.scoreChip}><MaterialCommunityIcons name="weight-kilogram" size={13} color={colors.text2} /><Text style={styles.scoreChipText}>{heaviest ? `${formatKg(heaviest.kg)} kg × ${heaviest.reps}` : '—'}</Text></View>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.text3} />
                </Pressable>
                </View>
              );
            })}
          </View>
        </>
      )}
      {sessions.length > 0 && <Text style={[kicker, { textAlign: 'center', marginTop: 8 }]}>{sessions.length} {sessions.length === 1 ? 'WORKOUT' : 'WORKOUTS'} LOGGED</Text>}
    </ScrollView>
    </>
  );
}

export function ExerciseDetail({ exId, sessions, strength, onBack, backLabel = 'Back to progress' }: { exId: string; sessions: Session[]; strength: StrengthOverview | null; onBack: () => void; backLabel?: string }) {
  const { colors, card } = useTheme();
  const styles = useStyles();
  const [infoOpen, setInfoOpen] = useState(false);
  const [selectedExerciseDate, setSelectedExerciseDate] = useState<string | null>(null);
  const info = getExercise(exId);
  const hist = useMemo(() => exerciseHistory(sessions, exId), [sessions, exId]);
  const exerciseSessions = useMemo(() => [...sessions].filter(session => session.exercises.some(e => e.exId === exId && e.sets.length)).sort((a,b) => b.date.localeCompare(a.date)), [sessions, exId]);
  const pr = exercisePR(sessions, exId);
  const heaviest = exerciseSessions.flatMap(session => session.exercises.filter(e => e.exId === exId).flatMap(e => e.sets)).filter(set => set.type !== 'warmup').sort((a,b) => b.kg - a.kg || b.reps - a.reps)[0];
  const first = hist[0];
  const last = hist[hist.length - 1];
  const progress = first && last && first.kg > 0 ? Math.round(((last.kg - first.kg) / first.kg) * 100) : null;
  const chart = [...sessions].sort((a,b) => a.date.localeCompare(b.date)).flatMap(session => {
    const score = strength?.sessionScores[session.id]?.[toBackendId(exId)];
    return score == null ? [] : [{date: session.date, score}];
  });
  const selectedExercisePoint = chart.find(point => point.date === selectedExerciseDate);
  const maxExerciseScore = chart.length ? Math.max(...chart.map(point => point.score)) : null;
  const current = strength?.exercises.find((e) => e.exerciseId === toBackendId(exId)) ?? null;


  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <Pressable onPress={onBack} style={styles.circleBtn} accessibilityLabel={backLabel}>
          <Feather name="chevron-left" size={22} color={colors.text} />
        </Pressable>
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

      <View style={styles.tiles}>
        <Tile label="Best set" value={pr ? `${formatKg(pr.kg)} kg × ${pr.reps}` : '—'} />
        <Tile label="Heaviest set" value={heaviest ? `${formatKg(heaviest.kg)} kg × ${heaviest.reps}` : '—'} />
        <Tile
          label="Progress"
          value={progress === null ? '—' : `${progress >= 0 ? '+' : ''}${progress}%`}
          color={progress !== null && progress >= 0 ? colors.limeDark : undefined}
          icon={progress !== null}
        />
      </View>

      {current && (
        <View style={[card, {padding:16,gap:8}]}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
            <Text style={styles.scoreLabel}>Strength Score</Text>
            {maxExerciseScore !== null && <Text style={styles.exScoreSub}>Max {formatScore(maxExerciseScore)} pts</Text>}
          </View>
          <View style={styles.scoreRow} accessibilityLiveRegion="polite">
            <Text style={styles.score}>{formatScore(selectedExercisePoint?.score ?? current.score)}</Text>
            <Text style={styles.scoreOf}>/100</Text>
          </View>
          <Text style={styles.exScoreSub}>{selectedExercisePoint ? 'Selected session' : 'Latest scored session'}{current.stale ? ' · not trained for 90+ days' : ''}</Text>
          <Text style={[styles.exScoreSub,{fontStyle:'italic'}]}>Based on bodyweight and sex-specific benchmarks.</Text>
          {chart.length > 0 && <InteractiveStrengthChart data={chart} selectedDate={selectedExerciseDate} onSelectDate={setSelectedExerciseDate} />}
        </View>
      )}

      <Text style={styles.section}>Workout History</Text>
      {!exerciseSessions.length && <Text style={styles.chartNote}>Your set history will appear here after you finish a workout.</Text>}
      <View style={{ gap: 8 }}>
        {exerciseSessions.map((session, index) => {
          const sets = session.exercises.filter(e => e.exId === exId).flatMap(e => e.sets);
          const id = toBackendId(exId);
          const score = strength?.sessionScores[session.id]?.[id];
          const previous = exerciseSessions.slice(index + 1).find(s => strength?.sessionScores[s.id]?.[id] != null);
          const previousScore = previous ? strength?.sessionScores[previous.id]?.[id] : undefined;
          const delta = score != null && previousScore != null ? Math.round((score - previousScore) * 10) / 10 : null;
          const color = delta == null || delta === 0 ? colors.text2 : delta > 0 ? colors.limeDark : colors.danger;
          return <View key={session.id} style={[card, {padding:14,borderRadius:18,gap:10}]}>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
              <View style={{flex:1,flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}}>
                <Text style={styles.histDate}>{longLabel(session.date)}</Text>
                <View style={{backgroundColor:colors.lime,borderRadius:8,paddingHorizontal:8,paddingVertical:3}}><Text style={{fontFamily:font.semibold,fontSize:12,color:colors.ink}}>{sets.length} {sets.length === 1 ? 'set' : 'sets'}</Text></View>
              </View>
              <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
                {delta != null && <Feather name={delta > 0 ? 'trending-up' : delta < 0 ? 'trending-down' : 'minus'} size={13} color={color} />}
                <Text style={[styles.deltaText,{color}]}>{delta != null ? `${delta > 0 ? '+' : ''}${formatScore(delta)} pts` : score != null ? `${formatScore(score)} pts · first` : 'Not scored'}</Text>
              </View>
            </View>
            <View style={{borderTopWidth:1,borderTopColor:colors.line,paddingTop:10,flexDirection:'row',flexWrap:'wrap',gap:6}}>
              {sets.map((set, i) => <View key={i} accessibilityLabel={`Set ${i + 1}: ${set.kg} kilograms, ${set.reps} reps${set.type === 'warmup' ? ', warm-up' : set.type === 'drop' ? ', drop set' : ''}`} style={{backgroundColor:'transparent',borderWidth:1,borderColor:colors.line,borderRadius:8,paddingHorizontal:9,paddingVertical:7}}>
                <Text style={{fontFamily:font.semibold,fontSize:12,color:colors.text}}>{formatKg(set.kg)} kg × {set.reps} {set.reps === 1 ? 'rep' : 'reps'}{set.type === 'warmup' ? ' · W' : set.type === 'drop' ? ' · D' : ''}</Text>
              </View>)}
            </View>
          </View>;
        })}
      </View>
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
        <Text style={[styles.tileValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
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
  infoPlain: { backgroundColor: 'transparent', padding: 0, borderWidth: 0, marginTop: 0 },
  exItemScore: { flexShrink: 0, minWidth: 44, justifyContent: 'center', backgroundColor: colors.lime, borderColor: '#000000' },
  exItemScoreText: { fontFamily: font.extrabold, fontSize: 12.5, color: colors.ink, fontVariant: ['tabular-nums'] },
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
  pageIntro: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.text2, marginTop: -6, marginBottom: 2 },
  overviewRow: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: 20, backgroundColor: colors.card, paddingVertical: 10 },
  overviewStat: { flex: 1, alignItems: 'center', gap: 3 },
  overviewValue: { fontFamily: font.black, fontSize: 22, color: colors.text, letterSpacing: -0.5 },
  overviewLabel: { fontFamily: font.medium, fontSize: 11, color: colors.text2 },
  startCard: { padding: 22, gap: 16, backgroundColor: colors.lavenderSoft, borderColor: colors.lavender },
  startIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  startTitle: { fontFamily: font.black, fontSize: 29, lineHeight: 33, letterSpacing: -0.7, color: colors.text },
  startDescription: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.text2 },
  startSteps: { gap: 11, paddingVertical: 4 },
  startStep: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  stepNumber: { width: 24, height: 24, borderRadius: 8, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontFamily: font.bold, fontSize: 12, color: colors.text2 },
  startStepText: { flex: 1, fontFamily: font.medium, fontSize: 13, color: colors.text },
  startAction: { backgroundColor: colors.lime, borderRadius: radius.pill, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, paddingVertical: 14 },
  startActionText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  baselineRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  baselineText: { flex: 1, fontFamily: font.medium, fontSize: 12, color: colors.text2 },
  emptyHistory: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 18, padding: 22, gap: 10 },
  emptyHistoryTitle: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  emptyHistoryText: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.text2 },
  lockedScoreCard: { padding: 16, gap: 14 },
  lockedScoreHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lockedScoreIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  lockedScoreDescription: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.text2 },
  lockedScoreGroups: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  lockedScoreGroup: { flex: 1, minWidth: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, paddingHorizontal: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 12 },
  lockedScoreGroupText: { fontFamily: font.semibold, fontSize: 12, color: colors.text2 },
  measureNoticeTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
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
  scoreChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line, marginRight: 0 },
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

  day: { gap: 8, padding: 16, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTitle: { fontFamily: font.extrabold, fontSize: 17, color: colors.text, letterSpacing: -0.2 },
  dayBody: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dayBodyText: { fontFamily: font.medium, fontSize: 12, color: colors.text2, marginRight: 0 },
  dayMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  workoutTag: { paddingVertical: 2 },
  workoutTagText: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text },
  dayMetaText: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2 },
  exList: { gap: 0, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
  exRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 12 },
  exRowSeparator: { borderTopWidth: 1, borderTopColor: colors.line, borderStyle: 'dashed' },
  exName: { fontFamily: font.semibold, fontSize: 14, color: colors.text },
  exSets: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 3, width: 74, justifyContent: 'flex-end' },
  deltaText: { fontFamily: font.bold, fontSize: 12.5 },
  deltaNone: { fontFamily: font.medium, fontSize: 13, color: colors.text3 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  moreText: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  empty: { fontFamily: font.medium, fontSize: 14, color: colors.text2, textAlign: 'center', paddingVertical: 20 },

  exportError: { fontFamily: font.medium, fontSize: 12, color: colors.danger, lineHeight: 18 },
  exerciseStats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  prText: { fontFamily: font.bold, fontSize: 12.5, color: colors.text },
  section: { fontFamily: font.extrabold, fontSize: 17, color: colors.text, letterSpacing: -0.2, marginTop: 4 },
  exItem: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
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
  tileValue: { fontFamily: font.black, fontSize: 17, color: colors.text, letterSpacing: -0.6, flexShrink: 1 },
  tileUnit: { fontFamily: font.semibold, fontSize: 13, color: colors.text2 },
  chartLabel: { fontFamily: font.semibold, fontSize: 12.5, color: colors.text2, marginBottom: 6 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  histIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  histDate: { fontFamily: font.bold, fontSize: 15.5, color: colors.text },
  histMeta: { fontFamily: font.medium, fontSize: 12.5, color: colors.text2, marginTop: 1 },
  histKg: { fontFamily: font.extrabold, fontSize: 16, color: colors.text },
  footnote: { fontFamily: font.regular, fontSize: 11.5, color: colors.text3, lineHeight: 16 },
}));
