import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSocketEvent } from '@/src/hooks/useSocket';

/**
 * Booking realtime hook backed by Socket.IO (primary) + light polling fallback.
 * Replaces the old SSE flow which 404'd in production.
 */
export function useRealtimeBooking(type?: string | null, id?: string | null, pollFn?: () => void | Promise<void>, intervalMs = 30000) {
  const [connected, setConnected] = useState(false);
  const pollRef = useRef<any>(null);

  // Map booking kind to the right socket event name
  const eventName = type === 'pharmacy' ? 'order_event' :
    (type === 'lab' || type === 'radiology') ? 'booking_event' :
    (type === 'nursing' || type === 'home_care') ? 'booking_event' :
    'appointment_event';

  useSocketEvent(eventName as any, (payload: any) => {
    if (!type || !id) return;
    const matches = payload?.id === String(id) || payload?.order_id === String(id) || payload?.booking_id === String(id);
    if (matches) { setConnected(true); pollFn?.(); }
  });

  useEffect(() => {
    if (!type || !id) return;
    // Light fallback poll (was 12s — now 30s)
    pollRef.current = setInterval(() => pollFn?.(), intervalMs);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id, intervalMs]);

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
