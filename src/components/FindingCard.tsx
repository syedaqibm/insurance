import { StyleSheet, Text, View } from 'react-native';
import type { Finding } from '../core/types';
import { presentFinding } from './findingPresenter';

export function FindingCard({ finding }: { finding: Finding }) {
  const { badge, amountLabel } = presentFinding(finding);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.badge}>{badge}</Text>
        {amountLabel && <Text style={styles.amount}>{amountLabel}</Text>}
      </View>
      <Text style={styles.title}>{finding.title}</Text>
      <Text style={styles.explanation}>{finding.explanation}</Text>
      <Text style={styles.rule}>Rule: {finding.evidence.ruleId} · Confidence: {finding.confidence}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#121820', borderRadius: 12, padding: 16, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { color: '#C9D3DC', fontWeight: '700' },
  amount: { color: '#E5484D', fontWeight: '900', fontSize: 16 },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  explanation: { color: '#9AA5B1', lineHeight: 20 },
  rule: { color: '#5A6672', fontSize: 11 },
});
