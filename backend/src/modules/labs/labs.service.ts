import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { LabService, LabBooking, LabBookingState } from '../../schemas/lab.schema';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class LabsService {
  constructor(
    @InjectModel('LabService') private readonly svcModel: Model<LabService>,
    @InjectModel('LabBooking') private readonly bkgModel: Model<LabBooking>,
    private readonly events: EventEmitter2,
  ) {}

  async list(opts: { category?: string; search?: string; home_only?: boolean; packages_only?: boolean }) {
    const q: any = { active: true };
    if (opts.category) q.category = opts.category;
    if (opts.home_only) q.home_visit_supported = true;
    if (opts.packages_only) q.is_package = true;
    if (opts.search) {
      const re = new RegExp(opts.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      q.$or = [{ name_ar: re }, { name_en: re }, { short_code: re }];
    }
    return this.svcModel.find(q, { _id: 0, __v: 0 }).sort({ popularity: -1, name_ar: 1 }).limit(120);
  }

  async categoryCounts() {
    const agg = await this.svcModel.aggregate([
      { $match: { active: true, is_package: false } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $project: { _id: 0, slug: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]);
    return agg;
  }

  async getById(id: string) {
    const s = await this.svcModel.findOne({ id }, { _id: 0, __v: 0 });
    if (!s) throw new NotFoundException();
    return s;
  }

  async book(user: any, data: any) {
    if (!Array.isArray(data.items) || !data.items.length) throw new BadRequestException('items required');
    if (!data.scheduled_at) throw new BadRequestException('scheduled_at required');
    const services = await this.svcModel.find({ id: { $in: data.items.map((x: any) => x.service_id) } });
    const items = services.map((s: any) => ({ service_id: s.id, name_ar: s.name_ar, name_en: s.name_en, price: s.price, sample_type: s.sample_type, fasting_required: s.fasting_required }));
    const total = items.reduce((sum, i) => sum + (i.price || 0), 0) + (data.location_type === 'home' ? 25 : 0);
    const booking = await this.bkgModel.create({
      patient_id: user.id,
      patient_name: data.contact?.name || user.full_name,
      patient_phone: data.contact?.phone || user.phone,
      items,
      total,
      location_type: data.location_type || 'facility',
      facility_id: data.facility_id,
      address: data.address,
      scheduled_at: new Date(data.scheduled_at),
      state: LabBookingState.CREATED,
      state_history: [{ from: '', to: LabBookingState.CREATED, by_user_id: user.id, by_role: user.role, at: new Date() }],
      notes: data.notes,
      payment_method: data.payment_method || 'cash',
    });
    this.events.emit('lab.booking_created', { booking_id: booking.id, patient_id: user.id });
    return booking.toObject();
  }

  async mineFor(user: any) {
    return this.bkgModel.find({ patient_id: user.id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(80);
  }

  async getBooking(id: string, user: any) {
    const b = await this.bkgModel.findOne({ id }, { _id: 0, __v: 0 });
    if (!b) throw new NotFoundException();
    if (b.patient_id !== user.id && user.role !== 'admin') throw new NotFoundException();
    return b;
  }

  async cancel(id: string, user: any) {
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    if (b.patient_id !== user.id && user.role !== 'admin') throw new NotFoundException();
    if ([LabBookingState.REPORTED, LabBookingState.CANCELLED].includes(b.state)) return b.toObject();
    b.state_history.push({ from: b.state, to: LabBookingState.CANCELLED, by_user_id: user.id, by_role: user.role, at: new Date() });
    b.state = LabBookingState.CANCELLED;
    await b.save();
    this.events.emit('lab.booking_cancelled', { booking_id: b.id });
    return b.toObject();
  }
}
