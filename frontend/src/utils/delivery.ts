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
