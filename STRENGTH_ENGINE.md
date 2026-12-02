# GymStreaks Strength Engine (V1)

Status: Experimental / internal testing. The CSV contains draft benchmarks, not scientifically validated population percentiles.

## Purpose

Implement two reusable, deterministic functions in TypeScript (compatible with React Native / Expo and a future backend):

- `calculateExerciseScore(exerciseId, profile, sets, benchmarks)` — score a workout's performance for a specific exercise, nominally out of 100.
- `calculateOverallScore(latestScores, benchmarks, options)` — aggregate strength across four body groups, nominally out of 1,000.

Scores above 100 (or 1,000 overall) are possible and may be labelled **Ultra Human**. These are relative performance indices, not percentiles, medical assessments or measurements of isolated muscle force.

## 1. Benchmark data

Use `gymstreaks_benchmarks.csv` as the source of truth. Do not hardcode a separate benchmark table inside the scoring functions. Parse the CSV using a proper CSV parser (quoted fields contain commas), convert numeric fields to numbers and index rows by `exercise_id`. This can be done at build time, generating JSON for Expo; the calculation functions do not need filesystem access.

Relevant CSV columns:

| Field | Meaning |
|---|---|
| `exercise_id` | Stable exercise ID, e.g. `lat-pulldown` |
| `metric` | `kg_8rep_equivalent`, `system_kg_8rep_equivalent`, `strict_reps`, or `unrated` |
| `male_15`, `male_50`, `male_85` | Male benchmark anchors |
| `female_15`, `female_50`, `female_85` | Female benchmark anchors |
| `reference_male_kg`, `reference_female_kg` | Reference bodyweight, normally 72 and 60 kg |
| `reference_age`, `reference_reps`, `reference_sets` | Reference protocol (normally age 23, 8 reps, 3 sets for weighted lifts) |
| `bodyweight_exponent`, `height_exponent` | Normalization metadata (0.67 and 0 for weighted lifts in the current CSV) |
| `load_convention` | How weight must be logged (total bar, per hand, displayed resistance, etc.) |
| `movement_candidate` | `chest`, `back`, `shoulder_arms`, `legs`, or `accessory` (the legacy column name is retained) |
| `overall_eligible_now` | Whether a lift is approved for the overall score |
| `status`, `notes`, `research_reference` | Calibration status, limitations and research context |

The current CSV has 143 rows: 99 external-weight, 3 weighted-bodyweight, 9 strict-repetition, and 32 unrated exercises. All overall eligibility flags are currently `False`. Do not silently enable these in production. An explicit internal preview option is provided below.

## 2. Exercise score formula

### Inputs

User profile: bodyweight (kg), height (cm), age (years), sex used for benchmark selection. Workout input: a list of completed working sets, each containing weight (kg) and reps. Store actual individual sets, not just total volume. Exclude warmups and incomplete sets.

Missing personal attributes can use disclosed defaults: male reference cohort, its reference bodyweight, 173 cm, age 23. Mark the result as using defaults. Explicit invalid inputs must be rejected, not silently replaced. V1 uses adult benchmarks only (age 18+).

### Step A — estimated 1RM

For each eligible working set of 1–10 reps:

```text
E_i = weight_i                         if reps_i == 1
E_i = weight_i * (1 + reps_i / 30)     otherwise
E = max(E_i)
```

For weighted pull-ups/dips/chin-ups (`system_kg_8rep_equivalent`), use bodyweight + added weight as the load. For other weighted exercises, use the CSV load convention directly. Do not apply an additional generic machine multiplier. Higher-rep sets are logged but excluded from this estimate.

### Step B — normalize to reference profile

```text
X = E / (1 + reference_reps / 30)
      * (reference_bodyweight / user_bodyweight)^bodyweight_exponent
```

This converts estimated 1RM to an equivalent reference-profile working weight. Select sex-specific anchors. The reference age is metadata; age and height are accepted inputs but do not alter V1 scores because the CSV lacks validated age/height adjustment curves. Do not invent these coefficients. Heavier people generally receive lower relative scores for identical external loads; height alone does not affect the score.

