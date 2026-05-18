import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SeoController } from './seo.controller';
import { SeoService } from './seo.service';
import { MedicineSchema } from '../../schemas/medicine.schema';
import { LabServiceSchema } from '../../schemas/lab.schema';
import { HomeCareServiceSchema } from '../../schemas/home-care.schema';
import { FacilitySchema } from '../../schemas/facility.schema';
import { ProviderProfileSchema } from '../../schemas/provider-profile.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'Medicine', schema: MedicineSchema },
    { name: 'LabService', schema: LabServiceSchema },
    { name: 'HomeCareService', schema: HomeCareServiceSchema },
    { name: 'Facility', schema: FacilitySchema },
    { name: 'ProviderProfile', schema: ProviderProfileSchema },
  ])],
  controllers: [SeoController],
  providers: [SeoService],
  exports: [SeoService],
})
export class SeoModule {}
