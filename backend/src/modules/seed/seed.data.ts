/**
 * Seed dataset for Nabd Healthcare.
 * Real Saudi-localized data for pharmacies, doctors, delivery drivers, and medicines.
 */
export const SEED_USERS = [
  // Test patient
  { kind: 'patient', full_name: 'أحمد السالم', phone: '+966509999999', password: 'Test@123', city: 'الرياض', district: 'العليا' },
];

export const SEED_PHARMACIES = [
  {
    full_name: 'صيدلية النهدي — العليا', phone: '+966555000001', password: 'Pharm@123',
    name_ar: 'صيدلية النهدي', name_en: 'Al-Nahdi Pharmacy', pharmacy_chain: 'Al Nahdi',
    city: 'الرياض', district: 'العليا', location: { lat: 24.7136, lng: 46.6753 },
    has_own_drivers: true, delivery_radius_km: 12, rating: 4.7,
    working_hours: [
      { day: 'sat', open: '08:00', close: '23:00' },
      { day: 'sun', open: '08:00', close: '23:00' },
      { day: 'mon', open: '08:00', close: '23:00' },
      { day: 'tue', open: '08:00', close: '23:00' },
      { day: 'wed', open: '08:00', close: '23:00' },
      { day: 'thu', open: '08:00', close: '23:00' },
      { day: 'fri', open: '14:00', close: '23:00' },
    ],
  },
  {
    full_name: 'صيدلية الدواء — الملقا', phone: '+966555000002', password: 'Pharm@123',
    name_ar: 'صيدلية الدواء', name_en: 'Al-Dawaa Pharmacy', pharmacy_chain: 'Al Dawaa',
    city: 'الرياض', district: 'الملقا', location: { lat: 24.7741, lng: 46.7385 },
    has_own_drivers: false, delivery_radius_km: 10, rating: 4.5,
    working_hours: [{ day: 'all', open: '09:00', close: '00:00' }],
  },
  {
    full_name: 'صيدلية الحياة — الربوة', phone: '+966555000003', password: 'Pharm@123',
    name_ar: 'صيدلية الحياة', name_en: 'Life Pharmacy', pharmacy_chain: '',
    city: 'الرياض', district: 'الربوة', location: { lat: 24.6973, lng: 46.7280 },
    has_own_drivers: true, delivery_radius_km: 8, rating: 4.3,
    working_hours: [{ day: 'all', open: '08:00', close: '23:00' }],
  },
];

export const SEED_DOCTORS = [
  {
    full_name: 'د. سعد القحطاني', phone: '+966544000001', password: 'Doctor@123',
    name_ar: 'د. سعد القحطاني', name_en: 'Dr. Saad Al-Qahtani',
    specialty: 'باطنة عامة', title: 'د.',
    license_number: 'KSA-MED-12345', years_experience: 12,
    city: 'الرياض', district: 'العليا',
    consultation_modes: ['clinic', 'online', 'video'],
    price_clinic: 250, price_online: 150, price_home: 400, rating: 4.8,
  },
  {
    full_name: 'د. فاطمة الجبر', phone: '+966544000002', password: 'Doctor@123',
    name_ar: 'د. فاطمة الجبر', name_en: 'Dr. Fatima Al-Jabr',
    specialty: 'أطفال', title: 'د.',
    license_number: 'KSA-MED-23456', years_experience: 9,
    city: 'الرياض', district: 'الملقا',
    consultation_modes: ['clinic', 'video'],
    price_clinic: 300, price_online: 180, rating: 4.9,
  },
  {
    full_name: 'د. خالد العتيبي', phone: '+966544000003', password: 'Doctor@123',
    name_ar: 'د. خالد العتيبي', name_en: 'Dr. Khalid Al-Otaibi',
    specialty: 'جلدية', title: 'د.',
    license_number: 'KSA-MED-34567', years_experience: 7,
    city: 'الرياض', district: 'الربوة',
    consultation_modes: ['clinic', 'online'],
    price_clinic: 200, price_online: 120, rating: 4.6,
  },
];

export const SEED_DELIVERY = [
  { full_name: 'محمد الأحمدي (سائق توصيل)', phone: '+966577000001', password: 'Driver@123', city: 'الرياض' },
  { full_name: 'علي الشمري (سائق توصيل)', phone: '+966577000002', password: 'Driver@123', city: 'الرياض' },
];

