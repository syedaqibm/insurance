import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getResult } from '../src/app-state/resultStore';
import { FindingCard } from '../src/components/FindingCard';
import { RageScoreBadge } from '../src/components/RageScoreBadge';
import { formatMoney } from '../src/core/money';

export default function Results() {
  const router = useRouter();
  const result = getResult();

  if (!result) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No scan yet.</Text>
        <Pressable onPress={() => router.replace('/')}>
          <Text style={styles.link}>Scan a bill</Text>
        </Pressable>
      </View>
    );
  }

  const totalSuspicious = result.findings.reduce((acc, f) => acc + (f.estimatedRecoverable ?? 0), 0);

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={result.findings}
      keyExtractor={(f, i) => `${f.detectorId}-${i}`}
      ListHeaderComponent={
        <View style={styles.header}>
          <RageScoreBadge score={result.rageScore} />
          <Text style={styles.total}>
            {result.findings.length} finding{result.findings.length === 1 ? '' : 's'}
            {totalSuspicious > 0 ? ` · ${formatMoney(totalSuspicious, result.bill.currency)} worth checking` : ''}
          </Text>
        </View>
      }
      renderItem={({ item }) => <FindingCard finding={item} />}
      ListEmptyComponent={
        <Text style={styles.clean}>No red flags found. That's genuinely good news.</Text>
      }
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: '#0B0F14' },
  content: { padding: 16, gap: 0, paddingBottom: 48 },
  header: { gap: 12, marginBottom: 16 },
  total: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  clean: { color: '#9AA5B1', textAlign: 'center', marginTop: 24 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#0B0F14' },
  emptyText: { color: '#9AA5B1' },
  link: { color: '#E5484D', fontWeight: '700' },
});
