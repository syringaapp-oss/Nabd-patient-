import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { trackingId, TRACK_PREFIX } from '../common/tracking';

@Schema({ timestamps: true })
export class LabService extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ required: true }) name_ar: string;
  @Prop({ required: true }) name_en: string;
  @Prop() short_code?: string; // e.g., CBC, FBS, TSH
  @Prop() description_ar?: string;
  @Prop() description_en?: string;
  @Prop({ required: true, index: true }) category: string; // blood | hormones | diabetes | vitamins | cardiac | imaging | kidney | liver
  @Prop({ default: 'blood' }) sample_type: string; // blood | urine | imaging | swab
  @Prop({ required: true }) price: number;
  @Prop({ default: 0 }) old_price?: number;
  @Prop({ default: false }) fasting_required: boolean;
  @Prop({ default: 8 }) fasting_hours?: number;
  @Prop({ default: true }) home_visit_supported: boolean;
  @Prop({ default: true }) facility_visit_supported: boolean;
  @Prop({ default: 24 }) turnaround_hours: number;
  @Prop({ default: [] }) preparation_ar: string[];
  @Prop({ default: [] }) preparation_en: string[];
  @Prop({ default: false }) is_package: boolean;
  @Prop({ default: [] }) included_services: string[]; // for packages
  @Prop({ default: 0 }) popularity: number;
  @Prop({ default: true }) active: boolean;
  @Prop({ default: false }) unavailable: boolean; // admin manual flag
}
export const LabServiceSchema = SchemaFactory.createForClass(LabService);
LabServiceSchema.index({ name_ar: 'text', name_en: 'text' });
LabServiceSchema.index({ category: 1, popularity: -1 });

export enum LabBookingState {
  CREATED = 'CREATED',
  CONFIRMED = 'CONFIRMED',
  SAMPLE_COLLECTED = 'SAMPLE_COLLECTED',
  PROCESSING = 'PROCESSING',
  IN_LAB = 'IN_LAB',
  RESULT_READY = 'RESULT_READY',
  REPORTED = 'REPORTED',
  CANCELLED = 'CANCELLED',
}

export const LAB_BOOKING_TRANSITIONS: Record<LabBookingState, LabBookingState[]> = {
  [LabBookingState.CREATED]: [LabBookingState.CONFIRMED, LabBookingState.CANCELLED],
  [LabBookingState.CONFIRMED]: [LabBookingState.SAMPLE_COLLECTED, LabBookingState.CANCELLED],
  [LabBookingState.SAMPLE_COLLECTED]: [LabBookingState.PROCESSING, LabBookingState.IN_LAB, LabBookingState.CANCELLED],
  [LabBookingState.PROCESSING]: [LabBookingState.IN_LAB, LabBookingState.RESULT_READY, LabBookingState.CANCELLED],
  [LabBookingState.IN_LAB]: [LabBookingState.RESULT_READY, LabBookingState.REPORTED, LabBookingState.CANCELLED],
  [LabBookingState.RESULT_READY]: [LabBookingState.REPORTED, LabBookingState.CANCELLED],
  [LabBookingState.REPORTED]: [],
  [LabBookingState.CANCELLED]: [],
};

@Schema({ timestamps: true })
export class LabBooking extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ unique: true, default: () => trackingId(TRACK_PREFIX.lab_booking) }) tracking_id: string;
  @Prop({ required: true, index: true }) patient_id: string;
  @Prop() patient_name?: string;
  @Prop() patient_phone?: string;
  @Prop({ default: [] }) items: any[]; // [{service_id, name_ar, name_en, price}]
  @Prop({ required: true }) total: number;
  @Prop({ enum: ['home', 'facility'], default: 'home' }) location_type: string;
  @Prop() facility_id?: string;
  @Prop({ type: Object }) address?: { lat?: number; lng?: number; address?: string; city?: string; district?: string };
  @Prop({ required: true }) scheduled_at: Date;
  @Prop({ default: LabBookingState.CREATED, enum: Object.values(LabBookingState) }) state: LabBookingState;
  @Prop({ default: [] }) state_history: any[];
  @Prop({ default: [] }) reports: any[]; // [{name, url_base64, uploaded_at}]
  @Prop() technician_id?: string;
  @Prop() notes?: string;
  @Prop({ enum: ['cash', 'card', 'insurance'], default: 'cash' }) payment_method: string;
  @Prop() insurance_provider?: string;
  @Prop() insurance_member_id?: string;
  @Prop({ enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' }) insurance_status: string;
  @Prop({ type: [Object], default: [] }) documents: Array<{ kind: 'prescription' | 'doctor_request' | 'preauth' | 'previous_report'; url_or_b64: string; filename?: string; uploaded_at: Date }>;
  @Prop() provider_account_id?: string; // serving provider/center
  @Prop() rejection_reason?: string;
}
export const LabBookingSchema = SchemaFactory.createForClass(LabBooking);
LabBookingSchema.index({ patient_id: 1, createdAt: -1 });
LabBookingSchema.index({ state: 1, scheduled_at: 1 });