### Step C — interpolate between three anchors

Let `L`, `M`, `U` be the 15-, 50-, and 85-point weights, with `0 < L < M < U`.

```text
X < L:       S = 15 * X / L
L <= X < M:  S = 15 + 35 * (X - L) / (M - L)
M <= X < U:  S = 50 + 35 * (X - M) / (U - M)
X >= U:      S = 85 + 15 * (X - U) / (U - M)
```

The last segment has a reduced slope and permits scores above 100. For the barbell curl anchors (5, 20, 40 kg), 60 kg at the reference protocol yields 100. This three-anchor curve replaces the earlier detailed curl curve; it intentionally does not reproduce all of its intermediate values.

### Step D — working-set multiplier

Count eligible sets with estimated 1RM at least 85% of the best set. Apply the multiplier to the interpolated score:

| Comparable sets | Multiplier |
|---:|---:|
| 1 | 0.94 |
| 2 | 0.97 |
| 3 | 1.00 |
| 4 | 1.02 |
| 5 | 1.03 |
| 6+ | 1.04 |

`finalScore = S * multiplier`

This is a small experimental repeatability bonus, not a validated maximal-strength adjustment. Additional light sets do not increase it. Training volume remains a separate metric.

### Other metrics

- `strict_reps`: interpolate the best strict unweighted set's repetition count directly against the sex-specific anchors; no e1RM, bodyweight normalization or set multiplier. Label as **performance score**, not maximal strength. Exclude from overall strength for V1.
- `unrated`: return no score (`null`), not zero. Continue logging workout history and personal progress.

## 3. Overall strength score (1,000-point scale)

Use four fixed body groups, each contributing 250 points at a category score of 100:

| Category | Examples |
|---|---|
| Chest | Bench press, chest fly |
| Back | Lat pulldown, barbell row |
| Shoulder & Arms | Overhead press, curl, triceps extension |
| Legs | Squat, deadlift, leg curl, calf raise |

For each eligible exercise ID, keep one current strength score (the latest valid session score). For each category, take the arithmetic mean of its distinct eligible exercise scores. The number of workouts or repeated copies of an exercise cannot add points directly. Each exercise belongs to one primary group, including supported weighted isolation exercises. Curls and lateral raises count toward Shoulder & Arms; squat and deadlift both count toward Legs. Core remains accessory and does not contribute to the overall score. Strict-repetition and unrated exercises cannot unlock a group.

```text
Overall = 2.5 * (Chest + Back + ShoulderArms + Legs)
Coverage = number of measured categories / 4 * 100
```

If a category is missing, return `score: null`, show coverage and known contribution separately. Never assume that missing data means weak muscles. A complete score and graph require all four groups: at least one distinct eligible exercise with a valid scored session in each. One completed weighted working set of 1–10 reps can qualify. Missing groups are named in the unlock message; never plot known contribution as overall history. Plot only complete historical scores using the lime line, soft area fill, dashed grid and date labels, with small point markers. Touch or horizontal drag selects the nearest recorded point, including hidden markers, and shows its score and exact workout date with a crosshair. Use a compact header row with the selected date on the left and “Drag to inspect” on the right. Update the main strength score and its gain since the first score for the selected date; do not show a separate score tooltip on the graph. Keep all history visible without a zoom toolbar or point-count caption. Marker density is capped at 60 without dropping points from the line or selection. Show Chest, Back, Arms and Legs in a single row. Arms is the display label for the combined Shoulder & Arms scoring group; shoulder exercises still contribute. Scores may exceed 1,000 only if the aggregate exceeds the nominal reference scale. Confirm extreme logs before scoring.

Adding exercises with identical scores does not increase a category's score, although adding a stronger or weaker distinct exercise can change its mean. This is a V1 proxy, not a routine-independent physiological measurement. Do not compare preview scores as if validated.

## 4. Reference TypeScript implementation

The following functions are pure and dependency-free. CSV parsing and persistence belong outside the engine. The type `BenchmarkRow` assumes raw CSV cells are strings; the conversion helper also accepts JSON numeric cells. Use full precision internally; round only for display.

