import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { VitalReading, MedicationReminder } from '../../schemas/health.schema';

const VALID_TYPES = ['bp', 'glucose', 'heart_rate', 'weight', 'temperature', 'spo2'];

@Injectable()
export class HealthService {
  constructor(
    @InjectModel('VitalReading') private readonly vitals: Model<VitalReading>,
    @InjectModel('MedicationReminder') private readonly reminders: Model<MedicationReminder>,
  ) {}

  // VITALS
  async addVital(user: any, data: any) {
    if (!VALID_TYPES.includes(data.type)) throw new BadRequestException('invalid type');
    if (!data.value && data.value !== 0) throw new BadRequestException('value required');
    const reading = await this.vitals.create({
      patient_id: user.id,
      type: data.type,
      value: String(data.value),
      value_secondary: data.value_secondary,
      unit: data.unit || this.defaultUnit(data.type),
      measured_at: data.measured_at ? new Date(data.measured_at) : new Date(),
      context: data.context,
      notes: data.notes,
      source: data.source || 'manual',
    });
    return reading.toObject();
  }

  defaultUnit(t: string): string {
    return ({ bp: 'mmHg', glucose: 'mg/dL', heart_rate: 'bpm', weight: 'kg', temperature: '°C', spo2: '%' } as any)[t] || '';
  }

  async listVitals(user: any, type?: string, limit = 100) {
    const q: any = { patient_id: user.id };
    if (type) q.type = type;
    return this.vitals.find(q, { _id: 0, __v: 0 }).sort({ measured_at: -1 }).limit(Math.min(limit, 500));
  }

  async latestVitals(user: any) {
    const out: any = {};
    for (const t of VALID_TYPES) {
      const r = await this.vitals.findOne({ patient_id: user.id, type: t }, { _id: 0, __v: 0 }).sort({ measured_at: -1 });
      if (r) out[t] = r;
    }
    return out;
  }

  async deleteVital(user: any, id: string) {
    const r = await this.vitals.findOneAndDelete({ id, patient_id: user.id });
    if (!r) throw new NotFoundException();
    return { ok: true };
  }

  async updateVital(user: any, id: string, data: any) {
    const r = await this.vitals.findOneAndUpdate({ id, patient_id: user.id }, { $set: data }, { new: true });
    if (!r) throw new NotFoundException();
    return r.toObject();
  }

  // MEDICATION REMINDERS
  async createReminder(user: any, data: any) {
    if (!data.medicine_name_ar) throw new BadRequestException('medicine_name_ar required');
    if (!Array.isArray(data.times) || !data.times.length) throw new BadRequestException('times required');
    const r = await this.reminders.create({
      patient_id: user.id,
      medicine_name_ar: data.medicine_name_ar,
      medicine_name_en: data.medicine_name_en,
      medicine_id: data.medicine_id,
      order_id: data.order_id,
      dose: data.dose || '1',
      times: data.times,
      frequency: data.frequency || 'daily',
      start_date: data.start_date ? new Date(data.start_date) : new Date(),
      end_date: data.end_date ? new Date(data.end_date) : undefined,
      instructions_ar: data.instructions_ar,
      active: true,
    });
    return r.toObject();
  }

  async listReminders(user: any, active = true) {
    const q: any = { patient_id: user.id };
    if (active) q.active = true;
    return this.reminders.find(q, { _id: 0, __v: 0 }).sort({ createdAt: -1 });
  }

  async logReminder(user: any, id: string, status: 'taken' | 'skipped' | 'missed', time_key: string) {
    const r = await this.reminders.findOne({ id, patient_id: user.id });
    if (!r) throw new NotFoundException();
    r.log = [...(r.log || []), { at: new Date(), status, time_key }];
    await r.save();
    return r.toObject();
  }

  async toggleReminder(user: any, id: string, active: boolean) {
    const r = await this.reminders.findOneAndUpdate({ id, patient_id: user.id }, { $set: { active } }, { new: true });
    if (!r) throw new NotFoundException();
    return r.toObject();
  }

  async deleteReminder(user: any, id: string) {
    const r = await this.reminders.findOneAndDelete({ id, patient_id: user.id });
    if (!r) throw new NotFoundException();
    return { ok: true };
  }
}
