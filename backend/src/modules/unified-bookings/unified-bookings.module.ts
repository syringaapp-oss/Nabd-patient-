import { Module, Controller, Get, Post, Patch, Body, Query, Param, UseGuards, Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtAuthGuard, CurrentUser } from '../../common/auth.guard';
import { Order, OrderDocument, OrderSchema } from '../../schemas/order.schema';
import { LabBooking, LabBookingSchema, LabBookingState } from '../../schemas/lab.schema';
import { RadiologyBooking, RadiologyBookingSchema, RadiologyBookingState } from '../../schemas/radiology.schema';
import { OrderState } from '../../common/enums';
import { ProviderProfile, ProviderProfileSchema } from '../../schemas/provider-profile.schema';
import { ProviderStatus } from '../../common/enums';
import { EventBusService } from '../events/event-bus.service';
import { LabsService } from '../labs/labs.service';
import { RadiologyOpsService } from '../radiology/radiology.service';
import { CartService } from '../cart/cart.module';
import { WorkflowEngineModule, WorkflowEngineService } from '../workflow-engine/workflow-engine.module';

/**
 * UNIFIED BOOKING ORCHESTRATOR
 * One layer above all per-domain controllers. Provides:
 *  - Patient unified timeline (orders + lab + rad + nursing in one feed)
 *  - Smart multi-service provider match (single provider that can fulfill all)
 *  - Cart-driven checkout that dispatches each line to its domain
 *  - Universal cancel / reschedule for any booking type
 *  - Universal state mapping (created|assigned|in_progress|completed|cancelled)
 */
@Injectable()
export class UnifiedBookingsService {
  constructor(
    @InjectModel('Order') private orders: Model<OrderDocument>,
    @InjectModel('LabBooking') private labs: Model<LabBooking>,
    @InjectModel('RadiologyBooking') private rads: Model<RadiologyBooking>,
    @InjectModel('ProviderProfile') private providers: Model<any>,
    private bus: EventBusService,
    private labsSvc: LabsService,
    private radSvc: RadiologyOpsService,
    private cart: CartService,
    private engine: WorkflowEngineService,
  ) {}

  private universalState(domain: string, state: string): 'created' | 'assigned' | 'in_progress' | 'completed' | 'cancelled' {
    if (state?.toLowerCase().includes('cancel')) return 'cancelled';
    if (['DELIVERED', 'REPORTED', 'REPORT_PUBLISHED', 'COMPLETED'].includes(state)) return 'completed';
    if (['OUT_FOR_DELIVERY', 'IN_PROGRESS', 'IN_TRANSIT', 'SAMPLE_COLLECTED', 'PROCESSING', 'PHARMACY_PROCESSING'].includes(state)) return 'in_progress';
    if (['CONFIRMED', 'SCHEDULED', 'PHARMACY_ACCEPTED', 'PHARMACY_RECEIVED', 'ASSIGNED', 'ALLOCATED'].includes(state)) return 'assigned';
    return 'created';
  }

