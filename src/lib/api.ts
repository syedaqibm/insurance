// On web, relative URLs hit the same Expo server. On a phone (Expo Go),
// set EXPO_PUBLIC_API_ORIGIN to http://<your-mac-lan-ip>:8081 in .env.
export function apiUrl(path: string): string {
  const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? '';
  return `${origin}${path}`;
}
