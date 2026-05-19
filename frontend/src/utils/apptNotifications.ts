/**
 * Local notification scheduler for consultation appointments.
 * Schedules 3 reminders (24h, 1h, 15m) before the slot.
 * No-op on web. Best-effort on native (skipped if permissions missing).
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = (id: string) => `appt_notif_ids:${id}`;

export async function scheduleAppointmentReminders(opts: {
  apptId: string;
  slotStart: string | Date;
  doctorName?: string;
  serviceType?: 'clinic' | 'video' | 'home';
}): Promise<{ scheduled: number }> {
  try {
    if (Platform.OS === 'web') return { scheduled: 0 };
    const Notifications: any = require('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return { scheduled: 0 };

    // Cancel previously scheduled for the same appt (idempotent re-schedule)
    try {
      const raw = await AsyncStorage.getItem(KEY(opts.apptId));
      if (raw) {
        const ids: string[] = JSON.parse(raw);
        for (const nid of ids) {
          try { await Notifications.cancelScheduledNotificationAsync(nid); } catch {}
        }
      }
    } catch {}

    const start = new Date(opts.slotStart).getTime();
    if (!start || isNaN(start)) return { scheduled: 0 };
    const now = Date.now();
    const offsets = [
      { ms: 24 * 60 * 60 * 1000, label: 'بعد 24 ساعة' },
      { ms: 1 * 60 * 60 * 1000, label: 'بعد ساعة' },
      { ms: 15 * 60 * 1000, label: 'بعد 15 دقيقة' },
    ];

    const newIds: string[] = [];
    const docName = opts.doctorName ? `د. ${opts.doctorName}` : 'طبيبك';
    const titlePrefix = opts.serviceType === 'video' ? 'استشارة فيديو'
      : opts.serviceType === 'home' ? 'زيارة منزلية'
      : 'موعد طبي';

    for (const off of offsets) {
      const triggerMs = start - off.ms;
      if (triggerMs <= now + 3000) continue; // skip past triggers
      const seconds = Math.max(2, Math.floor((triggerMs - now) / 1000));
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `${titlePrefix} مع ${docName}`,
          body: `تذكير ${off.label} — ${new Date(start).toLocaleString('ar-SA', { timeStyle: 'short', dateStyle: 'short' })}`,
          data: { appointment_id: opts.apptId, kind: 'appointment_reminder' },
        },
        trigger: { seconds, channelId: 'appointments' },
      });
      newIds.push(id);
    }
    await AsyncStorage.setItem(KEY(opts.apptId), JSON.stringify(newIds));
    return { scheduled: newIds.length };
  } catch (e) {
    return { scheduled: 0 };
  }
}

export async function cancelAppointmentReminders(apptId: string) {
  try {
    if (Platform.OS === 'web') return;
    const Notifications: any = require('expo-notifications');
    const raw = await AsyncStorage.getItem(KEY(apptId));
    if (raw) {
      const ids: string[] = JSON.parse(raw);
      for (const nid of ids) {
        try { await Notifications.cancelScheduledNotificationAsync(nid); } catch {}
      }
    }
    await AsyncStorage.removeItem(KEY(apptId));
  } catch {}
}
