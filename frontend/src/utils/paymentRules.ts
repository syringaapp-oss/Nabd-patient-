/**
 * Unified Payment Rule Engine (frontend mirror of backend business-rules).
 *
 * Rules:
 *  - Home services (home-care, lab home visit, radiology home visit, doctor home visit):
 *      CARD or INSURANCE only. CASH is NOT allowed.
 *  - Online consultations (video / audio / chat):
 *      CARD only. CASH and INSURANCE not allowed (unless provider supports insurance billing,
 *      we still block cash. INSURANCE is allowed if provider accepts it).
 *  - In-clinic / In-hospital / In-branch / Facility visits:
 *      CASH, CARD, INSURANCE all allowed.
 *  - Pharmacy delivery:
 *      CASH, CARD, INSURANCE all allowed.
 */

export type PaymentMethod = 'cash' | 'card' | 'insurance';

export type ServiceContext =
  | 'home_visit'           // any home visit (labs/radiology/home-care/doctor home)
  | 'online_consultation'  // video/audio/chat
  | 'in_clinic'            // doctor clinic visit, lab/radiology facility visit
  | 'pharmacy_delivery';   // pharmacy order

export interface PaymentOption {
  method: PaymentMethod;
  enabled: boolean;
  reason?: string; // Arabic explanation if disabled
}

const REASONS = {
  home_no_cash: 'الدفع نقداً غير متاح للخدمات المنزلية. الرجاء استخدام البطاقة أو التأمين.',
  online_no_cash: 'الدفع نقداً غير متاح للاستشارات الإلكترونية. الدفع بالبطاقة فقط.',
  online_no_insurance: 'التأمين غير مفعّل للاستشارات الإلكترونية حالياً.',
};

export function getPaymentOptions(ctx: ServiceContext, opts?: { acceptsInsurance?: boolean }): PaymentOption[] {
  switch (ctx) {
    case 'home_visit':
      return [
        { method: 'cash', enabled: false, reason: REASONS.home_no_cash },
        { method: 'card', enabled: true },
        { method: 'insurance', enabled: opts?.acceptsInsurance !== false, reason: opts?.acceptsInsurance === false ? 'المزوّد لا يقبل التأمين' : undefined },
      ];
    case 'online_consultation':
      return [
        { method: 'cash', enabled: false, reason: REASONS.online_no_cash },
        { method: 'card', enabled: true },
        { method: 'insurance', enabled: false, reason: REASONS.online_no_insurance },
      ];
    case 'in_clinic':
    case 'pharmacy_delivery':
    default:
      return [
        { method: 'cash', enabled: true },
        { method: 'card', enabled: true },
        { method: 'insurance', enabled: opts?.acceptsInsurance !== false, reason: opts?.acceptsInsurance === false ? 'المزوّد لا يقبل التأمين' : undefined },
      ];
  }
}

export function isPaymentAllowed(ctx: ServiceContext, method: PaymentMethod, opts?: { acceptsInsurance?: boolean }): { ok: boolean; reason?: string } {
  const opt = getPaymentOptions(ctx, opts).find(o => o.method === method);
  if (!opt) return { ok: false, reason: 'طريقة الدفع غير معروفة' };
  return { ok: opt.enabled, reason: opt.reason };
}

export function firstAllowedMethod(ctx: ServiceContext, opts?: { acceptsInsurance?: boolean }): PaymentMethod {
  return getPaymentOptions(ctx, opts).find(o => o.enabled)?.method || 'card';
}

export function describeServiceContext(ctx: ServiceContext): string {
  switch (ctx) {
    case 'home_visit': return 'زيارة منزلية';
    case 'online_consultation': return 'استشارة إلكترونية';
    case 'in_clinic': return 'في المنشأة';
    case 'pharmacy_delivery': return 'توصيل صيدلية';
  }
}
