/**
 * Unified Lifecycle Renderer Config
 * Single source of UX truth — every screen (tracking, jobs, admin) must
 * derive colors/labels/icons from here.
 */
export type UniversalState =
  | 'REQUESTED' | 'MATCHING' | 'ASSIGNED'
  | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export const LIFECYCLE_COLOR: Record<UniversalState, string> = {
  REQUESTED: '#6b7280',
  MATCHING: '#f59e0b',
  ASSIGNED: '#3b82f6',
  CONFIRMED: '#10b981',
  IN_PROGRESS: '#0ea5e9',
  COMPLETED: '#16a34a',
  CANCELLED: '#ef4444',
};

export const LIFECYCLE_LABEL_AR: Record<UniversalState, string> = {
  REQUESTED: 'تم الإنشاء',
  MATCHING: 'جاري البحث',
  ASSIGNED: 'تم التعيين',
  CONFIRMED: 'تم التأكيد',
  IN_PROGRESS: 'قيد التنفيذ',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغي',
};

export const LIFECYCLE_LABEL_EN: Record<UniversalState, string> = {
  REQUESTED: 'Requested',
  MATCHING: 'Matching',
  ASSIGNED: 'Assigned',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const LIFECYCLE_ICON: Record<UniversalState, string> = {
  REQUESTED: '📝',
  MATCHING: '🔍',
  ASSIGNED: '👤',
  CONFIRMED: '✅',
  IN_PROGRESS: '⚙️',
  COMPLETED: '🎉',
  CANCELLED: '❌',
};

export const KIND_LABEL_AR: Record<string, string> = {
  pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', nursing: 'رعاية منزلية', consultation: 'استشارة',
};
export const KIND_LABEL_EN: Record<string, string> = {
  pharmacy: 'Pharmacy', lab: 'Lab', radiology: 'Radiology', nursing: 'Home Care', consultation: 'Consultation',
};

export const ORDERED_STATES: UniversalState[] = [
  'REQUESTED', 'MATCHING', 'ASSIGNED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED',
];

/** Helper: get color for state with safe fallback. */
export const colorFor = (s?: string) => (s && LIFECYCLE_COLOR[s as UniversalState]) || '#6b7280';
/** Helper: get Arabic label (production default). */
export const labelFor = (s?: string) => (s && LIFECYCLE_LABEL_AR[s as UniversalState]) || s || '';
/** Helper: kind to Arabic label. */
export const kindLabel = (k?: string) => (k && KIND_LABEL_AR[k]) || k || '';
