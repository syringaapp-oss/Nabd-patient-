import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { OrdersService } from '../orders/orders.service';
import { OrderState, UserRole } from '../../common/enums';
import { PharmacyInventory, PharmacyInventoryDocument } from '../../schemas/inventory.schema';
import { Medicine, MedicineDocument } from '../../schemas/medicine.schema';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EVENTS } from '../../common/events';

@Injectable()
export class PharmacyOpsService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(PharmacyInventory.name) private invModel: Model<PharmacyInventoryDocument>,
    @InjectModel(Medicine.name) private medModel: Model<MedicineDocument>,
    private ordersSvc: OrdersService,
    private events: EventEmitter2,
  ) {}

  // ============ Order Queue ============
  async incoming(pharmacy: any) {
    return this.orderModel.find({ pharmacy_id: pharmacy.id, state: OrderState.PHARMACY_RECEIVED }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50);
  }
  async preparing(pharmacy: any) {
    return this.orderModel.find({ pharmacy_id: pharmacy.id, state: { $in: [OrderState.ACCEPTED, OrderState.PREPARING] } }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50);
  }
  async ready(pharmacy: any) {
    return this.orderModel.find({ pharmacy_id: pharmacy.id, state: OrderState.READY_FOR_DISPATCH }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50);
  }
  async completed(pharmacy: any) {
    return this.orderModel.find({ pharmacy_id: pharmacy.id, state: OrderState.DELIVERED }, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).limit(50);
  }

  // ============ Inventory ============
  async getInventory(pharmacy: any) {
    const inv = await this.invModel.find({ pharmacy_id: pharmacy.id }, { _id: 0, __v: 0 });
    if (inv.length === 0) return [];
    const medIds = inv.map((i) => i.medicine_id);
    const meds = await this.medModel.find({ id: { $in: medIds } }, { _id: 0, __v: 0 });
    const medMap = new Map(meds.map((m) => [m.id, m]));
    return inv.map((i) => ({ ...i.toObject(), medicine: medMap.get(i.medicine_id) }));
  }
  async updateStock(pharmacy: any, medicine_id: string, stock_qty: number, is_available = true) {
    const inv = await this.invModel.findOneAndUpdate(
      { pharmacy_id: pharmacy.id, medicine_id },
      { $set: { stock_qty, is_available, last_restocked_at: new Date() } },
      { upsert: true, new: true, projection: { _id: 0, __v: 0 } },
    );
    return inv;
  }
  async addMedicineToInventory(pharmacy: any, body: { medicine_id?: string; name_ar?: string; name_en?: string; active_ingredient?: string; price: number; stock_qty: number; category?: string; requires_prescription?: boolean }) {
    let medId = body.medicine_id;
    if (!medId) {
      // Manual add — medicine goes to admin review queue (verified=false)
      if (!body.name_ar) throw new ForbiddenException('name_ar required for new medicine');
      const m = await this.medModel.create({
        name_ar: body.name_ar, name_en: body.name_en, active_ingredient: body.active_ingredient,
        price: body.price, category: body.category || 'medications', verified: false,
        source: 'pharmacy', created_by_user_id: pharmacy.id, created_by_role: UserRole.PHARMACY,
        requires_prescription: !!body.requires_prescription,
      });
      medId = m.id;
      this.events.emit(EVENTS.MEDICINE_PENDING_REVIEW, { medicine_id: medId, by_role: 'pharmacy', by_user_id: pharmacy.id });
    }
    return this.updateStock(pharmacy, medId!, body.stock_qty, true);
  }
}
