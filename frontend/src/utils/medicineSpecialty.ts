/**
 * Medicine → Doctor Specialty mapping for Rx-required workflow.
 * When a user wants to consult a doctor about an Rx medicine, this mapper
 * picks the most appropriate specialty to pre-filter the doctors list.
 *
 * The mapper checks (in order):
 *   1. Active ingredient keywords
 *   2. Medicine name (AR/EN) keywords
 *   3. Category fallback
 *   4. Defaults to 'general' for unknown items (any specialty)
 */

type MedicineLike = {
  name_ar?: string;
  name_en?: string;
  active_ingredient?: string;
  category?: string;
  atc_code?: string;
};

/** Specialty rule = list of regex patterns matched against name/ingredient/category. */
const RULES: { specialty: string; service_type?: 'video' | 'voice' | 'clinic'; patterns: RegExp[] }[] = [
  // Psychiatry / Mental health
  { specialty: 'psychiatry', service_type: 'video', patterns: [
    /sertraline|escitalopram|fluoxetine|paroxetine|venlafaxine|duloxetine|bupropion|mirtazapine|citalopram|trazodone/i,
    /alprazolam|diazepam|clonazepam|lorazepam|xanax/i,
    /risperidone|olanzapine|quetiapine|aripiprazole|clozapine/i,
    /لكسابرو|سيروكسات|بروزاك|ريسبيردون|زاناكس|تغريتول|سيبرو/i,
    /اكتئاب|اكتياب|قلق|فصام|نفسي/i,
  ]},
  // Cardiology
  { specialty: 'cardiology', patterns: [
    /atorvastatin|rosuvastatin|simvastatin|lovastatin/i,
    /amlodipine|losartan|valsartan|enalapril|lisinopril|ramipril|bisoprolol|metoprolol|carvedilol/i,
    /clopidogrel|warfarin|apixaban|rivaroxaban|dabigatran/i,
    /ليبيتور|كرستور|أملور|تريتاس|بلوفاكس/i,
    /ضغط|كولسترول|قلب|سيولة/i,
  ]},
  // Endocrinology / Diabetes
  { specialty: 'endocrinology', patterns: [
    /metformin|insulin|glimepiride|sitagliptin|empagliflozin|liraglutide|semaglutide|ozempic|trulicity/i,
    /levothyroxine|methimazole|carbimazole/i,
    /انسولين|متفورمين|سكر|غدة|درقية|تيروكسين|جلوكوفاج|أوزيمبيك/i,
  ]},
  // Dermatology
  { specialty: 'dermatology', patterns: [
    /isotretinoin|adapalene|tretinoin|benzoyl peroxide|hydroquinone|tacrolimus|clobetasol|betamethasone|hydrocortisone/i,
    /رواكيوتين|ديفرين|تجردلو|حبوب|اكزيما|صدفية|جلد/i,
    /(cream|ointment|gel|topical).*(steroid|skin)/i,
  ]},
  // Pediatrics (children medicines)
  { specialty: 'pediatrics', patterns: [
    /أطفال|رضع|paediatric|pediatric|baby|infant|children/i,
    /(syrup|drops).*(child|kid|pediatric)/i,
  ]},
  // ObGyn / Hormonal
  { specialty: 'obgyn', service_type: 'video', patterns: [
    /estradiol|progesterone|levonorgestrel|drospirenone|ethinyl estradiol|mifepristone/i,
    /حمل|حيض|نسائية|موانع حمل|بروجسترون|إستراديول/i,
  ]},
  // Pulmonology / Respiratory
  { specialty: 'pulmonology', patterns: [
    /salbutamol|albuterol|ipratropium|formoterol|budesonide|fluticasone|montelukast/i,
    /ventolin|seretide|symbicort|advair/i,
    /ربو|تنفس|سالبوتامول|أتروفنت|سيرتيد/i,
  ]},
  // Gastroenterology
  { specialty: 'gastroenterology', patterns: [
    /omeprazole|esomeprazole|pantoprazole|lansoprazole|rabeprazole|ranitidine|famotidine/i,
    /mesalazine|sulfasalazine|infliximab/i,
    /أوميبرازول|جاستريت|قولون|حرموضة|معدة/i,
  ]},
  // Neurology
  { specialty: 'neurology', patterns: [
    /levetiracetam|valproate|carbamazepine|lamotrigine|gabapentin|pregabalin/i,
    /صرع|صداع|ميجرين|ليريكا|نورونتين|تغريتول/i,
  ]},
  // Antibiotics / Infectious → general practitioner is fine
  { specialty: 'general', patterns: [
    /augmentin|amoxicillin|amoxiclav|azithromycin|ciprofloxacin|levofloxacin|clarithromycin|cephalexin|ceftriaxone/i,
    /أوجمنتين|أموكسيسيلين|زيثروماكس|سيبرو|مضاد حيوي/i,
  ]},
];

export type RxSpecialtyMatch = {
  specialty: string; // primary specialty key (or 'general')
  service_type: 'video' | 'voice' | 'clinic'; // recommended consultation type
  confidence: 'high' | 'low'; // 'high' if rule matched, else 'low' (default)
  matched_rule_index?: number;
};

/**
 * Determine the most appropriate doctor specialty + service type for an Rx item.
 * `service_type` defaults to 'video' (online consultation is fastest path to a script).
 */
export function specialtyForMedicine(med: MedicineLike): RxSpecialtyMatch {
  const haystack = [med?.name_ar, med?.name_en, med?.active_ingredient, med?.category, med?.atc_code]
    .filter(Boolean).join(' \n ').toLowerCase();

  for (let i = 0; i < RULES.length; i++) {
    const r = RULES[i];
    if (r.patterns.some((re) => re.test(haystack))) {
      return { specialty: r.specialty, service_type: r.service_type || 'video', confidence: 'high', matched_rule_index: i };
    }
  }
  return { specialty: 'general', service_type: 'video', confidence: 'low' };
}

/** Aggregate specialty across a list of Rx items — picks the highest confidence rule. */
export function specialtyForCart(items: MedicineLike[]): RxSpecialtyMatch {
  for (const it of items) {
    const m = specialtyForMedicine(it);
    if (m.confidence === 'high') return m;
  }
  return { specialty: 'general', service_type: 'video', confidence: 'low' };
}
