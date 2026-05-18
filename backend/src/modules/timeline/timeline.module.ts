import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TimelineController } from './timeline.controller';
import { TimelineService } from './timeline.service';
import { OrderSchema } from '../../schemas/order.schema';
import { PrescriptionSchema } from '../../schemas/prescription.schema';
import { LabBookingSchema } from '../../schemas/lab.schema';
import { LabResultSchema } from '../../schemas/lab-result.schema';
import { HomeCareBookingSchema } from '../../schemas/home-care.schema';
import { AppointmentSchema } from '../../schemas/appointment.schema';
import { VitalReadingSchema, MedicationReminderSchema } from '../../schemas/health.schema';
import { CustomServiceRequestSchema } from '../../schemas/custom-service.schema';
import { RadiologyBookingSchema } from '../../schemas/radiology.schema';
import { MedicalReportSchema } from '../../schemas/medical-report.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'Order', schema: OrderSchema },
    { name: 'Prescription', schema: PrescriptionSchema },
    { name: 'LabBooking', schema: LabBookingSchema },
    { name: 'LabResult', schema: LabResultSchema },
    { name: 'HomeCareBooking', schema: HomeCareBookingSchema },
    { name: 'Appointment', schema: AppointmentSchema },
    { name: 'VitalReading', schema: VitalReadingSchema },
    { name: 'MedicationReminder', schema: MedicationReminderSchema },
    { name: 'CustomServiceRequest', schema: CustomServiceRequestSchema },
    { name: 'RadiologyBooking', schema: RadiologyBookingSchema },
    { name: 'MedicalReport', schema: MedicalReportSchema },
  ])],
  controllers: [TimelineController],
  providers: [TimelineService],
})
export class TimelineModule {}
