/**
 * Centralized HTTP client. ALL backend calls MUST go through this module.
 * Talks to NestJS via the FastAPI proxy: <BACKEND>/api/v2/…
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { showGlobalToast } from '@/src/components/Toast';

const BASE = (process.env.EXPO_PUBLIC_BACKEND_URL || 'https://flutter-pharmacy.preview.emergentagent.com').replace(/\/$/, '');
export const API_BASE = `${BASE}/api/v2`;
export const TOKEN_KEY = 'nabd_token';

let inMemoryToken: string | null = null;

export async function getToken(): Promise<string | null> {
  if (inMemoryToken !== null) return inMemoryToken;
  try {
    const v = await AsyncStorage.getItem(TOKEN_KEY);
    inMemoryToken = v;
    return v;
  } catch {
    return null;
  }
}
export async function setToken(t: string | null) {
  inMemoryToken = t;
  try {
    if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function request<T = any>(method: string, path: string, body?: any, opts: { silent?: boolean; retries?: number; timeout?: number; idempotent?: boolean } = {}): Promise<T> {
  // Idempotency dedup for critical POSTs (e.g., double-tap accept/reject/decide).
  // If the same method+path+body is in-flight, return the same promise.
  if ((opts.idempotent ?? (method === 'POST')) && method !== 'GET') {
    const key = `${method}:${path}:${body ? JSON.stringify(body) : ''}`;
    const existing = inflightMap.get(key);
    if (existing) return existing as Promise<T>;
    const p = doRequest<T>(method, path, body, opts).finally(() => {
      setTimeout(() => inflightMap.delete(key), 800); // tiny grace window
    });
    inflightMap.set(key, p);
    return p;
  }
  return doRequest<T>(method, path, body, opts);
}

const inflightMap = new Map<string, Promise<any>>();

async function doRequest<T = any>(method: string, path: string, body?: any, opts: { silent?: boolean; retries?: number; timeout?: number } = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const maxRetries = opts.retries ?? (method === 'GET' ? 1 : 0); // Auto-retry idempotent GETs once on network failure
  let attempt = 0;
  while (true) {
    let res: Response;
    const controller = new AbortController();
    const timeoutMs = opts.timeout ?? 25000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: controller.signal });
    } catch (e: any) {
      clearTimeout(timer);
      const isTimeout = e?.name === 'AbortError';
      if (attempt < maxRetries) { attempt++; await new Promise(r => setTimeout(r, 800 * attempt)); continue; }
      const err = new ApiError('network', isTimeout ? 'انتهت مهلة الاتصال' : (e?.message || 'Network error'), 0);
      if (!opts.silent) { try { showGlobalToast(isTimeout ? 'انتهت مهلة الاتصال' : 'فشل الاتصال بالخادم', 'error'); } catch {} }
      throw err;
    }
    clearTimeout(timer);
    const text = await res.text();
    let data: any = null;
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    if (!res.ok) {
      // Retry on 502/503/504 for GETs
      if (method === 'GET' && [502, 503, 504].includes(res.status) && attempt < maxRetries) {
        attempt++; await new Promise(r => setTimeout(r, 800 * attempt)); continue;
      }
      const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
      const finalMsg = Array.isArray(msg) ? msg.join(', ') : String(msg);
      if (!opts.silent && res.status >= 500) { try { showGlobalToast(finalMsg, 'error'); } catch {} }
      throw new ApiError('api', finalMsg, res.status, data);
    }
    return data as T;
  }
}

export class ApiError extends Error {
  constructor(public kind: 'network' | 'api', message: string, public status: number, public data?: any) {
    super(message);
  }
}
/**
 * Generic fetch helper used by feature-specific API clients (e.g. pharmacy.ts).
 * Accepts absolute paths starting with `/api/v2/...`. Returns parsed JSON.
 */
