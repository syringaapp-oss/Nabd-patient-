import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RadiologyController } from './radiology.controller';
import { RadiologyOpsService } from './radiology.service';
import { RadiologyServiceSchema, RadiologyBookingSchema } from '../../schemas/radiology.schema';
import { LabResultSchema } from '../../schemas/lab-result.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'RadiologyService', schema: RadiologyServiceSchema },
    { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
    { name: 'LabResult', schema: LabResultSchema },
  ])],
  controllers: [RadiologyController],
  providers: [RadiologyOpsService],
  exports: [RadiologyOpsService],
})
export class RadiologyModule {}