```typescript
type Sex = 'male' | 'female';
type Metric = 'kg_8rep_equivalent' | 'system_kg_8rep_equivalent'
  | 'strict_reps' | 'unrated';
type Group = 'chest' | 'back' | 'shoulder_arms' | 'legs';
type Cell = string | number | boolean | null | undefined;
type BenchmarkRow = Record<string, Cell> & { exercise_id: string };
type Benchmarks = ReadonlyMap<string, BenchmarkRow>;

interface Profile {
  bodyweightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: Sex;
}
interface WorkingSet {
  weightKg: number; // external load; added weight for weighted pull-ups/dips
  reps: number;
  completed?: boolean; // omitted means completed
  warmup?: boolean;
}
interface ExerciseScore {
  exerciseId: string;
  score: number;
  baseScore: number;
  estimated1RM: number | null;
  normalizedPerformance: number;
  qualifyingSets: number;
  setMultiplier: number;
  metric: Metric;
  defaultFields: string[];
}

function numeric(v: Cell): number {
  if (typeof v !== 'number' && typeof v !== 'string') return NaN;
  if (typeof v === 'string' && !v.trim()) return NaN;
  return Number(v);
}
function positive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}
function interpolate(x: number, l: number, m: number, u: number): number {
  if (x < l) return 15 * x / l;
  if (x < m) return 15 + 35 * (x - l) / (m - l);
  if (x < u) return 50 + 35 * (x - m) / (u - m);
  return 85 + 15 * (x - u) / (u - m);
}

export function calculateExerciseScore(
  exerciseId: string,
  profile: Profile,
  sets: readonly WorkingSet[],
  benchmarks: Benchmarks,
): ExerciseScore | null {
  const row = benchmarks.get(exerciseId);
  if (!row) return null;
  const metric = row.metric as Metric;
  if (!['kg_8rep_equivalent', 'system_kg_8rep_equivalent',
        'strict_reps'].includes(metric)) return null;

  const sex = profile.sex ?? 'male';
  if (sex !== 'male' && sex !== 'female') return null;
  const refBw = numeric(row[`reference_${sex}_kg`]);
  const bw = profile.bodyweightKg ?? refBw;
  const age = profile.age ?? 23;
  const height = profile.heightCm ?? 173;
  if (!positive(refBw) || !positive(bw) || !positive(height) ||
      !Number.isFinite(age) || age < 18) return null;
  const defaultFields = (['sex', 'bodyweightKg', 'age', 'heightCm'] as const)
    .filter(k => profile[k] == null);

  const [l, m, u] = [15, 50, 85].map(n => numeric(row[`${sex}_${n}`]));
  if (![l, m, u].every(positive) || !(l < m && m < u)) return null;
  const eligible = sets.filter(s => s.completed !== false && !s.warmup &&
    Number.isInteger(s.reps) && s.reps >= 1 &&
    Number.isFinite(s.weightKg) && s.weightKg >= 0);

  let x: number, e1rm: number | null = null, count: number, multiplier = 1;
  if (metric === 'strict_reps') {
    const strict = eligible.filter(s => s.weightKg === 0);
    if (!strict.length) return null;
    x = Math.max(...strict.map(s => s.reps));
    count = 1;
  } else {
    const p = numeric(row.bodyweight_exponent);
    const refReps = numeric(row.reference_reps);
    // V1 supports the existing CSV's eight-rep / three-set protocol.
    if (!Number.isFinite(p) || p < 0 || refReps !== 8 ||
        numeric(row.reference_sets) !== 3) return null;
    const estimates = eligible.filter(s => s.reps <= 10).map(s => {
      const load = s.weightKg + (metric === 'system_kg_8rep_equivalent' ? bw : 0);
      return load * (s.reps === 1 ? 1 : 1 + s.reps / 30);
    }).filter(positive);
    if (!estimates.length) return null;
    e1rm = Math.max(...estimates);
    count = estimates.filter(e => e >= 0.85 * e1rm!).length;
    multiplier = [0.94, 0.97, 1, 1.02, 1.03, 1.04][Math.min(count, 6) - 1];
    x = e1rm / (1 + refReps / 30) * Math.pow(refBw / bw, p);
  }
  const baseScore = interpolate(x, l, m, u);
  const score = baseScore * multiplier;
  if (!Number.isFinite(score)) return null;
  return { exerciseId, score, baseScore, estimated1RM: e1rm,
    normalizedPerformance: x, qualifyingSets: count, setMultiplier: multiplier,
    metric, defaultFields };
}

// Input: one current (latest-session) score per exercise ID.
export function calculateOverallScore(
  latestScores: readonly ExerciseScore[],
  benchmarks: Benchmarks,
  options: { allowExperimental?: boolean } = {},
) {
  const groups: Record<Group, number[]> = { chest: [], back: [], shoulder_arms: [], legs: [] };
  // Last occurrence wins; callers should pass one current score per ID.
  const unique = new Map(latestScores.map(s => [s.exerciseId, s]));
  let usedExperimental = false;
  let usedDefaults = false;
  for (const s of unique.values()) {
    const row = benchmarks.get(s.exerciseId);
    if (!row || !Number.isFinite(s.score) || s.score < 0) continue;
    const group = row.movement_candidate as Group;
    if (!Object.prototype.hasOwnProperty.call(groups, group)) continue;
    if (row.metric !== 'kg_8rep_equivalent' && row.metric !== 'system_kg_8rep_equivalent') continue;
    if (s.metric !== row.metric) continue;
    const approved = String(row.overall_eligible_now).toLowerCase() === 'true';
    if (!approved && !options.allowExperimental) continue;
    if (!approved) usedExperimental = true;
    if (s.defaultFields.length) usedDefaults = true;
    groups[group].push(s.score);
  }
  const keys: Group[] = ['chest', 'back', 'shoulder_arms', 'legs'];
  const categoryScores = {} as Record<Group, number | null>;
  for (const g of keys) {
    const a = groups[g];
    categoryScores[g] = a.length ? a.reduce((sum, v) => sum + v, 0) / a.length : null;
  }
  const measured = keys.filter(g => categoryScores[g] !== null);
  const knownContribution = 2.5 * measured.reduce((sum, g) => sum + categoryScores[g]!, 0);
  return {
    score: measured.length === 4 ? knownContribution : null,
    categoryScores,
    coveragePct: measured.length * 25,
    knownContribution,
    provisional: measured.length !== 4 || usedExperimental || usedDefaults,
    experimental: usedExperimental,
  };
}
```

