import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { OrderState } from '../common/enums';
import { v4 as uuid } from 'uuid';

@Schema({ _id: false })
export class OrderItem {
  @Prop({ required: true }) medicine_id: string;
  @Prop({ required: true }) name_ar: string;
  @Prop() name_en?: string;
  @Prop({ default: 1 }) qty: number;
  @Prop({ default: 0 }) price: number;
  @Prop() image?: string;
  @Prop({ default: false }) is_manual_entry: boolean; // patient/doctor added unverified medicine
  @Prop({ default: false }) is_substitute: boolean;
  @Prop() substituted_from?: string;
  @Prop({ default: false }) unavailable: boolean; // pharmacy marked out
}
export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ _id: false })
export class StateTransition {
  @Prop({ default: '' }) from: string;
  @Prop({ required: true }) to: string;
  @Prop({ required: true }) by_user_id: string;
  @Prop() by_role?: string;
  @Prop() reason?: string;
  @Prop({ default: Date.now }) at: Date;
}
export const StateTransitionSchema = SchemaFactory.createForClass(StateTransition);

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: true }) patient_id: string;
  @Prop() patient_name?: string;
  @Prop() patient_phone?: string;
  @Prop({ index: true }) pharmacy_id?: string; // assigned pharmacy
  @Prop() prescription_id?: string;
  @Prop({ type: [OrderItemSchema], default: [] }) items: OrderItem[];
  @Prop({ default: 0 }) subtotal: number;
  @Prop({ default: 0 }) delivery_fee: number;
  @Prop({ default: 0 }) total: number;
  @Prop({ type: String, enum: Object.values(OrderState), default: OrderState.CREATED, index: true })
  state: OrderState;
  @Prop({ type: [StateTransitionSchema], default: [] }) state_history: StateTransition[];
  @Prop({ type: { lat: Number, lng: Number, address: String, district: String, city: String }, _id: false })
  delivery_address?: { lat?: number; lng?: number; address: string; district: string; city: string };
  @Prop() delivery_id?: string; // link to Delivery doc
  @Prop({ default: false }) escalated: boolean;
  @Prop() rejection_reason?: string;
  @Prop() rejected_by?: string;
  @Prop() notes?: string;
  @Prop({ default: 'cash' }) payment_method: string;
  @Prop({ default: 'pending' }) payment_status: string;
  // ============ GEO DISPATCH ============
  @Prop({ type: Object, default: null }) dispatch?: {
    current_radius_km: number;
    attempts: { radius_km: number; candidates: { pharmacy_id: string; distance_km: number; available_count: number; total_requested: number; score: number; status: 'pending' | 'accepted' | 'rejected' | 'timeout' }[]; at: Date }[];
    selected_pharmacy_id?: string;
    selection_reason?: string;
    started_at: Date;
  };
  @Prop({ default: false }) is_split: boolean;
  @Prop() parent_order_id?: string;
  @Prop({ type: [String], default: [] }) sub_order_ids: string[];
  // ============ BASKET REVIEW (pre-payment) ============
  @Prop({ type: String, enum: ['none', 'pending_pharmacy_review', 'submitted_for_patient_approval', 'patient_approved', 'patient_rejected'], default: 'none', index: true })
  basket_review_status: string;
  @Prop({ type: [OrderItemSchema], default: [] }) pre_review_items: OrderItem[];
  @Prop({ default: 0 }) pre_review_total: number;
  @Prop() basket_submitted_at?: Date;
  @Prop() basket_decided_at?: Date;
  @Prop() pharmacy_basket_note?: string;
  // ============ INSURANCE (pharmacy pre-auth) ============
  @Prop({ type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' }) insurance_status: string;
  @Prop() insurance_provider?: string;
  @Prop() insurance_member_id?: string;
  @Prop() insurance_card_image?: string;
  @Prop() insurance_reject_reason?: string;
  @Prop() insurance_decided_at?: Date;
}
export type OrderDocument = Order & Document;
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ patient_id: 1, createdAt: -1 });
OrderSchema.index({ pharmacy_id: 1, state: 1 });