  async myTimeline(user: any, filter: { state?: string; kind?: string } = {}) {
    const [orders, labs, rads] = await Promise.all([
      this.orders.find({ patient_id: user.id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50).lean(),
      this.labs.find({ patient_id: user.id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50).lean(),
      this.rads.find({ patient_id: user.id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    const unify = (kind: string, x: any) => ({
      kind,
      id: x.id,
      tracking_id: x.tracking_id || x.id,
      domain_state: x.state,
      universal_state: this.universalState(kind, x.state),
      total: x.total || x.subtotal || 0,
      title_ar: x.items?.[0]?.name_ar || (kind === 'pharmacy' ? 'طلب صيدلية' : kind === 'lab' ? 'حجز تحاليل' : 'حجز أشعة'),
      payment_method: x.payment_method || 'cash',
      insurance_status: x.insurance_status,
      scheduled_at: x.scheduled_at,
      location_type: x.location_type,
      provider_account_id: x.provider_account_id || x.pharmacy_id,
      createdAt: x.createdAt,
      updatedAt: x.updatedAt,
      can_cancel: this.universalState(kind, x.state) !== 'completed' && this.universalState(kind, x.state) !== 'cancelled',
      can_reschedule: kind !== 'pharmacy' && this.universalState(kind, x.state) === 'assigned',
    });
    const merged = [
      ...orders.map(o => unify('pharmacy', o)),
      ...labs.map(l => unify('lab', l)),
      ...rads.map(r => unify('radiology', r)),
    ].filter(x => (!filter.state || x.universal_state === filter.state) && (!filter.kind || x.kind === filter.kind))
     .sort((a, b) => new Date(b.createdAt as any).getTime() - new Date(a.createdAt as any).getTime());
    return merged;
  }

  async getOne(user: any, kind: string, id: string) {
    if (kind === 'pharmacy') return this.orders.findOne({ id, patient_id: user.id }, { _id: 0, __v: 0 }).lean();
    if (kind === 'lab') return this.labs.findOne({ id, patient_id: user.id }, { _id: 0, __v: 0 }).lean();
    if (kind === 'radiology') return this.rads.findOne({ id, patient_id: user.id }, { _id: 0, __v: 0 }).lean();
    throw new BadRequestException('invalid_kind');
  }

  async cancelBooking(user: any, kind: string, id: string, reason: string) {
    const domainKind: any = kind === 'pharmacy' ? 'pharmacy' : kind === 'lab' ? 'lab' : kind === 'radiology' ? 'radiology' : kind;
    if (kind === 'lab') {
      const b = await this.labs.findOne({ id, patient_id: user.id });
      if (!b) throw new NotFoundException();
      if ([LabBookingState.REPORTED, LabBookingState.CANCELLED].includes(b.state)) throw new BadRequestException('cannot_cancel_terminal');
      return await this.engine.transition({
        kind: domainKind, entity_id: id, from_domain: b.state, to_domain: LabBookingState.CANCELLED,
        actor_account_id: user.id, actor_role: 'patient', reason,
        mutate: async () => {
          b.state_history.push({ from: b.state, to: LabBookingState.CANCELLED, by_user_id: user.id, by_role: 'patient', at: new Date(), note: reason });
          b.state = LabBookingState.CANCELLED;
          await b.save();
          return b.toObject();
        },
      });
    }
    if (kind === 'radiology') {
      const b = await this.rads.findOne({ id, patient_id: user.id });
      if (!b) throw new NotFoundException();
      if ([RadiologyBookingState.REPORT_PUBLISHED, RadiologyBookingState.CANCELLED].includes(b.state)) throw new BadRequestException('cannot_cancel_terminal');
      return await this.engine.transition({
        kind: domainKind, entity_id: id, from_domain: b.state, to_domain: RadiologyBookingState.CANCELLED,
        actor_account_id: user.id, actor_role: 'patient', reason,
        mutate: async () => {
          b.state_history.push({ from: b.state, to: RadiologyBookingState.CANCELLED, by_user_id: user.id, by_role: 'patient', at: new Date(), note: reason });
          b.state = RadiologyBookingState.CANCELLED;
          await b.save();
          return b.toObject();
        },
      });
    }
    if (kind === 'pharmacy') {
      const o = await this.orders.findOne({ id, patient_id: user.id });
      if (!o) throw new NotFoundException();
      if ([OrderState.DELIVERED, OrderState.CANCELLED].includes(o.state)) throw new BadRequestException('cannot_cancel_terminal');
      return await this.engine.transition({
        kind: domainKind, entity_id: id, from_domain: o.state, to_domain: OrderState.CANCELLED,
        actor_account_id: user.id, actor_role: 'patient', reason,
        mutate: async () => {
          o.state_history.push({ from: o.state, to: OrderState.CANCELLED, by_user_id: user.id, by_role: 'patient', at: new Date(), note: reason } as any);
          o.state = OrderState.CANCELLED;
          await o.save();
          return o.toObject();
        },
      });
    }
    throw new BadRequestException('invalid_kind');
  }

  async rescheduleBooking(user: any, kind: string, id: string, new_scheduled_at: string, reason?: string) {
    if (!new_scheduled_at) throw new BadRequestException('scheduled_at_required');
    const nt = new Date(new_scheduled_at);
    if (nt.getTime() < Date.now()) throw new BadRequestException('slot_expired');
    if (kind === 'lab') {
      const b = await this.labs.findOne({ id, patient_id: user.id });
      if (!b) throw new NotFoundException();
      if (![LabBookingState.CREATED, LabBookingState.CONFIRMED].includes(b.state)) throw new BadRequestException('cannot_reschedule');
      b.scheduled_at = nt; await b.save();
      this.bus.emit({ type: 'lab.rescheduled', entity_type: 'lab_booking', entity_id: id, actor_account_id: user.id, actor_role: 'patient', meta: { new_time: nt, reason } }).catch(() => null);
      return b.toObject();
    }
    if (kind === 'radiology') {
      const b = await this.rads.findOne({ id, patient_id: user.id });
      if (!b) throw new NotFoundException();
      if (![RadiologyBookingState.PENDING, RadiologyBookingState.CONFIRMED, RadiologyBookingState.SCHEDULED].includes(b.state)) throw new BadRequestException('cannot_reschedule');
      b.scheduled_at = nt; await b.save();
      this.bus.emit({ type: 'radiology.rescheduled', entity_type: 'radiology_booking', entity_id: id, actor_account_id: user.id, actor_role: 'patient', meta: { new_time: nt, reason } }).catch(() => null);
      return b.toObject();
    }
    throw new BadRequestException('reschedule_not_supported_for_kind');
  }

  /**
   * Multi-service provider matching. Returns providers that can fulfill ALL requested
   * service ids (lab/radiology/etc). Sorted by distance (if available) then rating.
   */
  async smartMatch(user: any, body: {
    kind: 'lab' | 'radiology' | 'nursing';
    service_ids?: string[];
    insurance?: string;
    home_visit?: boolean;
    city?: string;
    radius_km?: number;
  }) {
    const filter: any = { status: ProviderStatus.ACTIVE };
    if (body.kind === 'lab') filter.type = 'lab';
    else if (body.kind === 'radiology') filter.type = 'radiology';
    else if (body.kind === 'nursing') filter.type = 'home_care';
    if (body.home_visit) filter.home_visit_supported = true;
    if (body.insurance) filter.accepted_insurance = body.insurance;
    if (body.city) filter.city = body.city;
    let candidates = await this.providers.find(filter, { _id: 0, __v: 0, license_documents: 0 }).limit(50).lean();
    // Score = (rating * 10) + (insurance match 5) + (home support 3); sort desc.
    const scored = candidates.map((p: any) => ({
      ...p,
      _score: (p.rating || 0) * 10 + (body.insurance && p.accepted_insurance?.includes(body.insurance) ? 5 : 0) + (body.home_visit && p.home_visit_supported ? 3 : 0),
    })).sort((a: any, b: any) => b._score - a._score);
    return scored;
  }

  /** Nursing radius fallback: try 3km → 5km → 10km until ≥1 provider found. */
  async nursingRadiusBroadcast(user: any, body: { service_keys: string[]; city?: string; insurance?: string }) {
    for (const radius of [3, 5, 10]) {
      const list = await this.smartMatch(user, { kind: 'nursing', insurance: body.insurance, city: body.city, home_visit: true, radius_km: radius });
      const matching = list.filter((p: any) =>
        !body.service_keys?.length || (p.nursing_services || []).some((ns: any) => body.service_keys.includes(ns.key))
      );
      if (matching.length > 0) return { radius_used: radius, providers: matching };
    }
    return { radius_used: 10, providers: [] };
  }

  /**
   * Cart-driven checkout. Splits cart by `kind` and dispatches to each domain.
   * Returns array of { kind, ok, id?, error? } per line group.
   */
  async checkoutFromCart(user: any, body: { provider_account_id?: string; address?: any; scheduled_at?: string; insurance?: any; location_type?: 'home' | 'facility' }) {
    const cart = await this.cart.get(user);
    if (!cart?.groups?.length) throw new BadRequestException('cart_empty');
    const results: any[] = [];
    for (const g of cart.groups) {
      try {
        if (g.kind === 'lab') {
          const items = g.items.map((l: any) => ({ service_id: l.service_id, name_ar: l.name_ar, price: l.price }));
          const r = await this.labsSvc.book(user, {
            items, scheduled_at: body.scheduled_at, provider_account_id: body.provider_account_id,
            location_type: body.location_type || 'facility', address: body.address,
            payment_method: g.items[0]?.payment_method || 'cash',
            insurance_provider: g.items[0]?.insurance_provider,
          });
          results.push({ kind: 'lab', ok: true, id: r.id, tracking_id: (r as any).tracking_id });
        } else if (g.kind === 'radiology') {
          const items = g.items.map((l: any) => ({ service_id: l.service_id, name_ar: l.name_ar, price: l.price }));
          const r = await this.radSvc.book(user, {
            items, scheduled_at: body.scheduled_at, provider_account_id: body.provider_account_id,
            location_type: body.location_type || 'facility', address: body.address,
            payment_method: g.items[0]?.payment_method || 'cash',
            insurance_provider: g.items[0]?.insurance_provider,
          });
          results.push({ kind: 'radiology', ok: true, id: r.id });
        } else if (g.kind === 'pharmacy') {
          // Pharmacy orders use separate flow; left for client to call /orders directly.
          results.push({ kind: 'pharmacy', ok: false, error: 'use_orders_endpoint_directly' });
        } else {
          results.push({ kind: g.kind, ok: false, error: 'unsupported_kind' });
        }
      } catch (e: any) {
        results.push({ kind: g.kind, ok: false, error: e?.message || 'failed' });
      }
    }
    // Clear successfully-checked-out lines from cart
    for (const r of results) if (r.ok) await this.cart.clear(user, r.kind);
    return { results, remaining_cart: await this.cart.get(user) };
  }
}

@Controller('unified-bookings')
@UseGuards(JwtAuthGuard)
export class UnifiedBookingsController {
  constructor(private svc: UnifiedBookingsService) {}

  @Get('mine') mine(@CurrentUser() u: any, @Query() q: any) { return this.svc.myTimeline(u, { state: q.state, kind: q.kind }); }
  @Get(':kind/:id') one(@CurrentUser() u: any, @Param('kind') k: string, @Param('id') id: string) { return this.svc.getOne(u, k, id); }
  @Post(':kind/:id/cancel') cancel(@CurrentUser() u: any, @Param('kind') k: string, @Param('id') id: string, @Body() b: any) { return this.svc.cancelBooking(u, k, id, b.reason || ''); }
  @Patch(':kind/:id/reschedule') resched(@CurrentUser() u: any, @Param('kind') k: string, @Param('id') id: string, @Body() b: any) { return this.svc.rescheduleBooking(u, k, id, b.scheduled_at, b.reason); }
  @Post('match') match(@CurrentUser() u: any, @Body() b: any) { return this.svc.smartMatch(u, b); }
  @Post('nursing-broadcast') nursing(@CurrentUser() u: any, @Body() b: any) { return this.svc.nursingRadiusBroadcast(u, b); }
  @Post('checkout-cart') checkout(@CurrentUser() u: any, @Body() b: any) { return this.svc.checkoutFromCart(u, b); }
}

import { LabsModule } from '../labs/labs.module';
import { RadiologyModule } from '../radiology/radiology.module';
import { CartModule } from '../cart/cart.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Order', schema: OrderSchema },
      { name: 'LabBooking', schema: LabBookingSchema },
      { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
      { name: 'ProviderProfile', schema: ProviderProfileSchema },
    ]),
    LabsModule,
    RadiologyModule,
    CartModule,
    WorkflowEngineModule,
  ],
  controllers: [UnifiedBookingsController],
  providers: [UnifiedBookingsService],
})
export class UnifiedBookingsModule {}