export async function apiFetch<T = any>(absPath: string, opts: { method?: string; body?: any; headers?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', ...(opts.headers || {}) };
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const url = absPath.startsWith('http') ? absPath : `${BASE}${absPath.startsWith('/') ? absPath : '/' + absPath}`;
  let res: Response;
  try {
    res = await fetch(url, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch (e: any) {
    throw new ApiError('network', e?.message || 'Network error', 0);
  }
  const text = await res.text();
  let data: any = null;
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
    throw new ApiError('api', Array.isArray(msg) ? msg.join(', ') : String(msg), res.status, data);
  }
  return data as T;
}


export const api = {
  base: API_BASE,
  get: <T = any>(p: string) => request<T>('GET', p),
  post: <T = any>(p: string, b?: any) => request<T>('POST', p, b),
  patch: <T = any>(p: string, b?: any) => request<T>('PATCH', p, b),
  del: <T = any>(p: string) => request<T>('DELETE', p),
  auth: {
    login: (phone: string, password: string) => request('POST', '/auth/login', { phone, password }),
    register: (data: any) => request('POST', '/auth/register', data),
    guest: (phone?: string) => request('POST', '/auth/guest', { phone }),
    me: () => request('GET', '/auth/me'),
  },
  i18n: {
    bundle: (lang: string) => request('GET', `/i18n?lang=${lang}`),
  },
  medicines: {
    list: (search?: string, category?: string) => request('GET', `/medicines?${new URLSearchParams({ search: search || '', category: category || '' })}`),
    autocomplete: (q: string) => request('GET', `/medicines/autocomplete?q=${encodeURIComponent(q)}`),
    byBarcode: (code: string) => request('POST', '/medicines/lookup-barcode', { code }),
    barcodeAiLookup: (code: string) => request('POST', '/ai/barcode-lookup', { code }),
    categories: () => request('GET', '/medicines/categories'),
    one: (id: string) => request('GET', `/medicines/${id}`),
    details: (id: string) => request('GET', `/medicines/${id}/details`),
    alternatives: (id: string) => request('GET', `/medicines/${id}/alternatives`),
    addManual: (data: any) => request('POST', '/medicines/manual-entry', data),
  },
  providers: {
    list: (type?: string, city?: string) => {
      const q = new URLSearchParams();
      if (type) q.set('type', type);
      if (city) q.set('city', city);
      return request('GET', `/providers${q.toString() ? '?' + q : ''}`);
    },
    one: (id: string) => request('GET', `/providers/${id}`),
    admin: {
      all: (params?: { type?: string; status?: string; search?: string }) => {
        const q = new URLSearchParams();
        if (params?.type) q.set('type', params.type);
        if (params?.status) q.set('status', params.status);
        if (params?.search) q.set('search', params.search);
        return request('GET', `/providers/admin/all${q.toString() ? '?' + q : ''}`);
      },
      pending: () => request('GET', '/providers/admin/pending'),
      approve: (id: string) => request('POST', `/providers/${id}/approve`),
      reject: (id: string, reason: string) => request('POST', `/providers/${id}/reject`, { reason }),
      suspend: (id: string, reason: string) => request('POST', `/providers/${id}/suspend`, { reason }),
      seed: () => request('POST', '/providers/admin/seed-demo'),
    },
  },
  orders: {
    mine: () => request('GET', '/orders/mine'),
    one: (id: string) => request('GET', `/orders/${id}`),
    create: (data: any) => request('POST', '/orders/create', data),
    cancel: (id: string, reason = 'patient-cancel') => request('POST', `/orders/${id}/cancel`, { reason }),
    reorder: (id: string) => request('POST', `/orders/${id}/reorder`),
  },
  emergency: {
    trigger: (data: any) => request('POST', '/emergency/trigger', data),
  },
  prescriptions: {
    mine: () => request('GET', '/prescriptions/mine'),
    one: (id: string) => request('GET', `/prescriptions/${id}`),
    upload: (image_base64: string, items?: any[]) => request('POST', '/prescriptions/upload', { upload_image: image_base64, items: items || [] }),
    // Doctor creates a prescription for an appointment
    create: (body: { patient_id: string; appointment_id?: string; items: any[]; diagnosis?: string; notes?: string }) => request('POST', '/prescriptions/create', body),
    // Doctor sends a prescription to a pharmacy (optional)
    sendToPharmacy: (id: string, pharmacy_id: string) => request('POST', `/prescriptions/${id}/send`, { pharmacy_id }),
    transition: (id: string, to: string) => request('POST', `/prescriptions/${id}/transition`, { to }),
    doctorMine: () => request('GET', '/prescriptions/doctor/mine'),
  },
  notifications: {
    list: () => request('GET', '/notifications'),
  },
  ai: {
    status: () => request('GET', '/ai/status'),
    prescriptionOcr: (image_base64: string) => request('POST', '/ai/prescription-ocr', { image_base64 }),
    medicineImageSearch: (image_base64: string) => request('POST', '/ai/medicine-image-search', { image_base64 }),
    triage: (symptoms: string, age?: number, gender?: string) => request('POST', '/ai/triage', { symptoms, age, gender }),
  },
  labs: {
    services: (category?: string, search?: string, home_only?: boolean) => {
      const q = new URLSearchParams();
      if (category) q.set('category', category);
      if (search) q.set('search', search);
      if (home_only) q.set('home_only', '1');
      return request('GET', `/labs/services${q.toString() ? '?' + q : ''}`);
    },
    packages: () => request('GET', '/labs/packages'),
    categories: () => request('GET', '/labs/categories'),
    one: (id: string) => request('GET', `/labs/services/${id}`),
    book: (data: any) => request('POST', '/labs/bookings', data),
    myBookings: () => request('GET', '/labs/bookings/mine'),
    booking: (id: string) => request('GET', `/labs/bookings/${id}`),
    cancel: (id: string) => request('POST', `/labs/bookings/${id}/cancel`),
  },
  care: {
    specialties: () => request('GET', '/care/specialties'),
    insurance: () => request('GET', '/care/insurance'),
    degrees: () => request('GET', '/care/degrees'),
    doctors: (params: { specialty?: string; service_type?: string; available_today?: boolean; q?: string; sort?: string; page?: number; limit?: number; degree?: string; insurance?: string; accepts_insurance?: boolean; lat?: number; lng?: number; facility_id?: string } = {}) => {
      const q = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, String(v)); });
      return request('GET', `/care/doctors${q.toString() ? '?' + q : ''}`);
    },
    doctor: (id: string) => request('GET', `/care/doctors/${id}`),
    slots: (id: string, date: string, service_type: string) => request('GET', `/care/doctors/${id}/slots?date=${date}&service_type=${service_type}`),
    search: (q: string) => request('GET', `/care/search?q=${encodeURIComponent(q)}`),
    facilities: (params: { city?: string; type?: string; specialty?: string; q?: string; limit?: number } = {}) => {
      const q = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, String(v)); });
      return request('GET', `/care/facilities${q.toString() ? '?' + q : ''}`);
    },
    facility: (id: string) => request('GET', `/care/facilities/${id}`),
    appointments: {
      mine: (status?: string) => request('GET', `/care/appointments${status ? `?status=${status}` : ''}`),
      one: (id: string) => request('GET', `/care/appointments/${id}`),
      create: (data: any) => request('POST', '/care/appointments', data),
      cancel: (id: string, reason = '') => request('PATCH', `/care/appointments/${id}/cancel`, { reason }),
      reschedule: (id: string, slot_start: string) => request('PATCH', `/care/appointments/${id}/reschedule`, { slot_start }),
    },
  },
  homeCare: {
    services: (category?: string, search?: string, duration?: string) => {
      const q = new URLSearchParams();
      if (category) q.set('category', category);
      if (search) q.set('search', search);
      if (duration) q.set('duration', duration);
      return request('GET', `/home-care/services${q.toString() ? '?' + q : ''}`);
    },
    categories: () => request('GET', '/home-care/categories'),
    one: (id: string) => request('GET', `/home-care/services/${id}`),
    book: (data: any) => request('POST', '/home-care/bookings', data),
    myBookings: () => request('GET', '/home-care/bookings/mine'),
    booking: (id: string) => request('GET', `/home-care/bookings/${id}`),
    cancel: (id: string) => request('POST', `/home-care/bookings/${id}/cancel`),
  },
  health: {
    vitalsLatest: () => request('GET', '/health/vitals/latest'),
    vitals: (type?: string, limit = 100) => {
      const q = new URLSearchParams();
      if (type) q.set('type', type);
      q.set('limit', String(limit));
      return request('GET', `/health/vitals?${q}`);
    },
    addVital: (data: any) => request('POST', '/health/vitals', data),
    updateVital: (id: string, data: any) => request('PATCH', `/health/vitals/${id}`, data),
    deleteVital: (id: string) => request('DELETE', `/health/vitals/${id}`),
    reminders: (active = true) => request('GET', `/health/reminders?active=${active ? 1 : 0}`),
    createReminder: (data: any) => request('POST', '/health/reminders', data),
    logReminder: (id: string, status: 'taken' | 'skipped' | 'missed', time_key = '') => request('POST', `/health/reminders/${id}/log`, { status, time_key }),
    updateReminder: (id: string, patch: any) => request('PATCH', `/health/reminders/${id}`, patch),
    deleteReminder: (id: string) => request('DELETE', `/health/reminders/${id}`),
    toggleReminder: (id: string, active: boolean) => request('PATCH', `/health/reminders/${id}`, { active }),
    deleteReminder: (id: string) => request('DELETE', `/health/reminders/${id}`),
  },
  support: {
    create: (data: any) => request('POST', '/support/requests', data),
    mine: () => request('GET', '/support/requests/mine'),
    one: (id: string) => request('GET', `/support/requests/${id}`),
    reply: (id: string, message: string) => request('POST', `/support/requests/${id}/reply`, { message }),
    getSettings: () => request('GET', '/support/settings'),
    updateSettings: (data: any) => request('PATCH', '/support/settings', data),
  },
  labResults: {
    mine: () => request('GET', '/lab-results/mine'),
    byBooking: (bid: string) => request('GET', `/lab-results/by-booking/${bid}`),
    one: (id: string) => request('GET', `/lab-results/${id}`),
    create: (data: any) => request('POST', '/lab-results', data),
  },
  customServices: {
    create: (data: any) => request('POST', '/custom-services', data),
    mine: (kind?: string) => request('GET', `/custom-services/mine${kind ? '?kind=' + kind : ''}`),
    one: (id: string) => request('GET', `/custom-services/${id}`),
  },
  medicalProfile: {
    get: () => request('GET', '/medical-profile'),
    update: (data: any) => request('PATCH', '/medical-profile', data),
    addChronicDisease: (item: any) => request('POST', '/medical-profile/chronic-diseases', item),
    delChronicDisease: (id: string) => request('DELETE', `/medical-profile/chronic-diseases/${id}`),
    addAllergy: (item: any) => request('POST', '/medical-profile/allergies', item),
    delAllergy: (id: string) => request('DELETE', `/medical-profile/allergies/${id}`),
    addSurgery: (item: any) => request('POST', '/medical-profile/surgeries', item),
    delSurgery: (id: string) => request('DELETE', `/medical-profile/surgeries/${id}`),
    addLongTermMed: (item: any) => request('POST', '/medical-profile/long-term-medications', item),
    delLongTermMed: (id: string) => request('DELETE', `/medical-profile/long-term-medications/${id}`),
  },
  timeline: {
    feed: (opts?: { kinds?: string[]; limit?: number; since?: string; until?: string }) => {
      const q = new URLSearchParams();
      if (opts?.kinds?.length) q.set('kinds', opts.kinds.join(','));
      if (opts?.limit) q.set('limit', String(opts.limit));
      if (opts?.since) q.set('since', opts.since);
      if (opts?.until) q.set('until', opts.until);
      const qs = q.toString();
      return request('GET', `/timeline${qs ? '?' + qs : ''}`);
    },
    summary: () => request('GET', '/timeline/summary'),
  },
  seo: {
    resolve: (type: string, slug: string) => request('GET', `/seo/resolve/${encodeURIComponent(type)}/${encodeURIComponent(slug)}`),
    meta: (type: string, slug: string) => request('GET', `/seo/meta/${encodeURIComponent(type)}/${encodeURIComponent(slug)}`),
    build: (type: string, id: string) => request('GET', `/seo/build/${encodeURIComponent(type)}/${encodeURIComponent(id)}`),
  },
  radiology: {
    services: (opts: { modality?: string; body_part?: string; search?: string; home_only?: boolean } = {}) => {
      const q = new URLSearchParams();
      if (opts.modality) q.set('modality', opts.modality);
      if (opts.body_part) q.set('body_part', opts.body_part);
      if (opts.search) q.set('search', opts.search);
      if (opts.home_only) q.set('home_only', '1');
      return request('GET', `/radiology/services${q.toString() ? '?' + q : ''}`);
    },
    modalities: () => request('GET', '/radiology/modalities'),
    one: (id: string) => request('GET', `/radiology/services/${id}`),
    book: (data: any) => request('POST', '/radiology/bookings', data),
    myBookings: () => request('GET', '/radiology/bookings/mine'),
    booking: (id: string) => request('GET', `/radiology/bookings/${id}`),
    cancel: (id: string) => request('POST', `/radiology/bookings/${id}/cancel`),
    transition: (id: string, state: string, note?: string) => request('PATCH', `/radiology/bookings/${id}/state`, { state, note }),
    publishReport: (id: string, data: any) => request('POST', `/radiology/bookings/${id}/publish-report`, data),
    myReports: () => request('GET', '/radiology/reports/mine'),
  },
  medicalReports: {
    mine: (opts: { type?: string; q?: string; limit?: number } = {}) => {
      const q = new URLSearchParams();
      if (opts.type) q.set('type', opts.type);
      if (opts.q) q.set('q', opts.q);
      if (opts.limit) q.set('limit', String(opts.limit));
      return request('GET', `/medical-reports/mine${q.toString() ? '?' + q : ''}`);
    },
    one: (id: string) => request('GET', `/medical-reports/${id}`),
    create: (data: any) => request('POST', '/medical-reports', data),
    byTracking: (tid: string) => request('GET', `/medical-reports/track/${tid}`),
  },
  labs2: {
    transition: (id: string, state: string, note?: string) => request('PATCH', `/labs/bookings/${id}/state`, { state, note }),
    uploadDocument: (id: string, body: { kind: string; url_or_b64: string; filename?: string }) => request('POST', `/labs/bookings/${id}/documents`, body),
    updateInsurance: (id: string, status: 'approved' | 'rejected', reason?: string) => request('PATCH', `/labs/bookings/${id}/insurance`, { status, reason }),
    providerInbox: (status?: string) => request('GET', `/labs/provider/inbox${status ? `?status=${status}` : ''}`),
    assignTechnician: (id: string, body?: { technician_id?: string; notes?: string }) => request('POST', `/labs/bookings/${id}/assign-technician`, body || {}),
    uploadReport: (id: string, body: { name?: string; mime?: string; base64?: string; url?: string; notes?: string }) => request('POST', `/labs/bookings/${id}/upload-report`, body),
    adminAll: (filter: { status?: string; insurance_status?: string; location_type?: string } = {}) => {
      const q = new URLSearchParams(Object.fromEntries(Object.entries(filter).filter(([_, v]) => v)) as any);
      return request('GET', `/labs/admin/all${q.toString() ? '?' + q : ''}`);
    },
  },
  radiology2: {
    uploadDocument: (id: string, body: { kind: string; url_or_b64: string; filename?: string }) => request('POST', `/radiology/bookings/${id}/documents`, body),
    updateInsurance: (id: string, status: 'approved' | 'rejected', reason?: string) => request('PATCH', `/radiology/bookings/${id}/insurance`, { status, reason }),
    providerInbox: (status?: string) => request('GET', `/radiology/provider/inbox${status ? `?status=${status}` : ''}`),
    assignTechnician: (id: string, body?: { technician_id?: string; notes?: string }) => request('POST', `/radiology/bookings/${id}/assign-technician`, body || {}),
    uploadReport: (id: string, body: { name?: string; mime?: string; base64?: string; url?: string; notes?: string }) => request('POST', `/radiology/bookings/${id}/upload-report`, body),
    adminAll: (filter: { status?: string; insurance_status?: string; location_type?: string } = {}) => {
      const q = new URLSearchParams(Object.fromEntries(Object.entries(filter).filter(([_, v]) => v)) as any);
      return request('GET', `/radiology/admin/all${q.toString() ? '?' + q : ''}`);
    },
  },
  /** Lab Results — provider creates, patient reads. */
  labResults: {
    create: (body: { booking_id: string; type: string; service_name_ar?: string; service_name_en?: string; entries?: any[]; attachments?: any[]; findings?: string; impression?: string; recommendations?: string; notes?: string }) => request('POST', '/lab-results', body),
    byBooking: (booking_id: string) => request('GET', `/lab-results/by-booking/${booking_id}`),
    one: (id: string) => request('GET', `/lab-results/${id}`),
  },
  serviceCatalog: {
    mine: (type: 'lab' | 'radiology') => request('GET', `/service-catalog/mine/${type}`),
    create: (type: 'lab' | 'radiology', body: any) => request('POST', `/service-catalog/mine/${type}`, body),
    update: (type: 'lab' | 'radiology', id: string, body: any) => request('PATCH', `/service-catalog/mine/${type}/${id}`, body),
    toggle: (type: 'lab' | 'radiology', id: string, active: boolean) => request('POST', `/service-catalog/mine/${type}/${id}/toggle`, { active }),
    del: (type: 'lab' | 'radiology', id: string) => request('DELETE', `/service-catalog/mine/${type}/${id}`),
    getSchedule: (entity: string) => request('GET', `/service-catalog/schedule/${entity}`),
    setSchedule: (entity: string, body: any) => request('PATCH', `/service-catalog/schedule/${entity}`, body),
    adminAll: (type: 'lab' | 'radiology', search?: string) => request('GET', `/service-catalog/admin/${type}${search ? `?search=${encodeURIComponent(search)}` : ''}`),
    adminApprove: (type: 'lab' | 'radiology', id: string, approve: boolean) => request('POST', `/service-catalog/admin/${type}/${id}/approve`, { approve }),
  },
  cart: {
    get: () => request('GET', '/cart'),
    add: (line: any) => request('POST', '/cart/lines', line),
    update: (line_id: string, patch: any) => request('PATCH', `/cart/lines/${line_id}`, patch),
    remove: (line_id: string) => request('DELETE', `/cart/lines/${line_id}`),
    clear: (kind?: string) => request('POST', '/cart/clear', { kind }),
    checkout: () => request('GET', '/cart/checkout'),
  },
  adminAuthority: {
    forceCancelOrder: (id: string, reason: string) => request('POST', `/admin/authority/orders/${id}/force-cancel`, { reason }),
    forceCompleteOrder: (id: string, reason: string) => request('POST', `/admin/authority/orders/${id}/force-complete`, { reason }),
    forceReassignOrder: (id: string, pharmacy_id: string, reason: string) => request('POST', `/admin/authority/orders/${id}/force-reassign`, { pharmacy_id, reason }),
    forceCancelLab: (id: string, reason: string) => request('POST', `/admin/authority/labs/${id}/force-cancel`, { reason }),
    forceCompleteLab: (id: string, reason: string) => request('POST', `/admin/authority/labs/${id}/force-complete`, { reason }),
    overrideLabIns: (id: string, status: 'approved' | 'rejected', reason: string) => request('POST', `/admin/authority/labs/${id}/override-insurance`, { status, reason }),
    forceCancelRad: (id: string, reason: string) => request('POST', `/admin/authority/radiology/${id}/force-cancel`, { reason }),
    forceCompleteRad: (id: string, reason: string) => request('POST', `/admin/authority/radiology/${id}/force-complete`, { reason }),
    overrideRadIns: (id: string, status: 'approved' | 'rejected', reason: string) => request('POST', `/admin/authority/radiology/${id}/override-insurance`, { status, reason }),
    suspendProvider: (id: string, reason: string) => request('POST', `/admin/authority/providers/${id}/suspend`, { reason }),
    unsuspendProvider: (id: string) => request('POST', `/admin/authority/providers/${id}/unsuspend`),
    actionsLog: (filter: { action?: string; admin_id?: string; target_type?: string; limit?: number } = {}) => {
      const q = new URLSearchParams(Object.fromEntries(Object.entries(filter).filter(([_, v]) => v != null)) as any);
      return request('GET', `/admin/authority/actions${q.toString() ? '?' + q : ''}`);
    },
  },
  providerOnboarding: {
    start: (body: { phone: string; password?: string; full_name?: string; email?: string; type: string }) => request('POST', '/provider-onboarding/start', body),
    step2: (body: any) => request('POST', '/provider-onboarding/step2', body),
    step3: (body: any) => request('POST', '/provider-onboarding/step3', body),
    submit: () => request('POST', '/provider-onboarding/submit', {}),
    progress: () => request('GET', '/provider-onboarding/progress'),
  },
  /** Provider profile self-service (PATCH for accepted insurance / bio / pricing). */
  providerProfile: {
    me: () => request('GET', '/provider/profile'),
    update: (body: any) => request('PATCH', '/provider/profile', body),
  },
  /** Admin: refund queue (approve / reject). */
  adminRefunds: {
    list: () => request('GET', '/admin/refunds'),
    pending: () => request('GET', '/admin/refunds/pending'),
    decide: (id: string, body: { decision: 'approved' | 'rejected'; note?: string; amount?: number }) => request('POST', `/admin/refunds/${id}/decide`, body),
  },
  /** Admin: manual overrides for orders / payments. Every action is audit-logged. */
  adminOverride: {
    cancel: (body: { kind: string; id: string; reason: string }) => request('POST', '/admin/override/cancel', body),
    transition: (body: { kind: string; id: string; state: string; reason: string }) => request('POST', '/admin/override/transition', body),
    payment: (body: { kind: string; id: string; payment_status: 'paid' | 'refunded' | 'failed'; amount?: number; reason: string }) => request('POST', '/admin/override/payment', body),
  },
  unifiedSearch: {
    providers: (q: { service?: string; type?: string; city?: string; home_visit?: boolean; insurance?: string }) => {
      const params = new URLSearchParams();
      if (q.service) params.set('service', q.service);
      if (q.type) params.set('type', q.type);
      if (q.city) params.set('city', q.city);
      if (q.home_visit) params.set('home_visit', '1');
      if (q.insurance) params.set('insurance', q.insurance);
      return request('GET', `/search/providers${params.toString() ? '?' + params : ''}`);
    },
  },
  unifiedBookings: {
    mine: (filter: { state?: string; kind?: string } = {}) => {
      const q = new URLSearchParams(Object.fromEntries(Object.entries(filter).filter(([_, v]) => v != null)) as any);
      return request('GET', `/unified-bookings/mine${q.toString() ? '?' + q : ''}`);
    },
    one: (kind: string, id: string) => request('GET', `/unified-bookings/${kind}/${id}`),
    cancel: (kind: string, id: string, reason: string) => request('POST', `/unified-bookings/${kind}/${id}/cancel`, { reason }),
    reschedule: (kind: string, id: string, scheduled_at: string, reason?: string) => request('PATCH', `/unified-bookings/${kind}/${id}/reschedule`, { scheduled_at, reason }),
    match: (body: { kind: 'lab' | 'radiology' | 'nursing'; service_ids?: string[]; insurance?: string; home_visit?: boolean; city?: string; radius_km?: number }) => request('POST', '/unified-bookings/match', body),
    nursingBroadcast: (body: { service_keys: string[]; city?: string; insurance?: string }) => request('POST', '/unified-bookings/nursing-broadcast', body),
    checkoutCart: (body: { provider_account_id?: string; scheduled_at?: string; location_type?: 'home' | 'facility'; address?: any }) => request('POST', '/unified-bookings/checkout-cart', body),
  },
  adminGovernance: {
    summary: () => request('GET', '/admin/governance/summary'),
    providersPerformance: (type?: string) => request('GET', `/admin/governance/providers-performance${type ? `?type=${type}` : ''}`),
    patient: (id: string) => request('GET', `/admin/governance/patient/${id}`),
    trace: (entity_type: string, entity_id: string) => request('GET', `/admin/governance/trace/${entity_type}/${entity_id}`),
  },
  notifications2: {
    list: () => request('GET', '/notifications'),
    unread: () => request('GET', '/notifications/unread-count').catch(() => ({ count: 0 })),
    markRead: (id: string) => request('PATCH', `/notifications/${id}/read`),
    markAllRead: () => request('POST', '/notifications/mark-all-read'),
  },
  /** Unified Booking Flow Layer (productized contract). */
  bookingFlow: {
    status: (type: string, id: string) => request('GET', `/booking/flow/status/${type}/${id}`),
    timeline: (type: string, id: string) => request('GET', `/booking/flow/timeline/${type}/${id}`),
    retry: (type: string, id: string) => request('POST', `/booking/flow/retry/${type}/${id}`),
    resolve: (type: string, id: string, body: { resolution: 'force_complete' | 'force_cancel'; reason?: string }) => request('POST', `/booking/flow/resolve/${type}/${id}`, body),
  },
  /** Unified Provider Jobs (replaces domain-specific inboxes). */
  providerJobs: {
    queue: (status: 'incoming' | 'active' | 'completed' = 'incoming', kind?: string) => request('GET', `/provider/jobs/queue?status=${status}${kind ? `&kind=${kind}` : ''}`),
    accept: (type: string, id: string, reason?: string) => request('POST', `/provider/jobs/${type}/${id}/accept`, { reason }),
    reject: (type: string, id: string, reason?: string) => request('POST', `/provider/jobs/${type}/${id}/reject`, { reason }),
    start: (type: string, id: string, reason?: string) => request('POST', `/provider/jobs/${type}/${id}/start`, { reason }),
    complete: (type: string, id: string, reason?: string) => request('POST', `/provider/jobs/${type}/${id}/complete`, { reason }),
    myCapabilities: () => request('GET', '/provider/jobs/my-capabilities'),
  },
  /** Admin Command Center — single aggregated dashboard. */
  adminCommandCenter: {
    snapshot: () => request('GET', '/admin/command-center'),
  },
  /** Engine match (single matching API). */
  workflow: {
    lifecycle: () => request('GET', '/workflow/lifecycle'),
    universal: (kind: string, state: string) => request('GET', `/workflow/universal?kind=${kind}&state=${state}`),
    match: (body: any) => request('POST', '/workflow/match', body),
  },
  /** Production-hardening surfaces. */
  businessRules: {
    validate: (ctx: any) => request('POST', '/business-rules/validate', ctx),
  },
  consistency: {
    audit: () => request('GET', '/consistency/audit'),
    reconcile: () => request('POST', '/consistency/reconcile'),
    fixOrphans: (dryRun = true) => request('POST', `/consistency/fix-orphans?dry_run=${dryRun}`),
  },
  eventsReliability: {
    status: () => request('GET', '/events/status'),
    retryFailed: () => request('POST', '/events/retry-failed'),
    replay: (eventId: string) => request('POST', `/events/replay/${eventId}`),
  },
  ops: {
    sla: () => request('GET', '/ops/sla'),
    escalate: (body: any) => request('POST', '/ops/escalate', body),
    fallback: (body: any) => request('POST', '/ops/fallback', body),
    penalties: (filter: any = {}) => {
      const q = new URLSearchParams(filter);
      return request('GET', `/ops/penalties${q.toString() ? '?' + q : ''}`);
    },
  },
  legacy: {
    report: () => request('GET', '/legacy/report'),
    usageMap: () => request('GET', '/legacy/usage-map'),
  },
  /** Booking operations (invoice, payment, attachments). */
  bookingOps: {
    invoice: (type: string, id: string) => request('GET', `/booking/flow/invoice/${type}/${id}`),
    payment: (type: string, id: string) => request('GET', `/booking/flow/payment/${type}/${id}`),
    markPayment: (type: string, id: string, body: { status?: string; transaction_id?: string; insurance_status?: 'pending' | 'verified' | 'rejected' }) => request('POST', `/booking/flow/payment/${type}/${id}/mark`, body),
    attachments: (type: string, id: string) => request('GET', `/booking/flow/attachments/${type}/${id}`),
    addAttachment: (type: string, id: string, body: { name: string; mime: string; base64: string; purpose?: string }) => request('POST', `/booking/flow/attachments/${type}/${id}`, body),
  },
  /** Real payment gateway adapters. */
  payments: {
    intent: (type: string, id: string) => request('POST', `/payments/intent/${type}/${id}`),
    verify: (txn: string) => request('POST', `/payments/verify/${txn}`),
    retry: (type: string, id: string) => request('POST', `/payments/retry/${type}/${id}`),
    refund: (txn: string, body: { amount?: number; reason?: string }) => request('POST', `/payments/refund/${txn}`, body),
    list: (type: string, id: string) => request('GET', `/payments/booking/${type}/${id}`),
  },
  /** Slot locks (collision prevention 5-minute TTL). */
  slotLocks: {
    reserve: (body: { provider_id: string; booking_kind: string; slot_start: string; slot_end?: string }) => request('POST', '/slot-locks/reserve', body),
    confirm: (id: string, booking_id: string) => request('POST', `/slot-locks/${id}/confirm`, { booking_id }),
    release: (id: string) => request('POST', `/slot-locks/${id}/release`, {}),
    mine: () => request('GET', '/slot-locks/mine'),
  },
  /** Push notifications. */
  push: {
    register: (body: { token: string; provider?: string; platform?: string; device_id?: string }) => request('POST', '/push/register', body),
    unregister: (token: string) => request('POST', '/push/unregister', { token }),
    test: () => request('POST', '/push/test', {}),
  },
  /** Provider operations (availability calendar). */
  providerOps: {
    availability: () => request('GET', '/provider/ops/availability'),
    updateAvailability: (body: any) => request('POST', '/provider/ops/availability', body),
    toggleInstant: () => request('POST', '/provider/ops/availability/toggle-instant', {}),
  },
  /** Provider Request engine: list/accept/start/complete/assign-staff. */
  providerRequests: {
    list: (q: { status?: string; type?: string; limit?: number; offset?: number; q?: string } = {}) => {
      const params = new URLSearchParams(Object.fromEntries(Object.entries(q).filter(([_, v]) => v != null)) as any);
      return request('GET', `/provider/requests${params.toString() ? '?' + params : ''}`);
    },
    detail: (id: string) => request('GET', `/provider/requests/${id}`),
    accept: (id: string, body: { note?: string; scheduled_at?: string } = {}) => request('POST', `/provider/requests/${id}/accept`, body),
    reject: (id: string, body: { reason?: string; note?: string } = {}) => request('POST', `/provider/requests/${id}/reject`, body),
    start: (id: string, body: { note?: string } = {}) => request('POST', `/provider/requests/${id}/start`, body),
    complete: (id: string, body: { note?: string } = {}) => request('POST', `/provider/requests/${id}/complete`, body),
    cancel: (id: string, body: { reason?: string; note?: string } = {}) => request('POST', `/provider/requests/${id}/cancel`, body),
    assignStaff: (id: string, body: { staff_id: string; notes?: string }) => request('POST', `/provider/requests/${id}/assign-staff`, body),
  },
  /** Patient UX (reviews, refunds, rebook). */
  patientUx: {
    rate: (body: { booking_kind: string; booking_id: string; rating: number; comment?: string; aspects?: any }) => request('POST', '/patient-ux/review', body),
    requestRefund: (body: { booking_kind: string; booking_id: string; reason: string; amount?: number }) => request('POST', '/patient-ux/refund', body),
    myRefunds: () => request('GET', '/patient-ux/refund/mine'),
    rebook: (body: { booking_kind: string; booking_id: string; scheduled_at: string }) => request('POST', '/patient-ux/rebook', body),
  },
  /** Chat (booking-scoped patient↔provider). */
  chat: {
    myThreads: () => request('GET', '/chat/threads'),
    thread: (kind: string, bookingId: string) => request('GET', `/chat/threads/${kind}/${bookingId}`),
    messages: (kind: string, bookingId: string) => request('GET', `/chat/threads/${kind}/${bookingId}/messages`),
    send: (kind: string, bookingId: string, body: { body?: string; attachment_url?: string; attachment_mime?: string; kind?: string }) => request('POST', `/chat/threads/${kind}/${bookingId}/messages`, body),
  },
  /** Hospital / Clinic multi-staff CRUD. */
  hospitalStaff: {
    list: () => request('GET', '/hospital/staff'),
    create: (body: { full_name: string; phone: string; email?: string; password: string; staff_role: string; department?: string; permissions?: string[]; specialty?: string; degree?: string; years_experience?: number; license_number?: string; consultation_fee?: number }) => request('POST', '/hospital/staff', body),
    update: (id: string, body: any) => request('PATCH', `/hospital/staff/${id}`, body),
    suspend: (id: string, suspended: boolean) => request('POST', `/hospital/staff/${id}/suspend`, { suspended }),
    resetPassword: (id: string, password: string) => request('POST', `/hospital/staff/${id}/reset-password`, { password }),
    remove: (id: string) => request('DELETE', `/hospital/staff/${id}`),
  },
  /** Drivers — pharmacy can list available + assign. */
  drivers: {
    available: () => request('GET', '/drivers/available'),
    assignToOrder: (orderId: string, driver_id: string) => request('POST', `/orders/${orderId}/assign-delivery`, { driver_id }),
    markDispatched: (orderId: string) => request('POST', `/orders/${orderId}/dispatch`),
    markDelivered: (orderId: string) => request('POST', `/orders/${orderId}/delivered`),
  },
  /** Pharmacy per-item operations. */
  pharmacyItems: {
    orderDetail: (id: string) => request('GET', `/pharmacy/orders/${id}`),
    markUnavailable: (id: string, idx: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/unavailable`),
    restore: (id: string, idx: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/restore`),
    setQty: (id: string, idx: number, qty: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/qty`, { qty }),
    substitute: (id: string, idx: number, body: { name_ar: string; name_en?: string; qty?: number; price?: number; note?: string }) => request('POST', `/pharmacy/orders/${id}/items/${idx}/substitute`, body),
    submitBasket: (id: string, note?: string) => request('POST', `/pharmacy/orders/${id}/submit-basket`, { note }),
    approveBasket: (id: string) => request('POST', `/orders/${id}/approve-basket`),
    rejectBasket: (id: string, reason?: string) => request('POST', `/orders/${id}/reject-basket`, { reason }),
    getOrder: (id: string) => request('GET', `/orders/${id}`),
    accept: (id: string) => request('POST', `/pharmacy/orders/${id}/accept`),
    markPreparing: (id: string) => request('POST', `/pharmacy/orders/${id}/preparing`),
    markReady: (id: string) => request('POST', `/pharmacy/orders/${id}/ready`),
  },
  /** Pharmacy operations (inventory + queue). */
  pharmacyOps: {
    incoming: () => request('GET', '/pharmacy/orders/incoming'),
    preparing: () => request('GET', '/pharmacy/orders/preparing'),
    ready: () => request('GET', '/pharmacy/orders/ready'),
    completed: () => request('GET', '/pharmacy/orders/completed'),
    accept: (id: string) => request('POST', `/pharmacy/orders/${id}/accept`),
    reject: (id: string, reason?: string) => request('POST', `/pharmacy/orders/${id}/reject`, { reason }),
    basketReview: () => request('GET', '/pharmacy/orders/basket-review'),
    awaitingApproval: () => request('GET', '/pharmacy/orders/awaiting-approval'),
    markPreparing: (id: string) => request('POST', `/pharmacy/orders/${id}/preparing`),
    markReady: (id: string) => request('POST', `/pharmacy/orders/${id}/ready`),
    partial: (id: string, unavailable_medicine_ids: string[]) => request('POST', `/pharmacy/orders/${id}/partial`, { unavailable_medicine_ids }),
    inventory: () => request('GET', '/pharmacy/inventory'),
    setStock: (medicine_id: string, stock_qty: number, is_available = true) => request('POST', '/pharmacy/inventory/stock', { medicine_id, stock_qty, is_available }),
    addMedicine: (body: { name_ar: string; name_en?: string; active_ingredient?: string; price: number; stock_qty: number; category?: string; requires_prescription?: boolean }) => request('POST', '/pharmacy/inventory/add', body),
    // Per-item operations
    orderDetail: (id: string) => request('GET', `/pharmacy/orders/${id}`),
    itemUnavailable: (id: string, idx: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/unavailable`),
    itemRestore: (id: string, idx: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/restore`),
    itemQty: (id: string, idx: number, qty: number) => request('POST', `/pharmacy/orders/${id}/items/${idx}/qty`, { qty }),
    itemSubstitute: (id: string, idx: number, body: { name_ar: string; name_en?: string; medicine_id?: string; qty?: number; price?: number; note?: string }) => request('POST', `/pharmacy/orders/${id}/items/${idx}/substitute`, body),
    submitBasket: (id: string, note?: string) => request('POST', `/pharmacy/orders/${id}/submit-basket`, { note }),
    setInsuranceStatus: (id: string, status: 'approved' | 'rejected' | 'pending', reason?: string) => request('POST', `/pharmacy/orders/${id}/insurance`, { status, reason }),
  },
};
