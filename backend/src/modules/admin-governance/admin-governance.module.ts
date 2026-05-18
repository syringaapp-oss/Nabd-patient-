import { Module, Controller, Get, Post, Param, Query, Body, UseGuards, Injectable } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtAuthGuard, Roles } from '../../common/auth.guard';
import { UserRole, OrderState } from '../../common/enums';
import { Order, OrderDocument, OrderSchema } from '../../schemas/order.schema';
import { LabBookingSchema, LabBooking, LabBookingState } from '../../schemas/lab.schema';
import { RadiologyBookingSchema, RadiologyBooking, RadiologyBookingState } from '../../schemas/radiology.schema';
import { User, UserDocument, UserSchema } from '../../schemas/user.schema';
import { ProviderProfile, ProviderProfileSchema } from '../../schemas/provider-profile.schema';
import { SystemEvent, SystemEventSchema } from '../events/system-event.schema';

/**
 * Admin Governance "God Mode" — read-mostly endpoints for full visibility:
 *  - Provider performance scoring
 *  - Patient 360 profile
 *  - Entity-level audit trace
 *  - Global system health summary
 */
@Injectable()
export class AdminGovernanceService {
  constructor(
    @InjectModel('Order') private orders: Model<OrderDocument>,
    @InjectModel('LabBooking') private labs: Model<LabBooking>,
    @InjectModel('RadiologyBooking') private rads: Model<RadiologyBooking>,
    @InjectModel('User') private users: Model<UserDocument>,
    @InjectModel('ProviderProfile') private providers: Model<any>,
    @InjectModel('SystemEvent') private events: Model<any>,
  ) {}

