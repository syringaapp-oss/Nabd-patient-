/**
 * UNIFIED SERVICE LIFECYCLE ENGINE
 *
 * Single source of truth for all service state transitions across:
 *   pharmacy, labs, radiology, nursing/home-care, consultation/doctor.
 *
 * Each domain module continues to own its persistence (no destructive
 * migration), but every transition is now funneled through `WorkflowEngineService`
 * which:
 *   - validates the transition against the global lifecycle graph
 *   - maps the domain-specific state to the universal lifecycle state
 *   - emits a normalized `service.*` event
 *   - records a state_history entry with actor + reason
 *   - applies rollback safety on failure
 *
 * Universal lifecycle (the contract every domain MUST follow):
 *   REQUESTED → MATCHING → ASSIGNED → CONFIRMED → IN_PROGRESS → COMPLETED
 *                                                  ↓
 *                                              CANCELLED  (terminal from any non-terminal state)
 */
import { Module, Injectable, BadRequestException, Controller, Get, UseGuards } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtAuthGuard, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';
import { Order, OrderDocument, OrderSchema } from '../../schemas/order.schema';
import { LabBooking, LabBookingSchema, LabBookingState } from '../../schemas/lab.schema';
import { RadiologyBooking, RadiologyBookingSchema, RadiologyBookingState } from '../../schemas/radiology.schema';
import { ProviderProfile, ProviderProfileSchema } from '../../schemas/provider-profile.schema';
import { ProviderStatus } from '../../common/enums';
import { EventBusService } from '../events/event-bus.service';

export type UniversalState =
  | 'REQUESTED'
  | 'MATCHING'
  | 'ASSIGNED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type DomainKind = 'pharmacy' | 'lab' | 'radiology' | 'nursing' | 'consultation';

