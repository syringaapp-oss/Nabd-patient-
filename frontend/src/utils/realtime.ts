import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Lightweight SSE subscription with auto-reconnect + polling fallback.
 * On native Expo where EventSource isn't built-in, we degrade to polling.
 */
export function useRealtimeBooking(type?: string | null, id?: string | null, pollFn?: () => void | Promise<void>, intervalMs = 12000) {
  const [connected, setConnected] = useState(false);
  const esRef = useRef<any>(null);
  const pollRef = useRef<any>(null);

  useEffect(() => {
    if (!type || !id) return;
    let stopped = false;
    const cleanup = () => {
      if (esRef.current) { try { esRef.current.close(); } catch {} esRef.current = null; }
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    };
    const startPolling = () => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(() => { if (!stopped) pollFn?.(); }, intervalMs);
    };
    if (Platform.OS === 'web' && typeof (globalThis as any).EventSource !== 'undefined') {
      try {
        // We piggy-back on the global EventSource only on the web preview
        const url = `/api/realtime/booking/${type}/${id}`;
        const es = new (globalThis as any).EventSource(url);
        esRef.current = es;
        es.onopen = () => setConnected(true);
        es.onerror = () => { setConnected(false); startPolling(); };
        es.addEventListener('booking.updated', () => pollFn?.());
        es.addEventListener('payment.updated', () => pollFn?.());
        es.addEventListener('provider.location.updated', () => pollFn?.());
      } catch {
        startPolling();
      }
    } else {
      // Native / fallback
      startPolling();
    }
    return () => { stopped = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id]);

  return { connected };
}

/** Register Expo push token if the device exposes one. Best-effort. */
export async function registerPushIfAvailable(api: any) {
  try {
    // Only on real devices is Expo notifications token available; we attempt dynamic require.
    if (Platform.OS === 'web') return;
    const Notifications = require('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: process.env.EXPO_PUBLIC_PROJECT_ID })).data;
    if (!token) return;
    const last = await AsyncStorage.getItem('push_token_last');
    if (last === token) return;
    await api.push.register({ token, provider: 'expo', platform: Platform.OS });
    await AsyncStorage.setItem('push_token_last', token);
  } catch (e) { /* best-effort */ }
}
