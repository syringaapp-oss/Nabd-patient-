import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Appointment, AppointmentDocument, APPT_STATES, APPT_TRANSITIONS, ApptState, ServiceType } from '../../schemas/appointment.schema';
import { ProviderProfile, ProviderProfileDocument } from '../../schemas/provider-profile.schema';
import { UserRole, ProviderType, ProviderStatus } from '../../common/enums';
import { WorkflowEngineService } from '../workflow-engine/workflow-engine.module';

/**
 * Appointment lifecycle service.
 * - State machine: PENDING → CONFIRMED → CHECKED_IN → IN_PROGRESS → COMPLETED
 * - Auto-confirm on creation (doctors confirm via dashboard, but we mark patient-created
 *   bookings as PENDING and require explicit doctor/admin confirm). For MVP simplicity we
 *   auto-confirm if doctor is verified — that mimics Careem/Uber-style instant booking.
 */
@Injectable()
export class AppointmentsService {
  constructor(
    @InjectModel(Appointment.name) private apptModel: Model<AppointmentDocument>,
    @InjectModel(ProviderProfile.name) private providerModel: Model<ProviderProfileDocument>,
    private events: EventEmitter2,
    private engine: WorkflowEngineService,
  ) {}

  /** ===== Create ===== */
  async create(user: any, body: {
    doctor_id: string;
    service_type: ServiceType;
    slot_start: string; // ISO
    duration_minutes?: number;
    patient_notes?: string;
    symptoms?: string[];
    visit_location?: { lat: number; lng: number; address: string };
    payment_method?: 'cash' | 'card' | 'insurance';
    insurance_provider?: string;
    insurance_member_id?: string;
  }) {
    if (!body?.doctor_id || !body?.service_type || !body?.slot_start) {
      throw new BadRequestException('doctor_id, service_type, slot_start required');
    }
    // Enforce Nabd payment policy: online → card only; home → card/insurance; clinic → all
    const pm = body.payment_method || (body.service_type === 'clinic' ? 'cash' : 'card');
    const svcCtx = body.service_type === 'video' ? 'online_consultation' : body.service_type === 'home' ? 'home_visit' : 'in_clinic';
    const allowed: Record<string, string[]> = {
      online_consultation: ['card'],
      home_visit: ['card', 'insurance'],
      in_clinic: ['cash', 'card', 'insurance'],
    };
    if (!allowed[svcCtx].includes(pm)) {
      throw new BadRequestException(`payment_method_${pm}_not_allowed_for_${svcCtx}`);
    }
    const doctor = await this.providerModel.findOne({ id: body.doctor_id, type: ProviderType.DOCTOR, status: ProviderStatus.ACTIVE });
    if (!doctor) throw new NotFoundException('doctor_not_found');
    if (!doctor.consultation_modes?.includes(body.service_type)) {
      throw new BadRequestException(`doctor does not support service_type=${body.service_type}`);
    }
    const slotStart = new Date(body.slot_start);
    if (isNaN(slotStart.getTime()) || slotStart.getTime() < Date.now() + 5 * 60_000) {
      throw new BadRequestException('slot_start must be in the future');
    }
    const duration = body.duration_minutes || 30;
    const slotEnd = new Date(slotStart.getTime() + duration * 60_000);

    // Home visits don't require an inline location — patient can refine later from /tracking
    if (body.service_type === 'home' && body.visit_location && !body.visit_location?.lat) {
      // Only enforce if a partial location object was passed
      throw new BadRequestException('visit_location.lat required when visit_location is provided');
    }

    // Price snapshot
    const priceMap: Record<ServiceType, number | undefined> = {
      clinic: (doctor as any).price_clinic,
      video: (doctor as any).price_online,
      home: (doctor as any).price_home,
    };
    const price = priceMap[body.service_type];
    if (price === undefined || price === null) {
      throw new BadRequestException(`no price configured for service_type=${body.service_type}`);
    }

    // Insert — unique index will throw on double-booking
    try {
      const appt = await this.apptModel.create({
        patient_id: user.id,
        doctor_id: doctor.id,
        doctor_user_id: doctor.user_id,
        service_type: body.service_type,
        slot_start: slotStart,
        slot_end: slotEnd,
        duration_minutes: duration,
        status: APPT_STATES.PENDING,
        price,
        patient_notes: body.patient_notes,
        symptoms: body.symptoms || [],
        visit_location: body.visit_location,
        payment_method: pm,
        insurance_provider: body.insurance_provider,
        insurance_member_id: body.insurance_member_id,
        state_history: [
          { state: APPT_STATES.PENDING, at: new Date(), by_user_id: user.id, by_role: user.role || UserRole.PATIENT, note: 'created' },
        ],
      });

      // Auto-confirm for MVP (instant booking) — patient sees CONFIRMED immediately.
      await this.engine.announceCreated({ kind: 'consultation', entity_id: appt.id, actor_account_id: user.id, actor_role: 'patient', patient_account_id: user.id, meta: { doctor_id: doctor.id, service_type: body.service_type, slot_start: slotStart, price } });
      await this.transition(appt.id, APPT_STATES.CONFIRMED, { id: 'system', role: 'system' }, 'auto-confirmed');
      const refreshed = await this.apptModel.findOne({ id: appt.id }, { _id: 0, __v: 0 });
      this.events.emit('appointment.created', { id: appt.id, patient_id: user.id, doctor_id: doctor.id });
      this.events.emit('appointment.confirmed', { id: appt.id });
      return refreshed?.toObject();
    } catch (e: any) {
      if (e?.code === 11000) {
        throw new ConflictException('slot_already_booked');
      }
      throw e;
    }
  }