  /** Aggregated provider performance scoring. */
  async providersPerformance(filter: { type?: string; limit?: number } = {}) {
    const q: any = { status: { $ne: 'suspended' } };
    if (filter.type) q.type = filter.type;
    const profiles = await this.providers.find(q, { _id: 0, __v: 0, license_documents: 0 }).limit(Math.min(filter.limit || 100, 200)).lean();
    const out: any[] = [];
    for (const p of profiles) {
      // Aggregate over last 60 days
      const since = new Date(Date.now() - 60 * 86400000);
      const baseFilter: any = {
        createdAt: { $gte: since },
      };
      let total = 0, accepted = 0, completed = 0, cancelled = 0, delayed = 0, sum_response_min = 0, response_count = 0;
      if (p.type === 'pharmacy') {
        const userId = p.user_id;
        const orders: any[] = await this.orders.find({ ...baseFilter, pharmacy_id: userId }, { state: 1, state_history: 1, createdAt: 1 }).lean();
        total = orders.length;
        for (const o of orders) {
          if (o.state === OrderState.DELIVERED) completed++;
          if (o.state === OrderState.CANCELLED) cancelled++;
          const accepted_event = (o.state_history || []).find((s: any) => String(s.to).toUpperCase().includes('ACCEPT'));
          if (accepted_event) {
            accepted++;
            const ms = new Date(accepted_event.at).getTime() - new Date(o.createdAt as any).getTime();
            sum_response_min += ms / 60000; response_count++;
          }
        }
      } else if (p.type === 'lab' || p.type === 'radiology') {
        const Model: any = p.type === 'lab' ? this.labs : this.rads;
        const bookings: any[] = await Model.find({ ...baseFilter, provider_account_id: p.user_id }, { state: 1, state_history: 1, scheduled_at: 1, createdAt: 1 }).lean();
        total = bookings.length;
        for (const b of bookings) {
          if (b.state === LabBookingState.REPORTED || b.state === RadiologyBookingState.REPORT_PUBLISHED) completed++;
          if (b.state === LabBookingState.CANCELLED || b.state === RadiologyBookingState.CANCELLED) cancelled++;
          const confirmed = (b.state_history || []).find((s: any) => s.to === LabBookingState.CONFIRMED || s.to === RadiologyBookingState.CONFIRMED);
          if (confirmed) {
            accepted++;
            const ms = new Date(confirmed.at).getTime() - new Date(b.createdAt as any).getTime();
            sum_response_min += ms / 60000; response_count++;
          }
          // Delayed = completed but after scheduled_at + 60min
          if (b.scheduled_at) {
            const lastComplete = (b.state_history || []).slice().reverse().find((s: any) => ['REPORTED', 'REPORT_PUBLISHED', 'COMPLETED'].includes(s.to));
            if (lastComplete && new Date(lastComplete.at).getTime() > new Date(b.scheduled_at).getTime() + 60 * 60000) delayed++;
          }
        }
      }
      const acceptance_rate = total > 0 ? Math.round((accepted / total) * 100) : 0;
      const completion_rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const cancellation_rate = total > 0 ? Math.round((cancelled / total) * 100) : 0;
      const delay_rate = total > 0 ? Math.round((delayed / total) * 100) : 0;
      const avg_response_min = response_count > 0 ? Math.round(sum_response_min / response_count) : 0;
      // Composite score: completion 50%, acceptance 20%, response speed 20%, low delay 10%
      const score = Math.round(completion_rate * 0.5 + acceptance_rate * 0.2 + Math.max(0, 100 - avg_response_min) * 0.2 + Math.max(0, 100 - delay_rate * 5) * 0.1);
      out.push({
        provider_id: p.id, user_id: p.user_id, name_ar: p.name_ar, type: p.type, city: p.city,
        rating: p.rating || 0, total_60d: total, accepted, completed, cancelled, delayed,
        acceptance_rate, completion_rate, cancellation_rate, delay_rate, avg_response_min, score,
      });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  /** Patient 360 view. */
  async patientProfile(patient_id: string) {
    const user = await this.users.findOne({ id: patient_id }, { password_hash: 0, _id: 0, __v: 0 }).lean();
    if (!user) return { error: 'not_found' };
    const since = new Date(Date.now() - 365 * 86400000);
    const [orders, labs, rads, recentEvents] = await Promise.all([
      this.orders.find({ patient_id, createdAt: { $gte: since } }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(200).lean(),
      this.labs.find({ patient_id, createdAt: { $gte: since } }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(100).lean(),
      this.rads.find({ patient_id, createdAt: { $gte: since } }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(100).lean(),
      this.events.find({ actor_account_id: patient_id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    const activeOrders = orders.filter(o => ![OrderState.DELIVERED, OrderState.CANCELLED].includes(o.state));
    const activeLabs = labs.filter(b => ![LabBookingState.REPORTED, LabBookingState.CANCELLED].includes(b.state));
    const activeRads = rads.filter(b => ![RadiologyBookingState.REPORT_PUBLISHED, RadiologyBookingState.CANCELLED].includes(b.state));
    const ins_usage = {
      orders_using_insurance: orders.filter(o => (o as any).payment_method === 'insurance').length,
      labs_using_insurance: labs.filter(b => b.payment_method === 'insurance').length,
      rads_using_insurance: rads.filter(b => b.payment_method === 'insurance').length,
      insurance_providers: Array.from(new Set([
        ...labs.map(b => b.insurance_provider).filter(Boolean),
        ...rads.map(b => b.insurance_provider).filter(Boolean),
      ])),
    };
    return {
      user, summary: {
        total_orders: orders.length, active_orders: activeOrders.length,
        total_labs: labs.length, active_labs: activeLabs.length,
        total_rads: rads.length, active_rads: activeRads.length,
        spend_estimate: orders.reduce((s, o) => s + ((o as any).total || 0), 0) + labs.reduce((s, b) => s + (b.total || 0), 0) + rads.reduce((s, b) => s + (b.total || 0), 0),
      }, insurance_usage: ins_usage,
      active: { orders: activeOrders.slice(0, 10), labs: activeLabs.slice(0, 10), rads: activeRads.slice(0, 10) },
      history: { orders: orders.slice(0, 50), labs: labs.slice(0, 30), rads: rads.slice(0, 30) },
      recent_events: recentEvents,
    };
  }

  /** Full trace for any entity (events + state_history). */
  async entityTrace(entity_type: string, entity_id: string) {
    const events = await this.events.find({ entity_type, entity_id }, { _id: 0, __v: 0 }).sort({ createdAt: 1 }).lean();
    let entity: any = null;
    let state_history: any[] = [];
    if (entity_type === 'order' || entity_type === 'pharmacy_order') {
      entity = await this.orders.findOne({ id: entity_id }, { _id: 0, __v: 0 }).lean();
      state_history = entity?.state_history || [];
    } else if (entity_type === 'lab_booking') {
      entity = await this.labs.findOne({ id: entity_id }, { _id: 0, __v: 0 }).lean();
      state_history = entity?.state_history || [];
    } else if (entity_type === 'radiology_booking') {
      entity = await this.rads.findOne({ id: entity_id }, { _id: 0, __v: 0 }).lean();
      state_history = entity?.state_history || [];
    }
    return { entity, events, state_history };
  }

  /** Global ops summary used by /admin index. */
  async globalSummary() {
    const [
      ordersTotal, ordersActive,
      labsTotal, labsActive,
      radsTotal, radsActive,
      providersTotal, providersActive,
      patientsTotal,
      eventsLast24h,
    ] = await Promise.all([
      this.orders.estimatedDocumentCount(),
      this.orders.countDocuments({ state: { $nin: [OrderState.DELIVERED, OrderState.CANCELLED] } }),
      this.labs.estimatedDocumentCount(),
      this.labs.countDocuments({ state: { $nin: [LabBookingState.REPORTED, LabBookingState.CANCELLED] } }),
      this.rads.estimatedDocumentCount(),
      this.rads.countDocuments({ state: { $nin: [RadiologyBookingState.REPORT_PUBLISHED, RadiologyBookingState.CANCELLED] } }),
      this.providers.estimatedDocumentCount(),
      this.providers.countDocuments({ status: 'active' }),
      this.users.countDocuments({ role: 'patient' }),
      this.events.countDocuments({ createdAt: { $gte: new Date(Date.now() - 86400000) } }),
    ]);
    return {
      orders: { total: ordersTotal, active: ordersActive },
      labs: { total: labsTotal, active: labsActive },
      radiology: { total: radsTotal, active: radsActive },
      providers: { total: providersTotal, active: providersActive },
      patients: { total: patientsTotal },
      events_last_24h: eventsLast24h,
      generated_at: new Date(),
    };
  }
}

@Controller('admin/governance')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.ADMIN)
export class AdminGovernanceController {
  constructor(private svc: AdminGovernanceService) {}
  @Get('summary') summary() { return this.svc.globalSummary(); }
  @Get('providers-performance') perf(@Query() q: any) { return this.svc.providersPerformance({ type: q.type, limit: q.limit ? Number(q.limit) : undefined }); }
  @Get('patient/:id') patient(@Param('id') id: string) { return this.svc.patientProfile(id); }
  @Get('trace/:entity_type/:entity_id') trace(@Param('entity_type') et: string, @Param('entity_id') ei: string) { return this.svc.entityTrace(et, ei); }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'Order', schema: OrderSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
    { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
    { name: 'User', schema: UserSchema },
    { name: 'ProviderProfile', schema: ProviderProfileSchema },
    { name: 'SystemEvent', schema: SystemEventSchema },
  ])],
  controllers: [AdminGovernanceController],
  providers: [AdminGovernanceService],
  exports: [AdminGovernanceService],
})
export class AdminGovernanceModule {}
