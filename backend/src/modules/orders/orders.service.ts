import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { Medicine, MedicineDocument } from '../../schemas/medicine.schema';
import { Delivery, DeliveryDocument } from '../../schemas/delivery.schema';
import { OrderState, ORDER_TRANSITIONS, UserRole, DeliveryState } from '../../common/enums';
import { EVENTS } from '../../common/events';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Medicine.name) private medModel: Model<MedicineDocument>,
    @InjectModel(Delivery.name) private delModel: Model<DeliveryDocument>,
    private events: EventEmitter2,
  ) {}

  // ============ CREATE ============
  async create(patient: any, data: { items: any[]; pharmacy_id?: string; prescription_id?: string; delivery_address?: any; notes?: string }) {
    if (!data.items || data.items.length === 0) throw new BadRequestException('Empty cart');
    // Resolve medicines and price + handle manual entries
    const items = [];
    let subtotal = 0;
    for (const it of data.items) {
      let med: any = null;
      if (it.medicine_id) med = await this.medModel.findOne({ id: it.medicine_id });
      const qty = Math.max(1, it.qty || 1);
      const price = med?.price ?? it.price ?? 0;
      const isManual = !med;
      // If manual entry, create unverified medicine + emit event (RULE: don't block)
      if (isManual && it.name_ar) {
        med = await this.medModel.create({
          name_ar: it.name_ar,
          name_en: it.name_en,
          active_ingredient: it.active_ingredient,
          price: price,
          category: 'medications',
          verified: false,
          source: 'patient',
          created_by_user_id: patient.id,
          created_by_role: patient.role,
        });
        this.events.emit(EVENTS.MEDICINE_PENDING_REVIEW, { medicine_id: med.id, by_role: patient.role });
      }
      if (!med) continue;
      items.push({
        medicine_id: med.id,
        name_ar: med.name_ar,
        name_en: med.name_en,
        qty,
        price,
        image: med.image,
        is_manual_entry: isManual,
      });
      subtotal += price * qty;
    }
    const delivery_fee = 15;
    const order = await this.orderModel.create({
      patient_id: patient.id,
      patient_name: patient.full_name,
      patient_phone: patient.phone,
      pharmacy_id: data.pharmacy_id,
      prescription_id: data.prescription_id,
      items,
      subtotal,
      delivery_fee,
      total: subtotal + delivery_fee,
      delivery_address: data.delivery_address,
      notes: data.notes,
      state: OrderState.CREATED,
      state_history: [{ from: '', to: OrderState.CREATED, by_user_id: patient.id, by_role: patient.role, at: new Date() }],
    });
    this.events.emit(EVENTS.ORDER_CREATED, { order_id: order.id, patient_id: patient.id });
    // Auto-validate (we can add business rules later)
    await this.transition(order.id, OrderState.VALIDATED, patient);
    if (data.pharmacy_id) await this.transition(order.id, OrderState.PHARMACY_RECEIVED, patient);
    return this.getById(order.id);
  }

  // ============ STATE MACHINE TRANSITIONS ============
  async transition(orderId: string, to: OrderState, by: any, reason?: string) {
    const order = await this.orderModel.findOne({ id: orderId });
    if (!order) throw new NotFoundException();
    const allowed = ORDER_TRANSITIONS[order.state] || [];
    // Admin can override any transition
    if (by.role !== UserRole.ADMIN && !allowed.includes(to)) {
      throw new BadRequestException(`Invalid transition ${order.state} → ${to}`);
    }
    const from = order.state;
    order.state = to;
    order.state_history.push({ from, to, by_user_id: by.id, by_role: by.role, reason, at: new Date() } as any);
    if (to === OrderState.REJECTED) {
      order.rejection_reason = reason;
      order.rejected_by = by.id;
      this.events.emit(EVENTS.ORDER_REJECTED, { order_id: order.id });
      // RULE: Rejection triggers admin escalation
      order.escalated = true;
      order.state_history.push({ from: to, to: OrderState.ESCALATED_TO_ADMIN, by_user_id: 'system', by_role: 'system', reason: 'auto-escalate-on-reject', at: new Date() } as any);
      order.state = OrderState.ESCALATED_TO_ADMIN;
      this.events.emit(EVENTS.ORDER_ESCALATED, { order_id: order.id });
    }
    if (to === OrderState.READY_FOR_DISPATCH) {
      // If pharmacy has no own drivers, escalate to admin for delivery assignment
      const existingDel = await this.delModel.findOne({ order_id: order.id });
      if (!existingDel) {
        await this.delModel.create({ order_id: order.id, pharmacy_id: order.pharmacy_id, state: DeliveryState.UNASSIGNED });
      }
      this.events.emit(EVENTS.ORDER_READY, { order_id: order.id });
    }
    if (to === OrderState.ASSIGNED_TO_DELIVERY) this.events.emit(EVENTS.ORDER_ASSIGNED, { order_id: order.id });
    if (to === OrderState.OUT_FOR_DELIVERY) this.events.emit(EVENTS.ORDER_OUT_FOR_DELIVERY, { order_id: order.id });
    if (to === OrderState.DELIVERED) this.events.emit(EVENTS.ORDER_DELIVERED, { order_id: order.id });
    if (to === OrderState.CANCELLED) this.events.emit(EVENTS.ORDER_CANCELLED, { order_id: order.id });
    if (to === OrderState.ACCEPTED) this.events.emit(EVENTS.ORDER_ACCEPTED, { order_id: order.id });
    if (to === OrderState.PREPARING) this.events.emit(EVENTS.ORDER_PREPARING, { order_id: order.id });
    if (to === OrderState.PARTIALLY_FULFILLED) this.events.emit(EVENTS.ORDER_PARTIAL, { order_id: order.id });
    if (to === OrderState.PHARMACY_RECEIVED) this.events.emit(EVENTS.ORDER_RECEIVED_BY_PHARMACY, { order_id: order.id });
    await order.save();
    return order.toObject();
  }

  // ============ QUERIES ============
  async getById(id: string) {
    const o = await this.orderModel.findOne({ id }, { _id: 0, __v: 0 });
    if (!o) throw new NotFoundException();
    return o;
  }
  async listMine(patient_id: string) {
    return this.orderModel.find({ patient_id }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(100);
  }
  async listForPharmacy(pharmacy_id: string, state?: OrderState) {
    const q: any = { pharmacy_id };
    if (state) q.state = state;
    return this.orderModel.find(q, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(200);
  }
  async listAll(state?: OrderState, search?: string) {
    const q: any = {};
    if (state) q.state = state;
    if (search) q.$or = [{ id: search }, { patient_phone: { $regex: search, $options: 'i' } }];
    return this.orderModel.find(q, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(500);
  }
  async listEscalated() {
    return this.orderModel.find({ escalated: true, state: { $ne: OrderState.DELIVERED } }, { _id: 0, __v: 0 });
  }

  // ============ PHARMACY ACTIONS ============
  async accept(orderId: string, by: any) { return this.transition(orderId, OrderState.ACCEPTED, by); }
  async reject(orderId: string, by: any, reason: string) { return this.transition(orderId, OrderState.REJECTED, by, reason); }
  async markPreparing(orderId: string, by: any) { return this.transition(orderId, OrderState.PREPARING, by); }
  async markReady(orderId: string, by: any) { return this.transition(orderId, OrderState.READY_FOR_DISPATCH, by); }
  async markPartial(orderId: string, by: any, unavailableMedicineIds: string[]) {
    const o = await this.orderModel.findOne({ id: orderId });
    if (!o) throw new NotFoundException();
    o.items = o.items.map((it: any) => ({ ...it, unavailable: unavailableMedicineIds.includes(it.medicine_id) } as any));
    // Recalc total
    o.subtotal = o.items.filter((it: any) => !it.unavailable).reduce((s: number, it: any) => s + it.price * it.qty, 0);
    o.total = o.subtotal + (o.delivery_fee || 0);
    await o.save();
    return this.transition(orderId, OrderState.PARTIALLY_FULFILLED, by);
  }
  async cancel(orderId: string, by: any, reason: string) { return this.transition(orderId, OrderState.CANCELLED, by, reason); }

  // ============ DELIVERY ============
  async assignDelivery(orderId: string, driver_id: string, by: any) {
    const o = await this.orderModel.findOne({ id: orderId });
    if (!o) throw new NotFoundException();
    let del = await this.delModel.findOne({ order_id: orderId });
    if (!del) del = await this.delModel.create({ order_id: orderId, pharmacy_id: o.pharmacy_id });
    del.driver_id = driver_id;
    del.state = DeliveryState.ASSIGNED;
    await del.save();
    o.delivery_id = del.id;
    await o.save();
    this.events.emit(EVENTS.DELIVERY_ASSIGNED, { order_id: orderId, driver_id });
    return this.transition(orderId, OrderState.ASSIGNED_TO_DELIVERY, by);
  }

  async updateDelivery(orderId: string, state: DeliveryState, location?: any) {
    const del = await this.delModel.findOneAndUpdate(
      { order_id: orderId },
      { $set: { state, ...(location ? { current_location: location } : {}) } },
      { new: true },
    );
    this.events.emit(EVENTS.DELIVERY_UPDATED, { order_id: orderId, state });
    return del;
  }

  // Reorder (clone items from previous order)
  async reorder(orderId: string, patient: any) {
    const o = await this.orderModel.findOne({ id: orderId, patient_id: patient.id });
    if (!o) throw new NotFoundException();
    return this.create(patient, {
      items: o.items.map((it: any) => ({ medicine_id: it.medicine_id, qty: it.qty })),
      pharmacy_id: o.pharmacy_id,
      delivery_address: o.delivery_address,
    });
  }
}
