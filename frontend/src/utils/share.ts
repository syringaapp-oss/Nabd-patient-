/**
 * Shareable links utility for entities (medicine / doctor / lab-service / home-care-service).
 * Generates deterministic slugs that are stable and SEO-friendly.
 */

const AR_MAP: Record<string, string> = {
  'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th',
  'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z',
  'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a',
  'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'i', 'ء': '', 'ؤ': 'u',
  'ة': 'a',
};

export function slugify(input: string, maxLen = 60): string {
  if (!input) return 'item';
  let out = '';
  for (const ch of input.toLowerCase()) {
    if (AR_MAP[ch] !== undefined) out += AR_MAP[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else out += '-';
  }
  out = out.replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, maxLen);
  return out || 'item';
}

export function buildSlug(name: string, id: string): string {
  const base = slugify(name);
  const sfx = (id || '').replace(/-/g, '').slice(0, 6).toLowerCase();
  return `${base}-${sfx}`;
}

export type ShareEntityType = 'medicine' | 'doctor' | 'lab-service' | 'home-care-service' | 'facility';

const PUBLIC_BASE = process.env.EXPO_PUBLIC_SHARE_BASE_URL || 'https://nabd.app';

/** Build a shareable URL for an entity. */
export function buildShareUrl(type: ShareEntityType, name: string, id: string): string {
  return `${PUBLIC_BASE}/s/${type}/${buildSlug(name, id)}`;
}

/** Build a deep link (mobile app scheme) for an entity. */
export function buildDeepLink(type: ShareEntityType, id: string): string {
  return `nabd://${type}/${id}`;
}

/** Cross-platform share helper. Uses native Share on RN, navigator.share on web with fallback. */
import { Platform, Share, Alert } from 'react-native';

export async function shareEntity(opts: { type: ShareEntityType; name: string; id: string; tagline?: string }) {
  const url = buildShareUrl(opts.type, opts.name, opts.id);
  const title = `${opts.name} • نبض`;
  const tagline = opts.tagline || 'شاهد على تطبيق نبض';
  const message = `${title}\n${tagline}\n${url}`;
  try {
    if (Platform.OS === 'web') {
      // @ts-ignore
      if (typeof navigator !== 'undefined' && navigator.share) {
        // @ts-ignore
        await navigator.share({ title, text: tagline, url });
        return { ok: true, source: 'navigator.share' };
      }
      // @ts-ignore
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        // @ts-ignore
        await navigator.clipboard.writeText(url);
        Alert.alert('تم نسخ الرابط', url);
        return { ok: true, source: 'clipboard' };
      }
      return { ok: false, source: 'unsupported', url };
    }
    const res = await Share.share({ title, message });
    return { ok: res.action !== 'dismissedAction', source: 'native' };
  } catch (e: any) {
    return { ok: false, source: 'error', error: e?.message };
  }
}
