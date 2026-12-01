import { Text, View } from 'react-native';
import LineChart from './LineChart';
import { longLabel, shortLabel } from '../progress';
import { font, makeStyles } from '../theme';

type Point = { date: string; score: number };

export default function InteractiveStrengthChart({ data, selectedDate, onSelectDate }: { data: Point[]; selectedDate: string | null; onSelectDate: (date: string) => void }) {
  const styles = useStyles();
  const selected = selectedDate ? data.findIndex((point) => point.date === selectedDate) : -1;
  const index = selected >= 0 ? selected : data.length - 1;
  const active = data[index];
  const spansYears = data.length > 1 && data[0].date.slice(0, 4) !== data[data.length - 1].date.slice(0, 4);

  if (!active) return null;

  return (
    <View style={styles.root}>
      <View style={styles.readout}>
        <Text style={styles.date} accessibilityLiveRegion="polite">{longLabel(active.date)}</Text>
        <Text style={styles.hint}>Drag to inspect</Text>
      </View>
      <LineChart
        data={data.map((point) => ({
          label: spansYears ? `${shortLabel(point.date).split(' ')[0]} '${point.date.slice(2, 4)}` : shortLabel(point.date),
          value: point.score,
        }))}
        height={170}
        dotRadius={2.5}
        maxDots={60}
        selectedIndex={selected >= 0 ? index : undefined}
        onSelect={(next) => onSelectDate(data[next].date)}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { gap: 6, marginTop: 6 },
  readout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  date: { fontFamily: font.medium, fontSize: 11.5, color: colors.text2 },
  hint: { fontFamily: font.regular, fontSize: 11.5, color: colors.text3 },
}));
