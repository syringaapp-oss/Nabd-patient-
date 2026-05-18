import { Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';
import * as path from 'path';

/**
 * AI assistant layer. Prescription OCR uses GPT-4o Vision via the Emergent
 * universal key through a small Python worker process (`/app/backend/ocr_worker.py`).
 * Falls back to deterministic stubs when EMERGENT_LLM_KEY is missing.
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
    const items: { name: string; qty: number }[] = [];
    const re = /(\d+)\s*([أ-ي a-zA-Z]+)/g;
    let m;
    while ((m = re.exec(transcript))) {
      items.push({ qty: parseInt(m[1], 10), name: m[2].trim() });
    }
    return { ok: true, items, raw: transcript, ai_source: 'regex_stub' };
  }

  /** Real OCR via gpt-4o vision through python worker. Returns structured medication list. */
  async prescriptionOcr(image_base64: string): Promise<any> {
    if (!process.env.EMERGENT_LLM_KEY) {
      return { ok: false, error: 'no_emergent_key', items: [], raw_text: '', ai_source: 'no_key' };
    }
    const worker = path.resolve('/app/backend/ocr_worker.py');
    return await new Promise((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      const proc = spawn('python3', [worker], { env: process.env });
      const timer = setTimeout(() => { timedOut = true; proc.kill('SIGKILL'); }, 45000);
      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.stderr.on('data', (d) => { stderr += d.toString(); });
      proc.on('close', () => {
        clearTimeout(timer);
        if (timedOut) return resolve({ ok: false, error: 'timeout', items: [], raw_text: '' });
        try {
          const obj = JSON.parse(stdout.trim());
          obj.ai_source = 'gpt-4o-vision';
          return resolve(obj);
        } catch (e: any) {
          this.logger.warn(`OCR parse fail: ${e.message} stdout=${stdout.slice(0, 200)} stderr=${stderr.slice(0, 200)}`);
          return resolve({ ok: false, error: 'parse_failed', stdout: stdout.slice(0, 300), stderr: stderr.slice(0, 300), items: [], raw_text: '' });
        }
      });
      proc.stdin.write(JSON.stringify({ image_base64 }));
      proc.stdin.end();
    });
  }
}
