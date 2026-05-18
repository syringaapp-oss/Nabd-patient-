/**
 * Pharmacy API client (Phase 2A-rework + 2C UI).
 * Talks to /api/v2/* endpoints. RTL-aware error normalization is handled by the
 * shared `apiFetch` helper from ./client.
 */
import { apiFetch } from './client';

export const PharmacyOrderStateLabelAr: Record<string, string> = {
  draft: 'مسودة',
  intake_processing: 'معالجة الروشتة',
  ready_for_split: 'جاهز',
  broadcasting: 'جارٍ البث',
  awaiting_full_acceptance: 'بانتظار إستقبال كامل',
  negotiating_substitutes: 'تفاوض على بدائل',
  allocating: 'تخصيص',
  partially_allocated: 'موزع جزئياً',
  fully_allocated: 'تم التخصيص بالكامل',
  manual_review: 'مراجعة يدوية',
  confirmed: 'مؤكد',
  in_fulfillment: 'جارٍ التجهيز',
  out_for_delivery: 'في الطريق',
  delivered: 'تم التوصيل',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const PharmacyAllocationStateLabelAr: Record<string, string> = {
  pending_review: 'بانتظار مراجعتك',
  partially_confirmed: 'تأكيد جزئي',
  confirmed: 'مؤكد',
  preparing: 'جارٍ التجهيز',
  ready_for_pickup: 'جاهز',
  out_for_delivery: 'في الطريق',
  delivered: 'تم التوصيل',
  rejected: 'مرفوض',
  cancelled: 'ملغي',
  expired: 'منتهي',
};

export const pharmacyApi = {
  patient: {
    list: (status?: string) => apiFetch(`/api/v2/patient/pharmacy/orders${status ? `?status=${status}` : ''}`),
    detail: (id: string) => apiFetch(`/api/v2/patient/pharmacy/orders/${id}`),
    cancel: (id: string, reason?: string) => apiFetch(`/api/v2/patient/pharmacy/orders/${id}/cancel`, { method: 'POST', body: { reason: reason || '' } }),
    shortageLookup: (params: { sku?: string; generic_name?: string }) => {
      const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([_, v]) => v))) as any;
      return apiFetch(`/api/v2/patient/pharmacy/shortage-flags/lookup?${qs.toString()}`);
    },
  },
  broadcasts: {
    list: () => apiFetch('/api/v2/provider/pharmacy/broadcasts'),
    detail: (id: string) => apiFetch(`/api/v2/provider/pharmacy/broadcasts/${id}`),
    claimAll: (orderId: string) => apiFetch(`/api/v2/provider/pharmacy/broadcasts/${orderId}/i-have-all`, { method: 'POST' }),
    respondPartial: (orderId: string, items: any[]) => apiFetch(`/api/v2/provider/pharmacy/broadcasts/${orderId}/i-have-partial`, { method: 'POST', body: { items } }),
  },
  allocations: {
    list: (status?: string) => apiFetch(`/api/v2/provider/pharmacy/allocations${status ? `?status=${status}` : ''}`),
    detail: (id: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}`),
    itemAction: (id: string, itemId: string, body: any) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/items/${itemId}`, { method: 'POST', body }),
    confirm: (id: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/confirm`, { method: 'POST' }),
    preparing: (id: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/preparing`, { method: 'POST' }),
    ready: (id: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/ready`, { method: 'POST' }),
    outForDelivery: (id: string, body?: any) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/out-for-delivery`, { method: 'POST', body: body || {} }),
    delivered: (id: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/delivered`, { method: 'POST' }),
    cancel: (id: string, reason: string) => apiFetch(`/api/v2/provider/pharmacy/allocations/${id}/cancel`, { method: 'POST', body: { reason } }),
  },
  chat: {
    threads: (order_id?: string) => apiFetch(`/api/v2/pharmacy/chat/threads${order_id ? `?order_id=${order_id}` : ''}`),
    messages: (threadId: string) => apiFetch(`/api/v2/pharmacy/chat/threads/${threadId}/messages`),
    post: (threadId: string, body: any) => apiFetch(`/api/v2/pharmacy/chat/threads/${threadId}/messages`, { method: 'POST', body }),
    accept: (threadId: string, msgId: string) => apiFetch(`/api/v2/pharmacy/chat/threads/${threadId}/accept-substitute/${msgId}`, { method: 'POST' }),
    reject: (threadId: string) => apiFetch(`/api/v2/pharmacy/chat/threads/${threadId}/reject`, { method: 'POST' }),
    removeItem: (threadId: string) => apiFetch(`/api/v2/pharmacy/chat/threads/${threadId}/remove-item`, { method: 'POST' }),
  },
  shortage: {
    list: (status?: string) => apiFetch(`/api/v2/provider/pharmacy/shortage-flags${status ? `?status=${status}` : ''}`),
    report: (body: { sku?: string; generic_name?: string; name_ar?: string; dosage?: string; form?: string; reason?: string }) => apiFetch('/api/v2/provider/pharmacy/shortage-flags', { method: 'POST', body }),
  },
  admin: {
    events: (filter: { type?: string; entity_type?: string; entity_id?: string; pharmacy_account_id?: string; patient_account_id?: string; since_minutes?: number; limit?: number } = {}) => {
      const q = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => { if (v != null && v !== '') q.set(k, String(v)); });
      return apiFetch(`/api/v2/admin/events${q.toString() ? '?' + q : ''}`);
    },
    trace: (entity_type: string, entity_id: string) => apiFetch(`/api/v2/admin/events/trace?entity_type=${entity_type}&entity_id=${entity_id}`),
    expireStaleBroadcasts: (minutes = 10) => apiFetch(`/api/v2/admin/pharmacy/broadcasts/expire-stale?minutes=${minutes}`, { method: 'POST' }),
    expireStaleAllocations: () => apiFetch('/api/v2/admin/pharmacy/expire-stale-allocations', { method: 'POST' }),
    advanceBroadcast: (orderId: string) => apiFetch(`/api/v2/admin/pharmacy/broadcasts/${orderId}/advance`, { method: 'POST' }),
    fallbackSplit: (orderId: string) => apiFetch(`/api/v2/admin/pharmacy/broadcasts/${orderId}/fallback-split`, { method: 'POST' }),
  },
};
