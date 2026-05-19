import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { trackingId, TRACK_PREFIX } from '../common/tracking';

/**
 * RadiologyService — independent catalog from LabService (X-Ray / CT / MRI / Ultrasound / Mammography / DEXA).
 */
@Schema({ timestamps: true })
export class RadiologyService extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ required: true }) name_ar: string;
  @Prop({ required: true }) name_en: string;
  @Prop() short_code?: string;
  @Prop() description_ar?: string;
  @Prop() description_en?: string;
  // imaging modality
  @Prop({ required: true, index: true }) modality: string; // xray | ct | mri | ultrasound | mammography | dexa | fluoroscopy | pet
  @Prop() body_part?: string; // chest, abdomen, brain, knee, etc.
  @Prop({ required: true }) price: number;
  @Prop({ default: 0 }) old_price?: number;
  @Prop({ default: false }) contrast_required: boolean;
  @Prop({ default: false }) fasting_required: boolean;
  @Prop({ default: 6 }) fasting_hours?: number;
  @Prop({ default: false }) home_visit_supported: boolean; // most radiology requires center
  @Prop({ default: true }) facility_visit_supported: boolean;
  @Prop({ default: 24 }) turnaround_hours: number;
  @Prop({ default: [] }) preparation_ar: string[];
  @Prop({ default: [] }) preparation_en: string[];
  @Prop({ default: false }) requires_referral: boolean; // true → patient should upload referral
  @Prop({ default: 0 }) popularity: number;
  @Prop({ default: true }) active: boolean;
  @Prop({ default: false }) unavailable: boolean;
}
export const RadiologyServiceSchema = SchemaFactory.createForClass(RadiologyService);
RadiologyServiceSchema.index({ name_ar: 'text', name_en: 'text' });
RadiologyServiceSchema.index({ modality: 1, popularity: -1 });

export enum RadiologyBookingState {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  SCHEDULED = 'SCHEDULED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  REPORT_PUBLISHED = 'REPORT_PUBLISHED',
  CANCELLED = 'CANCELLED',
}

export const RADIOLOGY_BOOKING_TRANSITIONS: Record<RadiologyBookingState, RadiologyBookingState[]> = {
  [RadiologyBookingState.PENDING]: [RadiologyBookingState.CONFIRMED, RadiologyBookingState.CANCELLED],
  [RadiologyBookingState.CONFIRMED]: [RadiologyBookingState.SCHEDULED, RadiologyBookingState.CANCELLED],
  [RadiologyBookingState.SCHEDULED]: [RadiologyBookingState.IN_PROGRESS, RadiologyBookingState.CANCELLED],
  [RadiologyBookingState.IN_PROGRESS]: [RadiologyBookingState.COMPLETED, RadiologyBookingState.CANCELLED],
  [RadiologyBookingState.COMPLETED]: [RadiologyBookingState.REPORT_PUBLISHED],
  [RadiologyBookingState.REPORT_PUBLISHED]: [],
  [RadiologyBookingState.CANCELLED]: [],
};

@Schema({ timestamps: true })
export class RadiologyBooking extends Document {
  @Prop({ required: true, unique: true, default: () => uuidv4() }) id: string;
  @Prop({ unique: true, default: () => trackingId(TRACK_PREFIX.radiology_booking) }) tracking_id: string;
  @Prop({ required: true, index: true }) patient_id: string;
  @Prop() patient_name?: string;
  @Prop() patient_phone?: string;
  @Prop({ default: [] }) items: any[]; // [{service_id, name_ar, name_en, modality, body_part, price}]
  @Prop({ required: true }) total: number;
  @Prop({ enum: ['home', 'facility'], default: 'facility' }) location_type: string;
  @Prop() facility_id?: string;
  @Prop({ type: Object }) address?: { lat?: number; lng?: number; address?: string; city?: string; district?: string };
  @Prop({ required: true }) scheduled_at: Date;
  @Prop() instructions?: string; // patient-side notes (symptoms etc.)
  // Referral/Prescription file uploaded by patient (base64).
  @Prop({ type: Object }) referral?: { name?: string; mime?: string; base64?: string };
  @Prop({ default: RadiologyBookingState.PENDING, enum: Object.values(RadiologyBookingState) }) state: RadiologyBookingState;
  @Prop({ default: [] }) state_history: any[]; // [{from,to,by_user_id,by_role,at,note}]
  @Prop({ default: [] }) reports: any[]; // [{result_id, tracking_id, at}]
  @Prop() technician_id?: string;
  @Prop() notes?: string;
  @Prop({ enum: ['cash', 'card', 'insurance'], default: 'cash' }) payment_method: string;
  @Prop() insurance_provider?: string;
  @Prop() insurance_member_id?: string;
  @Prop({ enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' }) insurance_status: string;
  @Prop({ type: [Object], default: [] }) documents: Array<{ kind: string; url_or_b64: string; filename?: string; uploaded_at: Date }>;
  @Prop() provider_account_id?: string;
  @Prop() rejection_reason?: string;
}
export const RadiologyBookingSchema = SchemaFactory.createForClass(RadiologyBooking);
RadiologyBookingSchema.index({ patient_id: 1, createdAt: -1 });
RadiologyBookingSchema.index({ state: 1, scheduled_at: 1 });
