/**
 * Input validators used across forms.
 * Returns a string error message (empty string == valid).
 */
export const v = {
  required: (val: any, label = 'هذا الحقل') => (!val || (typeof val === 'string' && !val.trim()) ? `${label} إجباري` : ''),
  phoneSA: (val: string) => {
    if (!val) return 'الجوال إجباري';
    const clean = val.replace(/\s|-/g, '');
    if (!/^\+9665\d{8}$/.test(clean) && !/^05\d{8}$/.test(clean)) return 'تنسيق جوال غير صحيح («+9665XXXXXXXX»)';
    return '';
  },
  email: (val: string) => {
    if (!val) return '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) return 'بريد غير صالح';
    return '';
  },
  password: (val: string, min = 6) => {
    if (!val) return 'كلمة المرور إجبارية';
    if (val.length < min) return `الحد الأدنى ${min} أحرف`;
    return '';
  },
  positiveNumber: (val: any, label = 'القيمة') => {
    if (val === '' || val === undefined || val === null) return `${label} إجبارية`;
    const n = parseFloat(String(val));
    if (isNaN(n) || n < 0) return `${label} غير صالحة`;
    return '';
  },
  intRange: (val: any, min: number, max: number, label = 'القيمة') => {
    const n = parseInt(String(val), 10);
    if (isNaN(n)) return `${label} غير صالحة`;
    if (n < min || n > max) return `${label} يجب أن تكون بين ${min} و ${max}`;
    return '';
  },
  minLen: (val: string, min: number, label = 'الحقل') => {
    if (!val || val.length < min) return `${label} يجب أن يحتوي ${min} حرف على الأقل`;
    return '';
  },
  combined: (validators: (string | (() => string))[]): string => {
    for (const v of validators) {
      const err = typeof v === 'function' ? v() : v;
      if (err) return err;
    }
    return '';
  },
};

/** Normalizes a Saudi phone to +9665XXXXXXXX format. Returns input if unrecognized. */
export function normalizePhoneSA(val: string): string {
  if (!val) return '';
  const c = val.replace(/\s|-/g, '');
  if (/^\+9665\d{8}$/.test(c)) return c;
  if (/^9665\d{8}$/.test(c)) return `+${c}`;
  if (/^05\d{8}$/.test(c)) return `+966${c.slice(1)}`;
  return c;
}
