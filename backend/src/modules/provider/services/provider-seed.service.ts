import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProviderRequestEngineService } from './provider-request-engine.service';
import { ProviderRequest, ProviderRequestType, ProviderRequestPriority } from '../schemas/requests.schema';
import { ProviderNotification } from '../schemas/requests.schema';

function assertProvider(user: any) {
  if (!user || user.role !== 'provider') throw new ForbiddenException('provider scope required');
  return user;
}

@Injectable()
export class ProviderSeedService {
  constructor(
    private readonly engine: ProviderRequestEngineService,
    @InjectModel('ProviderRequest') private requests: Model<ProviderRequest>,
    @InjectModel('ProviderNotification') private notifs: Model<ProviderNotification>,
  ) {}

  /**
   * Seed five sample requests for the authenticated provider (idempotent).
   * Real DB records, no mocking. Each marked `seeded: true` to allow safe reset.
   */
  async seed(user: any) {
    assertProvider(user);

    // Idempotency: if seeded data already exists, return existing
    const existing = await this.requests.find({ provider_account_id: user.id, seeded: true }).lean();
    if (existing.length >= 5) {
      return { seeded: false, message: 'seed data already present', items: existing };
    }

    const now = new Date();
    const inHour = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

    const samples: Array<Parameters<ProviderRequestEngineService['createInternal']>[0]> = [
      {
        provider_account_id: user.id,
        type: ProviderRequestType.PHARMACY,
        patient: { name: 'أحمد علي السبيعي', phone: '+966500000001', age: 34, gender: 'male' },
        payload: {
          items: [
            { name: 'Panadol Extra 500mg', qty: 2, notes: 'لازم بسرعة' },
            { name: 'Vitamin C 1000mg', qty: 1 },
          ],
          delivery_address: { city: 'الرياض', district: 'العليا', street: 'شارع الأمير سلطان', notes: 'الدور الثاني' },
          prescription_required: false,
        },
        summary_ar: 'صرف 2 أصناف صيدلية - توصيل العليا',
        summary_en: 'Pharmacy order 2 items - Olaya delivery',
        amount_total: 78,
        priority: ProviderRequestPriority.URGENT,
        scheduled_at: inHour(1),
        seeded: true,
      },
      {
        provider_account_id: user.id,
        type: ProviderRequestType.LAB,
        patient: { name: 'سارة محمد القحطاني', phone: '+966500000002', age: 28, gender: 'female' },
        payload: {
          tests: [{ name: 'CBC', code: 'CBC' }, { name: 'Vitamin D', code: 'VITD' }],
          sample_type: 'blood',
          home_collection: true,
          preferred_date: inHour(24),
          preferred_time_window: '08:00-10:00',
          address: { city: 'الرياض', district: 'الملقا' },
        },
        summary_ar: 'تحاليل CBC + فيتامين د — سحب منزلي',
        summary_en: 'CBC + Vitamin D — home collection',
        amount_total: 230,
        priority: ProviderRequestPriority.NORMAL,
        scheduled_at: inHour(24),
        seeded: true,
      },
      {
        provider_account_id: user.id,
        type: ProviderRequestType.RADIOLOGY,
        patient: { name: 'محمد خالد العتيبي', phone: '+966500000003', age: 45, gender: 'male' },
        payload: {
          scan_type: 'MRI',
          body_part: 'lumbar_spine',
          contrast: false,
          preferred_date: inHour(48),
          preferred_time_window: '14:00-16:00',
          referral_note: 'ألم أسفل الظهر مزمن',
        },
        summary_ar: 'MRI أسفل الظهر بدون صبغة',
        summary_en: 'MRI lumbar spine no contrast',
        amount_total: 950,
        priority: ProviderRequestPriority.NORMAL,
        scheduled_at: inHour(48),
        seeded: true,
      },
      {
        provider_account_id: user.id,
        type: ProviderRequestType.DOCTOR,
        patient: { name: 'نورة فهد الشمري', phone: '+966500000004', age: 32, gender: 'female' },
        payload: {
          consultation_type: 'video',
          symptoms: ['صداع', 'دوخة', 'إجهاد'],
          duration_minutes: 30,
          preferred_date: inHour(3),
          notes: 'متابعة بعد فحص سابق',
        },
        summary_ar: 'استشارة فيديو - صداع ودوخة',
        summary_en: 'Video consultation - headache & dizziness',
        amount_total: 180,
        priority: ProviderRequestPriority.NORMAL,
        scheduled_at: inHour(3),
        seeded: true,
      },
      {
        provider_account_id: user.id,
        type: ProviderRequestType.HOME_CARE,
        patient: { name: 'عبدالله سعد الدوسري', phone: '+966500000005', age: 67, gender: 'male' },
        payload: {
          service_type: 'nursing_visit',
          duration_hours: 4,
          required_skills: ['IV_insertion', 'wound_dressing'],
          preferred_date: inHour(12),
          address: { city: 'الرياض', district: 'حطين', notes: 'الدور الأرضي' },
          medical_notes: 'مريض سكري - تغيير ضمادة',
        },
        summary_ar: 'زيارة منزلية 4 ساعات - تغيير ضمادة',
        summary_en: '4-hour home visit - wound dressing',
        amount_total: 420,
        priority: ProviderRequestPriority.NORMAL,
        scheduled_at: inHour(12),
        seeded: true,
      },
    ];

    const created: any[] = [];
    for (const s of samples) {
      const r = await this.engine.createInternal(s);
      created.push(r);
    }
    return { seeded: true, count: created.length, items: created };
  }

  async resetSeed(user: any) {
    assertProvider(user);
    const reqs = await this.requests.find({ provider_account_id: user.id, seeded: true }, { id: 1 }).lean();
    const ids = reqs.map((r) => r.id);
    await this.requests.deleteMany({ provider_account_id: user.id, seeded: true });
    await this.notifs.deleteMany({ provider_account_id: user.id, related_id: { $in: ids } });
    return { ok: true, removed: ids.length };
  }
}
