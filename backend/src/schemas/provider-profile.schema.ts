import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ProviderType, ProviderStatus } from '../common/enums';
import { v4 as uuid } from 'uuid';

@Schema({ timestamps: true, collection: 'provider_profiles' })
export class ProviderProfile {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: true }) user_id: string;
  @Prop({ type: String, enum: Object.values(ProviderType), required: true }) type: ProviderType;
  @Prop({ type: String, enum: Object.values(ProviderStatus), default: ProviderStatus.PENDING })
  status: ProviderStatus;
  // Common
  @Prop() name_ar: string;
  @Prop() name_en?: string;
  @Prop() license_number?: string;
  @Prop({ default: [] }) license_documents: string[]; // s3 urls
  @Prop({ default: false }) license_verified: boolean;
  @Prop() city?: string;
  @Prop() district?: string;
  @Prop({ type: { lat: Number, lng: Number }, _id: false }) location?: { lat: number; lng: number };
  @Prop({ default: 0 }) rating: number;
  @Prop({ default: 0 }) reviews_count: number;
  // Doctor-specific
  @Prop() specialty?: string;
  @Prop({ default: [] }) sub_specialties: string[];
  @Prop() title?: string; // Dr., Prof., etc
  @Prop() years_experience?: number;
  @Prop({ default: [] }) consultation_modes: string[]; // clinic|online|home
  @Prop() price_clinic?: number;
  @Prop() price_online?: number;
  @Prop() price_home?: number;
  @Prop() hospital?: string;
  @Prop() facility_id?: string; // → Facility.id
  @Prop({ type: String, enum: ['professor', 'consultant', 'senior_specialist', 'specialist', 'resident', 'general_practitioner'] })
  academic_degree?: string;
  @Prop() bio?: string;
  @Prop({ default: [] }) languages: string[];
  @Prop({ default: [] }) accepted_insurance: string[];
  @Prop({ default: false }) accepts_insurance: boolean;
  // Pharmacy-specific
  @Prop() pharmacy_chain?: string;
  @Prop({ default: false }) has_own_drivers: boolean;
  @Prop() delivery_radius_km?: number;
  // Lab/Radiology
  @Prop({ default: [] }) test_categories: string[];
  // ===== UNIFIED CAPABILITIES (cross-type) =====
  @Prop({ default: 10 }) coverage_radius_km: number;
  @Prop({ default: false }) home_visit_supported: boolean;
  @Prop() home_visit_radius_km?: number;
  @Prop({ default: false }) accepts_cash: boolean;
  /** Hospitals/clinics: roster of doctors (lightweight pointer). */
  @Prop({
    type: [{ doctor_user_id: String, name: String, specialty: String, modes: [String], price_clinic: Number, price_online: Number, price_home: Number }],
    _id: false, default: [],
  })
  doctors_roster: Array<{ doctor_user_id?: string; name: string; specialty: string; modes: string[]; price_clinic?: number; price_online?: number; price_home?: number }>;
  /** Nursing/home-care services list. */
  @Prop({
    type: [{ key: String, name_ar: String, name_en: String, price: Number, requires_prescription: { type: Boolean, default: false } }],
    _id: false, default: [],
  })
  nursing_services: Array<{ key: string; name_ar: string; name_en?: string; price: number; requires_prescription?: boolean }>;
  /** Radiology equipment / modalities offered. */
  @Prop({ default: [] }) equipment_list: string[];
  /** Lab gender preference for technicians (e.g., for women's clinic). */
  @Prop({ type: String, enum: ['any', 'male_only', 'female_only'], default: 'any' }) gender_pref: string;
  /** Onboarding state tracking. */
  @Prop({ default: 0 }) onboarding_step: number;
  @Prop({ default: false }) onboarding_completed: boolean;
  // Working hours
  @Prop({
    type: [{ day: String, open: String, close: String, closed: { type: Boolean, default: false } }],
    _id: false,
    default: [],
  })
  working_hours: { day: string; open: string; close: string; closed?: boolean }[];
  // Meta
  @Prop() rejected_reason?: string;
  @Prop() approved_at?: Date;
  @Prop() approved_by?: string;
}
export type ProviderProfileDocument = ProviderProfile & Document;
export const ProviderProfileSchema = SchemaFactory.createForClass(ProviderProfile);
