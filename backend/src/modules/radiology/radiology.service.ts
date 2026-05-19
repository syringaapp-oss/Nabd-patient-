import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnModuleInit, Logger } from '@nestjs/common';
import { RadiologyService, RadiologyBooking, RadiologyBookingState, RADIOLOGY_BOOKING_TRANSITIONS } from '../../schemas/radiology.schema';
import { LabResult, LabResultType } from '../../schemas/lab-result.schema';
import { RADIOLOGY_SEED } from './radiology.seed';
import { EventBusService } from '../events/event-bus.service';
import { WorkflowEngineService } from '../workflow-engine/workflow-engine.module';

@Injectable()
export class RadiologyOpsService implements OnModuleInit {
  private logger = new Logger('Radiology');
  constructor(
    @InjectModel('RadiologyService') private readonly svcModel: Model<RadiologyService>,
    @InjectModel('RadiologyBooking') private readonly bkgModel: Model<RadiologyBooking>,
    @InjectModel('LabResult') private readonly resultModel: Model<LabResult>,
    private readonly events: EventEmitter2,
    private readonly bus: EventBusService,
    private readonly engine: WorkflowEngineService,
  ) {}

  async onModuleInit() {
    try { await this.seed(); } catch (e: any) { this.logger.error('seed failed: ' + e.message); }
  }

  private async seed() {
    const count = await this.svcModel.countDocuments();
    if (count >= RADIOLOGY_SEED.length) return;
    const docs = RADIOLOGY_SEED.map((x: any) => ({ ...x, active: true }));
    await this.svcModel.insertMany(docs, { ordered: false }).catch(() => {});
    this.logger.log(`Seeded ${docs.length} radiology services`);
  }

