import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { v4 as uuid } from 'uuid';

@Schema({ timestamps: true, collection: 'patient_profiles' })
export class PatientProfile {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: true }) user_id: string;
  @Prop() age?: number;
  @Prop({ enum: ['male', 'female'] }) gender?: string;
  @Prop() blood_type?: string;
  @Prop() weight?: number;
  @Prop() height?: number;
  @Prop({ default: [] }) allergies: string[];
  @Prop({ default: [] }) chronic_diseases: string[];
  @Prop({ default: [] }) current_medications: string[];
  @Prop({ type: [{ name: String, phone: String, relation: String }], _id: false, default: [] })
  emergency_contacts: { name: string; phone: string; relation: string }[];
  @Prop({ type: { provider: String, policy_number: String, network: String }, _id: false })
  insurance?: { provider: string; policy_number: string; network: string };
}
export type PatientProfileDocument = PatientProfile & Document;
export const PatientProfileSchema = SchemaFactory.createForClass(PatientProfile);