## 5. Usage examples

```typescript
// parsedRows comes from gymstreaks_benchmarks.csv (or generated JSON).
const benchmarks = new Map(parsedRows.map(row => [row.exercise_id, row]));
const profile = { bodyweightKg: 72, heightCm: 173, age: 23, sex: 'male' as const };
const threeSets = (weightKg: number, reps = 8) =>
  Array.from({ length: 3 }, () => ({ weightKg, reps }));

const curl = calculateExerciseScore('barbell-curl', profile, threeSets(20), benchmarks);
// score = 50; estimated1RM = 25.333...

const pulldown = calculateExerciseScore('lat-pulldown', profile, threeSets(43), benchmarks);
// score = 50; estimated1RM = 54.466...

const sessions = [
  ['barbell-bench-press', 45],
  ['lat-pulldown', 43],
  ['back-squat', 60],
  ['overhead-press', 30],
] as const;
const currentScores = sessions.map(([id, weight]) =>
  calculateExerciseScore(id, profile, threeSets(weight), benchmarks)
).filter((s): s is ExerciseScore => s !== null);

const preview = calculateOverallScore(currentScores, benchmarks, { allowExperimental: true });
// score = 500, coveragePct = 100, provisional = true
const production = calculateOverallScore(currentScores, benchmarks);
// score = null, coveragePct = 0 (current CSV has no approved overall rows)
```

### Regression examples

