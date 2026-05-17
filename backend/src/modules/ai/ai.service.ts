import { Injectable, Logger } from '@nestjs/common';

/**
 * AI assistant layer.
 * RULE: AI is assistant only. Never blocks workflows. Never overrides doctor decisions.
 * Currently STUBBED with deterministic fallbacks. Real Emergent LLM key wiring is
 * pending environment variable.
 */
@Injectable()
export class AiService {
  private logger = new Logger('AI');

  async triage(input: { symptoms: string; age?: number; gender?: string; lang?: string }) {
    const s = (input.symptoms || '').toLowerCase();
    const rules: { keys: string[]; spec: string; urgency: 'routine' | 'urgent' | 'emergency' }[] = [
      { keys: ['صدر', 'chest', 'اختناق'], spec: 'أمراض القلب', urgency: 'urgent' },
      { keys: ['جلد', 'skin', 'حبوب', 'بثور'], spec: 'الجلدية', urgency: 'routine' },
      { keys: ['أسنان', 'ضرس', 'tooth'], spec: 'الأسنان', urgency: 'routine' },
      { keys: ['عيون', 'eye', 'بصر'], spec: 'العيون', urgency: 'routine' },
      { keys: ['عظام', 'ركبة', 'ظهر', 'bone'], spec: 'العظام', urgency: 'routine' },
      { keys: ['معدة', 'بطن', 'إسهال', 'stomach'], spec: 'الجهاز الهضمي', urgency: 'routine' },
      { keys: ['رأس', 'صداع', 'headache'], spec: 'المخ والأعصاب', urgency: 'routine' },
      { keys: ['نفسي', 'اكتئاب'], spec: 'الطب النفسي', urgency: 'routine' },
      { keys: ['حرارة', 'fever'], spec: 'باطنة عامة', urgency: 'urgent' },
      { keys: ['نزيف', 'bleeding', 'فقدان وعي'], spec: 'الطوارئ', urgency: 'emergency' },
    ];
    const suggestions: string[] = [];
    let urgency: 'routine' | 'urgent' | 'emergency' = 'routine';
    for (const r of rules) {
      if (r.keys.some((k) => s.includes(k))) {
        if (!suggestions.includes(r.spec)) suggestions.push(r.spec);
        if (r.urgency === 'emergency') urgency = 'emergency';
        else if (r.urgency === 'urgent' && urgency !== 'emergency') urgency = 'urgent';
      }
    }
    if (!suggestions.length) suggestions.push('باطنة عامة');
    return {
      ok: true,
      specialty_suggestions: suggestions.slice(0, 3),
      reasoning: 'تم تحليل الأعراض وإقتراح التخصصات الأنسب. لا يغني عن الفحص الطبي.',
      urgency,
      ai_source: 'rule_engine_v1',
      disclaimer: 'هذا اقتراح إرشادي وليس تشخيصاً طبياً',
    };
  }

  async voiceToOrder(transcript: string) {
    // Stub: split by common keywords "أريد", "أحتاج", and find quantities
    const items: { name: string; qty: number }[] = [];
    const re = /(\d+)\s*([أ-ي a-zA-Z]+)/g;
    let m;
    while ((m = re.exec(transcript))) {
      items.push({ qty: parseInt(m[1], 10), name: m[2].trim() });
    }
    return { ok: true, items, raw: transcript, ai_source: 'regex_stub' };
  }

  async prescriptionOcr(_imageBase64: string) {
    // Stub: real OCR will be wired with OpenAI Vision later
    return {
      ok: true,
      detected_items: [],
      raw_text: 'OCR pending real LLM wiring',
      ai_source: 'stub',
    };
  }
}
