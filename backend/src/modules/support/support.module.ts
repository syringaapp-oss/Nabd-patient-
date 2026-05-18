import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { SupportRequestSchema, PatientSettingsSchema } from '../../schemas/support.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: 'SupportRequest', schema: SupportRequestSchema },
    { name: 'PatientSettings', schema: PatientSettingsSchema },
  ])],
  controllers: [SupportController],
  providers: [SupportService],
})
export class SupportModule {}