  // ===== CATALOG =====
  async list(opts: { modality?: string; body_part?: string; search?: string; home_only?: boolean }) {
    const q: any = { active: true };
    if (opts.modality) q.modality = opts.modality;
    if (opts.body_part) q.body_part = opts.body_part;
    if (opts.home_only) q.home_visit_supported = true;
    if (opts.search) {
      const re = new RegExp(opts.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      q.$or = [{ name_ar: re }, { name_en: re }, { short_code: re }];
    }
    return this.svcModel.find(q, { _id: 0, __v: 0 }).sort({ popularity: -1, name_ar: 1 }).limit(120);
  }

  async modalities() {
    const agg = await this.svcModel.aggregate([
      { $match: { active: true } },
      { $group: { _id: '$modality', count: { $sum: 1 } } },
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

  // ===== BOOKINGS =====
  async book(user: any, data: any) {
    if (!Array.isArray(data.items) || !data.items.length) throw new BadRequestException('items required');
    if (!data.scheduled_at) throw new BadRequestException('scheduled_at required');
    const services = await this.svcModel.find({ id: { $in: data.items.map((x: any) => x.service_id) } });
    if (!services.length) throw new BadRequestException('no valid services');
    const paymentMethod = ['cash', 'card', 'insurance'].includes(data.payment_method) ? data.payment_method : 'cash';
    const svcCtx = data.location_type === 'home' ? 'home_visit' : 'in_clinic';
    const pmAllowed: Record<string, string[]> = {
      home_visit: ['card', 'insurance'],
      in_clinic: ['cash', 'card', 'insurance'],
    };
    if (!pmAllowed[svcCtx]?.includes(paymentMethod)) {
      throw new BadRequestException(`payment_method_${paymentMethod}_not_allowed_for_${svcCtx}`);
    }
    if (!data.provider_account_id && user.role !== 'admin' && user.role !== 'system') {
      throw new BadRequestException('provider_account_id_required');
    }
    const documents: any[] = Array.isArray(data.documents) ? data.documents.map((d: any) => ({ ...d, uploaded_at: new Date() })) : [];
    if (data.location_type === 'home' && paymentMethod === 'insurance') {
      const hasProof = documents.some(d => d.kind === 'doctor_request' || d.kind === 'preauth');
      if (!hasProof) throw new BadRequestException('insurance_home_requires_doctor_request_or_preauth');
    }
    if (data.location_type === 'home' && services.some((s: any) => !s.home_visit_supported)) {
      throw new BadRequestException('some_services_not_home_eligible');
    }
    // Slot collision protection
    const slotTime = new Date(data.scheduled_at);
    if (slotTime.getTime() < Date.now() - 5 * 60_000) throw new BadRequestException('slot_expired');
    if (data.provider_account_id) {
      const slotWindow = 30 * 60_000;
      const overlapping = await this.bkgModel.countDocuments({
        provider_account_id: data.provider_account_id,
        scheduled_at: { $gte: new Date(slotTime.getTime() - slotWindow), $lt: new Date(slotTime.getTime() + slotWindow) },
        state: { $nin: [RadiologyBookingState.CANCELLED, RadiologyBookingState.REPORT_PUBLISHED] },
      });
      if (overlapping >= 3) throw new BadRequestException('slot_taken');
    }
    const items = services.map((s: any) => ({ service_id: s.id, name_ar: s.name_ar, name_en: s.name_en, modality: s.modality, body_part: s.body_part, price: s.price, contrast_required: s.contrast_required, fasting_required: s.fasting_required }));
    const total = items.reduce((sum, i) => sum + (i.price || 0), 0) + (data.location_type === 'home' ? 50 : 0);
    const insurance_status = paymentMethod === 'insurance' ? 'pending' : 'none';
    const booking = await this.bkgModel.create({
      patient_id: user.id,
      patient_name: data.contact?.name || user.full_name,
      patient_phone: data.contact?.phone || user.phone,
      items,
      total,
      location_type: data.location_type || 'facility',
      facility_id: data.facility_id,
      provider_account_id: data.provider_account_id,
      address: data.address,
      scheduled_at: new Date(data.scheduled_at),
      instructions: data.instructions,
      referral: data.referral,
      state: RadiologyBookingState.PENDING,
      state_history: [{ from: '', to: RadiologyBookingState.PENDING, by_user_id: user.id, by_role: user.role, at: new Date() }],
      notes: data.notes,
      payment_method: paymentMethod,
      insurance_provider: data.insurance_provider,
      insurance_member_id: data.insurance_member_id,
      insurance_status,
      documents,
    });
    this.events.emit('radiology.booking_created', { booking_id: booking.id, patient_id: user.id, tracking_id: booking.tracking_id });
    await this.engine.announceCreated({ kind: 'radiology', entity_id: booking.id, actor_account_id: user.id, actor_role: 'patient', patient_account_id: user.id, meta: { tracking_id: booking.tracking_id, items: items.length, total, location_type: booking.location_type, payment_method: paymentMethod } });
    if (paymentMethod === 'insurance') {
      this.bus.emit({ type: 'insurance.pending', entity_type: 'radiology_booking', entity_id: booking.id, patient_account_id: user.id, reason_code: data.insurance_provider || 'unknown_provider', meta: { docs: documents.length } }).catch(() => null);
    }
    if (booking.location_type === 'home') {
      this.bus.emit({ type: 'home_visit.assigned', entity_type: 'radiology_booking', entity_id: booking.id, patient_account_id: user.id, meta: { facility_id: booking.facility_id } }).catch(() => null);
    }
    return booking.toObject();
  }

  async addDocument(id: string, user: any, body: { kind: string; url_or_b64: string; filename?: string }) {
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    if (b.patient_id !== user.id && user.role !== 'admin') throw new ForbiddenException();
    b.documents.push({ kind: body.kind, url_or_b64: body.url_or_b64, filename: body.filename, uploaded_at: new Date() });
    await b.save();
    this.bus.emit({ type: 'booking.document_uploaded', entity_type: 'radiology_booking', entity_id: b.id, actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id, meta: { kind: body.kind } }).catch(() => null);
    return b.toObject();
  }

  async updateInsuranceStatus(id: string, user: any, status: 'approved' | 'rejected', reason?: string) {
    if (!['admin', 'radiology', 'hospital'].includes(user.role)) throw new ForbiddenException();
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    b.insurance_status = status;
    if (status === 'rejected') b.rejection_reason = reason;
    await b.save();
    this.bus.emit({ type: status === 'approved' ? 'insurance.approved' : 'insurance.rejected', entity_type: 'radiology_booking', entity_id: b.id, actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id, reason_code: reason }).catch(() => null);
    return b.toObject();
  }

  async listForProvider(user: any, status?: string) {
    if (!['admin', 'radiology', 'hospital'].includes(user.role)) throw new ForbiddenException();
    const q: any = {};
    if (user.role !== 'admin') q.provider_account_id = user.id;
    if (status) q.state = status;
    return this.bkgModel.find(q, { _id: 0, __v: 0 }).sort({ scheduled_at: 1 }).limit(200);
  }

  async assignTechnician(id: string, user: any, body: { technician_id?: string; notes?: string }) {
    if (!['admin', 'radiology', 'hospital'].includes(user.role)) throw new ForbiddenException();
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    if (user.role !== 'admin' && b.provider_account_id && b.provider_account_id !== user.id) throw new ForbiddenException();
    (b as any).technician_id = body.technician_id || user.id;
    if (body.notes) (b as any).notes = body.notes;
    await b.save();
    this.bus.emit({ type: 'radiology.technician_assigned', entity_type: 'radiology_booking', entity_id: b.id, actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id }).catch(() => null);
    return b.toObject();
  }

  async uploadReport(id: string, user: any, body: { name?: string; mime?: string; base64?: string; url?: string; notes?: string }) {
    if (!['admin', 'radiology', 'hospital'].includes(user.role)) throw new ForbiddenException();
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    if (user.role !== 'admin' && b.provider_account_id && b.provider_account_id !== user.id) throw new ForbiddenException();
    if (!body?.base64 && !body?.url) throw new BadRequestException('report_file_required');
    const report = {
      id: require('uuid').v4(),
      name: body.name || `radiology_report_${new Date().toISOString().slice(0,10)}.pdf`,
      mime: body.mime || 'application/pdf',
      base64: body.base64,
      url: body.url,
      notes: body.notes,
      uploaded_at: new Date(),
      uploaded_by: user.id,
    };
    if (!Array.isArray((b as any).reports)) (b as any).reports = [];
    (b as any).reports.push(report);
    await b.save();
    this.bus.emit({ type: 'radiology.report_uploaded', entity_type: 'radiology_booking', entity_id: b.id, actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id, meta: { report_id: report.id, name: report.name } }).catch(() => null);
    return b.toObject();
  }

  async adminListAll(filter: { status?: string; insurance_status?: string; location_type?: string; limit?: number }) {
    const q: any = {};
    if (filter.status) q.state = filter.status;
    if (filter.insurance_status) q.insurance_status = filter.insurance_status;
    if (filter.location_type) q.location_type = filter.location_type;
    return this.bkgModel.find(q, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(Math.min(filter.limit || 200, 500));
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
    if ([RadiologyBookingState.REPORT_PUBLISHED, RadiologyBookingState.CANCELLED, RadiologyBookingState.COMPLETED].includes(b.state)) return b.toObject();
    return await this.engine.apply({
      kind: 'radiology', entity_id: b.id, from_domain: b.state, to_domain: RadiologyBookingState.CANCELLED,
      actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id, reason: 'user_cancelled',
      mutate: async () => {
        b.state_history.push({ from: b.state, to: RadiologyBookingState.CANCELLED, by_user_id: user.id, by_role: user.role, at: new Date() });
        b.state = RadiologyBookingState.CANCELLED;
        await b.save();
        this.events.emit('radiology.booking_state_changed', { booking_id: b.id, patient_id: b.patient_id, state: b.state, tracking_id: b.tracking_id });
        this.events.emit('radiology.booking_cancelled', { booking_id: b.id, patient_id: b.patient_id });
        return b.toObject();
      },
    });
  }

  /** Provider/Admin only — transition booking through lifecycle */
  async transition(id: string, to: RadiologyBookingState, user: any, note?: string) {
    if (!['admin', 'radiology', 'hospital'].includes(user.role)) throw new ForbiddenException('admin/radiology only');
    const b = await this.bkgModel.findOne({ id });
    if (!b) throw new NotFoundException();
    const allowed = RADIOLOGY_BOOKING_TRANSITIONS[b.state] || [];
    if (!allowed.includes(to)) throw new BadRequestException(`invalid transition ${b.state} → ${to}`);
    return await this.engine.apply({
      kind: 'radiology', entity_id: b.id, from_domain: b.state, to_domain: to,
      actor_account_id: user.id, actor_role: user.role, patient_account_id: b.patient_id, reason: note,
      mutate: async () => {
        b.state_history.push({ from: b.state, to, by_user_id: user.id, by_role: user.role, at: new Date(), note });
        b.state = to;
        await b.save();
        this.events.emit('radiology.booking_state_changed', { booking_id: b.id, patient_id: b.patient_id, state: to, tracking_id: b.tracking_id });
        return b.toObject();
      },
    });
  }

  /**
   * Publish a radiology report — creates a LabResult with source='radiology' + type=RADIOLOGY
   * and transitions the booking to REPORT_PUBLISHED.
   */
  async publishReport(booking_id: string, body: any, user: any) {
    if (!['admin', 'radiology', 'hospital', 'doctor'].includes(user.role)) throw new ForbiddenException();
    const b = await this.bkgModel.findOne({ id: booking_id });
    if (!b) throw new NotFoundException('booking');

    const r = await this.resultModel.create({
      booking_id: b.id,
      patient_id: b.patient_id,
      patient_name: b.patient_name,
      service_id: b.items?.[0]?.service_id,
      service_name_ar: body.service_name_ar || b.items?.[0]?.name_ar || '',
      service_name_en: body.service_name_en || b.items?.[0]?.name_en,
      type: LabResultType.RADIOLOGY,
      source: 'radiology',
      findings: body.findings,
      impression: body.impression,
      recommendations: body.recommendations,
      attachments: body.attachments || [],
      notes: body.notes,
      reported_at: new Date(),
      reported_by_id: user.id,
      reported_by_name: user.full_name,
      critical: !!body.critical,
    });

    b.reports = [...(b.reports || []), { result_id: r.id, tracking_id: r.tracking_id, at: new Date() }];
    if (b.state !== RadiologyBookingState.REPORT_PUBLISHED && b.state !== RadiologyBookingState.CANCELLED) {
      b.state_history.push({ from: b.state, to: RadiologyBookingState.REPORT_PUBLISHED, by_user_id: user.id, by_role: user.role, at: new Date() });
      b.state = RadiologyBookingState.REPORT_PUBLISHED;
    }
    await b.save();

    this.events.emit('radiology.report_published', { result_id: r.id, booking_id: b.id, patient_id: b.patient_id, critical: r.critical });
    this.events.emit('radiology.booking_state_changed', { booking_id: b.id, patient_id: b.patient_id, state: b.state, tracking_id: b.tracking_id });
    return r.toObject();
  }

  /** Patient — list radiology reports (source='radiology') */
  async myReports(user: any) {
    return this.resultModel.find({ patient_id: user.id, source: 'radiology' }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(100);
  }
}
