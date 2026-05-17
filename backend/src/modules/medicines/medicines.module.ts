import { Module, OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MedicinesController } from './medicines.controller';
import { MedicinesService } from './medicines.service';
import { Medicine, MedicineSchema } from '../../schemas/medicine.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

@Module({
  imports: [MongooseModule.forFeature([{ name: Medicine.name, schema: MedicineSchema }])],
  controllers: [MedicinesController],
  providers: [MedicinesService],
  exports: [MedicinesService],
})
export class MedicinesModule implements OnModuleInit {
  constructor(@InjectModel(Medicine.name) private model: Model<any>) {}
  async onModuleInit() {
    const count = await this.model.countDocuments();
    if (count > 0) return;
    const samples = [
      { name_ar: 'بنادول 500مغ', name_en: 'Panadol 500mg', active_ingredient: 'Paracetamol', price: 12, category: 'medications', verified: true, requires_prescription: false, manufacturer: 'GSK' },
      { name_ar: 'بروفين 400مغ', name_en: 'Brufen 400mg', active_ingredient: 'Ibuprofen', price: 18, category: 'medications', verified: true, requires_prescription: false, manufacturer: 'Abbott' },
      { name_ar: 'فلاجيل 500مغ', name_en: 'Flagyl 500mg', active_ingredient: 'Metronidazole', price: 22, category: 'medications', verified: true, requires_prescription: true, manufacturer: 'Sanofi' },
      { name_ar: 'أوجمنتين 625مغ', name_en: 'Augmentin 625mg', active_ingredient: 'Amoxicillin+Clavulanate', price: 45, category: 'medications', verified: true, requires_prescription: true, manufacturer: 'GSK' },
      { name_ar: 'فيتامين D3', name_en: 'Vitamin D3 5000IU', active_ingredient: 'Cholecalciferol', price: 35, category: 'medications', verified: true, manufacturer: 'Now' },
    ];
    await this.model.insertMany(samples);
  }
}