| Profile and exercise | Expected score |
|---|---:|
| Male, 72 kg; barbell curl 5 kg × 8 × 3 | 15 |
| Male, 72 kg; barbell curl 20 kg × 8 × 3 | 50 |
| Male, 72 kg; barbell curl 40 kg × 8 × 3 | 85 |
| Same 40 kg curl, 2 sets | 82.45 |
| Male, 72 kg; lat pulldown 43 kg × 8 × 3 | 50 |
| Male, 70 kg; lat pulldown 23 kg × 6 × 3 | 24.0058 |
| Male, 70 kg; lat pulldown 43 kg × 6 × 3 | 48.1413 |
| Only one measured body category in preview | No overall score; coverage 25% |
| Four measured body categories each scoring 50 in preview | 500; coverage 100% |
| Unknown or unrated exercise | null |

## 6. Integration and historical charts

- Keep the engine in a shared TypeScript module, with no React hooks or UI dependencies. Suggested location today: `frontend/src/strength/`.
- Recalculate exercise scores when workouts are completed or edited. Save the raw sets, profile snapshot (including defaults), equipment convention, benchmark version and formula version.
- For overall history, maintain the latest scored exercise values as of each workout date; use no future data. Do not penalize rest days. Flag old observations as stale (a suggested initial threshold is 90 days), rather than inventing strength loss.
- For individual progression charts, use session scores; for overall progression, use the aggregate. Show the overall graph only after full coverage; omit incomplete historical points. Bodyweight or benchmark changes may change the score independently of lifting performance.
- Preserve historical body measurements and benchmark versions. If rebuilding a historical series with a newer model, recompute the entire series consistently and label it.
- Confirm implausible weights, unit mistakes and unusually large jumps before scoring. This sample does not implement equipment-specific plausibility limits or persistence.
- Round exercise scores to one decimal and overall scores to the nearest integer for display. Do not round intermediate calculations.
- Optional future muscle-group scores: aggregate distinct eligible exercises with predefined muscle contribution weights, report coverage, and do not equate a muscle score with isolated muscle force.

## 7. Calibration and limitations

The CSV is the experimental configuration, not an independently validated dataset. Female anchors are heuristic; cable/machine weights vary across equipment; the bodyweight exponent, set multiplier and score interpolation require validation. The 50 anchor is a product reference, not a measured population median. Height and age adjustment remain neutral for V1. Use consistent technique, load conventions and comparable equipment. Do not enable overall eligibility until benchmarks are reviewed. Keep source licensing and benchmark provenance documented when updating the CSV.

## Exercise load controls and starting values

`frontend/src/exerciseLoadMetadata.json` is the per-exercise load-control document, keyed by stable catalog ID. Each entry records `loadConvention` and `weightStepKg`. Current UI defaults are 2.5 kg for barbell/other loads, 2 kg per dumbbell/kettlebell, and 5 kg for cable/machine stacks. These are editable UI increments, not claims about every gym's equipment. Users can type a precise load instead. Newly registered exercises without metadata fall back to 2.5 kg.

Starting a workout prefers the most recently logged set of the same type and position, then the plan target. A newly added exercise uses a previous working load and rep count when available, otherwise a personalized experimental suggestion. Zero external load is valid. Suggestions use sex, bodyweight and experience; height has no validated universal coefficient and is not used to alter the load. These are starting estimates, not a prescription or a tested maximum.

## Temporary production sample-data entry

Entering `admin` in both email and password fields opens the A–D sample-data picker locally. This does not call Supabase sign-in, create an authenticated session, grant backend permissions, or provide access to user records. Sample edits remain separate from signed-in data. Remove the `onDeveloperDemo` entry and `developerDemo` gate in AuthScreen/App when this temporary preview route is no longer needed. It is a publicly discoverable preview shortcut, not an administrator authentication mechanism.

## Daily View styling experiment

Daily workout entries use compact bordered cards, matching the other app pages. Each exercise shows its name and logged set summary on the left, with score change on the right. Session records and score comparisons are unchanged. This is a presentation-only experiment.

Exercise PRs use the single completed working set with the highest weight × reps, excluding warm-ups. Display the actual weight and reps; this is a set-work record, separate from the strength score and estimated 1RM. Current scores use the latest scored session, including decreases.
