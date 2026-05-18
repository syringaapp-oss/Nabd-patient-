/**
 * Delivery visibility layer (Phase 2 — UI only).
 * Derives delivery semantics from existing allocation fields without backend changes.
 */
import { Theme } from '@/src/theme';

export type DeliveryStatus =
  | 'not_assigned'
  | 'assigned'
  | 'preparing'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'failed';

export const DeliveryLabelAr: Record<DeliveryStatus, string> = {
  not_assigned: 'لم يُعيَّن مندوب',
  assigned: 'تم تعيين المندوب',
  preparing: 'تجهيز الطلب',
  picked_up: 'تم الاستلام',
  in_transit: 'في الطريق',
  delivered: 'تم التوصيل',
  failed: 'فشل التوصيل',
};

export function deliveryColor(s: DeliveryStatus): string {
  switch (s) {
    case 'delivered': return Theme.success;
    case 'failed': return Theme.danger;
    case 'in_transit': return Theme.purple;
    case 'picked_up': return Theme.primary;
    case 'preparing': return Theme.warning;
    case 'assigned': return Theme.primary;
    default: return Theme.textSubtle;
  }
}

/** Map allocation.status → delivery status for UI semantics. */
export function mapAllocToDelivery(allocStatus?: string): DeliveryStatus {
  switch (allocStatus) {
    case 'delivered': return 'delivered';
    case 'out_for_delivery': return 'in_transit';
    case 'ready_for_pickup': return 'picked_up';
    case 'preparing': return 'preparing';
    case 'confirmed':
    case 'partially_confirmed':
      return 'assigned';
    case 'cancelled':
    case 'rejected':
    case 'expired':
      return 'failed';
    default: return 'not_assigned';
  }
}

/** Generate deterministic simulated courier name from pharmacy_account_id. */
export function simulatedCourier(pharmacyId?: string): { name: string; id: string } {
  if (!pharmacyId) return { name: 'مندوب غير مُعيَّن', id: '' };
  const seed = pharmacyId.charCodeAt(0) + pharmacyId.charCodeAt(pharmacyId.length - 1);
  const names = ['عبدالله', 'سلمان', 'خالد', 'محمد', 'أحمد', 'فهد', 'يوسف', 'سعد'];
  const n = names[seed % names.length];
  return { name: `${n} (محاكاة)`, id: `sim-${pharmacyId.slice(0, 6)}` };
}

/** Simple ETA heuristic based on current delivery status + estimated_preparation_minutes. */
export function etaHeuristic(allocStatus?: string, prepMin?: number): { minutes: number; label: string } {
  const base: Record<string, number> = {
    pending_review: 60, partially_confirmed: 50, confirmed: 45,
    preparing: 35, ready_for_pickup: 20, out_for_delivery: 12, delivered: 0,
  };
  const minutes = (base[allocStatus || ''] ?? 60) + (prepMin ? Math.max(0, prepMin - 10) : 0);
  if (allocStatus === 'delivered') return { minutes: 0, label: 'وصل' };
  return { minutes, label: `~${minutes} دقيقة` };
}

/** Map event type → delivery semantic label. Used by admin events screen. */
export function eventToDeliveryLabel(eventType: string, reason?: string): string | null {
  if (eventType === 'allocation.created') return 'تعيين مندوب';
  if (eventType === 'allocation.updated') {
    if (/out_for_delivery/.test(reason || '')) return 'بدء التوصيل';
    if (/ready/.test(reason || '')) return 'جاهز للاستلام';
    if (/preparing/.test(reason || '')) return 'بدء التجهيز';
    if (/delivered/.test(reason || '')) return 'تم التوصيل';
  }
  if (eventType === 'allocation.cancelled') return 'فشل التوصيل';
  return null;
}

/** Compute a simulated courier position [0..1] along path between pharmacy and patient. */
export function simulatedCourierProgress(allocStatus?: string): number {
  switch (allocStatus) {
    case 'delivered': return 1;
    case 'out_for_delivery': return 0.65 + (Math.sin(Date.now() / 8000) + 1) * 0.15; // animated
    case 'ready_for_pickup': return 0.1;
    case 'preparing': return 0.05;
    default: return 0;
  }
}

