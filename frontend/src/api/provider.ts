/**
 * Provider App API client — isolated from patient API client.
 * Same base URL & axios-like fetch wrapper, but uses its own auth token storage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const BASE_URL = (process.env.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_BACKEND_URL || (Constants?.expoConfig as any)?.extra?.EXPO_BACKEND_URL || '').replace(/\/$/, '') + '/api/v2';
const TOKEN_KEY = 'nabd_provider_token';
const PROVIDER_KEY = 'nabd_provider_account';

export async function getProviderToken() { try { return await AsyncStorage.getItem(TOKEN_KEY); } catch { return null; } }
export async function setProviderToken(t: string | null) {
  if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}
export async function getProviderAccount() { try { const raw = await AsyncStorage.getItem(PROVIDER_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; } }
export async function setProviderAccount(a: any | null) {
  if (a) await AsyncStorage.setItem(PROVIDER_KEY, JSON.stringify(a));
  else await AsyncStorage.removeItem(PROVIDER_KEY);
}

async function request(method: string, path: string, body?: any) {
  const token = await getProviderToken();
  const headers: any = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  if (!res.ok) {
    const msg = json?.message || json?.error || `HTTP ${res.status}`;
    const err: any = new Error(Array.isArray(msg) ? msg.join(', ') : String(msg)); err.status = res.status; err.data = json; throw err;
  }
  return json;
}

export const providerApi = {
  auth: {
    register: (body: { email: string; password: string; confirm_password: string; provider_type: string }) => request('POST', '/provider/auth/register', body),
    sendOtp: (body: { email: string; purpose?: string }) => request('POST', '/provider/auth/send-otp', body),
    verifyEmail: (body: { email: string; code: string }) => request('POST', '/provider/auth/verify-email', body),
    login: (body: { email: string; password: string }) => request('POST', '/provider/auth/login', body),
    forgotPassword: (body: { email: string }) => request('POST', '/provider/auth/forgot-password', body),
    resetPassword: (body: { email: string; code: string; new_password: string }) => request('POST', '/provider/auth/reset-password', body),
    me: () => request('GET', '/provider/auth/me'),
  },
  profile: {
    get: () => request('GET', '/provider/profile'),
    update: (patch: any) => request('PATCH', '/provider/profile', patch),
    addPhone: (body: { type: string; number: string; country_code?: string; is_primary?: boolean }) => request('POST', '/provider/profile/phones', body),
    removePhone: (id: string) => request('DELETE', `/provider/profile/phones/${id}`),
  },
  kyc: {
    upload: (body: { doc_type: string; file: { mime: string; data_base64: string; original_name?: string }; doc_number?: string; issuer?: string; issued_date?: string; expiry_date?: string }) => request('POST', '/provider/kyc/documents', body),
    list: () => request('GET', '/provider/kyc/documents'),
  },
  bank: {
    list: () => request('GET', '/provider/banks'),
    get: () => request('GET', '/provider/bank-account'),
    upsert: (body: { bank_code: string; holder_name: string; iban: string; vat_number?: string }) => request('POST', '/provider/bank-account', body),
  },
  onboarding: {
    submit: () => request('POST', '/provider/onboarding/submit'),
  },
  // ============ PHASE 1B — OPERATIONAL LAYER ============
  me: () => request('GET', '/provider/me'),
  dashboard: {
    stats: () => request('GET', '/provider/dashboard/stats'),
    recent: (limit: number = 3) => request('GET', `/provider/dashboard/recent?limit=${limit}`),
  },
  availability: {
    get: () => request('GET', '/provider/availability'),
    set: (body: { status: 'online' | 'offline' | 'busy' | 'accepting_orders'; note?: string }) =>
      request('POST', '/provider/availability', body),
  },
  requests: {
    list: (q: { status?: string; type?: string; limit?: number; offset?: number } = {}) => {
      const params = new URLSearchParams();
      if (q.status) params.append('status', q.status);
      if (q.type) params.append('type', q.type);
      if (q.limit != null) params.append('limit', String(q.limit));
      if (q.offset != null) params.append('offset', String(q.offset));
      const qs = params.toString();
      return request('GET', `/provider/requests${qs ? '?' + qs : ''}`);
    },
    detail: (id: string) => request('GET', `/provider/requests/${id}`),
    accept: (id: string, body: { note?: string; scheduled_at?: string } = {}) => request('POST', `/provider/requests/${id}/accept`, body),
    reject: (id: string, body: { reason?: string; note?: string } = {}) => request('POST', `/provider/requests/${id}/reject`, body),
    start: (id: string, body: { note?: string } = {}) => request('POST', `/provider/requests/${id}/start`, body),
    complete: (id: string, body: { note?: string } = {}) => request('POST', `/provider/requests/${id}/complete`, body),
    cancel: (id: string, body: { reason?: string; note?: string } = {}) => request('POST', `/provider/requests/${id}/cancel`, body),
  },
  notifications: {
    list: (q: { unread_only?: boolean; limit?: number; offset?: number } = {}) => {
      const params = new URLSearchParams();
      if (q.unread_only) params.append('unread_only', 'true');
      if (q.limit != null) params.append('limit', String(q.limit));
      if (q.offset != null) params.append('offset', String(q.offset));
      const qs = params.toString();
      return request('GET', `/provider/notifications${qs ? '?' + qs : ''}`);
    },
    markRead: (id: string) => request('POST', `/provider/notifications/${id}/read`),
    markAllRead: () => request('POST', '/provider/notifications/read-all'),
  },
  schedule: {
    view: (q: { mode?: 'daily' | 'weekly'; from?: string } = {}) => {
      const params = new URLSearchParams();
      if (q.mode) params.append('mode', q.mode);
      if (q.from) params.append('from', q.from);
      const qs = params.toString();
      return request('GET', `/provider/schedule${qs ? '?' + qs : ''}`);
    },
  },
  seed: {
    create: () => request('POST', '/provider/seed'),
    reset: () => request('POST', '/provider/seed/reset'),
  },
  // ============ PHASE 1C — CONTROL CENTER ============
  capabilities: {
    pharmacy: {
      list: () => request('GET', '/provider/capabilities/pharmacy'),
      upsert: (body: any) => request('POST', '/provider/capabilities/pharmacy', body),
      delete: (id: string) => request('DELETE', `/provider/capabilities/pharmacy/${id}`),
    },
    lab: {
      list: () => request('GET', '/provider/capabilities/lab'),
      upsert: (body: any) => request('POST', '/provider/capabilities/lab', body),
      delete: (id: string) => request('DELETE', `/provider/capabilities/lab/${id}`),
    },
    radiology: {
      list: () => request('GET', '/provider/capabilities/radiology'),
      upsert: (body: any) => request('POST', '/provider/capabilities/radiology', body),
      delete: (id: string) => request('DELETE', `/provider/capabilities/radiology/${id}`),
    },
    doctor: {
      list: () => request('GET', '/provider/capabilities/doctor-sessions'),
      upsert: (body: any) => request('POST', '/provider/capabilities/doctor-sessions', body),
      delete: (id: string) => request('DELETE', `/provider/capabilities/doctor-sessions/${id}`),
    },
    homeCare: {
      list: () => request('GET', '/provider/capabilities/home-care'),
      upsert: (body: any) => request('POST', '/provider/capabilities/home-care', body),
      delete: (id: string) => request('DELETE', `/provider/capabilities/home-care/${id}`),
    },
  },
  zones: {
    list: () => request('GET', '/provider/zones'),
    upsert: (body: any) => request('POST', '/provider/zones', body),
    delete: (id: string) => request('DELETE', `/provider/zones/${id}`),
  },
  scheduleSlots: {
    list: () => request('GET', '/provider/schedule-slots'),
    upsert: (body: any) => request('POST', '/provider/schedule-slots', body),
    delete: (id: string) => request('DELETE', `/provider/schedule-slots/${id}`),
  },
  score: {
    get: () => request('GET', '/provider/score'),
    recompute: () => request('POST', '/provider/score/recompute'),
  },
  adminMatching: {
    preview: (body: any) => request('POST', '/admin/matching/preview', body),
    previewForRequest: (requestId: string, limit = 10) => request('GET', `/admin/matching/preview/${requestId}?limit=${limit}`),
    attempts: (requestId: string) => request('GET', `/admin/matching/attempts/${requestId}`),
  },
};

// ============ PHASE 1B — UI LABELS ============
export const REQUEST_TYPE_LABEL_AR: Record<string, string> = {
  pharmacy: 'صيدلية',
  lab: 'مختبر',
  radiology: 'أشعة',
  doctor: 'استشارة طبية',
  home_care: 'رعاية منزلية',
};

export const REQUEST_STATUS_LABEL_AR: Record<string, string> = {
  pending: 'بانتظار القبول',
  accepted: 'مقبول',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  rejected: 'مرفوض',
  cancelled: 'ملغي',
};

export const AVAILABILITY_LABEL_AR: Record<string, string> = {
  online: 'متاح',
  offline: 'غير متاح',
  busy: 'مشغول',
  accepting_orders: 'يقبل الطلبات',
};

// ---------- Provider Type Catalog (frontend-only metadata) ----------
export const PROVIDER_TYPES = [
  { key: 'pharmacy',          name_ar: 'صيدلية',                    desc_ar: 'بيع الأدوية وتلبية الوصفات',          icon: 'pill' },
  { key: 'hospital',          name_ar: 'مستشفى',                    desc_ar: 'خدمات طبية متكاملة',                 icon: 'hospital' },
  { key: 'clinic',            name_ar: 'عيادة/مجمع طبي',           desc_ar: 'عيادات اختصاصية',                  icon: 'stethoscope' },
  { key: 'doctor',            name_ar: 'طبيب',                       desc_ar: 'استشارات فردية في العيادة أو عن بعد', icon: 'user-md' },
  { key: 'laboratory',        name_ar: 'مختبر تحاليل',              desc_ar: 'تحاليل طبية وفحوصات مخبرية',         icon: 'flask' },
  { key: 'radiology',         name_ar: 'مركز أشعة',                 desc_ar: 'تصوير طبي تشخيصي',                   icon: 'scan' },
  { key: 'home_care',         name_ar: 'رعاية منزلية',              desc_ar: 'خدمات صحية في منزل المريض',            icon: 'home-heart' },
  { key: 'nursing',           name_ar: 'خدمات تمريض',              desc_ar: 'أعمال تمريضية وحقن',                 icon: 'syringe' },
  { key: 'physiotherapy',     name_ar: 'علاج طبيعي',                desc_ar: 'جلسات علاج طبيعي وتأهيل',          icon: 'activity' },
  { key: 'ambulance',         name_ar: 'إسعاف',                       desc_ar: 'نقل إسعافي وطوارئ',                 icon: 'ambulance' },
  { key: 'medical_supplier',  name_ar: 'مورد مستلزمات طبية',      desc_ar: 'بيع وتوريد أجهزة ومستلزمات',     icon: 'package' },
  { key: 'nutrition',         name_ar: 'أخصائي تغذية',              desc_ar: 'استشارات تغذية وحمية',                icon: 'apple' },
  { key: 'mental_health',     name_ar: 'صحة نفسية',                 desc_ar: 'علاج وجلسات نفسية',                 icon: 'brain' },
  { key: 'telemedicine',      name_ar: 'طب عن بعد',                  desc_ar: 'استشارات عبر الفيديو فقط',           icon: 'video' },
] as const;

export const DOC_LABELS_AR: Record<string, string> = {
  national_id: 'الهوية / الإقامة',
  commercial_registration: 'السجل التجاري',
  medical_license: 'الترخيص الطبي',
  vat_certificate: 'شهادة القيمة المضافة',
  iban_letter: 'خطاب IBAN من البنك',
  facility_license: 'ترخيص المنشأة',
  professional_cv: 'السيرة الذاتية',
  profile_photo: 'صورة شخصية',
  tax_number: 'الرقم الضريبي',
  zakat_certificate: 'شهادة الزكاة',
  other: 'أخرى',
};
