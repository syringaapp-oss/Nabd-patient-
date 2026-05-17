import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import { ProviderType, ProviderStatus } from '../../common/enums';
import { SlotService } from './slot.service';

/**
 * Care discovery / search / doctor listings.
 * NOTE: Doctors are stored as ProviderProfile records of type=DOCTOR.
 *       We expose a doctor-centric REST surface under /api/v2/care/*
 */
@Injectable()
export class CareService {
  constructor(
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private slots: SlotService,
  ) {}

  /** ===== Specialties (derived from doctors) ===== */
  async specialties() {
    const agg: any[] = await this.providerModel.aggregate([
      { $match: { type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE } },
      { $group: { _id: '$specialty', count: { $sum: 1 } } },
      { $project: { _id: 0, specialty: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]);
    return agg.filter((x) => !!x.specialty);
  }

  /** ===== Doctor listing with filters ===== */
  async listDoctors(opts: {
    specialty?: string;
    service_type?: 'clinic' | 'video' | 'home';
    available_today?: boolean;
    q?: string;
    city?: string;
    sort?: 'rating' | 'price_asc' | 'price_desc' | 'experience';
    page?: number;
    limit?: number;
  } = {}) {
    const q: any = { type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE };
    if (opts.specialty) q.specialty = opts.specialty;
    if (opts.service_type) q.consultation_modes = { $in: [opts.service_type] };
    if (opts.city) q.city = opts.city;
    if (opts.q && opts.q.trim()) {
      const re = new RegExp(opts.q.trim(), 'i');
      q.$or = [
        { name_ar: re }, { name_en: re }, { specialty: re }, { hospital: re },
      ];
    }
    const sort: any = {};
    if (opts.sort === 'price_asc') sort.price_clinic = 1;
    else if (opts.sort === 'price_desc') sort.price_clinic = -1;
    else if (opts.sort === 'experience') sort.years_experience = -1;
    else sort.rating = -1;

    const page = Math.max(1, opts.page || 1);
    const limit = Math.min(50, Math.max(5, opts.limit || 20));
    const skip = (page - 1) * limit;

    let docs = await this.providerModel.find(q, { _id: 0, __v: 0 }).sort(sort).skip(skip).limit(limit + (opts.available_today ? 20 : 0));

    // If `available_today` is requested we check slot availability and filter.
    if (opts.available_today) {
      const filtered: any[] = [];
      for (const d of docs) {
        if (await this.slots.hasSlotsToday(d)) filtered.push(d);
        if (filtered.length >= limit) break;
      }
      docs = filtered as any;
    }

    // Hydrate with `next_available_at` for first 10.
    const out: any[] = [];
    for (let i = 0; i < docs.length; i++) {
      const d: any = docs[i].toObject ? docs[i].toObject() : docs[i];
      d.next_available_at = i < 10 ? await this.slots.nextAvailable(docs[i] as any) : null;
      out.push(d);
    }
    return { page, limit, total: out.length, items: out };
  }

  /** ===== Doctor detail ===== */
  async doctorById(id: string) {
    const doc = await this.providerModel.findOne({ id, type: ProviderType.DOCTOR }, { _id: 0, __v: 0 });
    if (!doc) throw new NotFoundException('doctor_not_found');
    const obj: any = doc.toObject();
    obj.next_available_at = await this.slots.nextAvailable(doc);
    return obj;
  }

  /** ===== Slots ===== */
  async doctorSlots(id: string, date: string, service_type: 'clinic' | 'video' | 'home') {
    const doc = await this.providerModel.findOne({ id, type: ProviderType.DOCTOR });
    if (!doc) throw new NotFoundException('doctor_not_found');
    return this.slots.slotsForDate(doc, date, service_type);
  }

  /** ===== Global search (doctors + specialties) ===== */
  async smartSearch(q: string) {
    const out: any = { doctors: [], specialties: [] };
    if (!q || !q.trim()) return out;
    const re = new RegExp(q.trim(), 'i');
    const docs = await this.providerModel
      .find({ type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE,
        $or: [{ name_ar: re }, { name_en: re }, { specialty: re }] }, { _id: 0, __v: 0 })
      .limit(8);
    out.doctors = docs;
    const specs = await this.specialties();
    out.specialties = specs.filter((s: any) => re.test(s.specialty));
    return out;
  }
}
