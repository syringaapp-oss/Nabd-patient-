/**
 * Phase 2A-rework: Pharmacy Broadcast Service
 * Implements the broadcast-first workflow:
 *   round 1 (3km) -> round 2 (5km) -> round 3 (7km)
 * with atomic "I Have All" winner-take-all locking.
 */
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import {
  PharmacyOrder, PharmacyOrderState,
  PharmacyAllocation, PharmacyAllocationState, AllocationItemAction,
  PharmacyBroadcast,
} from '../schemas/pharmacy.schema';
import { PharmacyInventoryItem } from '../../provider/schemas/capabilities.schema';
import { ProviderProfile } from '../../provider/schemas';
import { ProviderAvailability, ProviderAvailabilityStatus } from '../../provider/schemas/requests.schema';
import { GeoEngineService } from '../../provider/services/geo-engine.service';
import { SmartSplitService } from './smart-split.service';
import { PharmacyNotificationService } from './pharmacy-notification.service';
import { EventBusService } from '../../events/event-bus.service';

const ROUND_RADII = [3, 5, 7];
const REVIEW_TIMEOUT_MINUTES = 12;

@Injectable()
export class PharmacyBroadcastService {
  private logger = new Logger('PharmacyBroadcast');
  constructor(
    @InjectModel('PharmacyOrder') private orders: Model<PharmacyOrder>,
    @InjectModel('PharmacyAllocation') private allocs: Model<PharmacyAllocation>,
    @InjectModel('PharmacyBroadcast') private broadcasts: Model<PharmacyBroadcast>,
    @InjectModel('PharmacyInventoryItem') private inv: Model<PharmacyInventoryItem>,
    @InjectModel('ProviderAccountProfile') private profiles: Model<ProviderProfile>,
    @InjectModel('ProviderAvailability') private avails: Model<ProviderAvailability>,
    private geo: GeoEngineService,
    private split: SmartSplitService,
    private notif: PharmacyNotificationService,
    private bus: EventBusService,
  ) {}

  /** Patient submit → starts the broadcast (round 1 = 3km). */
  async start(order: PharmacyOrder): Promise<PharmacyBroadcast> {
    const existing = await this.broadcasts.findOne({ order_id: order.id });
    if (existing && existing.lock_state !== 'closed') return existing;
    const bc = await this.broadcasts.create({
      id: uuidv4(),
      order_id: order.id,
      patient_account_id: order.patient_account_id,
      current_round: 1,
      current_radius_km: ROUND_RADII[0],
      max_radius_km: ROUND_RADII[ROUND_RADII.length - 1],
      round_radii_km: ROUND_RADII,
      lock_state: 'open',
      timeline: [{ ts: new Date(), event: 'broadcast_started', meta: { radius: ROUND_RADII[0] } }],
    });
    await this.broadcastRound(bc, order);
    order.status = PharmacyOrderState.BROADCASTING;
    order.timeline.push({ ts: new Date(), event: 'broadcasting_round_1', meta: { radius: ROUND_RADII[0] } });
    await order.save();
    this.bus.emit({ type: 'broadcast.sent', entity_type: 'broadcast', entity_id: bc.id, patient_account_id: order.patient_account_id, reason_code: 'round_1', meta: { order_id: order.id, radius: ROUND_RADII[0], pharmacies: bc.notified_pharmacies.length } }).catch(() => null);
    return bc;
  }

  /** Internal: notify all pharmacies within current radius about the order. */
  private async broadcastRound(bc: PharmacyBroadcast, order: PharmacyOrder) {
    const center = order.delivery_address?.geo;
    const pharms = await this.findPharmaciesWithin(center, bc.current_radius_km);
    const newPharms = pharms.filter(p => !bc.notified_pharmacies.includes(p.account_id));
    for (const p of newPharms) {
      await this.notif.notifyPharmacyBroadcast(p.account_id, order, bc).catch(() => null);
      bc.notified_pharmacies.push(p.account_id);
    }
    bc.timeline.push({ ts: new Date(), event: 'round_broadcast', meta: { round: bc.current_round, radius: bc.current_radius_km, new_pharmacies: newPharms.length, total_pharmacies: bc.notified_pharmacies.length } });
    await bc.save();
  }

