import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LabsController } from './labs.controller';
import { LabsService } from './labs.service';
import { LabServiceSchema, LabBookingSchema } from '../../schemas/lab.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'LabService', schema: LabServiceSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
  ])],
  controllers: [LabsController],
  providers: [LabsService],
  exports: [LabsService],
})
export class LabsModule {}
