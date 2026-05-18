/**
 * Provider App API client — isolated from patient API client.
 * Same base URL & axios-like fetch wrapper, but uses its own auth token storage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const BASE_URL = (process.env.EXPO_BACKEND_URL || (Constants?.expoConfig as any)?.extra?.EXPO_BACKEND_URL || '') + '/api/v2';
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