  /** Pharmacy claims "I Have All" — atomic winner-take-all. */
  async claimHaveAll(user: any, order_id: string): Promise<any> {
    if (user?.role !== 'provider') throw new ForbiddenException('provider_scope_required');
    const bc = await this.broadcasts.findOne({ order_id });
    if (!bc) throw new NotFoundException('broadcast_not_found');
    if (!bc.notified_pharmacies.includes(user.id)) throw new ForbiddenException('not_in_broadcast');
    // Atomic lock attempt: only succeed if still open.
    const locked = await this.broadcasts.findOneAndUpdate(
      { id: bc.id, lock_state: 'open' },
      { $set: { lock_state: 'locked', locked_to_pharmacy_account_id: user.id, locked_at: new Date() }, $push: { timeline: { ts: new Date(), event: 'locked', meta: { pharmacy_account_id: user.id } } } },
      { new: true },
    );
    if (!locked) {
      // Another pharmacy already won.
      throw new BadRequestException(locked === null && bc.locked_to_pharmacy_account_id ? `already_locked_to_${bc.locked_to_pharmacy_account_id === user.id ? 'self' : 'other'}` : 'lock_failed');
    }
    // Record this pharmacy's response
    locked.responses.push({
      pharmacy_account_id: user.id, response: 'have_all',
      items: (await this.orders.findOne({ id: order_id }))!.items.map((it: any) => ({ order_item_id: it.id, have: 'yes', qty_available: it.qty })),
      responded_at: new Date(),
    });
    locked.markModified('responses');
    await locked.save();

    // Materialize a single allocation for the winner
    const order = await this.orders.findOne({ id: order_id });
    if (!order) throw new NotFoundException('order_not_found');
    const items: any[] = [];
    let subtotal = 0;
    for (const it of order.items) {
      // Try to reserve from this pharmacy's inventory matching this item
      const invItem = await this.inv.findOne({ provider_account_id: user.id, $or: [{ sku: it.matched_sku }, { name_ar: it.name_ar }, { name_en: it.name_en }] });
      const qty = it.qty;
      let reserved = false;
      if (invItem && invItem.stock >= qty) {
        const r = await this.inv.findOneAndUpdate({ id: invItem.id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
        reserved = !!r;
      }
      if (reserved) {
        items.push({ id: uuidv4(), order_item_id: it.id, action: AllocationItemAction.AVAILABLE, inventory_id: invItem!.id, sku: invItem!.sku, name: invItem!.name_ar || invItem!.name_en, qty_requested: qty, qty_offered: qty, unit_price: invItem!.price, updated_at: new Date() });
        subtotal += (invItem!.price || 0) * qty;
      } else {
        // Reservation failed (e.g., out_of_stock since broadcast) → mark unavailable but proceed (the patient/pharmacy will negotiate).
        items.push({ id: uuidv4(), order_item_id: it.id, action: AllocationItemAction.UNAVAILABLE, sku: it.matched_sku, name: it.name_ar || it.name_en, qty_requested: qty, qty_offered: 0, notes: 'stock_unavailable_at_lock', updated_at: new Date() });
      }
    }
    const itemCount = items.filter(i => i.action === AllocationItemAction.AVAILABLE).length;
    const prepMin = itemCount <= 3 ? 18 : itemCount <= 7 ? 30 : 50;
    const alloc = await this.allocs.create({
      id: uuidv4(),
      order_id, pharmacy_account_id: user.id,
      status: PharmacyAllocationState.PENDING_REVIEW,
      items, totals: { subtotal, delivery_fee: 0, total: subtotal, currency: 'SAR' },
      estimated_preparation_minutes: prepMin,
      review_expires_at: new Date(Date.now() + REVIEW_TIMEOUT_MINUTES * 60_000),
      match_breakdown: { source: 'broadcast_have_all', radius_km: bc.current_radius_km, round: bc.current_round },
      timeline: [{ ts: new Date(), event: 'created_by_broadcast_have_all', meta: { round: bc.current_round } }],
    });
    // Update order
    order.allocations = [alloc.id];
    order.splits_count = 1;
    order.split_strategy = 'single';
    order.status = PharmacyOrderState.FULLY_ALLOCATED;
    order.timeline.push({ ts: new Date(), event: 'broadcast_locked_to_pharmacy', meta: { pharmacy_account_id: user.id, round: bc.current_round } });
    await order.save();
    this.bus.emit({ type: 'broadcast.accepted', entity_type: 'broadcast', entity_id: locked.id, actor_account_id: user.id, actor_role: 'provider', pharmacy_account_id: user.id, patient_account_id: order.patient_account_id, reason_code: 'have_all', meta: { order_id, round: bc.current_round, allocation_id: alloc.id } }).catch(() => null);
    this.bus.emit({ type: 'allocation.created', entity_type: 'allocation', entity_id: alloc.id, actor_account_id: user.id, actor_role: 'provider', pharmacy_account_id: user.id, patient_account_id: order.patient_account_id, reason_code: 'broadcast_have_all', meta: { order_id, items: items.length, total: subtotal } }).catch(() => null);
    // Notify patient + losing pharmacies
    await this.notif.notifyPatientSplitCompleted(order).catch(() => null);
    for (const pid of bc.notified_pharmacies) {
      if (pid !== user.id) {
        await this.notif.notifyPharmacyBroadcastCancelled(pid, order.id, 'won_by_other_pharmacy').catch(() => null);
      }
    }
    return { broadcast: locked.toObject(), allocation: alloc.toObject() };
  }

  /** Pharmacy records partial availability + per-item alternatives. */
  async respondPartial(user: any, order_id: string, body: { items: Array<{ order_item_id: string; have: 'yes' | 'no' | 'alternative'; qty_available?: number; unit_price?: number; alternative?: any }> }): Promise<any> {
    if (user?.role !== 'provider') throw new ForbiddenException('provider_scope_required');
    const bc = await this.broadcasts.findOne({ order_id });
    if (!bc) throw new NotFoundException('broadcast_not_found');
    if (bc.lock_state === 'locked') throw new BadRequestException('already_locked');
    if (!bc.notified_pharmacies.includes(user.id)) throw new ForbiddenException('not_in_broadcast');
    // Replace existing response by this pharmacy (idempotent)
    bc.responses = bc.responses.filter(r => r.pharmacy_account_id !== user.id);
    bc.responses.push({ pharmacy_account_id: user.id, response: 'partial', items: body.items, responded_at: new Date() });
    bc.markModified('responses');
    bc.timeline.push({ ts: new Date(), event: 'partial_response', meta: { pharmacy_account_id: user.id, items: body.items.length } });
    await bc.save();
    const order = await this.orders.findOne({ id: order_id });
    if (order && order.status === PharmacyOrderState.BROADCASTING) {
      order.status = PharmacyOrderState.AWAITING_FULL_ACCEPTANCE;
      order.timeline.push({ ts: new Date(), event: 'awaiting_full_acceptance', meta: { pharmacy_account_id: user.id } });
      await order.save();
    }
    return { ok: true, recorded_items: body.items.length };
  }

  /** Advance broadcast to next round (called by admin endpoint or auto on patient/timeout). */
  async advanceRound(order_id: string): Promise<any> {
    const bc = await this.broadcasts.findOne({ order_id });
    if (!bc) throw new NotFoundException('broadcast_not_found');
    if (bc.lock_state !== 'open') throw new BadRequestException(`cannot_advance_${bc.lock_state}`);
    const nextIdx = bc.current_round;
    if (nextIdx >= ROUND_RADII.length) {
      // No more rounds → trigger fallback split
      return this.fallbackSplit(order_id);
    }
    bc.current_round = nextIdx + 1;
    bc.current_radius_km = ROUND_RADII[nextIdx];
    bc.timeline.push({ ts: new Date(), event: 'round_advanced', meta: { round: bc.current_round, radius: bc.current_radius_km } });
    await bc.save();
    const order = await this.orders.findOne({ id: order_id });
    if (order) await this.broadcastRound(bc, order);
    this.bus.emit({ type: 'broadcast.sent', entity_type: 'broadcast', entity_id: bc.id, reason_code: `round_${bc.current_round}`, patient_account_id: bc.patient_account_id, meta: { order_id, radius_km: bc.current_radius_km, pharmacies: bc.notified_pharmacies.length } }).catch(() => null);
    return bc.toObject();
  }

  /** Final fallback: switch to Smart Split using collected responses + global inventory. */
  async fallbackSplit(order_id: string): Promise<any> {
    const bc = await this.broadcasts.findOne({ order_id });
    if (bc) {
      bc.lock_state = 'fallback_split';
      bc.timeline.push({ ts: new Date(), event: 'fallback_split' });
      await bc.save();
    }
    const order = await this.orders.findOne({ id: order_id });
    if (!order) throw new NotFoundException('order_not_found');
    order.status = PharmacyOrderState.ALLOCATING;
    order.timeline.push({ ts: new Date(), event: 'fallback_to_smart_split' });
    await order.save();
    const final = await this.split.runForOrder(order.id);
    await this.notif.notifyPatientSplitCompleted(final).catch(() => null);
    this.bus.emit({ type: 'broadcast.fallback_split', entity_type: 'broadcast', entity_id: bc?.id || order_id, patient_account_id: order.patient_account_id, reason_code: 'max_rounds_exceeded', meta: { order_id, status_after: final.status } }).catch(() => null);
    return final.toObject();
  }

  // ============== INTERNAL: geo filter ==============
  private async findPharmaciesWithin(center: any, radius_km: number) {
    const accs = await (this.profiles as any).db.collection('provider_accounts').find({ provider_type: 'pharmacy', status: 'approved' }).project({ id: 1 }).toArray();
    if (!accs.length || !center?.lat) return [];
    const ids = accs.map((a: any) => a.id);
    const profs = await this.profiles.find({ account_id: { $in: ids }, provider_type: 'pharmacy' }).lean();
    const avs = await this.avails.find({ provider_account_id: { $in: ids }, status: { $in: [ProviderAvailabilityStatus.ACCEPTING_ORDERS, ProviderAvailabilityStatus.ONLINE] } }).lean();
    const okIds = new Set(avs.map(a => a.provider_account_id));
    const out: any[] = [];
    for (const p of profs) {
      if (!okIds.has(p.account_id)) continue;
      if (!p.geo?.lat) continue;
      const d = this.geo.distanceKm({ lat: p.geo.lat, lng: p.geo.lng }, center);
      if (d <= radius_km) out.push({ ...p, _distance: d });
    }
    return out;
  }

  // ============== Public reads ==============
  async listForPharmacy(user: any): Promise<any> {
    if (user?.role !== 'provider') throw new ForbiddenException();
    const bcs = await this.broadcasts.find({ notified_pharmacies: user.id, lock_state: { $in: ['open'] } }).sort({ createdAt: -1 }).lean();
    const orders = await this.orders.find({ id: { $in: bcs.map(b => b.order_id) } }).lean();
    const ordersMap = new Map(orders.map(o => [o.id, o]));
    return bcs.map(b => ({ broadcast: b, order: ordersMap.get(b.order_id) }));
  }

  async detail(user: any, broadcast_id: string): Promise<any> {
    const bc = await this.broadcasts.findOne({ id: broadcast_id }).lean();
    if (!bc) throw new NotFoundException();
    if (user?.role === 'provider' && !bc.notified_pharmacies.includes(user.id)) throw new ForbiddenException();
    if (user?.role === 'patient' && bc.patient_account_id !== user.id) throw new ForbiddenException();
    const order = await this.orders.findOne({ id: bc.order_id }).lean();
    return { broadcast: bc, order };
  }

  /**
   * Failure-recovery sweep: advance broadcasts that have been stuck on the same round
   * past the `stale_minutes` threshold. Caps at MAX_ROUNDS (3); after that, fallback-split.
   */
  async expireStaleBroadcasts(stale_minutes = 10): Promise<any> {
    const cutoff = new Date(Date.now() - stale_minutes * 60_000);
    const stuck = await this.broadcasts.find({ lock_state: 'open', updatedAt: { $lt: cutoff } }).lean();
    let advanced = 0;
    let fallbacked = 0;
    let no_pharmacy = 0;
    for (const b of stuck) {
      try {
        const nextIdx = b.current_round; // ROUND_RADII index (1-based round)
        if (nextIdx < ROUND_RADII.length) {
          await this.advanceRound(b.order_id);
          advanced++;
        } else {
          await this.fallbackSplit(b.order_id);
          fallbacked++;
        }
      } catch (e: any) {
        if (String(e?.message || '').includes('no_pharmacy')) no_pharmacy++;
      }
    }
    this.bus.emit({ type: 'broadcast.sweep', entity_type: 'broadcast', entity_id: 'sweep', reason_code: 'expire_stale', meta: { scanned: stuck.length, advanced, fallbacked, no_pharmacy, stale_minutes } }).catch(() => null);
    return { scanned: stuck.length, advanced, fallbacked, no_pharmacy };
  }
}