export const SEED_MEDICINES = [
  { name_ar: 'بنادول 500مغ', name_en: 'Panadol 500mg', active_ingredient: 'Paracetamol', price: 12, category: 'medications', verified: true, manufacturer: 'GSK', requires_prescription: false },
  { name_ar: 'بروفين 400مغ', name_en: 'Brufen 400mg', active_ingredient: 'Ibuprofen', price: 18, category: 'medications', verified: true, manufacturer: 'Abbott', requires_prescription: false },
  { name_ar: 'فلاجيل 500مغ', name_en: 'Flagyl 500mg', active_ingredient: 'Metronidazole', price: 22, category: 'medications', verified: true, manufacturer: 'Sanofi', requires_prescription: true },
  { name_ar: 'أوجمنتين 625مغ', name_en: 'Augmentin 625mg', active_ingredient: 'Amoxicillin+Clavulanate', price: 45, category: 'medications', verified: true, manufacturer: 'GSK', requires_prescription: true },
  { name_ar: 'فيتامين D3 5000IU', name_en: 'Vitamin D3 5000IU', active_ingredient: 'Cholecalciferol', price: 35, category: 'vitamins', verified: true, manufacturer: 'Now', requires_prescription: false },
  { name_ar: 'لوستا 50مغ', name_en: 'Losta 50mg', active_ingredient: 'Losartan', price: 28, category: 'medications', verified: true, manufacturer: 'Sanofi', requires_prescription: true },
  { name_ar: 'غلوكوفاج 850مغ', name_en: 'Glucophage 850mg', active_ingredient: 'Metformin', price: 32, category: 'medications', verified: true, manufacturer: 'Merck', requires_prescription: true },
  { name_ar: 'سيتالوبرام 10مغ', name_en: 'Cipralex 10mg', active_ingredient: 'Escitalopram', price: 65, category: 'medications', verified: true, manufacturer: 'Lundbeck', requires_prescription: true },
  { name_ar: 'أوميغا 3 السمك', name_en: 'Omega 3 Fish Oil', active_ingredient: 'EPA+DHA', price: 55, category: 'vitamins', verified: true, manufacturer: 'Nordic Naturals' },
  { name_ar: 'حديد فيروفول', name_en: 'Ferrofol Iron', active_ingredient: 'Iron+Folic acid', price: 25, category: 'vitamins', verified: true, manufacturer: 'JPI' },
  { name_ar: 'بنادريل شراب أطفال', name_en: 'Panadrex Kids Syrup', active_ingredient: 'Paracetamol', price: 19, category: 'medications', verified: true, manufacturer: 'GSK' },
  { name_ar: 'مومي بوكو شراب', name_en: 'Mucosolvan Syrup', active_ingredient: 'Ambroxol', price: 27, category: 'medications', verified: true, manufacturer: 'Boehringer' },
  { name_ar: 'كريم مرطب فيشي', name_en: 'Vichy Hydrating Cream', active_ingredient: 'Thermal water', price: 95, category: 'skincare', verified: true, manufacturer: 'Vichy' },
  { name_ar: 'واقي شمس SPF50', name_en: 'Sunscreen SPF50', active_ingredient: '—', price: 110, category: 'skincare', verified: true, manufacturer: 'La Roche-Posay' },
  { name_ar: 'حفاضات بامبرز مقاس 4', name_en: 'Pampers Size 4', active_ingredient: '—', price: 65, category: 'baby', verified: true, manufacturer: 'P&G' },
  { name_ar: 'حليب أطفال S-26', name_en: 'S-26 Infant Formula', active_ingredient: '—', price: 88, category: 'baby', verified: true, manufacturer: 'Wyeth' },
  { name_ar: 'فرشاة أسنان أورال بي', name_en: 'Oral-B Brush', active_ingredient: '—', price: 18, category: 'personal_care', verified: true, manufacturer: 'P&G' },
  { name_ar: 'معجون أسنان سنسوداين', name_en: 'Sensodyne Toothpaste', active_ingredient: 'Potassium nitrate', price: 22, category: 'personal_care', verified: true, manufacturer: 'GSK' },
  { name_ar: 'متر سكر Accu-Chek', name_en: 'Accu-Chek Glucose Meter', active_ingredient: '—', price: 240, category: 'medical_devices', verified: true, manufacturer: 'Roche' },
  { name_ar: 'جهاز ضغط أومرون', name_en: 'Omron BP Monitor', active_ingredient: '—', price: 320, category: 'medical_devices', verified: true, manufacturer: 'Omron' },
  { name_ar: 'فولتارين جل', name_en: 'Voltaren Gel', active_ingredient: 'Diclofenac', price: 32, category: 'medications', verified: true, manufacturer: 'Novartis' },
  { name_ar: 'بردي 100', name_en: 'Bardez 100mg', active_ingredient: 'Sertraline', price: 70, category: 'medications', verified: true, manufacturer: 'Pfizer', requires_prescription: true },
  { name_ar: 'كرستور 5مغ', name_en: 'Crestor 5mg', active_ingredient: 'Rosuvastatin', price: 95, category: 'medications', verified: true, manufacturer: 'AstraZeneca', requires_prescription: true },
  { name_ar: 'كونكور 5مغ', name_en: 'Concor 5mg', active_ingredient: 'Bisoprolol', price: 38, category: 'medications', verified: true, manufacturer: 'Merck', requires_prescription: true },
  { name_ar: 'لاوبرول 30', name_en: 'Lansoprazole 30mg', active_ingredient: 'Lansoprazole', price: 42, category: 'medications', verified: true, manufacturer: 'Takeda' },
];