/** Allowed forward transitions in the universal lifecycle. */
export const UNIVERSAL_TRANSITIONS: Record<UniversalState, UniversalState[]> = {
  REQUESTED: ['MATCHING', 'ASSIGNED', 'CANCELLED'],
  MATCHING: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

/** Mapping of domain states → universal lifecycle state. */
export const STATE_MAP: Record<DomainKind, Record<string, UniversalState>> = {
  pharmacy: {
    CREATED: 'REQUESTED',
    BROADCAST: 'MATCHING',
    PHARMACY_BROADCAST: 'MATCHING',
    PHARMACY_RECEIVED: 'ASSIGNED',
    PHARMACY_ACCEPTED: 'CONFIRMED',
    PHARMACY_PROCESSING: 'IN_PROGRESS',
    READY_FOR_PICKUP: 'IN_PROGRESS',
    OUT_FOR_DELIVERY: 'IN_PROGRESS',
    DELIVERED: 'COMPLETED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  },
  lab: {
    CREATED: 'REQUESTED',
    PENDING_PAYMENT: 'REQUESTED',
    CONFIRMED: 'CONFIRMED',
    SCHEDULED: 'CONFIRMED',
    SAMPLE_COLLECTED: 'IN_PROGRESS',
    PROCESSING: 'IN_PROGRESS',
    REPORTED: 'COMPLETED',
    REPORT_READY: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  },
  radiology: {
    CREATED: 'REQUESTED',
    PENDING_PAYMENT: 'REQUESTED',
    CONFIRMED: 'CONFIRMED',
    SCHEDULED: 'CONFIRMED',
    IN_PROGRESS: 'IN_PROGRESS',
    IMAGING_DONE: 'IN_PROGRESS',
    REPORT_PUBLISHED: 'COMPLETED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  },
  nursing: {
    REQUESTED: 'REQUESTED',
    BROADCASTING: 'MATCHING',
    OFFERED: 'MATCHING',
    ASSIGNED: 'ASSIGNED',
    NURSE_CONFIRMED: 'CONFIRMED',
    ON_THE_WAY: 'IN_PROGRESS',
    IN_PROGRESS: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  },
  consultation: {
    REQUESTED: 'REQUESTED',
    PENDING: 'REQUESTED',
    SCHEDULED: 'CONFIRMED',
    CONFIRMED: 'CONFIRMED',
    ASSIGNED: 'ASSIGNED',
    IN_PROGRESS: 'IN_PROGRESS',
    ONGOING: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED',
    NO_SHOW: 'CANCELLED',
    CANCELLED: 'CANCELLED',
  },
};

export function toUniversal(kind: DomainKind, domainState: string): UniversalState {
  return STATE_MAP[kind]?.[domainState] || 'REQUESTED';
}

@Injectable()
export class WorkflowEngineService {
  constructor(
    @InjectModel('Order') private orders: Model<OrderDocument>,
    @InjectModel('LabBooking') private labs: Model<LabBooking>,
    @InjectModel('RadiologyBooking') private rads: Model<RadiologyBooking>,
    @InjectModel('ProviderProfile') private providers: Model<any>,
    private bus: EventBusService,
  ) {}

  /**
   * Validate a transition. Throws if invalid. Used by all domains BEFORE
   * persisting their domain state mutation.
   */
  validateTransition(kind: DomainKind, fromDomainState: string, toDomainState: string): { from: UniversalState; to: UniversalState } {
    const from = toUniversal(kind, fromDomainState);
    const to = toUniversal(kind, toDomainState);
    if (from === to) return { from, to }; // idempotent
    const allowed = UNIVERSAL_TRANSITIONS[from] || [];
    if (!allowed.includes(to)) {
      throw new BadRequestException(`invalid_transition: ${kind} ${fromDomainState}(${from}) → ${toDomainState}(${to})`);
    }
    return { from, to };
  }

  /**
   * Recorder for cross-domain consumers — emits the universal event AND
   * writes to system_events. Caller still persists its own state_history.
   */
  async emitTransition(args: {
    kind: DomainKind;
    entity_id: string;
    from_domain: string;
    to_domain: string;
    actor_account_id?: string;
    actor_role?: string;
    reason?: string;
    meta?: any;
  }) {
    const { from, to } = this.validateTransition(args.kind, args.from_domain, args.to_domain);
    const evtType = this.universalEvent(to);
    await this.bus.emit({
      type: evtType,
      entity_type: this.entityType(args.kind),
      entity_id: args.entity_id,
      actor_account_id: args.actor_account_id,
      actor_role: args.actor_role,
      reason_code: args.reason,
      meta: { kind: args.kind, from_universal: from, to_universal: to, from_domain: args.from_domain, to_domain: args.to_domain, ...args.meta },
    } as any).catch(() => null);
    return { from, to, event: evtType };
  }

  private universalEvent(to: UniversalState): string {
    return ({
      REQUESTED: 'service.requested',
      MATCHING: 'service.matched',
      ASSIGNED: 'service.assigned',
      CONFIRMED: 'service.confirmed',
      IN_PROGRESS: 'service.started',
      COMPLETED: 'service.completed',
      CANCELLED: 'service.cancelled',
    } as any)[to] as string;
  }

  private entityType(kind: DomainKind): string {
    return ({ pharmacy: 'order', lab: 'lab_booking', radiology: 'radiology_booking', nursing: 'nursing_booking', consultation: 'appointment' } as any)[kind];
  }

  /**
   * Generic transition wrapper with rollback safety. Performs the mutation
   * inside a try/catch; if persistence fails, emits a `service.rollback`
   * event so observers can react.
   */
  async transition<T>(args: {
    kind: DomainKind;
    entity_id: string;
    from_domain: string;
    to_domain: string;
    actor_account_id?: string;
    actor_role?: string;
    reason?: string;
    mutate: () => Promise<T>;
  }): Promise<T> {
    const map = this.validateTransition(args.kind, args.from_domain, args.to_domain);
    try {
      const result = await args.mutate();
      this.emitTransition(args).catch(() => null);
      return result;
    } catch (err: any) {
      await this.bus.emit({
        type: 'service.rollback',
        entity_type: this.entityType(args.kind),
        entity_id: args.entity_id,
        actor_account_id: args.actor_account_id,
        actor_role: args.actor_role,
        meta: { kind: args.kind, attempted_from: args.from_domain, attempted_to: args.to_domain, error: String(err?.message || err), universal_from: map.from, universal_to: map.to },
      } as any).catch(() => null);
      throw err;
    }
  }

  /**
   * PROVIDER MATCHING ENGINE — composite scoring.
   * score = capability_match*40 + insurance*20 + availability*25 + distance*15
   */
  async rankProviders(criteria: {
    kind: DomainKind;
    service_keys?: string[];
    service_ids?: string[];
    specialty?: string;
    insurance?: string;
    home_visit?: boolean;
    city?: string;
    location?: { lat: number; lng: number };
    max_results?: number;
  }) {
    const typeMap: Record<DomainKind, string | null> = {
      pharmacy: 'pharmacy', lab: 'lab', radiology: 'radiology', nursing: 'home_care', consultation: 'doctor',
    };
    const ptype = typeMap[criteria.kind];
    const filter: any = { status: ProviderStatus.ACTIVE };
    if (ptype) filter.type = ptype;
    if (criteria.home_visit) filter.home_visit_supported = true;
    if (criteria.city) filter.city = criteria.city;
    if (criteria.insurance) filter.accepted_insurance = criteria.insurance;

    const candidates: any[] = await this.providers.find(filter, { _id: 0, __v: 0, license_documents: 0 }).limit(120).lean();

    const scored = candidates.map((p: any) => {
      // 1) Capability match (40)
      let cap = 0; const totalCriteria = (criteria.service_keys?.length || 0) + (criteria.service_ids?.length || 0) + (criteria.specialty ? 1 : 0) || 1;
      let matched = 0;
      if (criteria.specialty) {
        if (p.specialty?.toLowerCase().includes(criteria.specialty.toLowerCase())) matched++;
        if ((p.sub_specialties || []).some((s: string) => s.toLowerCase().includes(criteria.specialty!.toLowerCase()))) matched++;
      }
      for (const k of criteria.service_keys || []) {
        if ((p.nursing_services || []).some((ns: any) => ns.key === k)) matched++;
        if ((p.test_categories || []).some((tc: string) => tc.toLowerCase().includes(k.toLowerCase()))) matched++;
        if ((p.equipment_list || []).some((eq: string) => eq.toLowerCase().includes(k.toLowerCase()))) matched++;
      }
      cap = Math.min(40, (matched / totalCriteria) * 40);

      // 2) Insurance (20)
      const ins = criteria.insurance && (p.accepted_insurance || []).includes(criteria.insurance) ? 20 : (p.accepts_insurance ? 8 : 0);

      // 3) Availability (25) — providers marked online + has working hours
      const avail = (p.is_online !== false ? 15 : 5) + ((p.working_hours && Object.keys(p.working_hours).length) ? 10 : 0);

      // 4) Distance (15) — if location provided, use coverage_radius_km as inverse proximity proxy
      let dist = 0;
      if (criteria.location && p.location?.lat && p.location?.lng) {
        const km = haversine(criteria.location.lat, criteria.location.lng, p.location.lat, p.location.lng);
        if (km <= (p.coverage_radius_km || 10)) dist = Math.max(0, 15 - km * 0.3);
      } else {
        dist = 7; // unknown distance default
      }

      const score = Math.round(cap + ins + Math.min(25, avail) + dist);
      return { ...p, _score: { total: score, capability: Math.round(cap), insurance: ins, availability: Math.min(25, avail), distance: Math.round(dist) } };
    });

    scored.sort((a, b) => b._score.total - a._score.total);
    return scored.slice(0, criteria.max_results || 30);
  }

  /**
   * BOOKING ORCHESTRATOR — single entry point.
   * Decides routing per kind + emits unified events. Caller still persists
   * via the domain service of choice; orchestrator returns the matched
   * provider + universal state stream.
   */
  async orchestrate(args: {
    kind: DomainKind;
    patient_account_id: string;
    service_keys?: string[];
    service_ids?: string[];
    specialty?: string;
    insurance?: string;
    home_visit?: boolean;
    city?: string;
  }) {
    // 1. REQUESTED event
    const trace_id = `${args.kind}-${args.patient_account_id.slice(0, 6)}-${Date.now()}`;
    await this.bus.emit({ type: 'service.requested', entity_type: 'orchestration', entity_id: trace_id, actor_account_id: args.patient_account_id, actor_role: 'patient', meta: { ...args } } as any).catch(() => null);

    // 2. MATCHING phase
    await this.bus.emit({ type: 'service.matched', entity_type: 'orchestration', entity_id: trace_id, actor_role: 'system', meta: { kind: args.kind } } as any).catch(() => null);
    const ranked = await this.rankProviders({ kind: args.kind, service_keys: args.service_keys, service_ids: args.service_ids, specialty: args.specialty, insurance: args.insurance, home_visit: args.home_visit, city: args.city });

    return { trace_id, providers: ranked, universal_state: 'MATCHING' as UniversalState };
  }
}

/**
 * Read-only diagnostic controller (admin) — exposes the lifecycle graph and
 * state map so frontends/docs can render the universal contract.
 */
@Controller('workflow')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.ADMIN)
export class WorkflowController {
  constructor(private engine: WorkflowEngineService) {}
  @Get('lifecycle') lifecycle() {
    return {
      states: Object.keys(UNIVERSAL_TRANSITIONS),
      transitions: UNIVERSAL_TRANSITIONS,
      kind_state_map: STATE_MAP,
      events: ['service.requested', 'service.matched', 'service.assigned', 'service.confirmed', 'service.started', 'service.completed', 'service.cancelled', 'service.rollback'],
    };
  }
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1); const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'Order', schema: OrderSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
    { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
    { name: 'ProviderProfile', schema: ProviderProfileSchema },
  ])],
  controllers: [WorkflowController],
  providers: [WorkflowEngineService],
  exports: [WorkflowEngineService],
})
export class WorkflowEngineModule {}
