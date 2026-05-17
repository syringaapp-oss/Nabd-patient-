import { Injectable } from '@nestjs/common';

type Lang = 'ar' | 'en' | 'ur';
const DEFAULT: Lang = 'ar';

/**
 * Centralized i18n dictionary. Backend keys here are mirrored on each client.
 * RULE: every user-facing string must come from a key here.
 */
export const DICTIONARY: Record<string, Record<Lang, string>> = {
  'app.name': { ar: 'نبض', en: 'Nabd', ur: 'نبض' },
  'order_button': { ar: 'اطلب الآن', en: 'Order Now', ur: 'اب آرڈر کریں' },
  'common.ok': { ar: 'حسناً', en: 'OK', ur: 'ٹھیک ہے' },
  'common.cancel': { ar: 'إلغاء', en: 'Cancel', ur: 'منسوخ' },
  'common.save': { ar: 'حفظ', en: 'Save', ur: 'محفوظ' },
  'common.search': { ar: 'بحث', en: 'Search', ur: 'تلاش' },
  'common.confirm': { ar: 'تأكيد', en: 'Confirm', ur: 'تصدیق' },
  'common.next': { ar: 'التالي', en: 'Next', ur: 'اگلا' },
  'common.back': { ar: 'رجوع', en: 'Back', ur: 'واپس' },
  'common.delete': { ar: 'حذف', en: 'Delete', ur: 'حذف' },
  // Auth
  'auth.login': { ar: 'تسجيل دخول', en: 'Login', ur: 'لاگ ان' },
  'auth.register': { ar: 'إنشاء حساب', en: 'Create Account', ur: 'اکاؤنٹ بنائیں' },
  'auth.guest': { ar: 'تصفح كضيف', en: 'Browse as guest', ur: 'بطور مہمان دیکھیں' },
  // Home
  'home.hello': { ar: 'مرحباً', en: 'Hello', ur: 'ہیلو' },
  'home.search_placeholder': { ar: 'ابحث عن دواء أو طبيب...', en: 'Search medicine or doctor...', ur: 'دوا یا ڈاکٹر تلاش کریں...' },
  'home.quick_actions': { ar: 'إجراءات سريعة', en: 'Quick Actions', ur: 'تیز اقدامات' },
  'home.order_medicine': { ar: 'اطلب دواء', en: 'Order Medicine', ur: 'دوا آرڈر کریں' },
  'home.book_doctor': { ar: 'احجز طبيب', en: 'Book Doctor', ur: 'ڈاکٹر بک کریں' },
  'home.emergency': { ar: 'طوارئ', en: 'Emergency', ur: 'ایمرجنسی' },
  'home.upload_prescription': { ar: 'ارفع وصفة', en: 'Upload Prescription', ur: 'پرسکرپشن اپ لوڈ' },
  'home.ai_assistant': { ar: 'المساعد الذكي', en: 'AI Assistant', ur: 'ای آئی مددگار' },
  // Order states
  'order.state.CREATED': { ar: 'تم الإنشاء', en: 'Created', ur: 'بنایا گیا' },
  'order.state.PHARMACY_RECEIVED': { ar: 'استلمته الصيدلية', en: 'Pharmacy Received', ur: 'فارمیسی نے وصول کیا' },
  'order.state.ACCEPTED': { ar: 'تم القبول', en: 'Accepted', ur: 'منظور' },
  'order.state.PREPARING': { ar: 'جاري التجهيز', en: 'Preparing', ur: 'تیاری' },
  'order.state.READY_FOR_DISPATCH': { ar: 'جاهز للتوصيل', en: 'Ready', ur: 'تیار' },
  'order.state.OUT_FOR_DELIVERY': { ar: 'في الطريق', en: 'Out for Delivery', ur: 'روانگی' },
  'order.state.DELIVERED': { ar: 'تم التوصيل', en: 'Delivered', ur: 'دیدی گئی' },
  'order.state.CANCELLED': { ar: 'ملغي', en: 'Cancelled', ur: 'منسوخ' },
  // Notifications
  'notif.order_created.title': { ar: 'تم إنشاء طلبك', en: 'Order Created', ur: 'آرڈر بن گیا' },
  'notif.order_created.body': { ar: 'جاري إرساله للصيدلية', en: 'Sending to pharmacy', ur: 'فارمیسی بھیج رہے ہیں' },
  'notif.new_order.title': { ar: 'طلب جديد 📦', en: 'New Order 📦', ur: 'نیا آرڈر 📦' },
  'notif.new_order.body': { ar: 'اضغط للعرض', en: 'Tap to view', ur: 'دیکھنے کے لئے تھپکائیں' },
  'notif.order_accepted.title': { ar: 'تم قبول طلبك', en: 'Order Accepted', ur: 'آرڈر منظور' },
  'notif.order_accepted.body': { ar: 'الصيدلية تقوم بالتجهيز', en: 'Pharmacy is preparing', ur: 'فارمیسی تیار کر رہی ہے' },
  'notif.order_rejected.title': { ar: 'رفض الطلب', en: 'Order Rejected', ur: 'آرڈر مسترد' },
  'notif.order_rejected.body': { ar: 'يحتاج تدخل الإدارة', en: 'Admin intervention required', ur: 'ایڈمن کی مداخلت چاہئے' },
  'notif.order_delivered.title': { ar: 'تم التوصيل 🎉', en: 'Delivered 🎉', ur: 'دیدی گئی 🎉' },
  'notif.order_delivered.body': { ar: 'صحة وعافية', en: 'Stay healthy', ur: 'صحت مند رہیں' },
  'notif.order_escalated.title': { ar: 'تصعيد طلب', en: 'Order Escalated', ur: 'آرڈر إفاده' },
  'notif.order_escalated.body': { ar: 'يحتاج تدخلاً فورياً', en: 'Needs immediate action', ur: 'فوری کارروائی درکار' },
  'notif.emergency.title': { ar: '🚨 طوارئ!', en: '🚨 EMERGENCY!', ur: '🚨 ایمرجنسی' },
  'notif.emergency.body': { ar: 'مريض يحتاج تدخل فوري', en: 'Patient needs immediate help', ur: 'مریض کو فوری مدد درکار' },
  'notif.prescription_new.title': { ar: 'وصفة جديدة', en: 'New Prescription', ur: 'نئا نسخہ' },
  'notif.prescription_new.body': { ar: 'اضغط للعرض', en: 'Tap to view', ur: 'دیکھنے کے لئے تھپکائیں' },
  'notif.medicine_pending.title': { ar: 'دواء جديد للمراجعة', en: 'New Medicine for Review', ur: 'نئی دوا کے لئے جائزہ' },
  'notif.medicine_pending.body': { ar: 'تمت إضافة دواء غير موثق', en: 'Unverified medicine added', ur: 'غیر مصدقہ دوا شامل کی گئی' },
  'notif.medication_missed.title': { ar: 'فاتت جرعة!', en: 'Missed Dose!', ur: 'خوراک چھوٹ گئی!' },
  'notif.medication_missed.body': { ar: 'لا تنس جرعتك', en: "Don't forget your dose", ur: 'اپنی خوراک مت بھولیں' },
};

@Injectable()
export class I18nService {
  t(key: string, lang: Lang = DEFAULT, params?: Record<string, any>): string {
    const entry = DICTIONARY[key];
    if (!entry) return key;
    let v = entry[lang] || entry[DEFAULT] || key;
    if (params) for (const [k, val] of Object.entries(params)) v = v.replace(`{${k}}`, String(val));
    return v;
  }
  all(lang: Lang = DEFAULT) {
    const out: Record<string, string> = {};
    for (const k of Object.keys(DICTIONARY)) out[k] = DICTIONARY[k][lang] || DICTIONARY[k][DEFAULT];
    return out;
  }
  raw() {
    return DICTIONARY;
  }
}
