import { StyleSheet, Text, View } from 'react-native';
import type { RageScore } from '../core/rageScore';

export function RageScoreBadge({ score }: { score: RageScore }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>RAGE SCORE</Text>
      <Text style={styles.value}>{score.multiple !== null ? `${score.multiple.toFixed(1)}×` : '—'}</Text>
      <Text style={styles.headline}>{score.headline}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1A0E10', borderColor: '#E5484D', borderWidth: 1, borderRadius: 16, padding: 20, alignItems: 'center', gap: 6 },
  label: { color: '#E5484D', fontWeight: '800', letterSpacing: 2, fontSize: 12 },
  value: { color: '#FFFFFF', fontSize: 48, fontWeight: '900' },
  headline: { color: '#C9D3DC', textAlign: 'center' },
});