  /** ===== Read ===== */
  async listMine(user: any, status?: ApptState) {
    const q: any = {};
    if (user.role === UserRole.DOCTOR) {
      const profile = await this.providerModel.findOne({ user_id: user.id, type: ProviderType.DOCTOR });
      if (!profile) return [];
      q.doctor_id = profile.id;
    } else {
      q.patient_id = user.id;
    }
    if (status) q.status = status;
    return this.apptModel.find(q, { _id: 0, __v: 0 }).sort({ slot_start: -1 }).limit(200);
  }

  async one(user: any, id: string) {
    const appt = await this.apptModel.findOne({ id }, { _id: 0, __v: 0 });
    if (!appt) throw new NotFoundException();
    // Authorization: patient owner OR doctor owner OR admin.
    if (
      user.role !== UserRole.ADMIN &&
      appt.patient_id !== user.id &&
      appt.doctor_user_id !== user.id
    ) throw new ForbiddenException();
    return appt.toObject();
  }

  /** ===== Transition primitives ===== */
  async transition(id: string, to: ApptState, actor: any, note?: string) {
    const appt = await this.apptModel.findOne({ id });
    if (!appt) throw new NotFoundException();
    const allowed = APPT_TRANSITIONS[appt.status] || [];
    if (!allowed.includes(to)) {
      throw new BadRequestException(`Invalid transition ${appt.status} → ${to}`);
    }
    return await this.engine.apply({
      kind: 'consultation', entity_id: appt.id, from_domain: appt.status, to_domain: to,
      actor_account_id: actor.id, actor_role: actor.role, patient_account_id: appt.patient_id, reason: note,
      mutate: async () => {
        appt.status = to;
        appt.state_history.push({ state: to, at: new Date(), by_user_id: actor.id, by_role: actor.role, note });
        if (to === APPT_STATES.CONFIRMED) appt.confirmed_at = new Date();
        if (to === APPT_STATES.COMPLETED) appt.completed_at = new Date();
        await appt.save();
        this.events.emit(`appointment.${to.toLowerCase()}`, { id, actor: actor.id });
        return appt.toObject();
      },
    });
  }

  // High-level commands

  async cancel(id: string, user: any, reason?: string) {
    const appt = await this.apptModel.findOne({ id });
    if (!appt) throw new NotFoundException();
    if (
      user.role !== UserRole.ADMIN &&
      appt.patient_id !== user.id &&
      appt.doctor_user_id !== user.id
    ) throw new ForbiddenException();
    appt.cancellation_reason = reason || '';
    await appt.save();
    return this.transition(id, APPT_STATES.CANCELLED, user, reason);
  }

  async confirm(id: string, user: any) {
    // doctor or admin
    return this.transition(id, APPT_STATES.CONFIRMED, user, 'doctor-confirmed');
  }

  async checkIn(id: string, user: any) {
    return this.transition(id, APPT_STATES.CHECKED_IN, user);
  }

  async start(id: string, user: any) {
    return this.transition(id, APPT_STATES.IN_PROGRESS, user);
  }

  async complete(id: string, user: any) {
    return this.transition(id, APPT_STATES.COMPLETED, user);
  }

  async reschedule(id: string, user: any, body: { slot_start: string }) {
    const appt = await this.apptModel.findOne({ id });
    if (!appt) throw new NotFoundException();
    if (user.role !== UserRole.ADMIN && appt.patient_id !== user.id && appt.doctor_user_id !== user.id) {
      throw new ForbiddenException();
    }
    const newStart = new Date(body.slot_start);
    if (isNaN(newStart.getTime()) || newStart.getTime() < Date.now() + 5 * 60_000) {
      throw new BadRequestException('slot_start must be in the future');
    }
    // Mark current as RESCHEDULED, create a new appointment with same fields/new slot
    appt.status = APPT_STATES.RESCHEDULED;
    appt.state_history.push({ state: APPT_STATES.RESCHEDULED, at: new Date(), by_user_id: user.id, by_role: user.role, note: 'rescheduled' });
    await appt.save();

    const fresh = await this.apptModel.create({
      patient_id: appt.patient_id,
      doctor_id: appt.doctor_id,
      doctor_user_id: appt.doctor_user_id,
      service_type: appt.service_type,
      slot_start: newStart,
      slot_end: new Date(newStart.getTime() + appt.duration_minutes * 60_000),
      duration_minutes: appt.duration_minutes,
      status: APPT_STATES.CONFIRMED,
      price: appt.price,
      rescheduled_from_id: appt.id,
      state_history: [{ state: APPT_STATES.CONFIRMED, at: new Date(), by_user_id: user.id, by_role: user.role, note: 'rescheduled-from-' + appt.id }],
    });
    return fresh.toObject();
  }
}
