import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { v4 as uuid } from 'uuid';

@Schema({ timestamps: true, collection: 'medicines_master' })
export class Medicine {
  @Prop({ default: () => uuid() }) id: string;
  @Prop({ required: true, index: 'text' }) name_ar: string;
  @Prop({ index: 'text' }) name_en?: string;
  @Prop({ index: 'text' }) active_ingredient?: string;
  @Prop() manufacturer?: string;
  @Prop({ default: 'medications', index: true }) category: string; // medications|skincare|...
  @Prop({ default: 0 }) price: number;
  @Prop() image?: string;
  @Prop() description_ar?: string;
  @Prop() description_en?: string;
  @Prop({ default: false }) requires_prescription: boolean;
  // Verification status (Rule: unverified entries are still operational)
  @Prop({ default: false }) verified: boolean; // admin approved
  @Prop({ default: 'master' }) source: string; // 'master' | 'patient' | 'doctor' | 'pharmacy'
  @Prop() created_by_user_id?: string;
  @Prop() created_by_role?: string;
  @Prop() approved_by?: string;
  @Prop() approved_at?: Date;
  @Prop() rejected_reason?: string;
  @Prop({ default: 0 }) usage_count: number; // how many times referenced
}
export type MedicineDocument = Medicine & Document;
export const MedicineSchema = SchemaFactory.createForClass(Medicine);
