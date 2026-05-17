import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Medicine, MedicineDocument } from '../../schemas/medicine.schema';
import { EVENTS } from '../../common/events';

@Injectable()
export class MedicinesService {
  constructor(
    @InjectModel(Medicine.name) private model: Model<MedicineDocument>,
    private events: EventEmitter2,
  ) {}

  async list(search?: string, category?: string, includeUnverified = true) {
    const q: any = {};
    if (search) q.$or = [
      { name_ar: { $regex: search, $options: 'i' } },
      { name_en: { $regex: search, $options: 'i' } },
      { active_ingredient: { $regex: search, $options: 'i' } },
    ];
    if (category) q.category = category;
    if (!includeUnverified) q.verified = true;
    return this.model.find(q, { _id: 0, __v: 0 }).sort({ verified: -1, usage_count: -1, name_ar: 1 }).limit(500);
  }

  async getById(id: string) {
    const m = await this.model.findOne({ id }, { _id: 0, __v: 0 });
    if (!m) throw new NotFoundException();
    return m;
  }

  async alternatives(id: string) {
    const med = await this.getById(id);
    if (!med.active_ingredient) return [];
    return this.model.find(
      { active_ingredient: med.active_ingredient, id: { $ne: id } },
      { _id: 0, __v: 0 },
    ).limit(20);
  }

  // RULE: Manual entries from patient/doctor/pharmacy are operational immediately.
  // Admin async review later.
  async createManualEntry(data: Partial<Medicine>, byUserId: string, byRole: string) {
    const m = await this.model.create({
      ...data,
      verified: false,
      source: byRole,
      created_by_user_id: byUserId,
      created_by_role: byRole,
    });
    this.events.emit(EVENTS.MEDICINE_PENDING_REVIEW, { medicine_id: m.id, by_role: byRole });
    return m;
  }

  async approve(id: string, by: string) {
    const m = await this.model.findOneAndUpdate(
      { id },
      { $set: { verified: true, approved_by: by, approved_at: new Date() } },
      { new: true, projection: { _id: 0, __v: 0 } },
    );
    if (!m) throw new NotFoundException();
    this.events.emit(EVENTS.MEDICINE_APPROVED, { medicine_id: id, by });
    return m;
  }

  async reject(id: string, by: string, reason: string) {
    const m = await this.model.findOneAndUpdate(
      { id },
      { $set: { rejected_reason: reason, verified: false } },
      { new: true, projection: { _id: 0, __v: 0 } },
    );
    if (!m) throw new NotFoundException();
    this.events.emit(EVENTS.MEDICINE_REJECTED, { medicine_id: id, by, reason });
    return m;
  }

  async update(id: string, data: Partial<Medicine>) {
    return this.model.findOneAndUpdate({ id }, { $set: data }, { new: true, projection: { _id: 0, __v: 0 } });
  }

  async pendingReview() {
    return this.model.find({ verified: false, source: { $ne: 'master' } }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(200);
  }
}