// ====================== Phase 3: Driver Layer (UI-only simulation) ======================

export type DriverStatus = 'available' | 'busy' | 'offline';

export const DriverStatusLabelAr: Record<DriverStatus, string> = {
  available: 'متاح',
  busy: 'مشغول',
  offline: 'غير متصل',
};

export function driverColor(s: DriverStatus): string {
  if (s === 'available') return Theme.success;
  if (s === 'busy') return Theme.warning;
  return Theme.textSubtle;
}

// Deterministic simulated drivers pool (8 drivers)
const SIM_DRIVERS = [
  { id: 'drv_001', name: 'عبدالله الحربي', vehicle: 'دراجة نارية' },
  { id: 'drv_002', name: 'سلمان القحطاني', vehicle: 'سيارة' },
  { id: 'drv_003', name: 'خالد العتيبي', vehicle: 'دراجة نارية' },
  { id: 'drv_004', name: 'محمد الشهري', vehicle: 'سيارة' },
  { id: 'drv_005', name: 'أحمد الزهراني', vehicle: 'دراجة نارية' },
  { id: 'drv_006', name: 'فهد الدوسري', vehicle: 'سيارة' },
  { id: 'drv_007', name: 'يوسف المالكي', vehicle: 'دراجة نارية' },
  { id: 'drv_008', name: 'سعد الغامدي', vehicle: 'سيارة' },
];

export function simulatedDriverFor(alloc: any): { id: string; name: string; vehicle: string; gps_lat: null; gps_lng: null; route_polyline: null } {
  const seed = (alloc?.pharmacy_account_id || alloc?.id || '').charCodeAt(0) || 0;
  const d = SIM_DRIVERS[seed % SIM_DRIVERS.length];
  // Real fields are placeholders for future GPS integration
  return { ...d, gps_lat: null, gps_lng: null, route_polyline: null };
}

export function driverStatusFromAllocStatus(allocStatus?: string): DriverStatus {
  if (['preparing', 'ready_for_pickup', 'out_for_delivery', 'confirmed', 'partially_confirmed'].includes(allocStatus || '')) return 'busy';
  return 'available';
}

/** Approximate haversine distance in km between two coords. */
export function approxDistanceKm(lat1?: number, lng1?: number, lat2?: number, lng2?: number): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/** Planned route steps for an allocation (pharmacy → patient). */
export function plannedRouteSteps(alloc: any): { label: string; sub?: string; meta?: string }[] {
  const distance = approxDistanceKm(
    alloc?.pickup_location?.lat, alloc?.pickup_location?.lng,
    alloc?.dropoff_location?.lat, alloc?.dropoff_location?.lng,
  );
  return [
    { label: 'استلام من الصيدلية', sub: alloc?.pickup_location?.label || `صيدلية #${(alloc?.pharmacy_account_id || '').slice(0, 6)}`, meta: 'نقطة البدء' },
    { label: 'في الطريق', sub: distance != null ? `~${distance} كم` : 'مسار مباشر', meta: 'انتقال' },
    { label: 'تسليم للمريض', sub: alloc?.dropoff_location?.label || 'عنوان المريض', meta: 'نقطة النهاية' },
  ];
}

/** Extend delivery event mapping to include synthetic driver events. */
export function deliveryEventTypeOf(e: any): string | null {
  if (e?.type === 'allocation.created') return 'driver_assigned';
  if (e?.type === 'allocation.updated' && /out_for_delivery/.test(e?.reason_code || '')) return 'delivery_started';
  if (e?.type === 'allocation.updated' && /delivered/.test(e?.reason_code || '')) return 'delivery_completed';
  if (e?.type === 'order.completed') return 'delivery_completed';
  if (e?.type === 'allocation.cancelled') return 'driver_status_changed';
  return null;
}
