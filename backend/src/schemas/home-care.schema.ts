import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { trackingId, TRACK_PREFIX } from '../common/tracking';

@Schema({ timestamps: true })
export class HomeCareService extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ required: true }) name_ar: string;
  @Prop({ required: true }) name_en: string;
  @Prop() description_ar?: string;
  @Prop() description_en?: string;
  @Prop({ required: true, index: true }) category: string; // nursing | physio | elderly | baby | iv | wound | injection | post_op | followup
  @Prop({ default: 'general' }) icon: string;
  @Prop({ required: true }) price: number;
  @Prop({ default: 0 }) old_price?: number;
  @Prop({ required: true }) duration: string; // hour | day | week | month
  @Prop({ default: 1 }) duration_value: number;
  @Prop({ default: [] }) tags: string[];
  @Prop({ default: [] }) requirements_ar: string[];
  @Prop({ default: [] }) requirements_en: string[];
  @Prop({ default: 0 }) popularity: number;
  @Prop({ default: 4.7 }) rating: number;
  @Prop({ default: 0 }) rating_count: number;
  @Prop({ default: true }) active: boolean;
  @Prop({ default: [] }) available_cities: string[];
}
export const HomeCareServiceSchema = SchemaFactory.createForClass(HomeCareService);
HomeCareServiceSchema.index({ category: 1, popularity: -1 });

export enum HomeCareBookingState {
  CREATED = 'CREATED',
  CONFIRMED = 'CONFIRMED',
  PROVIDER_ASSIGNED = 'PROVIDER_ASSIGNED',
  EN_ROUTE = 'EN_ROUTE',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Schema({ timestamps: true })
export class HomeCareBooking extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ unique: true, default: () => trackingId(TRACK_PREFIX.home_care) }) tracking_id: string;
  @Prop({ required: true, index: true }) patient_id: string;
  @Prop({ required: true }) service_name_ar: string;
  @Prop() service_name_en?: string;
  @Prop({ required: true }) duration: string;
  @Prop({ required: true }) total: number;
  @Prop({ type: Object }) address?: { lat?: number; lng?: number; address?: string; city?: string; district?: string };
  @Prop({ required: true }) scheduled_at: Date;
  @Prop() end_at?: Date;
  @Prop({ default: HomeCareBookingState.CREATED, enum: Object.values(HomeCareBookingState) }) state: HomeCareBookingState;
  @Prop({ default: [] }) state_history: any[];
  @Prop() provider_id?: string;
  @Prop() provider_name?: string;
  @Prop() provider_phone?: string;
  @Prop() notes?: string;
  @Prop() payment_method?: string;
  @Prop({ default: 1 }) sessions_count: number;
}
export const HomeCareBookingSchema = SchemaFactory.createForClass(HomeCareBooking);
HomeCareBookingSchema.index({ patient_id: 1, createdAt: -1 });
HomeCareBookingSchema.index({ state: 1, scheduled_at: 1 });
