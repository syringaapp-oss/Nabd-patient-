import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LabsController } from './labs.controller';
import { LabResultsController } from './lab-results.controller';
import { LabsService } from './labs.service';
import { LabResultsService } from './lab-results.service';
import { LabServiceSchema, LabBookingSchema } from '../../schemas/lab.schema';
import { LabResultSchema } from '../../schemas/lab-result.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'LabService', schema: LabServiceSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
    { name: 'LabResult', schema: LabResultSchema },
  ])],
  controllers: [LabsController, LabResultsController],
  providers: [LabsService, LabResultsService],
  exports: [LabsService, LabResultsService],
})
export class LabsModule {}
