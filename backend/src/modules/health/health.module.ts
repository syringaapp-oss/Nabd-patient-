import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HealthService } from './health.service';
import { HealthModuleController } from './health.controller';
import { VitalReadingSchema, MedicationReminderSchema } from '../../schemas/health.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'VitalReading', schema: VitalReadingSchema },
    { name: 'MedicationReminder', schema: MedicationReminderSchema },
  ])],
  controllers: [HealthModuleController],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
