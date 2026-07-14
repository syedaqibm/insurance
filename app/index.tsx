import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { setResult } from '../src/app-state/resultStore';
import { apiUrl } from '../src/lib/api';
import type { AnalyzeResult, ScanImage } from '../src/server/analyze';

async function pickImages(useCamera: boolean): Promise<ScanImage[]> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    base64: true,
    allowsMultipleSelection: !useCamera,
  };
  const result = useCamera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return [];
  return result.assets
    .filter((a) => a.base64)
    .map((a) => ({ base64: a.base64 as string, mediaType: 'image/jpeg' as const }));
}

export default function Home() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const scan = async (useCamera: boolean) => {
    if (useCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Enable camera access to scan your bill.');
        return;
      }
    }
    const images = await pickImages(useCamera);
    if (images.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ market: 'US', images }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Analysis failed');
      setResult(json as AnalyzeResult);
      // Cast: expo-router's typed routes (app.json experiments.typedRoutes) can only
      // validate '/results' once Task 13 adds app/results.tsx. Safe to drop then.
      router.push('/results' as Parameters<typeof router.push>[0]);
    } catch (e) {
      Alert.alert('Scan failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>BillShield</Text>
      <Text style={styles.subtitle}>
        Medical bills are wrong more often than you think. Snap yours — we'll check it.
      </Text>
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator size="large" />
          <Text style={styles.busyText}>Reading your bill line by line…</Text>
        </View>
      ) : (
        <>
          <Pressable style={styles.primary} onPress={() => scan(true)}>
            <Text style={styles.primaryText}>📸 Scan a bill</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => scan(false)}>
            <Text style={styles.secondaryText}>Choose from photos</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: '#0B0F14' },
  title: { fontSize: 40, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#9AA5B1', textAlign: 'center', marginBottom: 24 },
  primary: { backgroundColor: '#E5484D', borderRadius: 16, padding: 18, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  secondary: { borderColor: '#3A4653', borderWidth: 1, borderRadius: 16, padding: 18, alignItems: 'center' },
  secondaryText: { color: '#C9D3DC', fontSize: 16 },
  busy: { alignItems: 'center', gap: 12 },
  busyText: { color: '#9AA5B1' },
});
