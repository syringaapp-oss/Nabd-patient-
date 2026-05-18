/**
 * Reactive calendar helper.
 * - Gregorian (default) uses native Intl with ar-SA locale (still Gregorian numerals/months).
 * - Hijri (optional) uses Intl 'islamic-umalqura' calendar via ar-SA-u-ca-islamic-umalqura.
 *
 * The preference is stored in support settings as `calendar = 'gregorian' | 'hijri'`.
 * Read once from AsyncStorage on app boot and refreshed on settings change via
 * `setCalendarPref()`. Kept intentionally lightweight — no heavy libraries.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type CalendarPref = 'gregorian' | 'hijri';
const KEY = 'nabd_calendar_pref';

let current: CalendarPref = 'gregorian';
let bootDone = false;

export async function bootCalendarPref() {
  if (bootDone) return current;
  try {
    const v = (await AsyncStorage.getItem(KEY)) as CalendarPref | null;
    if (v === 'hijri' || v === 'gregorian') current = v;
  } catch {}
  bootDone = true;
  return current;
}

export function getCalendarPref(): CalendarPref { return current; }

export async function setCalendarPref(p: CalendarPref) {
  current = p;
  try { await AsyncStorage.setItem(KEY, p); } catch {}
}

export function formatDate(d: Date | string | number | undefined | null, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }): string {
  if (!d) return '';
  const date = typeof d === 'string' || typeof d === 'number' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '';
  try {
    if (current === 'hijri') {
      return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura' as any, { ...opts, calendar: 'islamic-umalqura' as any }).format(date);
    }
    return new Intl.DateTimeFormat('ar-SA', opts).format(date);
  } catch {
    return date.toLocaleString('ar-SA');
  }
}

export function formatDateTime(d: Date | string | number | undefined | null): string {
  return formatDate(d, { dateStyle: 'short', timeStyle: 'short' });
}

/** Returns a short "DD/MM/YYYY HH:mm" style with both calendars on one line when relevant. */
export function formatDateDual(d: Date | string | number | undefined | null): string {
  if (!d) return '';
  const date = typeof d === 'string' || typeof d === 'number' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '';
  const primary = formatDateTime(date);
  // When pref is gregorian we don’t bother showing hijri inline.
  if (current === 'gregorian') return primary;
  // When pref is hijri, also show gregorian small as fallback for clarity.
  try {
    const gregorian = new Intl.DateTimeFormat('en-GB', { dateStyle: 'short' }).format(date);
    return `${primary} • ${gregorian}`;
  } catch { return primary; }
}
