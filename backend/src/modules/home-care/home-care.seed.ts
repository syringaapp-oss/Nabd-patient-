/**
 * Home Care service catalog — realistic Saudi market pricing.
 */
export const HOME_CARE_SEED = [
  // Nursing - hourly
  { name_ar: 'تمريض منزلي - حقن', name_en: 'Home Nursing - Injections', category: 'nursing', icon: 'syringe', price: 60, duration: 'hour', tags: ['حقن عضل', 'حقن وريد'], requirements_ar: ['الوصفة الطبية', 'الأدوية الموصوفة'], popularity: 95 },
  { name_ar: 'تمريض منزلي - كانيولا وريدية', name_en: 'IV Cannula', category: 'iv', icon: 'iv', price: 90, duration: 'hour', tags: ['كانيولا', 'مغذي'], requirements_ar: ['الوصفة الطبية', 'المحاليل'], popularity: 78 },
  { name_ar: 'تمريض منزلي - غيار جروح', name_en: 'Wound Care', category: 'wound', icon: 'wound', price: 120, duration: 'session', tags: ['جروح بسيطة', 'تقرحات'], requirements_ar: ['تقرير طبي حديث'], popularity: 70 },
  { name_ar: 'تمريض منزلي - سحب عينات', name_en: 'Home Sample Collection', category: 'nursing', icon: 'sample', price: 75, duration: 'visit', tags: ['تحاليل دم', 'تحاليل بول'], popularity: 80 },
  { name_ar: 'تمريض دوام جزئي 8 ساعات', name_en: 'Half-day Nursing 8h', category: 'nursing', icon: 'nurse', price: 320, duration: 'day', tags: ['مناوبة'], popularity: 75 },
  { name_ar: 'تمريض دوام كامل - شهر', name_en: 'Full-time Nursing - Monthly', category: 'nursing', icon: 'nurse', price: 8500, duration: 'month', tags: ['دوام كامل', 'متابعة شاملة'], popularity: 50 },
  // Physiotherapy
  { name_ar: 'علاج طبيعي - جلسة', name_en: 'Physiotherapy Session', category: 'physio', icon: 'physio', price: 200, duration: 'session', tags: ['تأهيل', 'تمارين علاجية'], requirements_ar: ['التقرير الطبي'], popularity: 88 },
  { name_ar: 'تأهيل بعد العمليات', name_en: 'Post-op Rehabilitation', category: 'post_op', icon: 'physio', price: 250, duration: 'session', tags: ['ما بعد العمليات', 'تأهيل حركي'], popularity: 65 },
  { name_ar: 'علاج طبيعي - باقة 8 جلسات', name_en: 'Physio Package 8 sessions', category: 'physio', icon: 'physio', price: 1400, old_price: 1600, duration: 'package', duration_value: 8, tags: ['باقة', 'وفّر 200 ر.س'], popularity: 70 },
  // Elderly
  { name_ar: 'رعاية كبار السن - يومي', name_en: 'Elderly Care - Daily', category: 'elderly', icon: 'elderly', price: 280, duration: 'day', tags: ['متابعة الأدوية', 'مرافقة'], popularity: 72 },
  { name_ar: 'رعاية كبار السن - شهري', name_en: 'Elderly Care - Monthly', category: 'elderly', icon: 'elderly', price: 7200, duration: 'month', tags: ['مرافق دائم'], popularity: 55 },
  // Baby
  { name_ar: 'رعاية الرضّع', name_en: 'Newborn Care', category: 'baby', icon: 'baby', price: 70, duration: 'hour', tags: ['حديثي الولادة'], popularity: 60 },
  { name_ar: 'مرافقة الأم بعد الولادة', name_en: 'Postpartum Care', category: 'baby', icon: 'baby', price: 350, duration: 'day', tags: ['نفاس', '8 ساعات'], popularity: 50 },
  // IV / Drips
  { name_ar: 'مغذي وريدي - فيتامينات', name_en: 'IV Vitamin Drip', category: 'iv', icon: 'iv', price: 280, duration: 'session', tags: ['فيتامين C', 'B-Complex'], popularity: 68 },
  { name_ar: 'مغذي وريدي - جفاف', name_en: 'IV Hydration', category: 'iv', icon: 'iv', price: 180, duration: 'session', tags: ['ترطيب', 'إجهاد'], popularity: 55 },
  // Follow-ups
  { name_ar: 'متابعة منزلية بعد العمليات', name_en: 'Post-op Home Visit', category: 'followup', icon: 'stethoscope', price: 150, duration: 'visit', tags: ['متابعة', 'فحص جرح'], popularity: 60 },
  { name_ar: 'زيارة دورية أسبوعية', name_en: 'Weekly Routine Visit', category: 'followup', icon: 'calendar', price: 120, duration: 'visit', tags: ['متابعة دورية'], popularity: 45 },
];
