/**
 * Centralized i18n dictionary mirroring the backend.
 * The backend is the source of truth; we fetch /api/v2/i18n?lang=XX at startup
 * and merge into this dictionary. These are the offline fallbacks.
 */
export type Lang = 'ar' | 'en' | 'ur';
export const SUPPORTED_LANGS: Lang[] = ['ar', 'en', 'ur'];
export const DEFAULT_LANG: Lang = 'ar';
export const RTL_LANGS: Lang[] = ['ar', 'ur'];

export const FALLBACK_DICT: Record<string, Record<Lang, string>> = {
  'app.name': { ar: 'نبض', en: 'Nabd', ur: 'نبض' },
  'app.tagline': { ar: 'صحتك بنبضة واحدة', en: 'Healthcare in one pulse', ur: 'ایک دھڑکن میں صحت' },
  'common.ok': { ar: 'حسناً', en: 'OK', ur: 'ٹھیک ہے' },
  'common.cancel': { ar: 'إلغاء', en: 'Cancel', ur: 'منسوخ' },
  'common.save': { ar: 'حفظ', en: 'Save', ur: 'محفوظ' },
  'common.search': { ar: 'بحث', en: 'Search', ur: 'تلاش' },
  'common.retry': { ar: 'إعادة المحاولة', en: 'Retry', ur: 'دوبارہ' },
  'common.loading': { ar: 'جارِي التحميل...', en: 'Loading...', ur: 'لوڈینگ...' },
  'common.empty': { ar: 'لا توجد بيانات', en: 'No data', ur: 'کوئی ڈیٹا نہیں' },
  'common.error': { ar: 'حدث خطأ', en: 'An error occurred', ur: 'خرابی' },
  'common.error_network': { ar: 'تعذّر الاتصال بالخادم', en: 'Cannot reach server', ur: 'سرور رابطہ نہیں' },
  'common.currency': { ar: 'ر.س', en: 'SAR', ur: 'ر.س' },
  'common.total': { ar: 'الإجمالي', en: 'Total', ur: 'ٹوٹل' },
  'common.subtotal': { ar: 'المجموع', en: 'Subtotal', ur: 'سب ٹوٹل' },
  'common.delivery_fee': { ar: 'رسوم التوصيل', en: 'Delivery fee', ur: 'ڈلیوری' },
  'common.qty': { ar: 'الكمية', en: 'Quantity', ur: 'مقدار' },
  'common.back': { ar: 'رجوع', en: 'Back', ur: 'واپس' },
  'auth.welcome': { ar: 'أهلاً بك في نبض', en: 'Welcome to Nabd', ur: 'نبض میں خوش آمدید' },
  'auth.subtitle': { ar: 'منصتك الصحية المتكاملة', en: 'Your complete healthcare platform', ur: 'آپ کا ہیلتھ پلیٹ فارم' },
  'auth.login': { ar: 'تسجيل دخول', en: 'Login', ur: 'لاگ ان' },
  'auth.register': { ar: 'إنشاء حساب', en: 'Create Account', ur: 'اکاؤنٹ بنائیں' },
  'auth.guest': { ar: 'تصفح كضيف', en: 'Browse as guest', ur: 'بطور مہمان' },
  'auth.phone': { ar: 'رقم الجوال', en: 'Phone', ur: 'فون' },
  'auth.password': { ar: 'كلمة المرور', en: 'Password', ur: 'پاس ورڈ' },
  'auth.full_name': { ar: 'الاسم الكامل', en: 'Full Name', ur: 'پورا نام' },
  'auth.have_account': { ar: 'لديك حساب؟', en: 'Have an account?', ur: 'اکاؤنٹ ہے؟' },
  'auth.no_account': { ar: 'لا تملك حساباً؟', en: 'No account?', ur: 'اکاؤنٹ نہیں؟' },
  'auth.logout': { ar: 'تسجيل خروج', en: 'Logout', ur: 'لاگ آؤٹ' },
  'auth.invalid_credentials': { ar: 'بيانات الدخول غير صحيحة', en: 'Invalid credentials', ur: 'غلط معلومات' },
  'home.hello': { ar: 'مرحباً', en: 'Hello', ur: 'ہیلو' },
  'home.search_placeholder': { ar: 'ابحث عن دواء...', en: 'Search medicine...', ur: 'دوا تلاش...' },
  'home.quick_actions': { ar: 'إجراءات سريعة', en: 'Quick Actions', ur: 'تیز اقدامات' },
  'home.order_medicine': { ar: 'اطلب دواء', en: 'Order Medicine', ur: 'دوا آرڈر' },
  'home.book_doctor': { ar: 'احجز طبيب', en: 'Book Doctor', ur: 'ڈاکٹر بک' },
  'home.emergency': { ar: 'طوارئ', en: 'Emergency', ur: 'ایمرجنسی' },
  'home.upload_prescription': { ar: 'ارفع وصفة', en: 'Upload Rx', ur: 'نسخہ' },
  'home.featured_pharmacies': { ar: 'صيدليات قريبة', en: 'Nearby Pharmacies', ur: 'فارمیسی' },
  'home.popular_medicines': { ar: 'الأكثر طلباً', en: 'Most Popular', ur: 'مقبول' },
  'home.categories': { ar: 'الأقسام', en: 'Categories', ur: 'زمرے' },
  // Tabs (locked 5)
  'tab.consultations': { ar: 'استشارات', en: 'Consultations', ur: 'مشورے' },
  'tab.pharmacy': { ar: 'صيدلية', en: 'Pharmacy', ur: 'فارمیسی' },
  'tab.labs': { ar: 'تحاليل وأشعة', en: 'Labs & Imaging', ur: 'لیبز' },
  'tab.home_care': { ar: 'رعاية منزلية', en: 'Home Care', ur: 'گھریلو' },
  'tab.my_health': { ar: 'صحتي', en: 'My Health', ur: 'میری صحت' },
  // Service summaries
  'svc.lab.name': { ar: 'تحاليل مخبرية', en: 'Laboratory Tests', ur: 'لیب ٹیسٹ' },
  'svc.lab.desc': { ar: 'عيّنات في المنزل', en: 'Sample collection at home', ur: 'گھر سے سیمپل' },
  'svc.radiology.name': { ar: 'أشعة', en: 'Radiology', ur: 'ریڈیولوجی' },
  'svc.radiology.desc': { ar: 'احجز فحصاً شعاعياً', en: 'Book a scan', ur: 'اسکین' },
  'svc.coming_soon': { ar: 'قريباً', en: 'Coming Soon', ur: 'جلد ہی' },
  // Care quick (minimum so screens render before bundle loads)
  'care.book_now': { ar: 'احجز الآن', en: 'Book Now', ur: 'بک کریں' },
  'care.greeting': { ar: 'إيه الخدمة الصحية اللي محتاجها؟', en: 'What service do you need?', ur: 'آپ کو کیا چاہیے؟' },
  'common.next': { ar: 'التالي', en: 'Next', ur: 'اگلا' },
  'cat.medications': { ar: 'أدوية', en: 'Medications', ur: 'ادویات' },
  'cat.vitamins': { ar: 'فيتامينات', en: 'Vitamins', ur: 'وٹامنز' },
  'cat.skincare': { ar: 'العناية بالبشرة', en: 'Skincare', ur: 'سکن' },
  'cat.baby': { ar: 'الأم والطفل', en: 'Mom & Baby', ur: 'ماں و بچہ' },
  'cat.personal_care': { ar: 'عناية شخصية', en: 'Personal Care', ur: 'ذاتی' },
  'cat.medical_devices': { ar: 'أجهزة طبية', en: 'Medical Devices', ur: 'طبی آلات' },
  'search.title': { ar: 'البحث', en: 'Search', ur: 'تلاش' },
  'search.no_results': { ar: 'لا توجد نتائج', en: 'No results', ur: 'کوئی نتیجہ نہیں' },
  'cart.title': { ar: 'السلة', en: 'Cart', ur: 'کارٹ' },
  'cart.empty_title': { ar: 'سلتك فارغة', en: 'Your cart is empty', ur: 'کارٹ خالی' },
  'cart.empty_subtitle': { ar: 'تصفح الأدوية وأضف ما تحتاجه', en: 'Browse medicines and add what you need', ur: 'دوائیاں' },
  'cart.start_shopping': { ar: 'ابدأ التسوق', en: 'Start Shopping', ur: 'خریداری' },
  'cart.checkout_button': { ar: 'إتمام الطلب', en: 'Place Order', ur: 'آرڈر دیں' },
  'cart.select_pharmacy': { ar: 'اختر صيدلية', en: 'Select pharmacy', ur: 'فارمیسی' },
  'cart.order_success': { ar: 'تم إنشاء طلبك بنجاح 🎉', en: 'Order placed 🎉', ur: 'آرڈر کامیاب 🎉' },
  'orders.title': { ar: 'طلباتي', en: 'My Orders', ur: 'میرے آرڈرز' },
  'orders.empty_title': { ar: 'لا توجد طلبات', en: 'No orders yet', ur: 'کوئی آرڈر نہیں' },
  'orders.empty_subtitle': { ar: 'اطلب دوائك الأول من نبض', en: 'Place your first order with Nabd', ur: 'پہلا آرڈر' },
  'orders.tracking_title': { ar: 'تتبع الطلب', en: 'Track Order', ur: 'ٹریک' },
  'orders.reorder': { ar: 'إعادة طلب', en: 'Reorder', ur: 'دوبارہ' },
  'orders.cancel': { ar: 'إلغاء الطلب', en: 'Cancel Order', ur: 'منسوخ' },
  'orders.timeline_title': { ar: 'مراحل الطلب', en: 'Order Timeline', ur: 'ٹائم لائن' },
  'order.state.CREATED': { ar: 'تم الإنشاء', en: 'Created', ur: 'بنایا' },
  'order.state.VALIDATED': { ar: 'تم التحقق', en: 'Validated', ur: 'تصدیق' },
  'order.state.PHARMACY_RECEIVED': { ar: 'استلمته الصيدلية', en: 'Pharmacy Received', ur: 'فارمیسی' },
  'order.state.ACCEPTED': { ar: 'تم القبول', en: 'Accepted', ur: 'منظور' },
  'order.state.PREPARING': { ar: 'جاري التجهيز', en: 'Preparing', ur: 'تیاری' },
  'order.state.READY_FOR_DISPATCH': { ar: 'جاهز للتوصيل', en: 'Ready', ur: 'تیار' },
  'order.state.ASSIGNED_TO_DELIVERY': { ar: 'تم التعيين لسائق', en: 'Assigned to Driver', ur: 'ڈرائور' },
  'order.state.OUT_FOR_DELIVERY': { ar: 'في الطريق إليك', en: 'Out for Delivery', ur: 'روانگی' },
  'order.state.DELIVERED': { ar: 'تم التوصيل ✓', en: 'Delivered ✓', ur: 'دیدی گئی ✓' },
  'order.state.CANCELLED': { ar: 'ملغي', en: 'Cancelled', ur: 'منسوخ' },
  'order.state.ESCALATED_TO_ADMIN': { ar: 'بمراجعة الإدارة', en: 'Admin Review', ur: 'ایڈمن' },
  'order.state.REJECTED': { ar: 'مرفوض', en: 'Rejected', ur: 'مسترد' },
  'order.state.PARTIALLY_FULFILLED': { ar: 'مجهز جزئياً', en: 'Partially Fulfilled', ur: 'جزوی' },
  'health.title': { ar: 'صحتي', en: 'My Health', ur: 'میری صحت' },
  'health.timeline': { ar: 'السجل الصحي', en: 'Health Timeline', ur: 'صحت' },
  'health.empty_title': { ar: 'سجلك الصحي فارغ', en: 'Health log empty', ur: 'خالی' },
  'health.empty_subtitle': { ar: 'سيظهر هنا تاريخ طلباتك ووصفاتك', en: 'Your orders & rx', ur: 'آرڈرز' },
  'emergency.title': { ar: 'طوارئ', en: 'Emergency', ur: 'ایمرجنسی' },
  'emergency.subtitle': { ar: 'اضغط إذا كنت في حالة حرجة', en: 'Tap if critical', ur: 'اہم' },
  'emergency.button': { ar: 'استدعاء طارئ 🚨', en: 'Trigger Emergency 🚨', ur: 'ایمرجنسی 🚨' },
  'emergency.symptoms_label': { ar: 'صف الأعراض', en: 'Describe symptoms', ur: 'علامات' },
  'emergency.triggered': { ar: 'تم استدعاء الطوارئ ✓', en: 'Emergency triggered ✓', ur: 'فعال ✓' },
  'emergency.triggered_subtitle': { ar: 'سيتم التواصل معك فوراً', en: 'We will contact you soon', ur: 'رابطہ' },
  'profile.title': { ar: 'حسابي', en: 'Profile', ur: 'پروفائل' },
  'profile.language': { ar: 'اللغة', en: 'Language', ur: 'زبان' },
  'profile.about': { ar: 'عن التطبيق', en: 'About', ur: 'بارے میں' },
  'tab.home': { ar: 'الرئيسية', en: 'Home', ur: 'ہوم' },
  'tab.search': { ar: 'البحث', en: 'Search', ur: 'تلاش' },
  'tab.cart': { ar: 'السلة', en: 'Cart', ur: 'کارٹ' },
  'tab.health': { ar: 'صحتي', en: 'Health', ur: 'صحت' },
  'tab.profile': { ar: 'حسابي', en: 'Profile', ur: 'پروفائل' },
  'med.prescription_required': { ar: 'يستلزم وصفة', en: 'Rx required', ur: 'نسخہ ضروری' },
  'med.unverified': { ar: 'غير موثّق', en: 'Unverified', ur: 'غیر تصدیق' },
  'med.add_to_cart': { ar: 'أضف للسلة', en: 'Add to Cart', ur: 'کارٹ شامل' },
  'med.added_to_cart': { ar: 'أُضيف إلى السلة', en: 'Added to cart', ur: 'کارٹ میں' },
};

let currentLang: Lang = DEFAULT_LANG;
let runtimeDict: Record<string, string> = {};

export function setLang(l: Lang) {
  currentLang = SUPPORTED_LANGS.includes(l) ? l : DEFAULT_LANG;
}
export function getLang(): Lang {
  return currentLang;
}
export function isRTL(): boolean {
  return RTL_LANGS.includes(currentLang);
}
export function applyServerBundle(bundle: Record<string, string>) {
  runtimeDict = { ...runtimeDict, ...bundle };
}
export function t(key: string, params?: Record<string, string | number>): string {
  let v = runtimeDict[key] ?? FALLBACK_DICT[key]?.[currentLang] ?? FALLBACK_DICT[key]?.[DEFAULT_LANG] ?? key;
  if (params) for (const [k, val] of Object.entries(params)) v = v.replace(`{${k}}`, String(val));
  return v;
}
