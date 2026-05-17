import { Injectable } from '@nestjs/common';

type Lang = 'ar' | 'en' | 'ur';
const DEFAULT: Lang = 'ar';

/**
 * Centralized i18n dictionary. Backend keys here are mirrored on each client.
 * RULE: every user-facing string must come from a key here.
 */
export const DICTIONARY: Record<string, Record<Lang, string>> = {
  // ============ Core ============
  'app.name': { ar: 'نبض', en: 'Nabd', ur: 'نبض' },
  'app.tagline': { ar: 'صحتك بنبضة واحدة', en: 'Healthcare in one pulse', ur: 'ایک دھڑکن میں صحت' },
  'common.ok': { ar: 'حسناً', en: 'OK', ur: 'ٹھیک ہے' },
  'common.cancel': { ar: 'إلغاء', en: 'Cancel', ur: 'منسوخ' },
  'common.save': { ar: 'حفظ', en: 'Save', ur: 'محفوظ' },
  'common.search': { ar: 'بحث', en: 'Search', ur: 'تلاش' },
  'common.confirm': { ar: 'تأكيد', en: 'Confirm', ur: 'تصدیق' },
  'common.next': { ar: 'التالي', en: 'Next', ur: 'اگلا' },
  'common.back': { ar: 'رجوع', en: 'Back', ur: 'واپس' },
  'common.delete': { ar: 'حذف', en: 'Delete', ur: 'حذف' },
  'common.add': { ar: 'إضافة', en: 'Add', ur: 'شامل' },
  'common.continue': { ar: 'متابعة', en: 'Continue', ur: 'جاری رکھیں' },
  'common.retry': { ar: 'إعادة المحاولة', en: 'Retry', ur: 'دوبارہ کوشش' },
  'common.loading': { ar: 'جارٍ التحميل...', en: 'Loading...', ur: 'لوڈ ہو رہا ہے...' },
  'common.empty': { ar: 'لا توجد بيانات', en: 'No data', ur: 'کوئی ڈیٹا نہیں' },
  'common.error': { ar: 'حدث خطأ', en: 'An error occurred', ur: 'خرابی ہوئی' },
  'common.error_network': { ar: 'تعذّر الاتصال بالخادم', en: 'Cannot reach server', ur: 'سرور سے رابطہ نہیں' },
  'common.currency': { ar: 'ر.س', en: 'SAR', ur: 'ر.س' },
  'common.total': { ar: 'الإجمالي', en: 'Total', ur: 'ٹوٹل' },
  'common.subtotal': { ar: 'المجموع', en: 'Subtotal', ur: 'سب ٹوٹل' },
  'common.delivery_fee': { ar: 'رسوم التوصيل', en: 'Delivery fee', ur: 'ڈلیوری فیس' },
  'common.checkout': { ar: 'الدفع', en: 'Checkout', ur: 'چیک آؤٹ' },
  'common.qty': { ar: 'الكمية', en: 'Quantity', ur: 'مقدار' },

  // ============ Auth ============
  'auth.welcome': { ar: 'أهلاً بك في نبض', en: 'Welcome to Nabd', ur: 'نبض میں خوش آمدید' },
  'auth.subtitle': { ar: 'منصتك الصحية المتكاملة', en: 'Your complete healthcare platform', ur: 'آپ کا مکمل ہیلتھ پلیٹ فارم' },
  'auth.login': { ar: 'تسجيل دخول', en: 'Login', ur: 'لاگ ان' },
  'auth.register': { ar: 'إنشاء حساب', en: 'Create Account', ur: 'اکاؤنٹ بنائیں' },
  'auth.guest': { ar: 'تصفح كضيف', en: 'Browse as guest', ur: 'بطور مہمان دیکھیں' },
  'auth.phone': { ar: 'رقم الجوال', en: 'Phone', ur: 'فون نمبر' },
  'auth.password': { ar: 'كلمة المرور', en: 'Password', ur: 'پاس ورڈ' },
  'auth.full_name': { ar: 'الاسم الكامل', en: 'Full Name', ur: 'پورا نام' },
  'auth.have_account': { ar: 'لديك حساب؟', en: 'Have an account?', ur: 'پہلے سے اکاؤنٹ ہے؟' },
  'auth.no_account': { ar: 'لا تملك حساباً؟', en: 'Don\'t have an account?', ur: 'اکاؤنٹ نہیں؟' },
  'auth.logout': { ar: 'تسجيل خروج', en: 'Logout', ur: 'لاگ آؤٹ' },
  'auth.invalid_credentials': { ar: 'بيانات الدخول غير صحيحة', en: 'Invalid credentials', ur: 'غلط معلومات' },

  // ============ Home ============
  'home.hello': { ar: 'مرحباً', en: 'Hello', ur: 'ہیلو' },
  'home.search_placeholder': { ar: 'ابحث عن دواء، فيتامين، أو طبيب...', en: 'Search medicine, vitamin, doctor...', ur: 'دوا، وٹامن، ڈاکٹر تلاش...' },
  'home.quick_actions': { ar: 'إجراءات سريعة', en: 'Quick Actions', ur: 'تیز اقدامات' },
  'home.hero_title': { ar: 'صحتك في تطبيق واحد', en: 'Your health, in one app', ur: 'آپ کی صحت، ایک ایپ میں' },
  'home.hero_sub': { ar: 'صيدلية، أطباء، مختبرات، طوارئ — جميعها هنا', en: 'Pharmacy, Doctors, Labs, Emergency — all here', ur: 'فارمیسی، ڈاکٹرز، لیبز' },
  'home.my_orders': { ar: 'طلباتي', en: 'My Orders', ur: 'میرے آرڈر' },
  'home.services': { ar: 'الخدمات الصحية', en: 'Health Services', ur: 'صحت سروسز' },
  'home.driver': { ar: 'سائق توصيل', en: 'Delivery Driver', ur: 'ڈرائیور' },
  // Service modules
  'svc.pharmacy.name': { ar: 'صيدلية', en: 'Pharmacy', ur: 'فارمیسی' },
  'svc.pharmacy.desc': { ar: 'أدوية تصلك خلال ساعة', en: 'Meds delivered in 1 hour', ur: 'ادویات' },
  'svc.doctor.name': { ar: 'احجز طبيب', en: 'Book Doctor', ur: 'ڈاکٹر بک کریں' },
  'svc.doctor.desc': { ar: 'استشارات في العيادة', en: 'In-clinic visits', ur: 'کلینک' },
  'svc.video.name': { ar: 'استشارة فيديو', en: 'Video Consultation', ur: 'ویڈیو' },
  'svc.video.desc': { ar: 'طبيبك على الفيديو', en: 'Doctor on video', ur: 'ڈاکٹر آن لائن' },
  'svc.lab.name': { ar: 'تحاليل مخبرية', en: 'Lab Tests', ur: 'لیب ٹیسٹ' },
  'svc.lab.desc': { ar: 'عيّنات في المنزل', en: 'Home sampling', ur: 'گھر ٹیسٹ' },
  'svc.radiology.name': { ar: 'أشعة', en: 'Radiology', ur: 'ریڈیولوجی' },
  'svc.radiology.desc': { ar: 'احجز فحصاً شعاعياً', en: 'Book imaging scans', ur: 'اسکین' },
  'svc.hospital.name': { ar: 'مستشفيات', en: 'Hospitals', ur: 'ہسپتال' },
  'svc.hospital.desc': { ar: 'احجز قسماً', en: 'Book a department', ur: 'ڈپارٹمنٹ' },
  'svc.home_care.name': { ar: 'رعاية منزلية', en: 'Home Care', ur: 'گھر دیکھ بھال' },
  'svc.home_care.desc': { ar: 'تمريض في المنزل', en: 'Nursing at home', ur: 'نرس' },
  'svc.ai.name': { ar: 'المساعد الذكي', en: 'AI Assistant', ur: 'AI مددگار' },
  'svc.ai.desc': { ar: 'فرز أعراض ذكي', en: 'Symptom triage', ur: 'علامات' },
  'svc.medication.name': { ar: 'تذكير الأدوية', en: 'Medication Tracker', ur: 'دوا یاد دہانی' },
  'svc.medication.desc': { ar: 'لا تنس جرعتك', en: "Don't miss a dose", ur: 'خوراک' },
  'svc.coming_soon': { ar: 'قريباً', en: 'Coming soon', ur: 'جلد آرہا ہے' },
  'svc.available_now': { ar: 'متاح الآن', en: 'Available now', ur: 'دستیاب' },
  'coming_soon.body': { ar: 'هذه الخدمة قيد التطوير وستكون متاحة قريباً ضمن منظومة نبض الصحية الموحّدة. سنبلغك فور إطلاقها.', en: 'This service is coming soon as part of the unified Nabd Healthcare ecosystem. We will notify you on launch.', ur: 'یہ سروس جلد دستیاب ہوگی' },
  // Driver i18n
  'driver.welcome': { ar: 'أهلاً بك أيها السائق', en: 'Welcome, driver', ur: 'خوش آمدید ڈرائیور' },
  'driver.online': { ar: '🟢 متصل — جاهز للطلبات', en: '🟢 Online — ready for orders', ur: 'آن لائن' },
  'driver.offline': { ar: '⚫ غير متصل', en: '⚫ Offline', ur: 'آف لائن' },
  'driver.deliveries': { ar: 'طلبات أُنجزت', en: 'Deliveries', ur: 'ڈلیوریز' },
  'driver.earnings': { ar: 'الأرباح', en: 'Earnings', ur: 'کمائی' },
  'driver.my_active': { ar: 'طلباتي الحالية', en: 'My Active Orders', ur: 'فعال آرڈرز' },
  'driver.available_orders': { ar: 'طلبات متاحة', en: 'Available Orders', ur: 'دستیاب آرڈرز' },
  'driver.no_available': { ar: 'لا توجد طلبات متاحة', en: 'No available orders', ur: 'کوئی نہیں' },
  'driver.waiting_subtitle': { ar: 'سنبلغك فور ظهور طلب قريب', en: 'We will notify you when a nearby order appears', ur: 'مطلع کریں گے' },
  'driver.go_online_first': { ar: 'انتقل إلى وضع "متصل" لاستلام الطلبات', en: 'Go online to receive orders', ur: 'آن لائن جائیں' },
  'driver.accept': { ar: 'قبول الطلب', en: 'Accept Order', ur: 'قبول' },
  'driver.pickup': { ar: 'تم الاستلام من الصيدلية', en: 'Picked up', ur: 'وصول' },
  'driver.mark_delivered': { ar: 'تم التوصيل ✓', en: 'Mark Delivered ✓', ur: 'پہنچا دیا' },
  // Pharmacy i18n
  'pharmacy.dashboard': { ar: 'لوحة الصيدلية', en: 'Pharmacy Dashboard', ur: 'فارمیسی' },
  'pharmacy.tab.incoming': { ar: 'الواردة', en: 'Incoming', ur: 'آنے والے' },
  'pharmacy.tab.preparing': { ar: 'قيد التجهيز', en: 'Preparing', ur: 'تیار' },
  'pharmacy.tab.ready': { ar: 'جاهز', en: 'Ready', ur: 'تیار' },
  'pharmacy.tab.completed': { ar: 'مكتمل', en: 'Completed', ur: 'مکمل' },
  'pharmacy.empty.incoming': { ar: 'لا توجد طلبات واردة', en: 'No incoming orders', ur: 'کوئی نہیں' },
  'pharmacy.empty.preparing': { ar: 'لا توجد طلبات قيد التجهيز', en: 'No orders being prepared', ur: 'کوئی نہیں' },
  'pharmacy.empty.ready': { ar: 'لا توجد طلبات جاهزة', en: 'No ready orders', ur: 'کوئی نہیں' },
  'pharmacy.empty.completed': { ar: 'لا توجد طلبات مكتملة', en: 'No completed orders', ur: 'کوئی نہیں' },
  'pharmacy.accept': { ar: 'قبول', en: 'Accept', ur: 'قبول' },
  'pharmacy.reject_reason': { ar: 'سبب الرفض', en: 'Reason for rejection', ur: 'وجہ' },
  'pharmacy.mark_preparing': { ar: 'بدء التجهيز', en: 'Start Preparing', ur: 'تیاری' },
  'pharmacy.mark_ready': { ar: 'جاهز للتوصيل', en: 'Mark Ready', ur: 'تیار' },
  'home.order_medicine': { ar: 'اطلب دواء', en: 'Order Medicine', ur: 'دوا آرڈر' },
  'home.book_doctor': { ar: 'احجز طبيب', en: 'Book Doctor', ur: 'ڈاکٹر بک' },
  'home.emergency': { ar: 'طوارئ', en: 'Emergency', ur: 'ایمرجنسی' },
  'home.upload_prescription': { ar: 'ارفع وصفة', en: 'Upload Rx', ur: 'نسخہ اپ لوڈ' },
  'home.ai_assistant': { ar: 'المساعد الذكي', en: 'AI Assistant', ur: 'AI مددگار' },
  'home.featured_pharmacies': { ar: 'صيدليات قريبة', en: 'Nearby Pharmacies', ur: 'قریبی فارمیسی' },
  'home.popular_medicines': { ar: 'الأكثر طلباً', en: 'Most Popular', ur: 'مقبول' },
  'home.categories': { ar: 'الأقسام', en: 'Categories', ur: 'زمرے' },

  // ============ Categories ============
  'cat.medications': { ar: 'أدوية', en: 'Medications', ur: 'ادویات' },
  'cat.vitamins': { ar: 'فيتامينات', en: 'Vitamins', ur: 'وٹامنز' },
  'cat.skincare': { ar: 'العناية بالبشرة', en: 'Skincare', ur: 'سکن کیئر' },
  'cat.baby': { ar: 'الأم والطفل', en: 'Mom & Baby', ur: 'ماں و بچہ' },
  'cat.personal_care': { ar: 'العناية الشخصية', en: 'Personal Care', ur: 'ذاتی نگہداشت' },
  'cat.medical_devices': { ar: 'أجهزة طبية', en: 'Medical Devices', ur: 'طبی آلات' },

  // ============ Search ============
  'search.title': { ar: 'البحث', en: 'Search', ur: 'تلاش' },
  'search.no_results': { ar: 'لا توجد نتائج', en: 'No results', ur: 'کوئی نتیجہ نہیں' },
  'search.results_count': { ar: '{n} نتيجة', en: '{n} results', ur: '{n} نتائج' },
  'search.suggest_medicine': { ar: 'لم تجد ما تبحث عنه؟ أضف بياناته يدوياً', en: 'Not found? Add manually', ur: 'نہیں ملا؟ دستی شامل کریں' },

  // ============ Cart ============
  'cart.title': { ar: 'السلة', en: 'Cart', ur: 'کارٹ' },
  'cart.empty_title': { ar: 'سلتك فارغة', en: 'Your cart is empty', ur: 'کارٹ خالی ہے' },
  'cart.empty_subtitle': { ar: 'تصفح الأدوية وأضف ما تحتاجه', en: 'Browse medicines and add what you need', ur: 'دوائیاں دیکھیں' },
  'cart.start_shopping': { ar: 'ابدأ التسوق', en: 'Start Shopping', ur: 'خریداری شروع' },
  'cart.checkout_button': { ar: 'تأكيد الطلب', en: 'Place Order', ur: 'آرڈر دیں' },
  'cart.smart_dispatch_title': { ar: '⚡ توصيل ذكي تلقائي', en: '⚡ Smart Auto-Dispatch', ur: '⚡ سمارٹ' },
  'cart.smart_dispatch_desc': { ar: 'سنرسل طلبك لأقرب صيدلية تملك أدويتك. لا حاجة لاختيار يدوي.', en: 'We send your order to the nearest pharmacy with your meds. No manual selection.', ur: 'قریب ترین فارمیسی' },
  'cart.your_items': { ar: 'منتجاتك', en: 'Your items', ur: 'آپ کے آئٹمز' },
  'cart.delivery_address': { ar: 'عنوان التوصيل', en: 'Delivery address', ur: 'ڈلیوری پتہ' },
  'cart.address_hint': { ar: 'سنحسب أقرب صيدلية بناءً على هذا العنوان', en: 'We compute the nearest pharmacy from this address', ur: 'قریب ترین' },
  'cart.address_required': { ar: 'الرجاء إدخال عنوان التوصيل', en: 'Please enter delivery address', ur: 'پتہ درکار' },
  'cart.street_placeholder': { ar: 'الشارع / المعلم', en: 'Street / landmark', ur: 'گلی' },
  'cart.notes_placeholder': { ar: 'ملاحظات للسائق (اختياري)', en: 'Notes for driver (optional)', ur: 'نوٹس' },
  'cart.order_success': { ar: 'تم إنشاء طلبك بنجاح 🎉', en: 'Order placed 🎉', ur: 'آرڈر کامیاب 🎉' },

  // ============ Orders ============
  'orders.title': { ar: 'طلباتي', en: 'My Orders', ur: 'میرے آرڈرز' },
  'orders.empty_title': { ar: 'لا توجد طلبات', en: 'No orders yet', ur: 'کوئی آرڈر نہیں' },
  'orders.empty_subtitle': { ar: 'اطلب دوائك الأول من نبض', en: 'Place your first order with Nabd', ur: 'پہلا آرڈر دیں' },
  'orders.tracking_title': { ar: 'تتبع الطلب', en: 'Track Order', ur: 'آرڈر ٹریک' },
  'orders.order_number': { ar: 'طلب #{n}', en: 'Order #{n}', ur: 'آرڈر #{n}' },
  'orders.reorder': { ar: 'إعادة طلب', en: 'Reorder', ur: 'دوبارہ آرڈر' },
  'orders.cancel': { ar: 'إلغاء الطلب', en: 'Cancel Order', ur: 'منسوخ کریں' },
  'orders.placed_at': { ar: 'تم الطلب', en: 'Placed', ur: 'دیا گیا' },
  'orders.timeline_title': { ar: 'مراحل الطلب', en: 'Order Timeline', ur: 'آرڈر ٹائم لائن' },

  // Order states
  'order.state.CREATED': { ar: 'تم الإنشاء', en: 'Created', ur: 'بنایا گیا' },
  'order.state.VALIDATED': { ar: 'تم التحقق', en: 'Validated', ur: 'تصدیق' },
  'order.state.PHARMACY_RECEIVED': { ar: 'استلمته الصيدلية', en: 'Pharmacy Received', ur: 'فارمیسی موصول' },
  'order.state.ACCEPTED': { ar: 'تم القبول', en: 'Accepted', ur: 'منظور' },
  'order.state.REJECTED': { ar: 'مرفوض', en: 'Rejected', ur: 'مسترد' },
  'order.state.PARTIALLY_FULFILLED': { ar: 'مجهز جزئياً', en: 'Partially Fulfilled', ur: 'جزوی' },
  'order.state.PREPARING': { ar: 'جاري التجهيز', en: 'Preparing', ur: 'تیاری' },
  'order.state.READY_FOR_DISPATCH': { ar: 'جاهز للتوصيل', en: 'Ready', ur: 'تیار' },
  'order.state.ASSIGNED_TO_DELIVERY': { ar: 'تم التعيين لسائق', en: 'Assigned to Driver', ur: 'ڈرائیور تفویض' },
  'order.state.OUT_FOR_DELIVERY': { ar: 'في الطريق إليك', en: 'Out for Delivery', ur: 'روانگی' },
  'order.state.DELIVERED': { ar: 'تم التوصيل ✓', en: 'Delivered ✓', ur: 'دیدی گئی ✓' },
  'order.state.CANCELLED': { ar: 'ملغي', en: 'Cancelled', ur: 'منسوخ' },
  'order.state.ESCALATED_TO_ADMIN': { ar: 'بمراجعة الإدارة', en: 'Under Admin Review', ur: 'ایڈمن جائزہ' },

  // ============ Health Timeline ============
  'health.title': { ar: 'صحتي', en: 'My Health', ur: 'میری صحت' },
  'health.timeline': { ar: 'السجل الصحي', en: 'Health Timeline', ur: 'صحت ٹائم لائن' },
  'health.prescriptions': { ar: 'الوصفات', en: 'Prescriptions', ur: 'نسخے' },
  'health.medications': { ar: 'الأدوية النشطة', en: 'Active Medications', ur: 'فعال دوائیں' },
  'health.empty_title': { ar: 'سجلك الصحي فارغ', en: 'Your health log is empty', ur: 'صحت لاگ خالی' },
  'health.empty_subtitle': { ar: 'سيظهر هنا تاريخ طلباتك ووصفاتك', en: 'Orders & prescriptions will appear here', ur: 'یہاں ظاہر ہوگا' },
  'health.allergies': { ar: 'الحساسيات', en: 'Allergies', ur: 'الرجی' },
  'health.chronic': { ar: 'الأمراض المزمنة', en: 'Chronic Conditions', ur: 'دائمی بیماریاں' },

  // ============ Emergency ============
  'emergency.title': { ar: 'طوارئ', en: 'Emergency', ur: 'ایمرجنسی' },
  'emergency.subtitle': { ar: 'اضغط الزر إذا كنت في حالة حرجة', en: 'Press if critical', ur: 'دبائیں اگر اہم' },
  'emergency.button': { ar: 'استدعاء طارئ 🚨', en: 'Trigger Emergency 🚨', ur: 'ایمرجنسی 🚨' },
  'emergency.symptoms_label': { ar: 'صف الأعراض بإختصار', en: 'Describe symptoms briefly', ur: 'علامات' },
  'emergency.triggered': { ar: 'تم استدعاء الطوارئ ✓', en: 'Emergency triggered ✓', ur: 'ایمرجنسی فعال ✓' },
  'emergency.triggered_subtitle': { ar: 'سيتم التواصل معك فوراً', en: 'We will contact you shortly', ur: 'رابطہ کریں گے' },

  // ============ Profile ============
  'profile.title': { ar: 'الملف الشخصي', en: 'Profile', ur: 'پروفائل' },
  'profile.edit': { ar: 'تعديل', en: 'Edit', ur: 'تبدیل' },
  'profile.medical_info': { ar: 'المعلومات الصحية', en: 'Medical Info', ur: 'طبی معلومات' },
  'profile.notifications_settings': { ar: 'إعدادات الإشعارات', en: 'Notification Settings', ur: 'نوٹیفیکیشن' },
  'profile.language': { ar: 'اللغة', en: 'Language', ur: 'زبان' },
  'profile.lang_ar': { ar: 'العربية', en: 'العربية', ur: 'العربية' },
  'profile.lang_en': { ar: 'English', en: 'English', ur: 'English' },
  'profile.lang_ur': { ar: 'اردو', en: 'اردو', ur: 'اردو' },
  'profile.about': { ar: 'عن التطبيق', en: 'About', ur: 'بارے میں' },

  // ============ Tabs ============
  'tab.consultations': { ar: 'استشارات', en: 'Consultations', ur: 'مشاورات' },
  'tab.pharmacy': { ar: 'صيدلية', en: 'Pharmacy', ur: 'فارمیسی' },
  'tab.labs': { ar: 'تحاليل وأشعة', en: 'Labs & Radiology', ur: 'لیب' },
  'tab.home_care': { ar: 'رعاية منزلية', en: 'Home Care', ur: 'گھر دیکھ بھال' },
  'tab.my_health': { ar: 'صحتي', en: 'My Health', ur: 'میری صحت' },
  // legacy
  'tab.home': { ar: 'الرئيسية', en: 'Home', ur: 'ہوم' },
  'tab.care': { ar: 'الرعاية', en: 'Care', ur: 'دیکھ بھال' },
  'tab.health': { ar: 'صحتي', en: 'Health', ur: 'صحت' },
  'tab.profile': { ar: 'حسابي', en: 'Profile', ur: 'پروفائل' },
  // Consultations
  'cons.title': { ar: 'استشارات صحية', en: 'Health Consultations', ur: 'مشاورات' },
  'cons.search_placeholder': { ar: 'ابحث عن طبيب، مستشفى، أو تخصص...', en: 'Search doctor, hospital, specialty...', ur: 'تلاش' },
  'cons.filter.all': { ar: 'الكل', en: 'All', ur: 'سب' },
  'cons.filter.doctor': { ar: 'طبيب', en: 'Doctor', ur: 'ڈاکٹر' },
  'cons.filter.hospital': { ar: 'مستشفى', en: 'Hospital', ur: 'ہسپتال' },
  'cons.filter.clinic': { ar: 'عيادة', en: 'Clinic', ur: 'کلینک' },
  'cons.filter.online': { ar: 'استشارة فيديو', en: 'Video', ur: 'ویڈیو' },
  'cons.filter.home': { ar: 'زيارة منزلية', en: 'Home visit', ur: 'گھر زیارت' },
  'cons.filter.in_clinic': { ar: 'في العيادة', en: 'In-clinic', ur: 'کلینک' },
  'cons.action.home_visit': { ar: 'زيارة منزلية', en: 'Home Visit', ur: 'گھر زیارت' },
  'cons.action.clinic': { ar: 'حجز في العيادة', en: 'Clinic Booking', ur: 'کلینک' },
  'cons.action.video': { ar: 'استشارة فيديو', en: 'Video Consultation', ur: 'ویڈیو' },
  'cons.available_now': { ar: 'متاح الآن', en: 'Available now', ur: 'دستیاب' },
  'cons.next_slot': { ar: 'الموعد التالي', en: 'Next slot', ur: 'اگلا' },
  'cons.book': { ar: 'احجز', en: 'Book', ur: 'بک' },
  'cons.years_exp': { ar: 'سنوات خبرة', en: 'years experience', ur: 'سال تجربہ' },
  'cons.no_doctors': { ar: 'لا يوجد أطباء بهذه المعايير', en: 'No doctors match filter', ur: 'کوئی نہیں' },
  // Labs & Radiology
  'labs.title': { ar: 'تحاليل وأشعة', en: 'Labs & Radiology', ur: 'لیب' },
  'labs.lab': { ar: 'تحاليل', en: 'Lab Tests', ur: 'لیب' },
  'labs.radiology': { ar: 'أشعة', en: 'Radiology', ur: 'ریڈیولوجی' },
  'labs.home_service': { ar: 'خدمة منزلية', en: 'Home Service', ur: 'گھر' },
  'labs.in_center': { ar: 'في المركز', en: 'In Center', ur: 'مرکز' },
  'labs.no_providers': { ar: 'لا توجد مراكز متاحة', en: 'No providers available', ur: 'کوئی نہیں' },
  'labs.book_test': { ar: 'حجز فحص', en: 'Book Test', ur: 'بک' },
  // Home Care
  'home_care.title': { ar: 'الرعاية المنزلية', en: 'Home Care', ur: 'گھر دیکھ بھال' },
  'home_care.subtitle': { ar: 'تمريض وعلاج طبيعي في منزلك', en: 'Nursing & physio at your home', ur: 'گھر' },
  'home_care.no_providers': { ar: 'لا يوجد مزودون متاحون حالياً', en: 'No providers currently', ur: 'کوئی' },
  // Service catalog (home care)
  'home_care.svc.injections': { ar: '💉 حقن وتمريض', en: 'Injections & nursing', ur: 'انجیکشن' },
  'home_care.svc.iv': { ar: '💧 محاليل وريدية', en: 'IV therapy', ur: 'IV' },
  'home_care.svc.elderly': { ar: '👴 رعاية كبار السن', en: 'Elderly care', ur: 'بزرگ' },
  'home_care.svc.physio': { ar: '🏃 علاج طبيعي', en: 'Physiotherapy', ur: 'فزیو' },
  'home_care.svc.wound': { ar: '🩹 العناية بالجروح', en: 'Wound care', ur: 'زخم' },
  'home_care.svc.postop': { ar: '🏥 رعاية ما بعد العملية', en: 'Post-op care', ur: 'آپریشن' },
  // My Health profile menu
  'mh.settings': { ar: 'الإعدادات والملف', en: 'Settings & Profile', ur: 'سیٹنگز' },
  'mh.menu.language': { ar: 'اللغة', en: 'Language', ur: 'زبان' },
  'mh.menu.dark_mode': { ar: 'الوضع الداكن', en: 'Dark Mode', ur: 'ڈارک' },
  'mh.menu.notifications': { ar: 'الإشعارات', en: 'Notifications', ur: 'نوٹیفیکیشن' },
  'mh.menu.privacy': { ar: 'سياسة الخصوصية', en: 'Privacy Policy', ur: 'پرائیویسی' },
  'mh.menu.terms': { ar: 'الشروط والأحكام', en: 'Terms', ur: 'شرائط' },
  'mh.menu.about': { ar: 'عن التطبيق', en: 'About Us', ur: 'بارے میں' },
  'mh.menu.join': { ar: 'انضم كمزود', en: 'Join as Provider', ur: 'شامل ہوں' },
  'mh.menu.advertise': { ar: 'أعلن معنا', en: 'Advertise', ur: 'اشتہار' },
  'mh.menu.contact': { ar: 'تواصل معنا', en: 'Contact Us', ur: 'رابطہ' },
  'mh.menu.logout': { ar: 'تسجيل خروج', en: 'Logout', ur: 'لاگ آؤٹ' },
  // Care module
  'care.title': { ar: 'الرعاية الصحية', en: 'Healthcare', ur: 'صحت کی دیکھ بھال' },
  'care.subtitle': { ar: 'احجز موعدك، استشر طبيباً، أو اطلب رعاية منزلية', en: 'Book appointments, consult doctors, get home care', ur: 'اپوائنٹمنٹ' },
  'care.upcoming_appointments': { ar: 'مواعيدي القادمة', en: 'Upcoming Appointments', ur: 'آنے والے' },
  'care.no_appointments': { ar: 'لا توجد مواعيد قادمة', en: 'No upcoming appointments', ur: 'کوئی نہیں' },
  'care.book_appointment': { ar: 'احجز موعداً', en: 'Book Appointment', ur: 'بک کریں' },
  // Pharmacy module
  'pharmacy.tab.title': { ar: 'صيدلية', en: 'Pharmacy', ur: 'فارمیسی' },
  'pharmacy.tab.subtitle': { ar: 'اطلب دوائك خلال ساعة', en: 'Get meds delivered in 1 hour', ur: 'ادویات' },
  'pharmacy.section.search': { ar: 'البحث عن دواء', en: 'Search Medicine', ur: 'دوا تلاش' },
  'pharmacy.section.active_orders': { ar: 'طلباتي الحالية', en: 'My Active Orders', ur: 'فعال آرڈرز' },
  'pharmacy.section.cart': { ar: 'السلة', en: 'My Cart', ur: 'کارٹ' },
  'pharmacy.section.prescriptions': { ar: 'وصفاتي', en: 'My Prescriptions', ur: 'نسخے' },
  'pharmacy.section.reminders': { ar: 'تذكير الجرعات', en: 'Medication Reminders', ur: 'دوا یاد' },
  'pharmacy.view_cart': { ar: 'عرض السلة', en: 'View Cart', ur: 'کارٹ دیکھیں' },
  // Health module
  'health.section.timeline': { ar: 'السجل الصحي', en: 'Health Timeline', ur: 'صحت ٹائم لائن' },
  'health.section.lab_results': { ar: 'نتائج التحاليل', en: 'Lab Results', ur: 'لیب نتائج' },
  'health.section.radiology': { ar: 'تقارير الأشعة', en: 'Radiology Reports', ur: 'ریڈیولوجی' },
  'health.section.vitals': { ar: 'العلامات الحيوية', en: 'Vitals', ur: 'علامات' },
  'health.section.chronic': { ar: 'الأمراض المزمنة', en: 'Chronic Conditions', ur: 'دائمی' },
  'health.section.reports': { ar: 'التقارير الطبية', en: 'Medical Reports', ur: 'رپورٹ' },
  // FAB
  'fab.emergency': { ar: 'طوارئ', en: 'SOS', ur: 'ایمرجنسی' },
  'fab.ai': { ar: 'مساعد ذكي', en: 'AI Help', ur: 'AI مدد' },

  // ============ Pharmacy / Medicine ============
  'med.prescription_required': { ar: 'يستلزم وصفة', en: 'Prescription required', ur: 'نسخہ ضروری' },
  'med.unverified': { ar: 'غير موثّق (بمراجعة)', en: 'Unverified (under review)', ur: 'غیر تصدیق' },
  'med.add_to_cart': { ar: 'أضف للسلة', en: 'Add to Cart', ur: 'کارٹ میں شامل' },
  'med.added_to_cart': { ar: 'أُضيف إلى السلة', en: 'Added to cart', ur: 'کارٹ شامل ہوگیا' },
  'med.alternatives': { ar: 'البدائل', en: 'Alternatives', ur: 'متبادل' },
  'pharmacy.rating': { ar: 'التقييم', en: 'Rating', ur: 'ریٹنگ' },
  'pharmacy.delivery_estimate': { ar: 'التوصيل ~{n} دقيقة', en: 'Delivery ~{n} min', ur: 'ڈلیوری ~{n} منٹ' },

  // ============ Notifications ============
  'notif.order_created.title': { ar: 'تم إنشاء طلبك', en: 'Order Created', ur: 'آرڈر بن گیا' },
  'notif.order_created.body': { ar: 'جاري إرساله للصيدلية', en: 'Sending to pharmacy', ur: 'فارمیسی بھیج رہے ہیں' },
  'notif.new_order.title': { ar: 'طلب جديد 📦', en: 'New Order 📦', ur: 'نیا آرڈر 📦' },
  'notif.new_order.body': { ar: 'اضغط للعرض', en: 'Tap to view', ur: 'تھپکائیں' },
  'notif.order_accepted.title': { ar: 'تم قبول طلبك', en: 'Order Accepted', ur: 'آرڈر منظور' },
  'notif.order_accepted.body': { ar: 'الصيدلية تقوم بالتجهيز', en: 'Pharmacy is preparing', ur: 'تیار کر رہی ہے' },
  'notif.order_rejected.title': { ar: 'رفض الطلب', en: 'Order Rejected', ur: 'آرڈر مسترد' },
  'notif.order_rejected.body': { ar: 'يحتاج تدخل الإدارة', en: 'Admin intervention required', ur: 'ایڈمن مداخلت' },
  'notif.order_delivered.title': { ar: 'تم التوصيل 🎉', en: 'Delivered 🎉', ur: 'دیدی گئی 🎉' },
  'notif.order_delivered.body': { ar: 'صحة وعافية', en: 'Stay healthy', ur: 'صحت مند' },
  'notif.order_escalated.title': { ar: 'تصعيد طلب', en: 'Order Escalated', ur: 'آرڈر ایفاده' },
  'notif.order_escalated.body': { ar: 'يحتاج تدخلاً فورياً', en: 'Needs immediate action', ur: 'فوری' },
  'notif.emergency.title': { ar: '🚨 طوارئ!', en: '🚨 EMERGENCY!', ur: '🚨 ایمرجنسی' },
  'notif.emergency.body': { ar: 'مريض يحتاج تدخل فوري', en: 'Patient needs immediate help', ur: 'مریض مدد' },
  'notif.prescription_new.title': { ar: 'وصفة جديدة', en: 'New Prescription', ur: 'نئا نسخہ' },
  'notif.prescription_new.body': { ar: 'اضغط للعرض', en: 'Tap to view', ur: 'تھپکائیں' },
  'notif.medicine_pending.title': { ar: 'دواء جديد للمراجعة', en: 'New Medicine for Review', ur: 'نئی دوا' },
  'notif.medicine_pending.body': { ar: 'تمت إضافة دواء غير موثق', en: 'Unverified medicine added', ur: 'غیر مصدقہ' },
  'notif.medication_missed.title': { ar: 'فاتت جرعة!', en: 'Missed Dose!', ur: 'خوراک چھوٹی!' },
  'notif.medication_missed.body': { ar: 'لا تنس جرعتك', en: "Don't forget your dose", ur: 'مت بھولیں' },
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
